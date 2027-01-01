import { useState } from 'react';
import {
  BellRing,
  Check,
  Clock,
  Edit3,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  DAY_SHORT_LABELS,
  REMINDER_SECTION_LABELS,
  VALIDATION_LIMITS,
  type NotificationItem,
  type Reminder,
  type ReminderSection,
} from '../types/cadence';
import { formatReadableDate, formatTime12h } from '../lib/streaks';

interface RemindersViewProps {
  reminders: Reminder[];
  notifications: NotificationItem[];
  onCreateReminder: (input: {
    title: string;
    section: ReminderSection;
    time: string;
    days: number[];
  }) => Promise<void>;
  onUpdateReminder: (
    reminder: Pick<Reminder, 'id' | 'title' | 'section' | 'time' | 'days' | 'enabled'>
  ) => Promise<void>;
  onToggleReminder: (reminderId: string, enabled: boolean) => Promise<void>;
  onDeleteReminder: (reminderId: string) => Promise<void>;
  onSnoozeReminder: (reminder: Reminder) => Promise<void>;
  onTestReminder: (reminder: Reminder) => Promise<void>;
  onMarkNotificationRead: (notificationId: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onDeleteNotification: (notificationId: string) => Promise<void>;
}

export function RemindersView({
  reminders,
  notifications,
  onCreateReminder,
  onUpdateReminder,
  onToggleReminder,
  onDeleteReminder,
  onSnoozeReminder,
  onTestReminder,
  onMarkNotificationRead,
  onMarkAllRead,
  onDeleteNotification,
}: RemindersViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [title, setTitle] = useState('');
  const [section, setSection] = useState<ReminderSection>('checkin');
  const [time, setTime] = useState('21:00');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [permissionState, setPermissionState] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const requestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPermissionState(result);
    } catch {
      setPermissionState('denied');
    }
  };

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setSection('checkin');
    setTime('20:30');
    setDays([0, 1, 2, 3, 4, 5, 6]);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (r: Reminder) => {
    setEditing(r);
    setTitle(r.title);
    setSection(r.section);
    setTime(r.time);
    setDays(r.days);
    setFormError('');
    setFormOpen(true);
  };

  const toggleDay = (dayIdx: number) => {
    setDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a reminder title.');
      return;
    }
    if (days.length === 0) {
      setFormError('Select at least one day.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      if (editing) {
        await onUpdateReminder({
          id: editing.id,
          title,
          section,
          time,
          days,
          enabled: editing.enabled,
        });
      } else {
        await onCreateReminder({ title, section, time, days });
      }
      setFormOpen(false);
    } catch {
      setFormError('Could not save reminder.');
    } finally {
      setSaving(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-none">
            Reminders
          </h2>
          <p className="text-xs text-[#A0A0A0] mt-2">
            Schedule calm, recurring nudges for check-ins, workouts, meals, and daily tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="mn-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
          New reminder
        </button>
      </div>

      {/* Browser notification permission bar */}
      {permissionState !== 'unsupported' && permissionState !== 'granted' && (
        <div className="mn-card rounded-[24px] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <BellRing className="w-4 h-4 text-white shrink-0" strokeWidth={1.6} />
            <div>
              <p className="text-sm font-medium text-white">
                Enable desktop alerts
              </p>
              <p className="text-xs text-[#6F6F6F] mt-0.5">
                {permissionState === 'denied'
                  ? 'Browser alerts are blocked. In-app notices remain active.'
                  : 'Receive subtle system notifications when scheduled reminders fire.'}
              </p>
            </div>
          </div>
          {permissionState === 'default' && (
            <button
              type="button"
              onClick={requestBrowserNotifications}
              className="mn-btn-secondary px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Allow alerts
            </button>
          )}
        </div>
      )}

      {/* Add / Edit reminder form */}
      {formOpen && (
        <div className="mn-card rounded-[26px] p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-white">
              {editing ? 'Edit reminder' : 'Create reminder'}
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
              <div className="md:col-span-6">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  maxLength={VALIDATION_LIMITS.titleMax}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Log dinner & hydration"
                  className="mn-input w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Section
                </label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value as ReminderSection)}
                  className="mn-input w-full px-2.5 py-2 text-xs"
                >
                  {Object.entries(REMINDER_SECTION_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-1.5">
                  Time
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mn-input w-full px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] mb-2">
                Repeat on
              </span>
              <div className="flex flex-wrap gap-2">
                {DAY_SHORT_LABELS.map((label, idx) => {
                  const active = days.includes(idx);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={`px-3 py-1.5 rounded-full font-mono text-[11px] border transition-colors cursor-pointer ${
                        active
                          ? 'bg-white border-white text-[#050505] font-medium'
                          : 'border-white/10 text-[#6F6F6F] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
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
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Add reminder'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Scheduled Reminders */}
        <section className="lg:col-span-7 mn-card rounded-[26px] p-6 sm:p-7">
          <div className="pb-4 border-b border-white/[0.08] flex items-baseline justify-between">
            <h3 className="text-xl font-semibold tracking-tight text-white">
              Scheduled
            </h3>
            <span className="font-mono text-[11px] text-[#6F6F6F] tabular-nums">
              {reminders.filter((r) => r.enabled).length} active
            </span>
          </div>

          {reminders.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm text-[#A0A0A0]">No reminders configured yet.</p>
              <button
                type="button"
                onClick={openCreate}
                className="mn-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.7} />
                Add first reminder
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {reminders.map((r) => (
                <li
                  key={r.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={r.enabled}
                      aria-label={`Toggle ${r.title}`}
                      onClick={() => onToggleReminder(r.id, !r.enabled)}
                      className={`mt-0.5 w-9 h-5 rounded-full transition-colors p-[2px] shrink-0 cursor-pointer border ${
                        r.enabled
                          ? 'bg-white border-white'
                          : 'bg-[#0B0B0B] border-white/15'
                      }`}
                    >
                      <span
                        className={`block w-3.5 h-3.5 rounded-full transition-transform ${
                          r.enabled
                            ? 'translate-x-4 bg-[#050505]'
                            : 'translate-x-0 bg-[#6F6F6F]'
                        }`}
                      />
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          r.enabled ? 'text-white' : 'text-[#6F6F6F]'
                        }`}
                      >
                        {r.title}
                      </p>
                      <p className="font-mono text-[11px] text-[#6F6F6F] mt-0.5 tabular-nums">
                        {formatTime12h(r.time)} · {REMINDER_SECTION_LABELS[r.section]} ·{' '}
                        {r.days.length === 7
                          ? 'Every day'
                          : r.days.map((d) => DAY_SHORT_LABELS[d]).join(', ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => onSnoozeReminder(r)}
                      title="Snooze 15 minutes"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[11px] text-[#A0A0A0] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
                    >
                      <Clock className="w-3 h-3" strokeWidth={1.6} />
                      15m
                    </button>
                    <button
                      type="button"
                      onClick={() => onTestReminder(r)}
                      title="Send alert now"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[11px] text-[#A0A0A0] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
                    >
                      <Send className="w-3 h-3" strokeWidth={1.6} />
                      Test
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      aria-label="Edit reminder"
                      className="p-1.5 rounded-full text-[#6F6F6F] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReminder(r.id)}
                      aria-label="Delete reminder"
                      className="p-1.5 rounded-full text-[#6F6F6F] hover:text-white hover:bg-[#1D1D1D] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Delivered Notification Inbox */}
        <section className="lg:col-span-5 mn-card rounded-[26px] p-6 sm:p-7">
          <div className="pb-4 border-b border-white/[0.08] flex items-baseline justify-between gap-2">
            <h3 className="text-xl font-semibold tracking-tight text-white">
              Recent alerts
            </h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="font-mono text-[11px] text-white hover:text-[#A0A0A0] cursor-pointer whitespace-nowrap"
              >
                Mark read ({unreadCount})
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="py-12 text-xs text-[#6F6F6F]">
              Triggered reminders will appear here.
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06] max-h-[460px] overflow-y-auto">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={`py-4 flex items-start justify-between gap-3 ${
                    n.read ? 'opacity-60' : 'bg-[#1D1D1D] px-4 -mx-4 rounded-[16px] my-1'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{n.title}</p>
                    <p className="text-xs text-[#A0A0A0] mt-0.5 leading-relaxed">
                      {n.body}
                    </p>
                    <p className="font-mono text-[10px] text-[#6F6F6F] mt-1.5 tabular-nums">
                      {formatReadableDate(n.date)} · {formatTime12h(n.time)} ·{' '}
                      {REMINDER_SECTION_LABELS[n.section]}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => onMarkNotificationRead(n.id)}
                        aria-label="Mark as read"
                        className="p-1.5 rounded-full text-white hover:bg-white/10 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteNotification(n.id)}
                      aria-label="Dismiss notification"
                      className="p-1.5 rounded-full text-[#6F6F6F] hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
