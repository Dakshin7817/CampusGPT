import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, FileText, Megaphone } from 'lucide-react';
import { api } from '../lib/api';

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  category: string;
  link: string;
  document_id: number | null;
  is_read: boolean;
  created_at: string;
}

export const NotificationBell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const ref = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await api.get<{ unread_count: number; items: NotificationItem[] }>(
        '/notifications?limit=20'
      );
      setItems(data.items);
      setUnreadCount(data.unread_count);
    } catch {
      // silent background poll
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    }, 15000);
    const onRefresh = () => fetchNotifications();
    window.addEventListener('campusgpt:notifications-updated', onRefresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('campusgpt:notifications-updated', onRefresh);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.is_read) {
      try {
        await api.post(`/notifications/${item.id}/read`);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }
    setOpen(false);
    navigate(item.link || '/documents');
  };

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) fetchNotifications();
        }}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        className="relative inline-flex items-center justify-center w-9 h-9 rounded text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-light-error text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 mt-2 w-[320px] sm:w-[360px] max-h-[420px] flex flex-col bg-light-surface-container-lowest border border-light-outline-variant rounded-lg shadow-lg z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-light-outline-variant flex items-center justify-between gap-2">
            <span className="font-title text-title-md text-light-on-surface">
              Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 font-label text-label-sm text-light-secondary hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="overflow-y-auto flex-1 divide-y divide-light-outline-variant">
            {items.length > 0 ? (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleOpenItem(n)}
                  className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-light-surface-container-low transition-colors ${
                    n.is_read ? 'opacity-75' : 'bg-light-secondary-container/20'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded flex items-center justify-center shrink-0 mt-0.5 ${
                      n.category === 'document'
                        ? 'bg-light-secondary-container text-light-on-secondary-container'
                        : 'bg-light-tertiary-container text-light-on-tertiary-container'
                    }`}
                  >
                    {n.category === 'document' ? (
                      <FileText className="w-4 h-4" />
                    ) : (
                      <Megaphone className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-title text-title-md text-light-on-surface leading-snug">
                        {n.title}
                      </p>
                      {!n.is_read && (
                        <span className="w-2 h-2 rounded-full bg-light-secondary shrink-0 mt-1.5" />
                      )}
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2 mt-0.5">
                      {n.message}
                    </p>
                    <p className="font-mono text-[11px] text-light-outline mt-1">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </button>
              ))
            ) : (
              <div className="p-8 text-center">
                <Bell className="w-7 h-7 text-light-outline mx-auto mb-2" />
                <p className="font-title text-title-md text-light-on-surface">All caught up!</p>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                  New document uploads and announcements appear here automatically.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
