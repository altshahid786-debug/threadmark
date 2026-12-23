import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Globe,
  HardDrive,
  HelpCircle,
  Plus,
  ShoppingBag,
  Sparkles,
  Video,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import type { CachedSearchRecord, Project, Source, WorkspaceMode } from '../types';

interface ProjectHubProps {
  projects: Project[];
  sources: Source[];
  cachedSearches: CachedSearchRecord[];
  onOpenProject: (id: string) => void;
  onCreateProject: (question: string, mode: WorkspaceMode) => void;
  onSearchInternet: (query: string) => void;
}

const MODE_ICON: Record<WorkspaceMode, React.ReactNode> = {
  general: <Sparkles size={14} aria-hidden="true" />,
  student: <BookOpen size={14} aria-hidden="true" />,
  buyer: <ShoppingBag size={14} aria-hidden="true" />,
  creator: <Video size={14} aria-hidden="true" />,
};

export function ProjectHub({
  projects,
  sources,
  cachedSearches,
  onOpenProject,
  onCreateProject,
  onSearchInternet,
}: ProjectHubProps) {
  const [question, setQuestion] = useState('');
  const [mode, setMode] = useState<WorkspaceMode>('general');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    onCreateProject(question, mode);
    setQuestion('');
  };

  return (
    <main id="workspace-main" className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* One-Box Starter */}
      <section className="text-center max-w-2xl mx-auto mb-12">
        <p
          className="font-mono-meta text-xs uppercase tracking-widest font-semibold mb-3"
          style={{ color: 'var(--teal)' }}
        >
          {APP_CONFIG.APP_NAME} · {APP_CONFIG.APP_TAGLINE}
        </p>
        <h1 className="font-serif-editorial text-4xl sm:text-5xl font-medium tracking-tight leading-tight mb-3">
          What are you trying to figure out?
        </h1>
        <p className="text-sm sm:text-base mb-6" style={{ color: 'var(--muted)' }}>
          Search the live internet once — every result and saved article stays permanently readable offline.
        </p>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border-2 p-2 shadow-sm text-left"
          style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)' }}
        >
          <label htmlFor="hub-starter-input" className="sr-only">
            Enter your research question
          </label>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              id="hub-starter-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder='e.g. "Solid-state vs lithium-ion EV batteries" or "Best headphones under ₹15,000"'
              className="flex-1 min-w-[180px] bg-transparent px-3 py-2.5 text-sm sm:text-base outline-none"
            />
            <button
              type="button"
              onClick={() => onSearchInternet(question)}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold cursor-pointer hover:bg-[var(--surface-hover)] shrink-0"
              style={{ borderColor: 'var(--teal-border)', background: 'var(--teal-bg)', color: 'var(--teal)' }}
            >
              <Globe size={15} aria-hidden="true" />
              <span>Search Web</span>
            </button>
            <button
              type="submit"
              disabled={!question.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Plus size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Start</span>
            </button>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5 pt-2 mt-2 border-t px-1"
            style={{ borderColor: 'var(--border)' }}
            role="group"
            aria-label="Workspace mode preset"
          >
            {(Object.keys(APP_CONFIG.MODE_PRESETS) as WorkspaceMode[]).map((m) => {
              const preset = APP_CONFIG.MODE_PRESETS[m];
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMode(m)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer transition-colors"
                  style={{
                    background: active ? 'var(--amber-bg)' : 'transparent',
                    borderColor: active ? 'var(--amber-border)' : 'var(--border)',
                    color: active ? 'var(--amber)' : 'var(--ink-secondary)',
                  }}
                >
                  {MODE_ICON[m]}
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        </form>

        {cachedSearches.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-mono-meta text-[11px]" style={{ color: 'var(--muted)' }}>
              <HardDrive size={12} aria-hidden="true" />
              Cached offline:
            </span>
            {cachedSearches.slice(0, 5).map((rec) => (
              <button
                key={rec.normalizedQuery}
                type="button"
                onClick={() => onSearchInternet(rec.displayQuery)}
                className="px-2.5 py-1 rounded-full border text-[11px] font-medium cursor-pointer hover:bg-[var(--surface-hover)]"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                {rec.displayQuery} ({rec.results.length})
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Pick Up Where You Left Off Cards */}
      <section aria-label="Recent research projects">
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <h2 className="font-serif-editorial text-2xl font-medium">
            Pick up where you left off
          </h2>
          <span className="font-mono-meta text-xs" style={{ color: 'var(--muted)' }}>
            {projects.length} active {projects.length === 1 ? 'project' : 'projects'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((proj) => {
            const pSources = sources.filter((s) => s.projectId === proj.id);
            const primaryCount = pSources.filter(
              (s) => s.credibilityTier === 'primary' || s.credibilityTier === 'official_docs'
            ).length;
            const newsCount = pSources.filter((s) => s.credibilityTier === 'news').length;
            const quoteCount = pSources.reduce(
              (acc, s) => acc + s.passages.filter((p) => p.isStarred).length,
              0
            );
            const preset = APP_CONFIG.MODE_PRESETS[proj.mode];

            return (
              <button
                key={proj.id}
                type="button"
                onClick={() => onOpenProject(proj.id)}
                className="group text-left rounded-xl border p-5 flex flex-col gap-4 cursor-pointer transition-all hover:shadow-md"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono-meta font-semibold mb-2"
                      style={{
                        background: proj.mode === 'buyer' ? 'var(--amber-bg)' : 'var(--teal-bg)',
                        borderColor: proj.mode === 'buyer' ? 'var(--amber-border)' : 'var(--teal-border)',
                        color: proj.mode === 'buyer' ? 'var(--amber)' : 'var(--teal)',
                      }}
                    >
                      {MODE_ICON[proj.mode]}
                      {preset.label}
                    </span>
                    <h3 className="font-serif-editorial text-xl font-medium leading-snug">
                      {proj.title}
                    </h3>
                  </div>
                  <ArrowRight
                    size={18}
                    className="shrink-0 mt-1 transition-transform group-hover:translate-x-0.5"
                    style={{ color: 'var(--muted)' }}
                    aria-hidden="true"
                  />
                </div>

                {/* Concluded so far */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono-meta uppercase tracking-wide font-semibold" style={{ color: 'var(--teal)' }}>
                    Concluded so far
                  </div>
                  {proj.recap.concluded.slice(0, 2).map((line, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                      <CheckCircle2 size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--teal)' }} aria-hidden="true" />
                      <span>{line}</span>
                    </div>
                  ))}
                </div>

                {/* Credibility Mix + Open Questions */}
                <div
                  className="pt-3 mt-auto border-t flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="inline-flex items-center gap-2 font-mono-meta text-[11.5px]" style={{ color: 'var(--muted)' }}>
                    <FileText size={13} aria-hidden="true" />
                    {pSources.length} sources ({primaryCount} primary/docs · {newsCount} news · {quoteCount} quotes)
                  </span>
                </div>

                {proj.recap.openQuestions.length > 0 && (
                  <div
                    className="rounded-lg px-3 py-2 border text-xs flex items-start gap-2"
                    style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                  >
                    <HelpCircle size={13} className="shrink-0 mt-0.5" style={{ color: 'var(--amber)' }} aria-hidden="true" />
                    <span>
                      <strong>Open:</strong> {proj.recap.openQuestions[0]}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
