import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  Download,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import type { CampusResourceItem, CourseItem, ScheduleItem } from '../types';

type Tab = 'timetable' | 'courses' | 'schedule' | 'resources';
const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const AdminAcademicsPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as Tab) || 'timetable';
  const [tab, setTab] = useState<Tab>(
    ['timetable', 'courses', 'schedule', 'resources'].includes(initialTab) ? initialTab : 'timetable'
  );

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [timetable, setTimetable] = useState<ScheduleItem[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [resources, setResources] = useState<CampusResourceItem[]>([]);

  // Timetable upload state
  const ttFileRef = useRef<HTMLInputElement | null>(null);
  const ttFormRef = useRef<HTMLFormElement | null>(null);
  const [ttFile, setTtFile] = useState<File | null>(null);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [uploadingTt, setUploadingTt] = useState(false);

  // Timetable inline add/edit form
  const [editTtId, setEditTtId] = useState<number | null>(null);
  const [ttCode, setTtCode] = useState('');
  const [ttTitle, setTtTitle] = useState('');
  const [ttDay, setTtDay] = useState('Monday');
  const [ttTime, setTtTime] = useState('');
  const [ttLoc, setTtLoc] = useState('');

  // Course form
  const [editCourseId, setEditCourseId] = useState<number | null>(null);
  const [cCode, setCCode] = useState('');
  const [cName, setCName] = useState('');
  const [cInstructor, setCInstructor] = useState('');
  const [cCredits, setCCredits] = useState(3);
  const [cDept, setCDept] = useState('Computer Science');
  const [cSem, setCSem] = useState('Semester 5');

  // Schedule form (exams / deadlines / calendar)
  const [editSchedId, setEditSchedId] = useState<number | null>(null);
  const [sKind, setSKind] = useState<'class' | 'exam' | 'deadline' | 'calendar'>('exam');
  const [sCode, setSCode] = useState('');
  const [sTitle, setSTitle] = useState('');
  const [sDay, setSDay] = useState('');
  const [sTime, setSTime] = useState('');
  const [sLoc, setSLoc] = useState('');

  // Resource form
  const [editResId, setEditResId] = useState<number | null>(null);
  const [rName, setRName] = useState('');
  const [rCategory, setRCategory] = useState('academic');
  const [rHours, setRHours] = useState('');
  const [rSummary, setRSummary] = useState('');
  const [rDetails, setRDetails] = useState('');
  const [rContact, setRContact] = useState('');

  useEffect(() => {
    const t = searchParams.get('tab') as Tab;
    if (t && ['timetable', 'courses', 'schedule', 'resources'].includes(t)) {
      setTab(t);
    }
  }, [searchParams]);

  const switchTab = (next: Tab) => {
    setTab(next);
    setSearchParams(next === 'timetable' ? { tab: 'timetable' } : {}, { replace: true });
  };

  const loadAll = useCallback(async () => {
    try {
      const [c, tt, ex, dl, cal, res] = await Promise.all([
        api.get<CourseItem[]>('/academics/courses'),
        api.get<ScheduleItem[]>('/academics/timetable'),
        api.get<ScheduleItem[]>('/academics/exams'),
        api.get<ScheduleItem[]>('/academics/deadlines'),
        api.get<ScheduleItem[]>('/academics/calendar'),
        api.get<CampusResourceItem[]>('/academics/resources'),
      ]);
      setCourses(c.data);
      setTimetable(tt.data);
      setSchedules([...tt.data, ...ex.data, ...dl.data, ...cal.data]);
      setResources(res.data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not load academic data.'));
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // -------- Timetable Handlers -------- //
  const downloadSampleCsv = () => {
    const csv = [
      'course_code,title,day,time_range,location',
      'CS-301,Data Structures & Algorithms,Monday,10:30 AM – 11:45 AM,Eng. Hall 204',
      'CS-305,Operating Systems,Tuesday,09:00 AM – 10:15 AM,Lecture Theater 3',
      'MA-204,Probability & Statistics,Wednesday,02:00 PM – 03:15 PM,Math Wing 102',
      'CS-309,Software Engineering,Thursday,11:00 AM – 12:15 PM,Eng. Hall 108',
      'CS-305,Operating Systems Lab,Friday,01:30 PM – 03:00 PM,Systems Lab B2',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'campusgpt_timetable_template.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Sample timetable CSV template downloaded.');
  };

  const handleUploadTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ttFile) {
      showToast('Select a CSV, PDF, DOCX, or TXT timetable file first.');
      return;
    }
    setUploadingTt(true);
    try {
      const fd = new FormData();
      fd.append('file', ttFile);
      fd.append('replace_existing', String(replaceExisting));
      const { data } = await api.post<{ count: number; replaced: boolean }>(
        '/academics/timetable/upload',
        fd,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      setTtFile(null);
      if (ttFileRef.current) ttFileRef.current.value = '';
      showToast(
        `Timetable updated! ${data.count} class(es) ${data.replaced ? 'published' : 'added'} & students/faculty notified.`
      );
      await loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Timetable upload failed.'));
    } finally {
      setUploadingTt(false);
    }
  };

  const resetTtForm = () => {
    setEditTtId(null);
    setTtCode('');
    setTtTitle('');
    setTtDay('Monday');
    setTtTime('');
    setTtLoc('');
  };

  const saveTimetableClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      kind: 'class',
      course_code: ttCode.trim() || null,
      title: ttTitle.trim(),
      day_or_date: ttDay,
      time_range: ttTime.trim(),
      location: ttLoc.trim(),
    };
    try {
      if (editTtId) {
        await api.put(`/academics/schedule/${editTtId}`, payload);
        showToast('Class updated in weekly timetable.');
      } else {
        await api.post('/academics/schedule', payload);
        showToast('Class added to weekly timetable.');
      }
      resetTtForm();
      await loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not save class.'));
    }
  };

  const startEditClass = (item: ScheduleItem) => {
    setEditTtId(item.id);
    setTtCode(item.course_code || '');
    setTtTitle(item.title);
    setTtDay(WEEK_DAYS.includes(item.day_or_date) ? item.day_or_date : 'Monday');
    setTtTime(item.time_range || '');
    setTtLoc(item.location || '');
    ttFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const startAddForDay = (day: string) => {
    resetTtForm();
    setTtDay(day);
    ttFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const deleteSchedule = async (id: number) => {
    try {
      await api.delete(`/academics/schedule/${id}`);
      showToast('Schedule item deleted.');
      await loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Delete failed.'));
    }
  };

  // -------- Course Handlers -------- //
  const resetCourseForm = () => {
    setEditCourseId(null);
    setCCode('');
    setCName('');
    setCInstructor('');
    setCCredits(3);
    setCDept('Computer Science');
    setCSem('Semester 5');
  };

  const saveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { code: cCode, name: cName, instructor: cInstructor, credits: Number(cCredits), department: cDept, semester: cSem };
    try {
      if (editCourseId) {
        await api.put(`/academics/courses/${editCourseId}`, payload);
        showToast('Course updated.');
      } else {
        await api.post('/academics/courses', payload);
        showToast('Course created.');
      }
      resetCourseForm();
      await loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Save failed.'));
    }
  };

  const deleteCourse = async (id: number) => {
    try {
      await api.delete(`/academics/courses/${id}`);
      showToast('Course deleted.');
      await loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Delete failed.'));
    }
  };

  // -------- Schedule Handlers -------- //
  const resetSchedForm = () => {
    setEditSchedId(null);
    setSKind('exam');
    setSCode('');
    setSTitle('');
    setSDay('');
    setSTime('');
    setSLoc('');
  };

  const saveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { kind: sKind, course_code: sCode || null, title: sTitle, day_or_date: sDay, time_range: sTime, location: sLoc };
    try {
      if (editSchedId) {
        await api.put(`/academics/schedule/${editSchedId}`, payload);
        showToast('Schedule entry updated.');
      } else {
        await api.post('/academics/schedule', payload);
        showToast('Schedule entry added.');
      }
      resetSchedForm();
      await loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Save failed.'));
    }
  };

  // -------- Resource Handlers -------- //
  const resetResForm = () => {
    setEditResId(null);
    setRName('');
    setRCategory('academic');
    setRHours('');
    setRSummary('');
    setRDetails('');
    setRContact('');
  };

  const saveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { name: rName, category: rCategory, hours: rHours, summary: rSummary, details: rDetails, contact: rContact, icon: 'departments' };
    try {
      if (editResId) {
        await api.put(`/academics/resources/${editResId}`, payload);
        showToast('Campus resource updated.');
      } else {
        await api.post('/academics/resources', payload);
        showToast('Campus resource created.');
      }
      resetResForm();
      await loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Save failed.'));
    }
  };

  const deleteResource = async (id: number) => {
    try {
      await api.delete(`/academics/resources/${id}`);
      showToast('Resource deleted.');
      await loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Delete failed.'));
    }
  };

  return (
    <PortalLayout
      variant="admin"
      title="Manage Timetable & Academics"
      headerRight={<Badge variant="secondary">Live Sync to Student &amp; Faculty</Badge>}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 rounded-xl bg-light-surface-container-low max-w-2xl">
          {(
            [
              { id: 'timetable', label: 'Timetable', icon: CalendarDays },
              { id: 'courses', label: 'Courses', icon: GraduationCap },
              { id: 'schedule', label: 'Exams & Events', icon: CalendarDays },
              { id: 'resources', label: 'Resources', icon: Building2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id)}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg font-label text-label-md ${
                  tab === t.id ? 'bg-light-primary text-light-on-primary shadow-sm' : 'text-light-on-surface-variant'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* ================= TIMETABLE UPLOAD & VISUAL EDITOR TAB ================= */}
        {tab === 'timetable' && (
          <div className="flex flex-col gap-6">
            {/* Bulk Timetable Upload */}
            <form
              onSubmit={handleUploadTimetable}
              className="bg-light-surface-container-lowest border-2 border-dashed border-sky-400/60 rounded-xl p-6 shadow-sm flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-headline text-headline-sm text-light-on-surface flex items-center gap-2">
                    <Upload className="w-5 h-5 text-light-secondary" />
                    Upload Weekly Timetable
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                    Upload a <strong>CSV, PDF, DOCX, or TXT</strong> timetable. PDF/DOCX/TXT files are parsed automatically by Gemini AI — and all active Students &amp; Faculty get a notification alert!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-secondary font-label text-label-sm"
                >
                  <Download className="w-4 h-4" /> Sample CSV
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  ref={ttFileRef}
                  type="file"
                  accept=".csv,.pdf,.docx,.txt"
                  onChange={(e) => setTtFile(e.target.files?.[0] || null)}
                  className="flex-1 px-3 py-2 rounded-md border text-body-sm"
                />
                <label className="inline-flex items-center gap-2 text-body-sm text-light-on-surface shrink-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceExisting}
                    onChange={(e) => setReplaceExisting(e.target.checked)}
                    className="rounded border-light-outline-variant text-light-primary"
                  />
                  <span>Replace existing weekly classes</span>
                </label>
                <button
                  type="submit"
                  disabled={uploadingTt || !ttFile}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-md disabled:opacity-50 shrink-0"
                >
                  {uploadingTt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  <span>{uploadingTt ? 'Uploading & Parsing...' : 'Upload Timetable'}</span>
                </button>
              </div>
            </form>

            {/* Add / Edit Single Class Form */}
            <form
              ref={ttFormRef}
              onSubmit={saveTimetableClass}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  {editTtId ? 'Edit Class Entry' : 'Add / Edit Class Manually'}
                </h3>
                {editTtId && (
                  <button type="button" onClick={resetTtForm} className="text-label-sm font-label text-light-secondary hover:underline">
                    Cancel Edit
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                <select
                  value={ttDay}
                  onChange={(e) => setTtDay(e.target.value)}
                  className="px-3 py-2 rounded-md border text-body-sm"
                >
                  {WEEK_DAYS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <input
                  value={ttCode}
                  onChange={(e) => setTtCode(e.target.value)}
                  placeholder="Code (CS-301)"
                  className="px-3 py-2 rounded-md border text-body-sm"
                />
                <input
                  required
                  value={ttTitle}
                  onChange={(e) => setTtTitle(e.target.value)}
                  placeholder="Subject Title"
                  className="px-3 py-2 rounded-md border text-body-sm lg:col-span-2"
                />
                <input
                  required
                  value={ttTime}
                  onChange={(e) => setTtTime(e.target.value)}
                  placeholder="10:30 AM – 11:45 AM"
                  className="px-3 py-2 rounded-md border text-body-sm"
                />
                <input
                  value={ttLoc}
                  onChange={(e) => setTtLoc(e.target.value)}
                  placeholder="Room / Lab"
                  className="px-3 py-2 rounded-md border text-body-sm"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>{editTtId ? 'Update Class' : 'Add Class'}</span>
                </button>
              </div>
            </form>

            {/* Visual Weekly Grid Editor */}
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {WEEK_DAYS.map((day) => {
                const dayClasses = timetable.filter(
                  (c) => c.day_or_date.toLowerCase() === day.toLowerCase()
                );
                return (
                  <div
                    key={day}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 shadow-sm flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                      <h4 className="font-headline text-headline-sm text-light-on-surface">{day}</h4>
                      <button
                        type="button"
                        onClick={() => startAddForDay(day)}
                        className="inline-flex items-center gap-1 text-label-sm font-label text-light-secondary hover:underline"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                    {dayClasses.length === 0 ? (
                      <p className="text-body-sm text-light-outline py-2">No classes scheduled.</p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {dayClasses.map((cls) => (
                          <div
                            key={cls.id}
                            className={`p-3 rounded-lg border flex flex-col gap-1 ${
                              editTtId === cls.id
                                ? 'bg-sky-500/15 border-sky-400'
                                : 'bg-light-surface-container-low/60 border-light-outline-variant'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-mono text-mono-sm font-bold text-light-secondary">
                                {cls.course_code || 'CLASS'}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => startEditClass(cls)}
                                  aria-label={`Edit ${cls.title}`}
                                  className="text-light-secondary hover:opacity-80"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteSchedule(cls.id)}
                                  aria-label={`Delete ${cls.title}`}
                                  className="text-rose-600 hover:opacity-80"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <p className="font-title text-title-sm text-light-on-surface">{cls.title}</p>
                            <p className="font-mono text-mono-sm text-light-on-surface-variant">{cls.time_range}</p>
                            {cls.location && (
                              <p className="font-body text-body-sm text-light-outline">{cls.location}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          </div>
        )}

        {/* COURSES TAB */}
        {tab === 'courses' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={saveCourse} className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col gap-3 h-fit shadow-sm">
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                {editCourseId ? 'Edit Course' : 'Add New Course'}
              </h3>
              <input required value={cCode} onChange={(e) => setCCode(e.target.value)} placeholder="Code (e.g., IT-401)" className="px-3 py-2 rounded border text-body-sm" />
              <input required value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Course Name" className="px-3 py-2 rounded border text-body-sm" />
              <input required value={cInstructor} onChange={(e) => setCInstructor(e.target.value)} placeholder="Instructor" className="px-3 py-2 rounded border text-body-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={1} max={10} value={cCredits} onChange={(e) => setCCredits(Number(e.target.value))} placeholder="Credits" className="px-3 py-2 rounded border text-body-sm" />
                <input value={cSem} onChange={(e) => setCSem(e.target.value)} placeholder="Semester" className="px-3 py-2 rounded border text-body-sm" />
              </div>
              <input value={cDept} onChange={(e) => setCDept(e.target.value)} placeholder="Department" className="px-3 py-2 rounded border text-body-sm" />
              <div className="flex gap-2">
                <button type="submit" className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md">
                  <Plus className="w-4 h-4" /> {editCourseId ? 'Update' : 'Add Course'}
                </button>
                {editCourseId && (
                  <button type="button" onClick={resetCourseForm} className="px-3 py-2 rounded border border-light-outline-variant font-label text-label-sm">
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low font-label text-label-sm uppercase text-light-on-surface-variant">
                      <th className="px-4 py-3">Course</th>
                      <th className="px-4 py-3">Instructor</th>
                      <th className="px-4 py-3">Credits</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant text-body-sm">
                    {courses.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3">
                          <span className="font-mono text-light-secondary font-semibold">{c.code}</span>
                          <p className="font-title text-title-sm text-light-on-surface">{c.name}</p>
                        </td>
                        <td className="px-4 py-3">{c.instructor}</td>
                        <td className="px-4 py-3">{c.credits}</td>
                        <td className="px-4 py-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditCourseId(c.id);
                              setCCode(c.code);
                              setCName(c.name);
                              setCInstructor(c.instructor);
                              setCCredits(c.credits);
                              setCDept(c.department);
                              setCSem(c.semester);
                            }}
                            className="text-light-secondary hover:underline"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => deleteCourse(c.id)} className="text-rose-600">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SCHEDULE TAB (Exams, Deadlines, Calendar) */}
        {tab === 'schedule' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={saveSchedule} className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col gap-3 h-fit shadow-sm">
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                {editSchedId ? 'Edit Entry' : 'Add Schedule Item'}
              </h3>
              <select value={sKind} onChange={(e) => setSKind(e.target.value as any)} className="px-3 py-2 rounded border text-body-sm">
                <option value="exam">Exam</option>
                <option value="deadline">Deadline</option>
                <option value="calendar">Academic Calendar</option>
                <option value="class">Weekly Class</option>
              </select>
              <input value={sCode} onChange={(e) => setSCode(e.target.value)} placeholder="Course Code (optional)" className="px-3 py-2 rounded border text-body-sm" />
              <input required value={sTitle} onChange={(e) => setSTitle(e.target.value)} placeholder="Title" className="px-3 py-2 rounded border text-body-sm" />
              <input required value={sDay} onChange={(e) => setSDay(e.target.value)} placeholder="Day or Date (e.g., Jan 14, 2027)" className="px-3 py-2 rounded border text-body-sm" />
              <input value={sTime} onChange={(e) => setSTime(e.target.value)} placeholder="Time Range" className="px-3 py-2 rounded border text-body-sm" />
              <input value={sLoc} onChange={(e) => setSLoc(e.target.value)} placeholder="Room / Location" className="px-3 py-2 rounded border text-body-sm" />
              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md">
                  {editSchedId ? 'Update' : 'Add Item'}
                </button>
                {editSchedId && (
                  <button type="button" onClick={resetSchedForm} className="px-3 py-2 rounded border border-light-outline-variant font-label text-label-sm">
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low font-label text-label-sm uppercase text-light-on-surface-variant">
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Title</th>
                      <th className="px-4 py-3">When</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant text-body-sm">
                    {schedules.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3"><Badge variant="secondary">{s.kind}</Badge></td>
                        <td className="px-4 py-3">
                          <p className="font-title text-title-sm text-light-on-surface">
                            {s.course_code ? `${s.course_code} · ` : ''}{s.title}
                          </p>
                          <p className="text-light-on-surface-variant">{s.location}</p>
                        </td>
                        <td className="px-4 py-3">
                          {s.day_or_date} {s.time_range ? `· ${s.time_range}` : ''}
                        </td>
                        <td className="px-4 py-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditSchedId(s.id);
                              setSKind(s.kind);
                              setSCode(s.course_code || '');
                              setSTitle(s.title);
                              setSDay(s.day_or_date);
                              setSTime(s.time_range);
                              setSLoc(s.location);
                            }}
                            className="text-light-secondary"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => deleteSchedule(s.id)} className="text-rose-600">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* RESOURCES TAB */}
        {tab === 'resources' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={saveResource} className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col gap-3 h-fit shadow-sm">
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                {editResId ? 'Edit Resource' : 'Add Campus Resource'}
              </h3>
              <input required value={rName} onChange={(e) => setRName(e.target.value)} placeholder="Name (e.g., Library)" className="px-3 py-2 rounded border text-body-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input value={rCategory} onChange={(e) => setRCategory(e.target.value)} placeholder="Category" className="px-3 py-2 rounded border text-body-sm" />
                <input required value={rHours} onChange={(e) => setRHours(e.target.value)} placeholder="Hours" className="px-3 py-2 rounded border text-body-sm" />
              </div>
              <input required value={rSummary} onChange={(e) => setRSummary(e.target.value)} placeholder="Short Summary" className="px-3 py-2 rounded border text-body-sm" />
              <textarea required rows={3} value={rDetails} onChange={(e) => setRDetails(e.target.value)} placeholder="Full Details" className="px-3 py-2 rounded border text-body-sm" />
              <input value={rContact} onChange={(e) => setRContact(e.target.value)} placeholder="Contact Email" className="px-3 py-2 rounded border text-body-sm" />
              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md">
                  {editResId ? 'Update' : 'Add Resource'}
                </button>
                {editResId && (
                  <button type="button" onClick={resetResForm} className="px-3 py-2 rounded border border-light-outline-variant font-label text-label-sm">
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {resources.map((r) => (
                <div key={r.id} className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 shadow-sm flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-headline text-headline-sm text-light-on-surface">{r.name}</h4>
                      <p className="text-label-sm text-light-secondary">{r.hours}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditResId(r.id);
                          setRName(r.name);
                          setRCategory(r.category);
                          setRHours(r.hours);
                          setRSummary(r.summary);
                          setRDetails(r.details);
                          setRContact(r.contact);
                        }}
                        className="text-light-secondary"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => deleteResource(r.id)} className="text-rose-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-body-sm text-light-on-surface-variant">{r.summary}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
};
