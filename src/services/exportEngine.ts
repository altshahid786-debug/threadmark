import type {
  BriefSection,
  ComparisonMatrix,
  Project,
  Source,
  WorkspaceState,
} from '../types';

export type CitationStyle = 'apa7' | 'mla9' | 'chicago' | 'inline';

export function formatCitation(source: Source, style: CitationStyle): string {
  const author = source.author || source.title;
  const dateObj = source.publishedDate ? new Date(source.publishedDate) : null;
  const year = dateObj && !Number.isNaN(dateObj.getTime()) ? String(dateObj.getFullYear()) : 'n.d.';
  const url = source.url ? ` ${source.url}` : '';

  if (style === 'apa7') {
    return `${author}. (${year}). ${source.title}.${url}`.trim();
  }
  if (style === 'mla9') {
    const fullDate = dateObj && !Number.isNaN(dateObj.getTime())
      ? dateObj.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
      : 'n.d.';
    return `${author}. "${source.title}." ${fullDate}.${url}`.trim();
  }
  if (style === 'chicago') {
    return `${author}. "${source.title}." Published ${year}.${url}`.trim();
  }
  return source.url ? `[${source.title}](${source.url})` : `${source.title} (${year})`;
}

export function buildMarkdownExport(
  project: Project,
  sections: BriefSection[],
  sources: Source[],
  matrix?: ComparisonMatrix
): string {
  const passageToSourceIdx = new Map<string, number>();
  sources.forEach((src, sIdx) => {
    src.passages.forEach((p) => passageToSourceIdx.set(p.id, sIdx + 1));
  });

  const lines: string[] = [
    `# ${project.title}`,
    '',
    `> ${project.researchQuestion}`,
    '',
    `*Mode: ${project.mode} · Updated: ${new Date(project.updatedAt).toLocaleDateString()}*`,
    '',
  ];

  sections
    .slice()
    .sort((a, b) => a.order - b.order)
    .forEach((sec) => {
      lines.push(`## ${sec.heading}`);
      if (sec.blocks.length === 0) {
        lines.push('_No entries yet._');
      } else {
        sec.blocks.forEach((b) => {
          const refs = Array.from(
            new Set(b.citationIds.map((pid) => passageToSourceIdx.get(pid)).filter(Boolean))
          );
          const citeStr = refs.map((r) => `[^${r}]`).join('');
          const status = b.supportStatus === 'needs_source' ? ' _(Needs source)_' : b.supportStatus === 'inferred' ? ' _(Inferred)_' : '';
          lines.push(`- ${b.text}${citeStr}${status}`);
        });
      }
      lines.push('');
    });

  if (matrix && matrix.entities.length > 0 && matrix.attributes.length > 0) {
    lines.push('## Comparison Matrix');
    lines.push('');
    const header = `| Attribute | ${matrix.entities.map((e) => e.name).join(' | ')} |`;
    const sep = `| --- | ${matrix.entities.map(() => '---').join(' | ')} |`;
    lines.push(header, sep);
    matrix.attributes.forEach((attr) => {
      const row = matrix.entities.map((e) => {
        const cell = attr.cells[e.id];
        return cell ? `${cell.isBest ? '**' : ''}${cell.value}${cell.isBest ? '**' : ''}` : '—';
      });
      lines.push(`| ${attr.label} | ${row.join(' | ')} |`);
    });
    lines.push('');
  }

  lines.push('## Sources & Footnotes');
  lines.push('');
  sources.forEach((src, idx) => {
    const urlPart = src.url ? ` — ${src.url}` : '';
    lines.push(`[^${idx + 1}]: ${src.title} (${src.author || 'Unknown author'}, ${src.publishedDate || 'n.d.'})${urlPart}`);
  });

  return lines.join('\n');
}

export function buildMatrixCsv(matrix: ComparisonMatrix): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = [
    ['Attribute', ...matrix.entities.map((e) => e.name)].map(esc).join(','),
    ...matrix.attributes.map((attr) =>
      [attr.label, ...matrix.entities.map((e) => attr.cells[e.id]?.value || '')].map(esc).join(',')
    ),
  ];
  return rows.join('\n');
}

export function buildRichHtmlExport(
  project: Project,
  sections: BriefSection[],
  sources: Source[],
  matrix?: ComparisonMatrix
): string {
  const passageToSourceIdx = new Map<string, number>();
  sources.forEach((src, i) => src.passages.forEach((p) => passageToSourceIdx.set(p.id, i + 1)));

  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const sectionHtml = sections
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((sec) => {
      const items = sec.blocks
        .map((b) => {
          const refs = Array.from(
            new Set(b.citationIds.map((id) => passageToSourceIdx.get(id)).filter(Boolean))
          );
          const refLinks = refs
            .map((r) => {
              const src = sources[(r as number) - 1];
              return src?.url ? ` <a href="${esc(src.url)}">[${r}]</a>` : ` [${r}]`;
            })
            .join('');
          return `<li>${esc(b.text)}${refLinks}</li>`;
        })
        .join('');
      return `<h2>${esc(sec.heading)}</h2><ul>${items || '<li><em>Empty section</em></li>'}</ul>`;
    })
    .join('');

  const matrixHtml =
    matrix && matrix.entities.length > 0
      ? `<h2>Comparison Matrix</h2><table border="1" cellpadding="6" cellspacing="0"><thead><tr><th>Attribute</th>${matrix.entities
          .map((e) => `<th>${esc(e.name)}</th>`)
          .join('')}</tr></thead><tbody>${matrix.attributes
          .map(
            (a) =>
              `<tr><td><strong>${esc(a.label)}</strong></td>${matrix.entities
                .map((e) => `<td>${esc(a.cells[e.id]?.value || '—')}</td>`)
                .join('')}</tr>`
          )
          .join('')}</tbody></table>`
      : '';

  const bibHtml = `<h2>Bibliography</h2><ol>${sources
    .map((s) => `<li>${esc(s.title)} — ${esc(s.author || 'Unknown')} (${esc(s.publishedDate || 'n.d.')})${s.url ? ` <a href="${esc(s.url)}">${esc(s.url)}</a>` : ''}</li>`)
    .join('')}</ol>`;

  return `<h1>${esc(project.title)}</h1><p><em>${esc(project.researchQuestion)}</em></p>${sectionHtml}${matrixHtml}${bibHtml}`;
}

export function buildProjectBackupJson(state: WorkspaceState, projectId?: string): string {
  if (!projectId) return JSON.stringify(state, null, 2);
  const filtered: WorkspaceState = {
    ...state,
    projects: state.projects.filter((p) => p.id === projectId),
    sources: state.sources.filter((s) => s.projectId === projectId),
    briefSections: state.briefSections.filter((b) => b.projectId === projectId),
    pendingDiffs: state.pendingDiffs.filter((d) => d.projectId === projectId),
    contradictions: state.contradictions.filter((c) => c.projectId === projectId),
    blindSpots: state.blindSpots.filter((b) => b.projectId === projectId),
    matrices: state.matrices.filter((m) => m.projectId === projectId),
    chatMessages: state.chatMessages.filter((m) => m.projectId === projectId),
    activeProjectId: projectId,
  };
  return JSON.stringify(filtered, null, 2);
}

export interface AndroidBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  project: {
    id: string;
    title: string;
    researchQuestion: string;
    mode: 'GENERAL' | 'STUDENT' | 'BUYER' | 'CREATOR';
    freshnessThresholdMonths: number;
    subQuestionsJson: string;
    recapConcludedJson: string;
    recapTopSourceIdsJson: string;
    recapOpenQuestionsJson: string;
    recapUpdatedAt: number;
    createdAt: number;
    updatedAt: number;
    isInbox?: boolean;
  };
  sources: Array<{
    id: string;
    projectId: string;
    type: 'ARTICLE' | 'PDF' | 'YOUTUBE' | 'IMAGE_OCR' | 'VOICE_NOTE' | 'TEXT_SNIPPET';
    credibilityTier: 'PRIMARY' | 'OFFICIAL_DOCS' | 'NEWS' | 'COMMUNITY' | 'COMMERCIAL' | 'UNKNOWN';
    title: string;
    author: string | null;
    canonicalUrl: string | null;
    publishedDate: number | null;
    addedAt: number;
    fetchStatus: 'SAVING' | 'QUEUED_OFFLINE' | 'OFFLINE_READY' | 'NEEDS_MANUAL_PASTE' | 'FAILED';
    fetchErrorReason: string | null;
    localSnapshotPath: string | null;
    thumbnailPath: string | null;
    cachedSizeBytes: number;
    readProgress: number;
    lastScrollPassageId: string | null;
    lastScrollOffsetPx: number;
    contentHash: string | null;
    themeGroup: string | null;
    isFlagged?: boolean;
  }>;
  passages: Array<{
    id: string;
    sourceId: string;
    orderIndex: number;
    text: string;
    startOffset: number;
    endOffset: number;
    pageNumber: number | null;
    timestampMs: number | null;
    ocrConfidence: number | null;
    isStarred: boolean;
    highlightColorKey: string | null;
    userNote: string | null;
    themeTag: string | null;
  }>;
  sections: Array<{
    id: string;
    projectId: string;
    heading: string;
    sortOrder: number;
    lockedByUser: boolean;
  }>;
  blocks: Array<{
    id: string;
    sectionId: string;
    sortOrder: number;
    text: string;
    supportStatus: 'SUPPORTED' | 'INFERRED' | 'NEEDS_SOURCE';
    citationIdsJson: string;
    lockedByUser: boolean;
  }>;
}

function toEpochMs(iso: string | null | undefined, fallback = Date.now()): number {
  if (!iso) return fallback;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function parseTimestampMs(ts: string | null | undefined): number | null {
  if (!ts) return null;
  const parts = ts.split(':').map((n) => Number.parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
  if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  return null;
}

function formatTimestampMs(ms: number | null | undefined): string | null {
  if (ms == null || ms < 0) return null;
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function buildAndroidBackupJson(
  project: Project,
  sections: BriefSection[],
  sources: Source[]
): string {
  const modeMap = {
    general: 'GENERAL',
    student: 'STUDENT',
    buyer: 'BUYER',
    creator: 'CREATOR',
  } as const;
  const typeMap = {
    article: 'ARTICLE',
    pdf: 'PDF',
    youtube: 'YOUTUBE',
    image_ocr: 'IMAGE_OCR',
    note: 'TEXT_SNIPPET',
    transcript: 'YOUTUBE',
  } as const;
  const tierMap = {
    primary: 'PRIMARY',
    official_docs: 'OFFICIAL_DOCS',
    news: 'NEWS',
    community: 'COMMUNITY',
    commercial: 'COMMERCIAL',
    unknown: 'UNKNOWN',
  } as const;
  const fetchMap = {
    parsed: 'OFFLINE_READY',
    offline_cached: 'OFFLINE_READY',
    needs_manual_paste: 'NEEDS_MANUAL_PASTE',
    failed: 'FAILED',
  } as const;
  const supportMap = {
    supported: 'SUPPORTED',
    inferred: 'INFERRED',
    needs_source: 'NEEDS_SOURCE',
  } as const;

  const payload: AndroidBackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    project: {
      id: project.id,
      title: project.title,
      researchQuestion: project.researchQuestion,
      mode: modeMap[project.mode],
      freshnessThresholdMonths: project.freshnessThresholdMonths,
      subQuestionsJson: JSON.stringify(project.subQuestions),
      recapConcludedJson: JSON.stringify(project.recap.concluded),
      recapTopSourceIdsJson: JSON.stringify(project.recap.topSourceIds),
      recapOpenQuestionsJson: JSON.stringify(project.recap.openQuestions),
      recapUpdatedAt: toEpochMs(project.recap.updatedAt),
      createdAt: toEpochMs(project.createdAt),
      updatedAt: toEpochMs(project.updatedAt),
      isInbox: false,
    },
    sources: sources.map((s) => ({
      id: s.id,
      projectId: s.projectId,
      type: typeMap[s.type],
      credibilityTier: tierMap[s.credibilityTier],
      title: s.title,
      author: s.author,
      canonicalUrl: s.url,
      publishedDate: s.publishedDate ? toEpochMs(s.publishedDate) : null,
      addedAt: toEpochMs(s.addedAt),
      fetchStatus: fetchMap[s.fetchStatus],
      fetchErrorReason: s.fetchNote ?? null,
      localSnapshotPath: null,
      thumbnailPath: null,
      cachedSizeBytes: s.rawContent.length,
      readProgress: Math.min(1, Math.max(0, s.readProgress / 100)),
      lastScrollPassageId: null,
      lastScrollOffsetPx: 0,
      contentHash: null,
      themeGroup: s.topicGroup ?? null,
      isFlagged: Boolean(s.isFlagged),
    })),
    passages: sources.flatMap((s) =>
      s.passages.map((p, idx) => ({
        id: p.id,
        sourceId: p.sourceId,
        orderIndex: idx,
        text: p.text,
        startOffset: p.startOffset,
        endOffset: p.endOffset,
        pageNumber: null,
        timestampMs: parseTimestampMs(p.timestamp),
        ocrConfidence: null,
        isStarred: p.isStarred,
        highlightColorKey: p.isStarred ? 'amber' : null,
        userNote: p.userNote,
        themeTag: p.themeTag,
      }))
    ),
    sections: sections.map((sec) => ({
      id: sec.id,
      projectId: sec.projectId,
      heading: sec.heading,
      sortOrder: sec.order,
      lockedByUser: sec.lockedByUser,
    })),
    blocks: sections.flatMap((sec) =>
      sec.blocks.map((blk, idx) => ({
        id: blk.id,
        sectionId: sec.id,
        sortOrder: idx,
        text: blk.text,
        supportStatus: supportMap[blk.supportStatus],
        citationIdsJson: JSON.stringify(blk.citationIds),
        lockedByUser: Boolean(blk.lockedByUser),
      }))
    ),
  };

  return JSON.stringify(payload, null, 2);
}

function safeJsonArray(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function parseAndroidBackupToWorkspace(
  parsed: Partial<AndroidBackupPayload>
): { project: Project; sources: Source[]; briefSections: BriefSection[] } | null {
  if (!parsed.project || !Array.isArray(parsed.sources) || !parsed.project.id) return null;
  const p = parsed.project;
  const modeLower = (p.mode || 'GENERAL').toLowerCase() as Project['mode'];
  const validMode: Project['mode'] = ['general', 'student', 'buyer', 'creator'].includes(modeLower)
    ? modeLower
    : 'general';

  const passagesBySource = new Map<string, AndroidBackupPayload['passages']>();
  for (const psg of parsed.passages || []) {
    const list = passagesBySource.get(psg.sourceId) || [];
    list.push(psg);
    passagesBySource.set(psg.sourceId, list);
  }

  const sources: Source[] = parsed.sources.map((s) => {
    const psgs = (passagesBySource.get(s.id) || [])
      .slice()
      .sort((a, b) => a.orderIndex - b.orderIndex);
    const rawContent = psgs.map((x) => x.text).join('\n\n');
    const typeLower = (s.type || 'ARTICLE').toLowerCase();
    const mappedType: Source['type'] =
      typeLower === 'text_snippet' || typeLower === 'voice_note'
        ? 'note'
        : (['article', 'pdf', 'youtube', 'image_ocr', 'note', 'transcript'].includes(typeLower)
            ? (typeLower as Source['type'])
            : 'article');
    const tierLower = (s.credibilityTier || 'UNKNOWN').toLowerCase() as Source['credibilityTier'];
    const fetchMapped: Source['fetchStatus'] =
      s.fetchStatus === 'NEEDS_MANUAL_PASTE'
        ? 'needs_manual_paste'
        : s.fetchStatus === 'FAILED'
          ? 'failed'
          : 'offline_cached';

    return {
      id: s.id,
      projectId: s.projectId,
      type: mappedType,
      credibilityTier: ['primary', 'official_docs', 'news', 'community', 'commercial', 'unknown'].includes(tierLower)
        ? tierLower
        : 'unknown',
      title: s.title,
      author: s.author ?? null,
      url: s.canonicalUrl ?? null,
      publishedDate: s.publishedDate ? new Date(s.publishedDate).toISOString().slice(0, 10) : null,
      addedAt: new Date(s.addedAt || Date.now()).toISOString(),
      fetchStatus: fetchMapped,
      readProgress: Math.round((s.readProgress <= 1 ? s.readProgress * 100 : s.readProgress) || 0),
      rawContent,
      topicGroup: s.themeGroup ?? undefined,
      isFlagged: Boolean(s.isFlagged),
      fetchNote: s.fetchErrorReason ?? null,
      passages: psgs.map((x) => ({
        id: x.id,
        sourceId: x.sourceId,
        text: x.text,
        startOffset: x.startOffset,
        endOffset: x.endOffset,
        timestamp: formatTimestampMs(x.timestampMs),
        isStarred: Boolean(x.isStarred),
        userNote: x.userNote ?? null,
        themeTag: x.themeTag ?? null,
      })),
    };
  });

  const blocksBySec = new Map<string, AndroidBackupPayload['blocks']>();
  for (const b of parsed.blocks || []) {
    const list = blocksBySec.get(b.sectionId) || [];
    list.push(b);
    blocksBySec.set(b.sectionId, list);
  }

  const briefSections: BriefSection[] = (parsed.sections || [])
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((sec) => ({
      id: sec.id,
      projectId: sec.projectId,
      heading: sec.heading,
      order: sec.sortOrder,
      lockedByUser: Boolean(sec.lockedByUser),
      blocks: (blocksBySec.get(sec.id) || [])
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((blk) => {
          const st = (blk.supportStatus || 'SUPPORTED').toLowerCase();
          return {
            id: blk.id,
            text: blk.text,
            supportStatus: st === 'inferred' ? 'inferred' : st === 'needs_source' ? 'needs_source' : 'supported',
            citationIds: safeJsonArray(blk.citationIdsJson),
            lockedByUser: Boolean(blk.lockedByUser),
          };
        }),
    }));

  const project: Project = {
    id: p.id,
    title: p.title,
    researchQuestion: p.researchQuestion,
    mode: validMode,
    freshnessThresholdMonths: p.freshnessThresholdMonths || 18,
    subQuestions: safeJsonArray(p.subQuestionsJson),
    recap: {
      concluded: safeJsonArray(p.recapConcludedJson),
      topSourceIds: safeJsonArray(p.recapTopSourceIdsJson),
      openQuestions: safeJsonArray(p.recapOpenQuestionsJson),
      updatedAt: new Date(p.recapUpdatedAt || Date.now()).toISOString(),
    },
    createdAt: new Date(p.createdAt || Date.now()).toISOString(),
    updatedAt: new Date(p.updatedAt || Date.now()).toISOString(),
  };

  return { project, sources, briefSections };
}

export function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function copyRichTextToClipboard(html: string, plainText: string): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return true;
    }
    await navigator.clipboard.writeText(plainText);
    return true;
  } catch {
    try {
      await navigator.clipboard.writeText(plainText);
      return true;
    } catch {
      return false;
    }
  }
}
