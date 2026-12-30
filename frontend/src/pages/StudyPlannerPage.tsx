import React, { useEffect, useState } from 'react';
import { CalendarClock, Loader2, Printer, Sparkles, Timer } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { TiltCard } from '../components/TiltCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';

interface CountdownItem {
  id: number;
  course_code: string | null;
  title: string;
  date_label: string;
  time_range: string;
  location: string;
  days_left: number | null;
}

interface StudyPlan {
  summary: string;
  priority_focus: string[];
  days: {
    day: string;
    theme: string;
    total_hours: number;
    blocks: { time: string; subject: string; task: string; tip: string }[];
  }[];
}

export const StudyPlannerPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [countdowns, setCountdowns] = useState<CountdownItem[]>([]);
  const [hoursPerDay, setHoursPerDay] = useState(4);
  const [days, setDays] = useState(5);
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get<CountdownItem[]>('/creative/countdowns').then(({ data }) => setCountdowns(data)).catch(() => {});
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post<StudyPlan>('/creative/study-plan', {
        hours_per_day: Number(hoursPerDay),
        days: Number(days),
      });
      setPlan(data);
      showToast('Personalized AI study schedule ready!');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not generate study plan.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PortalLayout
      variant={user?.role === 'admin' ? 'admin' : 'student'}
      title="AI Study Planner & Exam Countdowns"
      headerRight={<Badge variant="secondary">Synced with Exams &amp; Attendance</Badge>}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
        {/* Live Exam Countdowns */}
        <section className="flex flex-col gap-3">
          <h2 className="font-headline text-headline-sm text-light-on-surface flex items-center gap-2">
            <Timer className="w-5 h-5 text-light-secondary" />
            Upcoming Exam Countdowns
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {countdowns.map((ex) => {
              const urgent = ex.days_left !== null && ex.days_left <= 10;
              return (
                <TiltCard
                  key={ex.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4"
                >
                  <article className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm font-bold text-light-secondary">
                        {ex.course_code || 'EXAM'}
                      </span>
                      <Badge variant={urgent ? 'error' : 'primary'}>
                        {ex.days_left === null
                          ? 'Scheduled'
                          : ex.days_left < 0
                          ? 'Completed'
                          : ex.days_left === 0
                          ? 'TODAY!'
                          : `${ex.days_left} days left`}
                      </Badge>
                    </div>
                    <p className="font-title text-title-md text-light-on-surface">{ex.title}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {ex.date_label} · {ex.time_range}
                    </p>
                    <p className="font-body text-body-sm text-light-outline truncate">{ex.location}</p>
                  </article>
                </TiltCard>
              );
            })}
          </div>
        </section>

        {/* Generator Form */}
        <form
          onSubmit={handleGenerate}
          className="bg-light-primary text-light-on-primary rounded-xl p-6 shadow-md flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div className="flex-1">
            <h3 className="font-headline text-headline-sm">Build My Personalized AI Study Plan</h3>
            <p className="font-body text-body-md opacity-90 mt-1">
              Gemini reads your real upcoming exams, low-attendance subjects (&lt;75%), and pending tasks to craft a day-by-day plan.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-label-sm opacity-90">Hours / Day</label>
              <input
                type="number"
                min={1}
                max={12}
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(Number(e.target.value))}
                className="w-20 px-3 py-2 rounded-md text-slate-900 font-semibold"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-label-sm opacity-90">Days</label>
              <input
                type="number"
                min={2}
                max={14}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="w-20 px-3 py-2 rounded-md text-slate-900 font-semibold"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-white text-indigo-900 font-label text-label-lg shadow disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? 'Planning...' : 'Generate Plan'}</span>
            </button>
          </div>
        </form>

        {/* Plan Output */}
        {plan && (
          <section className="flex flex-col gap-4">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div>
                <p className="font-body text-body-md text-light-on-surface">{plan.summary}</p>
                {plan.priority_focus && plan.priority_focus.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <span className="font-label text-label-sm text-light-outline mr-1">Priority Focus:</span>
                    {plan.priority_focus.map((p, i) => (
                      <Badge key={i} variant="warning">{p}</Badge>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant text-light-on-surface font-label text-label-sm"
              >
                <Printer className="w-4 h-4" /> Print / PDF
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {plan.days.map((d, idx) => (
                <article
                  key={idx}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="w-5 h-5 text-light-secondary" />
                      <h4 className="font-headline text-headline-sm text-light-on-surface">
                        {d.day} · {d.theme}
                      </h4>
                    </div>
                    <Badge variant="tertiary">{d.total_hours}h</Badge>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {d.blocks.map((b, bi) => (
                      <div key={bi} className="p-3 rounded-lg bg-light-surface-container-low/70 flex flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-mono-sm text-light-secondary font-semibold">{b.time}</span>
                          <Badge variant="secondary">{b.subject}</Badge>
                        </div>
                        <p className="font-title text-title-sm text-light-on-surface mt-0.5">{b.task}</p>
                        <p className="font-body text-body-sm text-light-on-surface-variant italic">Tip: {b.tip}</p>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </PortalLayout>
  );
};
