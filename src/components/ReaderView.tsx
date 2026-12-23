import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  ExternalLink,
  Highlighter,
  MessageSquare,
  Plus,
  Quote,
  Star,
} from 'lucide-react';
import type { HighlightJumpTarget, Passage, Source } from '../types';
import { estimateReadMinutes, getFreshnessInfo } from '../services/researchEngine';

interface ReaderViewProps {
  source: Source | null;
  freshnessThresholdMonths: number;
  fontSize: 'sm' | 'md' | 'lg';
  readingWidth: 'narrow' | 'standard' | 'wide';
  jumpTarget: HighlightJumpTarget | null;
  onFontSizeChange: (s: 'sm' | 'md' | 'lg') => void;
  onWidthChange: (w: 'narrow' | 'standard' | 'wide') => void;
  onToggleStar: (sourceId: string, passageId: string) => void;
  onSaveSelection: (sourceId: string, passageId: string | null, text: string) => void;
  onSendToBrief: (text: string, citationIds: string[]) => void;
  onAskAbout: (text: string) => void;
  onReplaceSourceText: (sourceId: string, pasted: string) => void;
  onProgressChange: (sourceId: string, pct: number) => void;
}

export function ReaderView({
  source,
  freshnessThresholdMonths,
  fontSize,
  readingWidth,
  jumpTarget,
  onFontSizeChange,
  onWidthChange,
  onToggleStar,
  onSaveSelection,
  onSendToBrief,
  onAskAbout,
  onReplaceSourceText,
  onProgressChange,
}: ReaderViewProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [selectedSnippet, setSelectedSnippet] = useState<{ text: string; passageId: string | null } | null>(null);
  const [manualPasteOpen, setManualPasteOpen] = useState(false);
  const [manualText, setManualText] = useState('');

  // Smooth click-to-highlight exact passage jump
  useEffect(() => {
    if (!jumpTarget || !source || jumpTarget.sourceId !== source.id) return;
    const el = document.getElementById(`passage-${jumpTarget.passageId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [jumpTarget, source]);

  const handleMouseUp = () => {
    if (!source) return;
    const sel = window.getSelection();
    const raw = sel?.toString().trim() || '';
    if (raw.length < 12) {
      setSelectedSnippet(null);
      return;
    }
    const anchorEl = sel?.anchorNode?.parentElement?.closest('[data-passage-id]');
    const passageId = anchorEl?.getAttribute('data-passage-id') || null;
    setSelectedSnippet({ text: raw, passageId });
  };

  const handleScroll = () => {
    if (!source || !scrollRef.current) return;
    const el = scrollRef.current;
    const max = el.scrollHeight - el.clientHeight;
    if (max <= 0) {
      if (source.readProgress < 100) onProgressChange(source.id, 100);
      return;
    }
    const pct = Math.round((el.scrollTop / max) * 100);
    if (pct > source.readProgress + 10 || pct === 100) {
      onProgressChange(source.id, pct);
    }
  };

  if (!source) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <h2 className="font-serif-editorial text-2xl font-medium mb-2">Ready for your first source</h2>
        <p className="text-sm max-w-md" style={{ color: 'var(--muted)' }}>
          Drop a URL, PDF, YouTube transcript, or pasted article in the left pane to read clutter-free and anchor exact click-to-highlight citations.
        </p>
      </div>
    );
  }

  const fresh = getFreshnessInfo(source.publishedDate, freshnessThresholdMonths);
  const readMins = estimateReadMinutes(source.rawContent);
  const widthClass = readingWidth === 'narrow' ? 'max-w-xl' : readingWidth === 'wide' ? 'max-w-4xl' : 'max-w-2xl';
  const fontClass = fontSize === 'sm' ? 'text-[15px]' : fontSize === 'lg' ? 'text-[19px]' : 'text-[17px]';

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim()) return;
    onReplaceSourceText(source.id, manualText);
    setManualText('');
    setManualPasteOpen(false);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Compact Reader Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b text-xs"
        style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-3 min-w-0 font-mono-meta text-[11px]" style={{ color: 'var(--muted)' }}>
          <span className="inline-flex items-center gap-1">
            <Clock size={12} aria-hidden="true" />
            {readMins} min read
          </span>
          <span>{source.readProgress}% read</span>
          {source.url && (
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:underline truncate max-w-[180px]"
              style={{ color: 'var(--teal)' }}
            >
              Original
              <ExternalLink size={11} aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded border overflow-hidden" style={{ borderColor: 'var(--border)' }} role="group" aria-label="Reader font size">
            {(['sm', 'md', 'lg'] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={fontSize === s}
                onClick={() => onFontSizeChange(s)}
                className="px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                style={{
                  background: fontSize === s ? 'var(--ink)' : 'var(--surface)',
                  color: fontSize === s ? 'var(--bg)' : 'var(--ink-secondary)',
                }}
              >
                {s === 'sm' ? 'A-' : s === 'md' ? 'A' : 'A+'}
              </button>
            ))}
          </div>
          <div className="hidden sm:inline-flex rounded border overflow-hidden" style={{ borderColor: 'var(--border)' }} role="group" aria-label="Reader column width">
            {(['narrow', 'standard', 'wide'] as const).map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={readingWidth === w}
                onClick={() => onWidthChange(w)}
                className="px-2 py-0.5 text-[11px] capitalize cursor-pointer"
                style={{
                  background: readingWidth === w ? 'var(--ink)' : 'var(--surface)',
                  color: readingWidth === w ? 'var(--bg)' : 'var(--ink-secondary)',
                }}
              >
                {w === 'standard' ? 'Med' : w}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Text-selection action bar */}
      {selectedSnippet && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b text-xs"
          style={{ background: 'var(--amber-bg)', borderColor: 'var(--amber-border)', color: 'var(--ink)' }}
          role="toolbar"
          aria-label="Selection actions"
        >
          <span className="truncate max-w-xs font-medium italic font-serif-editorial">
            &ldquo;{selectedSnippet.text}&rdquo;
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onSaveSelection(source.id, selectedSnippet.passageId, selectedSnippet.text);
                setSelectedSnippet(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer"
              style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)' }}
            >
              <Highlighter size={12} aria-hidden="true" />
              Save Quote
            </button>
            <button
              type="button"
              onClick={() => {
                onSendToBrief(selectedSnippet.text, selectedSnippet.passageId ? [selectedSnippet.passageId] : []);
                setSelectedSnippet(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Plus size={12} aria-hidden="true" />
              Send to Brief
            </button>
            <button
              type="button"
              onClick={() => {
                onAskAbout(`Explain this passage: "${selectedSnippet.text.slice(0, 120)}"`);
                setSelectedSnippet(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer"
              style={{ background: 'var(--teal-bg)', borderColor: 'var(--teal-border)', color: 'var(--teal)' }}
            >
              <MessageSquare size={12} aria-hidden="true" />
              Ask About This
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Clutter-Free Reader Body */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onMouseUp={handleMouseUp}
        className="flex-1 min-h-0 overflow-y-auto pane-scroll px-5 sm:px-8 py-6"
      >
        <article className={`${widthClass} mx-auto`}>
          <header className="mb-6 pb-5 border-b" style={{ borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center gap-2 mb-2 text-xs font-mono-meta">
              <span
                className="px-2 py-0.5 rounded border font-semibold uppercase"
                style={{ background: 'var(--teal-bg)', borderColor: 'var(--teal-border)', color: 'var(--teal)' }}
              >
                {source.type === 'youtube' ? 'Transcript Mode' : source.type}
              </span>
              <span style={{ color: fresh.isOutdated ? 'var(--coral)' : 'var(--muted)' }}>
                {source.publishedDate ? `${source.publishedDate} (${fresh.label})` : fresh.label}
              </span>
            </div>
            <h1 className="font-serif-editorial text-2xl sm:text-3xl font-medium leading-tight mb-2">
              {source.title}
            </h1>
            {source.author && (
              <p className="text-sm" style={{ color: 'var(--muted)' }}>
                By {source.author}
              </p>
            )}
          </header>

          {/* Paywall / Manual Paste Recovery Card */}
          {source.fetchStatus === 'needs_manual_paste' && (
            <div
              className="mb-6 p-4 rounded-xl border space-y-3"
              style={{ background: 'var(--amber-bg)', borderColor: 'var(--amber-border)' }}
            >
              <div className="flex items-start gap-2.5 text-sm">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--amber)' }} aria-hidden="true" />
                <div>
                  <div className="font-semibold">Auto-fetch paused — paste article text to verify quotes</div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    {source.fetchNote}
                  </p>
                </div>
              </div>
              {!manualPasteOpen ? (
                <button
                  type="button"
                  onClick={() => setManualPasteOpen(true)}
                  className="px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Paste article text instead
                </button>
              ) : (
                <form onSubmit={handleManualSubmit} className="space-y-2">
                  <textarea
                    rows={6}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="Paste clean paragraphs or transcript lines separated by blank lines…"
                    className="w-full rounded-md border p-2.5 text-xs outline-none"
                    style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--ink)' }}
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      Index Passages
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualPasteOpen(false)}
                      className="px-3 py-1.5 rounded-md border text-xs cursor-pointer"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Passages / Transcript Anchors */}
          <div className={`space-y-4 font-serif-editorial ${fontClass} leading-[1.72]`}>
            {source.passages.map((p: Passage) => {
              const isJump = jumpTarget?.passageId === p.id && jumpTarget?.sourceId === source.id;
              return (
                <div
                  key={`${p.id}-${isJump ? jumpTarget.nonce : 'base'}`}
                  id={`passage-${p.id}`}
                  data-passage-id={p.id}
                  className={`group relative rounded-lg px-3.5 py-2.5 transition-colors ${
                    isJump ? 'passage-jump-highlight' : ''
                  }`}
                  style={{
                    background: isJump ? undefined : p.isStarred ? 'var(--amber-bg)' : 'transparent',
                    boxShadow: !isJump && p.isStarred ? 'inset 3px 0 0 var(--amber-border)' : undefined,
                  }}
                >
                  {p.timestamp && (
                    <button
                      type="button"
                      onClick={() => onToggleStar(source.id, p.id)}
                      title={`Timestamp ${p.timestamp} — click to highlight quote`}
                      aria-label={`Highlight passage at timestamp ${p.timestamp}`}
                      className="inline-flex items-center px-1.5 py-0.5 mr-2 rounded border font-mono-meta text-[11px] font-semibold align-baseline cursor-pointer hover:bg-[var(--amber-bg)]"
                      style={{
                        background: p.isStarred ? 'var(--amber-bg)' : 'var(--surface-subtle)',
                        borderColor: p.isStarred ? 'var(--amber-border)' : 'var(--border-strong)',
                        color: p.isStarred ? 'var(--amber)' : 'var(--teal)',
                      }}
                    >
                      [{p.timestamp}]
                    </button>
                  )}
                  <span>{p.text}</span>

                  {/* Subtle inline passage actions on hover/focus */}
                  <div className="no-print mt-1.5 flex items-center gap-2 text-[11px] font-sans opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => onToggleStar(source.id, p.id)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: p.isStarred ? 'var(--amber)' : 'var(--muted)' }}
                    >
                      <Star size={11} fill={p.isStarred ? 'currentColor' : 'none'} aria-hidden="true" />
                      {p.isStarred ? 'Starred' : 'Highlight'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendToBrief(p.text, [p.id])}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                    >
                      <Quote size={11} aria-hidden="true" />
                      Send to Brief
                    </button>
                  </div>

                  {p.userNote && (
                    <div
                      className="mt-2 pt-2 border-t text-xs font-sans"
                      style={{ borderColor: 'var(--amber-border)', color: 'var(--ink-secondary)' }}
                    >
                      <strong>Note:</strong> {p.userNote}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </article>
      </div>
    </div>
  );
}
