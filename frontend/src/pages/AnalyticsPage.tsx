import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { api } from '../lib/api';
import type { AnalyticsSummary, FeedbackEntry } from '../types';

export const AnalyticsPage: React.FC = () => {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);

  useEffect(() => {
    Promise.all([
      api.get<AnalyticsSummary>('/analytics/summary').catch(() => ({ data: null })),
      api.get<FeedbackEntry[]>('/admin/feedback').catch(() => ({ data: [] })),
    ]).then(([s, f]) => {
      if (s.data) setSummary(s.data);
      setFeedback(f.data);
    });
  }, []);

  const maxTrend = Math.max(1, ...(summary?.trends.map((t) => t.count) || [1]));

  return (
    <PortalLayout
      variant="admin"
      title="Analytics Dashboard"
      headerRight={<Badge variant="secondary" className="hidden sm:inline-flex">Real Usage Metrics</Badge>}
    >
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">Active Users (24h)</p>
            <p className="font-display text-display-md text-light-primary mt-1 tabular-nums">
              {summary?.daily_active_users ?? '—'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">Unique logged users</p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">Total Questions (30d)</p>
            <p className="font-display text-display-md text-light-secondary mt-1 tabular-nums">
              {summary?.total_questions_30d ?? '—'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {summary ? `${summary.avg_questions_per_day} avg / day` : '—'}
            </p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">User Satisfaction</p>
            <p className="font-display text-display-md text-light-success mt-1 tabular-nums">
              {summary?.satisfaction_pct != null ? `${summary.satisfaction_pct}%` : '—'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {summary ? `${summary.total_feedback} rating(s)` : 'No ratings yet'}
            </p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">KB Answer Rate</p>
            <p className="font-display text-display-md text-light-tertiary mt-1 tabular-nums">
              {summary?.answered_rate_pct != null ? `${summary.answered_rate_pct}%` : '—'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {summary?.avg_latency_ms != null ? `${summary.avg_latency_ms}ms avg retrieval` : '—'}
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Conversation Trends (Last 7 Days)
              </h2>
              <span className="font-label text-label-sm text-light-outline">Real SQLite/Postgres Logs</span>
            </div>
            <div className="grid grid-cols-7 gap-3 h-52 pt-4">
              {(summary?.trends || []).map((t) => {
                const heightPct = t.count === 0 ? 4 : Math.max(8, Math.round((t.count / maxTrend) * 100));
                return (
                  <div key={t.label} className="flex flex-col items-center gap-1.5 h-full">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {t.count}
                    </span>
                    <div className="flex-1 w-full flex items-end">
                      <div
                        className={`w-full rounded-t transition-all ${
                          t.count === maxTrend && t.count > 0 ? 'bg-light-tertiary' : 'bg-light-secondary'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {t.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Question Categories</h2>
            <div className="flex flex-col gap-3">
              {summary && summary.categories.length > 0 ? (
                summary.categories.map((cat, idx) => {
                  const barColors = [
                    'bg-light-primary',
                    'bg-light-secondary',
                    'bg-light-tertiary',
                    'bg-light-success',
                  ];
                  return (
                    <div key={cat.category} className="flex flex-col gap-1">
                      <div className="flex justify-between font-body text-body-sm">
                        <span className="capitalize">{cat.category}</span>
                        <span className="font-mono text-mono-sm tabular-nums">{cat.pct}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-light-surface-container-low">
                        <div
                          className={`h-2 rounded-full ${barColors[idx % barColors.length]}`}
                          style={{ width: `${Math.max(4, cat.pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No category usage recorded yet. Real counts appear as users chat.
                </p>
              )}
            </div>
          </section>
        </div>

        <section id="feedback" className="grid grid-cols-1 lg:grid-cols-2 gap-6 scroll-mt-20">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Unanswered Questions Queue
              </h2>
              <Link to="/admin/knowledge-base" className="font-label text-label-md text-light-secondary hover:underline">
                Upload docs
              </Link>
            </div>
            <div className="divide-y divide-light-outline-variant">
              {summary && summary.unanswered.length > 0 ? (
                summary.unanswered.map((u) => (
                  <div key={u.question} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-light-on-surface truncate">
                        "{u.question}"
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Asked {u.count} time(s) · No matching chunk above threshold
                      </p>
                    </div>
                    <Badge variant="warning">Needs Doc</Badge>
                  </div>
                ))
              ) : (
                <p className="py-4 font-body text-body-sm text-light-on-surface-variant">
                  No unanswered questions in queue.
                </p>
              )}
            </div>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Recent User Feedback</h2>
            <div className="divide-y divide-light-outline-variant">
              {feedback.length > 0 ? (
                feedback.slice(0, 6).map((f) => (
                  <div key={f.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-light-on-surface truncate">
                        {f.question || `Message #${f.message_id}`}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {f.user_email} · {new Date(f.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant={f.rating === 'up' ? 'success' : 'error'}>
                      {f.rating === 'up' ? 'Helpful' : 'Not Helpful'}
                    </Badge>
                  </div>
                ))
              ) : (
                <p className="py-4 font-body text-body-sm text-light-on-surface-variant">
                  No feedback submitted yet.
                </p>
              )}
            </div>
          </div>
        </section>
      </main>
    </PortalLayout>
  );
};
