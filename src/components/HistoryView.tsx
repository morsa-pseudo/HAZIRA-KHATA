import { useMemo, useState } from 'react';
import {
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pencil,
  Plus,
  Sparkles,
} from 'lucide-react';
import type { AttendanceRecord, MonthlySummary } from '../types/attendance';
import {
  evaluateRecord,
  formatDuration,
  formatMonthLabel,
  formatPrettyDate,
  formatTimeDisplay,
  getWeekendDatesInMonth,
  shiftMonthKey,
} from '../lib/attendanceMath';

interface HistoryViewProps {
  records: AttendanceRecord[];
  selectedMonth: string;
  onChangeMonth: (monthKey: string) => void;
  monthSummary: MonthlySummary;
  use24Hour: boolean;
  googleSheetUrl: string;
  onOpenSheetRecords: () => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onOpenLeaveModal: () => void;
  onLoadSampleMonth: () => void;
}

type LogFilter = 'all' | 'compliant' | 'noncompliant' | 'leave' | 'weekend';

type HistoryRow =
  | { kind: 'record'; date: string; ev: ReturnType<typeof evaluateRecord> }
  | { kind: 'weekend'; date: string };

export function HistoryView({
  records,
  selectedMonth,
  onChangeMonth,
  monthSummary,
  use24Hour,
  onOpenSheetRecords,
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

  const monthRows = useMemo<HistoryRow[]>(() => {
    const recordDates = new Set(evaluatedMonthRecords.map((ev) => ev.record.date));
    const rows: HistoryRow[] = evaluatedMonthRecords.map((ev) => ({
      kind: 'record',
      date: ev.record.date,
      ev,
    }));
    for (const wd of getWeekendDatesInMonth(selectedMonth)) {
      if (!recordDates.has(wd)) {
        rows.push({ kind: 'weekend', date: wd });
      }
    }
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [evaluatedMonthRecords, selectedMonth]);

  const filtered = useMemo<HistoryRow[]>(() => {
    switch (filter) {
      case 'compliant':
        return monthRows.filter(
          (row) =>
            row.kind === 'record' &&
            row.ev.record.status === 'present' &&
            row.ev.nonComplianceCount === 0
        );
      case 'noncompliant':
        return monthRows.filter(
          (row) =>
            row.kind === 'record' &&
            row.ev.record.status === 'present' &&
            row.ev.nonComplianceCount > 0
        );
      case 'leave':
        return monthRows.filter(
          (row) => row.kind === 'record' && row.ev.record.status === 'leave'
        );
      case 'weekend':
        return monthRows.filter((row) => row.kind === 'weekend');
      default:
        return monthRows;
    }
  }, [monthRows, filter]);

  return (
    <div className="space-y-5">
      {/* Month Bar & Actions (Centered alignment) */}
      <div className="bg-md-surface-container-low rounded-[28px] p-5 sm:p-6 flex flex-col items-center justify-center text-center gap-4">
        <div className="flex items-center justify-center gap-2 sm:gap-4 w-full">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, -1))}
            aria-label="Previous month"
            className="w-11 h-11 rounded-full hover:bg-md-surface-container-high flex items-center justify-center m3-press cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-[168px] text-center">
            <h1 className="font-display font-bold text-xl sm:text-2xl text-md-on-surface">
              {formatMonthLabel(selectedMonth)}
            </h1>
            <p className="text-xs text-md-on-surface-variant tabular-nums mt-0.5">
              {monthSummary.presentDays} present · {monthSummary.leaveDays} leave ·{' '}
              {monthSummary.deductedLeaves} deducted
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, 1))}
            aria-label="Next month"
            className="w-11 h-11 rounded-full hover:bg-md-surface-container-high flex items-center justify-center m3-press cursor-pointer shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onOpenLeaveModal}
            className="min-h-[44px] px-5 rounded-full bg-md-tertiary-container text-md-on-tertiary-container text-sm font-medium inline-flex items-center gap-1.5 m3-press cursor-pointer whitespace-nowrap shrink-0"
          >
            <CalendarOff className="w-4 h-4" />
            <span>Record Leave</span>
          </button>
          <button
            type="button"
            onClick={onOpenSheetRecords}
            className="min-h-[44px] px-5 rounded-full bg-md-primary text-md-on-primary text-sm font-medium inline-flex items-center gap-1.5 m3-press cursor-pointer whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Records</span>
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
            { id: 'leave', label: 'On Leave' },
            { id: 'weekend', label: 'Weekend' },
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
                {filtered.map((row) => {
                  if (row.kind === 'weekend') {
                    return (
                      <tr
                        key={`wknd-${row.date}`}
                        className="bg-md-surface-container/45 text-md-on-surface-variant"
                      >
                        <td className="py-3.5 px-5 font-medium whitespace-nowrap">
                          <div>{formatPrettyDate(row.date)}</div>
                          <div className="text-xs font-mono tabular-nums opacity-75">
                            {row.date}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium">
                          Weekend
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                          —
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                          —
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                          —
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                          —
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          No entry required
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap text-xs opacity-50">
                          —
                        </td>
                      </tr>
                    );
                  }

                  const ev = row.ev;
                  const rec = ev.record;
                  const isLeave = rec.status === 'leave';
                  const arrStr = isLeave
                    ? 'On leave'
                    : rec.arrivalTime
                      ? formatTimeDisplay(new Date(rec.arrivalTime), use24Hour)
                      : '—';
                  const exStr = isLeave
                    ? '--:--'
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
                          {isLeave && rec.leaveType
                            ? `Out of Office · ${rec.leaveType}`
                            : ev.sheetStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap text-md-on-surface">
                        {arrStr}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap text-md-on-surface-variant">
                        {isLeave ? '--:--' : ev.targetExitLabel}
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
                            {rec.note || ev.complianceSummary}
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
