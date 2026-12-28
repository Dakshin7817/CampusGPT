import React, { useCallback, useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2, X } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import type { AnnouncementItem } from '../types';

export const AnnouncementsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [newCat, setNewCat] = useState<'exam' | 'department' | 'university' | 'event'>('university');
  const [isEvent, setIsEvent] = useState(false);
  const [eventDate, setEventDate] = useState('');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState<'normal' | 'important'>('normal');

  const fetchItems = useCallback(async () => {
    try {
      const { data } = await api.get<AnnouncementItem[]>('/announcements');
      setItems(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/announcements', {
        title,
        body,
        category: newCat,
        is_event: isEvent || newCat === 'event',
        event_date: eventDate || null,
        location: location || null,
        priority,
      });
      setTitle('');
      setBody('');
      setEventDate('');
      setLocation('');
      setModalOpen(false);
      await fetchItems();
      window.dispatchEvent(new Event('campusgpt:notifications-updated'));
      showToast('Announcement published. Students & faculty notified!');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to publish announcement.'));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/announcements/${id}`);
      setItems((prev) => prev.filter((i) => i.id !== id));
      showToast('Announcement removed.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Delete failed.'));
    }
  };

  const notices = items.filter((i) => {
    if (i.is_event) return false;
    const matchCat = category === 'all' || i.category === category;
    const matchText =
      i.title.toLowerCase().includes(search.toLowerCase()) ||
      i.body.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchText;
  });

  const events = items.filter((i) => i.is_event);

  return (
    <PortalLayout
      variant={isAdmin ? 'admin' : 'student'}
      title="Announcements & Events"
      headerRight={
        <div className="flex items-center gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter category"
            className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface text-label-md font-label focus:border-light-secondary focus:outline-none"
          >
            <option value="all">All Categories</option>
            <option value="exam">Examination</option>
            <option value="department">Department</option>
            <option value="university">University</option>
          </select>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-secondary"
            >
              <Plus className="w-4 h-4" />
              <span>New</span>
            </button>
          )}
        </div>
      }
    >
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-headline text-headline-md text-light-on-surface">Official Notices</h2>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notices..."
              className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-body-sm font-body focus:border-light-secondary focus:outline-none"
            />
          </div>

          {notices.length > 0 ? (
            <div className="flex flex-col gap-4">
              {notices.map((n) => (
                <article
                  key={n.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={
                        n.priority === 'important' || n.category === 'exam'
                          ? 'error'
                          : n.category === 'department'
                          ? 'secondary'
                          : 'success'
                      }
                    >
                      {n.priority === 'important' ? 'Important · ' : ''}
                      {n.category}
                    </Badge>
                    <div className="flex items-center gap-2">
                      <span className="font-body text-body-sm text-light-outline">
                        {new Date(n.created_at).toLocaleDateString()}
                      </span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(n.id)}
                          aria-label="Delete announcement"
                          className="text-light-outline hover:text-light-error"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <h3 className="font-title text-title-lg text-light-on-surface">{n.title}</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">{n.body}</p>
                </article>
              ))}
            </div>
          ) : (
            <div className="bg-light-surface-container-lowest border border-dashed border-light-outline rounded-lg p-8 text-center flex flex-col items-center gap-2.5">
              <Megaphone className="w-8 h-8 text-light-outline" />
              <p className="font-title text-title-md text-light-on-surface">No notices match your filter</p>
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setSearch('');
                }}
                className="px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Reset filters
              </button>
            </div>
          )}
        </section>

        <section id="events" className="lg:col-span-5 flex flex-col gap-4 scroll-mt-20">
          <h2 className="font-headline text-headline-md text-light-on-surface">Upcoming Campus Events</h2>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            {events.map((ev, idx) => {
              const badgeColors = ['bg-light-primary', 'bg-light-secondary', 'bg-light-tertiary'];
              const parts = (ev.event_date || 'TBD').split(' ');
              return (
                <div
                  key={ev.id}
                  className={`flex items-start justify-between gap-3 ${
                    idx < events.length - 1 ? 'pb-4 border-b border-light-outline-variant' : ''
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`w-12 h-12 rounded text-light-on-primary flex flex-col items-center justify-center shrink-0 ${
                        badgeColors[idx % badgeColors.length]
                      }`}
                    >
                      <span className="font-label text-label-sm">{parts[0]?.slice(0, 3).toUpperCase()}</span>
                      <span className="font-title text-title-md">{parts[1] || '•'}</span>
                    </div>
                    <div>
                      <h3 className="font-title text-title-md text-light-on-surface">{ev.title}</h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {ev.location || 'Campus'}
                      </p>
                      <p className="font-body text-body-sm text-light-outline mt-0.5">{ev.body}</p>
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(ev.id)}
                      aria-label="Delete event"
                      className="text-light-outline hover:text-light-error shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
            {events.length === 0 && (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                No upcoming events posted.
              </p>
            )}
          </div>
        </section>
      </main>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ann-modal-title"
          className="fixed inset-0 z-50 bg-light-inverse-surface/50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <form
            onSubmit={handleCreate}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-lg w-full p-6 shadow-md flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 id="ann-modal-title" className="font-headline text-headline-sm text-light-on-surface">
                Publish Announcement / Event
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-light-outline hover:text-light-on-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title"
              className="px-3.5 py-2.5 rounded border border-light-outline-variant text-body-md font-body focus:border-light-secondary focus:outline-none"
            />
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Announcement details..."
              className="px-3.5 py-2.5 rounded border border-light-outline-variant text-body-md font-body focus:border-light-secondary focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as 'exam' | 'department' | 'university' | 'event')}
                className="px-3 py-2 rounded border border-light-outline-variant text-body-sm"
              >
                <option value="university">University</option>
                <option value="department">Department</option>
                <option value="exam">Examination</option>
                <option value="event">Event</option>
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'normal' | 'important')}
                className="px-3 py-2 rounded border border-light-outline-variant text-body-sm"
              >
                <option value="normal">Normal Priority</option>
                <option value="important">Important</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-body-sm">
              <input
                type="checkbox"
                checked={isEvent || newCat === 'event'}
                onChange={(e) => setIsEvent(e.target.checked)}
              />
              <span>Show in Upcoming Campus Events</span>
            </label>
            {(isEvent || newCat === 'event') && (
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  placeholder="e.g. JAN 22"
                  className="px-3 py-2 rounded border border-light-outline-variant text-body-sm"
                />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Location"
                  className="px-3 py-2 rounded border border-light-outline-variant text-body-sm"
                />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-secondary"
              >
                Publish
              </button>
            </div>
          </form>
        </div>
      )}
    </PortalLayout>
  );
};
