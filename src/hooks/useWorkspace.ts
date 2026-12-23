import { useCallback, useEffect, useMemo, useState } from 'react';
import { APP_CONFIG } from '../config';
import { parseAndroidBackupToWorkspace, type AndroidBackupPayload } from '../services/exportEngine';
import { localWorkspaceRepository } from '../services/repository';
import {
  answerFromSavedSources,
  createNewProjectFromQuestion,
  detectInputKind,
  generatePendingDiffsForSource,
  inferCredibility,
  parseContentIntoPassages,
  runFreshnessAndGapAudit,
  scanNewContradictions,
  uid,
  verifyCitations,
} from '../services/researchEngine';
import type {
  BriefBlock,
  CachedSearchRecord,
  ConflictResolution,
  CredibilityTier,
  HighlightJumpTarget,
  OnlineSearchResult,
  Passage,
  Source,
  SourceType,
  ThemePreference,
  WorkspaceMode,
  WorkspaceState,
} from '../types';

export function useWorkspace() {
  const [state, setState] = useState<WorkspaceState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activeSourceId, setActiveSourceId] = useState<string | null>(null);
  const [jumpTarget, setJumpTarget] = useState<HighlightJumpTarget | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
  }, []);

  useEffect(() => {
    let mounted = true;
    localWorkspaceRepository.load().then((loaded) => {
      if (!mounted) return;
      setState(loaded);
      if (loaded.activeProjectId) {
        const firstSrc = loaded.sources.find((s) => s.projectId === loaded.activeProjectId);
        if (firstSrc) setActiveSourceId(firstSrc.id);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist changes cleanly through the repository adapter
  useEffect(() => {
    if (!state) return;
    localWorkspaceRepository.save(state);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute('content', state.settings.theme === 'system' ? 'light dark' : state.settings.theme);
    }
    try {
      if (state.settings.theme === 'system') localStorage.removeItem(APP_CONFIG.SCHEME_KEY);
      else localStorage.setItem(APP_CONFIG.SCHEME_KEY, state.settings.theme);
    } catch {
      // ignore
    }
  }, [state]);

  const activeProject = useMemo(
    () => state?.projects.find((p) => p.id === state.activeProjectId) ?? null,
    [state]
  );

  const projectSources = useMemo(
    () => (state && activeProject ? state.sources.filter((s) => s.projectId === activeProject.id) : []),
    [state, activeProject]
  );

  const projectBriefSections = useMemo(
    () =>
      state && activeProject
        ? state.briefSections
            .filter((s) => s.projectId === activeProject.id)
            .sort((a, b) => a.order - b.order)
        : [],
    [state, activeProject]
  );

  const projectPendingDiffs = useMemo(
    () =>
      state && activeProject
        ? state.pendingDiffs.filter((d) => d.projectId === activeProject.id && d.status === 'pending')
        : [],
    [state, activeProject]
  );

  const projectContradictions = useMemo(
    () => (state && activeProject ? state.contradictions.filter((c) => c.projectId === activeProject.id) : []),
    [state, activeProject]
  );

  const projectBlindSpots = useMemo(
    () => (state && activeProject ? state.blindSpots.filter((b) => b.projectId === activeProject.id && !b.dismissed) : []),
    [state, activeProject]
  );

  const projectMatrix = useMemo(
    () => (state && activeProject ? state.matrices.find((m) => m.projectId === activeProject.id) ?? null : null),
    [state, activeProject]
  );

  const projectMessages = useMemo(
    () => (state && activeProject ? state.chatMessages.filter((m) => m.projectId === activeProject.id) : []),
    [state, activeProject]
  );

  const passageIndex = useMemo(() => {
    const map = new Map<string, { passage: Passage; source: Source; sourceNumber: number }>();
    projectSources.forEach((src, sIdx) => {
      src.passages.forEach((p) => {
        map.set(p.id, { passage: p, source: src, sourceNumber: sIdx + 1 });
      });
    });
    return map;
  }, [projectSources]);

  const openProject = useCallback(
    (projectId: string | null) => {
      setState((prev) => {
        if (!prev) return prev;
        if (projectId) {
          const first = prev.sources.find((s) => s.projectId === projectId);
          setActiveSourceId(first?.id ?? null);
        } else {
          setActiveSourceId(null);
        }
        return { ...prev, activeProjectId: projectId };
      });
      setJumpTarget(null);
    },
    []
  );

  const createProject = useCallback(
    (question: string, mode: WorkspaceMode) => {
      const { project, sections } = createNewProjectFromQuestion(question, mode);
      setState((prev) => {
        if (!prev) return prev;
        const preset = APP_CONFIG.MODE_PRESETS[mode];
        const newMatrix = {
          id: uid('mat'),
          projectId: project.id,
          entities: [
            { id: uid('ent'), name: 'Option A' },
            { id: uid('ent'), name: 'Option B' },
          ],
          attributes: preset.defaultAttributes.map((label) => ({
            id: uid('attr'),
            label,
            cells: {},
          })),
        };
        return {
          ...prev,
          projects: [project, ...prev.projects],
          briefSections: [...prev.briefSections, ...sections],
          matrices: [...prev.matrices, newMatrix],
          activeProjectId: project.id,
        };
      });
      setActiveSourceId(null);
      notify(`Created "${project.title}" — drop 2–3 sources to start.`);
    },
    [notify]
  );

  const setProjectMode = useCallback((projectId: string, mode: WorkspaceMode) => {
    const preset = APP_CONFIG.MODE_PRESETS[mode];
    setState((prev) =>
      prev
        ? {
            ...prev,
            projects: prev.projects.map((p) =>
              p.id === projectId
                ? { ...p, mode, freshnessThresholdMonths: preset.freshnessMonths, updatedAt: new Date().toISOString() }
                : p
            ),
          }
        : prev
    );
    notify(`Switched mode to ${preset.label}.`);
  }, [notify]);

  const addSource = useCallback(
    (payload: {
      rawInput: string;
      title?: string;
      author?: string;
      publishedDate?: string | null;
      typeOverride?: SourceType;
      credibilityOverride?: CredibilityTier;
      forceManualPasteUrl?: string | null;
    }) => {
      setState((prev) => {
        if (!prev || !prev.activeProjectId) return prev;
        const projectId = prev.activeProjectId;
        const detected = detectInputKind(payload.rawInput);
        const srcId = uid('src');

        let type: SourceType = payload.typeOverride || 'article';
        let fetchStatus: Source['fetchStatus'] = 'parsed';
        let fetchNote: string | null = null;
        let contentText = payload.rawInput.trim();
        let url: string | null = payload.forceManualPasteUrl ?? detected.url;

        if (!payload.typeOverride) {
          if (detected.kind === 'youtube') type = 'youtube';
          else if (detected.kind === 'pdf_url') type = 'pdf';
          else if (detected.kind === 'transcript') type = 'transcript';
          else if (detected.kind === 'text' && contentText.length < 220) type = 'note';
        }

        // URL-only drop: explain CORS/paywall honestly and offer 1-click "Paste article text instead"
        if (detected.url && !payload.forceManualPasteUrl) {
          fetchStatus = 'needs_manual_paste';
          fetchNote =
            'Live auto-fetch from external sites is blocked by browser CORS or paywalls. Click "Paste article text instead" to index exact quotable passages offline.';
          contentText = `Saved link from ${detected.url}. Paste the key paragraphs or transcript here so ${APP_CONFIG.APP_NAME} can anchor click-to-highlight citations.`;
          url = detected.url;
        }

        const firstLine = contentText.split('\n')[0].trim();
        const wordTrimTitle =
          firstLine.length > 58 ? `${firstLine.slice(0, 58).replace(/\s+\S*$/, '').trim()}…` : firstLine;
        const autoTitle =
          payload.title?.trim() ||
          (detected.url
            ? (() => {
                try {
                  const u = new URL(detected.url);
                  return `${u.hostname.replace(/^www\./, '')}${u.pathname !== '/' ? u.pathname.slice(0, 32) : ''}`;
                } catch {
                  return detected.url.slice(0, 48);
                }
              })()
            : wordTrimTitle);

        const { normalized, passages } = parseContentIntoPassages(srcId, contentText);
        const credibilityTier = payload.credibilityOverride || inferCredibility(url, autoTitle, type);
        const now = new Date().toISOString();

        const newSource: Source = {
          id: srcId,
          projectId,
          type,
          credibilityTier,
          title: autoTitle || 'Untitled Source',
          author: payload.author?.trim() || null,
          url,
          publishedDate: payload.publishedDate || null,
          addedAt: now,
          fetchStatus,
          readProgress: 0,
          rawContent: normalized,
          passages,
          topicGroup: type === 'youtube' ? 'Video Transcripts' : type === 'note' ? 'Quick Notes' : 'Captured Sources',
          fetchNote,
        };

        const existingProjectSources = prev.sources.filter((s) => s.projectId === projectId);
        const existingProjectPassages = existingProjectSources.flatMap((s) => s.passages);
        const existingSections = prev.briefSections.filter((b) => b.projectId === projectId);

        const newDiffs =
          fetchStatus === 'parsed'
            ? generatePendingDiffsForSource(newSource, existingSections, existingProjectPassages)
            : [];

        const updatedSources = [newSource, ...prev.sources];
        const projSourcesNow = updatedSources.filter((s) => s.projectId === projectId);
        const existingCons = prev.contradictions.filter((c) => c.projectId === projectId);
        const newCons = fetchStatus === 'parsed' ? scanNewContradictions(projectId, projSourcesNow, existingCons) : [];

        setActiveSourceId(srcId);
        notify(
          fetchStatus === 'needs_manual_paste'
            ? 'URL saved — paste text to enable exact quote citations.'
            : newDiffs.length > 0
              ? `Source indexed — ${newDiffs.length} suggested brief update${newDiffs.length === 1 ? '' : 's'} ready.`
              : `Added "${newSource.title}".`
        );

        return {
          ...prev,
          sources: updatedSources,
          pendingDiffs: [...prev.pendingDiffs, ...newDiffs],
          contradictions: [...prev.contradictions, ...newCons],
          projects: prev.projects.map((p) => (p.id === projectId ? { ...p, updatedAt: now } : p)),
        };
      });
    },
    [notify]
  );

  const replaceSourceText = useCallback(
    (sourceId: string, pastedText: string) => {
      setState((prev) => {
        if (!prev) return prev;
        const target = prev.sources.find((s) => s.id === sourceId);
        if (!target) return prev;
        const { normalized, passages } = parseContentIntoPassages(sourceId, pastedText);
        const updatedSrc: Source = {
          ...target,
          rawContent: normalized,
          passages,
          fetchStatus: 'parsed',
          fetchNote: null,
        };
        const projectId = target.projectId;
        const existingSections = prev.briefSections.filter((b) => b.projectId === projectId);
        const otherPassages = prev.sources
          .filter((s) => s.projectId === projectId && s.id !== sourceId)
          .flatMap((s) => s.passages);
        const diffs = generatePendingDiffsForSource(updatedSrc, existingSections, otherPassages);
        notify(`Text indexed (${passages.length} passages) — ${diffs.length} brief update${diffs.length === 1 ? '' : 's'} ready.`);
        return {
          ...prev,
          sources: prev.sources.map((s) => (s.id === sourceId ? updatedSrc : s)),
          pendingDiffs: [...prev.pendingDiffs, ...diffs],
        };
      });
    },
    [notify]
  );

  const toggleSourceFlag = useCallback((sourceId: string) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            sources: prev.sources.map((s) =>
              s.id === sourceId ? { ...s, isFlagged: !s.isFlagged } : s
            ),
          }
        : prev
    );
  }, []);

  const updateReadProgress = useCallback((sourceId: string, progress: number) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            sources: prev.sources.map((s) =>
              s.id === sourceId ? { ...s, readProgress: Math.max(s.readProgress, Math.min(100, Math.round(progress))) } : s
            ),
          }
        : prev
    );
  }, []);

  const saveHighlightPassage = useCallback(
    (sourceId: string, passageId: string | null, selectedText: string, note?: string, themeTag?: string) => {
      setState((prev) => {
        if (!prev) return prev;
        const sources = prev.sources.map((s) => {
          if (s.id !== sourceId) return s;
          if (passageId) {
            return {
              ...s,
              passages: s.passages.map((p) =>
                p.id === passageId
                  ? {
                      ...p,
                      isStarred: true,
                      userNote: note !== undefined ? note : p.userNote,
                      themeTag: themeTag !== undefined ? themeTag : p.themeTag,
                    }
                  : p
              ),
            };
          }
          const idx = s.rawContent.indexOf(selectedText);
          const newP: Passage = {
            id: uid(`${sourceId}-q`),
            sourceId,
            text: selectedText,
            startOffset: idx >= 0 ? idx : 0,
            endOffset: idx >= 0 ? idx + selectedText.length : selectedText.length,
            timestamp: null,
            isStarred: true,
            userNote: note ?? null,
            themeTag: themeTag ?? 'Quote',
          };
          return { ...s, passages: [...s.passages, newP] };
        });
        notify('Saved to Evidence Bank.');
        return { ...prev, sources };
      });
    },
    [notify]
  );

  const toggleStarPassage = useCallback((sourceId: string, passageId: string) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            sources: prev.sources.map((s) =>
              s.id === sourceId
                ? {
                    ...s,
                    passages: s.passages.map((p) =>
                      p.id === passageId ? { ...p, isStarred: !p.isStarred } : p
                    ),
                  }
                : s
            ),
          }
        : prev
    );
  }, []);

  const updatePassageNote = useCallback((sourceId: string, passageId: string, note: string) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            sources: prev.sources.map((s) =>
              s.id === sourceId
                ? {
                    ...s,
                    passages: s.passages.map((p) =>
                      p.id === passageId ? { ...p, userNote: note } : p
                    ),
                  }
                : s
            ),
          }
        : prev
    );
    notify('Quote note saved.');
  }, [notify]);

  const jumpToCitation = useCallback(
    (passageId: string, fromPane: HighlightJumpTarget['fromPane']) => {
      const hit = passageIndex.get(passageId);
      if (!hit) {
        notify('That cited passage is no longer in this project.');
        return;
      }
      setActiveSourceId(hit.source.id);
      setJumpTarget({ sourceId: hit.source.id, passageId, fromPane, nonce: Date.now() });
    },
    [passageIndex, notify]
  );

  // Brief editing, locking, pending diffs & undo snapshot
  const updateBriefBlock = useCallback(
    (sectionId: string, blockId: string, nextText: string) => {
      setState((prev) =>
        prev
          ? {
              ...prev,
              briefSections: prev.briefSections.map((s) =>
                s.id === sectionId
                  ? {
                      ...s,
                      blocks: s.blocks.map((b) => (b.id === blockId ? { ...b, text: nextText, lockedByUser: true } : b)),
                    }
                  : s
              ),
            }
          : prev
      );
    },
    []
  );

  const toggleBlockLock = useCallback((sectionId: string, blockId: string) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            briefSections: prev.briefSections.map((s) =>
              s.id === sectionId
                ? {
                    ...s,
                    blocks: s.blocks.map((b) =>
                      b.id === blockId ? { ...b, lockedByUser: !b.lockedByUser } : b
                    ),
                  }
                : s
            ),
          }
        : prev
    );
  }, []);

  const toggleSectionLock = useCallback((sectionId: string) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            briefSections: prev.briefSections.map((s) =>
              s.id === sectionId ? { ...s, lockedByUser: !s.lockedByUser } : s
            ),
          }
        : prev
    );
  }, []);

  const addBlockToBrief = useCallback(
    (sectionId: string | null, text: string, citationIds: string[]) => {
      setState((prev) => {
        if (!prev || !prev.activeProjectId) return prev;
        const projId = prev.activeProjectId;
        const projSections = prev.briefSections.filter((s) => s.projectId === projId);
        const targetSec =
          (sectionId && projSections.find((s) => s.id === sectionId)) ||
          projSections.find((s) => !s.lockedByUser) ||
          projSections[0];
        if (!targetSec) return prev;
        const validIds = new Set(
          prev.sources.filter((s) => s.projectId === projId).flatMap((s) => s.passages.map((p) => p.id))
        );
        const verified = verifyCitations(citationIds, validIds, 'supported');
        const newBlock: BriefBlock = {
          id: uid('blk'),
          text: text.trim(),
          citationIds: verified.citationIds,
          supportStatus: verified.supportStatus,
          lockedByUser: false,
        };
        notify(`Added to "${targetSec.heading}".`);
        return {
          ...prev,
          briefSections: prev.briefSections.map((s) =>
            s.id === targetSec.id ? { ...s, blocks: [...s.blocks, newBlock] } : s
          ),
        };
      });
    },
    [notify]
  );

  const deleteBriefBlock = useCallback((sectionId: string, blockId: string) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            briefSections: prev.briefSections.map((s) =>
              s.id === sectionId ? { ...s, blocks: s.blocks.filter((b) => b.id !== blockId) } : s
            ),
          }
        : prev
    );
  }, []);

  const moveBriefSection = useCallback((sectionId: string, dir: -1 | 1) => {
    setState((prev) => {
      if (!prev || !prev.activeProjectId) return prev;
      const projId = prev.activeProjectId;
      const ordered = prev.briefSections
        .filter((s) => s.projectId === projId)
        .sort((a, b) => a.order - b.order);
      const idx = ordered.findIndex((s) => s.id === sectionId);
      const swap = idx + dir;
      if (idx < 0 || swap < 0 || swap >= ordered.length) return prev;
      const copy = [...ordered];
      [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
      const orderMap = new Map(copy.map((s, i) => [s.id, i]));
      return {
        ...prev,
        briefSections: prev.briefSections.map((s) =>
          orderMap.has(s.id) ? { ...s, order: orderMap.get(s.id)! } : s
        ),
      };
    });
  }, []);

  const resolvePendingDiff = useCallback(
    (diffId: string, decision: 'accepted' | 'rejected') => {
      setState((prev) => {
        if (!prev || !prev.activeProjectId) return prev;
        const projId = prev.activeProjectId;
        const diff = prev.pendingDiffs.find((d) => d.id === diffId);
        if (!diff) return prev;

        let nextSections = prev.briefSections;
        let nextSnapshots = prev.briefSnapshots;

        if (decision === 'accepted') {
          const currentProjSections = prev.briefSections.filter((s) => s.projectId === projId);
          nextSnapshots = {
            ...prev.briefSnapshots,
            [projId]: {
              projectId: projId,
              sections: structuredClone(currentProjSections),
              savedAt: new Date().toISOString(),
              label: 'Before last update',
            },
          };
          const validIds = new Set(
            prev.sources.filter((s) => s.projectId === projId).flatMap((s) => s.passages.map((p) => p.id))
          );
          const verified = verifyCitations(diff.citationIds, validIds, 'supported');
          nextSections = prev.briefSections.map((s) => {
            if (s.id !== diff.sectionId) return s;
            if (s.lockedByUser) {
              // Respect locked section: append safely only if unlocked fallback? Actually never overwrite locked blocks.
              return s;
            }
            const newBlock: BriefBlock = {
              id: uid('blk'),
              text: diff.afterText,
              citationIds: verified.citationIds,
              supportStatus: diff.action === 'conflict_flag' ? 'inferred' : verified.supportStatus,
            };
            return { ...s, blocks: [...s.blocks, newBlock] };
          });
          notify('Update merged into Living Brief (undo snapshot saved).');
        } else {
          notify('Suggested update dismissed.');
        }

        return {
          ...prev,
          briefSections: nextSections,
          briefSnapshots: nextSnapshots,
          pendingDiffs: prev.pendingDiffs.map((d) => (d.id === diffId ? { ...d, status: decision } : d)),
        };
      });
    },
    [notify]
  );

  const acceptAllPendingDiffs = useCallback(() => {
    setState((prev) => {
      if (!prev || !prev.activeProjectId) return prev;
      const projId = prev.activeProjectId;
      const pending = prev.pendingDiffs.filter((d) => d.projectId === projId && d.status === 'pending');
      if (pending.length === 0) return prev;

      const currentProjSections = prev.briefSections.filter((s) => s.projectId === projId);
      const validIds = new Set(
        prev.sources.filter((s) => s.projectId === projId).flatMap((s) => s.passages.map((p) => p.id))
      );

      let sections = prev.briefSections.map((s) => ({ ...s, blocks: [...s.blocks] }));
      pending.forEach((diff) => {
        const verified = verifyCitations(diff.citationIds, validIds, 'supported');
        sections = sections.map((s) => {
          if (s.id !== diff.sectionId || s.lockedByUser) return s;
          return {
            ...s,
            blocks: [
              ...s.blocks,
              {
                id: uid('blk'),
                text: diff.afterText,
                citationIds: verified.citationIds,
                supportStatus: diff.action === 'conflict_flag' ? 'inferred' : verified.supportStatus,
              },
            ],
          };
        });
      });

      notify(`Merged ${pending.length} update${pending.length === 1 ? '' : 's'} into Living Brief.`);
      return {
        ...prev,
        briefSections: sections,
        briefSnapshots: {
          ...prev.briefSnapshots,
          [projId]: {
            projectId: projId,
            sections: structuredClone(currentProjSections),
            savedAt: new Date().toISOString(),
            label: 'Before last merge',
          },
        },
        pendingDiffs: prev.pendingDiffs.map((d) =>
          d.projectId === projId && d.status === 'pending' ? { ...d, status: 'accepted' } : d
        ),
      };
    });
  }, [notify]);

  const undoLastBriefMerge = useCallback(() => {
    setState((prev) => {
      if (!prev || !prev.activeProjectId) return prev;
      const projId = prev.activeProjectId;
      const snap = prev.briefSnapshots[projId];
      if (!snap) return prev;
      const others = prev.briefSections.filter((s) => s.projectId !== projId);
      const nextSnaps = { ...prev.briefSnapshots };
      delete nextSnaps[projId];
      notify('Restored Living Brief to previous snapshot.');
      return {
        ...prev,
        briefSections: [...others, ...snap.sections],
        briefSnapshots: nextSnaps,
      };
    });
  }, [notify]);

  // Conflicts & Freshness
  const resolveContradiction = useCallback((id: string, resolution: ConflictResolution) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            contradictions: prev.contradictions.map((c) => (c.id === id ? { ...c, resolution } : c)),
          }
        : prev
    );
    notify('Conflict decision saved.');
  }, [notify]);

  const dismissBlindSpot = useCallback((id: string) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            blindSpots: prev.blindSpots.map((b) => (b.id === id ? { ...b, dismissed: true } : b)),
          }
        : prev
    );
  }, []);

  const runFreshnessCheck = useCallback(() => {
    setState((prev) => {
      if (!prev || !prev.activeProjectId) return prev;
      const proj = prev.projects.find((p) => p.id === prev.activeProjectId);
      if (!proj) return prev;
      const pSources = prev.sources.filter((s) => s.projectId === proj.id);
      const pSections = prev.briefSections.filter((s) => s.projectId === proj.id);
      const pSpots = prev.blindSpots.filter((b) => b.projectId === proj.id);
      const audited = runFreshnessAndGapAudit(proj, pSources, pSections, pSpots);
      const otherSpots = prev.blindSpots.filter((b) => b.projectId !== proj.id);
      const outdatedCount = audited.filter((b) => b.category === 'outdated' && !b.dismissed).length;
      notify(
        outdatedCount > 0
          ? `Freshness Check: ${outdatedCount} outdated source${outdatedCount === 1 ? '' : 's'} flagged in Conflicts & Gaps.`
          : 'Freshness Check complete — all dated sources look current.'
      );
      return { ...prev, blindSpots: [...otherSpots, ...audited] };
    });
  }, [notify]);

  // Matrix editing
  const updateMatrixCell = useCallback(
    (attrId: string, entityId: string, value: string) => {
      setState((prev) => {
        if (!prev || !prev.activeProjectId) return prev;
        return {
          ...prev,
          matrices: prev.matrices.map((m) =>
            m.projectId === prev.activeProjectId
              ? {
                  ...m,
                  attributes: m.attributes.map((a) =>
                    a.id === attrId
                      ? {
                          ...a,
                          cells: {
                            ...a.cells,
                            [entityId]: {
                              value,
                              citationIds: a.cells[entityId]?.citationIds || [],
                              isBest: a.cells[entityId]?.isBest || false,
                            },
                          },
                        }
                      : a
                  ),
                }
              : m
          ),
        };
      });
    },
    []
  );

  const toggleMatrixBest = useCallback((attrId: string, entityId: string) => {
    setState((prev) => {
      if (!prev || !prev.activeProjectId) return prev;
      return {
        ...prev,
        matrices: prev.matrices.map((m) =>
          m.projectId === prev.activeProjectId
            ? {
                ...m,
                attributes: m.attributes.map((a) => {
                  if (a.id !== attrId) return a;
                  const nextCells = { ...a.cells };
                  Object.keys(nextCells).forEach((eid) => {
                    nextCells[eid] = { ...nextCells[eid], isBest: eid === entityId ? !nextCells[eid].isBest : false };
                  });
                  return { ...a, cells: nextCells };
                }),
              }
            : m
        ),
      };
    });
  }, []);

  const addMatrixRow = useCallback((label: string) => {
    if (!label.trim()) return;
    setState((prev) => {
      if (!prev || !prev.activeProjectId) return prev;
      return {
        ...prev,
        matrices: prev.matrices.map((m) =>
          m.projectId === prev.activeProjectId
            ? { ...m, attributes: [...m.attributes, { id: uid('attr'), label: label.trim(), cells: {} }] }
            : m
        ),
      };
    });
  }, []);

  const addMatrixColumn = useCallback((name: string) => {
    if (!name.trim()) return;
    setState((prev) => {
      if (!prev || !prev.activeProjectId) return prev;
      return {
        ...prev,
        matrices: prev.matrices.map((m) =>
          m.projectId === prev.activeProjectId
            ? { ...m, entities: [...m.entities, { id: uid('ent'), name: name.trim() }] }
            : m
        ),
      };
    });
  }, []);

  // Grounded Ask Sources chat
  const askSources = useCallback(
    (question: string, allowGeneralKnowledge: boolean) => {
      setState((prev) => {
        if (!prev || !prev.activeProjectId) return prev;
        const projId = prev.activeProjectId;
        const pSources = prev.sources.filter((s) => s.projectId === projId);
        const now = new Date().toISOString();
        const userMsg = {
          id: uid('msg'),
          projectId: projId,
          role: 'user' as const,
          content: question.trim(),
          citationIds: [],
          supportStatus: 'supported' as const,
          usedGeneralKnowledge: false,
          createdAt: now,
        };
        const replyData = answerFromSavedSources(question, pSources, allowGeneralKnowledge);
        const assistantMsg = {
          ...replyData,
          id: uid('msg'),
          projectId: projId,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          chatMessages: [...prev.chatMessages, userMsg, assistantMsg],
        };
      });
    },
    []
  );

  // Settings & JSON Import
  const updateTheme = useCallback((theme: ThemePreference) => {
    setState((prev) => (prev ? { ...prev, settings: { ...prev.settings, theme } } : prev));
  }, []);

  const updateSettings = useCallback((patch: Partial<WorkspaceState['settings']>) => {
    setState((prev) => (prev ? { ...prev, settings: { ...prev.settings, ...patch } } : prev));
  }, []);

  const importBackupJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<WorkspaceState> & Partial<AndroidBackupPayload>;

        // Support single-project Android backup payload (schemaVersion: 1)
        if (parsed.project && Array.isArray(parsed.sources) && !Array.isArray(parsed.projects)) {
          const converted = parseAndroidBackupToWorkspace(parsed);
          if (!converted) {
            notify('Invalid Android backup JSON payload.');
            return false;
          }
          setState((prev) => {
            if (!prev) return prev;
            const otherProjects = prev.projects.filter((p) => p.id !== converted.project.id);
            const otherSources = prev.sources.filter((s) => s.projectId !== converted.project.id);
            const otherSections = prev.briefSections.filter((s) => s.projectId !== converted.project.id);
            return {
              ...prev,
              projects: [converted.project, ...otherProjects],
              sources: [...otherSources, ...converted.sources],
              briefSections: [...otherSections, ...converted.briefSections],
              activeProjectId: converted.project.id,
            };
          });
          notify(`Imported "${converted.project.title}" from Android backup.`);
          return true;
        }

        if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
          notify('Invalid backup JSON — missing projects array.');
          return false;
        }
        setState((prev) => {
          if (!prev) return prev;
          const existingIds = new Set(prev.projects.map((p) => p.id));
          const incomingProjects = parsed.projects!.filter((p) => !existingIds.has(p.id));
          if (incomingProjects.length === 0) {
            notify('Projects in that backup already exist locally.');
            return prev;
          }
          return {
            ...prev,
            projects: [...incomingProjects, ...prev.projects],
            sources: [...prev.sources, ...(parsed.sources || [])],
            briefSections: [...prev.briefSections, ...(parsed.briefSections || [])],
            pendingDiffs: [...prev.pendingDiffs, ...(parsed.pendingDiffs || [])],
            contradictions: [...prev.contradictions, ...(parsed.contradictions || [])],
            blindSpots: [...prev.blindSpots, ...(parsed.blindSpots || [])],
            matrices: [...prev.matrices, ...(parsed.matrices || [])],
            chatMessages: [...prev.chatMessages, ...(parsed.chatMessages || [])],
            cachedSearches: [
              ...(prev.cachedSearches || []),
              ...((parsed.cachedSearches || []).filter(
                (c) => !(prev.cachedSearches || []).some((e) => e.normalizedQuery === c.normalizedQuery)
              )),
            ],
            activeProjectId: incomingProjects[0].id,
          };
        });
        notify('Backup imported successfully.');
        return true;
      } catch {
        notify('Could not parse JSON backup file.');
        return false;
      }
    },
    [notify]
  );

  const upsertCachedSearch = useCallback((record: CachedSearchRecord) => {
    setState((prev) => {
      if (!prev) return prev;
      const existing = prev.cachedSearches || [];
      const rest = existing.filter((c) => c.normalizedQuery !== record.normalizedQuery);
      return {
        ...prev,
        cachedSearches: [record, ...rest].slice(0, 60),
      };
    });
  }, []);

  const deleteCachedSearch = useCallback((normalizedQuery: string) => {
    setState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cachedSearches: (prev.cachedSearches || []).filter((c) => c.normalizedQuery !== normalizedQuery),
      };
    });
    notify('Removed saved search from offline vault.');
  }, [notify]);

  const saveWebResultToProject = useCallback(
    (result: OnlineSearchResult, fullText: string) => {
      setState((prev) => {
        if (!prev) return prev;
        let targetProjectId = prev.activeProjectId;
        let nextProjects = prev.projects;
        let nextSections = prev.briefSections;

        if (!targetProjectId) {
          const created = createNewProjectFromQuestion(result.title, 'general');
          targetProjectId = created.project.id;
          nextProjects = [created.project, ...prev.projects];
          nextSections = [...prev.briefSections, ...created.sections];
        }

        const existingUrlMatch = prev.sources.find(
          (s) =>
            s.projectId === targetProjectId &&
            s.url &&
            s.url.replace(/\/+$/, '').toLowerCase() === result.url.replace(/\/+$/, '').toLowerCase()
        );
        if (existingUrlMatch) {
          setActiveSourceId(existingUrlMatch.id);
          notify('Source is already saved offline in this project.');
          return { ...prev, activeProjectId: targetProjectId, projects: nextProjects, briefSections: nextSections };
        }

        const srcId = uid('src');
        const cleaned = fullText.trim() || result.snippet;
        const parsed = parseContentIntoPassages(srcId, cleaned);
        const now = new Date().toISOString();
        const newSrc: Source = {
          id: srcId,
          projectId: targetProjectId,
          type: 'article',
          credibilityTier: result.credibilityTier,
          title: result.title,
          author: result.author,
          url: result.url,
          publishedDate: result.publishedDate,
          addedAt: now,
          fetchStatus: 'offline_cached',
          readProgress: 0,
          rawContent: parsed.normalized,
          passages: parsed.passages,
          topicGroup: result.provider === 'openalex' ? 'Scholarly Papers' : result.provider === 'wikipedia' ? 'Reference' : 'Web Research',
        };

        const pSections = nextSections.filter((s) => s.projectId === targetProjectId);
        const existingPassages = prev.sources
          .filter((s) => s.projectId === targetProjectId)
          .flatMap((s) => s.passages);
        const newDiffs = generatePendingDiffsForSource(newSrc, pSections, existingPassages);
        const newCons = scanNewContradictions(
          targetProjectId,
          [...prev.sources.filter((s) => s.projectId === targetProjectId), newSrc],
          prev.contradictions
        );
        setActiveSourceId(srcId);
        notify(`Saved "${result.title.slice(0, 42)}" offline.`);
        return {
          ...prev,
          projects: nextProjects,
          briefSections: nextSections,
          sources: [newSrc, ...prev.sources],
          pendingDiffs: [...newDiffs, ...prev.pendingDiffs],
          contradictions: newCons.length > 0 ? [...prev.contradictions, ...newCons] : prev.contradictions,
          activeProjectId: targetProjectId,
        };
      });
    },
    [notify]
  );

  const resetDemoData = useCallback(async () => {
    const fresh = await localWorkspaceRepository.reset();
    setState(fresh);
    setActiveSourceId(null);
    setJumpTarget(null);
    notify('Sample projects restored.');
  }, [notify]);

  const cachedSearches = useMemo(() => state?.cachedSearches || [], [state?.cachedSearches]);

  return {
    state,
    toast,
    notify,
    activeProject,
    activeSourceId,
    setActiveSourceId,
    jumpTarget,
    setJumpTarget,
    projectSources,
    projectBriefSections,
    projectPendingDiffs,
    projectContradictions,
    projectBlindSpots,
    projectMatrix,
    projectMessages,
    passageIndex,
    cachedSearches,
    openProject,
    createProject,
    setProjectMode,
    addSource,
    replaceSourceText,
    toggleSourceFlag,
    updateReadProgress,
    saveHighlightPassage,
    toggleStarPassage,
    updatePassageNote,
    jumpToCitation,
    updateBriefBlock,
    toggleBlockLock,
    toggleSectionLock,
    addBlockToBrief,
    deleteBriefBlock,
    moveBriefSection,
    resolvePendingDiff,
    acceptAllPendingDiffs,
    undoLastBriefMerge,
    resolveContradiction,
    dismissBlindSpot,
    runFreshnessCheck,
    updateMatrixCell,
    toggleMatrixBest,
    addMatrixRow,
    addMatrixColumn,
    askSources,
    upsertCachedSearch,
    deleteCachedSearch,
    saveWebResultToProject,
    updateTheme,
    updateSettings,
    importBackupJson,
    resetDemoData,
  };
}
