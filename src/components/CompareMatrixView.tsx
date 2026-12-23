import { useState } from 'react';
import { Award, Download, Plus, ArrowUpDown } from 'lucide-react';
import type { ComparisonMatrix, Passage, Source } from '../types';
import { buildMatrixCsv, downloadTextFile } from '../services/exportEngine';
import { CitationChip } from './CitationChip';

interface CompareMatrixViewProps {
  matrix: ComparisonMatrix | null;
  projectTitle: string;
  passageIndex: Map<string, { passage: Passage; source: Source; sourceNumber: number }>;
  onJumpToCitation: (passageId: string) => void;
  onUpdateCell: (attrId: string, entityId: string, value: string) => void;
  onToggleBest: (attrId: string, entityId: string) => void;
  onAddRow: (label: string) => void;
  onAddColumn: (name: string) => void;
  onNotify: (msg: string) => void;
}

export function CompareMatrixView({
  matrix,
  projectTitle,
  passageIndex,
  onJumpToCitation,
  onUpdateCell,
  onToggleBest,
  onAddRow,
  onAddColumn,
  onNotify,
}: CompareMatrixViewProps) {
  const [sortAsc, setSortAsc] = useState(true);
  const [newRow, setNewRow] = useState('');
  const [newCol, setNewCol] = useState('');

  if (!matrix) {
    return (
      <div className="p-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
        No comparison matrix created for this project yet.
      </div>
    );
  }

  const orderedAttrs = matrix.attributes
    .slice()
    .sort((a, b) => (sortAsc ? a.label.localeCompare(b.label) : b.label.localeCompare(a.label)));

  const handleExportCsv = () => {
    const csv = buildMatrixCsv(matrix);
    const slug = projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36);
    downloadTextFile(csv, `${slug || 'comparison'}-matrix.csv`, 'text/csv;charset=utf-8');
    onNotify('Comparison table exported as CSV.');
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pane-scroll p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono-meta text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--teal)' }}>
            Side-by-Side Comparison Matrix
          </p>
          <h2 className="font-serif-editorial text-2xl font-medium">
            {matrix.entities.length} Options · {matrix.attributes.length} Attributes
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSortAsc((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer hover:bg-[var(--surface-hover)]"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <ArrowUpDown size={13} aria-hidden="true" />
            Sort {sortAsc ? 'A–Z' : 'Z–A'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Download size={13} aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
        <table className="w-full border-collapse text-left text-xs sm:text-sm min-w-[560px]">
          <thead>
            <tr style={{ background: 'var(--surface-subtle)' }}>
              <th
                scope="col"
                className="sticky left-0 z-10 p-3 border-b border-r font-mono-meta text-[11px] uppercase tracking-wider font-semibold"
                style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--muted)' }}
              >
                Attribute
              </th>
              {matrix.entities.map((ent) => (
                <th
                  key={ent.id}
                  scope="col"
                  className="p-3 border-b font-serif-editorial text-base font-medium"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {ent.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orderedAttrs.map((attr) => (
              <tr key={attr.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
                <th
                  scope="row"
                  className="sticky left-0 z-10 p-3 border-r font-semibold text-xs align-top"
                  style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                >
                  {attr.label}
                </th>
                {matrix.entities.map((ent) => {
                  const cell = attr.cells[ent.id] || { value: '', citationIds: [], isBest: false };
                  return (
                    <td
                      key={ent.id}
                      className="p-3 align-top transition-colors"
                      style={{ background: cell.isBest ? 'var(--teal-bg)' : undefined }}
                    >
                      <div className="flex items-start justify-between gap-1 mb-1">
                        <textarea
                          rows={2}
                          value={cell.value}
                          aria-label={`${attr.label} for ${ent.name}`}
                          onChange={(e) => onUpdateCell(attr.id, ent.id, e.target.value)}
                          placeholder="Add detail…"
                          className="w-full bg-transparent text-xs leading-snug outline-none rounded px-1 -mx-1 resize-none focus:bg-[var(--surface)] focus:ring-1"
                          style={{ fontWeight: cell.isBest ? 600 : 400 }}
                        />
                        <button
                          type="button"
                          onClick={() => onToggleBest(attr.id, ent.id)}
                          aria-pressed={cell.isBest}
                          aria-label={`Mark ${ent.name} best for ${attr.label}`}
                          className="p-1 rounded cursor-pointer shrink-0 hover:bg-[var(--surface-hover)]"
                          style={{ color: cell.isBest ? 'var(--teal)' : 'var(--muted)' }}
                        >
                          <Award size={13} fill={cell.isBest ? 'currentColor' : 'none'} aria-hidden="true" />
                        </button>
                      </div>
                      {cell.citationIds.length > 0 && (
                        <div className="flex flex-wrap gap-0.5 mt-1">
                          {cell.citationIds.map((cid) => (
                            <CitationChip
                              key={cid}
                              passageId={cid}
                              passageInfo={passageIndex.get(cid)}
                              onJump={onJumpToCitation}
                              tooltipAlign="left"
                            />
                          ))}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add row / column */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAddRow(newRow);
            setNewRow('');
          }}
          className="flex gap-1.5"
        >
          <input
            type="text"
            value={newRow}
            onChange={(e) => setNewRow(e.target.value)}
            placeholder="New attribute row (e.g. Warranty)…"
            className="flex-1 rounded-md border px-2.5 py-1.5 text-xs outline-none"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          />
          <button
            type="submit"
            disabled={!newRow.trim()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer disabled:opacity-40"
            style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border-strong)' }}
          >
            <Plus size={12} aria-hidden="true" />
            Row
          </button>
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAddColumn(newCol);
            setNewCol('');
          }}
          className="flex gap-1.5"
        >
          <input
            type="text"
            value={newCol}
            onChange={(e) => setNewCol(e.target.value)}
            placeholder="New option column…"
            className="flex-1 rounded-md border px-2.5 py-1.5 text-xs outline-none"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          />
          <button
            type="submit"
            disabled={!newCol.trim()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer disabled:opacity-40"
            style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border-strong)' }}
          >
            <Plus size={12} aria-hidden="true" />
            Column
          </button>
        </form>
      </div>
    </div>
  );
}
