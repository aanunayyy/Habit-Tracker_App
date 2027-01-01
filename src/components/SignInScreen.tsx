import {
  ArrowRight,
  Bell,
  CalendarDays,
  CheckSquare,
  Dumbbell,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuthTheme } from '../context/AuthThemeContext';
import { STATUS_TIERS } from '../types/cadence';

const PILLARS = [
  {
    icon: CheckSquare,
    title: 'Daily tasks',
    desc: 'Track repeating priorities with clean progress and uninterrupted streaks.',
  },
  {
    icon: Dumbbell,
    title: 'Gym activities',
    desc: 'Log sessions with sets, reps, load, duration, and focus.',
  },
  {
    icon: UtensilsCrossed,
    title: 'Meal & hydration',
    desc: 'Keep daily nutrition, calories, protein, and water intake on track.',
  },
  {
    icon: CalendarDays,
    title: 'Weekly progress',
    desc: 'Review daily completion and check-ins across every week.',
  },
  {
    icon: Bell,
    title: 'Reminders',
    desc: 'Schedule quiet recurring alerts with snooze support.',
  },
];

export function SignInScreen() {
  const { signInWithGoogle, signingIn, authError } = useAuthTheme();

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col">
      <header className="w-full max-w-[1160px] mx-auto px-6 md:px-10 h-20 flex items-center justify-between border-b border-white/[0.08]">
        <div className="flex items-center gap-3">
          <span className="w-2 h-2 rounded-full bg-white" aria-hidden="true" />
          <span className="font-display text-xl font-semibold tracking-tight text-white">
            Cadence
          </span>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6F6F6F]">
          Midnight
        </span>
      </header>

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-6 md:px-10 py-14 md:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center mn-page-enter">
        <section className="lg:col-span-6 space-y-7">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A0A0A0]">
            Personal Routine Journal
          </p>

          <h1
            className="font-display text-[42px] sm:text-[52px] font-bold leading-[1.08] tracking-[-0.03em] text-white"
            style={{ textWrap: 'balance' }}
          >
            Less noise. More discipline, every day.
          </h1>

          <p className="text-[15px] leading-[1.65] text-[#A0A0A0] max-w-md">
            A calm monochromatic workspace for your four daily essentials, check-in streak,
            workouts, meals, hydration, and quiet reminders.
          </p>

          <div className="pt-2 space-y-3.5">
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={signingIn}
              className="mn-btn-primary inline-flex items-center gap-3 px-6 py-3.5 text-sm disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1H12v2.9h5.35c-.25 1.35-1.5 3.95-5.35 3.95-3.22 0-5.85-2.66-5.85-5.95s2.63-5.95 5.85-5.95c1.83 0 3.06.78 3.76 1.45l2.56-2.46C16.68 3.51 14.55 2.6 12 2.6 6.81 2.6 2.6 6.81 2.6 12s4.21 9.4 9.4 9.4c5.43 0 9.02-3.82 9.02-9.2 0-.62-.07-1.08-.17-1.1h.5Z"
                />
              </svg>
              <span>{signingIn ? 'Signing in…' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
            </button>

            {authError && <p className="text-xs text-[#A0A0A0]">{authError}</p>}

            <p className="font-mono text-[11px] text-[#6F6F6F]">
              Private account sync · Your data remains strictly yours.
            </p>
          </div>
        </section>

        <section className="lg:col-span-6 space-y-4">
          <div className="mn-card p-6 sm:p-7">
            <ul className="divide-y divide-white/[0.08]">
              {PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="py-4 first:pt-0 last:pb-0 flex items-start gap-4">
                    <div className="w-9 h-9 rounded-xl bg-[#1D1D1D] border border-white/[0.08] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-white" strokeWidth={1.5} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-medium text-white">{item.title}</h2>
                      <p className="text-xs text-[#A0A0A0] mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mn-card px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6F6F6F]">
              Levels
            </span>
            <p className="font-mono text-[11px] text-[#A0A0A0] tabular-nums">
              {STATUS_TIERS.map((tier, idx) => (
                <span key={tier.id}>
                  {tier.label} {tier.minStreak}d+
                  {idx < STATUS_TIERS.length - 1 ? ' · ' : ''}
                </span>
              ))}
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
