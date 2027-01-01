import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  createNotificationItem,
  markReminderTriggered,
} from '../lib/firestoreService';
import {
  computeCheckInStreak,
  getCurrentTimeHHmm,
  getNextStatusTier,
  getTodayKey,
} from '../lib/streaks';
import {
  REMINDER_SECTION_LABELS,
  type DailyCheckIn,
  type DailyNote,
  type HabitTask,
  type MealLog,
  type NotificationItem,
  type Reminder,
  type WorkoutLog,
} from '../types/cadence';

export function useCadenceData(uid: string | undefined, authReady: boolean) {
  const [tasks, setTasks] = useState<HabitTask[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutLog[]>([]);
  const [meals, setMeals] = useState<MealLog[]>([]);
  const [checkInsByDate, setCheckInsByDate] = useState<Record<string, DailyCheckIn>>({});
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [dailyNotesByDate, setDailyNotesByDate] = useState<Record<string, DailyNote>>({});
  const [loadedFlags, setLoadedFlags] = useState({
    tasks: false,
    workouts: false,
    meals: false,
    checkIns: false,
    reminders: false,
    notifications: false,
    dailyNotes: false,
  });

  useEffect(() => {
    if (!authReady || !uid) {
      setTasks([]);
      setWorkouts([]);
      setMeals([]);
      setCheckInsByDate({});
      setReminders([]);
      setNotifications([]);
      setDailyNotesByDate({});
      setLoadedFlags({
        tasks: false,
        workouts: false,
        meals: false,
        checkIns: false,
        reminders: false,
        notifications: false,
        dailyNotes: false,
      });
      return;
    }

    const tasksPath = `users/${uid}/tasks`;
    const unsubTasks = onSnapshot(
      query(
        collection(db, 'users', uid, 'tasks'),
        where('ownerId', '==', uid),
        limit(100)
      ),
      (snap) => {
        const list: HabitTask[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<HabitTask, 'id'>),
        }));
        list.sort((a, b) => {
          if (a.archived !== b.archived) return a.archived ? 1 : -1;
          return (a.scheduledTime || '99:99').localeCompare(b.scheduledTime || '99:99');
        });
        setTasks(list);
        setLoadedFlags((prev) => ({ ...prev, tasks: true }));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, tasksPath)
    );

    const workoutsPath = `users/${uid}/workouts`;
    const unsubWorkouts = onSnapshot(
      query(
        collection(db, 'users', uid, 'workouts'),
        where('ownerId', '==', uid),
        limit(365)
      ),
      (snap) => {
        const list: WorkoutLog[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WorkoutLog, 'id'>),
        }));
        list.sort((a, b) => b.date.localeCompare(a.date));
        setWorkouts(list);
        setLoadedFlags((prev) => ({ ...prev, workouts: true }));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, workoutsPath)
    );

    const mealsPath = `users/${uid}/meals`;
    const unsubMeals = onSnapshot(
      query(
        collection(db, 'users', uid, 'meals'),
        where('ownerId', '==', uid),
        limit(200)
      ),
      (snap) => {
        const list: MealLog[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MealLog, 'id'>),
        }));
        list.sort((a, b) => b.date.localeCompare(a.date));
        setMeals(list);
        setLoadedFlags((prev) => ({ ...prev, meals: true }));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, mealsPath)
    );

    const checkInsPath = `users/${uid}/dailyCheckIns`;
    const unsubCheckIns = onSnapshot(
      query(
        collection(db, 'users', uid, 'dailyCheckIns'),
        where('ownerId', '==', uid),
        limit(365)
      ),
      (snap) => {
        const map: Record<string, DailyCheckIn> = {};
        for (const d of snap.docs) {
          const item: DailyCheckIn = {
            id: d.id,
            ...(d.data() as Omit<DailyCheckIn, 'id'>),
          };
          map[item.date] = item;
        }
        setCheckInsByDate(map);
        setLoadedFlags((prev) => ({ ...prev, checkIns: true }));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, checkInsPath)
    );

    const remindersPath = `users/${uid}/reminders`;
    const unsubReminders = onSnapshot(
      query(
        collection(db, 'users', uid, 'reminders'),
        where('ownerId', '==', uid),
        limit(50)
      ),
      (snap) => {
        const list: Reminder[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Reminder, 'id'>),
        }));
        list.sort((a, b) => a.time.localeCompare(b.time));
        setReminders(list);
        setLoadedFlags((prev) => ({ ...prev, reminders: true }));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, remindersPath)
    );

    const notificationsPath = `users/${uid}/notifications`;
    const unsubNotifications = onSnapshot(
      query(
        collection(db, 'users', uid, 'notifications'),
        where('ownerId', '==', uid),
        limit(40)
      ),
      (snap) => {
        const list: NotificationItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationItem, 'id'>),
        }));
        list.sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return b.time.localeCompare(a.time);
        });
        setNotifications(list);
        setLoadedFlags((prev) => ({ ...prev, notifications: true }));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, notificationsPath)
    );

    const dailyNotesPath = `users/${uid}/dailyNotes`;
    const unsubDailyNotes = onSnapshot(
      query(
        collection(db, 'users', uid, 'dailyNotes'),
        where('ownerId', '==', uid),
        limit(30)
      ),
      (snap) => {
        const map: Record<string, DailyNote> = {};
        for (const d of snap.docs) {
          const item: DailyNote = {
            id: d.id,
            ...(d.data() as Omit<DailyNote, 'id'>),
          };
          map[item.date] = item;
        }
        setDailyNotesByDate(map);
        setLoadedFlags((prev) => ({ ...prev, dailyNotes: true }));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, dailyNotesPath)
    );

    return () => {
      unsubTasks();
      unsubWorkouts();
      unsubMeals();
      unsubCheckIns();
      unsubReminders();
      unsubNotifications();
      unsubDailyNotes();
    };
  }, [authReady, uid]);

  // Automatic local reminder scheduler (checks every 30s, never polls Firestore)
  useEffect(() => {
    if (!authReady || !uid || !loadedFlags.reminders) return;

    const evaluateReminders = () => {
      const now = new Date();
      const todayKey = getTodayKey();
      const currentHHmm = getCurrentTimeHHmm();
      const dayOfWeek = now.getDay();

      reminders.forEach((reminder) => {
        if (!reminder.enabled) return;
        if (!reminder.days.includes(dayOfWeek)) return;
        if (reminder.lastTriggeredDate === todayKey) return;

        const targetTime =
          reminder.snoozedUntil && reminder.snoozedUntil.startsWith(todayKey)
            ? reminder.snoozedUntil.slice(11, 16)
            : reminder.time;

        if (targetTime && currentHHmm >= targetTime) {
          // Trigger reminder alert once per day
          markReminderTriggered(uid, reminder.id, todayKey, '').catch((err) => {
            if (import.meta.env.DEV) console.error('Could not mark reminder triggered:', err);
          });
          createNotificationItem(uid, {
            reminderId: reminder.id,
            title: reminder.title,
            body: `Scheduled ${REMINDER_SECTION_LABELS[reminder.section].toLowerCase()} reminder for ${targetTime}.`,
            section: reminder.section,
            date: todayKey,
            time: currentHHmm,
          }).catch((err) => {
            if (import.meta.env.DEV) console.error('Could not create notification:', err);
          });

          if (
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(`Cadence · ${reminder.title}`, {
                body: `Scheduled ${REMINDER_SECTION_LABELS[reminder.section].toLowerCase()} reminder`,
              });
            } catch {
              // ignore browser notification errors in restricted frames
            }
          }
        }
      });
    };

    evaluateReminders();
    const timer = window.setInterval(evaluateReminders, 30000);
    return () => window.clearInterval(timer);
  }, [authReady, uid, loadedFlags.reminders, reminders]);

  const loading =
    !loadedFlags.tasks ||
    !loadedFlags.workouts ||
    !loadedFlags.meals ||
    !loadedFlags.checkIns ||
    !loadedFlags.reminders ||
    !loadedFlags.notifications ||
    !loadedFlags.dailyNotes;

  const liveStreak = useMemo(() => computeCheckInStreak(checkInsByDate), [checkInsByDate]);
  const tierInfo = useMemo(() => getNextStatusTier(liveStreak), [liveStreak]);
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return {
    tasks,
    workouts,
    meals,
    checkInsByDate,
    dailyNotesByDate,
    reminders,
    notifications,
    loading,
    liveStreak,
    tierInfo,
    unreadCount,
  };
}
