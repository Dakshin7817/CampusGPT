import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Mic,
  MicOff,
  Printer,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { AttendanceRing } from '../components/AttendanceRing';
import { Badge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import type { DocumentItem } from '../types';

interface ExamQ {
  q: string;
  answer: string;
}

interface ExamPaper {
  title: string;
  duration: string;
  max_marks: number;
  difficulty: string;
  part_a: ExamQ[];
  part_b: ExamQ[];
  part_c: ExamQ[];
}

interface VivaEval {
  score: number;
  verdict: string;
  strengths: string[];
  improvements: string[];
  model_answer: string;
}

export const ExamLabPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<'paper' | 'viva'>(
    searchParams.get('tab') === 'viva' ? 'viva' : 'paper'
  );

  // Shared
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [docId, setDocId] = useState<number | ''>('');
  const [topic, setTopic] = useState(searchParams.get('topic') || 'CS-305 Operating Systems');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');

  // Exam Paper state
  const [paper, setPaper] = useState<ExamPaper | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [genPaper, setGenPaper] = useState(false);

  // Mock Viva state
  const [vivaQ, setVivaQ] = useState<{ question: string; hint: string; focus_area: string } | null>(null);
  const [asked, setAsked] = useState<string[]>([]);
  const [answer, setAnswer] = useState('');
  const [evalRes, setEvalRes] = useState<VivaEval | null>(null);
  const [busyViva, setBusyViva] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<any>(null);

  useEffect(() => {
    api.get<DocumentItem[]>('/documents').then(({ data }) => {
      setDocs(data.filter((d) => d.status === 'indexed'));
    }).catch(() => {});
  }, []);

  const handleGeneratePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenPaper(true);
    setShowKey(false);
    try {
      const { data } = await api.post<ExamPaper>('/creative/exam-paper', {
        topic: topic.trim() || undefined,
        document_id: docId === '' ? null : Number(docId),
        difficulty,
      });
      setPaper(data);
      showToast('Model University Question Paper ready!');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not generate exam paper.'));
    } finally {
      setGenPaper(false);
    }
  };

  const printPaper = () => {
    if (!paper) return;
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const secHtml = (title: string, items: ExamQ[], marks: string) =>
      `<h3>${title} (${marks})</h3><ol>${items
        .map((it) => `<li><p>${esc(it.q)}</p>${showKey ? `<p><em>Answer Key:</em> ${esc(it.answer)}</p>` : ''}</li>`)
        .join('')}</ol>`;
    const win = window.open('', '_blank');
    if (!win) {
      showToast('Allow pop-ups to print PDF.');
      return;
    }
    win.document.write(`<!doctype html><html><head><title>${esc(paper.title)}</title><style>
      body{font-family:Georgia,serif;max-width:780px;margin:24px auto;padding:0 20px;color:#0f172a;line-height:1.5}
      h1{text-align:center;margin-bottom:4px} .meta{text-align:center;color:#475569;border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:18px}
      h3{color:#1e3a8a;margin-top:18px} li{margin-bottom:10px}
    </style></head><body><h1>${esc(paper.title)}</h1>
    <div class="meta">Duration: ${esc(paper.duration)} &bull; Max Marks: ${paper.max_marks} &bull; Difficulty: ${esc(paper.difficulty.toUpperCase())}</div>
    ${secHtml('Part A — Short Answer', paper.part_a, '5 × 2 = 10 Marks')}
    ${secHtml('Part B — Descriptive', paper.part_b, '3 × 10 = 30 Marks')}
    ${secHtml('Part C — Case Study', paper.part_c, '1 × 16 = 16 Marks')}
    <script>window.onload=()=>window.print();</script></body></html>`);
    win.document.close();
  };

  const askNextViva = async () => {
    if (!topic.trim()) {
      showToast('Enter a subject or topic first.');
      return;
    }
    setBusyViva(true);
    setEvalRes(null);
    setAnswer('');
    try {
      const { data } = await api.post('/creative/viva/question', {
        topic: topic.trim(),
        asked,
        difficulty,
      });
      setVivaQ(data);
      setAsked((prev) => [...prev, data.question]);
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(data.question);
        window.speechSynthesis.speak(u);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not fetch viva question.'));
    } finally {
      setBusyViva(false);
    }
  };

  const submitVivaAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vivaQ || !answer.trim()) return;
    setBusyViva(true);
    try {
      const { data } = await api.post<VivaEval>('/creative/viva/evaluate', {
        topic: topic.trim(),
        question: vivaQ.question,
        answer: answer.trim(),
      });
      setEvalRes(data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Evaluation failed.'));
    } finally {
      setBusyViva(false);
    }
  };

  const toggleMic = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      showToast('Voice input works best in Chrome/Edge.');
      return;
    }
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const r = new SR();
    r.lang = 'en-IN';
    r.onstart = () => setListening(true);
    r.onend = () => setListening(false);
    r.onresult = (ev: any) => {
      const t = ev.results?.[0]?.[0]?.transcript || '';
      if (t) setAnswer((p) => (p ? `${p} ${t}` : t));
    };
    recRef.current = r;
    r.start();
  };

  return (
    <PortalLayout
      variant={user?.role === 'admin' ? 'admin' : 'student'}
      title="AI Exam Paper & Mock Viva Lab"
      headerRight={<Badge variant="tertiary">Gemini Powered</Badge>}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-light-surface-container-low max-w-md">
          <button
            type="button"
            onClick={() => setTab('paper')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-lg font-label text-label-md ${
              tab === 'paper' ? 'bg-light-primary text-light-on-primary shadow-sm' : 'text-light-on-surface-variant'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" /> Question Paper
          </button>
          <button
            type="button"
            onClick={() => setTab('viva')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-lg font-label text-label-md ${
              tab === 'viva' ? 'bg-light-primary text-light-on-primary shadow-sm' : 'text-light-on-surface-variant'
            }`}
          >
            <Mic className="w-4 h-4" /> Mock Viva Voice
          </button>
        </div>

        {/* Shared Controls */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5 flex flex-col gap-1">
            <label className="font-label text-label-sm text-light-on-surface-variant">Subject / Topic</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., CS-305 Operating Systems"
              className="px-3 py-2 rounded-md border text-body-md"
            />
          </div>
          {tab === 'paper' && (
            <div className="md:col-span-4 flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant">Source Document (optional)</label>
              <select
                value={docId}
                onChange={(e) => setDocId(e.target.value === '' ? '' : Number(e.target.value))}
                className="px-3 py-2 rounded-md border text-body-md"
              >
                <option value="">Use topic / KB search</option>
                {docs.map((d) => (
                  <option key={d.id} value={d.id}>{d.title}</option>
                ))}
              </select>
            </div>
          )}
          <div className={`${tab === 'paper' ? 'md:col-span-3' : 'md:col-span-4'} flex flex-col gap-1`}>
            <label className="font-label text-label-sm text-light-on-surface-variant">Difficulty</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as any)}
              className="px-3 py-2 rounded-md border text-body-md"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard (University Honors)</option>
            </select>
          </div>
          {tab === 'viva' && (
            <div className="md:col-span-3">
              <button
                type="button"
                disabled={busyViva}
                onClick={askNextViva}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md disabled:opacity-60"
              >
                {busyViva ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{vivaQ ? 'Next Viva Question' : 'Start Viva'}</span>
              </button>
            </div>
          )}
        </section>

        {tab === 'paper' ? (
          <div className="flex flex-col gap-4">
            <form onSubmit={handleGeneratePaper} className="flex flex-wrap gap-3 items-center">
              <button
                type="submit"
                disabled={genPaper}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-60 shadow-sm"
              >
                {genPaper ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{genPaper ? 'Drafting Question Paper...' : 'Generate Model Question Paper'}</span>
              </button>
              {paper && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    <span>{showKey ? 'Hide Answer Key' : 'Show Answer Key'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={printPaper}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print / PDF</span>
                  </button>
                </>
              )}
            </form>

            {paper && (
              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-6">
                <div className="text-center border-b border-light-outline-variant pb-4">
                  <Badge variant="secondary">{paper.difficulty.toUpperCase()} LEVEL</Badge>
                  <h2 className="font-headline text-headline-md text-light-on-surface mt-2">{paper.title}</h2>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant mt-1">
                    Duration: {paper.duration} · Maximum Marks: {paper.max_marks}
                  </p>
                </div>

                {[
                  { title: 'Part A — Short Answer (5 × 2 = 10 Marks)', items: paper.part_a },
                  { title: 'Part B — Descriptive (3 × 10 = 30 Marks)', items: paper.part_b },
                  { title: 'Part C — Case Study (1 × 16 = 16 Marks)', items: paper.part_c },
                ].map((sec) => (
                  <section key={sec.title} className="flex flex-col gap-3">
                    <h3 className="font-headline text-headline-sm text-light-secondary">{sec.title}</h3>
                    <ol className="list-decimal pl-5 flex flex-col gap-3">
                      {sec.items.map((item, idx) => (
                        <li key={idx} className="font-body text-body-md text-light-on-surface">
                          <p>{item.q}</p>
                          {showKey && (
                            <p className="mt-1.5 p-2.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-body-sm text-light-on-surface-variant">
                              <strong className="text-emerald-700">Answer Key: </strong>
                              {item.answer}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  </section>
                ))}
              </article>
            )}
          </div>
        ) : (
          /* ================= MOCK VIVA ================= */
          <div className="flex flex-col gap-5">
            {!vivaQ ? (
              <div className="bg-light-surface-container-lowest border border-dashed border-light-outline rounded-xl p-10 text-center flex flex-col items-center gap-3">
                <Mic className="w-10 h-10 text-light-secondary" />
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  Practice Like a Real University Viva
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                  Click <strong>Start Viva</strong> above. CampusGPT speaks the examiner&apos;s question aloud — answer by <strong>voice mic or typing</strong> (English or Tanglish!) and get an instant score out of 10.
                </p>
              </div>
            ) : (
              <>
                <div className="bg-light-primary text-light-on-primary rounded-xl p-6 shadow-md flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm uppercase tracking-wider opacity-85">
                      Examiner Question #{asked.length} · {vivaQ.focus_area}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        window.speechSynthesis?.cancel();
                        window.speechSynthesis?.speak(new SpeechSynthesisUtterance(vivaQ.question));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 font-label text-label-sm"
                    >
                      <Volume2 className="w-4 h-4" /> Replay
                    </button>
                  </div>
                  <p className="font-headline text-headline-sm leading-snug">{vivaQ.question}</p>
                  <p className="font-body text-body-sm opacity-80">Hint: {vivaQ.hint}</p>
                </div>

                <form
                  onSubmit={submitVivaAnswer}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-3"
                >
                  <textarea
                    rows={4}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Speak with the microphone or type your viva answer (English or Tanglish)..."
                    className="w-full px-3 py-2.5 rounded-md border text-body-md"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={toggleMic}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md border font-label text-label-md ${
                        listening
                          ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                          : 'border-light-outline-variant text-light-on-surface hover:border-light-secondary'
                      }`}
                    >
                      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-light-secondary" />}
                      <span>{listening ? 'Listening...' : 'Speak Answer'}</span>
                    </button>
                    <button
                      type="submit"
                      disabled={busyViva || !answer.trim()}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-50"
                    >
                      {busyViva ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      <span>Evaluate My Answer</span>
                    </button>
                  </div>
                </form>

                {evalRes && (
                  <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-4">
                    <div className="flex flex-wrap items-center gap-5">
                      <AttendanceRing
                        percent={Math.min(100, evalRes.score * 10)}
                        size={96}
                        strokeWidth={9}
                        label={`${evalRes.score}/10`}
                      />
                      <div>
                        <Badge variant={evalRes.score >= 7 ? 'success' : evalRes.score >= 5 ? 'warning' : 'error'}>
                          {evalRes.verdict}
                        </Badge>
                        <h3 className="font-headline text-headline-md text-light-on-surface mt-1">
                          Viva Score: {evalRes.score} / 10
                        </h3>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                        <p className="font-title text-title-md text-emerald-700 mb-1.5 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" /> Strengths
                        </p>
                        <ul className="list-disc pl-5 text-body-sm text-light-on-surface-variant flex flex-col gap-1">
                          {evalRes.strengths.map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                      <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/30">
                        <p className="font-title text-title-md text-amber-700 mb-1.5">Improvements</p>
                        <ul className="list-disc pl-5 text-body-sm text-light-on-surface-variant flex flex-col gap-1">
                          {evalRes.improvements.map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                    </div>

                    <div className="p-4 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
                      <p className="font-title text-title-sm text-light-secondary mb-1">Ideal Model Answer</p>
                      <p className="font-body text-body-md text-light-on-surface">{evalRes.model_answer}</p>
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </PortalLayout>
  );
};
