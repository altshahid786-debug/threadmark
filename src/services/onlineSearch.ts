import type { CachedSearchRecord, OnlineSearchProvider, OnlineSearchResult } from '../types';

export function normalizeSearchQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'web';
  }
}

function reconstructAbstract(invertedIndex: Record<string, number[]> | null | undefined): string {
  if (!invertedIndex) return '';
  const words: string[] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      words[pos] = word;
    }
  }
  return words.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function searchWikipedia(query: string): Promise<OnlineSearchResult[]> {
  const endpoint = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&srlimit=5&utf8=&format=json&origin=*`;
  const res = await fetchWithTimeout(endpoint);
  if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);
  const data = (await res.json()) as {
    query?: { search?: Array<{ pageid: number; title: string; snippet: string; timestamp?: string }> };
  };
  return (data.query?.search || []).map((item) => {
    const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`;
    return {
      id: `wiki-${item.pageid}`,
      title: item.title,
      url,
      snippet: stripHtml(item.snippet),
      provider: 'wikipedia' as OnlineSearchProvider,
      domain: 'en.wikipedia.org',
      credibilityTier: 'news',
      publishedDate: item.timestamp ? item.timestamp.slice(0, 10) : null,
      author: 'Wikipedia Contributors',
    };
  });
}

async function searchOpenAlex(query: string): Promise<OnlineSearchResult[]> {
  const endpoint = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=5`;
  const res = await fetchWithTimeout(endpoint);
  if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);
  const data = (await res.json()) as {
    results?: Array<{
      id: string;
      title?: string;
      doi?: string;
      publication_date?: string;
      authorships?: Array<{ author?: { display_name?: string } }>;
      abstract_inverted_index?: Record<string, number[]> | null;
      primary_location?: { landing_page_url?: string | null };
    }>;
  };
  return (data.results || [])
    .filter((w) => w.title)
    .map((w) => {
      const abstract = reconstructAbstract(w.abstract_inverted_index);
      const url = w.primary_location?.landing_page_url || w.doi || w.id;
      const author = w.authorships?.[0]?.author?.display_name || 'Scholarly Authors';
      return {
        id: `oa-${w.id.split('/').pop() || Math.random().toString(36).slice(2, 8)}`,
        title: w.title!,
        url,
        snippet: abstract ? abstract.slice(0, 280) + (abstract.length > 280 ? '…' : '') : `Peer-reviewed work published ${w.publication_date || 'online'}.`,
        fullText: abstract || null,
        provider: 'openalex' as OnlineSearchProvider,
        domain: domainOf(url),
        credibilityTier: 'primary',
        publishedDate: w.publication_date || null,
        author,
      };
    });
}

async function searchHackerNews(query: string): Promise<OnlineSearchResult[]> {
  const endpoint = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=6`;
  const res = await fetchWithTimeout(endpoint);
  if (!res.ok) throw new Error(`HN HTTP ${res.status}`);
  const data = (await res.json()) as {
    hits?: Array<{
      objectID: string;
      title?: string;
      url?: string;
      story_text?: string;
      author?: string;
      created_at?: string;
      num_comments?: number;
      points?: number;
    }>;
  };
  return (data.hits || [])
    .filter((h) => h.title)
    .map((h) => {
      const url = h.url || `https://news.ycombinator.com/item?id=${h.objectID}`;
      const extra = h.story_text ? stripHtml(h.story_text).slice(0, 240) : `${h.points ?? 0} points · ${h.num_comments ?? 0} comments on Hacker News.`;
      return {
        id: `hn-${h.objectID}`,
        title: h.title!,
        url,
        snippet: extra,
        provider: 'hackernews' as OnlineSearchProvider,
        domain: domainOf(url),
        credibilityTier: 'community',
        publishedDate: h.created_at ? h.created_at.slice(0, 10) : null,
        author: h.author || 'Community',
      };
    });
}

async function searchCustomEndpoint(endpointBase: string, query: string): Promise<OnlineSearchResult[]> {
  const base = endpointBase.trim();
  if (!base) return [];
  const url = base.includes('{q}')
    ? base.replace('{q}', encodeURIComponent(query))
    : `${base}${base.includes('?') ? '&' : '?'}q=${encodeURIComponent(query)}&format=json`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`Custom search HTTP ${res.status}`);
  const data = (await res.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string; snippet?: string; publishedDate?: string }>;
  };
  return (data.results || [])
    .filter((r) => r.title && r.url)
    .slice(0, 8)
    .map((r, i) => ({
      id: `custom-${i}-${r.url!.slice(-12)}`,
      title: r.title!,
      url: r.url!,
      snippet: stripHtml(r.content || r.snippet || ''),
      provider: 'custom' as OnlineSearchProvider,
      domain: domainOf(r.url!),
      credibilityTier: 'news',
      publishedDate: r.publishedDate ? r.publishedDate.slice(0, 10) : null,
      author: domainOf(r.url!),
    }));
}

export interface OnlineSearchBatch {
  results: OnlineSearchResult[];
  providerSummary: string;
  errors: string[];
}

export async function runLiveInternetSearch(
  query: string,
  customSearchEndpoint?: string
): Promise<OnlineSearchBatch> {
  const trimmed = query.trim();
  if (!trimmed) return { results: [], providerSummary: '', errors: [] };

  const tasks: Array<{ label: string; promise: Promise<OnlineSearchResult[]> }> = [
    { label: 'Wikipedia', promise: searchWikipedia(trimmed) },
    { label: 'OpenAlex', promise: searchOpenAlex(trimmed) },
    { label: 'Web/HN', promise: searchHackerNews(trimmed) },
  ];
  if (customSearchEndpoint?.trim()) {
    tasks.push({ label: 'Custom Web', promise: searchCustomEndpoint(customSearchEndpoint, trimmed) });
  }

  const settled = await Promise.allSettled(tasks.map((t) => t.promise));
  const seenUrls = new Set<string>();
  const merged: OnlineSearchResult[] = [];
  const okProviders: string[] = [];
  const errors: string[] = [];

  settled.forEach((out, idx) => {
    const label = tasks[idx].label;
    if (out.status === 'fulfilled') {
      if (out.value.length > 0) okProviders.push(`${label} (${out.value.length})`);
      for (const item of out.value) {
        const key = item.url.replace(/\/+$/, '').toLowerCase();
        if (seenUrls.has(key)) continue;
        seenUrls.add(key);
        merged.push(item);
      }
    } else {
      errors.push(label);
    }
  });

  return {
    results: merged,
    providerSummary: okProviders.length > 0 ? okProviders.join(' · ') : 'No live providers returned results',
    errors,
  };
}

/**
 * Fetch full readable text for saving permanently offline into a research project.
 * Always falls back honestly to the cached snippet if offline or blocked.
 */
export async function fetchFullTextForOfflineSave(result: OnlineSearchResult): Promise<string> {
  if (result.fullText && result.fullText.trim().length > 80) {
    return result.fullText.trim();
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return result.snippet;
  }

  // Wikipedia full plain-text extract (official CORS-open API)
  if (result.provider === 'wikipedia') {
    try {
      const api = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=0&exchars=4800&titles=${encodeURIComponent(
        result.title
      )}&format=json&origin=*`;
      const res = await fetchWithTimeout(api, 7000);
      if (res.ok) {
        const json = (await res.json()) as {
          query?: { pages?: Record<string, { extract?: string }> };
        };
        const pages = Object.values(json.query?.pages || {});
        const extract = pages[0]?.extract?.trim();
        if (extract && extract.length > 80) return extract;
      }
    } catch {
      // fall through to snippet
    }
  }

  // Optional clean readability extraction for open web URLs via Jina Reader
  if (/^https?:\/\//i.test(result.url)) {
    try {
      const res = await fetchWithTimeout(`https://r.jina.ai/${result.url}`, 7000);
      if (res.ok) {
        const md = (await res.text()).trim();
        if (md.length > 140 && !/captcha|access denied|forbidden/i.test(md.slice(0, 400))) {
          return md
            .split(/\n{2,}/)
            .map((p) => p.replace(/^#+\s*/, '').trim())
            .filter((p) => p.length >= 30)
            .slice(0, 18)
            .join('\n\n');
        }
      }
    } catch {
      // fall back cleanly to snippet
    }
  }

  return `${result.snippet}\n\nSource URL: ${result.url}`;
}

export function findOfflineCachedMatches(
  query: string,
  cachedSearches: CachedSearchRecord[]
): { exact: CachedSearchRecord | null; matchingResults: Array<{ record: CachedSearchRecord; result: OnlineSearchResult }> } {
  const norm = normalizeSearchQuery(query);
  if (!norm) return { exact: null, matchingResults: [] };

  const exact = cachedSearches.find((c) => c.normalizedQuery === norm) ?? null;
  const terms = norm.split(' ').filter((t) => t.length >= 2);
  const matchingResults: Array<{ record: CachedSearchRecord; result: OnlineSearchResult }> = [];
  const seen = new Set<string>();

  for (const record of cachedSearches) {
    for (const r of record.results) {
      const hay = `${record.displayQuery} ${r.title} ${r.snippet} ${r.domain}`.toLowerCase();
      if (terms.every((t) => hay.includes(t)) && !seen.has(r.url)) {
        seen.add(r.url);
        matchingResults.push({ record, result: r });
      }
    }
  }
  return { exact, matchingResults: matchingResults.slice(0, 20) };
}
