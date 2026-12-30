import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bot,
  Copy,
  Download,
  FileText,
  ImagePlus,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Printer,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { MarkdownMessage } from '../components/MarkdownMessage';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, API_BASE_URL, getApiErrorMessage, getStoredToken, resolveMediaUrl } from '../lib/api';
import type { ChatMessage, Conversation } from '../types';

const STUDENT_PROMPTS = [
  'List all courses and instructors.',
  'Explain deadlocks in CS-305.',
  'Show the Big-O complexity table from CS-301.',
  'Show the examination timetable.',
  'What is the CGPA grading scale and scholarship rule?',
  'What are the library opening hours?',
];

const FACULTY_PROMPTS = [
  'What are the faculty office hours and grading deadlines?',
  'List all courses and instructors.',
  'Show the examination timetable.',
  'What is the attendance policy?',
  'Explain Bayes theorem from MA-204.',
  'What documents are available in the knowledge base?',
];

export const AiChatPage: React.FC = () => {
  const { user } = useAuth();
  const suggestedPrompts = user?.role === 'faculty' ? FACULTY_PROMPTS : STUDENT_PROMPTS;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<number | null>(null);
  const [loadingConv, setLoadingConv] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedCitation, setExpandedCitation] = useState<string | null>(null);

  // Voice input & TTS
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const recognitionRef = useRef<any>(null);

  // Photo upload inside AI Chat
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [searchParams, setSearchParams] = useSearchParams();
  const initialQueryHandled = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    if (!selectedImage) {
      setImagePreview(null);
      return;
    }
    const url = URL.createObjectURL(selectedImage);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedImage]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
        window.speechSynthesis?.cancel();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      const { data } = await api.get<Conversation[]>('/chat/conversations');
      setConversations(data);
      return data;
    } catch {
      return [];
    }
  }, []);

  const selectConversation = useCallback(async (id: number) => {
    setActiveId(id);
    setLoadingConv(true);
    setError(null);
    try {
      const { data } = await api.get<Conversation>(`/chat/conversations/${id}`);
      setMessages(data.messages || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load conversation.'));
    } finally {
      setLoadingConv(false);
    }
  }, []);

  const ensureConversation = useCallback(
    async (titleHint: string, overrideId?: number | null): Promise<number> => {
      if (overrideId) return overrideId;
      if (activeId) return activeId;
      const { data: created } = await api.post<Conversation>('/chat/conversations', {
        title: titleHint.slice(0, 60) || 'New conversation',
      });
      setActiveId(created.id);
      return created.id;
    },
    [activeId]
  );

  const sendImageMessage = useCallback(
    async (file: File, caption: string, convIdOverride?: number | null) => {
      setError(null);
      setSending(true);
      setSelectedImage(null);
      setInput('');
      let tempId: number | null = null;
      try {
        const targetId = await ensureConversation(`Image: ${file.name}`, convIdOverride);
        tempId = Date.now();
        setMessages((prev) => [
          ...prev,
          {
            id: tempId!,
            conversation_id: targetId,
            role: 'user',
            content: caption.trim() || `Analyze uploaded image: ${file.name}`,
            citations: [],
            answered: true,
            attachment_name: file.name,
            created_at: new Date().toISOString(),
          },
        ]);

        const fd = new FormData();
        fd.append('file', file);
        fd.append('prompt', caption.trim());
        const { data } = await api.post<{ user_message: ChatMessage; assistant_message: ChatMessage }>(
          `/chat/conversations/${targetId}/messages/image`,
          fd,
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempId),
          data.user_message,
          data.assistant_message,
        ]);
        await loadConversations();
      } catch (err) {
        if (tempId !== null) setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setError(getApiErrorMessage(err, 'Failed to analyze image.'));
      } finally {
        setSending(false);
      }
    },
    [ensureConversation, loadConversations]
  );

  const sendMessage = useCallback(
    async (text: string, convIdOverride?: number | null) => {
      if (selectedImage) {
        await sendImageMessage(selectedImage, text, convIdOverride);
        return;
      }
      const trimmed = text.trim();
      if (!trimmed || sending) return;
      setError(null);
      setSending(true);
      setInput('');
      const tempUserId = Date.now();
      const tempAsstId = Date.now() + 1;

      try {
        const targetId = await ensureConversation(trimmed, convIdOverride);
        setMessages((prev) => [
          ...prev,
          {
            id: tempUserId,
            conversation_id: targetId,
            role: 'user',
            content: trimmed,
            citations: [],
            answered: true,
            created_at: new Date().toISOString(),
          },
        ]);

        // Try real SSE streaming endpoint first
        const token = getStoredToken();
        const resp = await fetch(`${API_BASE_URL}/chat/conversations/${targetId}/messages/stream`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ content: trimmed }),
        });

        if (!resp.ok || !resp.body) {
          throw new Error(`Stream unavailable (${resp.status})`);
        }

        setStreamingMsgId(tempAsstId);
        setMessages((prev) => [
          ...prev,
          {
            id: tempAsstId,
            conversation_id: targetId,
            role: 'assistant',
            content: '',
            citations: [],
            answered: true,
            created_at: new Date().toISOString(),
          },
        ]);

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let streamedText = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';
          for (const block of parts) {
            const line = block.trim();
            if (!line.startsWith('data:')) continue;
            const payloadStr = line.slice(5).trim();
            if (!payloadStr) continue;
            const evt = JSON.parse(payloadStr);
            if (evt.type === 'meta' && evt.user_message) {
              setMessages((prev) =>
                prev.map((m) => (m.id === tempUserId ? evt.user_message : m))
              );
            } else if (evt.type === 'delta' && typeof evt.text === 'string') {
              streamedText += evt.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === tempAsstId ? { ...m, content: streamedText } : m))
              );
            } else if (evt.type === 'done' && evt.assistant_message) {
              setMessages((prev) =>
                prev.map((m) => (m.id === tempAsstId ? evt.assistant_message : m))
              );
            }
          }
        }
        setStreamingMsgId(null);
        await loadConversations();
      } catch (err) {
        setStreamingMsgId(null);
        setMessages((prev) => prev.filter((m) => m.id !== tempUserId && m.id !== tempAsstId));
        setInput(trimmed);
        setError(getApiErrorMessage(err, 'Failed to get AI response.'));
      } finally {
        setSending(false);
      }
    },
    [ensureConversation, loadConversations, selectedImage, sendImageMessage, sending]
  );

  const qFromUrl = searchParams.get('q');
  const cFromUrl = searchParams.get('c');

  useEffect(() => {
    (async () => {
      const list = await loadConversations();
      if (qFromUrl) {
        if (initialQueryHandled.current) return;
        initialQueryHandled.current = true;
        setSearchParams({}, { replace: true });
        await sendMessage(qFromUrl, null);
        initialQueryHandled.current = false;
        return;
      }
      if (cFromUrl && !Number.isNaN(Number(cFromUrl))) {
        await selectConversation(Number(cFromUrl));
        return;
      }
      if (list.length > 0 && activeId === null) {
        await selectConversation(list[0].id);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qFromUrl, cFromUrl]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleNewChat = () => {
    setActiveId(null);
    setMessages([]);
    setError(null);
    setExpandedCitation(null);
    setSelectedImage(null);
  };

  const handleDeleteConversation = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.delete(`/chat/conversations/${id}`);
      const next = conversations.filter((c) => c.id !== id);
      setConversations(next);
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
      showToast('Conversation deleted.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Delete failed.'));
    }
  };

  const handleCopy = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      showToast('Response copied to clipboard.');
    } catch {
      showToast('Clipboard unavailable in this browser.');
    }
  };

  const handleSpeak = (msg: ChatMessage) => {
    const synth = window.speechSynthesis;
    if (!synth) {
      showToast('Text-to-speech is not supported in this browser.');
      return;
    }
    if (speakingId === msg.id) {
      synth.cancel();
      setSpeakingId(null);
      return;
    }
    synth.cancel();
    const clean = msg.content.replace(/[#*`|>_-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = 1.0;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    synth.speak(utter);
  };

  const handleToggleMic = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Voice input is not supported in this browser (try Chrome/Edge).');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setListening(false);
      showToast('Microphone input stopped or permission denied.');
    };
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    recognitionRef.current = rec;
    rec.start();
  };

  const handleExportMarkdown = () => {
    if (messages.length === 0) {
      showToast('No messages to export yet.');
      return;
    }
    const activeTitle = conversations.find((c) => c.id === activeId)?.title || 'CampusGPT Chat';
    const md = [
      `# ${activeTitle}`,
      `*Exported from CampusGPT on ${new Date().toLocaleString()}*`,
      '',
      ...messages.map((m) => `### ${m.role === 'user' ? 'You' : 'CampusGPT'}\n\n${m.content}\n`),
    ].join('\n---\n\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTitle.replace(/[^a-z0-9]+/gi, '_').slice(0, 40) || 'campusgpt_chat'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Chat exported as Markdown.');
  };

  const handleExportPrintPdf = () => {
    if (messages.length === 0) {
      showToast('No messages to export yet.');
      return;
    }
    const activeTitle = conversations.find((c) => c.id === activeId)?.title || 'CampusGPT Chat';
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const win = window.open('', '_blank');
    if (!win) {
      showToast('Allow pop-ups to export printable PDF.');
      return;
    }
    win.document.write(`<!doctype html><html><head><title>${esc(activeTitle)}</title><style>
      body{font-family:Inter,Segoe UI,Arial,sans-serif;max-width:780px;margin:24px auto;padding:0 16px;color:#0f172a;line-height:1.55}
      h1{color:#1e3a8a;border-bottom:2px solid #2563eb;padding-bottom:8px}
      .msg{margin:14px 0;padding:12px 16px;border-radius:10px;border:1px solid #cbd5e1;white-space:pre-wrap}
      .user{background:#eff6ff;border-color:#93c5fd}
      .assistant{background:#f8fafc}
      .role{font-size:11px;font-weight:700;text-transform:uppercase;color:#4f46e5;margin-bottom:6px}
    </style></head><body><h1>${esc(activeTitle)}</h1><p><small>Exported from CampusGPT · ${esc(new Date().toLocaleString())}</small></p>
    ${messages.map((m) => `<div class="msg ${m.role}"><div class="role">${m.role === 'user' ? 'You' : 'CampusGPT'}</div>${esc(m.content)}</div>`).join('')}
    <script>window.onload=()=>window.print();</script></body></html>`);
    win.document.close();
  };

  const handleFeedback = async (msgId: number, rating: 'up' | 'down') => {
    try {
      await api.post(`/chat/messages/${msgId}/feedback`, { rating });
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, feedback: rating } : m)));
      showToast(rating === 'up' ? 'Marked helpful — thank you!' : 'Feedback recorded for admin review.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not submit feedback.'));
    }
  };

  const handleRegenerate = async (msgId: number) => {
    if (sending) return;
    setSending(true);
    try {
      const { data } = await api.post<ChatMessage>(`/chat/messages/${msgId}/regenerate`);
      setMessages((prev) => prev.map((m) => (m.id === msgId ? data : m)));
      showToast('Response regenerated from latest knowledge base.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Regeneration failed.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <PortalLayout
      variant="student"
      title="AI Chat Assistant"
      headerRight={
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Badge variant="tertiary" className="hidden md:inline-flex">
            Voice · Photo OCR · SSE
          </Badge>
          {messages.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportMarkdown}
                title="Export chat as Markdown"
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-secondary font-label text-label-sm"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">MD</span>
              </button>
              <button
                type="button"
                onClick={handleExportPrintPdf}
                title="Print / Save chat as PDF"
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-secondary font-label text-label-sm"
              >
                <Printer className="w-4 h-4" />
                <span className="hidden sm:inline">PDF</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-light-primary text-light-on-primary shadow-sm font-label text-label-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New chat</span>
          </button>
        </div>
      }
    >
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 min-h-[calc(100vh-4rem)]">
        {/* Conversation History Sidebar */}
        <section
          aria-label="Previous Conversations"
          className="hidden xl:flex xl:col-span-3 border-r border-light-outline-variant bg-light-surface-container-lowest p-4 flex-col gap-3 overflow-y-auto"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">Recent Threads</span>
            <span className="font-label text-label-sm text-light-outline">{conversations.length}</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => !sending && selectConversation(conv.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && !sending && selectConversation(conv.id)}
                className={`group flex items-center justify-between gap-2 p-3 rounded text-left cursor-pointer transition-colors ${
                  activeId === conv.id
                    ? 'bg-light-secondary-container/60 text-light-primary font-title text-title-md'
                    : 'hover:bg-light-surface-container-low text-light-on-surface-variant font-body text-body-md'
                }`}
              >
                <span className="truncate">{conv.title}</span>
                <button
                  type="button"
                  onClick={(e) => handleDeleteConversation(conv.id, e)}
                  aria-label="Delete conversation"
                  className="opacity-0 group-hover:opacity-100 text-light-outline hover:text-light-error transition-opacity"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {conversations.length === 0 && (
              <p className="p-3 font-body text-body-sm text-light-outline">
                Your saved threads will appear here.
              </p>
            )}
          </div>
        </section>

        {/* Main Chat Area */}
        <main className="xl:col-span-9 flex flex-col justify-between bg-light-surface">
          {conversations.length > 0 && (
            <div className="xl:hidden border-b border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 flex items-center gap-2 overflow-x-auto">
              <span className="font-label text-label-sm text-light-outline shrink-0">Threads:</span>
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm shrink-0 max-w-[160px] truncate ${
                    activeId === conv.id
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
                      : 'bg-light-surface-container-low text-light-on-surface-variant'
                  }`}
                >
                  {conv.title}
                </button>
              ))}
            </div>
          )}

          <div className="p-4 sm:p-6 lg:p-8 max-w-4xl w-full mx-auto flex flex-col gap-6 flex-1">
            {/* Welcome Card */}
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex items-start gap-4 shadow-sm">
              <div className="w-10 h-10 rounded-full bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Welcome to CampusGPT Assistant
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                  Ask by typing or <strong>voice mic</strong>, or <strong>upload any notes/slide/diagram photo</strong> for inch-by-inch analysis and clear structured notes. Every campus answer cites official university documents.
                </p>
              </div>
            </div>

            {/* Suggested Prompts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {suggestedPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sending}
                  onClick={() => sendMessage(prompt)}
                  className="text-left p-3.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-secondary transition-colors disabled:opacity-60"
                >
                  <p className="font-title text-title-md text-light-on-surface">{prompt}</p>
                </button>
              ))}
            </div>

            {error && (
              <div className="p-3.5 rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
                {error}
              </div>
            )}

            {loadingConv ? (
              <div className="flex items-center justify-center py-10 gap-2 text-light-on-surface-variant">
                <Loader2 className="w-5 h-5 animate-spin text-light-secondary" />
                <span className="font-body text-body-sm">Loading conversation...</span>
              </div>
            ) : messages.length === 0 && !sending ? (
              <div className="bg-light-surface-container-lowest border border-dashed border-light-outline rounded-lg p-8 text-center flex flex-col items-center gap-2">
                <MessageSquare className="w-8 h-8 text-light-tertiary" />
                <p className="font-title text-title-md text-light-on-surface">Start a new conversation</p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Pick a prompt, speak with the mic, or attach a photo below.
                </p>
              </div>
            ) : (
              messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="bg-light-primary text-light-on-primary px-5 py-3.5 rounded-lg max-w-xl shadow-sm flex flex-col gap-2">
                      {msg.attachment_url && (
                        <img
                          src={resolveMediaUrl(msg.attachment_url)}
                          alt={msg.attachment_name || 'Uploaded image'}
                          className="max-h-56 rounded-md object-contain bg-black/15 border border-white/25"
                        />
                      )}
                      {!msg.attachment_url && msg.attachment_name && (
                        <span className="text-label-sm opacity-90">📎 {msg.attachment_name}</span>
                      )}
                      <p className="font-body text-body-md whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex items-start gap-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-light-tertiary text-light-on-tertiary flex items-center justify-center shrink-0 shadow-sm">
                      <Bot className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4">
                      {!msg.answered && (
                        <Badge variant="warning" className="self-start">
                          Insufficient info in knowledge base · Logged for admin review
                        </Badge>
                      )}

                      {msg.content ? (
                        <MarkdownMessage content={msg.content} />
                      ) : (
                        <span className="inline-flex items-center gap-2 text-body-sm text-light-on-surface-variant">
                          <Loader2 className="w-4 h-4 animate-spin text-light-secondary" />
                          Thinking...
                        </span>
                      )}

                      {msg.citations && msg.citations.length > 0 && (
                        <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-label text-label-sm text-light-outline">Sources:</span>
                            {msg.citations.map((cit, idx) => {
                              const key = `${msg.id}-${idx}`;
                              const open = expandedCitation === key;
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => setExpandedCitation(open ? null : key)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm hover:opacity-90"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>
                                    {cit.document_name}
                                    {cit.page_number ? ` · p.${cit.page_number}` : ''}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          {expandedCitation && expandedCitation.startsWith(`${msg.id}-`) && (() => {
                            const citIdx = Number(expandedCitation.split('-')[1]);
                            const cit = msg.citations[citIdx];
                            if (!cit) return null;
                            return (
                              <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body flex flex-col gap-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-title text-title-md text-light-primary">
                                    {cit.document_name}
                                    {cit.page_number ? ` (Page ${cit.page_number})` : ''}
                                  </span>
                                  <Link to="/documents" className="font-label text-label-sm text-light-secondary hover:underline">
                                    Open in Document Center
                                  </Link>
                                </div>
                                <p className="text-light-on-surface-variant whitespace-pre-wrap">{cit.excerpt}</p>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {msg.follow_ups && msg.follow_ups.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {msg.follow_ups.map((fu) => (
                            <button
                              key={fu}
                              type="button"
                              onClick={() => sendMessage(fu)}
                              className="px-3 py-1.5 rounded-full border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:border-light-secondary hover:text-light-primary font-label text-label-sm transition-colors"
                            >
                              {fu}
                            </button>
                          ))}
                        </div>
                      )}

                      {streamingMsgId !== msg.id && (
                        <div className="pt-2 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-mono-sm text-light-outline">
                            CampusGPT
                            {typeof msg.retrieval_ms === 'number' ? ` · ${msg.retrieval_ms}ms` : ''}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleSpeak(msg)}
                              aria-label="Read aloud"
                              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded font-label text-label-sm ${
                                speakingId === msg.id
                                  ? 'bg-light-secondary-container text-light-primary'
                                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                              }`}
                            >
                              {speakingId === msg.id ? (
                                <Square className="w-3.5 h-3.5" />
                              ) : (
                                <Volume2 className="w-4 h-4" />
                              )}
                              <span className="hidden sm:inline">{speakingId === msg.id ? 'Stop' : 'Listen'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.content)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low font-label text-label-sm"
                            >
                              <Copy className="w-4 h-4" />
                              <span className="hidden sm:inline">Copy</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRegenerate(msg.id)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low font-label text-label-sm"
                            >
                              <RefreshCw className="w-4 h-4" />
                              <span className="hidden sm:inline">Retry</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFeedback(msg.id, 'up')}
                              aria-label="Helpful"
                              className={`p-1.5 rounded transition-colors ${
                                msg.feedback === 'up'
                                  ? 'bg-light-success-container text-light-on-success-container'
                                  : 'text-light-on-surface-variant hover:bg-light-success-container hover:text-light-on-success-container'
                              }`}
                            >
                              <ThumbsUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFeedback(msg.id, 'down')}
                              aria-label="Not helpful"
                              className={`p-1.5 rounded transition-colors ${
                                msg.feedback === 'down'
                                  ? 'bg-light-error-container text-light-on-error-container'
                                  : 'text-light-on-surface-variant hover:bg-light-error-container hover:text-light-on-error-container'
                              }`}
                            >
                              <ThumbsDown className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )
              )
            )}

            {sending && streamingMsgId === null && (
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-full bg-light-tertiary text-light-on-tertiary flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="flex-1 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 shadow-sm flex items-center gap-3">
                  <Loader2 className="w-4 h-4 animate-spin text-light-secondary" />
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Analyzing your request &amp; preparing clear structured notes...
                  </span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Sticky Composer */}
          <div className="sticky bottom-0 bg-light-surface/95 border-t border-light-outline-variant p-4 sm:px-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="max-w-4xl mx-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-3 shadow-sm flex flex-col gap-2"
            >
              {imagePreview && selectedImage && (
                <div className="flex items-center gap-3 p-2 rounded-md bg-light-surface-container-low border border-light-outline-variant">
                  <img src={imagePreview} alt="Preview" className="w-14 h-14 object-cover rounded" />
                  <div className="min-w-0 flex-1">
                    <p className="text-title-md text-light-on-surface truncate">{selectedImage.name}</p>
                    <p className="text-body-sm text-light-on-surface-variant">
                      Ready for inch-by-inch analysis &amp; clear structured notes
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedImage(null)}
                    aria-label="Remove image"
                    className="p-1 text-light-outline hover:text-light-error"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage(input);
                  }
                }}
                placeholder={
                  selectedImage
                    ? 'Optional: Add a question about this photo (or just press Send for full notes)...'
                    : 'Ask CampusGPT anything, speak with the mic, or attach a notes/slide photo...'
                }
                className="w-full border-0 bg-transparent resize-none text-light-on-surface placeholder:text-light-outline font-body text-body-md focus:ring-0 focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                <div className="flex items-center gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setSelectedImage(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload photo / notes image for inch-by-inch AI analysis"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-secondary font-label text-label-sm"
                  >
                    <ImagePlus className="w-4 h-4 text-light-secondary" />
                    <span className="hidden sm:inline">Photo Notes</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    title={listening ? 'Stop voice input' : 'Speak your question'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border font-label text-label-sm ${
                      listening
                        ? 'bg-red-500 text-white border-red-500 animate-pulse'
                        : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-secondary'
                    }`}
                  >
                    {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-light-secondary" />}
                    <span className="hidden sm:inline">{listening ? 'Listening...' : 'Voice'}</span>
                  </button>
                  <span className="hidden md:inline font-label text-label-sm text-light-outline ml-2">
                    Enter to send · Shift+Enter newline
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={sending || (!input.trim() && !selectedImage)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary shadow-sm disabled:opacity-50 font-label text-label-lg transition-colors"
                >
                  <span>{selectedImage ? 'Analyze Photo' : 'Send'}</span>
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </main>
      </div>
    </PortalLayout>
  );
};
