import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileJson,
  Printer,
  RotateCcw,
  Search,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import type {
  BriefSection,
  ComparisonMatrix,
  Passage,
  Project,
  Source,
  ThemePreference,
  WorkspaceMode,
  WorkspaceState,
} from '../types';
import {
  buildAndroidBackupJson,
  buildMarkdownExport,
  buildProjectBackupJson,
  buildRichHtmlExport,
  copyRichTextToClipboard,
  downloadTextFile,
  formatCitation,
  type CitationStyle,
} from '../services/exportEngine';

function useNativeDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return ref;
}

/* ==========================================================================
   CMD/CTRL+K Command Palette & Quick Search
   ========================================================================== */
export function CommandPaletteModal({
  open,
  onClose,
  projects,
  sources,
  onOpenProject,
  onJumpToPassage,
  onQuickAddSource,
}: {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  sources: Source[];
  onOpenProject: (id: string) => void;
  onJumpToPassage: (passage: Passage, source: Source) => void;
  onQuickAddSource: (text: string) => void;
}) {
  const ref = useNativeDialog(open);
  const [q, setQ] = useState('');

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const matchedProjects = projects.filter(
      (p) => !needle || p.title.toLowerCase().includes(needle) || p.researchQuestion.toLowerCase().includes(needle)
    );
    const matchedPassages: Array<{ passage: Passage; source: Source }> = [];
    if (needle.length >= 2) {
      sources.forEach((src) => {
        src.passages.forEach((p) => {
          if (p.text.toLowerCase().includes(needle) || src.title.toLowerCase().includes(needle)) {
            matchedPassages.push({ passage: p, source: src });
          }
        });
      });
    }
    return { matchedProjects, matchedPassages: matchedPassages.slice(0, 6) };
  }, [q, projects, sources]);

  return (
    <dialog
      ref={ref}
      className="tm-dialog w-[min(600px,calc(100vw-1.5rem))]"
      aria-labelledby="cmd-palette-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="p-3 border-b flex items-center gap-2" style={{ borderColor: 'var(--border)' }}>
        <h2 id="cmd-palette-title" className="sr-only">Quick Search and Capture</h2>
        <Search size={16} style={{ color: 'var(--muted)' }} aria-hidden="true" />
        <input
          type="text"
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search projects, passages, quotes — or paste URL/note to capture…"
          className="flex-1 bg-transparent text-sm outline-none py-1"
        />
        <button type="button" onClick={onClose} aria-label="Close search palette" className="p-1 rounded hover:bg-[var(--surface-hover)] cursor-pointer">
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="p-3 space-y-4 max-h-[60vh] overflow-y-auto pane-scroll">
        {q.trim().length > 5 && (
          <button
            type="button"
            onClick={() => {
              onQuickAddSource(q);
              setQ('');
              onClose();
            }}
            className="w-full text-left px-3 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--teal-bg)', borderColor: 'var(--teal-border)', color: 'var(--teal)' }}
          >
            + Quick-capture &ldquo;{q.slice(0, 60)}&rdquo; as a source in current project
          </button>
        )}

        <div>
          <div className="font-mono-meta text-[11px] uppercase px-2 mb-1.5" style={{ color: 'var(--muted)' }}>
            Projects
          </div>
          <div className="space-y-1">
            {results.matchedProjects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onOpenProject(p.id);
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm cursor-pointer hover:bg-[var(--surface-hover)]"
              >
                <div className="font-semibold">{p.title}</div>
                <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>{p.researchQuestion}</div>
              </button>
            ))}
          </div>
        </div>

        {results.matchedPassages.length > 0 && (
          <div>
            <div className="font-mono-meta text-[11px] uppercase px-2 mb-1.5" style={{ color: 'var(--muted)' }}>
              Matching Passages
            </div>
            <div className="space-y-1">
              {results.matchedPassages.map(({ passage, source }) => (
                <button
                  key={passage.id}
                  type="button"
                  onClick={() => {
                    onJumpToPassage(passage, source);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg border text-xs cursor-pointer hover:bg-[var(--surface-hover)]"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="font-semibold mb-0.5" style={{ color: 'var(--amber)' }}>{source.title}</div>
                  <div className="line-clamp-2 font-serif-editorial italic">{passage.text}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

/* ==========================================================================
   Export Studio Modal
   ========================================================================== */
export function ExportModal({
  open,
  onClose,
  state,
  project,
  sections,
  sources,
  matrix,
  onNotify,
}: {
  open: boolean;
  onClose: () => void;
  state: WorkspaceState;
  project: Project;
  sections: BriefSection[];
  sources: Source[];
  matrix: ComparisonMatrix | null;
  onNotify: (msg: string) => void;
}) {
  const ref = useNativeDialog(open);
  const [tab, setTab] = useState<'markdown' | 'citations' | 'json'>('markdown');
  const [citStyle, setCitStyle] = useState<CitationStyle>('apa7');
  const [copied, setCopied] = useState(false);

  const md = useMemo(
    () => buildMarkdownExport(project, sections, sources, matrix || undefined),
    [project, sections, sources, matrix]
  );
  const bibText = useMemo(
    () => sources.map((s) => formatCitation(s, citStyle)).join('\n\n'),
    [sources, citStyle]
  );
  const jsonText = useMemo(() => buildProjectBackupJson(state, project.id), [state, project.id]);

  const slug = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42) || 'threadmark-brief';

  const handleCopy = async (txt: string, rich = false) => {
    const ok = rich
      ? await copyRichTextToClipboard(buildRichHtmlExport(project, sections, sources, matrix || undefined), txt)
      : await navigator.clipboard.writeText(txt).then(() => true).catch(() => false);
    if (ok) {
      setCopied(true);
      onNotify(rich ? 'Rich HTML brief copied (paste cleanly into Google Docs or Word).' : 'Copied to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    } else {
      onNotify('Clipboard unavailable — download the file instead.');
    }
  };

  return (
    <dialog
      ref={ref}
      className="tm-dialog w-[min(720px,calc(100vw-1.5rem))]"
      aria-labelledby="export-modal-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
        <h2 id="export-modal-title" className="font-serif-editorial text-2xl font-medium">
          Export Research Deliverable
        </h2>
        <button type="button" onClick={onClose} aria-label="Close export dialog" className="p-1.5 rounded hover:bg-[var(--surface-hover)] cursor-pointer">
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        {/* Quick action buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadTextFile(md, `${slug}.md`, 'text/markdown;charset=utf-8')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Download size={13} aria-hidden="true" />
            Markdown (.md)
          </button>
          <button
            type="button"
            onClick={() => handleCopy(md, true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer hover:bg-[var(--surface-hover)]"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
            Copy Rich Text (Docs/Word)
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              setTimeout(() => window.print(), 180);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer hover:bg-[var(--surface-hover)]"
            style={{ borderColor: 'var(--teal-border)', background: 'var(--teal-bg)', color: 'var(--teal)' }}
          >
            <Printer size={13} aria-hidden="true" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile(jsonText, `${slug}-backup.json`, 'application/json')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer hover:bg-[var(--surface-hover)]"
            style={{ borderColor: 'var(--border)' }}
          >
            <FileJson size={13} aria-hidden="true" />
            Web Backup (.json)
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                buildAndroidBackupJson(project, sections, sources),
                `${slug}-android.json`,
                'application/json'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer hover:bg-[var(--surface-hover)]"
            style={{ borderColor: 'var(--amber-border)', background: 'var(--amber-bg)', color: 'var(--amber)' }}
          >
            <Smartphone size={13} aria-hidden="true" />
            Android Export (.json)
          </button>
        </div>

        {/* Live preview tabs */}
        <div className="flex items-center gap-1 border-b" style={{ borderColor: 'var(--border)' }}>
          {(['markdown', 'citations', 'json'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className="relative px-3 py-2 text-xs font-semibold capitalize cursor-pointer"
              style={{ color: tab === t ? 'var(--ink)' : 'var(--muted)' }}
            >
              {t === 'citations' ? 'Bibliography' : t === 'json' ? 'Backup JSON' : 'Markdown Preview'}
              {tab === t && <span className="absolute inset-x-1 bottom-0 h-0.5" style={{ background: 'var(--accent)' }} />}
            </button>
          ))}
        </div>

        {tab === 'citations' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(['apa7', 'mla9', 'chicago', 'inline'] as CitationStyle[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={citStyle === st}
                  onClick={() => setCitStyle(st)}
                  className="px-2.5 py-1 rounded border text-[11px] font-mono-meta font-semibold uppercase cursor-pointer"
                  style={{
                    background: citStyle === st ? 'var(--ink)' : 'transparent',
                    color: citStyle === st ? 'var(--bg)' : 'var(--ink-secondary)',
                    borderColor: citStyle === st ? 'var(--ink)' : 'var(--border)',
                  }}
                >
                  {st}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => handleCopy(bibText, false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <Copy size={11} aria-hidden="true" />
              Copy Bibliography
            </button>
          </div>
        )}

        <pre
          className="p-3.5 rounded-lg border text-xs font-mono-meta overflow-auto max-h-72 whitespace-pre-wrap leading-relaxed"
          style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
        >
          {tab === 'markdown' ? md : tab === 'citations' ? bibText : jsonText}
        </pre>
      </div>
    </dialog>
  );
}

/* ==========================================================================
   Keyboard Shortcuts Modal (?)
   ========================================================================== */
export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useNativeDialog(open);
  const items = [
    ['Cmd / Ctrl + K', 'Quick search, jump, or capture'],
    ['N', 'Focus Universal Drop Zone'],
    ['J / K', 'Next / Previous source'],
    ['B', 'Focus Living Brief tab'],
    ['C', 'Focus Ask Sources Chat tab'],
    ['G', 'Open Conflicts & Gaps view'],
    ['E', 'Open Export Studio modal'],
    ['?', 'Open this shortcuts sheet'],
  ];

  return (
    <dialog
      ref={ref}
      className="tm-dialog w-[min(440px,calc(100vw-1.5rem))]"
      aria-labelledby="shortcuts-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex items-center justify-between px-5 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
        <h2 id="shortcuts-title" className="font-serif-editorial text-xl font-medium">Keyboard Shortcuts</h2>
        <button type="button" onClick={onClose} aria-label="Close shortcuts" className="p-1 rounded hover:bg-[var(--surface-hover)] cursor-pointer">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="p-5 space-y-2">
        {items.map(([k, desc]) => (
          <div key={k} className="flex items-center justify-between gap-4 py-1.5 border-b last:border-b-0 text-xs" style={{ borderColor: 'var(--border)' }}>
            <span style={{ color: 'var(--ink-secondary)' }}>{desc}</span>
            <kbd className="px-2 py-0.5 rounded border font-mono-meta text-[11px] shrink-0" style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border-strong)' }}>
              {k}
            </kbd>
          </div>
        ))}
      </div>
    </dialog>
  );
}

/* ==========================================================================
   Settings Modal (Mode preset, theme, bookmarklet, JSON import, LLM hook)
   ========================================================================== */
export function SettingsModal({
  open,
  onClose,
  settings,
  activeProject,
  onUpdateTheme,
  onUpdateSettings,
  onSetProjectMode,
  onImportJson,
  onResetDemo,
}: {
  open: boolean;
  onClose: () => void;
  settings: WorkspaceState['settings'];
  activeProject: Project | null;
  onUpdateTheme: (t: ThemePreference) => void;
  onUpdateSettings: (patch: Partial<WorkspaceState['settings']>) => void;
  onSetProjectMode: (id: string, m: WorkspaceMode) => void;
  onImportJson: (txt: string) => boolean;
  onResetDemo: () => void;
}) {
  const ref = useNativeDialog(open);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bookmarklet = `javascript:void(location.href='${typeof window !== 'undefined' ? window.location.origin + window.location.pathname : ''}?share_url='+encodeURIComponent(location.href)+'&share_title='+encodeURIComponent(document.title))`;

  return (
    <dialog
      ref={ref}
      className="tm-dialog w-[min(540px,calc(100vw-1.5rem))]"
      aria-labelledby="tm-settings-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex items-center justify-between px-5 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
        <h2 id="tm-settings-title" className="font-serif-editorial text-xl font-medium">Workspace Settings</h2>
        <button type="button" onClick={onClose} aria-label="Close settings" className="p-1 rounded hover:bg-[var(--surface-hover)] cursor-pointer">
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="p-5 space-y-5 text-xs">
        {/* Theme */}
        <div className="space-y-2">
          <label className="font-semibold block">Editorial Theme</label>
          <div className="grid grid-cols-3 gap-2">
            {(['system', 'light', 'dark'] as ThemePreference[]).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={settings.theme === t}
                onClick={() => onUpdateTheme(t)}
                className="py-2 rounded-md border font-semibold capitalize cursor-pointer"
                style={{
                  background: settings.theme === t ? 'var(--amber-bg)' : 'var(--surface-subtle)',
                  borderColor: settings.theme === t ? 'var(--amber-border)' : 'var(--border)',
                  color: settings.theme === t ? 'var(--amber)' : 'var(--ink-secondary)',
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Active project mode switcher */}
        {activeProject && (
          <div className="space-y-2">
            <label htmlFor="active-mode-select" className="font-semibold block">
              Active Project Workspace Mode
            </label>
            <select
              id="active-mode-select"
              value={activeProject.mode}
              onChange={(e) => onSetProjectMode(activeProject.id, e.target.value as WorkspaceMode)}
              className="w-full rounded-md border px-3 py-2"
              style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border-strong)', color: 'var(--ink)' }}
            >
              {(Object.keys(APP_CONFIG.MODE_PRESETS) as WorkspaceMode[]).map((m) => (
                <option key={m} value={m}>
                  {APP_CONFIG.MODE_PRESETS[m].label} — {APP_CONFIG.MODE_PRESETS[m].description}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Quick-Capture Bookmarklet snippet */}
        <div className="space-y-1.5 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="font-semibold">Quick-Capture Web Clipper Snippet</div>
          <p style={{ color: 'var(--muted)' }}>
            Drag or copy this bookmarklet URL to clip any article straight into {APP_CONFIG.APP_NAME} (PWA Web Share Target manifest included at <code>./manifest.json</code>).
          </p>
          <input
            type="text"
            readOnly
            value={bookmarklet}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded border px-2.5 py-1.5 font-mono-meta text-[10.5px]"
            style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--muted)' }}
          />
        </div>

        {/* Companion Android App Link */}
        <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="font-semibold flex items-center gap-1.5">
            <Smartphone size={13} aria-hidden="true" />
            Companion Android App
          </div>
          <p style={{ color: 'var(--muted)' }}>
            Exported Android <code>.json</code> backups open directly in the offline-first {APP_CONFIG.APP_NAME} Android app (Room + FTS5 + Share Sheet). Backups exported from Android also import seamlessly below.
          </p>
          <a
            href={activeProject ? `threadmark://open?project=${encodeURIComponent(activeProject.id)}` : 'threadmark://open'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-semibold hover:bg-[var(--surface-hover)]"
            style={{ borderColor: 'var(--teal-border)', background: 'var(--teal-bg)', color: 'var(--teal)' }}
          >
            <Smartphone size={13} aria-hidden="true" />
            Open in Android App (threadmark://)
          </a>
        </div>

        {/* Optional AI adapter credentials */}
        <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="font-semibold">Optional AI API Adapter (BYO Key)</div>
          <input
            type="url"
            placeholder="https://api.openai.com/v1/chat/completions"
            value={settings.aiEndpoint}
            onChange={(e) => onUpdateSettings({ aiEndpoint: e.target.value })}
            className="w-full rounded border px-2.5 py-1.5"
            style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
          />
          <input
            type="password"
            placeholder="API key (stored locally on this device)"
            value={settings.aiApiKey}
            onChange={(e) => onUpdateSettings({ aiApiKey: e.target.value })}
            className="w-full rounded border px-2.5 py-1.5"
            style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
          />
          <label htmlFor="custom-search-url" className="font-semibold block pt-2">
            Optional Custom Web Search JSON Endpoint (SearXNG)
          </label>
          <input
            id="custom-search-url"
            type="url"
            placeholder="https://your-searxng-instance/search?q={q}&format=json"
            value={settings.customSearchEndpoint || ''}
            onChange={(e) => onUpdateSettings({ customSearchEndpoint: e.target.value })}
            className="w-full rounded border px-2.5 py-1.5"
            style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
          />
        </div>

        {/* Backup import & Demo reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const txt = await f.text();
              onImportJson(txt);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-semibold cursor-pointer hover:bg-[var(--surface-hover)]"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <Upload size={13} aria-hidden="true" />
            Import Backup (.json)
          </button>
          <button
            type="button"
            onClick={() => {
              onResetDemo();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-medium cursor-pointer"
            style={{ borderColor: 'var(--coral-border)', color: 'var(--coral)', background: 'var(--coral-bg)' }}
          >
            <RotateCcw size={13} aria-hidden="true" />
            Reset Demo Projects
          </button>
        </div>
      </div>
    </dialog>
  );
}
