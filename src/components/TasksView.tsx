import { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  VALIDATION_LIMITS,
  type DailyCheckIn,
  type HabitTask,
  type TaskCategory,
  type TaskPriority,
} from '../types/cadence';
import { formatTime12h, getTodayKey } from '../lib/streaks';

interface TasksViewProps {
  tasks: HabitTask[];
  checkInsByDate: Record<string, DailyCheckIn>;
  onToggleTask: (task: HabitTask, dateKey: string) => Promise<void>;
  onCreateTask: (input: {
    title: string;
    notes: string;
    category: TaskCategory;
    priority: TaskPriority;
    scheduledTime: string;
  }) => Promise<void>;
  onUpdateTask: (
    taskId: string,
    input: {
      title: string;
      notes: string;
      category: TaskCategory;
      priority: TaskPriority;
      scheduledTime: string;
      archived: boolean;
    }
  ) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

export function TasksView({
  tasks,
  checkInsByDate,
  onToggleTask,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
}: TasksViewProps) {
  const todayKey = getTodayKey();
  const completedSet = useMemo(
    () => new Set(checkInsByDate[todayKey]?.completedTaskIds ?? []),
    [checkInsByDate, todayKey]
  );

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HabitTask | null>(null);

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<TaskCategory>('health');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [scheduledTime, setScheduledTime] = useState('08:00');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setNotes('');
    setCategory('health');
    setPriority('medium');
    setScheduledTime('08:00');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (task: HabitTask) => {
    setEditing(task);
    setTitle(task.title);
    setNotes(task.notes);
    setCategory(task.category);
    setPriority(task.priority);
    setScheduledTime(task.scheduledTime || '');
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a task title.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      if (editing) {
        await onUpdateTask(editing.id, {
          title,
          notes,
          category,
          priority,
          scheduledTime,
          archived: editing.archived,
        });
      } else {
        await onCreateTask({ title, notes, category, priority, scheduledTime });
      }
      setFormOpen(false);
    } catch {
      setFormError('Could not save task.');
    } finally {
      setSaving(false);
    }
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.archived !== showArchived) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [tasks, search, categoryFilter, showArchived]);

  const activeCount = tasks.filter((t) => !t.archived).length;
  const doneCount = tasks.filter((t) => !t.archived && completedSet.has(t.id)).length;
  const completionPct = activeCount > 0 ? Math.round((doneCount / activeCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-none">
            Daily Tasks
          </h2>
          <p className="font-mono text-xs text-[#A0A0A0] mt-2 tabular-nums">
            {doneCount} of {activeCount} completed today · {completionPct}%
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="mn-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
          New task
        </button>
      </div>

      {/* Progress strip */}
      <div className="mn-card rounded-[24px] p-5 flex items-center gap-5">
        <div className="shrink-0">
          <p className="text-2xl font-semibold text-white tabular-nums leading-none">
            {doneCount}
            <span className="text-base text-[#6F6F6F]">/{activeCount}</span>
          </p>
        </div>
        <div className="flex-1 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-[#A0A0A0]">
            <span>Today&apos;s completion</span>
            <span className="font-mono tabular-nums">{completionPct}%</span>
          </div>
          <div className="mn-progress-track h-1.5 w-full">
            <div className="mn-progress-fill h-full" style={{ width: `${completionPct}%` }} />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#0B0B0B] border border-white/[0.08]">
          {(['all', 'work', 'health', 'personal', 'learning'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white text-[#050505]'
                  : 'text-[#6F6F6F] hover:text-white'
              }`}
            >
              {cat === 'all' ? 'All' : CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <Search
              className="w-3.5 h-3.5 text-[#6F6F6F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.6}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks…"
              className="mn-input w-full pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`px-3.5 py-2 text-xs font-medium rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showArchived
                ? 'bg-white border-white text-[#050505]'
                : 'bg-[#171717] border-white/[0.08] text-[#A0A0A0] hover:text-white'
            }`}
          >
            {showArchived ? 'Archived' : 'Archive'}
          </button>
        </div>
      </div>

      {/* Inline Editor */}
      {formOpen && (
        <div className="mn-card rounded-[26px] p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-white">
              {editing ? 'Edit task' : 'Create daily task'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close form"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#A0A0A0] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.7} />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Task title
                </label>
                <input
                  type="text"
                  value={title}
                  maxLength={VALIDATION_LIMITS.titleMax}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="30 minutes focused reading"
                  className="mn-input w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TaskCategory)}
                  className="mn-input w-full px-2.5 py-2 text-xs"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="mn-input w-full px-2.5 py-2 text-xs"
                >
                  {Object.entries(PRIORITY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Time
                </label>
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="mn-input w-full px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                Notes (optional)
              </label>
              <input
                type="text"
                value={notes}
                maxLength={VALIDATION_LIMITS.notesMax}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Cue or brief detail"
                className="mn-input w-full px-3.5 py-2 text-sm"
              />
            </div>
            {formError && <p className="text-xs text-[#A0A0A0]">{formError}</p>}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="mn-btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="mn-btn-primary px-5 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Add task'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tasks Card Table */}
      {filteredTasks.length === 0 ? (
        <div className="mn-card rounded-[26px] py-16 px-6 text-center space-y-4">
          <p className="text-sm text-[#A0A0A0]">
            {showArchived ? 'No archived tasks found.' : 'No tasks match your current filters.'}
          </p>
          {!showArchived && (
            <button
              type="button"
              onClick={openCreate}
              className="mn-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.7} />
              Add task
            </button>
          )}
        </div>
      ) : (
        <div className="mn-card rounded-[26px] overflow-x-auto px-5 py-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] font-mono text-[10px] uppercase tracking-[0.14em] text-[#6F6F6F]">
                <th className="py-3.5 pr-3 w-10">Done</th>
                <th className="py-3.5 px-3">Task</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Category</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Priority</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Time</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Streak</th>
                <th className="py-3.5 pl-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {filteredTasks.map((task) => {
                const done = completedSet.has(task.id);
                return (
                  <tr
                    key={task.id}
                    className="hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-4 pr-3">
                      <button
                        type="button"
                        onClick={() => onToggleTask(task, todayKey)}
                        aria-label={`Mark ${task.title} ${done ? 'incomplete' : 'complete'}`}
                        className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                          done
                            ? 'bg-white border-white text-[#050505]'
                            : 'border-white/25 hover:border-white'
                        }`}
                      >
                        {done && <Check className="w-3 h-3" strokeWidth={2.4} />}
                      </button>
                    </td>
                    <td className="py-4 px-3 min-w-[200px]">
                      <p
                        className={`font-medium ${
                          done ? 'line-through text-[#6F6F6F]' : 'text-white'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.notes && (
                        <p className="text-xs text-[#6F6F6F] mt-0.5 line-clamp-1">
                          {task.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-3 text-xs text-[#A0A0A0] whitespace-nowrap">
                      {CATEGORY_LABELS[task.category]}
                    </td>
                    <td className="py-4 px-3 font-mono text-[11px] whitespace-nowrap text-[#A0A0A0]">
                      {PRIORITY_LABELS[task.priority]}
                    </td>
                    <td className="py-4 px-3 font-mono text-xs text-[#A0A0A0] tabular-nums whitespace-nowrap">
                      {task.scheduledTime ? formatTime12h(task.scheduledTime) : 'Anytime'}
                    </td>
                    <td className="py-4 px-3 text-right font-mono text-xs text-white tabular-nums whitespace-nowrap">
                      {task.streak}d
                    </td>
                    <td className="py-4 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(task)}
                          aria-label="Edit task"
                          className="p-1.5 rounded-full text-[#6F6F6F] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTask(task.id, {
                              title: task.title,
                              notes: task.notes,
                              category: task.category,
                              priority: task.priority,
                              scheduledTime: task.scheduledTime,
                              archived: !task.archived,
                            })
                          }
                          aria-label={task.archived ? 'Restore task' : 'Archive task'}
                          className="p-1.5 rounded-full text-[#6F6F6F] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label="Delete task"
                          className="p-1.5 rounded-full text-[#6F6F6F] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
