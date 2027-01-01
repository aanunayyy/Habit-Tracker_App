import { useMemo, useState } from 'react';
import { addDays, parseISO, subDays } from 'date-fns';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Minus,
  Plus,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import {
  MEAL_TYPE_LABELS,
  VALIDATION_LIMITS,
  type DailyCheckIn,
  type MealLog,
  type MealType,
  type UserProfile,
} from '../types/cadence';
import { formatReadableDate, getTodayKey, toDateKey } from '../lib/streaks';

interface MealsViewProps {
  profile: UserProfile | null;
  meals: MealLog[];
  checkInsByDate: Record<string, DailyCheckIn>;
  onCreateMeal: (input: {
    name: string;
    mealType: MealType;
    date: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    notes: string;
  }) => Promise<void>;
  onUpdateMeal: (meal: Omit<MealLog, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleMeal: (meal: MealLog) => Promise<void>;
  onDeleteMeal: (mealId: string) => Promise<void>;
  onAdjustWater: (dateKey: string, nextMl: number) => Promise<void>;
  onSaveGoals: (goals: { calorieGoal: number; proteinGoalG: number; waterGoalMl: number }) => Promise<void>;
}

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function MealsView({
  profile,
  meals,
  checkInsByDate,
  onCreateMeal,
  onUpdateMeal,
  onToggleMeal,
  onDeleteMeal,
  onAdjustWater,
  onSaveGoals,
}: MealsViewProps) {
  const todayKey = getTodayKey();
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [typeFilter, setTypeFilter] = useState<'all' | MealType>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [editing, setEditing] = useState<MealLog | null>(null);

  const [name, setName] = useState('');
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [calories, setCalories] = useState('500');
  const [proteinG, setProteinG] = useState('35');
  const [carbsG, setCarbsG] = useState('45');
  const [fatG, setFatG] = useState('15');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const calorieGoal = profile?.calorieGoal ?? 2200;
  const proteinGoal = profile?.proteinGoalG ?? 150;
  const waterGoalMl = profile?.waterGoalMl ?? 2500;

  const [goalCals, setGoalCals] = useState(String(calorieGoal));
  const [goalProt, setGoalProt] = useState(String(proteinGoal));
  const [goalWater, setGoalWater] = useState(String(waterGoalMl));

  const dayMeals = useMemo(() => {
    const list = meals.filter((m) => {
      if (m.date !== selectedDate) return false;
      if (typeFilter !== 'all' && m.mealType !== typeFilter) return false;
      return true;
    });
    return list.sort((a, b) => MEAL_ORDER.indexOf(a.mealType) - MEAL_ORDER.indexOf(b.mealType));
  }, [meals, selectedDate, typeFilter]);

  const consumedMeals = meals.filter((m) => m.date === selectedDate && m.completed);
  const consumedCalories = consumedMeals.reduce((s, m) => s + m.calories, 0);
  const consumedProtein = consumedMeals.reduce((s, m) => s + m.proteinG, 0);
  const consumedCarbs = consumedMeals.reduce((s, m) => s + m.carbsG, 0);
  const consumedFat = consumedMeals.reduce((s, m) => s + m.fatG, 0);
  const waterMl = checkInsByDate[selectedDate]?.waterMl ?? 0;

  const calPct = Math.min(100, Math.round((consumedCalories / calorieGoal) * 100));
  const protPct = Math.min(100, Math.round((consumedProtein / proteinGoal) * 100));
  const waterPct = Math.min(100, Math.round((waterMl / waterGoalMl) * 100));

  const shiftDate = (days: number) => {
    const base = parseISO(selectedDate);
    setSelectedDate(toDateKey(days > 0 ? addDays(base, days) : subDays(base, Math.abs(days))));
  };

  const openCreate = () => {
    setEditing(null);
    setName('');
    setMealType('breakfast');
    setCalories('500');
    setProteinG('35');
    setCarbsG('45');
    setFatG('15');
    setNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (m: MealLog) => {
    setEditing(m);
    setName(m.name);
    setMealType(m.mealType);
    setCalories(String(m.calories));
    setProteinG(String(m.proteinG));
    setCarbsG(String(m.carbsG));
    setFatG(String(m.fatG));
    setNotes(m.notes);
    setFormError('');
    setFormOpen(true);
  };

  const openGoals = () => {
    setGoalCals(String(calorieGoal));
    setGoalProt(String(proteinGoal));
    setGoalWater(String(waterGoalMl));
    setGoalsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Please enter a meal name.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        name,
        mealType,
        date: selectedDate,
        calories: Number(calories) || 0,
        proteinG: Number(proteinG) || 0,
        carbsG: Number(carbsG) || 0,
        fatG: Number(fatG) || 0,
        notes,
      };
      if (editing) {
        await onUpdateMeal({ ...payload, id: editing.id, completed: editing.completed });
      } else {
        await onCreateMeal(payload);
      }
      setFormOpen(false);
    } catch {
      setFormError('Could not save meal entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveGoals({
      calorieGoal: Number(goalCals) || 2200,
      proteinGoalG: Number(goalProt) || 150,
      waterGoalMl: Number(goalWater) || 2500,
    });
    setGoalsOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-none">
            Meal + Hydration
          </h2>
          <p className="text-xs text-[#A0A0A0] mt-2">
            Plan daily nourishment, macros, and water intake.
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
          <button
            type="button"
            onClick={openGoals}
            className="mn-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" strokeWidth={1.6} />
            Targets
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="mn-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            Add meal
          </button>
        </div>
      </div>

      {/* Macro & Hydration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="mn-card rounded-[24px] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#A0A0A0]">
            <span>Calories</span>
            <span className="font-mono tabular-nums">{calPct}%</span>
          </div>
          <p className="text-3xl font-semibold text-white tabular-nums leading-none">
            {consumedCalories}
            <span className="text-sm font-normal text-[#6F6F6F]"> / {calorieGoal}</span>
          </p>
          <div className="mn-progress-track h-1.5 w-full">
            <div className="mn-progress-fill h-full" style={{ width: `${calPct}%` }} />
          </div>
          <p className="font-mono text-[11px] text-[#6F6F6F] tabular-nums">
            Carbs {consumedCarbs}g · Fat {consumedFat}g
          </p>
        </div>

        <div className="mn-card rounded-[24px] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#A0A0A0]">
            <span>Protein</span>
            <span className="font-mono tabular-nums">{protPct}%</span>
          </div>
          <p className="text-3xl font-semibold text-white tabular-nums leading-none">
            {consumedProtein}g
            <span className="text-sm font-normal text-[#6F6F6F]"> / {proteinGoal}g</span>
          </p>
          <div className="mn-progress-track h-1.5 w-full">
            <div className="mn-progress-fill h-full" style={{ width: `${protPct}%` }} />
          </div>
          <p className="font-mono text-[11px] text-[#6F6F6F] tabular-nums">
            {Math.max(0, proteinGoal - consumedProtein)}g remaining
          </p>
        </div>

        <div className="mn-card rounded-[24px] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#A0A0A0]">
            <span>Hydration</span>
            <span className="font-mono tabular-nums">{waterPct}%</span>
          </div>
          <p className="text-3xl font-semibold text-white tabular-nums leading-none">
            {(waterMl / 1000).toFixed(2)}L{' '}
            <span className="text-sm font-normal text-[#6F6F6F]">
              / {(waterGoalMl / 1000).toFixed(1)}L
            </span>
          </p>
          <div className="mn-progress-track h-1.5 w-full">
            <div className="mn-progress-fill h-full" style={{ width: `${waterPct}%` }} />
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onAdjustWater(selectedDate, Math.max(0, waterMl - 250))}
              aria-label="Remove 250ml water"
              className="mn-btn-secondary p-1.5 cursor-pointer"
            >
              <Minus className="w-3 h-3" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => onAdjustWater(selectedDate, waterMl + 250)}
              className="mn-btn-secondary px-3 py-1 font-mono text-[11px] cursor-pointer"
            >
              +250 ml
            </button>
            <button
              type="button"
              onClick={() => onAdjustWater(selectedDate, waterMl + 500)}
              className="mn-btn-secondary px-3 py-1 font-mono text-[11px] cursor-pointer"
            >
              +500 ml
            </button>
          </div>
        </div>
      </div>

      {/* Inline Goals Editor */}
      {goalsOpen && (
        <div className="mn-card rounded-[26px] p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-white">
              Daily nutrition &amp; hydration targets
            </h3>
            <button
              type="button"
              onClick={() => setGoalsOpen(false)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#A0A0A0] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.7} />
            </button>
          </div>
          <form onSubmit={handleSaveGoals} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                Calories (kcal)
              </label>
              <input
                type="number"
                min={500}
                max={10000}
                value={goalCals}
                onChange={(e) => setGoalCals(e.target.value)}
                className="mn-input w-full px-3.5 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                Protein (g)
              </label>
              <input
                type="number"
                min={20}
                max={600}
                value={goalProt}
                onChange={(e) => setGoalProt(e.target.value)}
                className="mn-input w-full px-3.5 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                Water (ml)
              </label>
              <input
                type="number"
                min={500}
                max={10000}
                step={100}
                value={goalWater}
                onChange={(e) => setGoalWater(e.target.value)}
                className="mn-input w-full px-3.5 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <button type="submit" className="mn-btn-primary px-4 py-2.5 text-xs font-semibold cursor-pointer">
              Save targets
            </button>
          </form>
        </div>
      )}

      {/* Filter pills */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#0B0B0B] border border-white/[0.08]">
        {(['all', ...MEAL_ORDER] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              typeFilter === t
                ? 'bg-white text-[#050505]'
                : 'text-[#6F6F6F] hover:text-white'
            }`}
          >
            {t === 'all' ? 'All meals' : MEAL_TYPE_LABELS[t]}
          </button>
        ))}
      </div>

      {/* Add / Edit Meal form */}
      {formOpen && (
        <div className="mn-card rounded-[26px] p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-white">
              {editing ? 'Edit meal' : `Plan meal · ${formatReadableDate(selectedDate)}`}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#A0A0A0] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.7} />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-4">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Meal name
                </label>
                <input
                  type="text"
                  value={name}
                  maxLength={VALIDATION_LIMITS.titleMax}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Salmon rice bowl"
                  className="mn-input w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Slot
                </label>
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  className="mn-input w-full px-2.5 py-2 text-xs"
                >
                  {MEAL_ORDER.map((k) => (
                    <option key={k} value={k}>
                      {MEAL_TYPE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Calories
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  className="mn-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Prot
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={proteinG}
                  onChange={(e) => setProteinG(e.target.value)}
                  className="mn-input w-full px-2 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Carb
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={carbsG}
                  onChange={(e) => setCarbsG(e.target.value)}
                  className="mn-input w-full px-2 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Fat (g)
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={fatG}
                  onChange={(e) => setFatG(e.target.value)}
                  className="mn-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                Prep notes (optional)
              </label>
              <input
                type="text"
                value={notes}
                maxLength={VALIDATION_LIMITS.shortNotesMax}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ingredients or brief note"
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
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Add meal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Meals Card Table */}
      {dayMeals.length === 0 ? (
        <div className="mn-card rounded-[26px] py-16 px-6 text-center space-y-4">
          <p className="text-sm text-[#A0A0A0]">
            No meals logged for {formatReadableDate(selectedDate)}.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mn-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.7} />
            Add first meal
          </button>
        </div>
      ) : (
        <div className="mn-card rounded-[26px] overflow-x-auto px-5 py-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] font-mono text-[10px] uppercase tracking-[0.14em] text-[#6F6F6F]">
                <th className="py-3.5 pr-3 w-10">Eaten</th>
                <th className="py-3.5 px-3">Meal</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Slot</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Calories</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Protein</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Carbs / Fat</th>
                <th className="py-3.5 pl-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {dayMeals.map((m) => (
                <tr key={m.id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-4 pr-3">
                    <button
                      type="button"
                      onClick={() => onToggleMeal(m)}
                      aria-label={`Mark ${m.name} eaten`}
                      className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                        m.completed
                          ? 'bg-white border-white text-[#050505]'
                          : 'border-white/25 hover:border-white'
                      }`}
                    >
                      {m.completed && <Check className="w-3 h-3" strokeWidth={2.4} />}
                    </button>
                  </td>
                  <td className="py-4 px-3 min-w-[180px]">
                    <p
                      className={`font-medium ${
                        m.completed ? 'line-through text-[#6F6F6F]' : 'text-white'
                      }`}
                    >
                      {m.name}
                    </p>
                    {m.notes && (
                      <p className="text-xs text-[#6F6F6F] mt-0.5 line-clamp-1">
                        {m.notes}
                      </p>
                    )}
                  </td>
                  <td className="py-4 px-3 text-xs text-[#A0A0A0] whitespace-nowrap">
                    {MEAL_TYPE_LABELS[m.mealType]}
                  </td>
                  <td className="py-4 px-3 text-right font-mono text-xs text-white tabular-nums whitespace-nowrap">
                    {m.calories} kcal
                  </td>
                  <td className="py-4 px-3 text-right font-mono text-xs text-[#A0A0A0] tabular-nums whitespace-nowrap">
                    {m.proteinG}g
                  </td>
                  <td className="py-4 px-3 text-right font-mono text-xs text-[#6F6F6F] tabular-nums whitespace-nowrap">
                    {m.carbsG}g / {m.fatG}g
                  </td>
                  <td className="py-4 pl-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        aria-label="Edit meal"
                        className="p-1.5 rounded-full text-[#6F6F6F] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" strokeWidth={1.6} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMeal(m.id)}
                        aria-label="Delete meal"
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
