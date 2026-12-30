import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Building2,
  CalendarCheck,
  Calculator,
  Database,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { GlobalSearchResult } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface QuickLink {
  label: string;
  to: string;
  category: string;
  icon: React.FC<{ className?: string }>;
  adminOnly?: boolean;
}

const QUICK_LINKS: QuickLink[] = [
  { label: 'Dashboard', to: '/student', category: 'Page', icon: LayoutDashboard },
  { label: 'AI Chat Assistant', to: '/chat', category: 'Page', icon: Bot },
  { label: 'Smart Study Studio (Notes, Quiz, Flashcards, Mind Map, Photo)', to: '/study-studio', category: 'Page', icon: Sparkles },
  { label: 'AI Exam Paper & Mock Viva Voice Lab', to: '/exam-lab', category: 'Page', icon: GraduationCap },
  { label: 'Smart Study Planner & Exam Countdowns', to: '/planner', category: 'Page', icon: CalendarCheck },
  { label: 'AI Placement Resume & Interview Coach', to: '/career', category: 'Page', icon: Building2 },
  { label: 'Attendance Portal & Live QR Check-In', to: '/attendance', category: 'Page', icon: CalendarCheck },
  { label: 'Student Tools (GPA/CGPA & Task Tracker)', to: '/tools', category: 'Page', icon: Calculator },
  { label: 'My Academics & Timetable', to: '/academics', category: 'Page', icon: GraduationCap },
  { label: 'Campus Resources', to: '/resources', category: 'Page', icon: Building2 },
  { label: 'Announcements & Events', to: '/announcements', category: 'Page', icon: Megaphone },
  { label: 'Document Center', to: '/documents', category: 'Page', icon: FolderOpen },
  { label: 'Admin Dashboard', to: '/admin', category: 'Admin', icon: LayoutDashboard, adminOnly: true },
  { label: 'Manage Academics (CRUD)', to: '/admin/academics', category: 'Admin', icon: GraduationCap, adminOnly: true },
  { label: 'Knowledge Base Management', to: '/admin/knowledge-base', category: 'Admin', icon: Database, adminOnly: true },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      return;
    }
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await api.get<{ results: GlobalSearchResult[] }>('/search', {
          params: { q: trimmed },
        });
        setResults(data.results || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query, open]);

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return QUICK_LINKS.filter((item) => {
      if (item.adminOnly && user?.role !== 'admin') return false;
      if (!q) return true;
      return item.label.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
    });
  }, [query, user?.role]);

  if (!open) return null;

  const go = (to: string) => {
    navigate(to);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global quick search"
      className="fixed inset-0 z-[70] bg-slate-950/50 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-light-outline-variant">
          <Search className="w-5 h-5 text-light-secondary shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, courses, documents, events, study notes..."
            className="flex-1 bg-transparent border-0 focus:ring-0 focus:outline-none text-body-md text-light-on-surface placeholder:text-light-outline"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 text-light-outline hover:text-light-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 flex flex-col gap-3">
          {query.trim() && (
            <button
              type="button"
              onClick={() => go(`/chat?q=${encodeURIComponent(query.trim())}`)}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-light-primary text-light-on-primary text-left"
            >
              <span className="flex items-center gap-2 text-label-md font-label truncate">
                <Bot className="w-4 h-4 shrink-0" />
                Ask CampusGPT AI: &ldquo;{query.trim()}&rdquo;
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}

          {filteredPages.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="px-2 text-label-sm font-label text-light-outline uppercase tracking-wide">
                Quick Navigation
              </p>
              {filteredPages.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => go(item.to)}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg hover:bg-light-surface-container-low text-left transition-colors"
                  >
                    <span className="flex items-center gap-2.5 text-body-md text-light-on-surface">
                      <Icon className="w-4 h-4 text-light-secondary shrink-0" />
                      {item.label}
                    </span>
                    <span className="text-label-sm text-light-outline">{item.category}</span>
                  </button>
                );
              })}
            </div>
          )}

          {query.trim() && (
            <div className="flex flex-col gap-1">
              <p className="px-2 text-label-sm font-label text-light-outline uppercase tracking-wide">
                {loading ? 'Searching university records...' : `Matches (${results.length})`}
              </p>
              {results.map((r, idx) => (
                <button
                  key={`${r.type}-${idx}-${r.title}`}
                  type="button"
                  onClick={() => go(r.to)}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg hover:bg-light-surface-container-low text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-title-md text-light-on-surface truncate">{r.title}</p>
                    <p className="text-body-sm text-light-on-surface-variant truncate">{r.subtitle}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-label-sm bg-light-surface-container-low text-light-primary shrink-0">
                    {r.type}
                  </span>
                </button>
              ))}
              {!loading && results.length === 0 && (
                <p className="px-3 py-2 text-body-sm text-light-outline">
                  No direct records found. Try pressing the AI button above to ask CampusGPT.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-light-outline-variant flex items-center justify-between text-label-sm text-light-outline">
          <span>Shortcut: Ctrl + K</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
};
