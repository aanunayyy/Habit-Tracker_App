import { useMemo, useState } from 'react';
import { addWeeks, format, parseISO, subWeeks } from 'date-fns';
import {
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  MEAL_TYPE_LABELS,
  MUSCLE_LABELS,
  type DailyCheckIn,
  type HabitTask,
  type MealLog,
  type WorkoutLog,
} from '../types/cadence';
import {
  formatFullDate,
  formatTierLabel,
  getTodayKey,
  getWeekDates,
  toDateKey,
} from '../lib/streaks';

interface CalendarViewProps {
  tasks: HabitTask[];
  workouts: WorkoutLog[];
  meals: MealLog[];
  checkInsByDate: Record<string, DailyCheckIn>;
  onToggleTask: (task: HabitTask, dateKey: string) => Promise<void>;
  onToggleWorkout: (workout: WorkoutLog) => Promise<void>;
  onToggleMeal: (meal: MealLog) => Promise<void>;
}

export function CalendarView({
  tasks,
  workouts,
  meals,
  checkInsByDate,
  onToggleTask,
  onToggleWorkout,
  onToggleMeal,
}: CalendarViewProps) {
  const todayKey = getTodayKey();
  const [anchorDate, setAnchorDate] = useState(todayKey);
  const [selectedDay, setSelectedDay] = useState(todayKey);

  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const activeTasks = useMemo(() => tasks.filter((t) => !t.archived), [tasks]);

  const weekSummary = useMemo(() => {
    let checkedInDays = 0;
    let totalTaskRatio = 0;
    let workoutsDone = 0;
    let mealsLogged = 0;

    for (const dKey of weekDates) {
      const ci = checkInsByDate[dKey];
      if (ci?.checkedIn) checkedInDays += 1;
      const doneTasks = activeTasks.filter((t) =>
        (ci?.completedTaskIds ?? []).includes(t.id)
      ).length;
      if (activeTasks.length > 0) {
        totalTaskRatio += doneTasks / activeTasks.length;
      }
      workoutsDone += workouts.filter((w) => w.date === dKey && w.completed).length;
      mealsLogged += meals.filter((m) => m.date === dKey && m.completed).length;
    }

    const avgTaskPct =
      activeTasks.length > 0 ? Math.round((totalTaskRatio / 7) * 100) : 0;

    return { checkedInDays, avgTaskPct, workoutsDone, mealsLogged };
  }, [weekDates, checkInsByDate, activeTasks, workouts, meals]);

  const weekRangeLabel = useMemo(() => {
    const start = parseISO(weekDates[0]);
    const end = parseISO(weekDates[6]);
    return `${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')}`;
  }, [weekDates]);

  const shiftWeek = (dir: -1 | 1) => {
    const base = parseISO(anchorDate);
    const next = toDateKey(dir === -1 ? subWeeks(base, 1) : addWeeks(base, 1));
    setAnchorDate(next);
    setSelectedDay(next);
  };

  const selectedCheckIn = checkInsByDate[selectedDay];
  const selectedTaskIds = useMemo(
    () => new Set(selectedCheckIn?.completedTaskIds ?? []),
    [selectedCheckIn]
  );
  const selectedWorkouts = useMemo(
    () => workouts.filter((w) => w.date === selectedDay),
    [workouts, selectedDay]
  );
  const selectedMeals = useMemo(
    () => meals.filter((m) => m.date === selectedDay),
    [meals, selectedDay]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-none">
            Weekly calendar
          </h2>
          <p className="text-xs text-[#A0A0A0] mt-2">
            Review check-ins, daily habits, training sessions, and meals across the week.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex items-center rounded-full bg-[#171717] border border-white/[0.08] px-1">
            <button
              type="button"
              onClick={() => shiftWeek(-1)}
              aria-label="Previous week"
              className="p-2 text-[#A0A0A0] hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.7} />
            </button>
            <span className="px-3 font-mono text-xs text-white whitespace-nowrap tabular-nums">
              {weekRangeLabel}
            </span>
            <button
              type="button"
              onClick={() => shiftWeek(1)}
              aria-label="Next week"
              className="p-2 text-[#A0A0A0] hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.7} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setAnchorDate(todayKey);
              setSelectedDay(todayKey);
            }}
            className="mn-btn-secondary px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            This week
          </button>
        </div>
      </div>

      {/* Week summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="mn-card rounded-[24px] p-5">
          <p className="text-xs text-[#A0A0A0]">Check-in days</p>
          <p className="text-3xl font-semibold text-white mt-2.5 tabular-nums leading-none">
            {weekSummary.checkedInDays}
            <span className="text-base text-[#6F6F6F]"> / 7</span>
          </p>
        </div>
        <div className="mn-card rounded-[24px] p-5">
          <p className="text-xs text-[#A0A0A0]">Task average</p>
          <p className="text-3xl font-semibold text-white mt-2.5 tabular-nums leading-none">
            {weekSummary.avgTaskPct}%
          </p>
        </div>
        <div className="mn-card rounded-[24px] p-5">
          <p className="text-xs text-[#A0A0A0]">Gym completed</p>
          <p className="text-3xl font-semibold text-white mt-2.5 tabular-nums leading-none">
            {weekSummary.workoutsDone}
          </p>
        </div>
        <div className="mn-card rounded-[24px] p-5">
          <p className="text-xs text-[#A0A0A0]">Meals logged</p>
          <p className="text-3xl font-semibold text-white mt-2.5 tabular-nums leading-none">
            {weekSummary.mealsLogged}
          </p>
        </div>
      </div>

      {/* 7-day rounded cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
        {weekDates.map((dKey) => {
          const d = parseISO(dKey);
          const ci = checkInsByDate[dKey];
          const doneTasks = activeTasks.filter((t) =>
            (ci?.completedTaskIds ?? []).includes(t.id)
          ).length;
          const pct = activeTasks.length > 0 ? Math.round((doneTasks / activeTasks.length) * 100) : 0;
          const dayGym = workouts.filter((w) => w.date === dKey);
          const dayGymDone = dayGym.filter((w) => w.completed).length;
          const dayMeals = meals.filter((m) => m.date === dKey);
          const dayMealsDone = dayMeals.filter((m) => m.completed).length;
          const isToday = dKey === todayKey;
          const isSelected = dKey === selectedDay;

          return (
            <button
              key={dKey}
              type="button"
              onClick={() => setSelectedDay(dKey)}
              className={`text-left rounded-[22px] p-4 transition-all cursor-pointer flex flex-col gap-3 border ${
                isSelected
                  ? 'bg-[#1D1D1D] border-white/25'
                  : 'mn-card border-white/[0.08] hover:border-white/20'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6F6F6F]">
                    {format(d, 'EEE')}
                  </p>
                  <p
                    className={`text-2xl font-semibold leading-none mt-1 tabular-nums ${
                      isToday ? 'text-white' : 'text-[#A0A0A0]'
                    }`}
                  >
                    {format(d, 'd')}
                  </p>
                </div>
                {ci?.checkedIn && (
                  <span className="w-5 h-5 rounded-full bg-white text-[#050505] flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" strokeWidth={2.4} />
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#A0A0A0] tabular-nums">
                  <span>Tasks</span>
                  <span>
                    {doneTasks}/{activeTasks.length}
                  </span>
                </div>
                <div className="mn-progress-track h-1 w-full">
                  <div className="mn-progress-fill h-full" style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="space-y-1 text-[11px] text-[#6F6F6F] font-mono tabular-nums pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between">
                  <span>Gym</span>
                  <span className="text-[#A0A0A0]">
                    {dayGymDone}/{dayGym.length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Meals</span>
                  <span className="text-[#A0A0A0]">
                    {dayMealsDone}/{dayMeals.length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Water</span>
                  <span className="text-[#A0A0A0]">{((ci?.waterMl ?? 0) / 1000).toFixed(1)}L</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Day Inspector */}
      <section className="mn-card rounded-[26px] p-6 sm:p-7 space-y-6">
        <div className="pb-5 border-b border-white/[0.08] flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h3 className="text-xl font-semibold tracking-tight text-white">
              {formatFullDate(selectedDay)}
            </h3>
            <p className="font-mono text-[11px] text-[#A0A0A0] mt-1">
              {selectedCheckIn?.checkedIn
                ? `Checked in · Status: ${formatTierLabel(selectedCheckIn.statusTier)}`
                : 'No check-in logged on this date.'}
            </p>
          </div>
          {selectedCheckIn?.note && (
            <p className="text-xs italic text-[#A0A0A0] max-w-md truncate">
              “{selectedCheckIn.note}”
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:divide-x md:divide-white/[0.07]">
          <div className="md:pr-6">
            <h4 className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6F6F6F] mb-4">
              Daily tasks
            </h4>
            {activeTasks.length === 0 ? (
              <p className="text-xs text-[#6F6F6F]">No active tasks.</p>
            ) : (
              <ul className="space-y-2.5">
                {activeTasks.map((task) => {
                  const done = selectedTaskIds.has(task.id);
                  return (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => onToggleTask(task, selectedDay)}
                        className="w-full flex items-center gap-2.5 text-left py-0.5 cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            done
                              ? 'bg-white border-white text-[#050505]'
                              : 'border-white/25'
                          }`}
                        >
                          {done && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                        </span>
                        <span
                          className={`text-sm truncate ${
                            done ? 'line-through text-[#6F6F6F]' : 'text-white'
                          }`}
                        >
                          {task.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="md:px-6">
            <h4 className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6F6F6F] mb-4">
              Gym activities
            </h4>
            {selectedWorkouts.length === 0 ? (
              <p className="text-xs text-[#6F6F6F]">No workouts logged.</p>
            ) : (
              <ul className="space-y-2.5">
                {selectedWorkouts.map((w) => (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => onToggleWorkout(w)}
                      className="w-full flex items-center justify-between gap-2 text-left py-0.5 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            w.completed
                              ? 'bg-white border-white text-[#050505]'
                              : 'border-white/25'
                          }`}
                        >
                          {w.completed && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                        </span>
                        <span
                          className={`text-sm truncate ${
                            w.completed ? 'line-through text-[#6F6F6F]' : 'text-white'
                          }`}
                        >
                          {w.name}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-[#6F6F6F] whitespace-nowrap">
                        {MUSCLE_LABELS[w.muscleGroup]}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="md:pl-6">
            <h4 className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6F6F6F] mb-4">
              Meals
            </h4>
            {selectedMeals.length === 0 ? (
              <p className="text-xs text-[#6F6F6F]">No meals logged.</p>
            ) : (
              <ul className="space-y-2.5">
                {selectedMeals.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => onToggleMeal(m)}
                      className="w-full flex items-center justify-between gap-2 text-left py-0.5 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            m.completed
                              ? 'bg-white border-white text-[#050505]'
                              : 'border-white/25'
                          }`}
                        >
                          {m.completed && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                        </span>
                        <span
                          className={`text-sm truncate ${
                            m.completed ? 'line-through text-[#6F6F6F]' : 'text-white'
                          }`}
                        >
                          {m.name}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-[#6F6F6F] whitespace-nowrap tabular-nums">
                        {MEAL_TYPE_LABELS[m.mealType]}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
