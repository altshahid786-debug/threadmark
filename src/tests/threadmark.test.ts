import { describe, expect, it } from 'vitest';
import { createSeedState } from '../data/seedData';
import {
  answerFromSavedSources,
  detectInputKind,
  generatePendingDiffsForSource,
  getFreshnessInfo,
  parseContentIntoPassages,
  scanNewContradictions,
  verifyCitations,
} from '../services/researchEngine';
import {
  buildAndroidBackupJson,
  buildMarkdownExport,
  buildMatrixCsv,
  buildProjectBackupJson,
  formatCitation,
  parseAndroidBackupToWorkspace,
} from '../services/exportEngine';
import { findOfflineCachedMatches, normalizeSearchQuery } from '../services/onlineSearch';

describe('seedData referential integrity', () => {
  it('ensures every seeded citationId links to a real Passage with matching rawContent offsets', () => {
    const state = createSeedState();
    const passageMap = new Map<string, string>();
    for (const src of state.sources) {
      for (const p of src.passages) {
        passageMap.set(p.id, src.projectId);
        expect(src.rawContent.slice(p.startOffset, p.endOffset)).toBe(p.text);
      }
    }

    for (const sec of state.briefSections) {
      for (const blk of sec.blocks) {
        for (const cid of blk.citationIds) {
          expect(passageMap.get(cid)).toBe(sec.projectId);
        }
      }
    }

    for (const con of state.contradictions) {
      expect(passageMap.get(con.sourceA.passageId)).toBe(con.projectId);
      expect(passageMap.get(con.sourceB.passageId)).toBe(con.projectId);
    }

    for (const mat of state.matrices) {
      for (const attr of mat.attributes) {
        for (const cell of Object.values(attr.cells)) {
          for (const cid of cell.citationIds) {
            expect(passageMap.get(cid)).toBe(mat.projectId);
          }
        }
      }
    }
  });
});

describe('researchEngine', () => {
  it('detects URLs, YouTube, PDF URLs, transcripts, and raw notes', () => {
    expect(detectInputKind('https://www.youtube.com/watch?v=abc').kind).toBe('youtube');
    expect(detectInputKind('https://example.org/paper.pdf').kind).toBe('pdf_url');
    expect(detectInputKind('https://news.example.com/article').kind).toBe('url');
    expect(detectInputKind('[04:12] Here we test the battery drain.').kind).toBe('transcript');
    expect(detectInputKind('Plain pasted research paragraph.').kind).toBe('text');
  });

  it('parses timestamped transcripts into accurate Passage offsets', () => {
    const parsed = parseContentIntoPassages(
      's1',
      '[01:15] First point about display gamut.\n\n[04:12] Second point about RTX exports.'
    );
    expect(parsed.passages).toHaveLength(2);
    expect(parsed.passages[0].timestamp).toBe('01:15');
    expect(parsed.passages[1].timestamp).toBe('04:12');
    expect(parsed.normalized.slice(parsed.passages[1].startOffset, parsed.passages[1].endOffset)).toBe(
      parsed.passages[1].text
    );
  });

  it('strips invalid citationIds and downgrades uncited claims to needs_source', () => {
    const valid = new Set(['p-1', 'p-2']);
    expect(verifyCitations(['p-1', 'fake-999'], valid)).toEqual({
      citationIds: ['p-1'],
      supportStatus: 'supported',
    });
    expect(verifyCitations(['fake-999'], valid)).toEqual({
      citationIds: [],
      supportStatus: 'needs_source',
    });
  });

  it('flags outdated sources beyond project threshold', () => {
    expect(getFreshnessInfo('2024-03-11', 12).isOutdated).toBe(true);
    expect(getFreshnessInfo('2026-10-01', 12).isOutdated).toBe(false);
    expect(getFreshnessInfo(null, 12)).toEqual({ label: 'Date unknown', ageMonths: null, isOutdated: false });
  });

  it('generates non-destructive diffs and detects numeric conflicts on new sources', () => {
    const state = createSeedState();
    const pSources = state.sources.filter((s) => s.projectId === 'proj-laptops');
    const pSections = state.briefSections.filter((s) => s.projectId === 'proj-laptops');
    const newParsed = parseContentIntoPassages(
      'src-new',
      'Independent lab measured IdeaPad Slim 5 battery rundown at 9 hours during editing.'
    );
    const newSrc = {
      id: 'src-new',
      projectId: 'proj-laptops',
      type: 'article' as const,
      credibilityTier: 'news' as const,
      title: 'New Battery Test',
      author: 'Lab X',
      url: null,
      publishedDate: '2026-12-01',
      addedAt: '2026-12-22T00:00:00Z',
      fetchStatus: 'parsed' as const,
      readProgress: 0,
      rawContent: newParsed.normalized,
      passages: newParsed.passages,
    };
    const diffs = generatePendingDiffsForSource(newSrc, pSections, pSources.flatMap((s) => s.passages));
    expect(diffs.length).toBeGreaterThanOrEqual(2);
    expect(diffs.some((d) => d.action === 'conflict_flag')).toBe(true);

    const newCons = scanNewContradictions('proj-laptops', [...pSources, newSrc], state.contradictions);
    expect(newCons.length).toBeGreaterThan(0);
  });

  it('answers strictly from saved sources and flags general-knowledge fallback separately', () => {
    const state = createSeedState();
    const lapSources = state.sources.filter((s) => s.projectId === 'proj-laptops');
    const hit = answerFromSavedSources('Which laptop has 100% sRGB display?', lapSources, false);
    expect(hit.usedGeneralKnowledge).toBe(false);
    expect(hit.citationIds.length).toBeGreaterThan(0);

    const missStrict = answerFromSavedSources('What is the GDP of Mars in 2099?', lapSources, false);
    expect(missStrict.supportStatus).toBe('needs_source');
    expect(missStrict.usedGeneralKnowledge).toBe(false);

    const missFallback = answerFromSavedSources('What is the GDP of Mars in 2099?', lapSources, true);
    expect(missFallback.usedGeneralKnowledge).toBe(true);
    expect(missFallback.supportStatus).toBe('inferred');
  });
});

describe('exportEngine', () => {
  it('formats Markdown with footnotes, CSV matrix, citations, and portable JSON backup', () => {
    const state = createSeedState();
    const proj = state.projects[0];
    const secs = state.briefSections.filter((s) => s.projectId === proj.id);
    const srcs = state.sources.filter((s) => s.projectId === proj.id);
    const mat = state.matrices.find((m) => m.projectId === proj.id)!;

    const md = buildMarkdownExport(proj, secs, srcs, mat);
    expect(md).toContain('# Best budget laptops for editing under ₹55,000');
    expect(md).toContain('[^1]:');
    expect(md).toContain('| Attribute | IdeaPad Slim 5');

    const csv = buildMatrixCsv(mat);
    expect(csv.split('\n').length).toBe(mat.attributes.length + 1);

    expect(formatCitation(srcs[0], 'apa7')).toContain('(');
    expect(formatCitation(srcs[0], 'mla9')).toContain('"');
    expect(formatCitation(srcs[0], 'chicago')).toContain('Published');
    expect(formatCitation(srcs[0], 'inline')).toContain('[Lenovo');

    const backup = JSON.parse(buildProjectBackupJson(state, proj.id));
    expect(backup.projects).toHaveLength(1);
    expect(backup.sources).toHaveLength(srcs.length);

    const androidPayloadRaw = buildAndroidBackupJson(proj, secs, srcs);
    const androidPayload = JSON.parse(androidPayloadRaw);
    expect(androidPayload.schemaVersion).toBe(1);
    expect(androidPayload.project.mode).toBe('BUYER');
    expect(androidPayload.sources).toHaveLength(srcs.length);

    const roundtrip = parseAndroidBackupToWorkspace(androidPayload);
    expect(roundtrip).not.toBeNull();
    expect(roundtrip!.project.id).toBe(proj.id);
    expect(roundtrip!.project.mode).toBe('buyer');
    expect(roundtrip!.sources).toHaveLength(srcs.length);
    expect(roundtrip!.briefSections).toHaveLength(secs.length);
  });
});

describe('onlineSearch offline vault', () => {
  it('normalizes queries and serves exact and fuzzy cached matches offline', () => {
    const cached = [
      {
        normalizedQuery: 'solid state batteries',
        displayQuery: 'Solid State Batteries',
        providerSummary: 'Wikipedia (1)',
        searchedAt: '2026-12-23T00:00:00Z',
        lastOpenedAt: '2026-12-23T00:00:00Z',
        results: [
          {
            id: 'wiki-1',
            title: 'Solid-state battery',
            url: 'https://en.wikipedia.org/wiki/Solid-state_battery',
            snippet: 'A solid-state battery uses solid electrodes and a solid electrolyte.',
            provider: 'wikipedia' as const,
            domain: 'en.wikipedia.org',
            credibilityTier: 'news' as const,
            publishedDate: '2026-11-01',
            author: 'Wikipedia Contributors',
          },
        ],
      },
    ];

    expect(normalizeSearchQuery('  Solid   State  Batteries ')).toBe('solid state batteries');
    const exact = findOfflineCachedMatches('SOLID STATE BATTERIES', cached);
    expect(exact.exact).not.toBeNull();
    expect(exact.exact!.results).toHaveLength(1);

    const fuzzy = findOfflineCachedMatches('electrolyte', cached);
    expect(fuzzy.exact).toBeNull();
    expect(fuzzy.matchingResults).toHaveLength(1);
    expect(fuzzy.matchingResults[0].result.title).toBe('Solid-state battery');
  });
});
