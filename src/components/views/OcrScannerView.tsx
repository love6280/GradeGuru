import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileImage,
  Plus,
  ScanText,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { createWorker } from 'tesseract.js';
import type { AppState, OcrReviewRow, ViewId } from '../../types/grade';
import { getSortedGradeScale } from '../../utils/calculations';
import { parseMarksheetText } from '../../utils/ocrParser';
import { validateImageFile, validateSubjectInput } from '../../utils/validation';
import { GlassCard } from '../ui/GlassCard';

interface OcrScannerViewProps {
  state: AppState;
  onImportRows: (semesterNumber: number, rows: OcrReviewRow[], replaceExisting: boolean) => void;
  onNavigate: (view: ViewId) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function OcrScannerView({
  state,
  onImportRows,
  onNavigate,
  onNotify,
}: OcrScannerViewProps) {
  const sortedScale = useMemo(() => getSortedGradeScale(state.gradeScale), [state.gradeScale]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [rawText, setRawText] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const [reviewRows, setReviewRows] = useState<OcrReviewRow[]>([]);
  const [targetSemester, setTargetSemester] = useState<number>(state.activeSemester);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const runOcr = async (file: File) => {
    const check = validateImageFile(file);
    if (!check.valid) {
      setError(check.errors.join(' '));
      return;
    }

    setError('');
    setFileName(file.name);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl(nextUrl);

    setIsScanning(true);
    setProgress(5);
    setStatusText('Initializing OCR engine in your browser...');

    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    try {
      worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (typeof m.progress === 'number') {
            setProgress(Math.min(99, Math.max(5, Math.round(m.progress * 100))));
          }
          if (m.status) {
            const label = m.status.charAt(0).toUpperCase() + m.status.slice(1);
            setStatusText(`${label}...`);
          }
        },
      });

      const {
        data: { text },
      } = await worker.recognize(file);

      setRawText(text);
      const parsed = parseMarksheetText(text, state.gradeScale);
      setReviewRows(parsed);
      setProgress(100);
      setStatusText(
        parsed.length > 0
          ? `Detected ${parsed.length} subject row(s). Please review before importing.`
          : 'Scan finished, but no subject rows matched automatically. Add rows manually or inspect raw OCR text.'
      );
      if (parsed.length > 0) {
        onNotify(`Extracted ${parsed.length} subject row(s) — review below.`, 'success');
      } else {
        onNotify('No rows auto-detected. You can inspect raw text or add rows below.', 'info');
      }
    } catch {
      setError(
        'Could not run OCR right now. If you are offline, connect once to cache the English OCR language pack, then retry.'
      );
      setStatusText('');
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // Ignore cleanup errors
        }
      }
      setIsScanning(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void runOcr(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void runOcr(file);
  };

  const updateRow = (id: string, patch: Partial<OcrReviewRow>) => {
    setReviewRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeRow = (id: string) => {
    setReviewRows((prev) => prev.filter((row) => row.id !== id));
  };

  const addBlankRow = () => {
    setReviewRows((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        name: '',
        credits: '3',
        grade: sortedScale[0]?.label ?? 'A+',
        confidence: 'high',
      },
    ]);
  };

  const handleImport = () => {
    if (reviewRows.length === 0) {
      setError('Add at least one subject row before importing.');
      return;
    }

    for (let i = 0; i < reviewRows.length; i += 1) {
      const row = reviewRows[i];
      const check = validateSubjectInput(
        { name: row.name, credits: row.credits, grade: row.grade },
        state.gradeScale
      );
      if (!check.valid) {
        setError(`Row ${i + 1}: ${check.errors.join(' ')}`);
        return;
      }
    }

    setError('');
    onImportRows(targetSemester, reviewRows, replaceExisting);
    onNotify(`Imported ${reviewRows.length} subjects into Sem ${targetSemester}.`, 'success');
    onNavigate('calculator');
  };

  return (
    <div className="space-y-6">
      <GlassCard strong className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ScanText className="h-6 w-6 text-indigo-500 dark:text-indigo-300" />
              Marksheet Screenshot Scanner
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Runs 100% inside your browser using Tesseract.js — your marksheet image never leaves
              your device.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-400/30 rounded-2xl px-3.5 py-2 shrink-0">
            <CheckCircle2 className="h-4 w-4" />
            Private Client-Side OCR
          </div>
        </div>

        {/* Upload Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => !isScanning && fileInputRef.current?.click()}
          className={`rounded-3xl border-2 border-dashed p-8 text-center transition-all cursor-pointer ${
            isDragging
              ? 'border-indigo-500 bg-indigo-500/15 scale-[1.01]'
              : 'border-indigo-400/45 hover:border-indigo-500 hover:bg-indigo-500/5'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/bmp"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="mx-auto h-14 w-14 rounded-2xl bg-gradient-to-br from-cyan-500 via-indigo-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/30 mb-3">
            <UploadCloud className="h-7 w-7 text-white" />
          </div>
          <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            {isScanning ? 'Scanning marksheet...' : 'Drop a marksheet screenshot here or click to browse'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Supports PNG, JPG, WEBP, BMP up to 12 MB • Clear, cropped tables give best accuracy
          </p>
          {fileName && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-200">
              <FileImage className="h-3.5 w-3.5" />
              {fileName}
            </div>
          )}
        </div>

        {/* Progress Bar */}
        {isScanning && (
          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-300">
              <span>{statusText}</span>
              <span>{progress}%</span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-pink-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {!isScanning && statusText && (
          <p className="mt-4 text-xs font-semibold text-indigo-600 dark:text-indigo-300">
            {statusText}
          </p>
        )}

        {error && (
          <div className="mt-4 rounded-2xl bg-rose-500/12 border border-rose-400/35 px-4 py-3 flex items-start gap-2 text-xs font-semibold text-rose-700 dark:text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </GlassCard>

      {/* Side-by-side Preview & Editable Review Table */}
      {(previewUrl || reviewRows.length > 0 || rawText) && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {previewUrl && (
            <GlassCard className="p-4 xl:col-span-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Image Preview
                </h3>
                {rawText && (
                  <button
                    type="button"
                    onClick={() => setShowRawText((v) => !v)}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
                  >
                    {showRawText ? 'Hide Raw Text' : 'Show Raw Text'}
                  </button>
                )}
              </div>
              <img
                src={previewUrl}
                alt="Uploaded marksheet preview"
                className="w-full rounded-2xl border border-slate-200/70 dark:border-white/10 object-contain max-h-96 bg-slate-950/5"
              />
              {showRawText && rawText && (
                <pre className="text-[11px] leading-relaxed p-3 rounded-2xl bg-slate-900/90 text-slate-100 overflow-auto max-h-56 whitespace-pre-wrap">
                  {rawText}
                </pre>
              )}
            </GlassCard>
          )}

          <GlassCard className={`p-5 sm:p-6 ${previewUrl ? 'xl:col-span-8' : 'xl:col-span-12'}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Editable Review Table ({reviewRows.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Double-check subject names, credits, and grades before importing.
                </p>
              </div>
              <button
                type="button"
                onClick={addBlankRow}
                className="rounded-xl glass-input hover:border-indigo-400 px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Row
              </button>
            </div>

            {reviewRows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-indigo-400/35 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No rows queued yet. Click <strong>Add Row</strong> or upload another screenshot.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] border-separate border-spacing-y-2">
                  <thead>
                    <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="px-2">Subject Name</th>
                      <th className="px-2 w-24">Credits</th>
                      <th className="px-2 w-28">Grade</th>
                      <th className="px-2 w-20">Status</th>
                      <th className="px-2 w-12" />
                    </tr>
                  </thead>
                  <tbody>
                    {reviewRows.map((row) => (
                      <tr key={row.id}>
                        <td className="pr-2">
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) => updateRow(row.id, { name: e.target.value })}
                            placeholder="Subject name"
                            className="w-full rounded-xl glass-input px-3 py-2 text-sm font-semibold"
                          />
                        </td>
                        <td className="pr-2">
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            max="30"
                            value={row.credits}
                            onChange={(e) => updateRow(row.id, { credits: e.target.value })}
                            className="w-full rounded-xl glass-input px-2.5 py-2 text-sm font-semibold text-center"
                          />
                        </td>
                        <td className="pr-2">
                          <select
                            value={row.grade}
                            onChange={(e) => updateRow(row.id, { grade: e.target.value })}
                            className="w-full rounded-xl glass-input px-2.5 py-2 text-sm font-bold"
                          >
                            {sortedScale.map((g) => (
                              <option key={g.id} value={g.label} className="bg-white dark:bg-slate-900">
                                {g.label} ({g.points})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="pr-2">
                          <span
                            title={row.warning ?? 'Looks good'}
                            className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                              row.confidence === 'high'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : row.confidence === 'medium'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {row.confidence}
                          </span>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => removeRow(row.id)}
                            className="rounded-xl p-2 text-rose-500 hover:bg-rose-500/12 cursor-pointer"
                            aria-label="Remove row"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Import Controls */}
            <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                  Import into:
                  <select
                    value={targetSemester}
                    onChange={(e) => setTargetSemester(Number(e.target.value))}
                    className="rounded-xl glass-input px-3 py-1.5 text-xs font-bold"
                  >
                    {state.semesters.map((s) => (
                      <option key={s.number} value={s.number} className="bg-white dark:bg-slate-900">
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceExisting}
                    onChange={(e) => setReplaceExisting(e.target.checked)}
                    className="rounded accent-indigo-600"
                  />
                  Replace existing subjects
                </label>
              </div>

              <button
                type="button"
                onClick={handleImport}
                disabled={reviewRows.length === 0}
                className="btn-3d rounded-2xl px-6 py-2.5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Import &amp; Calculate
              </button>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
