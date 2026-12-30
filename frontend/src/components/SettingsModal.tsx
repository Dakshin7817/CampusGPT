import React, { useEffect, useRef, useState } from 'react';
import { Camera, KeyRound, Moon, SlidersHorizontal, Sun, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage, resolveMediaUrl } from '../lib/api';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  scope: 'student' | 'admin';
}

type Tab = 'profile' | 'security' | 'prefs';

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose, scope }) => {
  const storageKey = scope === 'admin' ? 'campusgpt_prefs_admin' : 'campusgpt_prefs_student';
  const { user, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<Tab>('profile');
  const [opt1, setOpt1] = useState(true);
  const [opt2, setOpt2] = useState(true);

  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFullName(user?.full_name || '');
    setDepartment(user?.department || '');
    setSemester(user?.semester || '');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.opt1 === 'boolean') setOpt1(parsed.opt1);
        if (typeof parsed.opt2 === 'boolean') setOpt2(parsed.opt2);
      }
    } catch {
      // ignore storage errors
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, storageKey, user]);

  if (!open) return null;

  const handleSavePrefs = () => {
    localStorage.setItem(storageKey, JSON.stringify({ opt1, opt2 }));
    showToast('Preferences saved.');
    onClose();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSavingProfile(true);
    try {
      await api.patch('/auth/profile', {
        full_name: fullName.trim(),
        department: department.trim() || null,
        semester: semester.trim() || null,
      });
      await refreshUser();
      showToast('Profile updated successfully.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post('/auth/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      await refreshUser();
      showToast('Profile photo updated.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not upload avatar.'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password changed successfully.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Password change failed.'));
    } finally {
      setSavingPwd(false);
    }
  };

  const avatarSrc =
    resolveMediaUrl(user?.avatar_url) || (scope === 'admin' ? '/images/avatar_admin.png' : '/images/avatar_student.png');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl max-w-lg w-full p-6 shadow-xl flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h3 id="settings-modal-title" className="font-headline text-headline-sm text-light-on-surface">
            Account &amp; Settings
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="text-light-outline hover:text-light-on-surface"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-light-surface-container-low">
          {(
            [
              { id: 'profile', label: 'Profile', icon: UserIcon },
              { id: 'security', label: 'Password', icon: KeyRound },
              { id: 'prefs', label: 'Appearance', icon: SlidersHorizontal },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-md font-label text-label-md transition-colors ${
                  tab === t.id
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

        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                <img
                  src={avatarSrc}
                  alt={user?.full_name || 'Avatar'}
                  className="w-16 h-16 rounded-full object-cover border-2 border-light-secondary/50"
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileRef.current?.click()}
                  aria-label="Upload avatar"
                  className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleAvatarChange(e.target.files?.[0])}
                />
              </div>
              <div className="min-w-0">
                <p className="font-title text-title-md text-light-on-surface truncate">{user?.email}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant capitalize">
                  Role: {user?.role} · {uploadingAvatar ? 'Uploading photo...' : 'Click camera icon to change photo'}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="px-3 py-2 rounded-md border text-body-md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-sm text-light-on-surface-variant">Department</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="px-3 py-2 rounded-md border text-body-md"
                />
              </div>
              {user?.role === 'student' && (
                <div className="flex flex-col gap-1">
                  <label className="font-label text-label-sm text-light-on-surface-variant">Semester</label>
                  <input
                    type="text"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="px-3 py-2 rounded-md border text-body-md"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        )}

        {tab === 'security' && (
          <form onSubmit={handleChangePassword} className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="px-3 py-2 rounded-md border text-body-md"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant">New Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="px-3 py-2 rounded-md border text-body-md"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="px-3 py-2 rounded-md border text-body-md"
              />
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingPwd}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-60"
              >
                {savingPwd ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}

        {tab === 'prefs' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-sm text-light-on-surface-variant">Glass Theme</span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border font-label text-label-md transition-colors ${
                    theme === 'light'
                      ? 'bg-light-primary text-light-on-primary border-transparent'
                      : 'border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  <Sun className="w-4 h-4" />
                  <span>Pastel Light Glass</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border font-label text-label-md transition-colors ${
                    theme === 'dark'
                      ? 'bg-light-primary text-light-on-primary border-transparent'
                      : 'border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  <Moon className="w-4 h-4" />
                  <span>Midnight Glass</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
              <label className="flex items-center justify-between py-1.5 cursor-pointer">
                <span className="font-body text-body-md text-light-on-surface">
                  {scope === 'admin'
                    ? 'Auto-index Uploaded Documents'
                    : 'Exam & Deadline Alerts'}
                </span>
                <input
                  type="checkbox"
                  checked={opt1}
                  onChange={(e) => setOpt1(e.target.checked)}
                  className="rounded border-light-outline-variant text-light-primary focus:ring-light-secondary"
                />
              </label>
              <label className="flex items-center justify-between py-1.5 cursor-pointer">
                <span className="font-body text-body-md text-light-on-surface">
                  {scope === 'admin'
                    ? 'Log Unanswered Queries for Review'
                    : 'Show Source Citations in AI Chat'}
                </span>
                <input
                  type="checkbox"
                  checked={opt2}
                  onChange={(e) => setOpt2(e.target.checked)}
                  className="rounded border-light-outline-variant text-light-primary focus:ring-light-secondary"
                />
              </label>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleSavePrefs}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Save Preferences
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
