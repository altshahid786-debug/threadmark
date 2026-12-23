import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Globe,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Table2,
} from 'lucide-react';
import { APP_CONFIG } from './config';
import { useWorkspace } from './hooks/useWorkspace';
import { TopBar } from './components/TopBar';
import { ProjectHub } from './components/ProjectHub';
import { SourcesPane } from './components/SourcesPane';
import { ReaderView } from './components/ReaderView';
import { CompareMatrixView } from './components/CompareMatrixView';
import { ConflictsGapsView } from './components/ConflictsGapsView';
import { WebSearchView } from './components/WebSearchView';
import { BriefPane } from './components/BriefPane';
import { ChatPane } from './components/ChatPane';
import {
  CommandPaletteModal,
  ExportModal,
  SettingsModal,
  ShortcutsModal,
} from './components/Modals';
import { extractUploadedFileText } from './services/researchEngine';

type CenterTab = 'reader' | 'matrix' | 'conflicts' | 'search';
type RightTab = 'brief' | 'chat';
type MobileTab = 'sources' | 'reader' | 'brief' | 'chat' | 'conflicts';

export function App() {
  const ws = useWorkspace();
  const [centerTab, setCenterTab] = useState<CenterTab>('reader');
  const [rightTab, setRightTab] = useState<RightTab>('brief');
  const [mobileTab, setMobileTab] = useState<MobileTab>('brief');
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draggingFile, setDraggingFile] = useState(false);
  const [hubSearchOpen, setHubSearchOpen] = useState(false);
  const [webSearchInitialQuery, setWebSearchInitialQuery] = useState('');
  const quickCaptureRef = useRef<HTMLTextAreaElement | null>(null);

  const effectiveScheme: 'light' | 'dark' = !ws.state
    ? 'light'
    : ws.state.settings.theme === 'system'
      ? typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : ws.state.settings.theme;

  // Handle Web Share Target URL parameters on load (?share_url=...)
  useEffect(() => {
    if (!ws.state || !ws.activeProject) return;
    const params = new URLSearchParams(window.location.search);
    const sharedUrl = params.get('share_url') || params.get('url');
    const sharedTitle = params.get('share_title') || undefined;
    if (sharedUrl) {
      ws.addSource({ rawInput: sharedUrl, title: sharedTitle });
      window.history.replaceState({}, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(ws.activeProject)]);

  // Keep page <title> aligned
  useEffect(() => {
    document.title = ws.activeProject
      ? `${ws.activeProject.title} — ${APP_CONFIG.APP_NAME}`
      : `${APP_CONFIG.APP_NAME} — ${APP_CONFIG.APP_TAGLINE}`;
  }, [ws.activeProject]);

  // Global keyboard shortcuts (Section 4D)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }
      if (inField || paletteOpen || exportOpen || shortcutsOpen || settingsOpen) return;

      const k = e.key.toLowerCase();
      if (k === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (ws.activeProject) {
        if (k === 'n') {
          e.preventDefault();
          setLeftCollapsed(false);
          setMobileTab('sources');
          setTimeout(() => quickCaptureRef.current?.focus(), 60);
        } else if (k === 'b') {
          setRightTab('brief');
          setMobileTab('brief');
        } else if (k === 'c') {
          setRightTab('chat');
          setMobileTab('chat');
        } else if (k === 'g') {
          setCenterTab('conflicts');
          setMobileTab('conflicts');
        } else if (k === 'e') {
          e.preventDefault();
          setExportOpen(true);
        } else if (k === 'j' || k === 'k') {
          const list = ws.projectSources;
          if (list.length === 0) return;
          const idx = list.findIndex((s) => s.id === ws.activeSourceId);
          const next = k === 'j' ? (idx + 1) % list.length : (idx - 1 + list.length) % list.length;
          ws.setActiveSourceId(list[next].id);
          setCenterTab('reader');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ws, paletteOpen, exportOpen, shortcutsOpen, settingsOpen]);

  const handleJump = (passageId: string, fromPane: 'brief' | 'chat' | 'matrix' | 'conflicts' | 'evidence') => {
    ws.jumpToCitation(passageId, fromPane);
    setCenterTab('reader');
    setMobileTab('reader');
  };

  const handleToggleTheme = () => {
    if (!ws.state) return;
    const sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const target: 'light' | 'dark' = effectiveScheme === 'dark' ? 'light' : 'dark';
    ws.updateTheme(target === sys ? 'system' : target);
  };

  const handleWindowDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingFile(false);
    if (!ws.activeProject) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const txt = await extractUploadedFileText(file);
      ws.addSource({
        rawInput: txt,
        title: file.name,
        typeOverride: file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'article',
      });
      return;
    }
    const droppedText = e.dataTransfer.getData('text/plain');
    if (droppedText?.trim()) {
      ws.addSource({ rawInput: droppedText });
    }
  };

  if (!ws.state) {
    return (
      <div className="min-h-svh flex items-center justify-center text-sm" style={{ color: 'var(--muted)' }}>
        Loading {APP_CONFIG.APP_NAME}…
      </div>
    );
  }

  const activeSource = ws.projectSources.find((s) => s.id === ws.activeSourceId) ?? null;
  const unresolvedConflicts = ws.projectContradictions.filter((c) => c.resolution === 'unresolved').length;
  const activeSnapshot = ws.activeProject ? ws.state.briefSnapshots[ws.activeProject.id] ?? null : null;

  return (
    <div
      className={`min-h-svh flex flex-col ${ws.activeProject ? 'lg:h-svh lg:overflow-hidden' : ''}`}
      onDragOver={(e) => {
        if (ws.activeProject) {
          e.preventDefault();
          setDraggingFile(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDraggingFile(false);
      }}
      onDrop={handleWindowDrop}
    >
      {/* Window drag-and-drop overlay */}
      {draggingFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 pointer-events-none"
          style={{ background: 'rgba(17,19,24,0.68)' }}
        >
          <div
            className="px-8 py-6 rounded-2xl border-2 border-dashed text-center"
            style={{ background: 'var(--surface)', borderColor: 'var(--amber-border)', color: 'var(--ink)' }}
          >
            <p className="font-serif-editorial text-2xl font-medium">Drop to add source</p>
            <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
              URLs, .txt, .md, .pdf, or text snippets are indexed immediately
            </p>
          </div>
        </div>
      )}

      <TopBar
        projects={ws.state.projects}
        activeProject={ws.activeProject}
        theme={ws.state.settings.theme}
        effectiveScheme={effectiveScheme}
        onGoHome={() => {
          ws.openProject(null);
          setHubSearchOpen(false);
        }}
        onSelectProject={(id) => {
          ws.openProject(id);
          setHubSearchOpen(false);
          setCenterTab('reader');
          setRightTab('brief');
          setMobileTab('brief');
        }}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenWebSearch={() => {
          if (ws.activeProject) {
            setCenterTab('search');
            setMobileTab('reader');
          } else {
            setHubSearchOpen(true);
          }
        }}
        onFreshnessCheck={ws.runFreshnessCheck}
        onOpenExport={() => setExportOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleTheme={handleToggleTheme}
      />

      {!ws.activeProject ? (
        hubSearchOpen ? (
          <main id="workspace-main" className="max-w-5xl w-full mx-auto flex-1 flex flex-col min-h-0 px-2 sm:px-4 py-4">
            <div className="px-2 sm:px-4 mb-1">
              <button
                type="button"
                onClick={() => setHubSearchOpen(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--teal)' }}
              >
                <ArrowLeft size={13} aria-hidden="true" />
                Back to Projects
              </button>
            </div>
            <WebSearchView
              initialQuery={webSearchInitialQuery}
              cachedSearches={ws.cachedSearches}
              existingSources={ws.state.sources}
              customSearchEndpoint={ws.state.settings.customSearchEndpoint}
              hasActiveProject={false}
              onCacheSearch={ws.upsertCachedSearch}
              onDeleteCachedSearch={ws.deleteCachedSearch}
              onSaveResultOffline={(res, fullText) => {
                ws.saveWebResultToProject(res, fullText);
                setHubSearchOpen(false);
                setCenterTab('reader');
                setRightTab('brief');
                setMobileTab('reader');
              }}
              onNotify={ws.notify}
            />
          </main>
        ) : (
          <ProjectHub
            projects={ws.state.projects}
            sources={ws.state.sources}
            cachedSearches={ws.cachedSearches}
            onOpenProject={(id) => {
              ws.openProject(id);
              setCenterTab('reader');
              setRightTab('brief');
              setMobileTab('brief');
            }}
            onCreateProject={ws.createProject}
            onSearchInternet={(q) => {
              setWebSearchInitialQuery(q);
              setHubSearchOpen(true);
            }}
          />
        )
      ) : (
        /* 3-Pane Desktop Research Workspace / Bottom-Tab Mobile Layout */
        <main
          id="workspace-main"
          className="no-print flex-1 flex flex-col lg:grid min-h-0 h-[calc(100svh-52px)] pb-14 lg:pb-0"
          style={{
            gridTemplateColumns: leftCollapsed
              ? 'minmax(0, 1fr) minmax(320px, 380px)'
              : 'minmax(265px, 290px) minmax(0, 1fr) minmax(320px, 390px)',
          }}
        >
          {/* Left Pane: Sources & Evidence Bank */}
          <div className={`${mobileTab === 'sources' ? 'flex' : 'hidden'} ${leftCollapsed ? 'lg:hidden' : 'lg:flex'} flex-col min-h-0 h-full`}>
            <SourcesPane
              sources={ws.projectSources}
              activeSourceId={ws.activeSourceId}
              freshnessThresholdMonths={ws.activeProject.freshnessThresholdMonths}
              onSelectSource={(id) => {
                ws.setActiveSourceId(id);
                setCenterTab('reader');
                setMobileTab('reader');
              }}
              onToggleFlag={ws.toggleSourceFlag}
              onAddSource={ws.addSource}
              onJumpToPassage={(pid) => handleJump(pid, 'evidence')}
              onInsertQuoteToBrief={(text, cids) => {
                ws.addBlockToBrief(null, text, cids);
                setRightTab('brief');
              }}
              onUpdateQuoteNote={ws.updatePassageNote}
              onNotify={ws.notify}
              quickCaptureRef={quickCaptureRef}
            />
          </div>

          {/* Center Pane: Reader / Compare Matrix / Conflicts & Gaps */}
          <section
            className={`${
              mobileTab === 'reader' || mobileTab === 'conflicts' ? 'flex' : 'hidden'
            } lg:flex flex-col min-w-0 min-h-0 h-full border-r`}
            style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
            aria-label="Primary research canvas"
          >
            {/* Center Tab Bar */}
            <div
              className="flex items-center justify-between gap-2 px-2.5 border-b shrink-0"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Center workspace view">
                <button
                  type="button"
                  onClick={() => setLeftCollapsed((v) => !v)}
                  className="hidden lg:inline-flex p-1.5 mr-1 rounded hover:bg-[var(--surface-hover)] cursor-pointer"
                  style={{ color: 'var(--muted)' }}
                  aria-label={leftCollapsed ? 'Expand sources pane' : 'Collapse sources pane'}
                >
                  {leftCollapsed ? <PanelLeftOpen size={15} aria-hidden="true" /> : <PanelLeftClose size={15} aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={centerTab === 'reader'}
                  onClick={() => { setCenterTab('reader'); setMobileTab('reader'); }}
                  className="relative inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ color: centerTab === 'reader' ? 'var(--ink)' : 'var(--muted)' }}
                >
                  <BookOpen size={13} aria-hidden="true" />
                  Reader
                  {centerTab === 'reader' && <span className="absolute inset-x-2 bottom-0 h-0.5" style={{ background: 'var(--accent)' }} />}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={centerTab === 'matrix'}
                  onClick={() => { setCenterTab('matrix'); setMobileTab('reader'); }}
                  className="relative inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ color: centerTab === 'matrix' ? 'var(--ink)' : 'var(--muted)' }}
                >
                  <Table2 size={13} aria-hidden="true" />
                  Compare
                  {centerTab === 'matrix' && <span className="absolute inset-x-2 bottom-0 h-0.5" style={{ background: 'var(--accent)' }} />}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={centerTab === 'conflicts'}
                  onClick={() => { setCenterTab('conflicts'); setMobileTab('conflicts'); }}
                  className="relative inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ color: centerTab === 'conflicts' ? 'var(--ink)' : 'var(--muted)' }}
                >
                  <Scale size={13} aria-hidden="true" />
                  Conflicts & Gaps
                  {unresolvedConflicts + ws.projectBlindSpots.length > 0 && (
                    <span
                      className="px-1.5 py-0 rounded-full text-[10px] font-mono-meta font-bold"
                      style={{ background: 'var(--coral-bg)', color: 'var(--coral)' }}
                    >
                      {unresolvedConflicts + ws.projectBlindSpots.length}
                    </span>
                  )}
                  {centerTab === 'conflicts' && <span className="absolute inset-x-2 bottom-0 h-0.5" style={{ background: 'var(--coral-border)' }} />}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={centerTab === 'search'}
                  onClick={() => { setCenterTab('search'); setMobileTab('reader'); }}
                  className="relative inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ color: centerTab === 'search' ? 'var(--teal)' : 'var(--muted)' }}
                >
                  <Globe size={13} aria-hidden="true" />
                  Web Search
                  {ws.cachedSearches.length > 0 && (
                    <span
                      className="px-1.5 py-0 rounded-full text-[10px] font-mono-meta font-bold"
                      style={{ background: 'var(--teal-bg)', color: 'var(--teal)' }}
                    >
                      {ws.cachedSearches.length}
                    </span>
                  )}
                  {centerTab === 'search' && <span className="absolute inset-x-2 bottom-0 h-0.5" style={{ background: 'var(--teal-border)' }} />}
                </button>
              </div>
            </div>

            {centerTab === 'reader' && (
              <ReaderView
                source={activeSource}
                freshnessThresholdMonths={ws.activeProject.freshnessThresholdMonths}
                fontSize={ws.state.settings.readerFontSize}
                readingWidth={ws.state.settings.readerWidth}
                jumpTarget={ws.jumpTarget}
                onFontSizeChange={(readerFontSize) => ws.updateSettings({ readerFontSize })}
                onWidthChange={(readerWidth) => ws.updateSettings({ readerWidth })}
                onToggleStar={ws.toggleStarPassage}
                onSaveSelection={ws.saveHighlightPassage}
                onSendToBrief={(text, cids) => {
                  ws.addBlockToBrief(null, text, cids);
                  setRightTab('brief');
                }}
                onAskAbout={(text) => {
                  ws.askSources(text, false);
                  setRightTab('chat');
                  setMobileTab('chat');
                }}
                onReplaceSourceText={ws.replaceSourceText}
                onProgressChange={ws.updateReadProgress}
              />
            )}

            {centerTab === 'matrix' && (
              <CompareMatrixView
                matrix={ws.projectMatrix}
                projectTitle={ws.activeProject.title}
                passageIndex={ws.passageIndex}
                onJumpToCitation={(pid) => handleJump(pid, 'matrix')}
                onUpdateCell={ws.updateMatrixCell}
                onToggleBest={ws.toggleMatrixBest}
                onAddRow={ws.addMatrixRow}
                onAddColumn={ws.addMatrixColumn}
                onNotify={ws.notify}
              />
            )}

            {centerTab === 'conflicts' && (
              <ConflictsGapsView
                mode={ws.activeProject.mode}
                sources={ws.projectSources}
                contradictions={ws.projectContradictions}
                blindSpots={ws.projectBlindSpots}
                passageIndex={ws.passageIndex}
                onResolveConflict={ws.resolveContradiction}
                onDismissBlindSpot={ws.dismissBlindSpot}
                onJumpToCitation={(pid) => handleJump(pid, 'conflicts')}
                onNotify={ws.notify}
              />
            )}

            {centerTab === 'search' && (
              <WebSearchView
                initialQuery={webSearchInitialQuery}
                cachedSearches={ws.cachedSearches}
                existingSources={ws.projectSources}
                customSearchEndpoint={ws.state.settings.customSearchEndpoint}
                hasActiveProject={true}
                onCacheSearch={ws.upsertCachedSearch}
                onDeleteCachedSearch={ws.deleteCachedSearch}
                onSaveResultOffline={(res, fullText) => {
                  ws.saveWebResultToProject(res, fullText);
                }}
                onNotify={ws.notify}
              />
            )}
          </section>

          {/* Right Pane: Living Brief (Default) & Ask Sources Chat */}
          <aside
            className={`${
              mobileTab === 'brief' || mobileTab === 'chat' ? 'flex' : 'hidden'
            } lg:flex flex-col min-w-0 min-h-0 h-full`}
            style={{ background: 'var(--surface)' }}
            aria-label="Living Brief and Source Chat"
          >
            <div className="flex border-b px-2 pt-1.5 gap-1 shrink-0" role="tablist" aria-label="Companion pane view" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'brief'}
                onClick={() => { setRightTab('brief'); setMobileTab('brief'); }}
                className="relative flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold cursor-pointer"
                style={{ color: rightTab === 'brief' ? 'var(--ink)' : 'var(--muted)' }}
              >
                <FileText size={13} aria-hidden="true" />
                Living Brief
                {ws.projectPendingDiffs.length > 0 && (
                  <span
                    className="px-1.5 py-0 rounded-full text-[10px] font-mono-meta font-bold"
                    style={{ background: 'var(--amber-bg)', color: 'var(--amber)' }}
                  >
                    {ws.projectPendingDiffs.length}
                  </span>
                )}
                {rightTab === 'brief' && <span className="absolute inset-x-2 bottom-0 h-0.5" style={{ background: 'var(--accent)' }} />}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'chat'}
                onClick={() => { setRightTab('chat'); setMobileTab('chat'); }}
                className="relative flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold cursor-pointer"
                style={{ color: rightTab === 'chat' ? 'var(--ink)' : 'var(--muted)' }}
              >
                <MessageSquare size={13} aria-hidden="true" />
                Ask Sources
                {rightTab === 'chat' && <span className="absolute inset-x-2 bottom-0 h-0.5" style={{ background: 'var(--teal-border)' }} />}
              </button>
            </div>

            {rightTab === 'brief' ? (
              <BriefPane
                sections={ws.projectBriefSections}
                pendingDiffs={ws.projectPendingDiffs}
                snapshot={activeSnapshot}
                passageIndex={ws.passageIndex}
                onJumpToCitation={(pid) => handleJump(pid, 'brief')}
                onUpdateBlock={ws.updateBriefBlock}
                onToggleBlockLock={ws.toggleBlockLock}
                onToggleSectionLock={ws.toggleSectionLock}
                onDeleteBlock={ws.deleteBriefBlock}
                onAddBlock={(secId, text, cids) => ws.addBlockToBrief(secId, text, cids)}
                onMoveSection={ws.moveBriefSection}
                onResolveDiff={ws.resolvePendingDiff}
                onAcceptAllDiffs={ws.acceptAllPendingDiffs}
                onUndoMerge={ws.undoLastBriefMerge}
              />
            ) : (
              <ChatPane
                messages={ws.projectMessages}
                passageIndex={ws.passageIndex}
                onAsk={ws.askSources}
                onJumpToCitation={(pid) => handleJump(pid, 'chat')}
                onAddToBrief={(text, cids) => {
                  ws.addBlockToBrief(null, text, cids);
                  setRightTab('brief');
                }}
              />
            )}
          </aside>

          {/* Mobile floating "Back to Brief" chip after citation jump */}
          {ws.jumpTarget && mobileTab === 'reader' && ws.jumpTarget.fromPane === 'brief' && (
            <button
              type="button"
              onClick={() => {
                setMobileTab('brief');
                ws.setJumpTarget(null);
              }}
              className="lg:hidden fixed bottom-16 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full shadow-lg text-xs font-semibold cursor-pointer"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <ArrowLeft size={13} aria-hidden="true" />
              Back to Brief
            </button>
          )}

          {/* Mobile Bottom Navigation Tabs */}
          <nav
            aria-label="Workspace mobile navigation"
            className="lg:hidden fixed inset-x-0 bottom-0 z-30 h-14 border-t grid grid-cols-5"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            {(
              [
                { id: 'sources', label: 'Sources', icon: <PanelLeftOpen size={16} aria-hidden="true" /> },
                { id: 'reader', label: 'Reader', icon: <BookOpen size={16} aria-hidden="true" /> },
                { id: 'brief', label: 'Brief', icon: <FileText size={16} aria-hidden="true" /> },
                { id: 'chat', label: 'Chat', icon: <MessageSquare size={16} aria-hidden="true" /> },
                { id: 'conflicts', label: 'Gaps', icon: <Scale size={16} aria-hidden="true" /> },
              ] as const
            ).map((item) => {
              const active = mobileTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMobileTab(item.id);
                    if (item.id === 'brief') setRightTab('brief');
                    if (item.id === 'chat') setRightTab('chat');
                    if (item.id === 'conflicts') setCenterTab('conflicts');
                    if (item.id === 'reader') setCenterTab('reader');
                  }}
                  className="flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold cursor-pointer"
                  style={{ color: active ? 'var(--accent)' : 'var(--muted)' }}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>
        </main>
      )}

      {/* Print-Only PDF Brief Layout */}
      {ws.activeProject && (
        <section className="hidden print-only-brief max-w-3xl mx-auto p-6">
          <h1 className="font-serif-editorial text-3xl font-bold mb-1">{ws.activeProject.title}</h1>
          <p className="text-sm italic mb-6">{ws.activeProject.researchQuestion}</p>
          {ws.projectBriefSections.map((sec) => (
            <div key={sec.id} className="mb-5">
              <h2 className="font-serif-editorial text-xl font-semibold border-b pb-1 mb-2">{sec.heading}</h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm">
                {sec.blocks.map((b) => (
                  <li key={b.id}>
                    {b.text}{' '}
                    {b.citationIds.length > 0 && `[${b.citationIds.map((id) => ws.passageIndex.get(id)?.sourceNumber ?? '?').join(', ')}]`}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="print-break-before mt-8">
            <h2 className="font-serif-editorial text-xl font-semibold border-b pb-1 mb-2">Bibliography</h2>
            <ol className="list-decimal pl-5 space-y-1 text-xs">
              {ws.projectSources.map((s) => (
                <li key={s.id}>
                  <strong>{s.title}</strong> — {s.author || 'Unknown'} ({s.publishedDate || 'n.d.'}) {s.url || ''}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* Inline Toast */}
      {ws.toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-16 lg:bottom-5 right-4 z-50 px-4 py-2.5 rounded-lg border shadow-lg text-xs font-medium"
          style={{ background: 'var(--ink)', color: 'var(--bg)', borderColor: 'var(--border-strong)' }}
        >
          {ws.toast}
        </div>
      )}

      {/* Modals */}
      <CommandPaletteModal
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        projects={ws.state.projects}
        sources={ws.activeProject ? ws.projectSources : ws.state.sources}
        onOpenProject={(id) => {
          ws.openProject(id);
          setCenterTab('reader');
          setRightTab('brief');
        }}
        onJumpToPassage={(p, s) => {
          if (ws.activeProject?.id !== s.projectId) ws.openProject(s.projectId);
          setTimeout(() => {
            ws.setActiveSourceId(s.id);
            ws.setJumpTarget({ sourceId: s.id, passageId: p.id, fromPane: 'brief', nonce: Date.now() });
            setCenterTab('reader');
            setMobileTab('reader');
          }, 40);
        }}
        onQuickAddSource={(txt) => {
          if (!ws.activeProject) ws.createProject(txt, 'general');
          else ws.addSource({ rawInput: txt });
        }}
      />

      {ws.activeProject && (
        <ExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          state={ws.state}
          project={ws.activeProject}
          sections={ws.projectBriefSections}
          sources={ws.projectSources}
          matrix={ws.projectMatrix}
          onNotify={ws.notify}
        />
      )}

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={ws.state.settings}
        activeProject={ws.activeProject}
        onUpdateTheme={ws.updateTheme}
        onUpdateSettings={ws.updateSettings}
        onSetProjectMode={ws.setProjectMode}
        onImportJson={ws.importBackupJson}
        onResetDemo={ws.resetDemoData}
      />
    </div>
  );
}

export default App;
