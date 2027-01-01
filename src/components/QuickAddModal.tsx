import { useState } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  DAY_SHORT_LABELS,
  MEAL_TYPE_LABELS,
  MUSCLE_LABELS,
  PRIORITY_LABELS,
  REMINDER_SECTION_LABELS,
  type MealType,
  type MuscleGroup,
  type ReminderSection,
  type TaskCategory,
  type TaskPriority,
} from '../types/cadence';
import { getTodayKey } from '../lib/streaks';

export type QuickAddTab = 'task' | 'gym' | 'meal' | 'reminder';

interface QuickAddModalProps {
  open: boolean;
  initialTab: QuickAddTab;
  onClose: () => void;
  onAddTask: (input: {
    title: string;
    notes: string;
    category: TaskCategory;
    priority: TaskPriority;
    scheduledTime: string;
  }) => Promise<void>;
  onAddWorkout: (input: {
    name: string;
    muscleGroup: MuscleGroup;
    date: string;
    durationMinutes: number;
    sets: number;
    reps: number;
    weightKg: number;
    notes: string;
  }) => Promise<void>;
  onAddMeal: (input: {
    name: string;
    mealType: MealType;
    date: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    notes: string;
  }) => Promise<void>;
  onAddReminder: (input: {
    title: string;
    section: ReminderSection;
    time: string;
    days: number[];
  }) => Promise<void>;
}

export function QuickAddModal({
  open,
  initialTab,
  onClose,
  onAddTask,
  onAddWorkout,
  onAddMeal,
  onAddReminder,
}: QuickAddModalProps) {
  const [tab, setTab] = useState<QuickAddTab>(initialTab);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('08:00');
  const [category, setCategory] = useState<TaskCategory>('health');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('push');
  const [sets, setSets] = useState('4');
  const [reps, setReps] = useState('8');
  const [weightKg, setWeightKg] = useState('40');
  const [duration, setDuration] = useState('30');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [calories, setCalories] = useState('550');
  const [protein, setProtein] = useState('40');
  const [reminderSection, setReminderSection] = useState<ReminderSection>('checkin');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const resetAndClose = () => {
    setTitle('');
    setError('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a title.');
      return;
    }
    setSaving(true);
    setError('');
    const today = getTodayKey();
    try {
      if (tab === 'task') {
        await onAddTask({ title, notes: '', category, priority, scheduledTime: time });
      } else if (tab === 'gym') {
        await onAddWorkout({
          name: title,
          muscleGroup,
          date: today,
          durationMinutes: Number(duration) || 30,
          sets: Number(sets) || 0,
          reps: Number(reps) || 0,
          weightKg: Number(weightKg) || 0,
          notes: '',
        });
      } else if (tab === 'meal') {
        await onAddMeal({
          name: title,
          mealType,
          date: today,
          calories: Number(calories) || 0,
          proteinG: Number(protein) || 0,
          carbsG: 0,
          fatG: 0,
          notes: '',
        });
      } else {
        await onAddReminder({
          title,
          section: reminderSection,
          time: time || '20:00',
          days: days.length > 0 ? days : [0, 1, 2, 3, 4, 5, 6],
        });
      }
      resetAndClose();
    } catch {
      setError('Could not save entry. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-md bg-[#171717] border border-white/10 rounded-[26px] p-6 sm:p-7 shadow-[0_24px_64px_rgba(0,0,0,0.65)] mn-page-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-semibold tracking-tight text-white">
            Add entry
          </h2>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#A0A0A0] hover:text-white hover:bg-[#1D1D1D] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.7} />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[#0B0B0B] border border-white/[0.08] mb-6">
          {(
            [
              ['task', 'Task'],
              ['gym', 'Gym'],
              ['meal', 'Meal'],
              ['reminder', 'Reminder'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setError('');
              }}
              className={`py-2 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-white text-[#050505]'
                  : 'text-[#6F6F6F] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
              {tab === 'task'
                ? 'Task title'
                : tab === 'gym'
                  ? 'Exercise / activity'
                  : tab === 'meal'
                    ? 'Meal name'
                    : 'Reminder title'}
            </label>
            <input
              type="text"
              autoFocus
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                tab === 'task'
                  ? 'Walk 8,000 steps'
                  : tab === 'gym'
                    ? 'Incline dumbbell press'
                    : tab === 'meal'
                      ? 'Salmon rice bowl'
                      : 'Evening check-in'
              }
              className="mn-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          {tab === 'task' && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TaskCategory)}
                  className="mn-input w-full px-2.5 py-2 text-xs"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="mn-input w-full px-2.5 py-2 text-xs"
                >
                  {Object.entries(PRIORITY_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Time
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mn-input w-full px-2 py-2 text-xs font-mono"
                />
              </div>
            </div>
          )}

          {tab === 'gym' && (
            <div className="grid grid-cols-4 gap-2.5">
              <div className="col-span-2">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Focus
                </label>
                <select
                  value={muscleGroup}
                  onChange={(e) => setMuscleGroup(e.target.value as MuscleGroup)}
                  className="mn-input w-full px-2.5 py-2 text-xs"
                >
                  {Object.entries(MUSCLE_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Sets
                </label>
                <input
                  type="number"
                  min={0}
                  value={sets}
                  onChange={(e) => setSets(e.target.value)}
                  className="mn-input w-full px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Reps
                </label>
                <input
                  type="number"
                  min={0}
                  value={reps}
                  onChange={(e) => setReps(e.target.value)}
                  className="mn-input w-full px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mn-input w-full px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min={0}
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="mn-input w-full px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>
          )}

          {tab === 'meal' && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Slot
                </label>
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  className="mn-input w-full px-2.5 py-2 text-xs"
                >
                  {Object.entries(MEAL_TYPE_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Calories
                </label>
                <input
                  type="number"
                  min={0}
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  className="mn-input w-full px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                  Protein (g)
                </label>
                <input
                  type="number"
                  min={0}
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  className="mn-input w-full px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>
          )}

          {tab === 'reminder' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                    Section
                  </label>
                  <select
                    value={reminderSection}
                    onChange={(e) => setReminderSection(e.target.value as ReminderSection)}
                    className="mn-input w-full px-2.5 py-2 text-xs"
                  >
                    {Object.entries(REMINDER_SECTION_LABELS).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1">
                    Time
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="mn-input w-full px-2.5 py-2 text-xs font-mono"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DAY_SHORT_LABELS.map((l, idx) => {
                  const active = days.includes(idx);
                  return (
                    <button
                      key={l}
                      type="button"
                      onClick={() =>
                        setDays((prev) =>
                          prev.includes(idx)
                            ? prev.filter((d) => d !== idx)
                            : [...prev, idx].sort((a, b) => a - b)
                        )
                      }
                      className={`px-2.5 py-1 rounded-full font-mono text-[10px] border cursor-pointer transition-colors ${
                        active
                          ? 'bg-white border-white text-[#050505] font-medium'
                          : 'border-white/10 text-[#6F6F6F] hover:text-white'
                      }`}
                    >
                      {l}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && <p className="text-xs text-[#A0A0A0]">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={resetAndClose}
              className="mn-btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="mn-btn-primary px-5 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving…' : 'Save entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
