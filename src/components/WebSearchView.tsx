import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  ExternalLink,
  Globe,
  HardDrive,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wifi,
  WifiOff,
  Download,
} from 'lucide-react';
import type {
  CachedSearchRecord,
  OnlineSearchProvider,
  OnlineSearchResult,
  Source,
} from '../types';
import {
  fetchFullTextForOfflineSave,
  findOfflineCachedMatches,
  normalizeSearchQuery,
  runLiveInternetSearch,
} from '../services/onlineSearch';

interface WebSearchViewProps {
  initialQuery?: string;
  cachedSearches: CachedSearchRecord[];
  existingSources: Source[];
  customSearchEndpoint?: string;
  hasActiveProject: boolean;
  onCacheSearch: (record: CachedSearchRecord) => void;
  onDeleteCachedSearch: (normalizedQuery: string) => void;
  onSaveResultOffline: (result: OnlineSearchResult, fullText: string) => void;
  onNotify: (msg: string) => void;
  compactHeader?: boolean;
}

const PROVIDER_META: Record<OnlineSearchProvider, { label: string; color: string; bg: string }> = {
  wikipedia: { label: 'Wikipedia', color: 'var(--teal)', bg: 'var(--teal-bg)' },
  openalex: { label: 'Academic Paper', color: 'var(--teal)', bg: 'var(--teal-bg)' },
  hackernews: { label: 'Web / Tech', color: 'var(--amber)', bg: 'var(--amber-bg)' },
  duckduckgo: { label: 'Web', color: 'var(--teal)', bg: 'var(--teal-bg)' },
  custom: { label: 'Custom Web', color: 'var(--amber)', bg: 'var(--amber-bg)' },
};

function relativeDate(iso: string): string {
  const diffMs = Date.now() - Date.parse(iso);
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function WebSearchView({
  initialQuery = '',
  cachedSearches,
  existingSources,
  customSearchEndpoint,
  hasActiveProject,
  onCacheSearch,
  onDeleteCachedSearch,
  onSaveResultOffline,
  onNotify,
  compactHeader = false,
}: WebSearchViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [activeResults, setActiveResults] = useState<OnlineSearchResult[]>([]);
  const [statusLabel, setStatusLabel] = useState<string>('');
  const [sourceMode, setSourceMode] = useState<'none' | 'cached' | 'live' | 'fuzzy_offline'>('none');
  const [searchedAt, setSearchedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [providerFilter, setProviderFilter] = useState<'all' | OnlineSearchProvider>('all');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onUp = () => setIsOnline(true);
    const onDown = () => setIsOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  const savedUrls = useMemo(
    () =>
      new Set(
        existingSources
          .map((s) => s.url?.replace(/\/+$/, '').toLowerCase())
          .filter(Boolean) as string[]
      ),
    [existingSources]
  );

  const runSearch = async (rawQuery: string, forceLive = false) => {
    const q = rawQuery.trim();
    if (!q) return;
    setQuery(q);
    setProviderFilter('all');

    const { exact, matchingResults } = findOfflineCachedMatches(q, cachedSearches);

    // 1. Always serve cached results instantaneously unless user explicitly asked to refresh live
    if (exact && !forceLive) {
      setActiveResults(exact.results);
      setStatusLabel(exact.providerSummary);
      setSearchedAt(exact.searchedAt);
      setSourceMode('cached');
      onCacheSearch({ ...exact, lastOpenedAt: new Date().toISOString() });
      onNotify(`Loaded ${exact.results.length} saved results from offline cache.`);
      return;
    }

    // 2. If offline, fall back gracefully to fuzzy matches across ALL saved searches
    if (!isOnline) {
      if (matchingResults.length > 0) {
        setActiveResults(matchingResults.map((m) => m.result));
        setStatusLabel(`Offline vault match across saved searches`);
        setSearchedAt(matchingResults[0].record.searchedAt);
        setSourceMode('fuzzy_offline');
        onNotify(`Offline: showing ${matchingResults.length} cached results from your vault.`);
      } else {
        setActiveResults([]);
        setSourceMode('fuzzy_offline');
        setStatusLabel('You are offline and this query has not been searched yet.');
      }
      return;
    }

    // 3. Query live public internet APIs and persist every result permanently offline
    setLoading(true);
    try {
      const batch = await runLiveInternetSearch(q, customSearchEndpoint);
      const now = new Date().toISOString();
      if (batch.results.length > 0) {
        const record: CachedSearchRecord = {
          normalizedQuery: normalizeSearchQuery(q),
          displayQuery: q,
          results: batch.results,
          providerSummary: batch.providerSummary,
          searchedAt: now,
          lastOpenedAt: now,
        };
        onCacheSearch(record);
        setActiveResults(batch.results);
        setStatusLabel(batch.providerSummary + (batch.errors.length ? ` (unavailable: ${batch.errors.join(', ')})` : ''));
        setSearchedAt(now);
        setSourceMode('live');
        onNotify(`Found & cached ${batch.results.length} web results offline.`);
      } else if (matchingResults.length > 0) {
        setActiveResults(matchingResults.map((m) => m.result));
        setStatusLabel('Live APIs returned no new hits — showing closest cached results.');
        setSourceMode('fuzzy_offline');
      } else {
        setActiveResults([]);
        setSourceMode('live');
        setStatusLabel(
          batch.errors.length > 0
            ? `Could not reach live providers (${batch.errors.join(', ')}). Use direct web links below.`
            : 'No matching results found — try broader terms or open direct web search below.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // Run initial query if supplied from Hub
  useEffect(() => {
    if (initialQuery.trim()) {
      void runSearch(initialQuery, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleSaveOne = async (result: OnlineSearchResult) => {
    setSavingId(result.id);
    try {
      const fullText = await fetchFullTextForOfflineSave(result);
      // Also upgrade the cached copy inside offline vault so fullText persists permanently
      const norm = normalizeSearchQuery(query);
      const existingRec = cachedSearches.find((c) => c.normalizedQuery === norm);
      if (existingRec) {
        onCacheSearch({
          ...existingRec,
          results: existingRec.results.map((r) => (r.id === result.id ? { ...r, fullText } : r)),
        });
      }
      onSaveResultOffline({ ...result, fullText }, fullText);
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveAll = async () => {
    const unsaved = filteredResults.filter((r) => !savedUrls.has(r.url.replace(/\/+$/, '').toLowerCase())).slice(0, 5);
    if (unsaved.length === 0) return;
    setSavingAll(true);
    try {
      for (const r of unsaved) {
        await handleSaveOne(r);
      }
      onNotify(`Saved ${unsaved.length} web sources permanently offline.`);
    } finally {
      setSavingAll(false);
    }
  };

  const filteredResults = useMemo(() => {
    if (providerFilter === 'all') return activeResults;
    return activeResults.filter((r) => r.provider === providerFilter);
  }, [activeResults, providerFilter]);

  const encodedQ = encodeURIComponent(query.trim() || 'research');

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pane-scroll p-4 sm:p-6 space-y-5">
      {/* Header + Search Bar */}
      <div className="space-y-3">
        {!compactHeader && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono-meta text-[11px] uppercase tracking-wider font-semibold flex items-center gap-1.5" style={{ color: 'var(--teal)' }}>
                <Globe size={13} aria-hidden="true" />
                Live Internet Search & Offline Vault
              </p>
              <h2 className="font-serif-editorial text-2xl font-medium">
                Search once online, keep forever offline
              </h2>
            </div>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-mono-meta font-semibold"
              style={{
                background: isOnline ? 'var(--teal-bg)' : 'var(--amber-bg)',
                borderColor: isOnline ? 'var(--teal-border)' : 'var(--amber-border)',
                color: isOnline ? 'var(--teal)' : 'var(--amber)',
              }}
            >
              {isOnline ? <Wifi size={12} aria-hidden="true" /> : <WifiOff size={12} aria-hidden="true" />}
              {isOnline ? 'Online' : 'Offline — Vault Only'}
            </span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(query, false);
          }}
          className="flex flex-wrap sm:flex-nowrap items-center gap-2"
        >
          <div
            className="flex-1 min-w-[200px] flex items-center gap-2 px-3 py-2 rounded-xl border"
            style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)' }}
          >
            <Search size={15} style={{ color: 'var(--muted)' }} aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Wikipedia, scholarly papers & the open web…"
              className="flex-1 min-w-0 bg-transparent text-sm outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {loading ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Search size={14} aria-hidden="true" />}
            Search
          </button>
          {(sourceMode === 'cached' || sourceMode === 'fuzzy_offline') && isOnline && query.trim() && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void runSearch(query, true)}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer hover:bg-[var(--surface-hover)] shrink-0"
              style={{ borderColor: 'var(--teal-border)', background: 'var(--teal-bg)', color: 'var(--teal)' }}
            >
              <RefreshCw size={13} aria-hidden="true" />
              Refresh Live
            </button>
          )}
        </form>

        {/* Direct full-web launchers */}
        {query.trim().length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-mono-meta" style={{ color: 'var(--muted)' }}>
              Open full web:
            </span>
            {[
              ['Google', `https://www.google.com/search?q=${encodedQ}`],
              ['DuckDuckGo', `https://duckduckgo.com/?q=${encodedQ}`],
              ['Google Scholar', `https://scholar.google.com/scholar?q=${encodedQ}`],
              ['Bing', `https://www.bing.com/search?q=${encodedQ}`],
            ].map(([name, href]) => (
              <a
                key={name}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border hover:bg-[var(--surface-hover)]"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
              >
                {name}
                <ExternalLink size={10} aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Offline Search History Vault */}
      {cachedSearches.length > 0 && (
        <section aria-label="Saved offline searches" className="space-y-2">
          <div className="flex items-center gap-1.5 font-mono-meta text-[11px] uppercase font-semibold" style={{ color: 'var(--muted)' }}>
            <HardDrive size={12} aria-hidden="true" />
            Saved Offline Searches ({cachedSearches.length}) — Zero Repeat Lookups
          </div>
          <div className="flex flex-wrap gap-1.5">
            {cachedSearches.slice(0, 12).map((rec) => (
              <div
                key={rec.normalizedQuery}
                className="inline-flex items-center rounded-full border text-xs overflow-hidden"
                style={{
                  background: normalizeSearchQuery(query) === rec.normalizedQuery ? 'var(--amber-bg)' : 'var(--surface)',
                  borderColor: normalizeSearchQuery(query) === rec.normalizedQuery ? 'var(--amber-border)' : 'var(--border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => void runSearch(rec.displayQuery, false)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 cursor-pointer hover:bg-[var(--surface-hover)]"
                >
                  <Clock size={11} style={{ color: 'var(--amber)' }} aria-hidden="true" />
                  <span className="max-w-[160px] truncate font-medium">{rec.displayQuery}</span>
                  <span className="font-mono-meta text-[10px]" style={{ color: 'var(--muted)' }}>
                    {rec.results.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCachedSearch(rec.normalizedQuery)}
                  aria-label={`Remove cached search ${rec.displayQuery}`}
                  className="px-1.5 py-1 border-l cursor-pointer hover:bg-[var(--surface-hover)]"
                  style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  <Trash2 size={10} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Status Banner */}
      {sourceMode !== 'none' && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border text-xs"
          style={{
            background: sourceMode === 'live' ? 'var(--teal-bg)' : 'var(--amber-bg)',
            borderColor: sourceMode === 'live' ? 'var(--teal-border)' : 'var(--amber-border)',
            color: sourceMode === 'live' ? 'var(--teal)' : 'var(--amber)',
          }}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            {sourceMode === 'live' ? <Sparkles size={13} aria-hidden="true" /> : <HardDrive size={13} aria-hidden="true" />}
            {sourceMode === 'cached'
              ? `Offline Cache Hit (${searchedAt ? relativeDate(searchedAt) : 'saved'}) — ${statusLabel}`
              : statusLabel}
          </span>
          {activeResults.length > 0 && hasActiveProject && (
            <button
              type="button"
              disabled={savingAll}
              onClick={() => void handleSaveAll()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer"
              style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--ink)' }}
            >
              {savingAll ? <Loader2 size={11} className="animate-spin" aria-hidden="true" /> : <Download size={11} aria-hidden="true" />}
              Save Top 5 Offline
            </button>
          )}
        </div>
      )}

      {/* Provider filter pills */}
      {activeResults.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', 'All'],
              ['wikipedia', 'Wikipedia'],
              ['openalex', 'Papers'],
              ['hackernews', 'Web / Tech'],
              ['custom', 'Custom'],
            ] as const
          ).map(([id, label]) => {
            const count = id === 'all' ? activeResults.length : activeResults.filter((r) => r.provider === id).length;
            if (id !== 'all' && count === 0) return null;
            const active = providerFilter === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setProviderFilter(id)}
                className="px-2.5 py-1 rounded-full border text-[11px] font-mono-meta font-semibold cursor-pointer"
                style={{
                  background: active ? 'var(--ink)' : 'var(--surface)',
                  color: active ? 'var(--bg)' : 'var(--ink-secondary)',
                  borderColor: active ? 'var(--ink)' : 'var(--border)',
                }}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Results list */}
      {loading && (
        <div className="p-8 rounded-xl border text-center text-sm flex items-center justify-center gap-2" style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}>
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          Searching Wikipedia, OpenAlex papers & the web…
        </div>
      )}

      {!loading && filteredResults.length > 0 && (
        <div className="space-y-3">
          {filteredResults.map((res) => {
            const meta = PROVIDER_META[res.provider];
            const isSaved = savedUrls.has(res.url.replace(/\/+$/, '').toLowerCase());
            return (
              <article
                key={res.id}
                className="p-4 rounded-xl border space-y-2"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono-meta font-semibold">
                    <span className="px-2 py-0.5 rounded" style={{ background: meta.bg, color: meta.color }}>
                      {meta.label}
                    </span>
                    <span style={{ color: 'var(--muted)' }}>
                      {res.domain}
                      {res.publishedDate ? ` · ${res.publishedDate}` : ''}
                    </span>
                    {res.fullText && (
                      <span className="px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--teal-border)', color: 'var(--teal)' }}>
                        Full text cached
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium hover:bg-[var(--surface-hover)]"
                      style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                    >
                      Open
                      <ExternalLink size={11} aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      disabled={savingId === res.id}
                      onClick={() => void handleSaveOne(res)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                      style={{
                        background: isSaved ? 'var(--teal-bg)' : 'var(--accent)',
                        borderColor: isSaved ? 'var(--teal-border)' : 'var(--accent)',
                        color: isSaved ? 'var(--teal)' : 'var(--accent-ink)',
                      }}
                    >
                      {savingId === res.id ? (
                        <Loader2 size={11} className="animate-spin" aria-hidden="true" />
                      ) : isSaved ? (
                        <Check size={11} aria-hidden="true" />
                      ) : (
                        <Download size={11} aria-hidden="true" />
                      )}
                      {isSaved ? 'Saved Offline' : hasActiveProject ? 'Save Offline' : 'Start Project'}
                    </button>
                  </div>
                </div>
                <h3 className="font-serif-editorial text-lg font-medium leading-snug">{res.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {res.snippet}
                </p>
              </article>
            );
          })}
        </div>
      )}

      {!loading && activeResults.length === 0 && sourceMode === 'none' && (
        <div
          className="p-8 rounded-xl border text-center space-y-2"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <Globe size={24} className="mx-auto" style={{ color: 'var(--teal)' }} aria-hidden="true" />
          <h3 className="font-serif-editorial text-xl font-medium">Search once, keep offline forever</h3>
          <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: 'var(--muted)' }}>
            Results from Wikipedia, OpenAlex scholarly papers, and the live web are saved automatically in your local IndexedDB vault so you never have to run the same search twice. Add an optional SearXNG / custom JSON search URL in Settings for broader metasearch.
          </p>
        </div>
      )}
    </div>
  );
}
