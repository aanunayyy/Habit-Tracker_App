import { useState } from 'react';
import {
  Bell,
  CalendarDays,
  CheckSquare,
  Dumbbell,
  Flame,
  StickyNote,
  UtensilsCrossed,
} from 'lucide-react';

export type AppIcon3DName =
  | 'tasks'
  | 'gym'
  | 'meals'
  | 'calendar'
  | 'clock'
  | 'streak'
  | 'note';

interface IconMeta {
  src: string;
  alt: string;
  label: string;
  fallback: typeof CheckSquare;
  accentClass: string;
}

export const APP_ICONS_3D: Record<AppIcon3DName, IconMeta> = {
  tasks: {
    src: '/src/assets/images/icon_tasks_check_1798804818152.jpg',
    alt: 'Daily tasks and checklist 3D icon',
    label: 'Daily tasks',
    fallback: CheckSquare,
    accentClass: 'text-emerald-600 dark:text-emerald-400',
  },
  gym: {
    src: '/src/assets/images/icon_gym_dumbbell_1798804818202.jpg',
    alt: 'Gym dumbbell 3D icon',
    label: 'Gym activities',
    fallback: Dumbbell,
    accentClass: 'text-slate-700 dark:text-slate-200',
  },
  meals: {
    src: '/src/assets/images/icon_meal_bowl_1798804819059.jpg',
    alt: 'Healthy meal bowl 3D icon',
    label: 'Meal handling',
    fallback: UtensilsCrossed,
    accentClass: 'text-emerald-700 dark:text-emerald-400',
  },
  calendar: {
    src: '/src/assets/images/icon_calendar_week_1798804819490.jpg',
    alt: 'Weekly progress calendar 3D icon',
    label: 'Weekly calendar',
    fallback: CalendarDays,
    accentClass: 'text-emerald-600 dark:text-emerald-400',
  },
  clock: {
    src: '/src/assets/images/icon_clock_reminder_1798804819727.jpg',
    alt: 'Reminder alarm clock 3D icon',
    label: 'Reminders',
    fallback: Bell,
    accentClass: 'text-amber-600 dark:text-amber-400',
  },
  streak: {
    src: '/src/assets/images/icon_streak_flame_1798804820698.jpg',
    alt: 'Daily streak flame 3D icon',
    label: 'Daily streaks',
    fallback: Flame,
    accentClass: 'text-amber-500',
  },
  note: {
    src: '/src/assets/images/icon_daily_note_1798805063579.jpg',
    alt: 'Daily 3D sticky note pad icon',
    label: 'Focus note',
    fallback: StickyNote,
    accentClass: 'text-amber-600 dark:text-amber-400',
  },
};

const SIZE_CLASSES = {
  sm: 'w-9 h-9 rounded-lg',
  md: 'w-11 h-11 rounded-xl',
  lg: 'w-14 h-14 rounded-2xl',
  xl: 'w-20 h-20 rounded-2xl',
} as const;

interface AppIcon3DProps {
  name: AppIcon3DName;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}

export function AppIcon3D({ name, size = 'md', className = '' }: AppIcon3DProps) {
  const [failed, setFailed] = useState(false);
  const meta = APP_ICONS_3D[name];
  const FallbackIcon = meta.fallback;

  return (
    <div
      className={`${SIZE_CLASSES[size]} overflow-hidden shrink-0 bg-slate-200/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 flex items-center justify-center ${className}`}
    >
      {failed ? (
        <FallbackIcon className={`w-1/2 h-1/2 ${meta.accentClass}`} />
      ) : (
        <img
          src={meta.src}
          alt={meta.alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-200 hover:scale-105"
        />
      )}
    </div>
  );
}
