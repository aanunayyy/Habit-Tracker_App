import { useMemo, useState } from 'react';
import { addDays, parseISO, subDays } from 'date-fns';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  MUSCLE_LABELS,
  VALIDATION_LIMITS,
  type MuscleGroup,
  type WorkoutLog,
} from '../types/cadence';
import { formatReadableDate, getTodayKey, toDateKey } from '../lib/streaks';

interface GymViewProps {
  workouts: WorkoutLog[];
  onCreateWorkout: (input: {
    name: string;
    muscleGroup: MuscleGroup;
    date: string;
    durationMinutes: number;
    sets: number;
    reps: number;
    weightKg: number;
    notes: string;
  }) => Promise<void>;
  onUpdateWorkout: (workout: Omit<WorkoutLog, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleWorkout: (workout: WorkoutLog) => Promise<void>;
  onDeleteWorkout: (workoutId: string) => Promise<void>;
}

const WORKOUT_PRESETS: Array<{
  name: string;
  muscleGroup: MuscleGroup;
  durationMinutes: number;
  sets: number;
  reps: number;
  weightKg: number;
}> = [
  { name: 'Barbell back squat', muscleGroup: 'legs', durationMinutes: 25, sets: 4, reps: 6, weightKg: 80 },
  { name: 'Pull-ups', muscleGroup: 'pull', durationMinutes: 15, sets: 4, reps: 8, weightKg: 0 },
  { name: 'Overhead press', muscleGroup: 'push', durationMinutes: 20, sets: 4, reps: 8, weightKg: 40 },
  { name: 'Mobility flow', muscleGroup: 'mobility', durationMinutes: 15, sets: 1, reps: 1, weightKg: 0 },
];

export function GymView({
  workouts,
  onCreateWorkout,
  onUpdateWorkout,
  onToggleWorkout,
  onDeleteWorkout,
}: GymViewProps) {
  const todayKey = getTodayKey();
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [muscleFilter, setMuscleFilter] = useState<'all' | MuscleGroup>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkoutLog | null>(null);

  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('push');
  const [durationMinutes, setDurationMinutes] = useState('25');
  const [sets, setSets] = useState('4');
  const [reps, setReps] = useState('8');
  const [weightKg, setWeightKg] = useState('40');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const dayWorkouts = useMemo(() => {
    return workouts.filter((w) => {
      if (w.date !== selectedDate) return false;
      if (muscleFilter !== 'all' && w.muscleGroup !== muscleFilter) return false;
      return true;
    });
  }, [workouts, selectedDate, muscleFilter]);

  const completedCount = dayWorkouts.filter((w) => w.completed).length;
  const totalMinutes = dayWorkouts.reduce((sum, w) => sum + w.durationMinutes, 0);
  const totalVolume = dayWorkouts.reduce(
    (sum, w) => sum + w.sets * w.reps * w.weightKg,
    0
  );
  const completionPct =
    dayWorkouts.length > 0 ? Math.round((completedCount / dayWorkouts.length) * 100) : 0;

  const shiftDate = (days: number) => {
    const base = parseISO(selectedDate);
    setSelectedDate(toDateKey(days > 0 ? addDays(base, days) : subDays(base, Math.abs(days))));
  };

  const openCreate = () => {
    setEditing(null);
    setName('');
    setMuscleGroup('push');
    setDurationMinutes('25');
    setSets('4');
    setReps('8');
    setWeightKg('40');
    setNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (w: WorkoutLog) => {
    setEditing(w);
    setName(w.name);
    setMuscleGroup(w.muscleGroup);
    setDurationMinutes(String(w.durationMinutes));
    setSets(String(w.sets));
    setReps(String(w.reps));
    setWeightKg(String(w.weightKg));
    setNotes(w.notes);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Please enter an exercise or activity name.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        name,
        muscleGroup,
        date: selectedDate,
        durationMinutes: Number(durationMinutes) || 0,
        sets: Number(sets) || 0,
        reps: Number(reps) || 0,
        weightKg: Number(weightKg) || 0,
        notes,
      };
      if (editing) {
        await onUpdateWorkout({ ...payload, id: editing.id, completed: editing.completed });
      } else {
        await onCreateWorkout(payload);
      }
      setFormOpen(false);
    } catch {
      setFormError('Could not save workout activity.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-none">
            Gym
          </h2>
          <p className="text-xs text-[#A0A0A0] mt-2">
            Track strength sets, load, duration, and daily training volume.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex items-center rounded-full bg-[#171717] border border-white/[0.08] px-1">
            <button
              type="button"
              onClick={() => shiftDate(-1)}
              aria-label="Previous day"
              className="p-2 text-[#A0A0A0] hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.7} />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="px-2 py-1 text-xs font-mono bg-transparent text-white focus:outline-none tabular-nums"
            />
            <button
              type="button"
              onClick={() => shiftDate(1)}
              aria-label="Next day"
              className="p-2 text-[#A0A0A0] hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.7} />
            </button>
          </div>
          {selectedDate !== todayKey && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className="mn-btn-secondary px-3.5 py-2 text-xs font-medium cursor-pointer"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="mn-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            Log activity
          </button>
        </div>
      </div>

      {/* Rounded Charcoal KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="mn-card rounded-[24px] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#A0A0A0]">
            <span>Completed</span>
            <span className="font-mono tabular-nums">{completionPct}%</span>
          </div>
          <p className="text-3xl font-semibold text-white tabular-nums leading-none">
            {completedCount}
            <span className="text-base text-[#6F6F6F]"> / {dayWorkouts.length}</span>
          </p>
          <div className="mn-progress-track h-1.5 w-full">
            <div className="mn-progress-fill h-full" style={{ width: `${completionPct}%` }} />
          </div>
        </div>

        <div className="mn-card rounded-[24px] p-5 sm:p-6 space-y-3">
          <p className="text-xs text-[#A0A0A0]">Duration</p>
          <p className="text-3xl font-semibold text-white tabular-nums leading-none">
            {totalMinutes} <span className="text-sm font-normal text-[#6F6F6F]">min</span>
          </p>
          <p className="text-xs text-[#6F6F6F]">Planned & logged session time</p>
        </div>

        <div className="mn-card rounded-[24px] p-5 sm:p-6 space-y-3">
          <p className="text-xs text-[#A0A0A0]">Volume</p>
          <p className="text-3xl font-semibold text-white tabular-nums leading-none">
            {Math.round(totalVolume).toLocaleString()}{' '}
            <span className="text-sm font-normal text-[#6F6F6F]">kg</span>
          </p>
          <p className="text-xs text-[#6F6F6F]">Total sets × reps × load</p>
        </div>
      </div>

      {/* Filter + quick presets */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#0B0B0B] border border-white/[0.08]">
          {(['all', 'push', 'pull', 'legs', 'cardio', 'mobility', 'full'] as const).map((group) => (
            <button
              key={group}
              type="button"
              onClick={() => setMuscleFilter(group)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                muscleFilter === group
                  ? 'bg-white text-[#050505]'
                  : 'text-[#6F6F6F] hover:text-white'
              }`}
            >
              {group === 'all' ? 'All' : MUSCLE_LABELS[group]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-mono uppercase tracking-[0.12em] text-[#6F6F6F]">Quick:</span>
          {WORKOUT_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() =>
                onCreateWorkout({
                  ...preset,
                  date: selectedDate,
                  notes: '',
                })
              }
              className="mn-btn-secondary px-3 py-1.5 text-[11px] font-medium whitespace-nowrap cursor-pointer"
            >
              + {preset.name}
            </button>
          ))}
        </div>
      </div>

      {formOpen && (
        <div className="mn-card rounded-[26px] p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-white">
              {editing ? 'Edit activity' : `Log activity · ${formatReadableDate(selectedDate)}`}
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
              <div className="md:col-span-5">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Exercise / activity
                </label>
                <input
                  type="text"
                  value={name}
                  maxLength={VALIDATION_LIMITS.titleMax}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Romanian deadlift"
                  className="mn-input w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Focus
                </label>
                <select
                  value={muscleGroup}
                  onChange={(e) => setMuscleGroup(e.target.value as MuscleGroup)}
                  className="mn-input w-full px-2.5 py-2 text-xs"
                >
                  {Object.entries(MUSCLE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-1">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Sets
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={sets}
                  onChange={(e) => setSets(e.target.value)}
                  className="mn-input w-full px-2 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Reps
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={reps}
                  onChange={(e) => setReps(e.target.value)}
                  className="mn-input w-full px-2 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  kg
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={1000}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mn-input w-full px-2 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Min
                </label>
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  className="mn-input w-full px-2 py-2 text-xs font-mono tabular-nums"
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
                maxLength={VALIDATION_LIMITS.shortNotesMax}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Rest period, tempo, or cues"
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
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Add activity'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Workouts Table */}
      {dayWorkouts.length === 0 ? (
        <div className="mn-card rounded-[26px] py-16 px-6 text-center space-y-4">
          <p className="text-sm text-[#A0A0A0]">
            No gym activities logged for {formatReadableDate(selectedDate)}.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mn-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.7} />
            Log first activity
          </button>
        </div>
      ) : (
        <div className="mn-card rounded-[26px] overflow-x-auto px-5 py-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] font-mono text-[10px] uppercase tracking-[0.14em] text-[#6F6F6F]">
                <th className="py-3.5 pr-3 w-10">Done</th>
                <th className="py-3.5 px-3">Activity</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Focus</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Sets × Reps</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Weight</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Duration</th>
                <th className="py-3.5 pl-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {dayWorkouts.map((w) => (
                <tr key={w.id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-4 pr-3">
                    <button
                      type="button"
                      onClick={() => onToggleWorkout(w)}
                      aria-label={`Toggle ${w.name}`}
                      className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                        w.completed
                          ? 'bg-white border-white text-[#050505]'
                          : 'border-white/25 hover:border-white'
                      }`}
                    >
                      {w.completed && <Check className="w-3 h-3" strokeWidth={2.4} />}
                    </button>
                  </td>
                  <td className="py-4 px-3 min-w-[180px]">
                    <p
                      className={`font-medium ${
                        w.completed ? 'line-through text-[#6F6F6F]' : 'text-white'
                      }`}
                    >
                      {w.name}
                    </p>
                    {w.notes && (
                      <p className="text-xs text-[#6F6F6F] mt-0.5 line-clamp-1">
                        {w.notes}
                      </p>
                    )}
                  </td>
                  <td className="py-4 px-3 text-xs text-[#A0A0A0] whitespace-nowrap">
                    {MUSCLE_LABELS[w.muscleGroup]}
                  </td>
                  <td className="py-4 px-3 text-right font-mono text-xs text-[#A0A0A0] tabular-nums whitespace-nowrap">
                    {w.sets} × {w.reps}
                  </td>
                  <td className="py-4 px-3 text-right font-mono text-xs text-[#A0A0A0] tabular-nums whitespace-nowrap">
                    {w.weightKg > 0 ? `${w.weightKg} kg` : 'Bodyweight'}
                  </td>
                  <td className="py-4 px-3 text-right font-mono text-xs text-white tabular-nums whitespace-nowrap">
                    {w.durationMinutes} min
                  </td>
                  <td className="py-4 pl-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(w)}
                        aria-label="Edit workout"
                        className="p-1.5 rounded-full text-[#6F6F6F] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" strokeWidth={1.6} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteWorkout(w.id)}
                        aria-label="Delete workout"
                        className="p-1.5 rounded-full text-[#6F6F6F] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
