import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, FileSpreadsheet, Info } from 'lucide-react';
import type { AttendanceRecord } from '../types/attendance';
import { evaluateRecord, formatDuration, formatTimeDisplay } from '../lib/attendanceMath';
import { getSafeExternalUrl } from '../lib/urlSafety';

interface SheetGuideViewProps {
  records: AttendanceRecord[];
  use24Hour: boolean;
  googleSheetUrl: string;
  onUpdateSheetUrl: (url: string) => void;
}

const DEFAULT_COLUMNS = [
  { heading: 'Date', example: '2026-12-23', rule: 'Local calendar date (YYYY-MM-DD)' },
  {
    heading: 'Status',
    example: 'Present / Non-Compliant / Out of Office / Weekend',
    rule: 'Leave outputs "Out of Office"; Fridays & Saturdays are "Weekend"',
  },
  {
    heading: 'Leave Type',
    example: 'Casual / Earned / Exam / Others',
    rule: 'Recorded automatically when registering leave',
  },
  {
    heading: 'Purpose of Leave',
    example: 'Family function / Medical rest',
    rule: 'Description entered when registering or editing leave',
  },
  {
    heading: 'Arrival Time',
    example: '9:30 AM',
    rule: 'Recorded when you tap Record Arrival (or "On leave")',
  },
  {
    heading: 'Calculated Exit',
    example: '6:00 PM',
    rule: 'Arrival + 8h 30m (if >10:00 AM, fixed to 6:30 PM)',
  },
  {
    heading: 'Actual Exit',
    example: '6:05 PM',
    rule: 'Recorded when you tap Record Exit',
  },
  {
    heading: 'Worked Hours',
    example: '8h 35m',
    rule: 'Actual Exit minus Arrival Time',
  },
  {
    heading: 'Non-Compliance',
    example: '0, 1, or 2',
    rule: '+1 if Arrival > 10:00 AM, +1 if Exit < Calculated Exit',
  },
  {
    heading: 'Deducted Leave',
    example: '=FLOOR(SUM(G:G)/3, 1)',
    rule: '1 day deducted for every 3 non-compliances',
  },
];

export function SheetGuideView({
  records,
  use24Hour,
  googleSheetUrl,
  onUpdateSheetUrl,
}: SheetGuideViewProps) {
  const [urlDraft, setUrlDraft] = useState(googleSheetUrl);
  const [urlError, setUrlError] = useState('');
  const [savedToast, setSavedToast] = useState(false);
  const [copiedFormula, setCopiedFormula] = useState(false);
  const savedTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const safeSheetUrl = getSafeExternalUrl(googleSheetUrl, false);

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setUrlError('');
      onUpdateSheetUrl('');
      setSavedToast(true);
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
      savedTimerRef.current = window.setTimeout(() => setSavedToast(false), 2000);
      return;
    }
    const safe = getSafeExternalUrl(trimmed, false);
    if (!safe) {
      setUrlError('Please enter a valid https:// Google Sheet link.');
      return;
    }
    setUrlError('');
    setUrlDraft(safe);
    onUpdateSheetUrl(safe);
    setSavedToast(true);
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedToast(false), 2000);
  };

  const formulaText =
    '=IF(B2="Out of Office","Out of Office",IF(C2="","",IF(TIMEVALUE(C2)>TIME(10,0,0),TIME(18,30,0),C2+TIME(8,30,0))))';

  const handleCopyFormula = async () => {
    try {
      await navigator.clipboard.writeText(formulaText);
      setCopiedFormula(true);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopiedFormula(false), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const latestRow = records[0] ? evaluateRecord(records[0], new Date(), use24Hour) : null;

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <section className="bg-md-surface-container-low rounded-[32px] p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-md-primary-container text-md-on-primary-container flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-md-on-surface tracking-tight">
              Connect Google Sheets
            </h1>
            <p className="mt-2 text-sm sm:text-base text-md-on-surface-variant max-w-[68ch] leading-relaxed">
              Your daily Arrival, Calculated Exit, Actual Exit, Non-compliance count, and &ldquo;Out
              of Office&rdquo; leaves can sync automatically to a single Google Sheet. Once you
              share your exact column headings and calculation rules, I will wire live syncing
              directly to your sheet.
            </p>
          </div>
        </div>

        {/* Save your Sheet URL */}
        <form onSubmit={handleSaveUrl} className="mt-6 pt-5 border-t border-md-outline-variant/50">
          <label className="block text-xs font-medium text-md-on-surface-variant mb-2">
            Your Google Sheet Link (optional bookmark for quick access)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => {
                setUrlDraft(e.target.value);
                if (urlError) setUrlError('');
              }}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="flex-1 min-h-[48px] px-4 rounded-2xl bg-md-surface-container border border-md-outline-variant text-sm text-md-on-surface placeholder:text-md-on-surface-variant/60"
            />
            <button
              type="submit"
              className="min-h-[48px] px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold m3-press cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
            >
              {savedToast ? <Check className="w-4 h-4" /> : null}
              <span>{savedToast ? 'Saved' : 'Save Link'}</span>
            </button>
            {safeSheetUrl && (
              <a
                href={safeSheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-5 rounded-full bg-md-secondary-container text-md-on-secondary-container text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>Open Sheet</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
          {urlError && <p className="mt-2 text-xs text-md-error">{urlError}</p>}
        </form>
      </section>

      {/* Two Ways to Connect */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-md-surface-container-low rounded-[28px] p-6">
          <div className="text-xs font-medium text-md-primary">Option 1 · Recommended here</div>
          <h2 className="mt-1 font-display font-bold text-xl text-md-on-surface">
            Direct Google Sign-In Sync
          </h2>
          <ol className="mt-4 space-y-2.5 text-sm text-md-on-surface-variant list-decimal list-inside leading-relaxed">
            <li>Create a blank Google Sheet in your Drive with your preferred column headings.</li>
            <li>Reply in chat with your exact column headings and calculation rules.</li>
            <li>
              Enable Google Sheets connection when prompted and tap{' '}
              <strong className="text-md-on-surface">Sign in with Google</strong> inside the app.
            </li>
            <li>
              Every Arrival, Exit, and &ldquo;Out of Office&rdquo; tap appends or updates that
              day&apos;s row in your sheet.
            </li>
          </ol>
        </section>

        <section className="bg-md-surface-container-low rounded-[28px] p-6">
          <div className="text-xs font-medium text-md-tertiary">Option 2 · Android APK via GitHub</div>
          <h2 className="mt-1 font-display font-bold text-xl text-md-on-surface">
            Google Apps Script Web App
          </h2>
          <ol className="mt-4 space-y-2.5 text-sm text-md-on-surface-variant list-decimal list-inside leading-relaxed">
            <li>
              In your Google Sheet, go to{' '}
              <strong className="text-md-on-surface">Extensions → Apps Script</strong>.
            </li>
            <li>
              Paste a small <code className="font-mono text-xs">doPost(e)</code> handler that writes
              each attendance payload into your exact columns.
            </li>
            <li>Deploy as a Web App and paste the URL into your Android app settings.</li>
            <li>
              Works cleanly inside GitHub-built Android APKs with zero complex OAuth redirects.
            </li>
          </ol>
        </section>
      </div>

      {/* Starter Column Mapping Table */}
      <section className="bg-md-surface-container-low rounded-[28px] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display font-semibold text-lg text-md-on-surface">
              Starter column layout
            </h2>
            <p className="text-xs text-md-on-surface-variant mt-0.5">
              Preview only — share your exact column names and I will replace these immediately.
            </p>
          </div>
          {latestRow && (
            <span className="text-xs font-mono text-md-on-surface-variant tabular-nums">
              Latest entry: {latestRow.record.date} · {latestRow.sheetStatus}
              {latestRow.workedMinutes !== null && latestRow.record.exitTime
                ? ` · ${formatDuration(latestRow.workedMinutes)}`
                : latestRow.record.arrivalTime
                  ? ` · In ${formatTimeDisplay(new Date(latestRow.record.arrivalTime), use24Hour)}`
                  : ''}
            </span>
          )}
        </div>

        <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-md-outline-variant/50 text-xs font-medium text-md-on-surface-variant">
                <th className="py-2.5 pr-4">Suggested Heading</th>
                <th className="py-2.5 pr-4">Example Output</th>
                <th className="py-2.5">Rule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-md-outline-variant/40">
              {DEFAULT_COLUMNS.map((col) => (
                <tr key={col.heading}>
                  <td className="py-3 pr-4 font-medium text-md-on-surface whitespace-nowrap">
                    {col.heading}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-md-primary whitespace-nowrap">
                    {col.example}
                  </td>
                  <td className="py-3 text-xs text-md-on-surface-variant">{col.rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 rounded-2xl bg-md-surface-container p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-md-on-surface">
              <Info className="w-3.5 h-3.5 text-md-primary" />
              <span>Sample Google Sheet formula for Calculated Exit (Column D)</span>
            </div>
            <button
              type="button"
              onClick={handleCopyFormula}
              className="min-h-[32px] px-3 rounded-full text-xs font-medium bg-md-surface-container-highest text-md-on-surface inline-flex items-center gap-1 cursor-pointer m3-press shrink-0"
            >
              {copiedFormula ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedFormula ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <code className="block font-mono text-xs text-md-on-surface-variant break-all leading-relaxed">
            {formulaText}
          </code>
        </div>
      </section>
    </div>
  );
}
