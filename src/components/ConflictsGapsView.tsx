import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Copy,
  EyeOff,
  Scale,
  Search,
} from 'lucide-react';
import { useState } from 'react';
import type { BlindSpot, ConflictResolution, Contradiction, Passage, Source } from '../types';

interface ConflictsGapsViewProps {
  contradictions: Contradiction[];
  blindSpots: BlindSpot[];
  passageIndex: Map<string, { passage: Passage; source: Source; sourceNumber: number }>;
  onResolveConflict: (id: string, res: ConflictResolution) => void;
  onDismissBlindSpot: (id: string) => void;
  onJumpToCitation: (passageId: string) => void;
  onNotify: (msg: string) => void;
}

const RES_LABEL: Record<ConflictResolution, string> = {
  unresolved: 'Unresolved',
  prefer_a: 'Preferred A',
  prefer_b: 'Preferred B',
  keep_both: 'Kept Both',
  dismissed: 'Dismissed',
};

export function ConflictsGapsView({
  contradictions,
  blindSpots,
  passageIndex,
  onResolveConflict,
  onDismissBlindSpot,
  onJumpToCitation,
  onNotify,
}: ConflictsGapsViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyQuery = async (id: string, query: string) => {
    try {
      await navigator.clipboard.writeText(query);
      setCopiedId(id);
      onNotify(`Search query copied: "${query}"`);
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
    } catch {
      onNotify('Clipboard unavailable — copy query manually.');
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pane-scroll p-4 sm:p-6 space-y-8">
      {/* Side-by-side Contradiction Cards */}
      <section aria-label="Contradictions between sources">
        <div className="mb-4">
          <p className="font-mono-meta text-[11px] uppercase tracking-wider font-semibold flex items-center gap-1.5" style={{ color: 'var(--coral)' }}>
            <Scale size={13} aria-hidden="true" />
            Contradiction Finder
          </p>
          <h2 className="font-serif-editorial text-2xl font-medium">
            {contradictions.filter((c) => c.resolution === 'unresolved').length} Unresolved Disagreements
          </h2>
        </div>

        {contradictions.length === 0 ? (
          <div className="p-6 rounded-xl border text-center text-sm" style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}>
            No conflicts detected yet. Adding sources with different figures, prices, or conclusions surfaces them here automatically.
          </div>
        ) : (
          <div className="space-y-4">
            {contradictions.map((con) => {
              const infoA = passageIndex.get(con.sourceA.passageId);
              const infoB = passageIndex.get(con.sourceB.passageId);
              return (
                <article
                  key={con.id}
                  className="rounded-xl border overflow-hidden"
                  style={{
                    background: 'var(--surface)',
                    borderColor: con.resolution === 'unresolved' ? 'var(--coral-border)' : 'var(--border)',
                  }}
                >
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b"
                    style={{
                      background: con.resolution === 'unresolved' ? 'var(--coral-bg)' : 'var(--surface-subtle)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <h3 className="text-sm font-semibold">{con.topic}</h3>
                    <span
                      className="px-2 py-0.5 rounded border text-[10.5px] font-mono-meta font-semibold"
                      style={{
                        background: 'var(--surface)',
                        borderColor: con.resolution === 'unresolved' ? 'var(--coral-border)' : 'var(--teal-border)',
                        color: con.resolution === 'unresolved' ? 'var(--coral)' : 'var(--teal)',
                      }}
                    >
                      {RES_LABEL[con.resolution]}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x" style={{ borderColor: 'var(--border)' }}>
                    {[
                      { side: 'A', data: con.sourceA, info: infoA },
                      { side: 'B', data: con.sourceB, info: infoB },
                    ].map(({ side, data, info }) => (
                      <div key={side} className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-meta text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                            Source {side} · {info?.source.publishedDate?.slice(0, 7) || 'Date unknown'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onJumpToCitation(data.passageId)}
                            className="inline-flex items-center gap-0.5 text-[11px] font-semibold cursor-pointer hover:underline"
                            style={{ color: 'var(--teal)' }}
                          >
                            Jump to quote
                            <ArrowUpRight size={12} aria-hidden="true" />
                          </button>
                        </div>
                        <div className="text-xs font-semibold">{info?.source.title || 'Saved source'}</div>
                        <p className="font-serif-editorial italic text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                          &ldquo;{data.claimSummary}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>

                  <div
                    className="px-4 py-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
                  >
                    <p style={{ color: 'var(--ink-secondary)' }}>
                      <strong>Likely reason:</strong> {con.likelyReason}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onResolveConflict(con.id, 'prefer_b')}
                        className="px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                        style={{ background: 'var(--teal-bg)', borderColor: 'var(--teal-border)', color: 'var(--teal)' }}
                      >
                        Prefer Newer / B
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveConflict(con.id, 'keep_both')}
                        className="px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer"
                        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        Keep Both
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveConflict(con.id, 'dismissed')}
                        className="px-2 py-1 rounded border text-[11px] cursor-pointer"
                        style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Blind-Spot & What You Haven't Checked Yet */}
      <section aria-label="Blind spots and missing angles">
        <div className="mb-4">
          <p className="font-mono-meta text-[11px] uppercase tracking-wider font-semibold flex items-center gap-1.5" style={{ color: 'var(--amber)' }}>
            <AlertTriangle size={13} aria-hidden="true" />
            Blind Spots & Freshness
          </p>
          <h2 className="font-serif-editorial text-2xl font-medium">
            What You Haven&rsquo;t Checked Yet
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {blindSpots.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              All surfaced blind spots addressed. Run Freshness Check from the top bar anytime.
            </p>
          ) : (
            blindSpots.map((spot) => (
              <div
                key={spot.id}
                className="p-4 rounded-xl border flex flex-col gap-2.5"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="px-2 py-0.5 rounded border text-[10.5px] font-mono-meta font-semibold uppercase"
                    style={{
                      background: spot.category === 'outdated' ? 'var(--coral-bg)' : 'var(--amber-bg)',
                      borderColor: spot.category === 'outdated' ? 'var(--coral-border)' : 'var(--amber-border)',
                      color: spot.category === 'outdated' ? 'var(--coral)' : 'var(--amber)',
                    }}
                  >
                    {spot.category.replace('_', ' ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDismissBlindSpot(spot.id)}
                    aria-label={`Dismiss ${spot.title}`}
                    className="p-1 rounded hover:bg-[var(--surface-hover)] cursor-pointer"
                    style={{ color: 'var(--muted)' }}
                  >
                    <EyeOff size={13} aria-hidden="true" />
                  </button>
                </div>

                <h3 className="text-sm font-semibold">{spot.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {spot.description}
                </p>

                <button
                  type="button"
                  onClick={() => handleCopyQuery(spot.id, spot.suggestedQuery)}
                  className="mt-auto inline-flex items-center justify-between gap-2 px-3 py-1.5 rounded-md border text-[11px] font-mono-meta cursor-pointer hover:bg-[var(--surface-hover)] text-left"
                  style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
                    <Search size={11} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">{spot.suggestedQuery}</span>
                  </span>
                  {copiedId === spot.id ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
