import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CloudUpload, Database, Loader2, Plus } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { Badge } from '../components/Badge';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import type { DocumentItem } from '../types';

export const KnowledgeBasePage: React.FC = () => {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [department, setDepartment] = useState('General');
  const [category, setCategory] = useState('academic');
  const [accessLevel, setAccessLevel] = useState<'public' | 'student' | 'faculty' | 'admin'>('student');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { showToast } = useToast();

  const fetchDocs = useCallback(async () => {
    try {
      const { data } = await api.get<DocumentItem[]>('/documents');
      setDocs(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  const uploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    let okCount = 0;
    let failCount = 0;
    for (const file of Array.from(files)) {
      try {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('title', file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' '));
        fd.append('department', department);
        fd.append('category', category);
        fd.append('access_level', accessLevel);
        const { data } = await api.post<DocumentItem>('/documents/upload', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (data.status === 'failed') {
          failCount++;
          showToast(`Uploaded ${file.name}, but indexing failed: ${data.error_message || 'unreadable content'}`);
        } else {
          okCount++;
        }
      } catch (err) {
        failCount++;
        showToast(getApiErrorMessage(err, `Failed to upload ${file.name}`));
      }
    }
    if (fileRef.current) fileRef.current.value = '';
    setUploading(false);
    await fetchDocs();
    if (okCount > 0 && failCount === 0) {
      showToast(`Uploaded & indexed ${okCount} document(s). Students & faculty notified!`);
      window.dispatchEvent(new Event('campusgpt:notifications-updated'));
    }
  };

  const handleReindex = async (id: number) => {
    try {
      await api.post(`/documents/${id}/reindex`);
      await fetchDocs();
      showToast('Document re-indexed into vector store.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Re-index failed.'));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/documents/${id}`);
      setDocs((prev) => prev.filter((d) => d.id !== id));
      showToast('Document removed from database & vector store.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Delete failed.'));
    }
  };

  const filtered = docs.filter((d) => {
    const ms = statusFilter === 'all' || d.status === statusFilter;
    const mq =
      d.filename.toLowerCase().includes(search.toLowerCase()) ||
      d.title.toLowerCase().includes(search.toLowerCase());
    return ms && mq;
  });

  return (
    <PortalLayout
      variant="admin"
      title="Knowledge Base Management"
      headerRight={
        <span className="font-label text-label-sm text-light-outline hidden sm:inline">
          LangChain + Vector Pipeline
        </span>
      }
    >
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
        <section
          id="upload"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            uploadFiles(e.dataTransfer.files);
          }}
          className={`scroll-mt-20 border-2 border-dashed rounded-lg p-8 text-center flex flex-col items-center gap-3 shadow-sm transition-colors ${
            dragging
              ? 'border-light-secondary bg-light-secondary-container/20'
              : 'border-light-secondary/50 bg-light-surface-container-lowest'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
            {uploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <CloudUpload className="w-6 h-6" />}
          </div>
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Upload University Documents
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            Drag and drop official <strong>PDF, DOCX, or TXT</strong> files here to extract text, chunk, embed, and index into CampusGPT.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Department"
              className="px-3 py-1.5 rounded border border-light-outline-variant text-body-sm w-36"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-1.5 rounded border border-light-outline-variant text-body-sm"
            >
              <option value="academic">Academic Rules</option>
              <option value="exam">Exam Schedules</option>
              <option value="campus">Hostel &amp; Library</option>
              <option value="admissions">Admissions</option>
            </select>
            <select
              value={accessLevel}
              onChange={(e) =>
                setAccessLevel(e.target.value as 'public' | 'student' | 'faculty' | 'admin')
              }
              className="px-3 py-1.5 rounded border border-light-outline-variant text-body-sm"
            >
              <option value="public">Public</option>
              <option value="student">Students+</option>
              <option value="faculty">Faculty+</option>
              <option value="admin">Admin Only</option>
            </select>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx,.txt"
            multiple
            hidden
            onChange={(e) => uploadFiles(e.target.files)}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="mt-1 inline-flex items-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary shadow-sm hover:bg-light-secondary disabled:opacity-60 font-label text-label-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{uploading ? 'Processing...' : 'Select File to Upload'}</span>
          </button>
        </section>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search indexed documents..."
              className="px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-body-sm font-body w-64 focus:border-light-secondary focus:outline-none"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status"
              className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-label-md font-label focus:border-light-secondary focus:outline-none"
            >
              <option value="all">All States</option>
              <option value="indexed">Indexed</option>
              <option value="processing">Processing</option>
              <option value="uploaded">Uploaded</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Showing {filtered.length} of {docs.length} Knowledge Base entries
          </span>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant">Document</th>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant hidden lg:table-cell">Access</th>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant hidden sm:table-cell">Chunks</th>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant">Status</th>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant hidden xl:table-cell">Uploaded</th>
                  <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filtered.map((doc) => (
                  <tr key={doc.id}>
                    <td className="px-3 py-3 font-title text-title-md text-light-on-surface max-w-[180px] lg:max-w-[240px]">
                      <span className="block truncate">{doc.filename}</span>
                      <span className="block font-body text-body-sm text-light-outline truncate">{doc.department}</span>
                      {doc.error_message && (
                        <span className="block font-body text-body-sm text-light-error truncate" title={doc.error_message}>
                          {doc.error_message}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono text-mono-sm text-light-on-surface-variant hidden lg:table-cell">
                      {doc.access_level}
                    </td>
                    <td className="px-3 py-3 font-mono text-mono-sm text-light-on-surface-variant tabular-nums hidden sm:table-cell">
                      {doc.chunk_count}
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
                    <td className="px-3 py-3 font-mono text-mono-sm text-light-on-surface-variant tabular-nums hidden xl:table-cell whitespace-nowrap">
                      {new Date(doc.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleReindex(doc.id)}
                        className="font-label text-label-md text-light-secondary hover:underline"
                      >
                        {doc.status === 'failed' ? 'Retry' : 'Re-index'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id)}
                        className="font-label text-label-md text-light-error hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="p-10 text-center flex flex-col items-center gap-2.5 border-t border-light-outline-variant">
              <Database className="w-9 h-9 text-light-outline" />
              <p className="font-title text-title-md text-light-on-surface">No Knowledge Base documents match</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                }}
                className="px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      </main>
    </PortalLayout>
  );
};
