import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  safeHttpsUrl,
} from './firebase';
import {
  VALIDATION_LIMITS,
  type DailyCheckIn,
  type DailyNote,
  type HabitTask,
  type MealLog,
  type MealType,
  type MuscleGroup,
  type NotificationItem,
  type Reminder,
  type ReminderSection,
  type StatusTierId,
  type TaskCategory,
  type TaskPriority,
  type ThemeMode,
  type UserProfile,
  type WorkoutLog,
} from '../types/cadence';
import { getTodayKey, isValidTimeFormat } from './streaks';

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function clampInt(value: number, min: number, max: number): number {
  const n = Math.round(Number.isFinite(value) ? value : min);
  return Math.max(min, Math.min(max, n));
}

function clampFloat(value: number, min: number, max: number): number {
  const n = Math.round((Number.isFinite(value) ? value : min) * 10) / 10;
  return Math.max(min, Math.min(max, n));
}

function safeTime(t: string): string {
  return isValidTimeFormat(t) ? t : '';
}

function safeRequiredTime(t: string): string {
  return isValidTimeFormat(t) ? t : '08:00';
}

function isValidDateKey(value: string): boolean {
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value);
}

function assertValidDocId(id: string): void {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    throw new Error('Invalid record identifier.');
  }
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string,
  photoURL: string,
  initialTheme: ThemeMode
): Promise<void> {
  assertValidDocId(uid);
  const path = `users/${uid}`;
  try {
    const safePhoto = safeHttpsUrl(photoURL);
    const payload: Record<string, unknown> = {
      ownerId: uid,
      displayName: clampStr(displayName || 'Quiet Year Member', 80),
      email: clampStr(email || '', 160),
      theme: initialTheme === 'dark' ? 'dark' : 'light',
      calorieGoal: 2200,
      proteinGoalG: 150,
      waterGoalMl: 2500,
      currentStreak: 0,
      longestStreak: 0,
      totalCheckIns: 0,
      lastCheckInDate: '',
      starterSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (safePhoto && safePhoto.length <= 500) {
      payload.photoURL = safePhoto;
    }
    await setDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserTheme(uid: string, theme: ThemeMode): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      theme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserGoals(
  uid: string,
  goals: { calorieGoal: number; proteinGoalG: number; waterGoalMl: number }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      calorieGoal: clampInt(goals.calorieGoal, VALIDATION_LIMITS.calorieMin, VALIDATION_LIMITS.calorieMax),
      proteinGoalG: clampInt(goals.proteinGoalG, VALIDATION_LIMITS.proteinMin, VALIDATION_LIMITS.proteinMax),
      waterGoalMl: clampInt(goals.waterGoalMl, VALIDATION_LIMITS.waterGoalMin, VALIDATION_LIMITS.waterGoalMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserStreakSummary(
  uid: string,
  summary: Pick<UserProfile, 'currentStreak' | 'longestStreak' | 'totalCheckIns' | 'lastCheckInDate'>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      currentStreak: clampInt(summary.currentStreak, 0, 36500),
      longestStreak: clampInt(summary.longestStreak, 0, 36500),
      totalCheckIns: clampInt(summary.totalCheckIns, 0, 36500),
      lastCheckInDate: summary.lastCheckInDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Daily Tasks & Habits
// ---------------------------------------------------------------------------
export async function createTask(
  uid: string,
  input: {
    title: string;
    notes?: string;
    category: TaskCategory;
    priority: TaskPriority;
    scheduledTime?: string;
  }
): Promise<string> {
  const title = clampStr(input.title, VALIDATION_LIMITS.titleMax);
  if (!title) throw new Error('Task title is required.');
  const ref = doc(collection(db, 'users', uid, 'tasks'));
  const path = `users/${uid}/tasks/${ref.id}`;
  try {
    await setDoc(ref, {
      ownerId: uid,
      title,
      notes: clampStr(input.notes || '', VALIDATION_LIMITS.notesMax),
      category: input.category,
      priority: input.priority,
      scheduledTime: safeTime(input.scheduledTime || ''),
      archived: false,
      streak: 0,
      longestStreak: 0,
      lastCompletedDate: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskDetails(
  uid: string,
  taskId: string,
  input: {
    title: string;
    notes: string;
    category: TaskCategory;
    priority: TaskPriority;
    scheduledTime: string;
    archived: boolean;
  }
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      title: clampStr(input.title, VALIDATION_LIMITS.titleMax),
      notes: clampStr(input.notes, VALIDATION_LIMITS.notesMax),
      category: input.category,
      priority: input.priority,
      scheduledTime: safeTime(input.scheduledTime),
      archived: input.archived,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskStreakState(
  uid: string,
  taskId: string,
  streak: number,
  longestStreak: number,
  lastCompletedDate: string
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      streak: clampInt(streak, 0, 36500),
      longestStreak: clampInt(Math.max(longestStreak, streak), 0, 36500),
      lastCompletedDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Gym Activities / Workouts
// ---------------------------------------------------------------------------
export async function createWorkout(
  uid: string,
  input: {
    name: string;
    muscleGroup: MuscleGroup;
    date: string;
    durationMinutes: number;
    sets: number;
    reps: number;
    weightKg: number;
    completed?: boolean;
    notes?: string;
  }
): Promise<string> {
  const name = clampStr(input.name, VALIDATION_LIMITS.titleMax);
  if (!name) throw new Error('Workout name is required.');
  const ref = doc(collection(db, 'users', uid, 'workouts'));
  const path = `users/${uid}/workouts/${ref.id}`;
  try {
    await setDoc(ref, {
      ownerId: uid,
      name,
      muscleGroup: input.muscleGroup,
      date: input.date,
      durationMinutes: clampInt(input.durationMinutes, 0, 600),
      sets: clampInt(input.sets, 0, 100),
      reps: clampInt(input.reps, 0, 1000),
      weightKg: clampFloat(input.weightKg, 0, 1000),
      completed: Boolean(input.completed),
      notes: clampStr(input.notes || '', VALIDATION_LIMITS.shortNotesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleWorkoutComplete(
  uid: string,
  workoutId: string,
  completed: boolean
): Promise<void> {
  const path = `users/${uid}/workouts/${workoutId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'workouts', workoutId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateWorkout(
  uid: string,
  workout: Omit<WorkoutLog, 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}/workouts/${workout.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'workouts', workout.id), {
      name: clampStr(workout.name, VALIDATION_LIMITS.titleMax),
      muscleGroup: workout.muscleGroup,
      date: workout.date,
      durationMinutes: clampInt(workout.durationMinutes, 0, 600),
      sets: clampInt(workout.sets, 0, 100),
      reps: clampInt(workout.reps, 0, 1000),
      weightKg: clampFloat(workout.weightKg, 0, 1000),
      completed: Boolean(workout.completed),
      notes: clampStr(workout.notes, VALIDATION_LIMITS.shortNotesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeWorkout(uid: string, workoutId: string): Promise<void> {
  const path = `users/${uid}/workouts/${workoutId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'workouts', workoutId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Meal Handling / Nutrition Logs
// ---------------------------------------------------------------------------
export async function createMeal(
  uid: string,
  input: {
    name: string;
    mealType: MealType;
    date: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    completed?: boolean;
    notes?: string;
  }
): Promise<string> {
  const name = clampStr(input.name, VALIDATION_LIMITS.titleMax);
  if (!name) throw new Error('Meal name is required.');
  const ref = doc(collection(db, 'users', uid, 'meals'));
  const path = `users/${uid}/meals/${ref.id}`;
  try {
    await setDoc(ref, {
      ownerId: uid,
      name,
      mealType: input.mealType,
      date: input.date,
      calories: clampInt(input.calories, 0, 10000),
      proteinG: clampInt(input.proteinG, 0, 500),
      carbsG: clampInt(input.carbsG, 0, 1000),
      fatG: clampInt(input.fatG, 0, 500),
      completed: Boolean(input.completed),
      notes: clampStr(input.notes || '', VALIDATION_LIMITS.shortNotesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleMealComplete(
  uid: string,
  mealId: string,
  completed: boolean
): Promise<void> {
  const path = `users/${uid}/meals/${mealId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'meals', mealId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMeal(
  uid: string,
  meal: Omit<MealLog, 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}/meals/${meal.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'meals', meal.id), {
      name: clampStr(meal.name, VALIDATION_LIMITS.titleMax),
      mealType: meal.mealType,
      date: meal.date,
      calories: clampInt(meal.calories, 0, 10000),
      proteinG: clampInt(meal.proteinG, 0, 500),
      carbsG: clampInt(meal.carbsG, 0, 1000),
      fatG: clampInt(meal.fatG, 0, 500),
      completed: Boolean(meal.completed),
      notes: clampStr(meal.notes, VALIDATION_LIMITS.shortNotesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeMeal(uid: string, mealId: string): Promise<void> {
  const path = `users/${uid}/meals/${mealId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'meals', mealId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Daily Check-Ins, Task Completions & Hydration
// ---------------------------------------------------------------------------
export async function upsertCompletedTasksForDate(
  uid: string,
  dateKey: string,
  existingCheckIn: DailyCheckIn | undefined,
  completedTaskIds: string[]
): Promise<void> {
  const boundedIds = Array.from(new Set(completedTaskIds)).slice(
    0,
    VALIDATION_LIMITS.completedTaskIdsMax
  );
  const path = `users/${uid}/dailyCheckIns/${dateKey}`;
  try {
    if (existingCheckIn) {
      await updateDoc(doc(db, 'users', uid, 'dailyCheckIns', dateKey), {
        completedTaskIds: boundedIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid, 'dailyCheckIns', dateKey), {
        ownerId: uid,
        date: dateKey,
        checkedIn: false,
        energy: 3,
        waterMl: 0,
        completedTaskIds: boundedIds,
        note: '',
        statusTier: 'starter',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertWaterForDate(
  uid: string,
  dateKey: string,
  existingCheckIn: DailyCheckIn | undefined,
  waterMl: number
): Promise<void> {
  const clamped = clampInt(waterMl, 0, VALIDATION_LIMITS.waterMlMax);
  const path = `users/${uid}/dailyCheckIns/${dateKey}`;
  try {
    if (existingCheckIn) {
      await updateDoc(doc(db, 'users', uid, 'dailyCheckIns', dateKey), {
        waterMl: clamped,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid, 'dailyCheckIns', dateKey), {
        ownerId: uid,
        date: dateKey,
        checkedIn: false,
        energy: 3,
        waterMl: clamped,
        completedTaskIds: [],
        note: '',
        statusTier: 'starter',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveDailyCheckIn(
  uid: string,
  dateKey: string,
  existingCheckIn: DailyCheckIn | undefined,
  input: {
    checkedIn: boolean;
    energy: number;
    note: string;
    statusTier: StatusTierId;
  }
): Promise<void> {
  const path = `users/${uid}/dailyCheckIns/${dateKey}`;
  try {
    if (existingCheckIn) {
      await updateDoc(doc(db, 'users', uid, 'dailyCheckIns', dateKey), {
        checkedIn: input.checkedIn,
        energy: clampInt(input.energy, 1, 5),
        note: clampStr(input.note, VALIDATION_LIMITS.notesMax),
        statusTier: input.statusTier,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid, 'dailyCheckIns', dateKey), {
        ownerId: uid,
        date: dateKey,
        checkedIn: input.checkedIn,
        energy: clampInt(input.energy, 1, 5),
        waterMl: 0,
        completedTaskIds: [],
        note: clampStr(input.note, VALIDATION_LIMITS.notesMax),
        statusTier: input.statusTier,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Reminders & Delivered Notifications
// ---------------------------------------------------------------------------
export async function createReminder(
  uid: string,
  input: {
    title: string;
    section: ReminderSection;
    time: string;
    days: number[];
    enabled?: boolean;
  }
): Promise<string> {
  const title = clampStr(input.title, VALIDATION_LIMITS.titleMax);
  if (!title) throw new Error('Reminder title is required.');
  const validDays = Array.from(
    new Set(input.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
  )
    .sort((a, b) => a - b)
    .slice(0, VALIDATION_LIMITS.reminderDaysMax);
  const ref = doc(collection(db, 'users', uid, 'reminders'));
  const path = `users/${uid}/reminders/${ref.id}`;
  try {
    await setDoc(ref, {
      ownerId: uid,
      title,
      section: input.section,
      time: safeRequiredTime(input.time),
      days: validDays,
      enabled: input.enabled ?? true,
      lastTriggeredDate: '',
      snoozedUntil: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleReminderEnabled(
  uid: string,
  reminderId: string,
  enabled: boolean
): Promise<void> {
  const path = `users/${uid}/reminders/${reminderId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reminders', reminderId), {
      enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateReminder(
  uid: string,
  reminder: Pick<Reminder, 'id' | 'title' | 'section' | 'time' | 'days' | 'enabled'>
): Promise<void> {
  const path = `users/${uid}/reminders/${reminder.id}`;
  const validDays = Array.from(
    new Set(reminder.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
  )
    .sort((a, b) => a - b)
    .slice(0, VALIDATION_LIMITS.reminderDaysMax);
  try {
    await updateDoc(doc(db, 'users', uid, 'reminders', reminder.id), {
      title: clampStr(reminder.title, VALIDATION_LIMITS.titleMax),
      section: reminder.section,
      time: safeRequiredTime(reminder.time),
      days: validDays,
      enabled: reminder.enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markReminderTriggered(
  uid: string,
  reminderId: string,
  lastTriggeredDate: string,
  snoozedUntil: string = ''
): Promise<void> {
  const path = `users/${uid}/reminders/${reminderId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reminders', reminderId), {
      lastTriggeredDate,
      snoozedUntil: clampStr(snoozedUntil, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeReminder(uid: string, reminderId: string): Promise<void> {
  const path = `users/${uid}/reminders/${reminderId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'reminders', reminderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createNotificationItem(
  uid: string,
  input: {
    reminderId: string;
    title: string;
    body: string;
    section: ReminderSection;
    date: string;
    time: string;
  }
): Promise<string> {
  const ref = doc(collection(db, 'users', uid, 'notifications'));
  const path = `users/${uid}/notifications/${ref.id}`;
  try {
    await setDoc(ref, {
      ownerId: uid,
      reminderId: clampStr(input.reminderId, 128),
      title: clampStr(input.title, VALIDATION_LIMITS.titleMax),
      body: clampStr(input.body, VALIDATION_LIMITS.bodyMax),
      section: input.section,
      date: input.date,
      time: safeRequiredTime(input.time),
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(
  uid: string,
  notificationId: string,
  read: boolean = true
): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
      read,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeNotification(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Explicit One-Time Starter Routine Seeding (<= 10 docs total)
// ---------------------------------------------------------------------------
export async function seedStarterRoutine(uid: string): Promise<void> {
  const today = getTodayKey();
  const batch = writeBatch(db);
  const path = `users/${uid}`;

  // 4 Daily Tasks
  const starterTasks: Array<{
    title: string;
    notes: string;
    category: TaskCategory;
    priority: TaskPriority;
    scheduledTime: string;
  }> = [
    {
      title: 'Morning hydration & sunlight walk',
      notes: '500 ml water followed by 15 minutes outdoors.',
      category: 'health',
      priority: 'high',
      scheduledTime: '07:15',
    },
    {
      title: 'Deep focus work block',
      notes: '90 minutes uninterrupted on top daily priority.',
      category: 'work',
      priority: 'high',
      scheduledTime: '09:00',
    },
    {
      title: 'Read 20 pages',
      notes: 'Non-fiction or technical reading before evening wind-down.',
      category: 'learning',
      priority: 'medium',
      scheduledTime: '20:30',
    },
    {
      title: 'Prep tomorrow’s top 3 priorities',
      notes: 'Clear desk and review calendar for tomorrow.',
      category: 'personal',
      priority: 'low',
      scheduledTime: '21:15',
    },
  ];

  for (const t of starterTasks) {
    const ref = doc(collection(db, 'users', uid, 'tasks'));
    batch.set(ref, {
      ownerId: uid,
      title: t.title,
      notes: t.notes,
      category: t.category,
      priority: t.priority,
      scheduledTime: t.scheduledTime,
      archived: false,
      streak: 0,
      longestStreak: 0,
      lastCompletedDate: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 2 Gym Activities
  const starterWorkouts: Array<{
    name: string;
    muscleGroup: MuscleGroup;
    durationMinutes: number;
    sets: number;
    reps: number;
    weightKg: number;
    notes: string;
  }> = [
    {
      name: 'Barbell bench press',
      muscleGroup: 'push',
      durationMinutes: 25,
      sets: 4,
      reps: 8,
      weightKg: 60,
      notes: 'Controlled eccentric, 90s rest between sets.',
    },
    {
      name: 'Zone 2 incline walk',
      muscleGroup: 'cardio',
      durationMinutes: 20,
      sets: 1,
      reps: 1,
      weightKg: 0,
      notes: 'Steady pace around 130 bpm heart rate.',
    },
  ];

  for (const w of starterWorkouts) {
    const ref = doc(collection(db, 'users', uid, 'workouts'));
    batch.set(ref, {
      ownerId: uid,
      name: w.name,
      muscleGroup: w.muscleGroup,
      date: today,
      durationMinutes: w.durationMinutes,
      sets: w.sets,
      reps: w.reps,
      weightKg: w.weightKg,
      completed: false,
      notes: w.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 2 Meals
  const starterMeals: Array<{
    name: string;
    mealType: MealType;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    notes: string;
  }> = [
    {
      name: 'Greek yogurt bowl with berries & oats',
      mealType: 'breakfast',
      calories: 460,
      proteinG: 34,
      carbsG: 52,
      fatG: 12,
      notes: 'Topped with chia seeds and sliced almonds.',
    },
    {
      name: 'Grilled chicken quinoa plate',
      mealType: 'lunch',
      calories: 640,
      proteinG: 52,
      carbsG: 58,
      fatG: 20,
      notes: 'Roasted broccoli, olive oil, and lemon dressing.',
    },
  ];

  for (const m of starterMeals) {
    const ref = doc(collection(db, 'users', uid, 'meals'));
    batch.set(ref, {
      ownerId: uid,
      name: m.name,
      mealType: m.mealType,
      date: today,
      calories: m.calories,
      proteinG: m.proteinG,
      carbsG: m.carbsG,
      fatG: m.fatG,
      completed: false,
      notes: m.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 2 Reminders
  const starterReminders: Array<{
    title: string;
    section: ReminderSection;
    time: string;
    days: number[];
  }> = [
    {
      title: 'Evening daily check-in',
      section: 'checkin',
      time: '21:00',
      days: [0, 1, 2, 3, 4, 5, 6],
    },
    {
      title: 'Afternoon gym session',
      section: 'gym',
      time: '17:30',
      days: [1, 3, 5],
    },
  ];

  for (const r of starterReminders) {
    const ref = doc(collection(db, 'users', uid, 'reminders'));
    batch.set(ref, {
      ownerId: uid,
      title: r.title,
      section: r.section,
      time: r.time,
      days: r.days,
      enabled: true,
      lastTriggeredDate: '',
      snoozedUntil: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'users', uid), {
    starterSeeded: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Daily Top-4 Focus Note Widget
// ---------------------------------------------------------------------------
export async function saveDailyNote(
  uid: string,
  dateKey: string,
  existingNote: DailyNote | undefined,
  draft: {
    task1: string;
    task2: string;
    task3: string;
    task4: string;
    done1: boolean;
    done2: boolean;
    done3: boolean;
    done4: boolean;
  }
): Promise<void> {
  const path = `users/${uid}/dailyNotes/${dateKey}`;
  const clean = {
    task1: clampStr(draft.task1, VALIDATION_LIMITS.noteTextMax),
    task2: clampStr(draft.task2, VALIDATION_LIMITS.noteTextMax),
    task3: clampStr(draft.task3, VALIDATION_LIMITS.noteTextMax),
    task4: clampStr(draft.task4, VALIDATION_LIMITS.noteTextMax),
    done1: Boolean(draft.done1),
    done2: Boolean(draft.done2),
    done3: Boolean(draft.done3),
    done4: Boolean(draft.done4),
  };
  try {
    if (existingNote) {
      await updateDoc(doc(db, 'users', uid, 'dailyNotes', dateKey), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid, 'dailyNotes', dateKey), {
        ownerId: uid,
        date: dateKey,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Safe Owner-Only Routine Data Erasure (batched <= 400 ops)
// ---------------------------------------------------------------------------
const USER_SUBCOLLECTIONS = [
  'tasks',
  'workouts',
  'meals',
  'dailyCheckIns',
  'dailyNotes',
  'reminders',
  'notifications',
] as const;

export async function deleteAllUserRoutineData(uid: string): Promise<number> {
  assertValidDocId(uid);
  let totalDeleted = 0;

  try {
    for (const sub of USER_SUBCOLLECTIONS) {
      const snap = await getDocs(
        query(collection(db, 'users', uid, sub), where('ownerId', '==', uid))
      );
      if (snap.empty) continue;

      const refs = snap.docs.map((d) => d.ref);
      for (let i = 0; i < refs.length; i += 400) {
        const chunk = refs.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((r) => batch.delete(r));
        await batch.commit();
        totalDeleted += chunk.length;
      }
    }

    // Reset profile streak counters to match erased history
    await updateDoc(doc(db, 'users', uid), {
      currentStreak: 0,
      longestStreak: 0,
      totalCheckIns: 0,
      lastCheckInDate: '',
      updatedAt: serverTimestamp(),
    });

    return totalDeleted;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export { isValidDateKey };
export type { HabitTask, NotificationItem };
