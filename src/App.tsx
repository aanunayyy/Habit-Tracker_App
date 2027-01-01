import { useEffect, useState } from 'react';
import { addMinutes, format } from 'date-fns';
import {
  Bell,
  CalendarDays,
  Check,
  CheckSquare,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInScreen } from './components/SignInScreen';
import { DashboardView } from './components/DashboardView';
import { TasksView } from './components/TasksView';
import { GymView } from './components/GymView';
import { MealsView } from './components/MealsView';
import { CalendarView } from './components/CalendarView';
import { RemindersView } from './components/RemindersView';
import { ProfileView } from './components/ProfileView';
import { QuickAddModal, type QuickAddTab } from './components/QuickAddModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AuthThemeProvider, useAuthTheme } from './context/AuthThemeContext';
import { useCadenceData } from './hooks/useCadenceData';
import { safeHttpsUrl } from './lib/firebase';
import {
  createMeal,
  createNotificationItem,
  createReminder,
  createTask,
  createWorkout,
  deleteAllUserRoutineData,
  markNotificationRead,
  markReminderTriggered,
  removeMeal,
  removeNotification,
  removeReminder,
  removeTask,
  removeWorkout,
  saveDailyCheckIn,
  saveDailyNote,
  toggleMealComplete,
  toggleReminderEnabled,
  toggleWorkoutComplete,
  updateMeal,
  updateReminder,
  updateTaskDetails,
  updateTaskStreakState,
  updateUserGoals,
  updateUserStreakSummary,
  updateWorkout,
  upsertCompletedTasksForDate,
  upsertWaterForDate,
} from './lib/firestoreService';
import {
  computeCheckInStreak,
  computeNextTaskStreak,
  formatReadableDate,
  formatTime12h,
  getCurrentTimeHHmm,
  getStatusTierForStreak,
  getTodayKey,
} from './lib/streaks';
import {
  REMINDER_SECTION_LABELS,
  type HabitTask,
  type MealLog,
  type NavSection,
  type Reminder,
  type WorkoutLog,
} from './types/cadence';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Today', icon: LayoutDashboard },
  { id: 'tasks', label: 'Daily Tasks', icon: CheckSquare },
  { id: 'gym', label: 'Gym Activities', icon: Dumbbell },
  { id: 'meals', label: 'Meal + Hydration', icon: UtensilsCrossed },
  { id: 'calendar', label: 'Weekly Calendar', icon: CalendarDays },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
];

function CadenceWorkspace() {
  const { user, profile, authReady, logout } = useAuthTheme();
  const uid = user?.uid;
  const {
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
  } = useCadenceData(uid, authReady);

  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddTab, setQuickAddTab] = useState<QuickAddTab>('task');
  const [quickAddKey, setQuickAddKey] = useState(0);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'info' } | null>(null);

  const showToast = (message: string, tone: 'success' | 'info' = 'success') => {
    setToast({ message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#050505] text-white p-6 gap-3">
        <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
        <p className="font-display text-xl font-semibold tracking-tight">Cadence</p>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6F6F6F]">
          Loading workspace…
        </p>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  const todayKey = getTodayKey();
  const activeNavLabel = NAV_ITEMS.find((i) => i.id === activeNav)?.label ?? 'Today';

  const openQuickAdd = (tab: QuickAddTab) => {
    setQuickAddTab(tab);
    setQuickAddKey((k) => k + 1);
    setQuickAddOpen(true);
  };

  const handleToggleTask = async (task: HabitTask, dateKey: string) => {
    if (!uid) return;
    const existing = checkInsByDate[dateKey];
    const currentList = existing?.completedTaskIds ?? [];
    const wasDone = currentList.includes(task.id);
    const nextList = wasDone
      ? currentList.filter((id) => id !== task.id)
      : [...currentList, task.id];

    await upsertCompletedTasksForDate(uid, dateKey, existing, nextList);
    const nextTaskState = computeNextTaskStreak(
      task.lastCompletedDate,
      task.streak,
      dateKey,
      !wasDone
    );
    await updateTaskStreakState(
      uid,
      task.id,
      nextTaskState.streak,
      Math.max(task.longestStreak, nextTaskState.streak),
      nextTaskState.lastCompletedDate
    );
  };

  const handleToggleWorkout = async (workout: WorkoutLog) => {
    if (!uid) return;
    await toggleWorkoutComplete(uid, workout.id, !workout.completed);
  };

  const handleToggleMeal = async (meal: MealLog) => {
    if (!uid) return;
    await toggleMealComplete(uid, meal.id, !meal.completed);
  };

  const handleAddWaterToday = async (deltaMl: number) => {
    if (!uid) return;
    const existing = checkInsByDate[todayKey];
    const next = Math.max(0, (existing?.waterMl ?? 0) + deltaMl);
    await upsertWaterForDate(uid, todayKey, existing, next);
  };

  const handleAdjustWater = async (dateKey: string, nextMl: number) => {
    if (!uid) return;
    await upsertWaterForDate(uid, dateKey, checkInsByDate[dateKey], nextMl);
  };

  const handleSubmitCheckIn = async (energy: number, note: string) => {
    if (!uid) return;
    const existing = checkInsByDate[todayKey];
    const prevTier = getStatusTierForStreak(liveStreak);

    const simulated = {
      ...checkInsByDate,
      [todayKey]: {
        ...(existing ?? {
          id: todayKey,
          ownerId: uid,
          date: todayKey,
          waterMl: 0,
          completedTaskIds: [],
        }),
        checkedIn: true,
        energy,
        note,
        statusTier: prevTier.id,
      },
    };
    const nextStreak = computeCheckInStreak(simulated, todayKey);
    const nextTier = getStatusTierForStreak(nextStreak);
    const totalCheckIns = Object.values(simulated).filter((c) => c.checkedIn).length;
    const longestStreak = Math.max(profile?.longestStreak ?? 0, nextStreak);

    await saveDailyCheckIn(uid, todayKey, existing, {
      checkedIn: true,
      energy,
      note,
      statusTier: nextTier.id,
    });
    await updateUserStreakSummary(uid, {
      currentStreak: nextStreak,
      longestStreak,
      totalCheckIns,
      lastCheckInDate: todayKey,
    });

    if (nextTier.minStreak > prevTier.minStreak) {
      showToast(`Level upgraded to ${nextTier.label} (${nextStreak}d streak).`, 'success');
    } else if (!existing?.checkedIn) {
      showToast(`Checked in · ${nextStreak}-day streak.`);
    } else {
      showToast('Saved for today.', 'info');
    }
  };

  const handleSnoozeReminder = async (reminder: Reminder) => {
    if (!uid) return;
    const target = addMinutes(new Date(), 15);
    const snoozedStr = `${format(target, 'yyyy-MM-dd')} ${format(target, 'HH:mm')}`;
    await markReminderTriggered(uid, reminder.id, '', snoozedStr);
    showToast(`Snoozed "${reminder.title}" until ${format(target, 'h:mm a')}.`, 'info');
  };

  const handleTestReminder = async (reminder: Reminder) => {
    if (!uid) return;
    const nowTime = getCurrentTimeHHmm();
    await createNotificationItem(uid, {
      reminderId: reminder.id,
      title: reminder.title,
      body: `Test alert for ${REMINDER_SECTION_LABELS[reminder.section].toLowerCase()}.`,
      section: reminder.section,
      date: todayKey,
      time: nowTime,
    });
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(`Cadence · ${reminder.title}`, {
          body: `Reminder (${REMINDER_SECTION_LABELS[reminder.section]})`,
        });
      } catch {
        // ignore
      }
    }
    showToast(`Sent alert for "${reminder.title}".`, 'info');
  };

  const handleMarkAllRead = async () => {
    if (!uid) return;
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(unread.map((n) => markNotificationRead(uid, n.id, true)));
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-6 flex items-center justify-between border-b border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveNav('dashboard');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-white whitespace-nowrap cursor-pointer"
        >
          <span className="w-2 h-2 rounded-full bg-white" aria-hidden="true" />
          Cadence
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-[#A0A0A0] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.6} />
        </button>
      </div>

      {/* Consistency summary */}
      <div className="px-6 py-5 border-b border-white/[0.08]">
        <div className="flex items-baseline justify-between font-mono text-[11px]">
          <span className="text-[#A0A0A0] uppercase tracking-[0.1em]">{tierInfo.current.label}</span>
          <span className="text-white font-medium tabular-nums">{liveStreak}d</span>
        </div>
        <div className="h-[4px] mn-progress-track mt-2.5">
          <div className="h-full mn-progress-fill" style={{ width: `${tierInfo.progressPercent}%` }} />
        </div>
      </div>

      {/* Primary navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveNav(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#1D1D1D] text-white font-medium border border-white/[0.08]'
                  : 'text-[#A0A0A0] hover:text-white hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#6F6F6F]'}`}
                  strokeWidth={1.6}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'reminders' && unreadCount > 0 && (
                <span className="font-mono text-[10px] font-medium text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom user profile & install */}
      <div className="p-3 border-t border-white/[0.08] shrink-0 space-y-2.5">
        <PWAInstallButton />
        <div className="flex items-center gap-2 px-1 py-1">
          <button
            type="button"
            onClick={() => {
              setActiveNav('profile');
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-3 flex-1 min-w-0 text-left px-2 py-1.5 rounded-xl hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            {safeHttpsUrl(user.photoURL) ? (
              <img
                src={safeHttpsUrl(user.photoURL)}
                alt={user.displayName || 'User avatar'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/15 grayscale-[30%]"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#1D1D1D] border border-white/15 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-white truncate">
                {profile?.displayName || user.displayName || 'Member'}
              </p>
              <p className="font-mono text-[10px] text-[#6F6F6F] truncate">{user.email}</p>
            </div>
          </button>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 rounded-lg text-[#6F6F6F] hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#050505] text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 bg-[#0B0B0B] border-r border-white/[0.08] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-black/75 backdrop-blur-[2px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-[260px] max-w-[85vw] h-full bg-[#0B0B0B] border-r border-white/[0.08]"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 min-h-16 pt-[env(safe-area-inset-top)] px-5 lg:px-10 bg-[#050505]/92 backdrop-blur-md border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-white cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" strokeWidth={1.6} />
            </button>
            <div className="flex items-baseline gap-3 min-w-0">
              <h1 className="text-lg font-semibold tracking-tight text-white truncate whitespace-nowrap">
                {activeNavLabel}
              </h1>
              <span className="hidden md:inline font-mono text-[11px] text-[#6F6F6F] tabular-nums whitespace-nowrap">
                {formatReadableDate(todayKey)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Open notifications"
                className="relative p-2 rounded-xl text-[#A0A0A0] hover:text-white hover:bg-[#171717] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" strokeWidth={1.6} />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-white" />
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] z-50 bg-[#171717] border border-white/[0.1] rounded-[20px] overflow-hidden shadow-2xl">
                    <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-medium text-[#A0A0A0] hover:text-white cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-[#6F6F6F]">
                        You are all caught up.
                      </div>
                    ) : (
                      <ul className="divide-y divide-white/[0.07] max-h-72 overflow-y-auto">
                        {notifications.slice(0, 6).map((n) => (
                          <li
                            key={n.id}
                            className={`px-4 py-3 flex items-start justify-between gap-2 ${
                              n.read ? 'opacity-55' : 'bg-white/[0.03]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-white truncate">{n.title}</p>
                              <p className="text-[11px] text-[#A0A0A0] mt-0.5 line-clamp-2">{n.body}</p>
                              <p className="text-[10px] font-mono text-[#6F6F6F] mt-1 tabular-nums">
                                {formatTime12h(n.time)}
                              </p>
                            </div>
                            {!n.read && uid && (
                              <button
                                type="button"
                                onClick={() => markNotificationRead(uid, n.id, true)}
                                aria-label="Mark read"
                                className="p-1 text-white hover:bg-white/10 rounded cursor-pointer shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" strokeWidth={1.8} />
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveNav('reminders');
                        setNotifOpen(false);
                      }}
                      className="w-full py-3 text-center text-xs font-medium text-[#A0A0A0] hover:text-white border-t border-white/[0.08] hover:bg-white/[0.04] cursor-pointer"
                    >
                      Manage reminders
                    </button>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                openQuickAdd(
                  activeNav === 'gym'
                    ? 'gym'
                    : activeNav === 'meals'
                      ? 'meal'
                      : activeNav === 'reminders'
                        ? 'reminder'
                        : 'task'
                )
              }
              className="mn-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              <span className="hidden sm:inline">Add</span>
            </button>
          </div>
        </header>

        <main
          key={activeNav}
          className="flex-1 w-full max-w-[1140px] mx-auto px-5 lg:px-10 py-6 lg:py-9 mn-page-enter"
        >
          {activeNav === 'dashboard' && (
            <DashboardView
              profile={profile}
              tasks={tasks}
              workouts={workouts}
              meals={meals}
              checkInsByDate={checkInsByDate}
              dailyNote={dailyNotesByDate[todayKey]}
              liveStreak={liveStreak}
              loading={loading}
              onNavigate={setActiveNav}
              onAddWater={handleAddWaterToday}
              onSubmitCheckIn={handleSubmitCheckIn}
              onSaveDailyNote={async (dateKey, existing, draft) => {
                if (!uid) return;
                await saveDailyNote(uid, dateKey, existing, draft);
              }}
            />
          )}

          {activeNav === 'tasks' && (
            <TasksView
              tasks={tasks}
              checkInsByDate={checkInsByDate}
              onToggleTask={handleToggleTask}
              onCreateTask={async (input) => {
                if (!uid) return;
                await createTask(uid, input);
                showToast('Task added.');
              }}
              onUpdateTask={async (taskId, input) => {
                if (!uid) return;
                await updateTaskDetails(uid, taskId, input);
                showToast('Task updated.', 'info');
              }}
              onDeleteTask={async (taskId) => {
                if (!uid) return;
                await removeTask(uid, taskId);
                showToast('Task removed.', 'info');
              }}
            />
          )}

          {activeNav === 'gym' && (
            <GymView
              workouts={workouts}
              onCreateWorkout={async (input) => {
                if (!uid) return;
                await createWorkout(uid, input);
                showToast('Workout logged.');
              }}
              onUpdateWorkout={async (w) => {
                if (!uid) return;
                await updateWorkout(uid, w);
                showToast('Workout updated.', 'info');
              }}
              onToggleWorkout={handleToggleWorkout}
              onDeleteWorkout={async (id) => {
                if (!uid) return;
                await removeWorkout(uid, id);
                showToast('Workout removed.', 'info');
              }}
            />
          )}

          {activeNav === 'meals' && (
            <MealsView
              profile={profile}
              meals={meals}
              checkInsByDate={checkInsByDate}
              onCreateMeal={async (input) => {
                if (!uid) return;
                await createMeal(uid, input);
                showToast('Meal added.');
              }}
              onUpdateMeal={async (m) => {
                if (!uid) return;
                await updateMeal(uid, m);
                showToast('Meal updated.', 'info');
              }}
              onToggleMeal={handleToggleMeal}
              onDeleteMeal={async (id) => {
                if (!uid) return;
                await removeMeal(uid, id);
                showToast('Meal removed.', 'info');
              }}
              onAdjustWater={handleAdjustWater}
              onSaveGoals={async (goals) => {
                if (!uid) return;
                await updateUserGoals(uid, goals);
                showToast('Targets updated.');
              }}
            />
          )}

          {activeNav === 'calendar' && (
            <CalendarView
              tasks={tasks}
              workouts={workouts}
              meals={meals}
              checkInsByDate={checkInsByDate}
              onToggleTask={handleToggleTask}
              onToggleWorkout={handleToggleWorkout}
              onToggleMeal={handleToggleMeal}
            />
          )}

          {activeNav === 'reminders' && (
            <RemindersView
              reminders={reminders}
              notifications={notifications}
              onCreateReminder={async (input) => {
                if (!uid) return;
                await createReminder(uid, input);
                showToast('Reminder scheduled.');
              }}
              onUpdateReminder={async (r) => {
                if (!uid) return;
                await updateReminder(uid, r);
                showToast('Reminder updated.', 'info');
              }}
              onToggleReminder={async (id, enabled) => {
                if (!uid) return;
                await toggleReminderEnabled(uid, id, enabled);
              }}
              onDeleteReminder={async (id) => {
                if (!uid) return;
                await removeReminder(uid, id);
                showToast('Reminder removed.', 'info');
              }}
              onSnoozeReminder={handleSnoozeReminder}
              onTestReminder={handleTestReminder}
              onMarkNotificationRead={async (id) => {
                if (!uid) return;
                await markNotificationRead(uid, id, true);
              }}
              onMarkAllRead={handleMarkAllRead}
              onDeleteNotification={async (id) => {
                if (!uid) return;
                await removeNotification(uid, id);
              }}
            />
          )}

          {activeNav === 'profile' && (
            <ProfileView
              displayName={profile?.displayName || user.displayName || 'Member'}
              email={user.email || ''}
              photoURL={safeHttpsUrl(user.photoURL)}
              profile={profile}
              tasks={tasks}
              workouts={workouts}
              meals={meals}
              checkInsByDate={checkInsByDate}
              dailyNotesByDate={dailyNotesByDate}
              reminders={reminders}
              notifications={notifications}
              liveStreak={liveStreak}
              onBackToDashboard={() => setActiveNav('dashboard')}
              onDeleteAllData={async () => {
                if (!uid) return;
                const count = await deleteAllUserRoutineData(uid);
                showToast(`Erased ${count} record${count === 1 ? '' : 's'}.`, 'info');
              }}
            />
          )}
        </main>
      </div>

      <QuickAddModal
        key={quickAddKey}
        open={quickAddOpen}
        initialTab={quickAddTab}
        onClose={() => setQuickAddOpen(false)}
        onAddTask={async (input) => {
          if (!uid) return;
          await createTask(uid, input);
          showToast('Task added.');
        }}
        onAddWorkout={async (input) => {
          if (!uid) return;
          await createWorkout(uid, input);
          showToast('Workout logged.');
        }}
        onAddMeal={async (input) => {
          if (!uid) return;
          await createMeal(uid, input);
          showToast('Meal added.');
        }}
        onAddReminder={async (input) => {
          if (!uid) return;
          await createReminder(uid, input);
          showToast('Reminder scheduled.');
        }}
      />

      <OfflineIndicator />

      {toast && (
        <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-4 sm:right-6 z-50 max-w-sm px-4 py-3 border border-white/[0.12] bg-[#1D1D1D] text-xs font-medium text-white rounded-2xl flex items-center gap-2.5 shadow-2xl">
          <Check
            className={`w-3.5 h-3.5 shrink-0 ${toast.tone === 'success' ? 'text-white' : 'text-[#A0A0A0]'}`}
            strokeWidth={2}
          />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthThemeProvider>
        <CadenceWorkspace />
      </AuthThemeProvider>
    </ErrorBoundary>
  );
}
