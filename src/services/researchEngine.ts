import { APP_CONFIG } from '../config';
import type {
  BlindSpot,
  BriefSection,
  ChatMessage,
  Contradiction,
  CredibilityTier,
  Passage,
  PendingBriefDiff,
  Project,
  Source,
  SourceType,
  SupportStatus,
  WorkspaceMode,
} from '../types';

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Detect URL vs YouTube vs PDF vs raw text vs note automatically */
export function detectInputKind(raw: string): {
  kind: 'youtube' | 'pdf_url' | 'url' | 'transcript' | 'text';
  url: string | null;
} {
  const trimmed = raw.trim();
  const isSingleUrl = /^https?:\/\/\S+$/i.test(trimmed);
  if (isSingleUrl) {
    if (/(youtube\.com|youtu\.be)/i.test(trimmed)) return { kind: 'youtube', url: trimmed };
    if (/\.pdf(\?|$)/i.test(trimmed)) return { kind: 'pdf_url', url: trimmed };
    return { kind: 'url', url: trimmed };
  }
  if (/^\[\d{1,2}:\d{2}\]/m.test(trimmed) || /\b\d{1,2}:\d{2}\s+[A-Z]/.test(trimmed)) {
    return { kind: 'transcript', url: null };
  }
  return { kind: 'text', url: null };
}

/** Classify source credibility from URL domain or text cues */
export function inferCredibility(url: string | null, title: string, type: SourceType): CredibilityTier {
  const hay = `${url || ''} ${title}`.toLowerCase();
  if (type === 'note') return 'community';
  if (/\.(edu|gov|ac\.\w{2})\b|arxiv\.org|pubmed|nature\.com|science\.org|bis\.org|fcic/i.test(hay)) return 'primary';
  if (/docs\.|developer\.|support\.|spec|datasheet|psref|official/i.test(hay)) return 'official_docs';
  if (/reddit\.com|youtube\.com|youtu\.be|forum|community|discussion|thread/i.test(hay)) return 'community';
  if (/deal|affiliate|buy-now|best-\d+|sponsored|promo|discount/i.test(hay)) return 'commercial';
  if (/reuters|apnews|bbc|nytimes|ft\.com|economist|theverge|arstechnica|review|news|dispatch/i.test(hay)) return 'news';
  return type === 'pdf' ? 'primary' : 'unknown';
}

/** Parse raw text or timestamped transcript into Passage objects with exact offsets */
export function parseContentIntoPassages(sourceId: string, rawContent: string): {
  normalized: string;
  passages: Passage[];
} {
  const clean = rawContent.replace(/\r\n/g, '\n').trim();
  const blocks = clean
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);

  const chunks = blocks.length > 0 ? blocks : [clean];
  const passages: Passage[] = [];
  const normalizedParts: string[] = [];
  let cursor = 0;

  chunks.forEach((chunk, i) => {
    const tsMatch = chunk.match(/^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*/);
    const timestamp = tsMatch ? tsMatch[1] : null;
    const text = tsMatch ? chunk.slice(tsMatch[0].length).trim() : chunk;
    if (!text) return;
    const startOffset = cursor;
    const endOffset = startOffset + text.length;
    passages.push({
      id: `${sourceId}-p${i + 1}`,
      sourceId,
      text,
      startOffset,
      endOffset,
      timestamp,
      isStarred: false,
      userNote: null,
      themeTag: null,
    });
    normalizedParts.push(text);
    cursor = endOffset + 2;
  });

  return { normalized: normalizedParts.join('\n\n'), passages };
}

/** Verify citations strictly against the project's existing Passage IDs (Section 6 contract) */
export function verifyCitations(
  claimCitationIds: string[],
  allValidPassageIds: Set<string>,
  fallbackStatus: SupportStatus = 'supported'
): { citationIds: string[]; supportStatus: SupportStatus } {
  const valid = Array.from(new Set(claimCitationIds.filter((id) => allValidPassageIds.has(id))));
  if (valid.length === 0) {
    return {
      citationIds: [],
      supportStatus: fallbackStatus === 'inferred' ? 'inferred' : 'needs_source',
    };
  }
  return { citationIds: valid, supportStatus: fallbackStatus === 'inferred' ? 'inferred' : 'supported' };
}

/** Calculate source age in months and freshness state */
export function getFreshnessInfo(
  publishedDate: string | null,
  thresholdMonths: number
): { label: string; ageMonths: number | null; isOutdated: boolean } {
  if (!publishedDate) {
    return { label: 'Date unknown', ageMonths: null, isOutdated: false };
  }
  const parsed = Date.parse(publishedDate);
  if (Number.isNaN(parsed)) {
    return { label: 'Date unknown', ageMonths: null, isOutdated: false };
  }
  const diffDays = Math.max(0, (Date.now() - parsed) / (1000 * 60 * 60 * 24));
  const ageMonths = Math.round((diffDays / 30.4375) * 10) / 10;
  const isOutdated = ageMonths > thresholdMonths;
  if (ageMonths < 1) return { label: 'This month', ageMonths, isOutdated };
  if (ageMonths < 12) return { label: `${Math.floor(ageMonths)}mo ago`, ageMonths, isOutdated };
  const years = Math.round((ageMonths / 12) * 10) / 10;
  return { label: `${years}y ago`, ageMonths, isOutdated };
}

/** Estimate reading time in minutes */
export function estimateReadMinutes(rawContent: string): number {
  const words = rawContent.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 210));
}

/** Create a new project with smart sub-questions and preset brief headings */
export function createNewProjectFromQuestion(
  question: string,
  mode: WorkspaceMode
): { project: Project; sections: BriefSection[] } {
  const preset = APP_CONFIG.MODE_PRESETS[mode];
  const cleanQ = question.trim();
  const shortTitle = cleanQ.replace(/[?!.]+$/, '').slice(0, 72);
  const id = uid('proj');
  const now = new Date().toISOString();

  const subQuestions =
    mode === 'buyer'
      ? [
          `What are the standout options and realistic street prices for "${shortTitle}"?`,
          'Where do independent reviews contradict vendor marketing claims?',
          'Which long-term durability or warranty caveats do owners report?',
        ]
      : mode === 'student'
        ? [
            `What is the core thesis or consensus around "${shortTitle}"?`,
            'Which primary papers or datasets provide the strongest evidence?',
            'What major counterarguments or limitations remain unresolved?',
          ]
        : mode === 'creator'
          ? [
              `What is the sharpest verified angle for "${shortTitle}"?`,
              'Which chronological milestones anchor the story?',
              'Which popular claims need fact-checking before publishing?',
            ]
          : [
              `What are the established core facts about "${shortTitle}"?`,
              'Where do credible sources disagree or show outdated numbers?',
              'What key evidence or perspective is still missing?',
            ];

  const project: Project = {
    id,
    title: shortTitle,
    researchQuestion: cleanQ,
    mode,
    freshnessThresholdMonths: preset.freshnessMonths,
    subQuestions,
    recap: {
      concluded: ['New research space ready — drop 2–3 sources to generate cited findings.'],
      topSourceIds: [],
      openQuestions: subQuestions.slice(0, 2),
      updatedAt: now,
    },
    createdAt: now,
    updatedAt: now,
  };

  const sections: BriefSection[] = preset.defaultHeadings.map((heading, order) => ({
    id: uid('bs'),
    projectId: id,
    heading,
    order,
    lockedByUser: false,
    blocks: [],
  }));

  return { project, sections };
}

/** Generate non-destructive PendingBriefDiff suggestions whenever a new source arrives */
export function generatePendingDiffsForSource(
  source: Source,
  sections: BriefSection[],
  existingPassages: Passage[]
): PendingBriefDiff[] {
  if (source.passages.length === 0 || sections.length === 0) return [];
  const findingsSection =
    sections.find((s) => /finding|evidence|verified|primary/i.test(s.heading) && !s.lockedByUser) ||
    sections.find((s) => !s.lockedByUser) ||
    sections[0];

  const topPassage = source.passages[0];
  const diffs: PendingBriefDiff[] = [
    {
      id: uid('diff'),
      projectId: source.projectId,
      sectionId: findingsSection.id,
      triggerSourceId: source.id,
      action: 'add',
      beforeText: null,
      afterText: `New source (${source.title}): ${topPassage.text.slice(0, 210)}${topPassage.text.length > 210 ? '…' : ''}`,
      citationIds: [topPassage.id],
      status: 'pending',
      createdAt: new Date().toISOString(),
    },
  ];

  // Lightweight numeric/unit conflict check against existing sources
  const newNumbers = extractMetricTokens(topPassage.text);
  if (newNumbers.length > 0 && existingPassages.length > 0) {
    const conflictPassage = existingPassages.find((p) => {
      if (p.sourceId === source.id) return false;
      const oldNums = extractMetricTokens(p.text);
      return oldNums.some((on) =>
        newNumbers.some((nn) => nn.unit === on.unit && nn.num !== on.num)
      );
    });
    if (conflictPassage) {
      const conflictSection =
        sections.find((s) => /conflict|debate|disputed/i.test(s.heading) && !s.lockedByUser) ||
        findingsSection;
      diffs.push({
        id: uid('diff'),
        projectId: source.projectId,
        sectionId: conflictSection.id,
        triggerSourceId: source.id,
        action: 'conflict_flag',
        beforeText: conflictPassage.text.slice(0, 150),
        afterText: `Potential figure difference detected between "${source.title}" and an earlier saved passage. Compare side by side before concluding.`,
        citationIds: [topPassage.id, conflictPassage.id],
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
    }
  }

  return diffs;
}

function extractMetricTokens(text: string): Array<{ num: string; unit: string }> {
  const re = /(₹|\$)\s?(\d[\d,]*)|(\d+(?:\.\d+)?)\s*(hours?|hrs?|%|nits|gb|wh|mins?)/gi;
  const out: Array<{ num: string; unit: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[1] && m[2]) out.push({ num: m[2].replace(/,/g, ''), unit: m[1] });
    else if (m[3] && m[4]) out.push({ num: m[3], unit: m[4].toLowerCase().replace(/s$/, '') });
  }
  return out;
}

function trimClean(text: string, max = 145): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max);
  const lastSpace = slice.lastIndexOf(' ');
  return `${slice.slice(0, lastSpace > 40 ? lastSpace : max).trim()}…`;
}

function sharedTopicKeywords(a: string, b: string): number {
  const stop = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'are', 'was', 'were', 'during', 'about', 'after', 'before', 'into', 'than', 'when', 'while', 'which', 'their', 'they', 'under', 'over', 'hours', 'hour', 'battery', 'price', 'typical']);
  const tokens = (s: string) =>
    new Set(
      s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !stop.has(w))
    );
  const ta = tokens(a);
  const tb = tokens(b);
  let shared = 0;
  for (const w of ta) if (tb.has(w)) shared++;
  return shared;
}

/** Simple contradiction detector when user adds new sources */
export function scanNewContradictions(
  projectId: string,
  sources: Source[],
  existing: Contradiction[]
): Contradiction[] {
  const pairKeys = new Set(
    existing.map((c) => [c.sourceA.sourceId, c.sourceB.sourceId].sort().join('|'))
  );
  const found: Contradiction[] = [];

  for (let i = 0; i < sources.length; i++) {
    for (let j = i + 1; j < sources.length; j++) {
      const a = sources[i];
      const b = sources[j];
      const key = [a.id, b.id].sort().join('|');
      if (pairKeys.has(key)) continue;

      for (const pa of a.passages) {
        const na = extractMetricTokens(pa.text);
        if (na.length === 0) continue;
        const matchB = b.passages.find((pb) => {
          const nb = extractMetricTokens(pb.text);
          const hasDiffNum = nb.some((x) => na.some((y) => x.unit === y.unit && x.num !== y.num));
          return hasDiffNum && sharedTopicKeywords(pa.text, pb.text) >= 1;
        });
        if (matchB) {
          pairKeys.add(key);
          found.push({
            id: uid('con'),
            projectId,
            topic: `Differing figure in ${a.topicGroup || trimClean(a.title, 32)}`,
            sourceA: { sourceId: a.id, passageId: pa.id, claimSummary: trimClean(pa.text, 145) },
            sourceB: { sourceId: b.id, passageId: matchB.id, claimSummary: trimClean(matchB.text, 145) },
            likelyReason: 'Compare publication dates, test conditions, or regional scope between the two sources.',
            resolution: 'unresolved',
          });
          break;
        }
      }
    }
  }
  return found;
}

/** Refresh Freshness & Blind-Spot alerts across a project */
export function runFreshnessAndGapAudit(
  project: Project,
  sources: Source[],
  sections: BriefSection[],
  existing: BlindSpot[]
): BlindSpot[] {
  const kept = existing.filter((b) => b.category !== 'outdated');
  const next: BlindSpot[] = [...kept];
  const seenSources = new Set(kept.map((b) => b.relatedSourceId).filter(Boolean));

  sources.forEach((src) => {
    const freshness = getFreshnessInfo(src.publishedDate, project.freshnessThresholdMonths);
    if (freshness.isOutdated && !seenSources.has(src.id)) {
      next.unshift({
        id: uid('bspt'),
        projectId: project.id,
        category: 'outdated',
        title: `Outdated source (${freshness.label})`,
        description: `"${src.title}" exceeds your ${project.freshnessThresholdMonths}-month freshness threshold.`,
        suggestedQuery: `${project.title} ${new Date().getFullYear()} update`,
        relatedSourceId: src.id,
        dismissed: false,
      });
    }
  });

  // Flag needs_source blocks if not already flagged
  const needsCount = sections.flatMap((s) => s.blocks).filter((b) => b.supportStatus === 'needs_source').length;
  if (needsCount > 0 && !next.some((b) => b.id === `auto-needs-${project.id}`)) {
    next.push({
      id: `auto-needs-${project.id}`,
      projectId: project.id,
      category: 'single_source',
      title: `${needsCount} brief claim${needsCount === 1 ? '' : 's'} need source proof`,
      description: 'Claims without linked passage IDs are flagged amber inside your Living Brief.',
      suggestedQuery: `${project.title} independent test data`,
      relatedSourceId: null,
      dismissed: false,
    });
  }

  return next;
}

/** Grounded Ask-Sources QA engine (pure local retrieval + optional plug-in LLM adapter) */
export function answerFromSavedSources(
  question: string,
  sources: Source[],
  allowGeneralKnowledge: boolean
): Omit<ChatMessage, 'id' | 'projectId' | 'createdAt'> {
  const stop = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'what', 'which', 'about', 'from', 'have', 'are', 'was', 'does', 'into', 'your', 'how', 'why', 'can']);
  const tokens = question
    .toLowerCase()
    .replace(/[^a-z0-9₹$\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stop.has(w));

  const scored: Array<{ passage: Passage; source: Source; score: number }> = [];
  for (const source of sources) {
    for (const passage of source.passages) {
      const lower = `${source.title} ${passage.text}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (lower.includes(t)) score += t.length >= 5 ? 3 : 2;
      }
      if (passage.isStarred && score > 0) score += 1;
      if (score > 0) scored.push({ passage, source, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const bestScore = scored[0]?.score ?? 0;
  const topHits = scored.filter((h) => h.score >= Math.max(2, bestScore * 0.55)).slice(0, 3);
  const validIds = new Set(sources.flatMap((s) => s.passages.map((p) => p.id)));

  if (topHits.length === 0) {
    if (allowGeneralKnowledge) {
      return {
        role: 'assistant',
        content:
          'None of your saved passages directly answer this yet. Drawing on general knowledge (unverified by your sources): consider checking official documentation, independent benchmarks, or primary papers addressing this angle and dropping them into your Sources pane for verification.',
        citationIds: [],
        supportStatus: 'inferred',
        usedGeneralKnowledge: true,
      };
    }
    return {
      role: 'assistant',
      content:
        'Your saved sources do not contain a direct passage answering this question yet. Drop a relevant article, PDF excerpt, or note into the left pane — or enable "Allow general knowledge" to brainstorm unverified angles.',
      citationIds: [],
      supportStatus: 'needs_source',
      usedGeneralKnowledge: false,
    };
  }

  const verified = verifyCitations(
    topHits.map((h) => h.passage.id),
    validIds,
    'supported'
  );
  const summaryLines = topHits.map((h) => {
    const snippet = h.passage.text.length > 180 ? `${h.passage.text.slice(0, 180)}…` : h.passage.text;
    const ts = h.passage.timestamp ? ` [${h.passage.timestamp}]` : '';
    return `According to ${h.source.title}${ts}: “${snippet}”`;
  });

  return {
    role: 'assistant',
    content: summaryLines.join(' '),
    citationIds: verified.citationIds,
    supportStatus: verified.supportStatus,
    usedGeneralKnowledge: false,
  };
}

/** Extract readable text from uploaded .txt / .md / basic .pdf files */
export async function extractUploadedFileText(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type.startsWith('text/')) {
    return await file.text();
  }
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    // Lightweight client-side text stream extraction for uncompressed/literal PDF text strings
    const buf = await file.arrayBuffer();
    const raw = new TextDecoder('latin1').decode(buf);
    const extracted: string[] = [];
    const re = /\(([^()\\]{8,260})\)\s*Tj/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw)) !== null && extracted.length < 80) {
      const cleaned = m[1].replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
      if (cleaned.length > 8) extracted.push(cleaned);
    }
    if (extracted.length > 0) return extracted.join('\n\n');
    return `PDF uploaded: ${file.name}. Automatic text extraction could not read compressed font streams in this PDF — paste the key sections below to index exact citation passages.`;
  }
  return `File attached: ${file.name}. Paste relevant text or transcript passages here so exact inline citations can link directly to them.`;
}
