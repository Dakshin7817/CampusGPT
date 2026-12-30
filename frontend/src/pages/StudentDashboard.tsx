import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bot,
  Bus,
  Clock,
  FileText,
  MessageCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { AttendanceRing } from '../components/AttendanceRing';
import { Badge } from '../components/Badge';
import { TiltCard } from '../components/TiltCard';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { AnnouncementItem, Conversation, MyAttendance, ScheduleItem } from '../types';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [askInput, setAskInput] = useState('');
  const [classes, setClasses] = useState<ScheduleItem[]>([]);
  const [deadlines, setDeadlines] = useState<ScheduleItem[]>([]);
  const [notices, setNotices] = useState<AnnouncementItem[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [attendance, setAttendance] = useState<MyAttendance | null>(null);

  useEffect(() => {
    Promise.all([
      api.get<ScheduleItem[]>('/academics/timetable').catch(() => ({ data: [] })),
      api.get<ScheduleItem[]>('/academics/deadlines').catch(() => ({ data: [] })),
      api.get<AnnouncementItem[]>('/announcements?is_event=false&limit=2').catch(() => ({ data: [] })),
      api.get<Conversation[]>('/chat/conversations').catch(() => ({ data: [] })),
      user?.role === 'student'
        ? api.get<MyAttendance>('/attendance/my').catch(() => ({ data: null }))
        : Promise.resolve({ data: null }),
    ]).then(([t, d, n, c, a]) => {
      setClasses(t.data.slice(0, 3));
      setDeadlines(d.data.slice(0, 3));
      setNotices(n.data.slice(0, 2));
      setConversations(c.data.slice(0, 3));
      setAttendance(a.data);
    });
  }, [user?.role]);

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const q = askInput.trim();
    navigate(q ? `/chat?q=${encodeURIComponent(q)}` : '/chat');
  };

  return (
    <PortalLayout
      variant="student"
      title={user?.role === 'faculty' ? 'Faculty Dashboard' : 'Student Dashboard'}
      headerRight={
        <Badge variant="secondary" className="hidden sm:inline-flex">
          Live Backend Connected
        </Badge>
      }
    >
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
        {/* Welcome Banner */}
        <section className="bg-light-primary text-light-on-primary rounded-lg p-6 sm:p-8 shadow-sm flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-headline-lg">
                Welcome back, {user?.full_name?.split(' ')[0] || 'Scholar'}
              </h2>
              <p className="font-body text-body-md text-light-inverse-primary mt-1">
                {user?.department || 'Computer Science'}
                {user?.semester ? ` · ${user.semester}` : ''} · CampusGPT RAG Assistant Ready
              </p>
            </div>
            <Link
              to="/chat"
              className="self-start inline-flex items-center gap-2 px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-lg hover:opacity-95 transition-opacity"
            >
              <Sparkles className="w-4 h-4" />
              <span>Open Full AI Chat</span>
            </Link>
          </div>

          <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-light-outline pointer-events-none" />
              <input
                type="text"
                value={askInput}
                onChange={(e) => setAskInput(e.target.value)}
                placeholder="Ask CampusGPT about today's classes, exam dates, or library hours..."
                className="w-full pl-11 pr-4 py-3 rounded bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline font-body text-body-md border-0 focus:ring-2 focus:ring-light-secondary focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-3 rounded bg-light-tertiary text-light-on-tertiary font-label text-label-lg hover:opacity-95 transition-opacity"
            >
              Ask AI
            </button>
          </form>
        </section>

        {/* Quick Actions */}
        <section aria-label="Quick Actions" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/chat"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm hover:border-light-secondary transition-colors flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <p className="font-title text-title-md text-light-on-surface">Ask CampusGPT</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">Cited RAG Q&amp;A</p>
            </div>
          </Link>
          <Link
            to="/academics#timetable"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm hover:border-light-secondary transition-colors flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="font-title text-title-md text-light-on-surface">Class Timetable</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {classes.length} upcoming shown
              </p>
            </div>
          </Link>
          <Link
            to="/documents"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm hover:border-light-secondary transition-colors flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="font-title text-title-md text-light-on-surface">Official Docs</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">Syllabus &amp; Rules</p>
            </div>
          </Link>
          <Link
            to="/resources"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm hover:border-light-secondary transition-colors flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded bg-light-success-container text-light-on-success-container flex items-center justify-center shrink-0">
              <Bus className="w-5 h-5" />
            </div>
            <div>
              <p className="font-title text-title-md text-light-on-surface">Campus Hubs</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">Library &amp; Transit</p>
            </div>
          </Link>
        </section>

        {/* Subject-wise Circular Attendance Rings (Student Portal) */}
        {user?.role === 'student' && attendance && attendance.subjects.length > 0 && (
          <section
            aria-label="Subject Attendance Percentages"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  My Attendance by Subject
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Live faculty-marked attendance · Overall: <strong>{attendance.overall_pct}%</strong> ({attendance.total_attended}/{attendance.total_classes})
                </p>
              </div>
              <Link
                to="/attendance"
                className="font-label text-label-md text-light-secondary hover:underline"
              >
                Full tracker &amp; calculator →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {attendance.subjects.map((sub) => (
                <TiltCard
                  key={sub.course_id}
                  className="rounded-xl bg-light-surface-container-low/60 border border-light-outline-variant"
                >
                  <Link
                    to="/attendance"
                    className="flex flex-col items-center text-center gap-2.5 p-4 h-full"
                  >
                    <AttendanceRing
                      percent={sub.pct}
                      size={86}
                      strokeWidth={8}
                      label={sub.eligible ? 'OK' : 'LOW'}
                    />
                    <div className="min-w-0 w-full">
                      <p className="font-mono text-mono-sm font-bold text-light-secondary">{sub.code}</p>
                      <p className="font-title text-title-sm text-light-on-surface truncate">{sub.name}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {sub.attended}/{sub.total} classes
                      </p>
                    </div>
                  </Link>
                </TiltCard>
              ))}
            </div>
          </section>
        )}

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-sm text-light-on-surface">Upcoming Classes</h3>
              <Link to="/academics" className="font-label text-label-md text-light-secondary hover:underline">
                Full timetable
              </Link>
            </div>
            <div className="divide-y divide-light-outline-variant">
              {classes.map((cls, idx) => (
                <div key={cls.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-title text-title-md text-light-on-surface">
                      {cls.course_code ? `${cls.course_code} · ` : ''}
                      {cls.title}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {cls.day_or_date} · {cls.location}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {idx === 0 && <Badge variant="success">Next up</Badge>}
                    <span className="font-mono text-mono-sm text-light-primary bg-light-primary-container px-2.5 py-1 rounded tabular-nums">
                      {cls.time_range}
                    </span>
                  </div>
                </div>
              ))}
              {classes.length === 0 && (
                <p className="py-4 font-body text-body-sm text-light-on-surface-variant">
                  No scheduled classes loaded.
                </p>
              )}
            </div>
          </section>

          <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-sm text-light-on-surface">Academic Deadlines</h3>
              <Link to="/academics" className="font-label text-label-md text-light-secondary hover:underline">
                View all
              </Link>
            </div>
            <div className="flex flex-col gap-3">
              {deadlines.map((dl) => (
                <div
                  key={dl.id}
                  className="p-3.5 rounded bg-light-surface-container-low flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-title text-title-md text-light-on-surface">{dl.title}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {dl.course_code ? `${dl.course_code} · ` : ''}
                      {dl.location}
                    </p>
                  </div>
                  <Badge variant={dl.status === 'Completed' ? 'success' : 'warning'}>
                    {dl.status === 'Completed' ? 'Completed' : dl.day_or_date}
                  </Badge>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-sm text-light-on-surface">Important Announcements</h3>
              <Link to="/announcements" className="font-label text-label-md text-light-secondary hover:underline">
                All notices
              </Link>
            </div>
            <div className="flex flex-col gap-3">
              {notices.length > 0 ? (
                notices.map((n) => (
                  <div key={n.id} className="p-4 rounded border border-light-outline-variant flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <Badge variant={n.priority === 'important' ? 'error' : 'secondary'}>
                        {n.priority === 'important' ? 'Important' : n.category}
                      </Badge>
                      <span className="font-body text-body-sm text-light-outline">
                        {new Date(n.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="font-title text-title-md text-light-on-surface">{n.title}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{n.body}</p>
                  </div>
                ))
              ) : (
                <p className="py-4 font-body text-body-sm text-light-on-surface-variant">
                  No official notices posted right now.
                </p>
              )}
            </div>
          </section>

          <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-sm text-light-on-surface">Recent AI Conversations</h3>
              <Link to="/chat" className="font-label text-label-md text-light-secondary hover:underline">
                Resume chat
              </Link>
            </div>
            <div className="flex flex-col gap-2.5">
              {conversations.length > 0 ? (
                conversations.map((conv) => (
                  <Link
                    key={conv.id}
                    to={`/chat?c=${conv.id}`}
                    className="p-3 rounded bg-light-surface-container-low hover:bg-light-secondary-container/40 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MessageCircle className="w-5 h-5 text-light-tertiary shrink-0" />
                      <span className="font-body text-body-md text-light-on-surface truncate">
                        {conv.title}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant shrink-0">
                      {conv.message_count} msgs
                    </span>
                  </Link>
                ))
              ) : (
                <div className="p-4 rounded bg-light-surface-container-low font-body text-body-sm text-light-on-surface-variant">
                  No conversations yet. Ask CampusGPT anything to start your first thread!
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-light-outline-variant">
              <p className="font-label text-label-md text-light-on-surface-variant mb-2">Quick Resource Links</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {['Library', 'Departments', 'Hostel', 'Transport'].map((label) => (
                  <Link
                    key={label}
                    to={`/resources?q=${encodeURIComponent(label)}`}
                    className="px-3 py-2 rounded border border-light-outline-variant text-center font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        </div>
      </main>
    </PortalLayout>
  );
};
