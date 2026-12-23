import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  FileText,
  Flag,
  Mic,
  Plus,
  Quote,
  Upload,
  Video,
  StickyNote,
  Globe,
  Check,
  ArrowUpRight,
} from 'lucide-react';
import type { CredibilityTier, Passage, Source } from '../types';
import { extractUploadedFileText, getFreshnessInfo } from '../services/researchEngine';

interface SourcesPaneProps {
  sources: Source[];
  activeSourceId: string | null;
  freshnessThresholdMonths: number;
  onSelectSource: (sourceId: string) => void;
  onToggleFlag: (sourceId: string) => void;
  onAddSource: (payload: { rawInput: string; title?: string; typeOverride?: Source['type'] }) => void;
  onJumpToPassage: (passageId: string) => void;
  onInsertQuoteToBrief: (text: string, citationIds: string[]) => void;
  onUpdateQuoteNote: (sourceId: string, passageId: string, note: string) => void;
  onNotify: (msg: string) => void;
  quickCaptureRef?: React.RefObject<HTMLTextAreaElement | null>;
}

const TIER_META: Record<CredibilityTier, { label: string; bg: string; color: string; border: string }> = {
  primary: { label: 'Primary / Paper', bg: 'var(--teal-bg)', color: 'var(--teal)', border: 'var(--teal-border)' },
  official_docs: { label: 'Official Docs', bg: 'var(--teal-bg)', color: 'var(--teal)', border: 'var(--teal-border)' },
  news: { label: 'News Report', bg: 'var(--indigo-bg)', color: 'var(--indigo)', border: 'var(--indigo-border)' },
  community: { label: 'Community', bg: 'var(--surface-subtle)', color: 'var(--ink-secondary)', border: 'var(--border)' },
  commercial: { label: 'Commercial', bg: 'var(--coral-bg)', color: 'var(--coral)', border: 'var(--coral-border)' },
  unknown: { label: 'Unclassified', bg: 'var(--surface-subtle)', color: 'var(--muted)', border: 'var(--border)' },
};

function SourceIcon({ type }: { type: Source['type'] }) {
  if (type === 'youtube') return <Video size={13} aria-hidden="true" />;
  if (type === 'pdf') return <FileText size={13} aria-hidden="true" />;
  if (type === 'note') return <StickyNote size={13} aria-hidden="true" />;
  return <Globe size={13} aria-hidden="true" />;
}

export function SourcesPane({
  sources,
  activeSourceId,
  freshnessThresholdMonths,
  onSelectSource,
  onToggleFlag,
  onAddSource,
  onJumpToPassage,
  onInsertQuoteToBrief,
  onUpdateQuoteNote,
  onNotify,
  quickCaptureRef,
}: SourcesPaneProps) {
  const [tab, setTab] = useState<'sources' | 'evidence'>('sources');
  const [filter, setFilter] = useState<'all' | 'unread' | 'flagged' | 'quotes'>('all');
  const [dropText, setDropText] = useState('');
  const [dropTitle, setDropTitle] = useState('');
  const [quoteSearch, setQuoteSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allQuotes = useMemo(() => {
    const out: Array<{ passage: Passage; source: Source }> = [];
    sources.forEach((src) => {
      src.passages.forEach((p) => {
        if (p.isStarred) out.push({ passage: p, source: src });
      });
    });
    if (!quoteSearch.trim()) return out;
    const q = quoteSearch.toLowerCase();
    return out.filter(
      (item) =>
        item.passage.text.toLowerCase().includes(q) ||
        item.source.title.toLowerCase().includes(q) ||
        (item.passage.themeTag || '').toLowerCase().includes(q) ||
        (item.passage.userNote || '').toLowerCase().includes(q)
    );
  }, [sources, quoteSearch]);

  const filteredSources = useMemo(() => {
    return sources.filter((src) => {
      if (filter === 'unread') return src.readProgress < 95;
      if (filter === 'flagged') return Boolean(src.isFlagged) || getFreshnessInfo(src.publishedDate, freshnessThresholdMonths).isOutdated;
      if (filter === 'quotes') return src.passages.some((p) => p.isStarred);
      return true;
    });
  }, [sources, filter, freshnessThresholdMonths]);

  const grouped = useMemo(() => {
    const groups = new Map<string, Source[]>();
    filteredSources.forEach((src) => {
      const g = src.topicGroup || 'General Sources';
      groups.set(g, [...(groups.get(g) || []), src]);
    });
    return Array.from(groups.entries());
  }, [filteredSources]);

  const handleDropSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dropText.trim()) return;
    onAddSource({ rawInput: dropText, title: dropTitle });
    setDropText('');
    setDropTitle('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const extracted = await extractUploadedFileText(file);
    onAddSource({
      rawInput: extracted,
      title: file.name,
      typeOverride: file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : file.type.startsWith('image/') ? 'image_ocr' : 'article',
    });
    e.target.value = '';
  };

  const handleVoiceNote = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void };
      webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void };
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      onNotify('Voice dictation unavailable in this browser — type or paste your note instead.');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      setRecording(true);
      rec.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript || '';
        if (transcript) setDropText((prev) => `${prev}${prev ? ' ' : ''}${transcript}`);
      };
      rec.onerror = () => setRecording(false);
      rec.onend = () => setRecording(false);
      rec.start();
    } catch {
      setRecording(false);
    }
  };

  const handleCopyQuote = async (p: Passage, src: Source) => {
    const formatted = `"${p.text}" — ${src.title}${src.publishedDate ? ` (${src.publishedDate.slice(0, 4)})` : ''}${src.url ? ` ${src.url}` : ''}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(p.id);
      onNotify('Quote + citation copied.');
      setTimeout(() => setCopiedId((cur) => (cur === p.id ? null : cur)), 1800);
    } catch {
      onNotify('Clipboard unavailable — select and copy manually.');
    }
  };

  return (
    <aside
      className="h-full flex flex-col border-r min-w-0"
      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      aria-label="Sources and evidence"
    >
      {/* Top toggle: Sources vs Evidence Bank */}
      <div className="flex border-b px-2 pt-2 gap-1" role="tablist" aria-label="Source pane view" style={{ borderColor: 'var(--border)' }}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'sources'}
          onClick={() => setTab('sources')}
          className="relative flex-1 py-2 text-xs font-semibold cursor-pointer rounded-t-md"
          style={{ color: tab === 'sources' ? 'var(--ink)' : 'var(--muted)' }}
        >
          Sources ({sources.length})
          {tab === 'sources' && (
            <span className="absolute inset-x-2 bottom-0 h-0.5" style={{ background: 'var(--accent)' }} />
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'evidence'}
          onClick={() => setTab('evidence')}
          className="relative flex-1 py-2 text-xs font-semibold cursor-pointer rounded-t-md"
          style={{ color: tab === 'evidence' ? 'var(--ink)' : 'var(--muted)' }}
        >
          Evidence ({allQuotes.length})
          {tab === 'evidence' && (
            <span className="absolute inset-x-2 bottom-0 h-0.5" style={{ background: 'var(--amber-border)' }} />
          )}
        </button>
      </div>

      {tab === 'sources' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Universal Drop Zone */}
          <form onSubmit={handleDropSubmit} className="p-2.5 border-b space-y-1.5" style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)' }}>
            <label htmlFor="universal-drop-input" className="sr-only">
              Paste URL, article text, YouTube transcript, or note
            </label>
            <textarea
              ref={quickCaptureRef}
              id="universal-drop-input"
              rows={2}
              value={dropText}
              onChange={(e) => setDropText(e.target.value)}
              placeholder="Drop URL, paste text, transcript [04:12], or quick note…"
              className="w-full rounded-md border px-2.5 py-1.5 text-xs resize-none outline-none"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            />
            {dropText.trim().length > 0 && (
              <input
                type="text"
                value={dropTitle}
                onChange={(e) => setDropTitle(e.target.value)}
                placeholder="Optional source title…"
                className="w-full rounded-md border px-2.5 py-1 text-xs outline-none"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
            )}
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.pdf,image/*"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium cursor-pointer hover:bg-[var(--surface-hover)]"
                  style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                  aria-label="Upload text, markdown, PDF, or image file"
                >
                  <Upload size={12} aria-hidden="true" />
                  File
                </button>
                <button
                  type="button"
                  onClick={handleVoiceNote}
                  aria-pressed={recording}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium cursor-pointer"
                  style={{
                    background: recording ? 'var(--coral-bg)' : 'var(--surface)',
                    borderColor: recording ? 'var(--coral-border)' : 'var(--border)',
                    color: recording ? 'var(--coral)' : 'var(--ink-secondary)',
                  }}
                  aria-label={recording ? 'Recording voice note' : 'Record voice note'}
                >
                  <Mic size={12} aria-hidden="true" />
                  {recording ? 'Rec…' : 'Voice'}
                </button>
              </div>
              <button
                type="submit"
                disabled={!dropText.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer disabled:opacity-45"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Plus size={12} aria-hidden="true" />
                Add
              </button>
            </div>
          </form>

          {/* Filter pills */}
          <div className="flex items-center gap-1 px-2.5 py-2 overflow-x-auto border-b" style={{ borderColor: 'var(--border)' }}>
            {(['all', 'unread', 'flagged', 'quotes'] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className="px-2 py-0.5 rounded-full border text-[11px] font-medium capitalize cursor-pointer shrink-0"
                style={{
                  background: filter === f ? 'var(--ink)' : 'transparent',
                  color: filter === f ? 'var(--bg)' : 'var(--ink-secondary)',
                  borderColor: filter === f ? 'var(--ink)' : 'var(--border)',
                }}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Grouped source list */}
          <div className="flex-1 min-h-0 overflow-y-auto pane-scroll p-2 space-y-3">
            {grouped.length === 0 ? (
              <p className="text-xs text-center py-8 px-3" style={{ color: 'var(--muted)' }}>
                No sources match this filter. Drop a URL, PDF, or text excerpt above.
              </p>
            ) : (
              grouped.map(([groupName, groupSources]) => (
                <div key={groupName}>
                  <div className="px-1.5 mb-1 font-mono-meta text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--muted)' }}>
                    {groupName}
                  </div>
                  <ul className="space-y-1.5">
                    {groupSources.map((src) => {
                      const tier = TIER_META[src.credibilityTier];
                      const fresh = getFreshnessInfo(src.publishedDate, freshnessThresholdMonths);
                      const isActive = src.id === activeSourceId;
                      const quoteCount = src.passages.filter((p) => p.isStarred).length;

                      return (
                        <li key={src.id}>
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => onSelectSource(src.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectSource(src.id);
                              }
                            }}
                            className="p-2.5 rounded-lg border text-left cursor-pointer transition-colors"
                            style={{
                              background: isActive ? 'var(--surface-subtle)' : 'var(--surface)',
                              borderColor: isActive ? 'var(--accent)' : 'var(--border)',
                            }}
                          >
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold leading-snug line-clamp-2">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0 mt-0.5"
                                  style={{
                                    background: src.readProgress >= 90 ? 'var(--teal)' : src.readProgress > 0 ? 'var(--amber-border)' : 'var(--border-strong)',
                                  }}
                                  title={src.readProgress >= 90 ? 'Read' : src.readProgress > 0 ? 'In progress' : 'Unread'}
                                />
                                {src.title}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleFlag(src.id);
                                }}
                                aria-label={src.isFlagged ? `Unflag ${src.title}` : `Flag ${src.title}`}
                                className="p-0.5 rounded hover:bg-[var(--surface-hover)] shrink-0 cursor-pointer"
                                style={{ color: src.isFlagged ? 'var(--coral)' : 'var(--muted)' }}
                              >
                                <Flag size={12} fill={src.isFlagged ? 'currentColor' : 'none'} aria-hidden="true" />
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                              <span
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10.5px] font-mono-meta font-medium"
                                style={{ background: tier.bg, color: tier.color, borderColor: tier.border }}
                              >
                                <SourceIcon type={src.type} />
                                {tier.label}
                              </span>
                              <span
                                className="inline-flex items-center gap-0.5 text-[10.5px] font-mono-meta"
                                style={{ color: fresh.isOutdated ? 'var(--coral)' : 'var(--muted)' }}
                              >
                                {fresh.isOutdated && <AlertTriangle size={11} aria-hidden="true" />}
                                {fresh.label}
                              </span>
                              {quoteCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-[10.5px] font-mono-meta" style={{ color: 'var(--amber)' }}>
                                  <Quote size={10} aria-hidden="true" />
                                  {quoteCount}
                                </span>
                              )}
                            </div>

                            {src.fetchStatus === 'needs_manual_paste' && (
                              <div className="mt-1.5 text-[10.5px] font-medium" style={{ color: 'var(--amber)' }}>
                                Paste text needed for citations
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        /* Evidence Bank Tab */
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="p-2.5 border-b" style={{ borderColor: 'var(--border)' }}>
            <label htmlFor="quote-bank-search" className="sr-only">
              Search saved highlights and quotes
            </label>
            <input
              id="quote-bank-search"
              type="search"
              value={quoteSearch}
              onChange={(e) => setQuoteSearch(e.target.value)}
              placeholder="Filter quotes, tags, or notes…"
              className="w-full rounded-md border px-2.5 py-1.5 text-xs outline-none"
              style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            />
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pane-scroll p-2.5 space-y-2.5">
            {allQuotes.length === 0 ? (
              <p className="text-xs text-center py-8 px-3" style={{ color: 'var(--muted)' }}>
                No saved quotes yet. Star a passage or highlight text in the Reader to build your Evidence Bank.
              </p>
            ) : (
              allQuotes.map(({ passage, source }) => (
                <div
                  key={passage.id}
                  className="p-3 rounded-lg border space-y-2"
                  style={{ background: 'var(--surface-subtle)', borderColor: 'var(--amber-border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono-meta font-semibold truncate" style={{ color: 'var(--amber)' }}>
                      {passage.themeTag || 'Quote'} {passage.timestamp ? `· ${passage.timestamp}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToPassage(passage.id)}
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium cursor-pointer shrink-0 hover:underline"
                      style={{ color: 'var(--teal)' }}
                    >
                      Source
                      <ArrowUpRight size={11} aria-hidden="true" />
                    </button>
                  </div>
                  <blockquote className="font-serif-editorial text-[13px] leading-relaxed italic" style={{ color: 'var(--ink)' }}>
                    &ldquo;{passage.text}&rdquo;
                  </blockquote>
                  <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                    {source.title}
                  </div>
                  <input
                    type="text"
                    aria-label="Personal note on quote"
                    defaultValue={passage.userNote || ''}
                    placeholder="Add a note…"
                    onBlur={(e) => {
                      if (e.target.value !== (passage.userNote || '')) {
                        onUpdateQuoteNote(source.id, passage.id, e.target.value);
                      }
                    }}
                    className="w-full rounded border px-2 py-1 text-[11px] outline-none"
                    style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyQuote(passage, source)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium cursor-pointer hover:bg-[var(--surface-hover)]"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      {copiedId === passage.id ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                      {copiedId === passage.id ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onInsertQuoteToBrief(passage.text, [passage.id])}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      Insert in Brief
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
