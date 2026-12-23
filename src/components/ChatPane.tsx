import { useState } from 'react';
import { Plus, Send, Sparkles, ShieldCheck } from 'lucide-react';
import type { ChatMessage, Passage, Source } from '../types';
import { CitationChip } from './CitationChip';

interface ChatPaneProps {
  messages: ChatMessage[];
  passageIndex: Map<string, { passage: Passage; source: Source; sourceNumber: number }>;
  onAsk: (question: string, allowGeneral: boolean) => void;
  onJumpToCitation: (passageId: string) => void;
  onAddToBrief: (text: string, citationIds: string[]) => void;
}

const STARTER_QS = [
  'What are the strongest numbers or benchmarks?',
  'Where do sources disagree or show risks?',
  'Summarize the single most important takeaway.',
];

export function ChatPane({
  messages,
  passageIndex,
  onAsk,
  onJumpToCitation,
  onAddToBrief,
}: ChatPaneProps) {
  const [input, setInput] = useState('');
  const [allowGeneral, setAllowGeneral] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onAsk(input, allowGeneral);
    setInput('');
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Grounding mode toggle */}
      <div
        className="flex items-center justify-between gap-2 px-3.5 py-2 border-b text-[11px]"
        style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
      >
        <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--teal)' }}>
          <ShieldCheck size={13} aria-hidden="true" />
          Grounded in saved sources
        </span>
        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none" style={{ color: 'var(--muted)' }}>
          <input
            type="checkbox"
            checked={allowGeneral}
            onChange={(e) => setAllowGeneral(e.target.checked)}
            style={{ accentColor: 'var(--indigo)' }}
          />
          <span>Allow general fallback</span>
        </label>
      </div>

      {/* Messages */}
      <div className="flex-1 min-h-0 overflow-y-auto pane-scroll p-3.5 space-y-3">
        {messages.length === 0 && (
          <div className="space-y-3 py-4 text-center">
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Ask questions strictly grounded in your project’s saved passages.
            </p>
            <div className="flex flex-col gap-1.5">
              {STARTER_QS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onAsk(q, allowGeneral)}
                  className="text-xs px-3 py-2 rounded-lg border text-left cursor-pointer hover:bg-[var(--surface-hover)]"
                  style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-xl border p-3 text-[13px] leading-relaxed ${
              msg.role === 'user' ? 'ml-6' : 'mr-2'
            }`}
            style={{
              background:
                msg.role === 'user'
                  ? 'var(--ink)'
                  : msg.usedGeneralKnowledge
                    ? 'var(--indigo-bg)'
                    : 'var(--surface-subtle)',
              color: msg.role === 'user' ? 'var(--bg)' : 'var(--ink)',
              borderColor:
                msg.role === 'user'
                  ? 'var(--ink)'
                  : msg.usedGeneralKnowledge
                    ? 'var(--indigo-border)'
                    : msg.supportStatus === 'needs_source'
                      ? 'var(--amber-border)'
                      : 'var(--border)',
            }}
          >
            {msg.role === 'assistant' && msg.usedGeneralKnowledge && (
              <div
                className="inline-flex items-center gap-1 mb-1.5 px-1.5 py-0.5 rounded border text-[10px] font-mono-meta font-semibold"
                style={{ borderColor: 'var(--indigo-border)', color: 'var(--indigo)' }}
              >
                <Sparkles size={10} aria-hidden="true" />
                General knowledge (unverified by sources)
              </div>
            )}
            <p>
              {msg.content}{' '}
              {msg.citationIds.map((cid) => (
                <CitationChip
                  key={cid}
                  passageId={cid}
                  passageInfo={passageIndex.get(cid)}
                  onJump={onJumpToCitation}
                />
              ))}
            </p>
            {msg.role === 'assistant' && (
              <div className="mt-2 pt-2 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                <span className="font-mono-meta text-[10px] uppercase" style={{ color: 'var(--muted)' }}>
                  {msg.citationIds.length > 0 ? `${msg.citationIds.length} exact quote${msg.citationIds.length === 1 ? '' : 's'}` : 'Uncited'}
                </span>
                <button
                  type="button"
                  onClick={() => onAddToBrief(msg.content, msg.citationIds)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer hover:bg-[var(--surface-hover)]"
                  style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--ink)' }}
                >
                  <Plus size={11} aria-hidden="true" />
                  Add to Brief
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-2.5 border-t flex items-center gap-1.5" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
        <label htmlFor="ask-sources-input" className="sr-only">
          Ask a question about your saved sources
        </label>
        <input
          id="ask-sources-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask your saved sources…"
          className="flex-1 min-w-0 rounded-lg border px-3 py-2 text-xs outline-none"
          style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        />
        <button
          type="submit"
          disabled={!input.trim()}
          aria-label="Send question"
          className="p-2 rounded-lg cursor-pointer disabled:opacity-40"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          <Send size={15} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
