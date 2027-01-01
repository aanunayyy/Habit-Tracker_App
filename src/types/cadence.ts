import type { Timestamp } from 'firebase/firestore';

export type NavSection =
  | 'dashboard'
  | 'tasks'
  | 'gym'
  | 'meals'
  | 'calendar'
  | 'reminders'
  | 'profile';

export type ThemeMode = 'light' | 'dark';

export type TaskCategory = 'work' | 'health' | 'personal' | 'learning';
export type TaskPriority = 'low' | 'medium' | 'high';

export type MuscleGroup = 'push' | 'pull' | 'legs' | 'cardio' | 'mobility' | 'full';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type ReminderSection = 'tasks' | 'gym' | 'meals' | 'checkin';

export type StatusTierId =
  | 'starter'
  | 'steady'
  | 'committed'
  | 'unstoppable'
  | 'legend';

export interface StatusTierDefinition {
  id: StatusTierId;
  label: string;
  minStreak: number;
  summary: string;
}

export const STATUS_TIERS: StatusTierDefinition[] = [
  {
    id: 'starter',
    label: 'Starter',
    minStreak: 0,
    summary: 'Building the foundation',
  },
  {
    id: 'steady',
    label: 'Steady',
    minStreak: 3,
    summary: '3 consecutive daily check-ins',
  },
  {
    id: 'committed',
    label: 'Committed',
    minStreak: 7,
    summary: '1 full week of consistency',
  },
  {
    id: 'unstoppable',
    label: 'Unstoppable',
    minStreak: 14,
    summary: '2 weeks without breaking the chain',
  },
  {
    id: 'legend',
    label: 'Legend',
    minStreak: 30,
    summary: '30+ days of daily discipline',
  },
];

export const VALIDATION_LIMITS = {
  titleMax: 120,
  noteTextMax: 140,
  notesMax: 400,
  shortNotesMax: 300,
  bodyMax: 240,
  completedTaskIdsMax: 100,
  reminderDaysMax: 7,
  calorieMin: 500,
  calorieMax: 10000,
  proteinMin: 20,
  proteinMax: 600,
  waterGoalMin: 500,
  waterGoalMax: 10000,
  waterMlMax: 15000,
} as const;

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  photoURL?: string;
  theme: ThemeMode;
  calorieGoal: number;
  proteinGoalG: number;
  waterGoalMl: number;
  currentStreak: number;
  longestStreak: number;
  totalCheckIns: number;
  lastCheckInDate: string;
  starterSeeded: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface HabitTask {
  id: string;
  ownerId: string;
  title: string;
  notes: string;
  category: TaskCategory;
  priority: TaskPriority;
  scheduledTime: string;
  archived: boolean;
  streak: number;
  longestStreak: number;
  lastCompletedDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkoutLog {
  id: string;
  ownerId: string;
  name: string;
  muscleGroup: MuscleGroup;
  date: string;
  durationMinutes: number;
  sets: number;
  reps: number;
  weightKg: number;
  completed: boolean;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MealLog {
  id: string;
  ownerId: string;
  name: string;
  mealType: MealType;
  date: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  completed: boolean;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DailyCheckIn {
  id: string; // YYYY-MM-DD
  ownerId: string;
  date: string;
  checkedIn: boolean;
  energy: number;
  waterMl: number;
  completedTaskIds: string[];
  note: string;
  statusTier: StatusTierId;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Reminder {
  id: string;
  ownerId: string;
  title: string;
  section: ReminderSection;
  time: string;
  days: number[]; // 0 = Sun ... 6 = Sat
  enabled: boolean;
  lastTriggeredDate: string;
  snoozedUntil: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  ownerId: string;
  reminderId: string;
  title: string;
  body: string;
  section: ReminderSection;
  date: string;
  time: string;
  read: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DailyNote {
  id: string; // YYYY-MM-DD
  ownerId: string;
  date: string;
  task1: string;
  task2: string;
  task3: string;
  task4: string;
  done1: boolean;
  done2: boolean;
  done3: boolean;
  done4: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const CATEGORY_LABELS: Record<TaskCategory, string> = {
  work: 'Work',
  health: 'Health',
  personal: 'Personal',
  learning: 'Learning',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
  cardio: 'Cardio',
  mobility: 'Mobility',
  full: 'Full body',
};

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

export const REMINDER_SECTION_LABELS: Record<ReminderSection, string> = {
  tasks: 'Daily tasks',
  gym: 'Gym',
  meals: 'Meals',
  checkin: 'Check-in',
};

export const DAY_SHORT_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
