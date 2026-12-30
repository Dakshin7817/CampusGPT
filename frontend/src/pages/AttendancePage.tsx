import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Loader2,
  QrCode,
  Save,
  StopCircle,
  Users,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { AttendanceRing } from '../components/AttendanceRing';
import { Badge } from '../components/Badge';
import { TiltCard } from '../components/TiltCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import type {
  AttendanceRoster,
  AttendanceSessionSummary,
  AttendanceStatus,
  MyAttendance,
} from '../types';

interface SimpleCourse {
  id: number;
  code: string;
  name: string;
  instructor: string;
}

const STATUS_STYLES: Record<AttendanceStatus, string> = {
  present: 'bg-emerald-600 text-white border-emerald-600',
  absent: 'bg-rose-600 text-white border-rose-600',
  late: 'bg-amber-500 text-white border-amber-500',
  excused: 'bg-sky-600 text-white border-sky-600',
};

const todayIso = () => new Date().toISOString().slice(0, 10);

export const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  const isStaff = user?.role === 'faculty' || user?.role === 'admin';
  const { showToast } = useToast();

  // Faculty/Admin state
  const [courses, setCourses] = useState<SimpleCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [date, setDate] = useState<string>(todayIso());
  const [roster, setRoster] = useState<AttendanceRoster | null>(null);
  const [draft, setDraft] = useState<Record<number, { status: AttendanceStatus; note: string }>>({});
  const [history, setHistory] = useState<AttendanceSessionSummary[]>([]);
  const [saving, setSaving] = useState(false);
  const [editingFlash, setEditingFlash] = useState(false);
  const controlsRef = useRef<HTMLElement | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // QR Live Class Attendance state
  const [qrSession, setQrSession] = useState<{
    session_id: number;
    course_id: number;
    course_code: string;
    course_name: string;
    date: string;
    code: string;
    seconds_left: number;
    checked_in: string[];
  } | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [checkinCode, setCheckinCode] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);

  // Student state
  const [myData, setMyData] = useState<MyAttendance | null>(null);
  const [loading, setLoading] = useState(true);

  const loadFacultyCourses = useCallback(async () => {
    try {
      const { data } = await api.get<SimpleCourse[]>('/attendance/courses');
      setCourses(data);
      if (data.length > 0) {
        setSelectedCourseId((prev) => prev ?? data[0].id);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not load courses.'));
    }
  }, [showToast]);

  const loadRoster = useCallback(async (cid: number, dt: string) => {
    setLoading(true);
    try {
      const [rosterRes, histRes] = await Promise.all([
        api.get<AttendanceRoster>('/attendance/roster', { params: { course_id: cid, date: dt } }),
        api.get<AttendanceSessionSummary[]>('/attendance/history', { params: { course_id: cid } }),
      ]);
      setRoster(rosterRes.data);
      setHistory(histRes.data);
      const map: Record<number, { status: AttendanceStatus; note: string }> = {};
      for (const s of rosterRes.data.students) {
        map[s.student_id] = { status: s.status, note: s.note || '' };
      }
      setDraft(map);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not load roster.'));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadStudentAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<MyAttendance>('/attendance/my');
      setMyData(data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not load attendance.'));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isStaff) {
      loadFacultyCourses();
    } else {
      loadStudentAttendance();
    }
  }, [isStaff, loadFacultyCourses, loadStudentAttendance]);

  useEffect(() => {
    if (isStaff && selectedCourseId && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      loadRoster(selectedCourseId, date);
    }
  }, [isStaff, selectedCourseId, date, loadRoster]);

  // Poll active QR session for Faculty + live countdown tick
  useEffect(() => {
    if (!isStaff || !qrSession) return;
    const tick = window.setInterval(() => {
      setQrSession((prev) =>
        prev ? { ...prev, seconds_left: Math.max(0, prev.seconds_left - 1) } : null
      );
    }, 1000);
    const poll = window.setInterval(async () => {
      try {
        const { data } = await api.get('/attendance/qr/active', {
          params: { course_id: qrSession.course_id },
        });
        if (!data.active) {
          setQrSession(null);
          if (selectedCourseId) loadRoster(selectedCourseId, date);
        } else {
          setQrSession(data);
        }
      } catch {
        // ignore poll errors
      }
    }, 3000);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(poll);
    };
  }, [isStaff, qrSession?.session_id, qrSession?.course_id, selectedCourseId, date, loadRoster]);

  // Handle ?checkin=XXXXXX scanned from a student phone camera
  useEffect(() => {
    const code = searchParams.get('checkin');
    if (code && !isStaff) {
      setCheckinCode(code.toUpperCase());
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, isStaff]);

  const handleStartQr = async () => {
    if (!selectedCourseId) return;
    setQrBusy(true);
    try {
      const { data } = await api.post('/attendance/qr/start', {
        course_id: selectedCourseId,
        date,
        ttl_seconds: 90,
      });
      setQrSession(data);
      showToast(`Live QR Attendance started for ${data.course_code}! Code: ${data.code}`);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not start QR session.'));
    } finally {
      setQrBusy(false);
    }
  };

  const handleStopQr = async () => {
    if (!qrSession) return;
    try {
      await api.post(`/attendance/qr/stop/${qrSession.session_id}`);
      setQrSession(null);
      if (selectedCourseId) await loadRoster(selectedCourseId, date);
      showToast('QR attendance session closed.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not stop QR session.'));
    }
  };

  const handleStudentCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = checkinCode.trim().toUpperCase();
    if (trimmed.length !== 6) {
      showToast('Enter the 6-character class code shown by your faculty.');
      return;
    }
    setCheckingIn(true);
    try {
      const { data } = await api.post('/attendance/qr/checkin', { code: trimmed });
      showToast(data.message);
      setCheckinCode('');
      await loadStudentAttendance();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Check-in failed.'));
    } finally {
      setCheckingIn(false);
    }
  };

  const setAllStatus = (status: AttendanceStatus) => {
    if (!roster) return;
    setDraft((prev) => {
      const next = { ...prev };
      for (const s of roster.students) {
        next[s.student_id] = { status, note: prev[s.student_id]?.note || '' };
      }
      return next;
    });
  };

  const handleEditSession = async (h: AttendanceSessionSummary) => {
    setSelectedCourseId(h.course_id);
    setDate(h.date);
    setEditingFlash(true);
    window.setTimeout(() => setEditingFlash(false), 1800);
    controlsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast(`Editing ${h.course_code} attendance for ${h.date} — update status & click Save Attendance.`);
    await loadRoster(h.course_id, h.date);
  };

  const handleSave = async () => {
    if (!selectedCourseId || !roster) return;
    setSaving(true);
    try {
      const records = roster.students.map((s) => ({
        student_id: s.student_id,
        status: draft[s.student_id]?.status || 'present',
        note: draft[s.student_id]?.note || '',
      }));
      await api.post('/attendance/mark', {
        course_id: selectedCourseId,
        date,
        records,
      });
      showToast(`Attendance saved for ${roster.course.code} (${date}). Absent students notified.`);
      await loadRoster(selectedCourseId, date);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to save attendance.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout
      variant={user?.role === 'admin' ? 'admin' : 'student'}
      title={isStaff ? 'Faculty Attendance Register' : 'My Attendance & Calculator'}
      headerRight={
        <Badge variant="secondary">
          <CalendarCheck className="w-3.5 h-3.5 mr-1 inline" />
          75% Eligibility Policy
        </Badge>
      }
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
        {isStaff ? (
          <>
            {/* Controls */}
            <section
              ref={controlsRef}
              className="scroll-mt-20 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col md:flex-row md:items-end justify-between gap-4 shadow-sm"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                <div className="flex flex-col gap-1">
                  <label className="font-label text-label-sm text-light-on-surface-variant">
                    Select Subject / Course
                  </label>
                  <select
                    value={selectedCourseId ?? ''}
                    onChange={(e) => setSelectedCourseId(Number(e.target.value))}
                    className="px-3 py-2 rounded-md border text-body-md"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name} ({c.instructor})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label text-label-sm text-light-on-surface-variant">
                    Class Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="px-3 py-2 rounded-md border text-body-md"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAllStatus('present')}
                  className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:border-emerald-500"
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  onClick={() => setAllStatus('absent')}
                  className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:border-rose-500"
                >
                  Mark All Absent
                </button>
                <button
                  type="button"
                  disabled={qrBusy || !selectedCourseId}
                  onClick={handleStartQr}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-label text-label-md disabled:opacity-50 shadow-sm"
                >
                  <QrCode className="w-4 h-4" />
                  <span>{qrSession ? 'New QR' : 'Start Live QR'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving || loading || !roster}
                  onClick={handleSave}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md disabled:opacity-50 shadow-sm"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Save Attendance</span>
                </button>
              </div>
            </section>

            {/* Live QR Attendance Panel (Faculty / Admin) */}
            {qrSession && (
              <section className="bg-light-surface-container-lowest border-2 border-sky-400/70 rounded-xl p-6 shadow-md flex flex-col md:flex-row items-center gap-6">
                <div className="p-3 bg-white rounded-xl shadow border border-slate-200 shrink-0">
                  <QRCodeSVG
                    value={`${window.location.origin}/attendance?checkin=${qrSession.code}`}
                    size={168}
                    level="M"
                  />
                </div>
                <div className="flex-1 flex flex-col gap-2 text-center md:text-left min-w-0">
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                    <Badge variant="success">LIVE QR CHECK-IN</Badge>
                    <Badge variant="warning">{qrSession.seconds_left}s left</Badge>
                  </div>
                  <h3 className="font-headline text-headline-sm text-light-on-surface">
                    {qrSession.course_code} · {qrSession.course_name} ({qrSession.date})
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Students can scan this QR code or enter this 6-character code on their Attendance page:
                  </p>
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mt-1">
                    <span className="font-mono text-display-sm font-bold tracking-[0.22em] text-light-primary bg-light-surface-container-low px-5 py-2 rounded-lg border border-light-secondary/40">
                      {qrSession.code}
                    </span>
                    <button
                      type="button"
                      onClick={handleStopQr}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-rose-600 text-white font-label text-label-sm"
                    >
                      <StopCircle className="w-4 h-4" /> End Session
                    </button>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                    Checked in live ({qrSession.checked_in.length}):{' '}
                    <strong>
                      {qrSession.checked_in.length > 0 ? qrSession.checked_in.join(', ') : 'Waiting for students...'}
                    </strong>
                  </p>
                </div>
              </section>
            )}

            {/* Student Roster Table */}
            <section
              className={`bg-light-surface-container-lowest border rounded-lg shadow-sm overflow-hidden transition-all duration-300 ${
                editingFlash
                  ? 'border-sky-400 ring-2 ring-sky-400/50'
                  : 'border-light-outline-variant'
              }`}
            >
              <div className="px-5 py-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-light-secondary" />
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    {roster ? `${roster.course.code} · ${roster.course.name}` : 'Student Roster'}
                  </h2>
                </div>
                {roster && (
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {roster.students.length} students ·{' '}
                    {roster.saved_count > 0 ? `Saved for ${roster.date}` : 'Not yet saved for this date'}
                  </span>
                )}
              </div>

              {loading ? (
                <div className="p-10 flex items-center justify-center gap-2 text-light-on-surface-variant">
                  <Loader2 className="w-5 h-5 animate-spin text-light-secondary" />
                  <span>Loading roster...</span>
                </div>
              ) : roster && roster.students.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm uppercase">
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3 hidden md:table-cell">Department</th>
                        <th className="px-4 py-3">Overall %</th>
                        <th className="px-4 py-3">Mark Status</th>
                        <th className="px-4 py-3 hidden lg:table-cell">Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      {roster.students.map((stu) => {
                        const cur = draft[stu.student_id] || { status: 'present', note: '' };
                        return (
                          <tr key={stu.student_id} className="hover:bg-light-surface-container-low/40">
                            <td className="px-4 py-3">
                              <p className="font-title text-title-md text-light-on-surface">{stu.full_name}</p>
                              <p className="font-body text-body-sm text-light-on-surface-variant">{stu.email}</p>
                            </td>
                            <td className="px-4 py-3 hidden md:table-cell font-body text-body-sm text-light-on-surface-variant">
                              {stu.department || '—'}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <AttendanceRing percent={stu.overall.pct} size={46} strokeWidth={5} />
                                <span className="font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
                                  {stu.overall.attended}/{stu.overall.total}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {(['present', 'absent', 'late', 'excused'] as AttendanceStatus[]).map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() =>
                                      setDraft((prev) => ({
                                        ...prev,
                                        [stu.student_id]: { ...cur, status: st },
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded text-label-sm font-label capitalize border transition-colors ${
                                      cur.status === st
                                        ? STATUS_STYLES[st]
                                        : 'border-light-outline-variant text-light-on-surface-variant hover:border-light-secondary'
                                    }`}
                                  >
                                    {st}
                                  </button>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-3 hidden lg:table-cell">
                              <input
                                type="text"
                                value={cur.note}
                                onChange={(e) =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    [stu.student_id]: { ...cur, note: e.target.value },
                                  }))
                                }
                                placeholder="Optional note..."
                                className="px-2.5 py-1 rounded border text-body-sm w-44"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="p-8 text-center text-body-md text-light-outline">
                  No active student accounts found.
                </p>
              )}
            </section>

            {/* Session History */}
            {history.length > 0 && (
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-3">
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  Recent Attendance Sessions
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant uppercase">
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Course</th>
                        <th className="px-3 py-2.5">Present</th>
                        <th className="px-3 py-2.5">Absent</th>
                        <th className="px-3 py-2.5">Late / Excused</th>
                        <th className="px-3 py-2.5">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                      {history.map((h) => {
                        const isActiveRow = h.course_id === selectedCourseId && h.date === date;
                        return (
                          <tr
                            key={`${h.course_id}-${h.date}`}
                            className={isActiveRow ? 'bg-sky-500/10' : 'hover:bg-light-surface-container-low/40'}
                          >
                            <td className="px-3 py-2.5 font-mono">{h.date}</td>
                            <td className="px-3 py-2.5">{h.course_code}</td>
                            <td className="px-3 py-2.5 text-emerald-700 font-semibold">{h.present}</td>
                            <td className="px-3 py-2.5 text-rose-600 font-semibold">{h.absent}</td>
                            <td className="px-3 py-2.5">{h.late + h.excused}</td>
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => handleEditSession(h)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-label text-label-sm transition-colors ${
                                  isActiveRow
                                    ? 'bg-sky-500/20 text-light-secondary border border-sky-400/40'
                                    : 'text-light-secondary hover:bg-light-surface-container-low hover:underline'
                                }`}
                              >
                                {isActiveRow ? 'Editing' : 'Edit'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        ) : (
          /* ================= STUDENT VIEW ================= */
          <>
            {loading || !myData ? (
              <div className="p-12 flex items-center justify-center gap-2 text-light-on-surface-variant">
                <Loader2 className="w-5 h-5 animate-spin text-light-secondary" />
                <span>Loading your attendance...</span>
              </div>
            ) : (
              <>
                {/* Student Live QR Code Check-In Card */}
                <form
                  onSubmit={handleStudentCheckIn}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0">
                      <QrCode className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-title text-title-md text-light-on-surface">
                        Quick Live Class Check-In
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Enter the 6-character code from your faculty&apos;s QR screen to mark yourself Present instantly.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={checkinCode}
                      onChange={(e) => setCheckinCode(e.target.value.toUpperCase())}
                      placeholder="ABC123"
                      className="w-32 px-3 py-2 rounded-md border font-mono text-center tracking-widest uppercase font-bold"
                    />
                    <button
                      type="submit"
                      disabled={checkingIn || checkinCode.trim().length !== 6}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-md disabled:opacity-50"
                    >
                      {checkingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      <span>Check In</span>
                    </button>
                  </div>
                </form>

                {/* Hero Overview with Large Circular Ring */}
                <section className="bg-light-primary text-light-on-primary rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-md">
                  <div className="flex items-center gap-5">
                    <AttendanceRing
                      percent={myData.overall_pct}
                      size={112}
                      strokeWidth={10}
                      inverted
                      label="Overall"
                    />
                    <div>
                      <p className="font-label text-label-sm uppercase tracking-wider opacity-85">
                        Live Faculty-Synced Attendance
                      </p>
                      <h2 className="font-display text-display-sm mt-1">
                        {myData.overall_pct}% Overall
                      </h2>
                      <p className="font-body text-body-md opacity-90 mt-1">
                        {myData.total_attended} attended out of {myData.total_classes} total recorded classes.
                      </p>
                    </div>
                  </div>
                  <div className="self-start sm:self-center flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/15 backdrop-blur border border-white/25">
                    {myData.overall_pct >= 75 ? (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-emerald-300" />
                        <span className="font-title text-title-md">Eligible for Exams</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-5 h-5 text-amber-300" />
                        <span className="font-title text-title-md">Below 75% Threshold</span>
                      </>
                    )}
                  </div>
                </section>

                {/* Subject-wise Circular Rings + Bunk / Recovery Calculator */}
                <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {myData.subjects.map((sub) => (
                    <TiltCard
                      key={sub.course_id}
                      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5"
                    >
                      <article className="flex flex-col gap-4 h-full">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-mono text-mono-sm font-semibold text-light-secondary">
                              {sub.code}
                            </span>
                            <Badge variant={sub.eligible ? 'success' : 'error'}>
                              {sub.eligible ? 'Eligible' : 'Low'}
                            </Badge>
                          </div>
                          <h3 className="font-headline text-headline-sm text-light-on-surface truncate">
                            {sub.name}
                          </h3>
                          <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                            {sub.instructor}
                          </p>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-body-sm text-light-on-surface-variant font-mono">
                            <span className="text-emerald-700 font-semibold">P: {sub.present}</span>
                            <span className="text-rose-600 font-semibold">A: {sub.absent}</span>
                            <span>L: {sub.late}</span>
                            <span>Total: {sub.total}</span>
                          </div>
                        </div>
                        <AttendanceRing
                          percent={sub.pct}
                          size={96}
                          strokeWidth={9}
                          label={sub.eligible ? 'Safe' : 'Alert'}
                        />
                      </div>

                      <div className="p-3 rounded-lg bg-light-surface-container-low font-body text-body-sm text-light-on-surface">
                        {sub.total === 0 ? (
                          <span>No classes recorded yet for this subject.</span>
                        ) : sub.eligible ? (
                          <span>
                            <strong>Safe Skip Calculator:</strong> You can miss up to{' '}
                            <strong className="text-emerald-700">{sub.safe_skips}</strong> upcoming class(es) and stay at or above 75%.
                          </span>
                        ) : (
                          <span>
                            <strong>Recovery Calculator:</strong> Attend the next{' '}
                            <strong className="text-rose-600">{sub.classes_needed_for_75}</strong> consecutive class(es) to reach 75%.
                          </span>
                        )}
                      </div>
                      </article>
                    </TiltCard>
                  ))}
                </section>

                {/* Recent Log */}
                <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-5 h-5 text-light-secondary" />
                    <h3 className="font-headline text-headline-sm text-light-on-surface">
                      Recent Attendance Log
                    </h3>
                  </div>
                  {myData.recent.length === 0 ? (
                    <p className="text-body-sm text-light-outline">No attendance entries yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-light-surface-container-low font-label text-label-sm uppercase text-light-on-surface-variant">
                            <th className="px-3 py-2.5">Date</th>
                            <th className="px-3 py-2.5">Subject</th>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5">Note</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant text-body-sm">
                          {myData.recent.map((r) => (
                            <tr key={r.id}>
                              <td className="px-3 py-2.5 font-mono">{r.date}</td>
                              <td className="px-3 py-2.5">
                                {r.course_code} · {r.course_name}
                              </td>
                              <td className="px-3 py-2.5">
                                <Badge
                                  variant={
                                    r.status === 'present'
                                      ? 'success'
                                      : r.status === 'absent'
                                      ? 'error'
                                      : 'warning'
                                  }
                                >
                                  {r.status}
                                </Badge>
                              </td>
                              <td className="px-3 py-2.5 text-light-on-surface-variant">{r.note || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </div>
    </PortalLayout>
  );
};
