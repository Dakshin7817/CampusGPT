import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Bed,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Dumbbell,
  FlaskConical,
  LifeBuoy,
  Search,
  SearchX,
  Utensils,
  X,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { api } from '../lib/api';
import type { CampusResourceItem } from '../types';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  library: BookOpen,
  labs: FlaskConical,
  departments: Building2,
  hostel: Bed,
  transport: Bus,
  cafeteria: Utensils,
  sports: Dumbbell,
  support: LifeBuoy,
  placement: Briefcase,
};

const BG_MAP = [
  'bg-light-primary-container text-light-on-primary-container',
  'bg-light-secondary-container text-light-on-secondary-container',
  'bg-light-tertiary-container text-light-on-tertiary-container',
  'bg-light-success-container text-light-on-success-container',
  'bg-light-warning-container text-light-on-warning-container',
];

export const CampusResourcesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [resources, setResources] = useState<CampusResourceItem[]>([]);
  const [selected, setSelected] = useState<CampusResourceItem | null>(null);

  useEffect(() => {
    api.get<CampusResourceItem[]>('/academics/resources').then((res) => setResources(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered = resources.filter(
    (r) =>
      r.name.toLowerCase().includes(query.toLowerCase()) ||
      r.category.toLowerCase().includes(query.toLowerCase()) ||
      r.summary.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <PortalLayout
      variant="student"
      title="Campus Resources Hub"
      headerRight={
        <div className="relative w-64 hidden sm:block">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-outline" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search campus facilities..."
            className="w-full pl-9 pr-3 py-1.5 rounded border border-light-outline-variant bg-light-surface text-body-sm font-body focus:border-light-secondary focus:outline-none"
          />
        </div>
      }
    >
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Explore Facilities &amp; Services
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Timings, locations, and direct contacts across {resources.length || 9} core university hubs.
            </p>
          </div>
          <div className="relative w-full sm:hidden">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-outline" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search campus facilities..."
              className="w-full pl-9 pr-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-body-sm font-body focus:border-light-secondary focus:outline-none"
            />
          </div>
        </div>

        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((res, idx) => {
              const Icon = ICON_MAP[res.icon] || Building2;
              return (
                <article
                  key={res.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col justify-between gap-4"
                >
                  <header className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded flex items-center justify-center shrink-0 ${
                        BG_MAP[idx % BG_MAP.length]
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-title text-title-lg text-light-on-surface">{res.name}</h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">{res.hours}</p>
                    </div>
                  </header>
                  <p className="font-body text-body-md text-light-on-surface-variant">{res.summary}</p>
                  <footer className="pt-2 border-t border-light-outline-variant flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSelected(res)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-light-secondary hover:bg-light-secondary-container/40 font-label text-label-lg transition-colors"
                    >
                      <span>View Details</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="bg-light-surface-container-lowest border border-dashed border-light-outline rounded-lg p-10 text-center flex flex-col items-center gap-3">
            <SearchX className="w-9 h-9 text-light-outline" />
            <p className="font-title text-title-md text-light-on-surface">No matching campus facilities</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Try searching for Library, Hostel, Cafeteria, or Laboratories.
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Show all hubs
            </button>
          </div>
        )}
      </main>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="resource-modal-title"
          className="fixed inset-0 z-50 bg-light-inverse-surface/50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-md w-full p-6 shadow-md flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 id="resource-modal-title" className="font-headline text-headline-sm text-light-on-surface">{selected.name}</h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close"
                className="text-light-outline hover:text-light-on-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">{selected.details}</p>
            <div className="p-3 rounded bg-light-surface-container-low text-body-sm font-body flex flex-col gap-1">
              <span><strong>Hours:</strong> {selected.hours}</span>
              <span><strong>Contact:</strong> {selected.contact}</span>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Link
                to={`/chat?q=${encodeURIComponent(`Tell me about ${selected.name}`)}`}
                className="px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-lg"
              >
                Ask AI More
              </Link>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface font-label text-label-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
};
