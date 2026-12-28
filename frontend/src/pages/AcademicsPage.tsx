import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { api } from '../lib/api';
import type { CourseItem, ScheduleItem } from '../types';

export const AcademicsPage: React.FC = () => {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [timetable, setTimetable] = useState<ScheduleItem[]>([]);
  const [exams, setExams] = useState<ScheduleItem[]>([]);
  const [calendar, setCalendar] = useState<ScheduleItem[]>([]);
  const [overview, setOverview] = useState<{
    department: string;
    semester: string;
    total_credits: number;
    avg_attendance_pct: number;
    course_count: number;
  } | null>(null);

  useEffect(() => {
    Promise.all([
      api.get('/academics/overview').catch(() => ({ data: null })),
      api.get<CourseItem[]>('/academics/courses').catch(() => ({ data: [] })),
      api.get<ScheduleItem[]>('/academics/timetable').catch(() => ({ data: [] })),
      api.get<ScheduleItem[]>('/academics/exams').catch(() => ({ data: [] })),
      api.get<ScheduleItem[]>('/academics/calendar').catch(() => ({ data: [] })),
    ]).then(([ov, c, t, e, cal]) => {
      if (ov.data) setOverview(ov.data);
      setCourses(c.data);
      setTimetable(t.data);
      setExams(e.data);
      setCalendar(cal.data);
    });
  }, []);

  const codeColors = [
    'bg-light-primary-container text-light-on-primary-container',
    'bg-light-secondary-container text-light-on-secondary-container',
    'bg-light-tertiary-container text-light-on-tertiary-container',
  ];

  return (
    <PortalLayout
      variant="student"
      title="Academic Information"
      headerRight={
        <Link
          to="/chat?q=Show%20my%20class%20and%20examination%20timetable"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-secondary transition-colors"
        >
          <Bot className="w-4 h-4" />
          <span>Ask About Courses</span>
        </Link>
      }
    >
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
        <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">Department</p>
            <p className="font-headline text-headline-sm text-light-primary mt-1">
              {overview?.department || 'Computer Science'}
            </p>
            <p className="font-body text-body-sm text-light-outline mt-1">Engineering Block C</p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">Current Semester</p>
            <p className="font-headline text-headline-sm text-light-primary mt-1">
              {overview?.semester || 'Semester 5'}
            </p>
            <p className="font-body text-body-sm text-light-outline mt-1">
              {overview?.total_credits ?? 0} Enrolled Credits
            </p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">Enrolled Courses</p>
            <p className="font-headline text-headline-sm text-light-secondary mt-1 tabular-nums">
              {overview?.course_count ?? courses.length}
            </p>
            <p className="font-body text-body-sm text-light-success mt-1">Active Term</p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-md text-light-on-surface-variant">Avg. Attendance</p>
            <p className="font-headline text-headline-sm text-light-primary mt-1 tabular-nums">
              {overview ? `${overview.avg_attendance_pct.toFixed(1)}%` : '—'}
            </p>
            <p className="font-body text-body-sm text-light-outline mt-1">Min. 75% required</p>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-headline-md text-light-on-surface">Enrolled Courses &amp; Subject Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {courses.map((c, idx) => (
              <article
                key={c.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className={`font-mono text-mono-sm px-2 py-0.5 rounded ${codeColors[idx % codeColors.length]}`}>
                    {c.code}
                  </span>
                  <span className="font-label text-label-sm text-light-outline">{c.credits} Credits</span>
                </div>
                <h3 className="font-title text-title-lg text-light-on-surface">{c.name}</h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {c.instructor} · {c.description}
                </p>
                <p className="font-label text-label-md text-light-success">
                  Attendance: {c.attendance_pct}%
                </p>
              </article>
            ))}
          </div>
        </section>

        <section id="timetable" className="flex flex-col gap-4 scroll-mt-20">
          <h2 className="font-headline text-headline-md text-light-on-surface">Weekly Class Timetable</h2>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">Day</th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">Course</th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">Time</th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {timetable.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-title text-title-md text-light-on-surface">{row.day_or_date}</td>
                    <td className="px-4 py-3 font-body text-body-md text-light-on-surface">
                      {row.course_code ? `${row.course_code} ` : ''}
                      {row.title}
                    </td>
                    <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {row.time_range}
                    </td>
                    <td className="px-4 py-3 font-body text-body-md text-light-on-surface-variant">
                      {row.location}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Examination Timetable</h2>
            <div className="divide-y divide-light-outline-variant">
              {exams.map((ex) => (
                <div key={ex.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-title text-title-md text-light-on-surface">
                      {ex.course_code ? `${ex.course_code} ` : ''}
                      {ex.title}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{ex.location}</p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-mono-sm text-light-primary tabular-nums block">
                      {ex.day_or_date}
                    </span>
                    <span className="font-body text-body-sm text-light-outline">{ex.time_range}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Academic Calendar Highlights</h2>
            <div className="divide-y divide-light-outline-variant">
              {calendar.map((cal) => (
                <div key={cal.id} className="py-3 flex items-center justify-between gap-4">
                  <span className="font-body text-body-md text-light-on-surface">{cal.title}</span>
                  <Badge variant={cal.status === 'Event' ? 'tertiary' : 'secondary'}>
                    {cal.day_or_date}
                  </Badge>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </PortalLayout>
  );
};
