import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  scope: 'student' | 'admin';
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose, scope }) => {
  const storageKey = scope === 'admin' ? 'campusgpt_prefs_admin' : 'campusgpt_prefs_student';
  const { showToast } = useToast();
  const [opt1, setOpt1] = useState(true);
  const [opt2, setOpt2] = useState(true);

  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose, storageKey]);

  if (!open) return null;

  const handleSave = () => {
    localStorage.setItem(storageKey, JSON.stringify({ opt1, opt2 }));
    showToast(scope === 'admin' ? 'Admin preferences saved.' : 'Student preferences saved.');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 bg-light-inverse-surface/50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-md w-full p-6 shadow-md flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 id="settings-modal-title" className="font-headline text-headline-sm text-light-on-surface">
            {scope === 'admin' ? 'Admin Console Settings' : 'Student Preferences'}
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
        <div className="flex flex-col gap-3">
          <label className="flex items-center justify-between py-2 cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface">
              {scope === 'admin'
                ? 'Auto-index Uploaded Documents'
                : 'Exam & Deadline Email Alerts'}
            </span>
            <input
              type="checkbox"
              checked={opt1}
              onChange={(e) => setOpt1(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-secondary"
            />
          </label>
          <label className="flex items-center justify-between py-2 cursor-pointer">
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
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-secondary transition-colors"
          >
            {scope === 'admin' ? 'Save Settings' : 'Save Preferences'}
          </button>
        </div>
      </div>
    </div>
  );
};
