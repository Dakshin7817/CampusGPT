import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Calendar,
  Database,
  FileText,
  FolderKanban,
  GraduationCap,
  Menu,
  MessageSquare,
  Shield,
  Sparkles,
  Verified,
  X,
  Zap,
  Bot,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export const LandingPage: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewQuestion, setPreviewQuestion] = useState('');
  const navigate = useNavigate();

  const openChatWithPreview = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = previewQuestion.trim();
    navigate(q ? `/chat?q=${encodeURIComponent(q)}` : '/chat');
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <BrandLogo />

          <nav aria-label="Primary" className="hidden md:flex items-center gap-8">
            <a href="#home" className="font-label text-label-lg text-light-on-surface hover:text-light-secondary transition-colors">
              Home
            </a>
            <a href="#features" className="font-label text-label-lg text-light-on-surface-variant hover:text-light-secondary transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="font-label text-label-lg text-light-on-surface-variant hover:text-light-secondary transition-colors">
              About
            </a>
            <a href="#contact" className="font-label text-label-lg text-light-on-surface-variant hover:text-light-secondary transition-colors">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded text-light-on-surface hover:bg-light-surface-container-low"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link
              to="/login"
              className="inline-flex items-center justify-center px-4 py-2 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg transition-colors"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="hidden sm:inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary shadow-sm hover:bg-light-secondary font-label text-label-lg whitespace-nowrap shrink-0 transition-colors"
            >
              Get Started
            </Link>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-light-outline-variant bg-light-surface-container-lowest px-4 py-3 flex flex-col gap-2">
            <a href="#home" onClick={() => setMobileMenuOpen(false)} className="py-2 font-label text-label-lg text-light-on-surface">
              Home
            </a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-2 font-label text-label-lg text-light-on-surface-variant">
              Features
            </a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="py-2 font-label text-label-lg text-light-on-surface-variant">
              About
            </a>
            <a href="#contact" onClick={() => setMobileMenuOpen(false)} className="py-2 font-label text-label-lg text-light-on-surface-variant">
              Contact
            </a>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section id="home" className="py-16 lg:py-20 bg-light-surface-container-lowest border-b border-light-outline-variant">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 flex flex-col gap-6">
              <span className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-label text-label-md">
                <Sparkles className="w-4 h-4" />
                <span>University AI Knowledge Platform</span>
              </span>
              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-primary text-balance">
                Your University, One Intelligent Assistant.
              </h1>
              <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose">
                CampusGPT unifies class timetables, exam schedules, official handbooks, library hours, and campus notices into one trustworthy conversational assistant backed by Retrieval-Augmented Generation.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/chat"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-light-primary text-light-on-primary shadow-sm hover:bg-light-secondary font-label text-label-lg transition-colors"
                >
                  <MessageSquare className="w-5 h-5" />
                  <span>Try AI Assistant</span>
                </Link>
                <Link
                  to="/admin"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant shadow-sm hover:bg-light-surface-container-low font-label text-label-lg transition-colors"
                >
                  <span>Explore Admin Portal</span>
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-6 pt-4 text-light-on-surface-variant font-body text-body-sm">
                <span className="inline-flex items-center gap-1.5">
                  <Verified className="w-4 h-4 text-light-success" /> Cited Official Documents
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-light-secondary" /> JWT Role-Based Access
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-light-tertiary" /> 24/7 Campus Answers
                </span>
              </div>
            </div>

            {/* Interactive AI Preview Card */}
            <div className="lg:col-span-6 flex flex-col gap-4">
              <div className="bg-light-surface border border-light-outline-variant rounded-lg shadow-md overflow-hidden">
                <div className="bg-light-primary text-light-on-primary px-5 py-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Bot className="w-5 h-5" />
                    <span className="font-title text-title-md">CampusGPT Live Preview</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-light-secondary text-light-on-secondary font-label text-label-sm whitespace-nowrap shrink-0">
                    RAG Powered
                  </span>
                </div>
                <div className="p-5 flex flex-col gap-4">
                  <div className="flex justify-end">
                    <div className="bg-light-primary text-light-on-primary px-4 py-2.5 rounded-md max-w-sm">
                      <p className="font-body text-body-md">
                        When is my CS-301 midterm and what are the library hours this week?
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex-1 flex flex-col gap-3">
                      <p className="font-body text-body-md text-light-on-surface">
                        Your <strong>CS-301 Data Structures</strong> midterm is scheduled for{' '}
                        <strong>Jan 14, 2027 (9:30 AM – 11:30 AM)</strong> in Examination Hall B.
                      </p>
                      <div className="bg-light-surface-container-low rounded p-3 flex items-center justify-between gap-2 text-body-sm">
                        <span className="font-label text-label-md text-light-on-surface">Central Library (Exam Week)</span>
                        <span className="font-mono text-mono-sm text-light-secondary tabular-nums whitespace-nowrap shrink-0">07:00 AM – 11:59 PM</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                          <FileText className="w-3.5 h-3.5" /> Exam_Schedule_Spring_2027.txt
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-light-tertiary-container text-light-on-tertiary-container font-label text-label-sm">
                          <FileText className="w-3.5 h-3.5" /> Campus_Library_Handbook.txt
                        </span>
                      </div>
                    </div>
                  </div>
                  <form onSubmit={openChatWithPreview} className="flex items-center gap-2 pt-2 border-t border-light-outline-variant">
                    <input
                      type="text"
                      value={previewQuestion}
                      onChange={(e) => setPreviewQuestion(e.target.value)}
                      placeholder="Ask a campus question..."
                      className="flex-1 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-body-sm font-body focus:border-light-secondary focus:outline-none focus:ring-2 focus:ring-light-secondary/20"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center px-3.5 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-md hover:bg-light-primary transition-colors"
                    >
                      Open Chat
                    </button>
                  </form>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex items-center gap-3 shadow-sm">
                  <img
                    src="/images/campus_library.png"
                    alt="University library atrium"
                    className="w-16 h-12 rounded object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-light-on-surface">9+ Campus Hubs</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">Library, Hostels &amp; Transit</p>
                  </div>
                </div>
                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex items-center gap-3 shadow-sm">
                  <div className="w-12 h-12 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                    <FolderKanban className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-light-on-surface">Indexed Docs</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">Direct source citations</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Capabilities Overview (No fabricated usage stats) */}
        <section className="py-12 bg-light-surface border-b border-light-outline-variant">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
              <h2 className="font-headline text-headline-md text-light-on-surface">Built for Trustworthy Academic AI</h2>
              <span className="px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                Full-Stack RAG Architecture
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
                <p className="font-display text-display-md-mobile sm:text-display-md text-light-primary tabular-nums">3 Roles</p>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">Student, Faculty &amp; Admin RBAC</p>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
                <p className="font-display text-display-md-mobile sm:text-display-md text-light-secondary tabular-nums">3 Formats</p>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">PDF, DOCX &amp; TXT Ingestion</p>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
                <p className="font-display text-display-md-mobile sm:text-display-md text-light-tertiary tabular-nums">100%</p>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">Source-Cited RAG Answers</p>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
                <p className="font-display text-display-md-mobile sm:text-display-md text-light-success tabular-nums">24/7</p>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">Live FastAPI + Vector Search</p>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-16 bg-light-surface-container-lowest border-b border-light-outline-variant">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <h2 className="font-headline text-headline-lg text-light-primary mb-3">
                Everything Campus Life Requires, Unified
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant">
                Built for academic precision with structured timetables, verified official documents, and role-specific dashboards.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-3 shadow-sm">
                <div className="w-10 h-10 rounded bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <h3 className="font-title text-title-lg text-light-on-surface">Conversational AI Assistant</h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Ask natural questions about attendance rules, exam halls, or bus routes and receive structured tables with traceable document citations.
                </p>
              </article>
              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-3 shadow-sm">
                <div className="w-10 h-10 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                  <Calendar className="w-5 h-5" />
                </div>
                <h3 className="font-title text-title-lg text-light-on-surface">Academic &amp; Exam Timetables</h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Access semester course cards, assignment deadlines, laboratory slots, and official examination schedules in one view.
                </p>
              </article>
              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-3 shadow-sm">
                <div className="w-10 h-10 rounded bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center">
                  <Database className="w-5 h-5" />
                </div>
                <h3 className="font-title text-title-lg text-light-on-surface">Admin Knowledge Base</h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Upload university PDFs, DOCX, and TXT handbooks, monitor vector indexing status, and track unanswered student queries in real analytics.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* How It Works & Benefits */}
        <section id="how-it-works" className="py-16 bg-light-surface border-b border-light-outline-variant">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div>
              <h2 className="font-headline text-headline-lg text-light-primary mb-6">How CampusGPT Works</h2>
              <div className="flex flex-col gap-6">
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-lg shrink-0">1</div>
                  <div>
                    <h3 className="font-title text-title-lg text-light-on-surface">University Documents Are Indexed</h3>
                    <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                      Administrators upload official handbooks, timetables, and policy documents which are parsed, chunked via LangChain, embedded, and stored in the vector index.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-light-secondary text-light-on-secondary flex items-center justify-center font-label text-label-lg shrink-0">2</div>
                  <div>
                    <h3 className="font-title text-title-lg text-light-on-surface">Ask in Natural Language</h3>
                    <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                      Students and faculty ask questions with permission-aware retrieval so confidential documents stay protected.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-light-tertiary text-light-on-tertiary flex items-center justify-center font-label text-label-lg shrink-0">3</div>
                  <div>
                    <h3 className="font-title text-title-lg text-light-on-surface">Verified Answers with Sources</h3>
                    <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                      Responses stay grounded strictly in retrieved context, include document names and page numbers, and admit when info is missing.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-3">
                <GraduationCap className="w-7 h-7 text-light-secondary" />
                <h3 className="font-title text-title-lg text-light-on-surface">For Students</h3>
                <ul className="flex flex-col gap-2 font-body text-body-sm text-light-on-surface-variant">
                  <li>• Instant class &amp; exam timetables</li>
                  <li>• Clear attendance &amp; grading rules</li>
                  <li>• Hostel, bus, and library schedules</li>
                  <li>• Real-time campus event alerts</li>
                </ul>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-3">
                <Building2 className="w-7 h-7 text-light-tertiary" />
                <h3 className="font-title text-title-lg text-light-on-surface">For Faculty &amp; Admins</h3>
                <ul className="flex flex-col gap-2 font-body text-body-sm text-light-on-surface-variant">
                  <li>• Fewer repetitive email inquiries</li>
                  <li>• Central PDF &amp; policy distribution</li>
                  <li>• Live analytics on top questions</li>
                  <li>• One-click document re-indexing</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="py-16 bg-light-surface-container-lowest">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-8 flex-wrap gap-2">
              <h2 className="font-headline text-headline-lg text-light-primary">Campus Voices</h2>
              <span className="px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                Example Persona Quotes
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <article className="bg-light-surface border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
                <p className="font-body text-body-md text-light-on-surface italic">
                  "Finding exam room changes and lab prerequisites used to take five different portals. CampusGPT gives me the exact answer and the official source document in seconds."
                </p>
                <div className="flex items-center gap-3">
                  <img src="/images/avatar_student.png" alt="Dakshin" className="w-10 h-10 rounded-full object-cover" />
                  <div>
                    <p className="font-title text-title-md text-light-on-surface">Dakshin</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">B.Tech Computer Science, Semester 5</p>
                  </div>
                </div>
              </article>
              <article className="bg-light-surface border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
                <p className="font-body text-body-md text-light-on-surface italic">
                  "Our department office saw fewer routine syllabus and deadline queries once we uploaded our semester handbooks to the CampusGPT Knowledge Base."
                </p>
                <div className="flex items-center gap-3">
                  <img src="/images/avatar_admin.png" alt="Dr. Alan Mercer" className="w-10 h-10 rounded-full object-cover" />
                  <div>
                    <p className="font-title text-title-md text-light-on-surface">Dr. Alan Mercer</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">Chair, Department of Computer Science</p>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="contact" className="bg-light-primary text-light-on-primary py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 flex flex-col gap-3">
            <span className="font-headline text-headline-md">CampusGPT</span>
            <p className="font-body text-body-sm text-light-inverse-primary max-w-sm">
              Your Campus. Your Knowledge. One AI. Designed for modern universities to unify academic schedules, policies, and student support.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-title text-title-md">Platform</span>
            <Link to="/student" className="font-body text-body-sm text-light-inverse-primary hover:text-light-on-primary">
              Student Dashboard
            </Link>
            <Link to="/chat" className="font-body text-body-sm text-light-inverse-primary hover:text-light-on-primary">
              AI Chat Assistant
            </Link>
            <Link to="/admin" className="font-body text-body-sm text-light-inverse-primary hover:text-light-on-primary">
              Admin Portal
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-title text-title-md">Contact</span>
            <span className="font-body text-body-sm text-light-inverse-primary">support@campusgpt.edu</span>
            <span className="font-body text-body-sm text-light-inverse-primary">Academic Technology Center, Block A</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
