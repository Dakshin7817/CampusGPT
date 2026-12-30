import React, { useCallback, useEffect, useState } from 'react';
import {
  Calculator,
  CheckSquare,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import type { CourseItem, StudentTask } from '../types';

const GRADE_POINTS: Record<string, number> = {
  O: 10,
  'A+': 9,
  A: 8,
  'B+': 7,
  B: 6,
  C: 5,
  U: 0,
};

interface GpaRow {
  id: number;
  name: string;
  credits: number;
  grade: string;
}

export const StudentToolsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  // GPA / CGPA state
  const [rows, setRows] = useState<GpaRow[]>([
    { id: 1, name: 'CS-301 Data Structures', credits: 4, grade: 'O' },
    { id: 2, name: 'CS-305 Operating Systems', credits: 4, grade: 'A+' },
    { id: 3, name: 'MA-204 Probability & Statistics', credits: 3, grade: 'A' },
    { id: 4, name: 'CS-309 Software Engineering', credits: 3, grade: 'A+' },
  ]);
  const [prevCgpa, setPrevCgpa] = useState('');
  const [prevCredits, setPrevCredits] = useState('');

  // Task Tracker state
  const [tasks, setTasks] = useState<StudentTask[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCourse, setTaskCourse] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');

  const loadTasksAndCourses = useCallback(async () => {
    try {
      const [tasksRes, coursesRes] = await Promise.all([
        api.get<StudentTask[]>('/tasks'),
        api.get<CourseItem[]>('/academics/courses'),
      ]);
      setTasks(tasksRes.data);
      if (coursesRes.data.length > 0) {
        setRows(
          coursesRes.data.map((c, idx) => ({
            id: idx + 1,
            name: `${c.code} ${c.name}`,
            credits: c.credits,
            grade: 'A+',
          }))
        );
      }
    } catch {
      // keep defaults
    }
  }, []);

  useEffect(() => {
    loadTasksAndCourses();
  }, [loadTasksAndCourses]);

  // Calculate SGPA & Cumulative CGPA
  const semCredits = rows.reduce((s, r) => s + (Number(r.credits) || 0), 0);
  const semPoints = rows.reduce((s, r) => s + (Number(r.credits) || 0) * (GRADE_POINTS[r.grade] ?? 0), 0);
  const sgpa = semCredits > 0 ? semPoints / semCredits : 0;

  const pCred = Number(prevCredits) || 0;
  const pGpa = Number(prevCgpa) || 0;
  const totalCred = semCredits + pCred;
  const cgpa = totalCred > 0 ? (semPoints + pCred * pGpa) / totalCred : sgpa;

  const addGpaRow = () => {
    setRows((prev) => [...prev, { id: Date.now(), name: `Subject ${prev.length + 1}`, credits: 3, grade: 'A' }]);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    try {
      const { data } = await api.post<StudentTask>('/tasks', {
        title: taskTitle.trim(),
        course_code: taskCourse.trim() || null,
        due_date: taskDue || null,
        priority: taskPriority,
      });
      setTasks((prev) => [data, ...prev]);
      setTaskTitle('');
      setTaskCourse('');
      setTaskDue('');
      showToast('Study task added.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not add task.'));
    }
  };

  const toggleTask = async (t: StudentTask) => {
    try {
      const { data } = await api.patch<StudentTask>(`/tasks/${t.id}`, { completed: !t.completed });
      setTasks((prev) => prev.map((x) => (x.id === t.id ? data : x)));
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Update failed.'));
    }
  };

  const deleteTask = async (id: number) => {
    try {
      await api.delete(`/tasks/${id}`);
      setTasks((prev) => prev.filter((x) => x.id !== id));
      showToast('Task removed.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Delete failed.'));
    }
  };

  const visibleTasks = tasks.filter((t) => {
    if (filter === 'pending') return !t.completed;
    if (filter === 'done') return t.completed;
    return true;
  });

  return (
    <PortalLayout
      variant={user?.role === 'admin' ? 'admin' : 'student'}
      title="GPA / CGPA & Study Task Tracker"
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* GPA / CGPA Calculator */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-light-on-surface flex items-center gap-2">
              <Calculator className="w-5 h-5 text-light-secondary" />
              GPA &amp; CGPA Calculator
            </h2>
            <button
              type="button"
              onClick={addGpaRow}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-light-surface-container-low text-light-primary font-label text-label-sm hover:opacity-90"
            >
              <Plus className="w-4 h-4" /> Add Subject
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-light-primary text-light-on-primary shadow">
            <div>
              <p className="font-label text-label-sm opacity-85 uppercase">Semester SGPA</p>
              <p className="font-display text-display-sm">{sgpa.toFixed(2)}</p>
              <p className="font-body text-body-sm opacity-80">{semCredits} credits</p>
            </div>
            <div>
              <p className="font-label text-label-sm opacity-85 uppercase">Cumulative CGPA</p>
              <p className="font-display text-display-sm">{cgpa.toFixed(2)}</p>
              <p className="font-body text-body-sm opacity-80">{totalCred} total credits</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
            {rows.map((row) => (
              <div key={row.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={row.name}
                  onChange={(e) =>
                    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, name: e.target.value } : r)))
                  }
                  className="col-span-6 px-2.5 py-1.5 rounded border text-body-sm"
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={row.credits}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((r) => (r.id === row.id ? { ...r, credits: Number(e.target.value) } : r))
                    )
                  }
                  className="col-span-2 px-2 py-1.5 rounded border text-body-sm text-center"
                />
                <select
                  value={row.grade}
                  onChange={(e) =>
                    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, grade: e.target.value } : r)))
                  }
                  className="col-span-3 px-2 py-1.5 rounded border text-body-sm"
                >
                  {Object.entries(GRADE_POINTS).map(([g, pts]) => (
                    <option key={g} value={g}>
                      {g} ({pts})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                  aria-label="Remove row"
                  className="col-span-1 text-light-outline hover:text-rose-600 flex justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-light-outline-variant grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant">
                Previous CGPA (optional)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={10}
                value={prevCgpa}
                onChange={(e) => setPrevCgpa(e.target.value)}
                placeholder="e.g., 8.40"
                className="px-3 py-1.5 rounded border text-body-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant">
                Previous Total Credits
              </label>
              <input
                type="number"
                min={0}
                value={prevCredits}
                onChange={(e) => setPrevCredits(e.target.value)}
                placeholder="e.g., 64"
                className="px-3 py-1.5 rounded border text-body-sm"
              />
            </div>
          </div>
        </section>

        {/* Personal Assignment & Study Task Tracker */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-light-on-surface flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-light-secondary" />
              Assignment &amp; Study Tasks
            </h2>
            <Badge variant="tertiary">
              {tasks.filter((t) => !t.completed).length} Pending
            </Badge>
          </div>

          <form onSubmit={handleAddTask} className="flex flex-col gap-2.5 p-3 rounded-lg bg-light-surface-container-low/60">
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Add assignment or study task..."
              className="px-3 py-2 rounded border text-body-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={taskCourse}
                onChange={(e) => setTaskCourse(e.target.value)}
                placeholder="Course (CS-301)"
                className="px-2.5 py-1.5 rounded border text-body-sm"
              />
              <input
                type="date"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
                className="px-2 py-1.5 rounded border text-body-sm"
              />
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
                className="px-2 py-1.5 rounded border text-body-sm"
              >
                <option value="high">High Priority</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <button
              type="submit"
              className="self-end inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm"
            >
              <Plus className="w-4 h-4" /> Add Task
            </button>
          </form>

          <div className="flex gap-1.5">
            {(['all', 'pending', 'done'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-full font-label text-label-sm capitalize ${
                  filter === f
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
            {visibleTasks.map((t) => (
              <div
                key={t.id}
                className="flex items-start gap-2.5 p-3 rounded-lg border border-light-outline-variant bg-light-surface-container-low/30"
              >
                <button
                  type="button"
                  onClick={() => toggleTask(t)}
                  className="mt-0.5 text-light-secondary shrink-0"
                  aria-label="Toggle task completion"
                >
                  {t.completed ? <CheckSquare className="w-5 h-5 text-emerald-600" /> : <Square className="w-5 h-5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p
                    className={`font-title text-title-sm ${
                      t.completed ? 'line-through text-light-outline' : 'text-light-on-surface'
                    }`}
                  >
                    {t.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    {t.course_code && <span className="font-mono text-mono-sm text-light-secondary">{t.course_code}</span>}
                    {t.due_date && <span className="text-label-sm text-light-outline">Due {t.due_date}</span>}
                    <Badge
                      variant={
                        t.priority === 'high' ? 'error' : t.priority === 'low' ? 'success' : 'warning'
                      }
                    >
                      {t.priority}
                    </Badge>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteTask(t.id)}
                  aria-label="Delete task"
                  className="text-light-outline hover:text-rose-600 p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {visibleTasks.length === 0 && (
              <p className="text-center py-6 text-body-sm text-light-outline">
                No tasks in this view.
              </p>
            )}
          </div>
        </section>
      </div>
    </PortalLayout>
  );
};
