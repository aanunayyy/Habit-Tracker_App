import { useMemo, useState } from 'react';
import { addDays, format, parseISO, startOfWeek } from 'date-fns';
import { ArrowLeft, Check, Download, Shield, Trash2 } from 'lucide-react';
import { safeHttpsUrl } from '../lib/firebase';
import {
  MUSCLE_LABELS,
  STATUS_TIERS,
  type DailyCheckIn,
  type DailyNote,
  type HabitTask,
  type MealLog,
  type NotificationItem,
  type Reminder,
  type UserProfile,
  type WorkoutLog,
} from '../types/cadence';
import {
  buildDayActivityMap,
  formatFullDate,
  formatReadableDate,
  getContributionCellClass,
  getNextStatusTier,
  getTodayKey,
  toDateKey,
} from '../lib/streaks';

interface ProfileViewProps {
  displayName: string;
  email: string;
  photoURL?: string;
  profile: UserProfile | null;
  tasks: HabitTask[];
  workouts: WorkoutLog[];
  meals: MealLog[];
  checkInsByDate: Record<string, DailyCheckIn>;
  dailyNotesByDate: Record<string, DailyNote>;
  reminders: Reminder[];
  notifications: NotificationItem[];
  liveStreak: number;
  onBackToDashboard: () => void;
  onDeleteAllData: () => Promise<void>;
}

type RangeKey = '12w' | '26w' | '52w';

const RANGE_WEEKS: Record<RangeKey, { label: string; weeks: number }> = {
  '12w': { label: '12W', weeks: 12 },
  '26w': { label: '6M', weeks: 26 },
  '52w': { label: '1Y', weeks: 52 },
};

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ProfileView({
  displayName,
  email,
  photoURL,
  profile,
  tasks,
  workouts,
  meals,
  checkInsByDate,
  dailyNotesByDate,
  reminders,
  notifications,
  liveStreak,
  onBackToDashboard,
  onDeleteAllData,
}: ProfileViewProps) {
  const todayKey = getTodayKey();
  const [range, setRange] = useState<RangeKey>('26w');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const safePhoto = safeHttpsUrl(photoURL);

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'The Quiet Year',
      targets: {
        calorieGoal: profile?.calorieGoal ?? 2200,
        proteinGoalG: profile?.proteinGoalG ?? 150,
        waterGoalMl: profile?.waterGoalMl ?? 2500,
      },
      summary: {
        currentStreak: liveStreak,
        longestStreak: Math.max(profile?.longestStreak ?? 0, liveStreak),
      },
      tasks,
      workouts,
      meals,
      dailyCheckIns: Object.values(checkInsByDate),
      dailyNotes: Object.values(dailyNotesByDate),
      reminders,
      notifications,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `the-quiet-year-export-${todayKey}.json`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDeleteAllData();
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const tierInfo = useMemo(() => getNextStatusTier(liveStreak), [liveStreak]);
  const longestStreak = Math.max(profile?.longestStreak ?? 0, liveStreak);

  const activityMap = useMemo(
    () => buildDayActivityMap(checkInsByDate, workouts, meals),
    [checkInsByDate, workouts, meals]
  );

  const totalTasksCompleted = useMemo(
    () =>
      Object.values(checkInsByDate).reduce(
        (sum, ci) => sum + (ci.completedTaskIds?.length ?? 0),
        0
      ),
    [checkInsByDate]
  );

  const gymDaysHit = useMemo(() => {
    const dates = new Set(workouts.filter((w) => w.completed).map((w) => w.date));
    return dates.size;
  }, [workouts]);

  const totalWorkoutsCompleted = useMemo(
    () => workouts.filter((w) => w.completed).length,
    [workouts]
  );

  const totalMealsCompleted = useMemo(
    () => meals.filter((m) => m.completed).length,
    [meals]
  );

  const totalCheckIns = useMemo(() => {
    const counted = Object.values(checkInsByDate).filter((c) => c.checkedIn).length;
    return Math.max(profile?.totalCheckIns ?? 0, counted);
  }, [checkInsByDate, profile?.totalCheckIns]);

  const totalActiveDays = useMemo(
    () => Object.values(activityMap).filter((d) => d.score > 0).length,
    [activityMap]
  );

  const activeTaskCount = useMemo(() => tasks.filter((t) => !t.archived).length, [tasks]);

  const { columns, monthHeaders, rangeActiveDays } = useMemo(() => {
    const weeks = RANGE_WEEKS[range].weeks;
    const today = parseISO(todayKey);
    const currentWeekStart = startOfWeek(today, { weekStartsOn: 0 });
    const startSunday = addDays(currentWeekStart, -(weeks - 1) * 7);

    const cols: Array<Array<{ dateKey: string; isFuture: boolean }>> = [];
    const months: Array<{ label: string; colIndex: number }> = [];
    let lastMonth = '';
    let activeCount = 0;

    for (let w = 0; w < weeks; w++) {
      const col: Array<{ dateKey: string; isFuture: boolean }> = [];
      const colStart = addDays(startSunday, w * 7);
      const monthName = format(colStart, 'MMM');
      if (monthName !== lastMonth) {
        months.push({ label: monthName, colIndex: w });
        lastMonth = monthName;
      }

      for (let d = 0; d < 7; d++) {
        const dt = addDays(colStart, d);
        const key = toDateKey(dt);
        const isFuture = key > todayKey;
        if (!isFuture && (activityMap[key]?.score ?? 0) > 0) {
          activeCount += 1;
        }
        col.push({ dateKey: key, isFuture });
      }
      cols.push(col);
    }

    return { columns: cols, monthHeaders: months, rangeActiveDays: activeCount };
  }, [range, todayKey, activityMap]);

  const selectedDay = activityMap[selectedDate];
  const recentGymLogs = useMemo(
    () =>
      workouts
        .filter((w) => w.completed)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 6),
    [workouts]
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#A0A0A0] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.6} />
          Back to today
        </button>
        <span className="font-mono text-[11px] text-[#6F6F6F] tabular-nums">
          {activeTaskCount} active tasks
        </span>
      </div>

      {/* Member Card */}
      <section className="mn-card rounded-[26px] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 flex items-center gap-5 min-w-0">
          {safePhoto ? (
            <img
              src={safePhoto}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover shrink-0 border border-white/10 grayscale"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[#1D1D1D] border border-white/10 text-white flex items-center justify-center text-2xl font-semibold shrink-0">
              {(displayName || email || 'U').slice(0, 1).toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#A0A0A0]">
              {tierInfo.current.label} level · {totalActiveDays} active days
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-tight mt-1 truncate">
              {displayName}
            </h2>
            <p className="font-mono text-xs text-[#6F6F6F] mt-1 truncate">
              {email}
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 lg:border-l lg:border-white/[0.08] lg:pl-8 space-y-4">
          <div className="flex items-baseline justify-between gap-4 font-mono tabular-nums">
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#6F6F6F]">
                Current streak
              </p>
              <p className="text-3xl font-semibold text-white mt-1">{liveStreak}d</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#6F6F6F]">
                Best streak
              </p>
              <p className="text-3xl font-semibold text-white mt-1">{longestStreak}d</p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between font-mono text-[11px] text-[#A0A0A0] tabular-nums">
              <span>
                {tierInfo.next
                  ? `Next: ${tierInfo.next.label} (${tierInfo.next.minStreak}d)`
                  : 'Highest tier reached'}
              </span>
              <span>{tierInfo.next ? `${tierInfo.daysToNext}d left` : '100%'}</span>
            </div>
            <div className="mn-progress-track h-1.5 w-full">
              <div
                className="mn-progress-fill h-full"
                style={{ width: `${tierInfo.progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Lifetime Stats Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="mn-card rounded-[24px] p-5 sm:p-6">
          <p className="text-xs font-medium text-[#A0A0A0]">Tasks completed</p>
          <p className="text-3xl sm:text-4xl font-semibold text-white mt-3 tabular-nums leading-none tracking-tight">
            {totalTasksCompleted}
          </p>
          <p className="text-xs text-[#6F6F6F] mt-2">Cumulative to date</p>
        </div>

        <div className="mn-card rounded-[24px] p-5 sm:p-6">
          <p className="text-xs font-medium text-[#A0A0A0]">Gym days hit</p>
          <p className="text-3xl sm:text-4xl font-semibold text-white mt-3 tabular-nums leading-none tracking-tight">
            {gymDaysHit}
          </p>
          <p className="text-xs text-[#6F6F6F] mt-2 tabular-nums">
            {totalWorkoutsCompleted} logged sessions
          </p>
        </div>

        <div className="mn-card rounded-[24px] p-5 sm:p-6">
          <p className="text-xs font-medium text-[#A0A0A0]">Meals logged</p>
          <p className="text-3xl sm:text-4xl font-semibold text-white mt-3 tabular-nums leading-none tracking-tight">
            {totalMealsCompleted}
          </p>
          <p className="text-xs text-[#6F6F6F] mt-2">Completed entries</p>
        </div>

        <div className="mn-card rounded-[24px] p-5 sm:p-6">
          <p className="text-xs font-medium text-[#A0A0A0]">Total check-ins</p>
          <p className="text-3xl sm:text-4xl font-semibold text-white mt-3 tabular-nums leading-none tracking-tight">
            {totalCheckIns}
          </p>
          <p className="text-xs text-[#6F6F6F] mt-2">Days acknowledged</p>
        </div>
      </section>

      {/* Monochrome Contribution Heatmap */}
      <section className="mn-card rounded-[26px] p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-semibold tracking-tight text-white">
              Consistency record
            </h3>
            <p className="font-mono text-[11px] text-[#6F6F6F] mt-1 tabular-nums">
              {rangeActiveDays} active day{rangeActiveDays === 1 ? '' : 's'} over the past {RANGE_WEEKS[range].weeks} weeks
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-full bg-[#0B0B0B] border border-white/[0.08]">
            {(['12w', '26w', '52w'] as RangeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`px-3.5 py-1.5 rounded-full font-mono text-[11px] transition-colors cursor-pointer ${
                  range === key
                    ? 'bg-white text-[#050505] font-medium'
                    : 'text-[#6F6F6F] hover:text-white'
                }`}
              >
                {RANGE_WEEKS[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="inline-flex flex-col gap-2 min-w-max">
            <div className="flex items-center pl-9 relative h-4">
              {monthHeaders.map((m) => (
                <span
                  key={`${m.label}-${m.colIndex}`}
                  className="font-mono text-[10px] text-[#6F6F6F] absolute"
                  style={{ left: `${m.colIndex * 18}px` }}
                >
                  {m.label}
                </span>
              ))}
            </div>

            <div className="flex items-start gap-2">
              <div className="flex flex-col gap-[4px] pr-1 w-7 shrink-0">
                {WEEKDAY_LABELS.map((label, idx) => (
                  <span
                    key={label}
                    className="font-mono text-[10px] leading-[14px] text-[#6F6F6F] h-[14px] flex items-center"
                  >
                    {idx === 1 || idx === 3 || idx === 5 ? label : ''}
                  </span>
                ))}
              </div>

              <div className="flex items-start gap-[4px]">
                {columns.map((col, colIdx) => (
                  <div key={colIdx} className="flex flex-col gap-[4px]">
                    {col.map(({ dateKey, isFuture }) => {
                      const summary = activityMap[dateKey];
                      const level = isFuture ? 0 : (summary?.level ?? 0);
                      const isSelected = dateKey === selectedDate;

                      return (
                        <button
                          key={dateKey}
                          type="button"
                          disabled={isFuture}
                          onClick={() => setSelectedDate(dateKey)}
                          title={
                            isFuture
                              ? formatReadableDate(dateKey)
                              : `${formatReadableDate(dateKey)} · ${summary?.tasksCompleted ?? 0} tasks · ${summary?.workoutsCompleted ?? 0} gym · ${summary?.checkedIn ? 'Checked in' : 'No check-in'}`
                          }
                          aria-label={formatFullDate(dateKey)}
                          className={`w-[14px] h-[14px] rounded-[4px] transition-transform ${
                            isFuture
                              ? 'opacity-25 mn-heat-0 cursor-default'
                              : `${getContributionCellClass(level)} hover:scale-110 cursor-pointer`
                          } ${isSelected ? 'ring-1 ring-white ring-offset-1 ring-offset-[#171717]' : ''}`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-1.5 pt-2 font-mono text-[10px] text-[#6F6F6F]">
              <span className="mr-1">Less</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className={`w-3 h-3 rounded-[3px] inline-block ${getContributionCellClass(lvl)}`}
                />
              ))}
              <span className="ml-1">More</span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white">
              {formatFullDate(selectedDate)}
            </p>
            <p className="text-xs text-[#6F6F6F] mt-0.5">
              {selectedDay?.checkedIn ? 'Check-in completed' : 'No check-in recorded'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-mono text-xs text-[#A0A0A0] tabular-nums">
            <span>{selectedDay?.tasksCompleted ?? 0} tasks</span>
            <span>{selectedDay?.workoutsCompleted ?? 0} gym</span>
            <span>{selectedDay?.mealsCompleted ?? 0} meals</span>
            <span>{((selectedDay?.waterMl ?? 0) / 1000).toFixed(2)} L</span>
          </div>
        </div>
      </section>

      {/* Bottom split: Tiers + Recent gym days */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 mn-card rounded-[26px] p-6 sm:p-7">
          <h3 className="text-xl font-semibold tracking-tight text-white mb-4">
            Consistency tiers
          </h3>
          <ul className="divide-y divide-white/[0.07]">
            {STATUS_TIERS.map((tier) => {
              const unlocked = longestStreak >= tier.minStreak || liveStreak >= tier.minStreak;
              const isCurrent = tier.id === tierInfo.current.id;
              return (
                <li
                  key={tier.id}
                  className={`py-3.5 flex items-center justify-between gap-4 ${
                    isCurrent ? 'bg-[#1D1D1D] px-4 -mx-4 rounded-[14px]' : ''
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        unlocked
                          ? 'border-white bg-white text-[#050505]'
                          : 'border-white/20 text-transparent'
                      }`}
                    >
                      <Check className="w-3 h-3" strokeWidth={2.2} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white flex items-baseline gap-2.5">
                        {tier.label}
                        {isCurrent && (
                          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A0A0A0]">
                            Current
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#6F6F6F] mt-0.5 truncate">
                        {tier.summary}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#A0A0A0] tabular-nums shrink-0">
                    {tier.minStreak}d+
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="lg:col-span-5 mn-card rounded-[26px] p-6 sm:p-7">
          <div className="flex items-baseline justify-between mb-4">
            <h3 className="text-xl font-semibold tracking-tight text-white">
              Recent gym days
            </h3>
            <span className="font-mono text-xs text-[#6F6F6F] tabular-nums">
              {gymDaysHit} days
            </span>
          </div>

          {recentGymLogs.length === 0 ? (
            <div className="py-10 border-t border-white/[0.07] text-xs text-[#6F6F6F]">
              Completed workouts will appear in your record here.
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
              {recentGymLogs.map((w) => (
                <li
                  key={w.id}
                  className="py-3.5 flex items-baseline justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {w.name}
                    </p>
                    <p className="font-mono text-[11px] text-[#6F6F6F] mt-0.5">
                      {formatReadableDate(w.date)}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[#A0A0A0] tabular-nums whitespace-nowrap shrink-0">
                    {MUSCLE_LABELS[w.muscleGroup]} · {w.durationMinutes}m
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Data & Privacy Controls */}
      <section className="mn-card rounded-[26px] p-6 sm:p-7 space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-[#1D1D1D] border border-white/[0.08] flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-white" strokeWidth={1.6} />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold tracking-tight text-white">
              Data &amp; privacy
            </h3>
            <p className="text-xs text-[#A0A0A0] mt-1 leading-relaxed">
              Your records are private to your verified Google account and are never cached in
              browser service worker storage or shared with third-party trackers.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white">Export personal backup</p>
            <p className="text-xs text-[#6F6F6F] mt-0.5">
              Download your tasks, gym logs, meals, check-ins, notes, and reminders as a local JSON file.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportJson}
            className="mn-btn-secondary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.7} />
            Export JSON
          </button>
        </div>

        <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white">Erase routine data</p>
            <p className="text-xs text-[#6F6F6F] mt-0.5">
              Permanently deletes your stored tasks, workouts, meals, check-ins, notes, and reminders.
            </p>
          </div>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="mn-btn-secondary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#A0A0A0] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.7} />
              Erase data
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="mn-btn-secondary px-3.5 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="mn-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {deleting ? 'Erasing…' : 'Confirm erase'}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
