import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type {
  BriefBlock,
  BriefSection,
  BriefSnapshot,
  Passage,
  PendingBriefDiff,
  Source,
} from '../types';
import { CitationChip } from './CitationChip';

interface BriefPaneProps {
  sections: BriefSection[];
  pendingDiffs: PendingBriefDiff[];
  snapshot: BriefSnapshot | null;
  passageIndex: Map<string, { passage: Passage; source: Source; sourceNumber: number }>;
  onJumpToCitation: (passageId: string) => void;
  onUpdateBlock: (sectionId: string, blockId: string, text: string) => void;
  onToggleBlockLock: (sectionId: string, blockId: string) => void;
  onToggleSectionLock: (sectionId: string) => void;
  onDeleteBlock: (sectionId: string, blockId: string) => void;
  onAddBlock: (sectionId: string, text: string, citationIds: string[]) => void;
  onMoveSection: (sectionId: string, dir: -1 | 1) => void;
  onResolveDiff: (diffId: string, decision: 'accepted' | 'rejected') => void;
  onAcceptAllDiffs: () => void;
  onUndoMerge: () => void;
}

function SupportBadge({ status }: { status: BriefBlock['supportStatus'] }) {
  if (status === 'needs_source') {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono-meta font-semibold"
        style={{ background: 'var(--amber-bg)', borderColor: 'var(--amber-border)', color: 'var(--amber)' }}
      >
        <AlertTriangle size={10} aria-hidden="true" />
        Needs source
      </span>
    );
  }
  if (status === 'inferred') {
    return (
      <span
        className="inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-mono-meta font-semibold"
        style={{ background: 'var(--indigo-bg)', borderColor: 'var(--indigo-border)', color: 'var(--indigo)' }}
      >
        Inferred
      </span>
    );
  }
  return null;
}

export function BriefPane({
  sections,
  pendingDiffs,
  snapshot,
  passageIndex,
  onJumpToCitation,
  onUpdateBlock,
  onToggleBlockLock,
  onToggleSectionLock,
  onDeleteBlock,
  onAddBlock,
  onMoveSection,
  onResolveDiff,
  onAcceptAllDiffs,
  onUndoMerge,
}: BriefPaneProps) {
  const [showDiffDrawer, setShowDiffDrawer] = useState(true);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [addingSecId, setAddingSecId] = useState<string | null>(null);
  const [newClaimText, setNewClaimText] = useState('');

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Pending Updates Non-Destructive Diff Banner */}
      {pendingDiffs.length > 0 && (
        <div
          className="border-b px-3.5 py-2.5 space-y-2"
          style={{ background: 'var(--amber-bg)', borderColor: 'var(--amber-border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowDiffDrawer((v) => !v)}
              className="text-xs font-semibold text-left cursor-pointer hover:underline"
              style={{ color: 'var(--amber)' }}
            >
              {pendingDiffs.length} suggested brief update{pendingDiffs.length === 1 ? '' : 's'} ready
            </button>
            <button
              type="button"
              onClick={onAcceptAllDiffs}
              className="px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Accept All
            </button>
          </div>

          {showDiffDrawer && (
            <div className="space-y-2 max-h-56 overflow-y-auto pane-scroll pr-1">
              {pendingDiffs.map((diff) => {
                const targetSec = sections.find((s) => s.id === diff.sectionId);
                return (
                  <div
                    key={diff.id}
                    className="p-2.5 rounded-lg border text-xs space-y-1.5"
                    style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono-meta text-[10.5px] font-semibold uppercase"
                        style={{ color: diff.action === 'conflict_flag' ? 'var(--coral)' : 'var(--teal)' }}
                      >
                        {diff.action === 'conflict_flag' ? '⚠ Conflict Flag' : '+ Added'} · {targetSec?.heading || 'Brief'}
                      </span>
                      {targetSec?.lockedByUser && (
                        <span className="text-[10px] font-mono-meta" style={{ color: 'var(--amber)' }}>
                          Section locked
                        </span>
                      )}
                    </div>
                    <p className="leading-relaxed" style={{ color: 'var(--ink)' }}>
                      {diff.afterText}{' '}
                      {diff.citationIds.map((cid) => (
                        <CitationChip
                          key={cid}
                          passageId={cid}
                          passageInfo={passageIndex.get(cid)}
                          onJump={onJumpToCitation}
                        />
                      ))}
                    </p>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onResolveDiff(diff.id, 'accepted')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer"
                        style={{ background: 'var(--teal-bg)', borderColor: 'var(--teal-border)', color: 'var(--teal)' }}
                      >
                        <Check size={11} aria-hidden="true" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveDiff(diff.id, 'rejected')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium cursor-pointer"
                        style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--muted)' }}
                      >
                        <X size={11} aria-hidden="true" />
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Undo Snapshot Strip */}
      {snapshot && (
        <div
          className="flex items-center justify-between gap-2 px-3.5 py-1.5 border-b text-[11px]"
          style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          <span>Snapshot saved: {snapshot.label}</span>
          <button
            type="button"
            onClick={onUndoMerge}
            className="inline-flex items-center gap-1 font-semibold cursor-pointer hover:underline"
            style={{ color: 'var(--ink)' }}
          >
            <RotateCcw size={11} aria-hidden="true" />
            Undo merge
          </button>
        </div>
      )}

      {/* Editable Living Brief Sections */}
      <div className="flex-1 min-h-0 overflow-y-auto pane-scroll p-4 space-y-5">
        {sections.map((sec, idx) => (
          <section key={sec.id} className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b" style={{ borderColor: 'var(--border)' }}>
              <h2 className="font-serif-editorial text-lg font-medium flex items-center gap-1.5">
                {sec.heading}
                {sec.lockedByUser && (
                  <Lock size={12} style={{ color: 'var(--amber)' }} aria-label="Section locked by user" />
                )}
              </h2>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => onMoveSection(sec.id, -1)}
                  disabled={idx === 0}
                  aria-label={`Move ${sec.heading} up`}
                  className="p-1 rounded hover:bg-[var(--surface-hover)] disabled:opacity-30 cursor-pointer"
                  style={{ color: 'var(--muted)' }}
                >
                  <ArrowUp size={12} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveSection(sec.id, 1)}
                  disabled={idx === sections.length - 1}
                  aria-label={`Move ${sec.heading} down`}
                  className="p-1 rounded hover:bg-[var(--surface-hover)] disabled:opacity-30 cursor-pointer"
                  style={{ color: 'var(--muted)' }}
                >
                  <ArrowDown size={12} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSectionLock(sec.id)}
                  aria-label={sec.lockedByUser ? `Unlock ${sec.heading}` : `Lock ${sec.heading} from AI overwrites`}
                  className="p-1 rounded hover:bg-[var(--surface-hover)] cursor-pointer"
                  style={{ color: sec.lockedByUser ? 'var(--amber)' : 'var(--muted)' }}
                >
                  {sec.lockedByUser ? <Lock size={12} aria-hidden="true" /> : <Unlock size={12} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {sec.blocks.length === 0 ? (
              <p className="text-xs italic" style={{ color: 'var(--muted)' }}>
                No findings yet. Highlight a passage in the Reader or click below to add a note.
              </p>
            ) : (
              <ul className="space-y-2">
                {sec.blocks.map((block) => {
                  const isEditing = editingBlockId === block.id;
                  return (
                    <li
                      key={block.id}
                      className="group p-2.5 rounded-lg border text-[13px] leading-relaxed"
                      style={{
                        background: 'var(--surface-subtle)',
                        borderColor: block.supportStatus === 'needs_source' ? 'var(--amber-border)' : 'var(--border)',
                      }}
                    >
                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            rows={3}
                            value={draftText}
                            onChange={(e) => setDraftText(e.target.value)}
                            className="w-full rounded border p-2 text-xs outline-none"
                            style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--ink)' }}
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateBlock(sec.id, block.id, draftText.trim() || block.text);
                                setEditingBlockId(null);
                              }}
                              className="px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer"
                              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                            >
                              Save & Lock
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBlockId(null)}
                              className="px-2.5 py-1 rounded border text-[11px] cursor-pointer"
                              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div
                            onClick={() => {
                              setEditingBlockId(block.id);
                              setDraftText(block.text);
                            }}
                            className="cursor-text"
                            title="Click to edit"
                          >
                            {block.text}{' '}
                            {block.citationIds.map((cid) => (
                              <CitationChip
                                key={cid}
                                passageId={cid}
                                passageInfo={passageIndex.get(cid)}
                                onJump={onJumpToCitation}
                              />
                            ))}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <SupportBadge status={block.supportStatus} />
                              {block.lockedByUser && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-meta" style={{ color: 'var(--muted)' }}>
                                  <Lock size={9} aria-hidden="true" />
                                  Locked
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => onToggleBlockLock(sec.id, block.id)}
                                aria-label={block.lockedByUser ? 'Unlock paragraph' : 'Lock paragraph'}
                                className="p-1 rounded hover:bg-[var(--surface-hover)] cursor-pointer"
                                style={{ color: block.lockedByUser ? 'var(--amber)' : 'var(--muted)' }}
                              >
                                {block.lockedByUser ? <Lock size={11} aria-hidden="true" /> : <Unlock size={11} aria-hidden="true" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteBlock(sec.id, block.id)}
                                aria-label="Delete claim"
                                className="p-1 rounded hover:bg-[var(--surface-hover)] cursor-pointer"
                                style={{ color: 'var(--muted)' }}
                              >
                                <Trash2 size={11} aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {addingSecId === sec.id ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newClaimText.trim()) return;
                  onAddBlock(sec.id, newClaimText, []);
                  setNewClaimText('');
                  setAddingSecId(null);
                }}
                className="space-y-1.5"
              >
                <textarea
                  rows={2}
                  value={newClaimText}
                  onChange={(e) => setNewClaimText(e.target.value)}
                  placeholder="Write a note or claim (tagged Needs source until cited)…"
                  className="w-full rounded border px-2.5 py-1.5 text-xs outline-none"
                  style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--ink)' }}
                />
                <div className="flex gap-1.5">
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    Add Note
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddingSecId(null)}
                    className="px-2.5 py-1 rounded border text-[11px] cursor-pointer"
                    style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingSecId(sec.id)}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium cursor-pointer hover:underline"
                style={{ color: 'var(--muted)' }}
              >
                <Plus size={12} aria-hidden="true" />
                Add note to {sec.heading}
              </button>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
