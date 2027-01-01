import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckSquare,
  Droplets,
  Dumbbell,
  Lock,
  Plus,
  UtensilsCrossed,
} from 'lucide-react';
import { DailyNoteWidget, type DailyNoteDraft } from './DailyNoteWidget';
import {
  type DailyCheckIn,
  type DailyNote,
  type HabitTask,
  type MealLog,
  type NavSection,
  type UserProfile,
  type WorkoutLog,
} from '../types/cadence';
import {
  buildDayActivityMap,
  formatReadableDate,
  getContributionCellClass,
  getDateRangeKeys,
  getTodayKey,
  getWeekDates,
} from '../lib/streaks';

interface DashboardViewProps {
  profile: UserProfile | null;
  tasks: HabitTask[];
  workouts: WorkoutLog[];
  meals: MealLog[];
  checkInsByDate: Record<string, DailyCheckIn>;
  dailyNote: DailyNote | undefined;
  liveStreak: number;
  loading: boolean;
  onNavigate: (section: NavSection) => void;
  onAddWater: (deltaMl: number) => Promise<void>;
  onSubmitCheckIn: (energy: number, note: string) => Promise<void>;
  onSaveDailyNote: (dateKey: string, existing: DailyNote | undefined, draft: DailyNoteDraft) => Promise<void>;
}

function CircularProgress({ percent, size = 44 }: { percent: number; size?: number }) {
  const stroke = 3;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circ - (clamped / 100) * circ;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 shrink-0">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#383838"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        style={{ transition: 'stroke-dashoffset 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}
      />
    </svg>
  );
}

export function DashboardView({
  profile,
  tasks,
  workouts,
  meals,
  checkInsByDate,
  dailyNote,
  liveStreak,
  loading,
  onNavigate,
  onAddWater,
  onSubmitCheckIn,
  onSaveDailyNote,
}: DashboardViewProps) {
  const todayKey = getTodayKey();
  const todayCheckIn = checkInsByDate[todayKey];
  const [savingCheckIn, setSavingCheckIn] = useState(false);

  // Personal journal entry ("Write something for today.") persisted via existing dailyCheckIn.note
  const [journal, setJournal] = useState<string>(todayCheckIn?.note ?? '');
  const [journalSaveState, setJournalSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const hydratedJournalRef = useRef<string>('');
  const dirtyJournalRef = useRef(false);

  useEffect(() => {
    if (todayCheckIn && hydratedJournalRef.current !== todayKey && !dirtyJournalRef.current) {
      hydratedJournalRef.current = todayKey;
      setJournal(todayCheckIn.note ?? '');
    }
  }, [todayCheckIn, todayKey]);

  const persistJournal = async () => {
    if (!dirtyJournalRef.current) return;
    setJournalSaveState('saving');
    try {
      await onSubmitCheckIn(todayCheckIn?.energy ?? 4, journal.trim());
      dirtyJournalRef.current = false;
      setJournalSaveState('saved');
      window.setTimeout(() => {
        setJournalSaveState((cur) => (cur === 'saved' ? 'idle' : cur));
      }, 1600);
    } catch {
      setJournalSaveState('idle');
    }
  };

  const activeTasks = useMemo(() => tasks.filter((t) => !t.archived), [tasks]);
  const completedTaskIdsToday = useMemo(
    () => new Set(todayCheckIn?.completedTaskIds ?? []),
    [todayCheckIn]
  );
  const tasksCompletedToday = activeTasks.filter((t) => completedTaskIdsToday.has(t.id)).length;
  const taskPercent =
    activeTasks.length > 0 ? Math.round((tasksCompletedToday / activeTasks.length) * 100) : 0;

  const todayWorkouts = useMemo(
    () => workouts.filter((w) => w.date === todayKey),
    [workouts, todayKey]
  );
  const workoutsCompletedToday = todayWorkouts.filter((w) => w.completed).length;
  const workoutPercent =
    todayWorkouts.length > 0 ? Math.round((workoutsCompletedToday / todayWorkouts.length) * 100) : 0;
  const plannedMinutes = todayWorkouts.reduce((sum, w) => sum + w.durationMinutes, 0);

  const todayMeals = useMemo(() => meals.filter((m) => m.date === todayKey), [meals, todayKey]);
  const mealsCompletedToday = todayMeals.filter((m) => m.completed).length;
  const caloriesToday = todayMeals
    .filter((m) => m.completed)
    .reduce((sum, m) => sum + m.calories, 0);
  const proteinToday = todayMeals
    .filter((m) => m.completed)
    .reduce((sum, m) => sum + m.proteinG, 0);
  const calorieGoal = profile?.calorieGoal ?? 2200;
  const caloriePercent = Math.min(100, Math.round((caloriesToday / calorieGoal) * 100));

  const waterMl = todayCheckIn?.waterMl ?? 0;
  const waterGoalMl = profile?.waterGoalMl ?? 2500;
  const waterPercent = Math.min(100, Math.round((waterMl / waterGoalMl) * 100));

  const weekDates = useMemo(() => getWeekDates(todayKey), [todayKey]);
  const recentRowKeys = useMemo(() => getDateRangeKeys(28, todayKey), [todayKey]);
  const activityMap = useMemo(
    () => buildDayActivityMap(checkInsByDate, workouts, meals),
    [checkInsByDate, workouts, meals]
  );

  const handleTickToday = async () => {
    if (savingCheckIn || todayCheckIn?.checkedIn) return;
    setSavingCheckIn(true);
    try {
      await onSubmitCheckIn(todayCheckIn?.energy ?? 4, journal.trim());
      dirtyJournalRef.current = false;
    } finally {
      setSavingCheckIn(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-[26px] bg-[#171717]" />
        <div className="h-44 rounded-[26px] bg-[#171717]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 rounded-[26px] bg-[#171717]" />
          ))}
        </div>
        <div className="h-28 rounded-[26px] bg-[#171717]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Main Tasks of the Day — Squared Grid-Paper Notepad */}
      <DailyNoteWidget
        dateKey={todayKey}
        note={dailyNote}
        onSaveNote={onSaveDailyNote}
      />

      {/* 2. Daily Check-In — Round Calendar Date Options (past days locked) */}
      <section className="mn-card overflow-hidden">
        <div className="px-6 sm:px-7 py-6 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white tracking-tight">
                Daily check-in
              </h2>
              <p className="text-xs text-[#A0A0A0] mt-1">
                {todayCheckIn?.checkedIn
                  ? 'Today is ticked. Past days are locked.'
                  : 'Tap today’s circle to check in. Past days cannot be ticked.'}
              </p>
            </div>

            <div className="flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-medium text-white">{liveStreak}</span>
              <span className="text-[11px] uppercase tracking-[0.12em] text-[#6F6F6F]">
                day streak
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-4 justify-items-center py-1">
            {weekDates.map((dKey) => {
              const checked = Boolean(checkInsByDate[dKey]?.checkedIn);
              const isToday = dKey === todayKey;
              const isPast = dKey < todayKey;
              const dayLabel = formatReadableDate(dKey).slice(0, 3);
              const dayNum = dKey.slice(8, 10);
              const canTick = isToday && !checked && !savingCheckIn;

              let circleClasses = 'border-white/[0.08] text-[#6F6F6F] bg-transparent';
              if (checked && isToday) {
                circleClasses = 'bg-white border-white text-[#050505]';
              } else if (checked && isPast) {
                circleClasses = 'bg-white/20 border-white/25 text-white';
              } else if (isToday) {
                circleClasses =
                  'bg-[#1D1D1D] border-white/60 text-white hover:bg-white hover:text-[#050505]';
              } else if (isPast) {
                circleClasses = 'bg-[#0E0E0E] border-dashed border-white/10 text-[#6F6F6F]';
              } else {
                circleClasses = 'bg-transparent border-white/[0.07] text-[#6F6F6F]/65';
              }

              const statusText = checked
                ? 'Checked in'
                : isToday
                  ? 'Tap to check in'
                  : isPast
                    ? 'Passed — locked'
                    : 'Upcoming';

              return (
                <div key={dKey} className="flex flex-col items-center gap-2">
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.1em] ${
                      isToday ? 'text-white' : 'text-[#6F6F6F]'
                    }`}
                  >
                    {dayLabel}
                  </span>

                  <button
                    type="button"
                    disabled={!canTick}
                    onClick={isToday ? handleTickToday : undefined}
                    title={`${formatReadableDate(dKey)} · ${statusText}`}
                    aria-label={`${formatReadableDate(dKey)}: ${statusText}`}
                    aria-pressed={checked}
                    className={`relative w-11 h-11 sm:w-14 sm:h-14 rounded-full border flex items-center justify-center transition-all duration-200 ${circleClasses} ${
                      canTick
                        ? 'cursor-pointer active:scale-95'
                        : 'cursor-not-allowed'
                    } ${savingCheckIn && isToday ? 'opacity-65 animate-pulse' : ''}`}
                  >
                    {checked ? (
                      <Check className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.2} />
                    ) : (
                      <span className="font-mono text-xs sm:text-sm font-medium tabular-nums">
                        {dayNum}
                      </span>
                    )}

                    {isPast && !checked && (
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#171717] border border-white/15 flex items-center justify-center text-[#6F6F6F]"
                      >
                        <Lock className="w-2.5 h-2.5" strokeWidth={1.6} />
                      </span>
                    )}
                  </button>

                  <span className="font-mono text-[10px] text-[#6F6F6F] hidden sm:block">
                    {isToday ? 'Today' : checked ? 'Done' : isPast ? 'Locked' : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Single-row monochrome habit tracker + View all -> Profile */}
        <div className="px-6 sm:px-7 py-4 bg-[#0B0B0B]/70 border-t border-white/[0.08] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0 flex-1 overflow-x-auto pb-0.5 sm:pb-0">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6F6F6F] whitespace-nowrap shrink-0">
              Activity
            </span>
            <div
              className="flex items-center gap-1.5 flex-nowrap shrink-0"
              role="list"
              aria-label="Last 28 days habit activity"
            >
              {recentRowKeys.map((dKey) => {
                const day = activityMap[dKey];
                const level = day?.level ?? 0;
                const isToday = dKey === todayKey;
                const titleParts = [formatReadableDate(dKey)];
                if (day?.checkedIn) titleParts.push('Checked in');
                if (day?.tasksCompleted) {
                  titleParts.push(`${day.tasksCompleted} task${day.tasksCompleted === 1 ? '' : 's'}`);
                }
                if (day?.workoutsCompleted) titleParts.push(`${day.workoutsCompleted} gym`);
                if (day?.mealsCompleted) {
                  titleParts.push(`${day.mealsCompleted} meal${day.mealsCompleted === 1 ? '' : 's'}`);
                }
                if (titleParts.length === 1) titleParts.push('No activity');

                return (
                  <button
                    key={dKey}
                    type="button"
                    role="listitem"
                    onClick={() => onNavigate('profile')}
                    title={titleParts.join(' · ')}
                    aria-label={titleParts.join(', ')}
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[4px] border transition-transform hover:scale-110 shrink-0 cursor-pointer ${getContributionCellClass(level)} ${
                      isToday ? 'ring-1 ring-white ring-offset-1 ring-offset-[#0B0B0B]' : ''
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A0A0A0] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        </div>
      </section>

      {/* 3. The 4 Main Rounded Charcoal Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="mn-card mn-card-interactive text-left p-6 flex flex-col justify-between gap-5 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <CheckSquare className="w-4 h-4 text-white" strokeWidth={1.6} />
              <span className="text-xs font-medium text-[#A0A0A0]">Daily tasks</span>
            </div>
            <CircularProgress percent={taskPercent} size={36} />
          </div>

          <div className="space-y-1">
            <p className="text-3xl font-bold text-white tabular-nums leading-none">
              {tasksCompletedToday}
              <span className="text-lg font-medium text-[#6F6F6F]">/{activeTasks.length}</span>
            </p>
            <p className="text-xs text-[#6F6F6F] tabular-nums">
              {taskPercent}% completed today
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('gym')}
          className="mn-card mn-card-interactive text-left p-6 flex flex-col justify-between gap-5 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Dumbbell className="w-4 h-4 text-white" strokeWidth={1.6} />
              <span className="text-xs font-medium text-[#A0A0A0]">Gym activities</span>
            </div>
            <span className="font-mono text-[11px] text-[#6F6F6F] tabular-nums">
              {workoutPercent}%
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <p className="text-3xl font-bold text-white tabular-nums leading-none">
                {workoutsCompletedToday}
                <span className="text-lg font-medium text-[#6F6F6F]">/{todayWorkouts.length}</span>
              </p>
              <p className="text-xs text-[#6F6F6F] mt-1 tabular-nums">
                {plannedMinutes} min planned
              </p>
            </div>
            <div className="h-[5px] mn-progress-track">
              <div className="h-full mn-progress-fill" style={{ width: `${workoutPercent}%` }} />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('meals')}
          className="mn-card mn-card-interactive text-left p-6 flex flex-col justify-between gap-5 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <UtensilsCrossed className="w-4 h-4 text-white" strokeWidth={1.6} />
              <span className="text-xs font-medium text-[#A0A0A0]">Meals logged</span>
            </div>
            <span className="font-mono text-[11px] text-[#6F6F6F] tabular-nums">
              {caloriePercent}%
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <p className="text-3xl font-bold text-white tabular-nums leading-none">
                {caloriesToday}
                <span className="text-xs font-medium text-[#6F6F6F] ml-1.5">kcal</span>
              </p>
              <p className="text-xs text-[#6F6F6F] mt-1 tabular-nums">
                {mealsCompletedToday}/{todayMeals.length} · {proteinToday}g protein
              </p>
            </div>
            <div className="h-[5px] mn-progress-track">
              <div className="h-full mn-progress-fill" style={{ width: `${caloriePercent}%` }} />
            </div>
          </div>
        </button>

        <div className="mn-card p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Droplets className="w-4 h-4 text-white" strokeWidth={1.6} />
              <span className="text-xs font-medium text-[#A0A0A0]">Hydration</span>
            </div>
            <button
              type="button"
              onClick={() => onAddWater(250)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1D1D1D] border border-white/10 text-[11px] font-medium text-white hover:bg-white hover:text-[#050505] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3 h-3" strokeWidth={2} />
              250ml
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <p className="text-3xl font-bold text-white tabular-nums leading-none">
                {(waterMl / 1000).toFixed(2)}
                <span className="text-xs font-medium text-[#6F6F6F] ml-1.5">L</span>
              </p>
              <p className="text-xs text-[#6F6F6F] mt-1 tabular-nums">
                Goal {(waterGoalMl / 1000).toFixed(1)} L
              </p>
            </div>
            <div className="h-[5px] mn-progress-track">
              <div className="h-full mn-progress-fill" style={{ width: `${waterPercent}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* 4. Special Journal Section — "Write something for today." */}
      <section className="mn-card px-6 sm:px-7 py-6 space-y-3.5">
        <div className="flex items-baseline justify-between gap-3">
          <label
            htmlFor="midnight-daily-journal"
            className="text-sm font-medium text-white tracking-tight"
          >
            Write something for today.
          </label>
          <span className="font-mono text-[11px] text-[#6F6F6F]">
            {journalSaveState === 'saving'
              ? 'Saving…'
              : journalSaveState === 'saved'
                ? 'Saved'
                : formatReadableDate(todayKey)}
          </span>
        </div>

        <textarea
          id="midnight-daily-journal"
          rows={2}
          maxLength={400}
          value={journal}
          onChange={(e) => {
            setJournal(e.target.value);
            dirtyJournalRef.current = true;
          }}
          onBlur={() => void persistJournal()}
          placeholder="A quiet thought, reflection, or intention for today…"
          className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-white placeholder:text-[#6F6F6F] focus:outline-none caret-white border-b border-white/[0.08] focus:border-white/30 pb-2.5 transition-colors"
        />
      </section>
    </div>
  );
}
