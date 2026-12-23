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
