import {
  Bookmark,
  ChevronDown,
  Download,
  Globe,
  Home,
  Keyboard,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import type { Project, ThemePreference } from '../types';

interface TopBarProps {
  projects: Project[];
  activeProject: Project | null;
  theme: ThemePreference;
  effectiveScheme: 'light' | 'dark';
  onGoHome: () => void;
  onSelectProject: (id: string) => void;
  onOpenPalette: () => void;
  onOpenWebSearch: () => void;
  onFreshnessCheck: () => void;
  onOpenExport: () => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
}

export function TopBar({
  projects,
  activeProject,
  effectiveScheme,
  onGoHome,
  onSelectProject,
  onOpenPalette,
  onOpenWebSearch,
  onFreshnessCheck,
  onOpenExport,
  onOpenShortcuts,
  onOpenSettings,
  onToggleTheme,
}: TopBarProps) {
  return (
    <header
      className="no-print sticky top-0 z-30 h-13 border-b flex items-center justify-between gap-2 px-3 sm:px-4"
      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
    >
      {/* Left: Brand & Project Switcher */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2 py-1 px-1.5 rounded-md cursor-pointer hover:bg-[var(--surface-hover)] shrink-0"
          aria-label={`${APP_CONFIG.APP_NAME} home`}
        >
          <span
            className="w-7 h-7 rounded-md flex items-center justify-center border shrink-0"
            style={{ background: 'var(--ink)', borderColor: 'var(--border-strong)', color: '#E5A93C' }}
          >
            <Bookmark size={15} strokeWidth={2.3} aria-hidden="true" />
          </span>
          <span className="font-serif-editorial font-semibold text-lg tracking-tight hidden sm:inline">
            {APP_CONFIG.APP_NAME}
          </span>
        </button>

        {activeProject && (
          <div className="flex items-center gap-1 min-w-0 border-l pl-2" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={onGoHome}
              className="p-1.5 rounded hover:bg-[var(--surface-hover)] text-[var(--muted)] cursor-pointer hidden md:inline-flex"
              aria-label="Back to Project Hub"
              title="Project Hub"
            >
              <Home size={14} aria-hidden="true" />
            </button>
            <div className="relative flex items-center min-w-0 flex-1 overflow-hidden">
              <label htmlFor="project-switcher" className="sr-only">
                Switch active research project
              </label>
              <select
                id="project-switcher"
                value={activeProject.id}
                onChange={(e) => onSelectProject(e.target.value)}
                className="appearance-none bg-transparent text-xs sm:text-sm font-semibold pr-5 py-1 w-full max-w-[132px] sm:max-w-[260px] truncate cursor-pointer rounded hover:bg-[var(--surface-hover)]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} style={{ background: 'var(--surface)', color: 'var(--ink)' }}>
                    {p.title}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                className="pointer-events-none absolute right-1"
                style={{ color: 'var(--muted)' }}
                aria-hidden="true"
              />
            </div>
          </div>
        )}
      </div>

      {/* Center: Global Cmd/Ctrl+K Search Trigger */}
      <button
        type="button"
        onClick={onOpenPalette}
        className="hidden md:flex items-center justify-between gap-3 w-72 lg:w-80 px-3 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors hover:bg-[var(--surface-hover)]"
        style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--muted)' }}
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Search size={13} aria-hidden="true" />
          Search sources, quotes, or capture…
        </span>
        <kbd
          className="px-1.5 py-0.5 rounded border text-[11px] font-mono-meta shrink-0"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
        >
          ⌘K
        </kbd>
      </button>

      {/* Right: Workspace Actions */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenPalette}
          className="md:hidden p-2 rounded-md border cursor-pointer hover:bg-[var(--surface-hover)]"
          style={{ borderColor: 'var(--border)' }}
          aria-label="Open quick search"
        >
          <Search size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onOpenWebSearch}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer hover:bg-[var(--surface-hover)]"
          style={{ borderColor: 'var(--teal-border)', background: 'var(--teal-bg)', color: 'var(--teal)' }}
          aria-label="Search the live internet and offline cache"
        >
          <Globe size={13} aria-hidden="true" />
          <span className="hidden sm:inline">Web</span>
        </button>

        {activeProject && (
          <>
            <button
              type="button"
              onClick={onFreshnessCheck}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer hover:bg-[var(--surface-hover)]"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
              aria-label="Run freshness check"
            >
              <RefreshCw size={13} aria-hidden="true" />
              <span className="hidden lg:inline">Freshness</span>
            </button>
            <button
              type="button"
              onClick={onOpenExport}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)', borderColor: 'var(--accent)' }}
              aria-label="Export brief"
            >
              <Download size={13} aria-hidden="true" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onOpenShortcuts}
          className="hidden sm:inline-flex p-2 rounded-md border cursor-pointer hover:bg-[var(--surface-hover)]"
          style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
          aria-label="Keyboard shortcuts"
        >
          <Keyboard size={15} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2 rounded-md border cursor-pointer hover:bg-[var(--surface-hover)]"
          style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
          aria-label={effectiveScheme === 'dark' ? 'Switch to light paper mode' : 'Switch to dark slate mode'}
        >
          {effectiveScheme === 'dark' ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="p-2 rounded-md border cursor-pointer hover:bg-[var(--surface-hover)]"
          style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
          aria-label="Workspace settings"
        >
          <Settings size={15} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
