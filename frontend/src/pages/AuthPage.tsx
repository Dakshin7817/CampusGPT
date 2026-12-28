import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, getApiErrorMessage } from '../lib/api';
import type { UserRole } from '../types';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialMode = 'login' }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [department, setDepartment] = useState('Computer Science');
  const [semester] = useState('Semester 5');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectFrom = (location.state as { from?: string } | null)?.from;

  useEffect(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const redirectAfterAuth = (userRole: UserRole) => {
    if (redirectFrom && redirectFrom !== '/login' && redirectFrom !== '/register') {
      navigate(redirectFrom, { replace: true });
      return;
    }
    navigate(userRole === 'admin' ? '/admin' : '/student', { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        const { data } = await api.post<{ message: string }>('/auth/forgot-password', { email });
        setInfo(data.message);
      } else if (mode === 'register') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setSubmitting(false);
          return;
        }
        const user = await register({
          email,
          password,
          full_name: fullName.trim() || email.split('@')[0],
          role,
          department,
          semester: role === 'student' ? semester : undefined,
        });
        redirectAfterAuth(user.role);
      } else {
        const user = await login(email, password);
        redirectAfterAuth(user.role);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Authentication failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = (demoEmail: string, demoPassword: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
    setInfo(null);
  };

  return (
    <div
      className="relative min-h-screen w-full flex flex-col items-center justify-center px-3 sm:px-6 py-4 sm:py-5 font-body bg-[#eef2f7] bg-cover bg-center md:bg-fixed"
      style={{
        backgroundImage:
          'linear-gradient(rgba(15, 30, 50, 0.34), rgba(15, 30, 50, 0.48)), url(/images/campus_library.png)',
      }}
    >
      {/* Subtle Top-Left Back to Home */}
      <Link
        to="/"
        className="fixed top-4 left-4 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 hover:bg-white text-[#132d68] font-label text-label-md shadow-sm backdrop-blur-sm transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Home</span>
      </Link>

      {/* Centered Frosted-Glass Portal Card */}
      <main
        className="relative z-10 w-full max-w-[430px] rounded-[22px] border border-white/70 px-5 sm:px-[34px] pt-6 pb-5 sm:pb-6 flex flex-col items-center gap-3.5 my-2"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.68)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.16)',
        }}
      >
        {/* Circular Gold-Rimmed CampusGPT Emblem */}
        <Link
          to="/"
          aria-label="CampusGPT Home"
          className="w-[84px] h-[84px] sm:w-[98px] sm:h-[98px] rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-105"
          style={{
            background: 'linear-gradient(145deg, #17336f, #0F2942)',
            border: '4px solid #e0ae00',
            boxShadow: '0 6px 18px rgba(19, 45, 104, 0.28), inset 0 0 0 2px rgba(255, 255, 255, 0.18)',
          }}
        >
          <svg
            className="w-10 h-10 sm:w-12 sm:h-12 text-white"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path d="M12 3L2 8L12 13L22 8L12 3Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
            <path
              d="M6 10.5V16C6 17.6569 8.68629 19 12 19C15.3137 19 18 17.6569 18 16V10.5"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <circle cx="19" cy="15" r="2" fill="#e0ae00" />
          </svg>
        </Link>

        {/* Heading */}
        <div className="text-center flex flex-col gap-1">
          <h1 className="text-[24px] sm:text-[28px] font-extrabold leading-tight tracking-tight text-[#132d68]">
            {mode === 'login'
              ? 'CampusGPT Portal'
              : mode === 'register'
              ? 'Create Account'
              : 'Reset Password'}
          </h1>
          <p className="text-[13px] font-medium text-[#2f3e4d]">
            {mode === 'login'
              ? 'Your University, One Intelligent Assistant'
              : mode === 'register'
              ? 'Register with your university email'
              : 'Enter your registered email to reset access'}
          </p>
        </div>

        {/* Sign In / Create Account Switcher */}
        {mode !== 'forgot' && (
          <div
            className="w-full grid grid-cols-2 p-1 rounded-[10px] bg-white/60 border border-[#d5dce7]"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
                setInfo(null);
              }}
              className={`py-1.5 rounded-[7px] text-[13px] font-bold transition-all ${
                mode === 'login'
                  ? 'bg-[#2f80d1] text-white shadow-sm'
                  : 'text-[#25354b] hover:text-[#132d68]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
                setInfo(null);
              }}
              className={`py-1.5 rounded-[7px] text-[13px] font-bold transition-all ${
                mode === 'register'
                  ? 'bg-[#2f80d1] text-white shadow-sm'
                  : 'text-[#25354b] hover:text-[#132d68]'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3.5">
          {mode === 'register' && (
            <label className="flex flex-col gap-1.5">
              <span className="text-[14px] font-semibold text-[#25354b]">Full Name</span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full min-h-[46px] px-3.5 rounded-[9px] bg-white border border-[#d5dce7] text-[#2d3748] placeholder:text-[#929baa] text-[14px] focus:outline-none focus:border-[#0062cc]/70 focus:ring-4 focus:ring-[#0062cc]/15 transition-shadow"
              />
            </label>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-[14px] font-semibold text-[#25354b]">University Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@university.edu"
              className="w-full min-h-[46px] px-3.5 rounded-[9px] bg-white border border-[#d5dce7] text-[#2d3748] placeholder:text-[#929baa] text-[14px] focus:outline-none focus:border-[#0062cc]/70 focus:ring-4 focus:ring-[#0062cc]/15 transition-shadow"
            />
          </label>

          {mode !== 'forgot' && (
            <label className="flex flex-col gap-1.5">
              <span className="text-[14px] font-semibold text-[#25354b]">Password</span>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter Password"
                  className="w-full min-h-[46px] pl-3.5 pr-11 rounded-[9px] bg-white border border-[#d5dce7] text-[#2d3748] placeholder:text-[#929baa] text-[14px] focus:outline-none focus:border-[#0062cc]/70 focus:ring-4 focus:ring-[#0062cc]/15 transition-shadow"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 text-[#52627a] hover:text-[#132d68] p-1"
                >
                  {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
            </label>
          )}

          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-[#25354b]">Role</span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full min-h-[44px] px-3 rounded-[9px] bg-white border border-[#d5dce7] text-[#2d3748] text-[14px] focus:outline-none focus:border-[#0062cc]/70"
                >
                  <option value="student">Student</option>
                  <option value="faculty">Faculty</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-[#25354b]">Department</span>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-[9px] bg-white border border-[#d5dce7] text-[#2d3748] text-[14px] focus:outline-none focus:border-[#0062cc]/70"
                />
              </label>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-2.5 rounded-[9px] bg-[#FEE2E2] border border-[#FCA5A5] text-[#7F1D1D] text-[13px] font-medium"
            >
              {error}
            </div>
          )}
          {info && (
            <div
              role="status"
              className="p-2.5 rounded-[9px] bg-[#D1FAE5] border border-[#6EE7B7] text-[#064E3B] text-[13px] font-medium"
            >
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-[9px] bg-[#2f80d1] hover:bg-[#0062cc] active:bg-[#004f9f] disabled:opacity-65 text-white text-[15px] font-extrabold tracking-[0.6px] transition-colors"
            style={{ boxShadow: '0 8px 18px rgba(47, 128, 209, 0.28)' }}
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {mode === 'login'
                ? 'LOGIN'
                : mode === 'register'
                ? 'CREATE ACCOUNT'
                : 'SEND RESET LINK'}
            </span>
            {!submitting && <ChevronRight className="w-4 h-4 stroke-[3]" />}
          </button>

          <div className="flex justify-center pt-0.5">
            {mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setInfo(null);
                }}
                className="text-[13px] font-semibold text-[#0056a6] hover:text-[#123b69] hover:underline"
              >
                Back to Sign In
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setError(null);
                  setInfo(null);
                }}
                className="text-[13px] font-semibold text-[#0056a6] hover:text-[#123b69] hover:underline"
              >
                Forgot Password?
              </button>
            )}
          </div>
        </form>

        {/* Divider & Helper Notice + Quick Demo Credentials */}
        {mode !== 'forgot' && (
          <div className="w-full pt-3.5 border-t border-[#d5dce7]/90 flex flex-col gap-2.5 text-center">
            <p className="text-[12px] leading-[1.45] text-[#2f3e4d]">
              Quick demo access — tap a role below to fill verified CampusGPT credentials, then press{' '}
              <strong className="text-[#132d68]">LOGIN</strong>.
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemoAccount('dakshin@university.edu', 'Student@123')}
                className="py-1.5 px-2 rounded-[8px] bg-white/85 hover:bg-white border border-[#d5dce7] text-[#132d68] text-[12px] font-bold transition-colors"
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => fillDemoAccount('e.vance@university.edu', 'Faculty@123')}
                className="py-1.5 px-2 rounded-[8px] bg-white/85 hover:bg-white border border-[#d5dce7] text-[#132d68] text-[12px] font-bold transition-colors"
              >
                Faculty
              </button>
              <button
                type="button"
                onClick={() => fillDemoAccount('a.mercer@university.edu', 'Admin@123')}
                className="py-1.5 px-2 rounded-[8px] bg-white/85 hover:bg-white border border-[#d5dce7] text-[#132d68] text-[12px] font-bold transition-colors"
              >
                Admin
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Pinned Footer */}
      <footer
        className="relative z-10 pt-3 text-center text-white text-[12px] text-balance"
        style={{ textShadow: '0 1px 4px rgba(0, 0, 0, 0.7)' }}
      >
        Powered by <strong className="font-bold tracking-wide">CampusGPT</strong> · Your Campus. One AI.
      </footer>
    </div>
  );
};
