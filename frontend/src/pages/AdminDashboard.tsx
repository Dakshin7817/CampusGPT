import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import type { AdminOverview, User, UserRole } from '../types';

export const AdminDashboard: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const { showToast } = useToast();

  const loadData = useCallback(async () => {
    try {
      const [ov, us] = await Promise.all([
        api.get<AdminOverview>('/admin/overview'),
        api.get<User[]>('/admin/users'),
      ]);
      setOverview(ov.data);
      setUsers(us.data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRoleChange = async (userId: number, role: UserRole) => {
    try {
      await api.patch(`/admin/users/${userId}/role`, { role });
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
      showToast('User role updated.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to update role.'));
    }
  };

  return (
    <PortalLayout
      variant="admin"
      title="Administrator Overview"
      headerRight={
        <div className="flex items-center gap-3">
          <Badge variant="tertiary" className="hidden sm:inline-flex">
            Live DB Metrics
          </Badge>
          <Link
            to="/admin/knowledge-base"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-secondary transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Doc</span>
          </Link>
        </div>
      }
    >
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">Registered Users</p>
            <p className="font-display text-display-md text-light-primary mt-1 tabular-nums">
              {overview?.total_users ?? '—'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">Real database count</p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">Indexed Documents</p>
            <p className="font-display text-display-md text-light-secondary mt-1 tabular-nums">
              {overview ? `${overview.indexed_documents} / ${overview.total_documents}` : '—'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Vector: {overview?.vector_backend || '—'}
            </p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">Total Chatbot Queries</p>
            <p className="font-display text-display-md text-light-tertiary mt-1 tabular-nums">
              {overview?.total_queries ?? '—'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {overview ? `${overview.unanswered_queries} unanswered` : '—'}
            </p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">Knowledge Base Status</p>
            <p className="font-headline text-headline-md text-light-success mt-2">
              {overview?.failed_documents ? 'Needs Review' : 'Healthy · Active'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              LLM: {overview?.llm_provider || '—'}
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Popular Questions</h2>
            <div className="divide-y divide-light-outline-variant">
              {overview && overview.popular_questions.length > 0 ? (
                overview.popular_questions.map((pq) => (
                  <div key={pq.question} className="py-3 flex items-center justify-between gap-4">
                    <span className="font-body text-body-md text-light-on-surface truncate">{pq.question}</span>
                    <span className="font-mono text-mono-sm text-light-secondary tabular-nums shrink-0">
                      {pq.count} {pq.count === 1 ? 'query' : 'queries'}
                    </span>
                  </div>
                ))
              ) : (
                <p className="py-4 font-body text-body-sm text-light-on-surface-variant">
                  No real chatbot queries logged yet. Ask CampusGPT in the chat assistant to populate live metrics.
                </p>
              )}
            </div>
          </section>

          <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Recent Activity &amp; Feedback</h2>
            <div className="flex flex-col gap-3">
              {overview?.recent_documents.slice(0, 2).map((doc) => (
                <div key={doc.id} className="p-3.5 rounded bg-light-surface-container-low flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-light-on-surface truncate">{doc.filename}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {doc.department} · {doc.chunk_count} {doc.chunk_count === 1 ? 'chunk' : 'chunks'}
                    </p>
                  </div>
                  <Badge variant={doc.status === 'indexed' ? 'success' : doc.status === 'failed' ? 'error' : 'warning'}>
                    {doc.status}
                  </Badge>
                </div>
              ))}
              <div className="p-3.5 rounded bg-light-surface-container-low flex items-center justify-between gap-3">
                <div>
                  <p className="font-title text-title-md text-light-on-surface">User Feedback Summary</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {overview?.helpful_feedback ?? 0} helpful · {overview?.unhelpful_feedback ?? 0} not helpful
                  </p>
                </div>
                <Link to="/admin/analytics" className="font-label text-label-md text-light-secondary hover:underline shrink-0">
                  View Analytics
                </Link>
              </div>
            </div>
          </section>
        </div>

        <section id="users" className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4 scroll-mt-20">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Role-Based Access Directory</h2>
            <span className="font-label text-label-md text-light-outline">Student · Faculty · Administrator</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant">User</th>
                  <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant">Email</th>
                  <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant">Department</th>
                  <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant">Role</th>
                  <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-title text-title-md text-light-on-surface">{u.full_name}</td>
                    <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface-variant">{u.email}</td>
                    <td className="px-4 py-3 font-body text-body-sm text-light-on-surface-variant">
                      {u.department || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        disabled={u.id === currentUser?.id}
                        title={u.id === currentUser?.id ? 'Cannot change your own admin role' : 'Change role'}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                        className="px-2 py-1 rounded border border-light-outline-variant text-label-sm bg-light-surface disabled:opacity-60"
                      >
                        <option value="student">student</option>
                        <option value="faculty">faculty</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.is_active ? 'success' : 'error'}>
                        {u.is_active ? 'Active' : 'Disabled'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </PortalLayout>
  );
};
