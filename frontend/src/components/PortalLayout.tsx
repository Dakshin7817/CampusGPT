import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Bot,
  Briefcase,
  Building2,
  Calculator,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Database,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Menu,
  MessageSquareText,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Upload,
  Users,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { CommandPalette } from './CommandPalette';
import { NotificationBell } from './NotificationBell';
import { SettingsModal } from './SettingsModal';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { resolveMediaUrl } from '../lib/api';

interface PortalLayoutProps {
  variant: 'student' | 'admin';
  title: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

interface NavItem {
  label: string;
  to: string;
  icon: React.FC<{ className?: string }>;
  matchExact?: boolean;
}

const STUDENT_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/student', icon: LayoutDashboard, matchExact: true },
  { label: 'AI Assistant', to: '/chat', icon: Bot },
  { label: 'Study Studio', to: '/study-studio', icon: Sparkles },
  { label: 'Exam & Viva Lab', to: '/exam-lab', icon: FileSpreadsheet },
  { label: 'Study Planner', to: '/planner', icon: CalendarClock },
  { label: 'Career Coach', to: '/career', icon: Briefcase },
  { label: 'Attendance', to: '/attendance', icon: CalendarCheck },
  { label: 'GPA & Tasks', to: '/tools', icon: Calculator },
  { label: 'My Academics', to: '/academics', icon: GraduationCap, matchExact: true },
  { label: 'Timetable', to: '/academics#timetable', icon: CalendarDays },
  { label: 'Announcements', to: '/announcements', icon: Megaphone, matchExact: true },
  { label: 'Campus Resources', to: '/resources', icon: Building2 },
  { label: 'Documents', to: '/documents', icon: FolderOpen },
  { label: 'Events', to: '/announcements#events', icon: CalendarRange },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, matchExact: true },
  { label: 'Manage Timetable', to: '/admin/academics?tab=timetable', icon: CalendarDays },
  { label: 'Manage Academics', to: '/admin/academics', icon: GraduationCap, matchExact: true },
  { label: 'Attendance Register', to: '/attendance', icon: CalendarCheck },
  { label: 'Study Studio', to: '/study-studio', icon: Sparkles },
  { label: 'Knowledge Base', to: '/admin/knowledge-base', icon: Database, matchExact: true },
  { label: 'Upload Documents', to: '/admin/knowledge-base#upload', icon: Upload },
  { label: 'Manage Announcements', to: '/announcements', icon: Megaphone },
  { label: 'Manage Users', to: '/admin#users', icon: Users },
  { label: 'Feedback', to: '/admin/analytics#feedback', icon: MessageSquareText },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3, matchExact: true },
];

export const PortalLayout: React.FC<PortalLayoutProps> = ({
  variant,
  title,
  headerRight,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.slice(1);
      const scrollToTarget = () => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return true;
        }
        return false;
      };
      scrollToTarget();
      const t1 = window.setTimeout(scrollToTarget, 220);
      const t2 = window.setTimeout(scrollToTarget, 550);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname, location.hash]);

  const isAdmin = variant === 'admin';
  const navItems = isAdmin ? ADMIN_NAV : STUDENT_NAV;

  const isActive = (item: NavItem) => {
    const [path, hash] = item.to.split('#');
    if (hash) {
      return location.pathname === path && location.hash === `#${hash}`;
    }
    if (item.matchExact) {
      return location.pathname === path && !location.hash;
    }
    return location.pathname.startsWith(path);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-light-surface text-light-on-surface font-body">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-light-inverse-surface/40 z-40 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 w-64 h-screen flex flex-col justify-between transition-transform duration-surface-enter shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${
          isAdmin
            ? 'bg-light-primary text-light-on-primary'
            : 'bg-light-surface-container-lowest border-r border-light-outline-variant text-light-on-surface'
        }`}
      >
        <div className="p-4 flex flex-col gap-6 overflow-y-auto">
          <div className="px-2 py-1">
            <BrandLogo
              to="/"
              dark={isAdmin}
              subtitle={isAdmin ? 'Admin Console' : user?.role === 'faculty' ? 'Faculty Portal' : 'Student Portal'}
            />
          </div>

          <nav aria-label={isAdmin ? 'Admin Navigation' : 'Student Navigation'} className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded font-label text-label-lg transition-colors duration-state-change ${
                    active
                      ? isAdmin
                        ? 'bg-light-secondary text-light-on-secondary'
                        : 'bg-light-primary text-light-on-primary'
                      : isAdmin
                      ? 'text-light-inverse-primary hover:bg-light-on-primary/10 hover:text-light-on-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                setSettingsOpen(true);
              }}
              className={`flex items-center gap-3 px-3 py-2.5 rounded font-label text-label-lg transition-colors duration-state-change text-left ${
                isAdmin
                  ? 'text-light-inverse-primary hover:bg-light-on-primary/10 hover:text-light-on-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
              }`}
            >
              <Settings className="w-5 h-5 shrink-0" />
              <span>Settings</span>
            </button>
          </nav>
        </div>

        <div
          className={`p-4 border-t flex flex-col gap-3 ${
            isAdmin ? 'border-light-on-primary/15' : 'border-light-outline-variant'
          }`}
        >
          {user?.role === 'admin' && (
            <Link
              to={isAdmin ? '/student' : '/admin'}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center justify-between px-3 py-2 rounded font-label text-label-md transition-colors duration-state-change ${
                isAdmin
                  ? 'bg-light-on-primary/10 text-light-on-primary hover:bg-light-on-primary/20'
                  : 'bg-light-surface-container-low text-light-primary hover:bg-light-primary-container'
              }`}
            >
              <span>{isAdmin ? 'Switch to Student View' : 'Switch to Admin View'}</span>
              <ArrowLeftRight className="w-4 h-4 shrink-0" />
            </Link>
          )}
          <div className="flex items-center gap-3 px-1">
            <img
              src={resolveMediaUrl(user?.avatar_url) || (isAdmin ? '/images/avatar_admin.png' : '/images/avatar_student.png')}
              alt={user?.full_name || 'User'}
              className="w-9 h-9 rounded-full object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p
                className={`font-title text-title-md truncate ${
                  isAdmin ? 'text-light-on-primary' : 'text-light-on-surface'
                }`}
              >
                {user?.full_name || 'Guest'}
              </p>
              <p
                className={`font-body text-body-sm truncate ${
                  isAdmin ? 'text-light-inverse-primary' : 'text-light-on-surface-variant'
                }`}
              >
                {user?.role === 'admin'
                  ? 'Administrator'
                  : [user?.department || 'Campus', user?.semester].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className={`text-left px-2 py-1 font-label text-label-md rounded transition-colors ${
              isAdmin
                ? 'text-light-inverse-primary hover:text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-primary'
            }`}
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-light-surface-container-lowest border-b border-light-outline-variant px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded text-light-on-surface hover:bg-light-surface-container-low"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-headline text-title-lg sm:text-headline-sm text-light-on-surface truncate">
              {title}
            </h1>
          </div>
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {headerRight}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Quick search (Ctrl+K)"
              title="Quick search (Ctrl+K)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:border-light-secondary hover:text-light-on-surface font-label text-label-sm"
            >
              <Search className="w-4 h-4" />
              <span className="hidden md:inline">Ctrl+K</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark/light theme"
              title={theme === 'dark' ? 'Switch to Pastel Light Glass' : 'Switch to Midnight Glass'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-secondary"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>
            {user && <NotificationBell />}
          </div>
        </header>

        {children}
      </div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} scope={variant} />
    </div>
  );
};
