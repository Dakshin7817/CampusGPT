import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { AttendanceRing } from '../components/AttendanceRing';
import { Badge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';

interface ResumeReview {
  ats_score: number;
  grade: string;
  summary: string;
  strengths: string[];
  missing_keywords: string[];
  section_feedback: { section: string; score: number; tip: string }[];
  action_rewrites: { before: string; after: string }[];
  interview_questions: { question: string; hint: string }[];
}

export const CareerCoachPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [role, setRole] = useState('Full-Stack Software Engineer');
  const [review, setReview] = useState<ResumeReview | null>(null);
  const [loading, setLoading] = useState(false);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      showToast('Please select your resume file (PDF, DOCX, or TXT).');
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('target_role', role.trim() || 'Software Engineer');
      const { data } = await api.post<ResumeReview>('/creative/resume-review', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setReview(data);
      showToast(`ATS Review complete — Score: ${data.ats_score}/100`);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Resume analysis failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PortalLayout
      variant={user?.role === 'admin' ? 'admin' : 'student'}
      title="AI Placement Resume & Interview Coach"
      headerRight={<Badge variant="tertiary">ATS Score · Rewrites · Interview</Badge>}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
        <form
          onSubmit={handleAnalyze}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5 flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant">Target Placement Role</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g., Full-Stack Developer, Data Analyst"
                className="px-3 py-2.5 rounded-md border text-body-md"
              />
            </div>
            <div className="md:col-span-4 flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant">
                Upload Resume (PDF / DOCX / TXT)
              </label>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-2.5 rounded-md border border-dashed border-light-secondary bg-light-surface-container-low text-body-sm text-light-on-surface flex items-center justify-center gap-2 truncate"
              >
                <Upload className="w-4 h-4 text-light-secondary shrink-0" />
                <span className="truncate">{file ? file.name : 'Choose resume file...'}</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={loading || !file}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{loading ? 'Scanning...' : 'Review Resume'}</span>
              </button>
            </div>
          </div>
        </form>

        {!review ? (
          <div className="bg-light-surface-container-lowest border border-dashed border-light-outline rounded-xl p-10 text-center flex flex-col items-center gap-2">
            <Briefcase className="w-10 h-10 text-light-secondary" />
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              Get Your Placement ATS Score in Seconds
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              Upload your resume PDF/DOCX/TXT to receive an honest ATS score ring, missing keywords, before-to-after bullet rewrites, and tailored mock interview questions.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Hero ATS Ring */}
            <section className="bg-light-primary text-light-on-primary rounded-xl p-6 shadow-md flex flex-col sm:flex-row items-center gap-6">
              <AttendanceRing percent={review.ats_score} size={116} strokeWidth={10} inverted label="ATS" />
              <div className="flex-1 text-center sm:text-left">
                <Badge variant={review.ats_score >= 75 ? 'success' : 'warning'}>{review.grade}</Badge>
                <h2 className="font-headline text-headline-md mt-1">
                  ATS Readiness Score: {review.ats_score} / 100
                </h2>
                <p className="font-body text-body-md opacity-90 mt-1">{review.summary}</p>
              </div>
            </section>

            {/* Strengths & Missing Keywords */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm">
                <h3 className="font-headline text-headline-sm text-emerald-700 mb-3 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" /> Strengths
                </h3>
                <ul className="list-disc pl-5 text-body-sm text-light-on-surface-variant flex flex-col gap-1.5">
                  {review.strengths.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </section>
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm">
                <h3 className="font-headline text-headline-sm text-light-on-surface mb-3">
                  Missing Role Keywords
                </h3>
                <div className="flex flex-wrap gap-2">
                  {review.missing_keywords.map((kw, i) => (
                    <Badge key={i} variant="warning">{kw}</Badge>
                  ))}
                </div>
              </section>
            </div>

            {/* Section Scores */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-3">
              <h3 className="font-headline text-headline-sm text-light-on-surface">Section-by-Section Feedback</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {review.section_feedback.map((sf, i) => (
                  <div key={i} className="p-3.5 rounded-lg bg-light-surface-container-low/70 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-title text-title-sm text-light-on-surface">{sf.section}</span>
                      <span className="font-mono font-bold text-light-secondary">{sf.score}/100</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-black/10 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-sky-500 to-indigo-600" style={{ width: `${Math.min(100, sf.score)}%` }} />
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{sf.tip}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Action Rewrites */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-3">
              <h3 className="font-headline text-headline-sm text-light-on-surface">Before → After Bullet Rewrites</h3>
              {review.action_rewrites.map((rw, i) => (
                <div key={i} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-body-sm">
                    <p className="font-label text-label-sm text-rose-600 uppercase mb-1">Before</p>
                    <p className="text-light-on-surface-variant">{rw.before}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-body-sm">
                    <p className="font-label text-label-sm text-emerald-700 uppercase mb-1">After (Impact-Driven)</p>
                    <p className="text-light-on-surface">{rw.after}</p>
                  </div>
                </div>
              ))}
            </section>

            {/* Tailored Interview Questions */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-headline text-headline-sm text-light-on-surface">Tailored Mock Interview Questions</h3>
                <Link
                  to={`/exam-lab?tab=viva&topic=${encodeURIComponent(role)}`}
                  className="inline-flex items-center gap-1.5 text-label-md font-label text-light-secondary hover:underline"
                >
                  Practice in Mock Viva Voice <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              {review.interview_questions.map((iq, i) => (
                <div key={i} className="p-3.5 rounded-lg bg-light-surface-container-low/70">
                  <p className="font-title text-title-sm text-light-on-surface">{i + 1}. {iq.question}</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5 italic">Hint: {iq.hint}</p>
                </div>
              ))}
            </section>
          </div>
        )}
      </div>
    </PortalLayout>
  );
};
