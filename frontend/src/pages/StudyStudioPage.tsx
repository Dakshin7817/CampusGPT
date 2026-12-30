import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  ImagePlus,
  Layers,
  Loader2,
  Printer,
  RotateCw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { MarkdownMessage } from '../components/MarkdownMessage';
import { MindMapView, type MindMapData } from '../components/MindMapView';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage, resolveMediaUrl } from '../lib/api';
import type { DocumentItem, FlashcardItem, QuizQuestion, StudyNote } from '../types';

type SourceTab = 'document' | 'topic' | 'image';
type OutputMode = 'notes' | 'summary' | 'quiz' | 'flashcards' | 'mindmap';

export const StudyStudioPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [sourceTab, setSourceTab] = useState<SourceTab>('document');
  const [mode, setMode] = useState<OutputMode>('notes');
  const [audience, setAudience] = useState<'student' | 'faculty'>(
    user?.role === 'faculty' ? 'faculty' : 'student'
  );

  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [docId, setDocId] = useState<number | null>(null);
  const [topic, setTopic] = useState('');
  const [rawText, setRawText] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imagePrompt, setImagePrompt] = useState('');

  const [savedNotes, setSavedNotes] = useState<StudyNote[]>([]);
  const [activeNote, setActiveNote] = useState<StudyNote | null>(null);
  const [mindMap, setMindMap] = useState<MindMapData | null>(null);
  const [generating, setGenerating] = useState(false);

  // Interactive Quiz State
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Interactive Flashcard State
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const loadData = useCallback(async () => {
    try {
      const [docsRes, notesRes] = await Promise.all([
        api.get<DocumentItem[]>('/documents'),
        api.get<StudyNote[]>('/study/notes'),
      ]);
      const indexed = docsRes.data.filter((d) => d.status === 'indexed');
      setDocs(indexed);
      if (indexed.length > 0) setDocId((prev) => prev ?? indexed[0].id);
      setSavedNotes(notesRes.data);
    } catch {
      // ignore initial error
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNote = (note: StudyNote) => {
    setMindMap(null);
    setActiveNote(note);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setCardIndex(0);
    setFlipped(false);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating) return;
    setGenerating(true);
    try {
      if (sourceTab === 'image') {
        if (!imageFile) {
          showToast('Please select a photo/image first.');
          setGenerating(false);
          return;
        }
        const fd = new FormData();
        fd.append('file', imageFile);
        fd.append('prompt', imagePrompt.trim());
        fd.append('audience', audience);
        const { data } = await api.post<StudyNote>('/study/analyze-image', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        openNote(data);
        setSavedNotes((prev) => [data, ...prev]);
        showToast('Image analyzed inch by inch into clear structured notes!');
      } else if (mode === 'mindmap') {
        const { data } = await api.post<MindMapData>('/creative/mindmap', {
          document_id: sourceTab === 'document' ? docId : null,
          topic: sourceTab === 'topic' ? topic.trim() : undefined,
          raw_text: sourceTab === 'topic' ? rawText.trim() : undefined,
        });
        setActiveNote(null);
        setMindMap(data);
        showToast('Interactive Mind Map generated! Click any node to explore.');
      } else {
        setMindMap(null);
        const { data } = await api.post<StudyNote>('/study/generate', {
          document_id: sourceTab === 'document' ? docId : null,
          topic: sourceTab === 'topic' ? topic.trim() : undefined,
          raw_text: sourceTab === 'topic' ? rawText.trim() : undefined,
          mode,
          audience,
        });
        openNote(data);
        setSavedNotes((prev) => [data, ...prev]);
        showToast(`Generated ${mode} successfully!`);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Generation failed.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteNote = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.delete(`/study/notes/${id}`);
      setSavedNotes((prev) => prev.filter((n) => n.id !== id));
      if (activeNote?.id === id) setActiveNote(null);
      showToast('Note deleted.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not delete note.'));
    }
  };

  const exportMarkdown = (note: StudyNote) => {
    const blob = new Blob([note.content_md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${note.title.replace(/[^a-z0-9]+/gi, '_').slice(0, 40) || 'study_notes'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Notes downloaded as Markdown.');
  };

  const printNotes = (note: StudyNote) => {
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const win = window.open('', '_blank');
    if (!win) {
      showToast('Allow pop-ups to print/save PDF.');
      return;
    }
    win.document.write(`<!doctype html><html><head><title>${esc(note.title)}</title><style>
      body{font-family:Inter,Segoe UI,Arial,sans-serif;max-width:800px;margin:24px auto;padding:0 16px;color:#0f172a;line-height:1.58;white-space:pre-wrap}
      h1{color:#1e3a8a;border-bottom:2px solid #2563eb;padding-bottom:6px}
    </style></head><body><h1>${esc(note.title)}</h1>${esc(note.content_md)}<script>window.onload=()=>window.print();</script></body></html>`);
    win.document.close();
  };

  const quizItems: QuizQuestion[] = activeNote?.mode === 'quiz' ? (activeNote.structured as QuizQuestion[]) : [];
  const flashcards: FlashcardItem[] = activeNote?.mode === 'flashcards' ? (activeNote.structured as FlashcardItem[]) : [];
  const quizScore = quizItems.reduce((acc, q, idx) => acc + (quizAnswers[idx] === q.correct_index ? 1 : 0), 0);

  return (
    <PortalLayout
      variant={user?.role === 'admin' ? 'admin' : 'student'}
      title="Smart Study Studio"
      headerRight={
        <Badge variant="tertiary">
          <Sparkles className="w-3.5 h-3.5 mr-1 inline" />
          Research Notes · Quiz · Flashcards · Photo OCR
        </Badge>
      }
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Generator Panel + Saved Library */}
        <div className="xl:col-span-5 flex flex-col gap-5">
          <form
            onSubmit={handleGenerate}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-sm text-light-on-surface">Create Clear AI Notes</h2>
              <div className="flex rounded-lg bg-light-surface-container-low p-0.5">
                {(['student', 'faculty'] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAudience(a)}
                    className={`px-2.5 py-1 rounded-md font-label text-label-sm capitalize ${
                      audience === a ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            {/* Source Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-light-surface-container-low">
              {(
                [
                  { id: 'document', label: 'KB Doc', icon: FileText },
                  { id: 'topic', label: 'Topic / Text', icon: BookOpen },
                  { id: 'image', label: 'Photo OCR', icon: ImagePlus },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSourceTab(t.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-md font-label text-label-sm ${
                      sourceTab === t.id
                        ? 'bg-light-primary text-light-on-primary shadow-sm'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {sourceTab === 'document' && (
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-label-sm text-light-on-surface-variant">
                  Choose Indexed University Document
                </label>
                <select
                  value={docId ?? ''}
                  onChange={(e) => setDocId(Number(e.target.value))}
                  className="px-3 py-2 rounded-md border text-body-md"
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} ({d.department})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {sourceTab === 'topic' && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-label text-label-sm text-light-on-surface-variant">
                    Topic / Subject Title
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g., Deadlocks in CS-305 or Bayes Theorem"
                    className="px-3 py-2 rounded-md border text-body-md"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label text-label-sm text-light-on-surface-variant">
                    Optional Syllabus / Raw Notes
                  </label>
                  <textarea
                    rows={4}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="Leave blank to pull automatically from the university knowledge base, or paste raw text here..."
                    className="px-3 py-2 rounded-md border text-body-sm resize-y"
                  />
                </div>
              </div>
            )}

            {sourceTab === 'image' && (
              <div className="flex flex-col gap-3">
                <div
                  onClick={() => fileRef.current?.click()}
                  className="border-2 border-dashed border-light-secondary/60 rounded-lg p-5 text-center cursor-pointer hover:border-light-primary bg-light-surface-container-low/50 flex flex-col items-center gap-2"
                >
                  {imagePreview ? (
                    <img src={imagePreview} alt="Upload preview" className="max-h-40 rounded object-contain" />
                  ) : (
                    <>
                      <ImagePlus className="w-8 h-8 text-light-secondary" />
                      <p className="font-title text-title-md text-light-on-surface">
                        Click to upload notes, slide, or whiteboard photo
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        PNG, JPG, JPEG, WEBP (up to 10 MB) — Analyzed inch by inch!
                      </p>
                    </>
                  )}
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  />
                </div>
                <input
                  type="text"
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  placeholder="Optional focus (e.g., Extract formulas & explain step-by-step)"
                  className="px-3 py-2 rounded-md border text-body-sm"
                />
              </div>
            )}

            {sourceTab !== 'image' && (
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-label-sm text-light-on-surface-variant">Output Format</label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {(
                    [
                      { id: 'notes', label: 'Deep Notes' },
                      { id: 'summary', label: 'Summary' },
                      { id: 'quiz', label: 'Quiz' },
                      { id: 'flashcards', label: 'Flashcards' },
                      { id: 'mindmap', label: 'Mind Map' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`py-2 px-2 rounded-md border font-label text-label-sm transition-colors ${
                        mode === m.id
                          ? 'bg-light-secondary-container text-light-primary border-light-secondary'
                          : 'border-light-outline-variant text-light-on-surface-variant hover:border-light-secondary'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-60 shadow-sm"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>
                {generating
                  ? 'Analyzing & Building...'
                  : sourceTab === 'image'
                  ? 'Analyze Photo & Build Clear Notes'
                  : mode === 'mindmap'
                  ? 'Generate Interactive Mind Map'
                  : `Generate ${mode === 'notes' ? 'Researched Notes' : mode.charAt(0).toUpperCase() + mode.slice(1)}`}
              </span>
            </button>
          </form>

          {/* Saved Notes History */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 shadow-sm flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md text-light-on-surface flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-light-secondary" />
                Saved Library ({savedNotes.length})
              </h3>
            </div>
            <div className="flex flex-col gap-1.5 max-h-72 overflow-y-auto">
              {savedNotes.map((n) => (
                <div
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openNote(n)}
                  onKeyDown={(e) => e.key === 'Enter' && openNote(n)}
                  className={`group flex items-center justify-between gap-2 p-2.5 rounded-md cursor-pointer border transition-colors ${
                    activeNote?.id === n.id
                      ? 'bg-light-secondary-container/60 border-light-secondary'
                      : 'border-transparent hover:bg-light-surface-container-low'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-light-on-surface truncate">{n.title}</p>
                    <p className="font-label text-label-sm text-light-outline capitalize">
                      {n.source_type} · {n.mode} · {n.audience}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteNote(n.id, e)}
                    aria-label="Delete note"
                    className="opacity-60 group-hover:opacity-100 text-light-outline hover:text-rose-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {savedNotes.length === 0 && (
                <p className="text-body-sm text-light-outline p-2">
                  Generated notes, quizzes, flashcards &amp; photo analyses are saved here automatically.
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Right: Output Viewer */}
        <div className="xl:col-span-7">
          {mindMap ? (
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-6 shadow-sm flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
                <div>
                  <Badge variant="tertiary">INTERACTIVE MIND MAP</Badge>
                  <h2 className="font-headline text-headline-sm text-light-on-surface mt-1">{mindMap.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setMindMap(null)}
                  className="font-label text-label-sm text-light-secondary hover:underline"
                >
                  Clear
                </button>
              </div>
              <MindMapView data={mindMap} />
            </article>
          ) : !activeNote ? (
            <div className="bg-light-surface-container-lowest border border-dashed border-light-outline rounded-lg p-12 text-center flex flex-col items-center gap-3 min-h-[420px] justify-center">
              <Sparkles className="w-10 h-10 text-light-secondary" />
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                Ready to Build Deep Clear Notes
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Pick a university handbook/study guide, enter any subject topic, or upload a photo of your notes/slides on the left. Works for both <strong>Students</strong> and <strong>Faculty</strong>.
              </p>
            </div>
          ) : (
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-6 shadow-sm flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-light-outline-variant">
                <div className="min-w-0">
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    <Badge variant="primary">{activeNote.mode.toUpperCase()}</Badge>
                    <Badge variant="tertiary">{activeNote.audience}</Badge>
                    <Badge variant="secondary">{activeNote.source_type}</Badge>
                  </div>
                  <h2 className="font-headline text-headline-sm text-light-on-surface">{activeNote.title}</h2>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => exportMarkdown(activeNote)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-light-outline-variant text-light-on-surface hover:border-light-secondary font-label text-label-sm"
                  >
                    <Download className="w-4 h-4" />
                    <span>MD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => printNotes(activeNote)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-light-outline-variant text-light-on-surface hover:border-light-secondary font-label text-label-sm"
                  >
                    <Printer className="w-4 h-4" />
                    <span>PDF</span>
                  </button>
                </div>
              </div>

              {activeNote.image_url && (
                <img
                  src={resolveMediaUrl(activeNote.image_url)}
                  alt={activeNote.title}
                  className="max-h-72 rounded-lg border border-light-outline-variant object-contain bg-black/5"
                />
              )}

              {/* QUIZ MODE */}
              {activeNote.mode === 'quiz' && quizItems.length > 0 ? (
                <div className="flex flex-col gap-4">
                  {quizSubmitted && (
                    <div className="p-4 rounded-lg bg-light-secondary-container/70 flex items-center justify-between">
                      <span className="font-headline text-headline-sm text-light-primary">
                        Score: {quizScore} / {quizItems.length} ({Math.round((quizScore / quizItems.length) * 100)}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setQuizAnswers({});
                          setQuizSubmitted(false);
                        }}
                        className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm"
                      >
                        Retry Quiz
                      </button>
                    </div>
                  )}

                  {quizItems.map((q, qIdx) => (
                    <div
                      key={qIdx}
                      className="p-4 rounded-lg border border-light-outline-variant bg-light-surface-container-low/40 flex flex-col gap-2.5"
                    >
                      <p className="font-title text-title-md text-light-on-surface">
                        {qIdx + 1}. {q.question.replace(/\*\*/g, '')}
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {q.options.map((opt, oIdx) => {
                          const selected = quizAnswers[qIdx] === oIdx;
                          const isCorrect = oIdx === q.correct_index;
                          let cls =
                            'border-light-outline-variant text-light-on-surface hover:border-light-secondary';
                          if (quizSubmitted) {
                            if (isCorrect) cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-800';
                            else if (selected) cls = 'border-rose-500 bg-rose-500/15 text-rose-800';
                          } else if (selected) {
                            cls = 'border-light-primary bg-light-secondary-container/70 text-light-primary';
                          }
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={quizSubmitted}
                              onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                              className={`text-left px-3 py-2 rounded-md border font-body text-body-sm flex items-center justify-between gap-2 ${cls}`}
                            >
                              <span>{opt}</span>
                              {quizSubmitted && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                              {quizSubmitted && selected && !isCorrect && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <p className="font-body text-body-sm text-light-on-surface-variant italic">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  ))}

                  {!quizSubmitted && (
                    <button
                      type="button"
                      onClick={() => setQuizSubmitted(true)}
                      className="self-start px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg"
                    >
                      Check Answers
                    </button>
                  )}
                </div>
              ) : activeNote.mode === 'flashcards' && flashcards.length > 0 ? (
                /* FLASHCARDS MODE */
                <div className="flex flex-col items-center gap-4 py-4">
                  <p className="font-label text-label-md text-light-on-surface-variant">
                    Card {cardIndex + 1} of {flashcards.length} · Click card to flip
                  </p>
                  <div
                    className="flashcard-perspective w-full max-w-lg h-60 cursor-pointer"
                    onClick={() => setFlipped((f) => !f)}
                  >
                    <div className={`flashcard-inner relative w-full h-full ${flipped ? 'is-flipped' : ''}`}>
                      <div className="flashcard-face absolute inset-0 rounded-xl bg-light-primary text-light-on-primary p-6 flex flex-col items-center justify-center text-center shadow-lg">
                        <span className="text-label-sm uppercase tracking-wider opacity-80 mb-2">
                          {flashcards[cardIndex]?.tag || 'Question'}
                        </span>
                        <p className="font-headline text-headline-sm">
                          {flashcards[cardIndex]?.front}
                        </p>
                      </div>
                      <div className="flashcard-face flashcard-back absolute inset-0 rounded-xl bg-light-surface-container-low border-2 border-light-secondary p-6 flex flex-col items-center justify-center text-center shadow-lg">
                        <span className="text-label-sm uppercase tracking-wider text-light-secondary mb-2">
                          Answer
                        </span>
                        <p className="font-body text-body-md text-light-on-surface">
                          {flashcards[cardIndex]?.back}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setFlipped(false);
                        setCardIndex((i) => (i - 1 + flashcards.length) % flashcards.length);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded border border-light-outline-variant hover:border-light-secondary font-label text-label-sm"
                    >
                      <ChevronLeft className="w-4 h-4" /> Prev
                    </button>
                    <button
                      type="button"
                      onClick={() => setFlipped((f) => !f)}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm"
                    >
                      <RotateCw className="w-4 h-4" /> Flip
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFlipped(false);
                        setCardIndex((i) => (i + 1) % flashcards.length);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded border border-light-outline-variant hover:border-light-secondary font-label text-label-sm"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <MarkdownMessage content={activeNote.content_md} />
              )}
            </article>
          )}
        </div>
      </div>
    </PortalLayout>
  );
};
