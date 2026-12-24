import { useMemo, useState } from 'react';
import {
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Sparkles,
} from 'lucide-react';
import type { AttendanceRecord, MonthlySummary } from '../types/attendance';
import {
  evaluateRecord,
  exportRecordsToCsv,
  formatDuration,
  formatMonthLabel,
  formatPrettyDate,
  formatTimeDisplay,
  shiftMonthKey,
} from '../lib/attendanceMath';

interface HistoryViewProps {
  records: AttendanceRecord[];
  selectedMonth: string;
  onChangeMonth: (monthKey: string) => void;
  monthSummary: MonthlySummary;
  use24Hour: boolean;
  onEditRecord: (record: AttendanceRecord) => void;
  onOpenLeaveModal: () => void;
  onLoadSampleMonth: () => void;
}

type LogFilter = 'all' | 'compliant' | 'noncompliant' | 'leave';

export function HistoryView({
  records,
  selectedMonth,
  onChangeMonth,
  monthSummary,
  use24Hour,
  onEditRecord,
  onOpenLeaveModal,
  onLoadSampleMonth,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<LogFilter>('all');

  const evaluatedMonthRecords = useMemo(() => {
    const now = new Date();
    return records
      .filter((r) => r.date.startsWith(selectedMonth))
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((r) => evaluateRecord(r, now, use24Hour));
  }, [records, selectedMonth, use24Hour]);

  const filtered = useMemo(() => {
    switch (filter) {
      case 'compliant':
        return evaluatedMonthRecords.filter(
          (ev) => ev.record.status === 'present' && ev.nonComplianceCount === 0
        );
      case 'noncompliant':
        return evaluatedMonthRecords.filter(
          (ev) => ev.record.status === 'present' && ev.nonComplianceCount > 0
        );
      case 'leave':
        return evaluatedMonthRecords.filter((ev) => ev.record.status === 'leave');
      default:
        return evaluatedMonthRecords;
    }
  }, [evaluatedMonthRecords, filter]);

  const handleExportCsv = () => {
    const monthRecords = records.filter((r) => r.date.startsWith(selectedMonth));
    const csv = exportRecordsToCsv(monthRecords, use24Hour);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hazira-khata-${selectedMonth}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Month Bar & Actions */}
      <div className="bg-md-surface-container-low rounded-[28px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, -1))}
            aria-label="Previous month"
            className="w-11 h-11 rounded-full hover:bg-md-surface-container-high flex items-center justify-center m3-press cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-[160px] text-center sm:text-left">
            <h1 className="font-display font-bold text-xl text-md-on-surface">
              {formatMonthLabel(selectedMonth)}
            </h1>
            <p className="text-xs text-md-on-surface-variant tabular-nums">
              {monthSummary.presentDays} present · {monthSummary.leaveDays} leave ·{' '}
              {monthSummary.deductedLeaves} deducted
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, 1))}
            aria-label="Next month"
            className="w-11 h-11 rounded-full hover:bg-md-surface-container-high flex items-center justify-center m3-press cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenLeaveModal}
            className="min-h-[44px] px-4 rounded-full bg-md-tertiary-container text-md-on-tertiary-container text-sm font-medium inline-flex items-center gap-1.5 m3-press cursor-pointer whitespace-nowrap shrink-0"
          >
            <CalendarOff className="w-4 h-4" />
            <span>Log Leave</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={evaluatedMonthRecords.length === 0}
            className="min-h-[44px] px-4 rounded-full bg-md-primary text-md-on-primary text-sm font-medium inline-flex items-center gap-1.5 m3-press cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Segmented Control */}
      <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-md-surface-container overflow-x-auto">
        {(
          [
            { id: 'all', label: 'All Entries' },
            { id: 'compliant', label: 'On Time' },
            { id: 'noncompliant', label: 'Non-Compliant' },
            { id: 'leave', label: 'Out of Office' },
          ] as Array<{ id: LogFilter; label: string }>
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-md-primary-container text-md-on-primary-container'
                  : 'text-md-on-surface-variant hover:text-md-on-surface'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Table / List */}
      <section className="bg-md-surface-container-low rounded-[28px] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm text-md-on-surface-variant max-w-md mx-auto">
              {evaluatedMonthRecords.length === 0
                ? `No records logged for ${formatMonthLabel(selectedMonth)} yet.`
                : 'No entries match the selected filter.'}
            </p>
            {evaluatedMonthRecords.length === 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenLeaveModal}
                  className="min-h-[44px] px-5 rounded-full bg-md-surface-container-high text-md-on-surface text-sm font-medium inline-flex items-center gap-1.5 m3-press cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Leave Entry</span>
                </button>
                <button
                  type="button"
                  onClick={onLoadSampleMonth}
                  className="min-h-[44px] px-5 rounded-full bg-md-primary-container text-md-on-primary-container text-sm font-medium inline-flex items-center gap-1.5 m3-press cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Preview Sample Month</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-md-outline-variant/50 text-xs font-medium text-md-on-surface-variant">
                  <th className="py-3.5 px-5">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Arrival</th>
                  <th className="py-3.5 px-4">Calc. Exit</th>
                  <th className="py-3.5 px-4">Actual Exit</th>
                  <th className="py-3.5 px-4">Worked</th>
                  <th className="py-3.5 px-4">Compliance</th>
                  <th className="py-3.5 px-5 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-md-outline-variant/40 text-sm">
                {filtered.map((ev) => {
                  const rec = ev.record;
                  const isLeave = rec.status === 'leave';
                  const arrStr = isLeave
                    ? 'Out of Office'
                    : rec.arrivalTime
                      ? formatTimeDisplay(new Date(rec.arrivalTime), use24Hour)
                      : '—';
                  const exStr = isLeave
                    ? '—'
                    : rec.exitTime
                      ? formatTimeDisplay(new Date(rec.exitTime), use24Hour)
                      : '—';
                  const workedStr =
                    isLeave || !rec.exitTime ? '—' : formatDuration(ev.workedMinutes);

                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-md-surface-container/70 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-medium text-md-on-surface whitespace-nowrap">
                        <div>{formatPrettyDate(rec.date)}</div>
                        <div className="text-xs font-mono text-md-on-surface-variant tabular-nums">
                          {rec.date}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium">
                        <span
                          className={
                            isLeave
                              ? 'text-md-tertiary'
                              : ev.nonComplianceCount > 0
                                ? 'text-md-error'
                                : 'text-md-success'
                          }
                        >
                          {ev.sheetStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap text-md-on-surface">
                        {arrStr}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap text-md-on-surface-variant">
                        {isLeave ? '—' : ev.targetExitLabel}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap text-md-on-surface">
                        {exStr}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap text-md-on-surface-variant">
                        {workedStr}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        {isLeave ? (
                          <span className="text-md-on-surface-variant">
                            {rec.note || 'Out of Office'}
                          </span>
                        ) : ev.nonComplianceCount > 0 ? (
                          <span className="text-md-error font-medium">
                            {ev.complianceSummary} ({ev.nonComplianceCount})
                          </span>
                        ) : (
                          <span className="text-md-on-surface-variant">
                            {ev.complianceSummary}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onEditRecord(rec)}
                          aria-label={`Edit record for ${rec.date}`}
                          className="w-10 h-10 rounded-full hover:bg-md-surface-container-high inline-flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
