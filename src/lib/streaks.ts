import { addDays, format, parseISO, startOfWeek, subDays } from 'date-fns';
import {
  STATUS_TIERS,
  type DailyCheckIn,
  type StatusTierDefinition,
  type StatusTierId,
} from '../types/cadence';

export function toDateKey(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function getYesterdayKey(refDate: Date = new Date()): string {
  return toDateKey(subDays(refDate, 1));
}

export function getCurrentTimeHHmm(): string {
  return format(new Date(), 'HH:mm');
}

export function formatReadableDate(dateKey: string): string {
  try {
    return format(parseISO(dateKey), 'EEE, MMM d');
  } catch {
    return dateKey;
  }
}

export function formatFullDate(dateKey: string): string {
  try {
    return format(parseISO(dateKey), 'EEEE, MMMM d, yyyy');
  } catch {
    return dateKey;
  }
}

export function getWeekDates(anchorDateKey: string): string[] {
  const anchor = parseISO(anchorDateKey);
  const monday = startOfWeek(anchor, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => toDateKey(addDays(monday, i)));
}

export function getStatusTierForStreak(streak: number): StatusTierDefinition {
  let matched = STATUS_TIERS[0];
  for (const tier of STATUS_TIERS) {
    if (streak >= tier.minStreak) {
      matched = tier;
    }
  }
  return matched;
}

export function getNextStatusTier(streak: number): {
  current: StatusTierDefinition;
  next: StatusTierDefinition | null;
  daysToNext: number;
  progressPercent: number;
} {
  const current = getStatusTierForStreak(streak);
  const currentIndex = STATUS_TIERS.findIndex((t) => t.id === current.id);
  const next = currentIndex < STATUS_TIERS.length - 1 ? STATUS_TIERS[currentIndex + 1] : null;

  if (!next) {
    return { current, next: null, daysToNext: 0, progressPercent: 100 };
  }

  const range = next.minStreak - current.minStreak;
  const elapsed = Math.max(0, streak - current.minStreak);
  const progressPercent = Math.min(100, Math.round((elapsed / range) * 100));
  const daysToNext = Math.max(0, next.minStreak - streak);

  return { current, next, daysToNext, progressPercent };
}

/**
 * Compute consecutive check-in streak ending today (or yesterday if not checked in yet today).
 */
export function computeCheckInStreak(
  checkInsByDate: Record<string, DailyCheckIn>,
  todayKey: string = getTodayKey()
): number {
  const checkedDates = new Set(
    Object.values(checkInsByDate)
      .filter((c) => c.checkedIn)
      .map((c) => c.date)
  );

  const todayDate = parseISO(todayKey);
  let cursor = checkedDates.has(todayKey) ? todayDate : subDays(todayDate, 1);
  let streak = 0;

  while (checkedDates.has(toDateKey(cursor))) {
    streak += 1;
    cursor = subDays(cursor, 1);
    if (streak > 3650) break;
  }

  return streak;
}

export function computeNextTaskStreak(
  lastCompletedDate: string,
  currentStreak: number,
  targetDateKey: string,
  markingComplete: boolean
): { streak: number; lastCompletedDate: string } {
  if (!markingComplete) {
    if (lastCompletedDate === targetDateKey) {
      return {
        streak: Math.max(0, currentStreak - 1),
        lastCompletedDate: currentStreak > 1 ? getYesterdayKey(parseISO(targetDateKey)) : '',
      };
    }
    return { streak: currentStreak, lastCompletedDate };
  }

  if (lastCompletedDate === targetDateKey) {
    return { streak: Math.max(1, currentStreak), lastCompletedDate };
  }

  const yesterday = getYesterdayKey(parseISO(targetDateKey));
  if (lastCompletedDate === yesterday) {
    return { streak: currentStreak + 1, lastCompletedDate: targetDateKey };
  }

  if (!lastCompletedDate || targetDateKey > lastCompletedDate) {
    return { streak: 1, lastCompletedDate: targetDateKey };
  }

  return { streak: currentStreak, lastCompletedDate };
}

export function formatTierLabel(tierId: StatusTierId): string {
  return STATUS_TIERS.find((t) => t.id === tierId)?.label ?? 'Starter';
}

export function isValidTimeFormat(value: string): boolean {
  return /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
}

export function formatTime12h(hhmm: string): string {
  if (!isValidTimeFormat(hhmm)) return hhmm || 'Anytime';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${suffix}`;
}

export function getDateRangeKeys(days: number, endDateKey: string = getTodayKey()): string[] {
  const end = parseISO(endDateKey);
  const safeDays = Math.max(1, Math.floor(days));
  return Array.from({ length: safeDays }, (_, i) => toDateKey(subDays(end, safeDays - 1 - i)));
}

export interface DayActivitySummary {
  date: string;
  checkedIn: boolean;
  tasksCompleted: number;
  workoutsCompleted: number;
  mealsCompleted: number;
  waterMl: number;
  score: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function getContributionLevel(score: number): 0 | 1 | 2 | 3 | 4 {
  if (score <= 0) return 0;
  if (score === 1) return 1;
  if (score <= 3) return 2;
  if (score <= 5) return 3;
  return 4;
}

export function getContributionCellClass(level: 0 | 1 | 2 | 3 | 4): string {
  switch (level) {
    case 4:
      return 'mn-heat-4';
    case 3:
      return 'mn-heat-3';
    case 2:
      return 'mn-heat-2';
    case 1:
      return 'mn-heat-1';
    default:
      return 'mn-heat-0';
  }
}

export function buildDayActivityMap(
  checkInsByDate: Record<string, DailyCheckIn>,
  workouts: Array<{ date: string; completed: boolean }>,
  meals: Array<{ date: string; completed: boolean }>
): Record<string, DayActivitySummary> {
  const map: Record<string, DayActivitySummary> = {};

  const ensure = (date: string): DayActivitySummary => {
    if (!map[date]) {
      map[date] = {
        date,
        checkedIn: false,
        tasksCompleted: 0,
        workoutsCompleted: 0,
        mealsCompleted: 0,
        waterMl: 0,
        score: 0,
        level: 0,
      };
    }
    return map[date];
  };

  for (const ci of Object.values(checkInsByDate)) {
    const entry = ensure(ci.date);
    entry.checkedIn = Boolean(ci.checkedIn);
    entry.tasksCompleted = ci.completedTaskIds?.length ?? 0;
    entry.waterMl = ci.waterMl ?? 0;
  }

  for (const w of workouts) {
    if (!w.completed) continue;
    const entry = ensure(w.date);
    entry.workoutsCompleted += 1;
  }

  for (const m of meals) {
    if (!m.completed) continue;
    const entry = ensure(m.date);
    entry.mealsCompleted += 1;
  }

  for (const entry of Object.values(map)) {
    entry.score =
      (entry.checkedIn ? 2 : 0) +
      entry.tasksCompleted +
      entry.workoutsCompleted * 2 +
      (entry.mealsCompleted > 0 ? 1 : 0);
    entry.level = getContributionLevel(entry.score);
  }

  return map;
}

