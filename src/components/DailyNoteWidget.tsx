import { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { VALIDATION_LIMITS, type DailyNote } from '../types/cadence';
import { formatReadableDate } from '../lib/streaks';

export interface DailyNoteDraft {
  task1: string;
  task2: string;
  task3: string;
  task4: string;
  done1: boolean;
  done2: boolean;
  done3: boolean;
  done4: boolean;
}

interface DailyNoteWidgetProps {
  dateKey: string;
  note: DailyNote | undefined;
  onSaveNote: (dateKey: string, existing: DailyNote | undefined, draft: DailyNoteDraft) => Promise<void>;
}

const EMPTY_DRAFT: DailyNoteDraft = {
  task1: '',
  task2: '',
  task3: '',
  task4: '',
  done1: false,
  done2: false,
  done3: false,
  done4: false,
};

const SLOTS: Array<{
  num: 1 | 2 | 3 | 4;
  textKey: 'task1' | 'task2' | 'task3' | 'task4';
  doneKey: 'done1' | 'done2' | 'done3' | 'done4';
}> = [
  { num: 1, textKey: 'task1', doneKey: 'done1' },
  { num: 2, textKey: 'task2', doneKey: 'done2' },
  { num: 3, textKey: 'task3', doneKey: 'done3' },
  { num: 4, textKey: 'task4', doneKey: 'done4' },
];

function extractDraft(note: DailyNote | undefined): DailyNoteDraft {
  if (!note) return { ...EMPTY_DRAFT };
  return {
    task1: note.task1,
    task2: note.task2,
    task3: note.task3,
    task4: note.task4,
    done1: note.done1,
    done2: note.done2,
    done3: note.done3,
    done4: note.done4,
  };
}

export function DailyNoteWidget({ dateKey, note, onSaveNote }: DailyNoteWidgetProps) {
  const [draft, setDraft] = useState<DailyNoteDraft>(() => extractDraft(note));
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const hydratedRef = useRef<string>('');
  const dirtyRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const latestNoteRef = useRef<DailyNote | undefined>(note);
  latestNoteRef.current = note;

  useEffect(() => {
    if (note && hydratedRef.current !== dateKey && !dirtyRef.current) {
      hydratedRef.current = dateKey;
      setDraft(extractDraft(note));
    } else if (!note && hydratedRef.current !== dateKey && !dirtyRef.current) {
      hydratedRef.current = dateKey;
      setDraft({ ...EMPTY_DRAFT });
    }
  }, [note, dateKey]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const persistDraft = async (next: DailyNoteDraft) => {
    setSaveState('saving');
    try {
      await onSaveNote(dateKey, latestNoteRef.current, next);
      dirtyRef.current = false;
      setSaveState('saved');
      window.setTimeout(() => {
        setSaveState((cur) => (cur === 'saved' ? 'idle' : cur));
      }, 1600);
    } catch {
      setSaveState('idle');
    }
  };

  const scheduleSave = (next: DailyNoteDraft) => {
    dirtyRef.current = true;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      void persistDraft(next);
    }, 700);
  };

  const handleTextChange = (key: 'task1' | 'task2' | 'task3' | 'task4', value: string) => {
    const clamped = value.slice(0, VALIDATION_LIMITS.noteTextMax);
    const next = { ...draft, [key]: clamped };
    setDraft(next);
    scheduleSave(next);
  };

  const handleBlur = () => {
    if (!dirtyRef.current) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    void persistDraft(draft);
  };

  const handleToggleDone = (doneKey: 'done1' | 'done2' | 'done3' | 'done4') => {
    const next = { ...draft, [doneKey]: !draft[doneKey] };
    setDraft(next);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    dirtyRef.current = true;
    void persistDraft(next);
  };

  const handleClearCompleted = () => {
    const next: DailyNoteDraft = {
      task1: draft.done1 ? '' : draft.task1,
      task2: draft.done2 ? '' : draft.task2,
      task3: draft.done3 ? '' : draft.task3,
      task4: draft.done4 ? '' : draft.task4,
      done1: false,
      done2: false,
      done3: false,
      done4: false,
    };
    setDraft(next);
    dirtyRef.current = true;
    void persistDraft(next);
  };

  const filledCount = SLOTS.filter((s) => draft[s.textKey].trim().length > 0).length;
  const doneCount = SLOTS.filter((s) => draft[s.doneKey] && draft[s.textKey].trim().length > 0).length;
  const hasAnyDone = draft.done1 || draft.done2 || draft.done3 || draft.done4;

  return (
    <section
      aria-label="Daily top 4 tasks notepad"
      className="mn-grid-paper overflow-hidden"
    >
      <div className="px-6 sm:px-7 pt-5 pb-3.5 border-b border-white/[0.08] flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3 min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-white truncate">
            Main tasks of the day
          </h2>
          <span className="hidden sm:inline font-mono text-[11px] text-[#6F6F6F] tabular-nums whitespace-nowrap">
            {formatReadableDate(dateKey)}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {saveState === 'saving' && (
            <span className="font-mono text-[11px] text-[#A0A0A0]">Saving…</span>
          )}
          {saveState === 'saved' && (
            <span className="font-mono text-[11px] text-white">Saved</span>
          )}
          {hasAnyDone && (
            <button
              type="button"
              onClick={handleClearCompleted}
              title="Clear completed tasks"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#A0A0A0] hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
              Clear
            </button>
          )}
          <span className="font-mono text-xs text-[#A0A0A0] tabular-nums">
            {doneCount}/{Math.max(4, filledCount)}
          </span>
        </div>
      </div>

      <div className="px-6 sm:px-7 py-2 grid grid-cols-1 md:grid-cols-2 md:gap-x-10">
        {SLOTS.map((slot) => {
          const text = draft[slot.textKey];
          const isDone = draft[slot.doneKey];
          return (
            <div
              key={slot.num}
              className="flex items-center gap-3.5 py-3.5 border-b border-white/[0.07] last:border-b-0 md:[&:nth-last-child(-n+2)]:border-b-0"
            >
              <button
                type="button"
                onClick={() => handleToggleDone(slot.doneKey)}
                aria-label={`Mark task ${slot.num} ${isDone ? 'incomplete' : 'complete'}`}
                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                  isDone
                    ? 'bg-white border-white text-[#050505]'
                    : 'border-white/20 bg-black/30 hover:border-white/60'
                }`}
              >
                {isDone && <Check className="w-3.5 h-3.5" strokeWidth={2.2} />}
              </button>

              <span className="font-mono text-[11px] text-[#6F6F6F] tabular-nums w-5 shrink-0 select-none">
                0{slot.num}
              </span>

              <input
                type="text"
                value={text}
                maxLength={VALIDATION_LIMITS.noteTextMax}
                onChange={(e) => handleTextChange(slot.textKey, e.target.value)}
                onBlur={handleBlur}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                aria-label={`Task ${slot.num} of 4`}
                className={`flex-1 min-w-0 bg-transparent text-sm focus:outline-none py-0.5 caret-white ${
                  isDone ? 'line-through text-[#6F6F6F]' : 'text-white'
                }`}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
