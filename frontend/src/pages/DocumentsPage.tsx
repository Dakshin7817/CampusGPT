import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileX, Search, Upload, X } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage, getStoredToken, API_BASE_URL } from '../lib/api';
import type { DocumentItem } from '../types';

const CATEGORIES = [
  { key: 'all', label: 'All Documents' },
  { key: 'academic', label: 'Academic Rules' },
  { key: 'exam', label: 'Exam Schedules' },
  { key: 'campus', label: 'Hostel & Library' },
  { key: 'admissions', label: 'Admissions' },
];

export const DocumentsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [cat, setCat] = useState('all');
  const [search, setSearch] = useState('');
  const [previewDoc, setPreviewDoc] = useState<{ title: string; content: string } | null>(null);

  useEffect(() => {
    api.get<DocumentItem[]>('/documents').then((res) => setDocs(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewDoc(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered = docs.filter((d) => {
    const matchCat = cat === 'all' || d.category === cat;
    const matchQ =
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.filename.toLowerCase().includes(search.toLowerCase()) ||
      d.department.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQ;
  });

  const handlePreview = async (doc: DocumentItem) => {
    try {
      const { data } = await api.get<{ title: string; content: string }>(`/documents/${doc.id}/content`);
      setPreviewDoc(data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not load document preview.'));
    }
  };

  const handleDownload = async (doc: DocumentItem) => {
    try {
      const token = getStoredToken();
      const resp = await fetch(`${API_BASE_URL}/documents/${doc.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error('Download failed');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Downloading ${doc.filename}`);
    } catch {
      showToast('Unable to download document.');
    }
  };

  return (
    <PortalLayout
      variant="student"
      title="Document Center"
      headerRight={
        user?.role === 'admin' ? (
          <Link
            to="/admin/knowledge-base"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-secondary transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>Upload (Admin)</span>
          </Link>
        ) : undefined
      }
    >
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setCat(c.key)}
                className={`px-3 py-1.5 rounded-full font-label text-label-md transition-colors ${
                  cat === c.key
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-outline" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents..."
              className="w-full pl-9 pr-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-body-sm font-body focus:border-light-secondary focus:outline-none"
            />
          </div>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant">Document Title</th>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant hidden md:table-cell">Department</th>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant">Status</th>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant hidden sm:table-cell">Uploaded</th>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filtered.map((doc) => (
                  <tr key={doc.id} className="hover:bg-light-surface-container-low/50">
                    <td className="px-3 py-3 font-title text-title-md text-light-on-surface max-w-[230px]">
                      <span className="block truncate">{doc.title}</span>
                      <span className="block truncate font-mono text-mono-sm text-light-outline">{doc.filename}</span>
                    </td>
                    <td className="px-3 py-3 font-body text-body-sm text-light-on-surface-variant hidden md:table-cell">
                      {doc.department}
                    </td>
                    <td className="px-3 py-3">
                      <Badge
                        variant={
                          doc.status === 'indexed'
                            ? 'success'
                            : doc.status === 'failed'
                            ? 'error'
                            : doc.status === 'processing'
                            ? 'warning'
                            : 'secondary'
                        }
                      >
                        {doc.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 font-mono text-mono-sm text-light-on-surface-variant tabular-nums hidden sm:table-cell whitespace-nowrap">
                      {new Date(doc.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handlePreview(doc)}
                        className="font-label text-label-md text-light-secondary hover:underline"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(doc)}
                        className="font-label text-label-md text-light-primary hover:underline"
                      >
                        Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="p-10 text-center flex flex-col items-center gap-2.5 border-t border-light-outline-variant">
              <FileX className="w-9 h-9 text-light-outline" />
              <p className="font-title text-title-md text-light-on-surface">No documents match your search</p>
              <button
                type="button"
                onClick={() => {
                  setCat('all');
                  setSearch('');
                }}
                className="px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      </main>

      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-modal-title"
          className="fixed inset-0 z-50 bg-light-inverse-surface/50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewDoc(null);
          }}
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-2xl w-full max-h-[85vh] p-6 shadow-md flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 id="pdf-modal-title" className="font-headline text-headline-sm text-light-on-surface truncate">
                {previewDoc.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="text-light-outline hover:text-light-on-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-5 overflow-y-auto flex-1">
              <pre className="whitespace-pre-wrap font-body text-body-sm text-light-on-surface leading-relaxed">
                {previewDoc.content}
              </pre>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
};
