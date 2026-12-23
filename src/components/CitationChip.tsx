import { useRef, useState } from 'react';
import type { Passage, Source } from '../types';

interface CitationChipProps {
  passageId: string;
  passageInfo?: { passage: Passage; source: Source; sourceNumber: number };
  onJump: (passageId: string) => void;
  tooltipAlign?: 'left' | 'right' | 'center';
}

const TIER_LABEL: Record<Source['credibilityTier'], string> = {
  primary: 'Primary / Paper',
  official_docs: 'Official Docs',
  news: 'News Report',
  community: 'Community',
  commercial: 'Commercial',
  unknown: 'Source',
};

export function CitationChip({
  passageId,
  passageInfo,
  onJump,
}: CitationChipProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [tipPos, setTipPos] = useState<{ left: number; top: number; above: boolean } | null>(null);

  if (!passageInfo) {
    return (
      <span
        className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded text-[11px] font-mono-meta border"
        style={{ background: 'var(--amber-bg)', color: 'var(--amber)', borderColor: 'var(--amber-border)' }}
        title="Source passage missing"
      >
        [?]
      </span>
    );
  }

  const { passage, source, sourceNumber } = passageInfo;
  const snippet = passage.text.length > 140 ? `${passage.text.slice(0, 140).replace(/\s+\S*$/, '')}…` : passage.text;

  const openTip = () => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tipW = Math.min(288, window.innerWidth - 24);
    const left = Math.max(12, Math.min(window.innerWidth - tipW - 12, rect.left + rect.width / 2 - tipW / 2));
    const above = rect.top > 180;
    const top = above ? rect.top - 8 : rect.bottom + 8;
    setTipPos({ left, top, above });
  };

  return (
    <span
      className="relative inline-block align-baseline mx-0.5"
      onMouseEnter={openTip}
      onMouseLeave={() => setTipPos(null)}
      onFocus={openTip}
      onBlur={() => setTipPos(null)}
    >
      <button
        ref={btnRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setTipPos(null);
          onJump(passageId);
        }}
        aria-label={`Jump to citation ${sourceNumber}: ${source.title}`}
        className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded text-[11px] font-mono-meta font-semibold leading-5 border cursor-pointer transition-colors"
        style={{
          background: 'var(--amber-bg)',
          color: 'var(--amber)',
          borderColor: 'var(--amber-border)',
        }}
      >
        [{sourceNumber}{passage.timestamp ? `·${passage.timestamp}` : ''}]
      </button>

      {tipPos && (
        <span
          role="tooltip"
          className="no-print fixed z-[90] w-[min(288px,calc(100vw-24px))] p-2.5 rounded-lg border shadow-xl text-left pointer-events-none"
          style={{
            left: `${tipPos.left}px`,
            top: `${tipPos.top}px`,
            transform: tipPos.above ? 'translateY(-100%)' : 'none',
            background: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--ink)',
          }}
        >
          <span className="flex items-center justify-between gap-2 mb-1">
            <span
              className="text-[11px] font-mono-meta font-semibold truncate"
              style={{ color: 'var(--teal)' }}
            >
              {TIER_LABEL[source.credibilityTier]}
            </span>
            <span className="text-[11px] font-mono-meta shrink-0" style={{ color: 'var(--muted)' }}>
              {source.publishedDate ? source.publishedDate.slice(0, 4) : 'n.d.'}
            </span>
          </span>
          <span className="block text-xs font-semibold mb-1 leading-snug">{source.title}</span>
          <span
            className="block text-[11.5px] leading-relaxed italic font-serif-editorial"
            style={{ color: 'var(--ink-secondary)' }}
          >
            &ldquo;{snippet}&rdquo;
          </span>
        </span>
      )}
    </span>
  );
}
