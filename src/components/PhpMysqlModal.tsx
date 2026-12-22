import { useEffect, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type { BundleFile } from '../utils/phpMysqlBundle';

interface PhpMysqlModalProps {
  isOpen: boolean;
  files: BundleFile[];
  loading: boolean;
  error: string;
  onClose: () => void;
}

export function PhpMysqlModal({
  isOpen,
  files,
  loading,
  error,
  onClose,
}: PhpMysqlModalProps) {
  const [activeFileId, setActiveFileId] = useState('schema');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (files.length > 0 && !files.some((f) => f.id === activeFileId)) {
      setActiveFileId(files[0].id);
    }
  }, [files, activeFileId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedId(activeFile.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownload = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="php-bundle-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-4xl bg-white border border-slate-200 rounded-xl overflow-hidden max-h-[88vh] flex flex-col shadow-xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500" />
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="php-bundle-title" className="text-lg font-bold text-slate-900">
              HTML, Bootstrap 5, PHP &amp; MySQL Source Bundle
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Password-protected LAMP implementation using PDO prepared statements and Bootstrap 5.3.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PHP and MySQL bundle"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-600">
            Loading protected PHP &amp; MySQL files...
          </div>
        ) : error ? (
          <div role="alert" className="p-8 text-center text-sm text-rose-700">
            {error}
          </div>
        ) : activeFile ? (
          <>
            <div className="px-6 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Source files">
                {files.map((file) => {
                  const active = file.id === activeFile.id;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveFileId(file.id)}
                      className={`px-3 py-1.5 text-xs font-mono rounded-md border transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      {file.filename}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
                >
                  {copiedId === activeFile.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download {activeFile.filename}</span>
                </button>
              </div>
            </div>

            <div className="overflow-auto bg-slate-950 text-slate-100 p-5 text-xs font-mono leading-relaxed flex-1">
              <pre>
                <code>{activeFile.content}</code>
              </pre>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
