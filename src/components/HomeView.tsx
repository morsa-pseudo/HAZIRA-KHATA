import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarOff,
  LogIn,
  LogOut,
  Pencil,
  ShieldAlert,
} from 'lucide-react';
import type {
  AttendanceRecord,
  EvaluatedAttendance,
  MonthlySummary,
  UserProfile,
  WidgetConfig,
} from '../types/attendance';
import {
  NON_COMPLIANCE_PER_LEAVE,
  SHIFT_DURATION_MINUTES,
  formatDuration,
  formatMonthLabel,
  formatTimeDisplay,
} from '../lib/attendanceMath';
import { ShapeClockWidget } from './ShapeClockWidget';

interface HomeViewProps {
  profile: UserProfile | null;
  todayRecord: AttendanceRecord | null;
  evaluatedToday: EvaluatedAttendance | null;
  monthSummary: MonthlySummary;
  widgetConfig: WidgetConfig;
  use24Hour: boolean;
  onRecordArrival: () => void;
  onRecordExit: () => void;
  onOpenLeaveModal: () => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onOpenWidgetSettings: () => void;
}

export function HomeView({
  profile,
  todayRecord,
  evaluatedToday,
  monthSummary,
  widgetConfig,
  use24Hour,
  onRecordArrival,
  onRecordExit,
  onOpenLeaveModal,
  onEditRecord,
  onOpenWidgetSettings,
}: HomeViewProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const isLeaveToday = todayRecord?.status === 'leave';
  const hasArrived = Boolean(todayRecord?.arrivalTime) && !isLeaveToday;
  const hasExited = Boolean(todayRecord?.exitTime) && !isLeaveToday;

  const progressPct = (() => {
    if (!hasArrived || !evaluatedToday?.workedMinutes) return 0;
    return Math.min(100, Math.round((evaluatedToday.workedMinutes / SHIFT_DURATION_MINUTES) * 100));
  })();

  const liveClockStr = formatTimeDisplay(now, use24Hour);
  const fullDateStr = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const arrivalDisplay =
    hasArrived && todayRecord?.arrivalTime
      ? formatTimeDisplay(new Date(todayRecord.arrivalTime), use24Hour)
      : '--:--';
  const exitActualDisplay =
    hasExited && todayRecord?.exitTime
      ? formatTimeDisplay(new Date(todayRecord.exitTime), use24Hour)
      : '--:--';

  const deductionProgressCount = monthSummary.progressToNextDeduction;
  const nextDeductionRemaining = NON_COMPLIANCE_PER_LEAVE - deductionProgressCount;

  return (
    <div className="space-y-6">
      {/* Top User Identity Card (Welcome, Name in bold, Staff ID in smaller regular font) */}
      <section className="bg-md-surface-container-low rounded-[28px] px-5 py-4 sm:px-6 sm:py-5">
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-normal text-md-on-surface-variant">
            Welcome
          </div>
          <div className="font-display font-bold text-lg sm:text-xl text-md-on-surface truncate leading-tight">
            {profile?.name || 'Your Name'}
          </div>
          <div className="mt-0.5 text-xs sm:text-sm font-normal text-md-on-surface-variant truncate">
            Staff ID: {profile?.staffId || '—'}
          </div>
        </div>
      </section>

      {/* Main Split: Left Attendance Action Surface / Right Shape Clock Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Dominant Hero Action Card */}
        <section className="lg:col-span-7 bg-md-surface-container-low rounded-[32px] p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-md-on-surface-variant">
              <span>{fullDateStr}</span>
              <span className="font-mono tabular-nums font-medium text-md-on-surface">
                {liveClockStr}
              </span>
            </div>

            <div className="mt-5">
              <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-md-on-surface leading-[1.15] [text-wrap:balance]">
                {isLeaveToday
                  ? 'Marked Out of Office'
                  : !hasArrived
                    ? 'Ready to start your day'
                    : hasExited
                      ? 'Shift completed for today'
                      : evaluatedToday?.isLateArrival
                        ? 'Late entry recorded'
                        : evaluatedToday?.remainingMinutes === 0
                          ? 'Eligible to leave now'
                          : 'Work shift in progress'}
              </h1>

              <p className="mt-2 text-sm sm:text-base text-md-on-surface-variant leading-relaxed max-w-[60ch]">
                {isLeaveToday
                  ? 'Today is logged as Out of Office. It counts toward your monthly leave total.'
                  : !hasArrived
                    ? 'Flexible entry window is 9:00 AM to 10:00 AM. Your exit time is calculated 8 hours 30 minutes after arrival.'
                    : evaluatedToday?.isLateArrival
                      ? 'Arrived after 10:00 AM (non-compliance). You may leave anytime between 5:30 PM and 6:30 PM; calculated exit is set to 6:30 PM.'
                      : hasExited
                        ? evaluatedToday?.isEarlyExit
                          ? 'Exit recorded before 5:30 PM, which counts as an early exit non-compliance.'
                          : `Worked ${formatDuration(evaluatedToday?.workedMinutes ?? null)} today with compliant timings.`
                        : evaluatedToday?.remainingMinutes === 0
                          ? `Your 8h 30m shift is complete. Tap Record Exit when you head out.`
                          : `${formatDuration(evaluatedToday?.remainingMinutes ?? null)} remaining to reach your calculated exit time.`}
              </p>
            </div>

            {/* Today's Entry / Calculated Exit / Actual Exit Readout */}
            <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-4 pt-5 border-t border-md-outline-variant/50">
              <div>
                <div className="text-xs text-md-on-surface-variant">Arrival</div>
                <div className="mt-1 font-mono font-bold text-lg sm:text-2xl tabular-nums text-md-on-surface">
                  {isLeaveToday ? 'OOO' : arrivalDisplay}
                </div>
              </div>
              <div>
                <div className="text-xs text-md-on-surface-variant">Calculated Exit</div>
                <div
                  className={`mt-1 font-mono font-bold text-lg sm:text-2xl tabular-nums ${
                    evaluatedToday?.isLateArrival ? 'text-md-error' : 'text-md-primary'
                  }`}
                >
                  {isLeaveToday ? 'OOO' : evaluatedToday?.targetExitLabel ?? '--:--'}
                </div>
              </div>
              <div>
                <div className="text-xs text-md-on-surface-variant">Actual Exit</div>
                <div className="mt-1 font-mono font-bold text-lg sm:text-2xl tabular-nums text-md-on-surface">
                  {isLeaveToday ? 'OOO' : exitActualDisplay}
                </div>
              </div>
            </div>

            {/* Shift Progress Bar when arrived */}
            {hasArrived && (
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs text-md-on-surface-variant mb-2">
                  <span>
                    Elapsed:{' '}
                    <strong className="font-mono tabular-nums text-md-on-surface">
                      {formatDuration(evaluatedToday?.workedMinutes ?? null)}
                    </strong>
                  </span>
                  <span className="font-mono tabular-nums">{progressPct}% of 8h 30m</span>
                </div>
                <div className="h-3 w-full rounded-full bg-md-surface-container-highest overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      evaluatedToday?.isLateArrival ? 'bg-md-error' : 'bg-md-primary'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Primary Action Buttons (Thumb-friendly 52px height, M3 Expressive morph radius) */}
          <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {!hasArrived && !isLeaveToday && (
              <button
                type="button"
                onClick={onRecordArrival}
                className="flex-1 min-h-[56px] px-6 rounded-[28px] active:rounded-[18px] bg-md-primary text-md-on-primary font-display font-semibold text-base inline-flex items-center justify-center gap-2.5 m3-press hover:brightness-95 cursor-pointer"
              >
                <LogIn className="w-5 h-5" />
                <span>Record Arrival</span>
              </button>
            )}

            {hasArrived && !hasExited && (
              <button
                type="button"
                onClick={onRecordExit}
                className="flex-1 min-h-[56px] px-6 rounded-[28px] active:rounded-[18px] bg-md-primary text-md-on-primary font-display font-semibold text-base inline-flex items-center justify-center gap-2.5 m3-press hover:brightness-95 cursor-pointer"
              >
                <LogOut className="w-5 h-5" />
                <span>Record Exit</span>
              </button>
            )}

            {(hasExited || isLeaveToday) && todayRecord && (
              <button
                type="button"
                onClick={() => onEditRecord(todayRecord)}
                className="flex-1 min-h-[56px] px-6 rounded-[28px] bg-md-secondary-container text-md-on-secondary-container font-display font-semibold text-base inline-flex items-center justify-center gap-2.5 m3-press hover:brightness-95 cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
                <span>Edit Today&apos;s Log</span>
              </button>
            )}

            {hasArrived && todayRecord && !hasExited && (
              <button
                type="button"
                onClick={() => onEditRecord(todayRecord)}
                className="min-h-[56px] px-5 rounded-[28px] bg-md-surface-container-high text-md-on-surface font-medium text-sm inline-flex items-center justify-center gap-2 m3-press hover:bg-md-surface-container-highest cursor-pointer whitespace-nowrap shrink-0"
              >
                <Pencil className="w-4 h-4" />
                <span>Adjust Time</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenLeaveModal}
              className="min-h-[56px] px-5 rounded-[28px] bg-md-tertiary-container text-md-on-tertiary-container font-medium text-sm inline-flex items-center justify-center gap-2 m3-press hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <CalendarOff className="w-4 h-4" />
              <span>Record Leave</span>
            </button>
          </div>

          {hasArrived && !hasExited && evaluatedToday?.isLateArrival && (
            <div className="mt-4 flex items-start gap-2.5 text-xs text-md-on-error-container bg-md-error-container/70 rounded-2xl px-4 py-3">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-md-error" />
              <span>
                Arrival after 10:00 AM is counted as 1 non-compliance. Every 3 non-compliances deduct
                1 day of leave.
              </span>
            </div>
          )}
        </section>

        {/* Right Column: Live Shape Clock Widget Preview */}
        <section className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex-1 flex flex-col justify-center bg-md-surface-container rounded-[32px] p-5 sm:p-6">
            <ShapeClockWidget
              config={widgetConfig}
              evaluatedToday={evaluatedToday}
              onOpenWidgetSettings={onOpenWidgetSettings}
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-md-on-surface-variant">
              <span>Window: 9:00 AM – 10:00 AM</span>
              <span aria-hidden="true">·</span>
              <span>Shift: 8h 30m</span>
              <span aria-hidden="true">·</span>
              <span>Min Exit: 5:30 PM</span>
            </div>
          </div>
        </section>
      </div>

      {/* Monthly Overview: 3 Core Required Metric Cards */}
      <section aria-label="Monthly attendance summary">
        <div className="flex items-baseline justify-between mb-3 px-1">
          <h2 className="font-display font-semibold text-lg text-md-on-surface">
            {formatMonthLabel(monthSummary.monthKey)}
          </h2>
          <span className="text-xs text-md-on-surface-variant tabular-nums">
            {monthSummary.presentDays} {monthSummary.presentDays === 1 ? 'day' : 'days'} attended
            {monthSummary.avgWorkedMinutes > 0 &&
              ` · Avg ${formatDuration(monthSummary.avgWorkedMinutes)}`}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Card 1: Total Leave */}
          <div className="bg-md-surface-container-low rounded-[28px] p-5 sm:p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-md-on-surface-variant">Total leave</span>
              <CalendarOff className="w-5 h-5 text-md-tertiary" aria-hidden="true" />
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display font-bold text-4xl tabular-nums text-md-on-surface">
                {monthSummary.leaveDays}
              </span>
              <span className="text-sm text-md-on-surface-variant">
                {monthSummary.leaveDays === 1 ? 'day' : 'days'}
              </span>
            </div>
            <p className="mt-2 text-xs text-md-on-surface-variant">
              Recorded as &ldquo;Out of Office&rdquo; in sheet
            </p>
          </div>

          {/* Card 2: Non-compliance */}
          <div className="bg-md-surface-container-low rounded-[28px] p-5 sm:p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-md-on-surface-variant">Non-compliance</span>
              <AlertTriangle className="w-5 h-5 text-md-warning" aria-hidden="true" />
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display font-bold text-4xl tabular-nums text-md-on-surface">
                {monthSummary.nonComplianceCount}
              </span>
              <span className="text-sm text-md-on-surface-variant">
                {monthSummary.nonComplianceCount === 1 ? 'instance' : 'instances'}
              </span>
            </div>
            <p className="mt-2 text-xs text-md-on-surface-variant tabular-nums">
              {monthSummary.lateArrivals} late (&gt;10:00 AM) · {monthSummary.earlyExits} early
              (&lt;5:30 PM)
            </p>
          </div>

          {/* Card 3: Leaves deducted due to Non-compliance (exact requested label) */}
          <div
            className={`rounded-[28px] p-5 sm:p-6 flex flex-col justify-between ${
              monthSummary.deductedLeaves > 0
                ? 'bg-md-error-container text-md-on-error-container'
                : 'bg-md-surface-container-low text-md-on-surface'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className={`text-sm font-medium leading-snug ${
                  monthSummary.deductedLeaves > 0
                    ? 'text-md-on-error-container'
                    : 'text-md-on-surface-variant'
                }`}
              >
                Leaves deducted due to Non-compliance
              </span>
              <ShieldAlert
                className={`w-5 h-5 shrink-0 ${
                  monthSummary.deductedLeaves > 0 ? 'text-md-error' : 'text-md-on-surface-variant'
                }`}
                aria-hidden="true"
              />
            </div>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display font-bold text-4xl tabular-nums">
                {monthSummary.deductedLeaves}
              </span>
              <span className="text-sm opacity-80">
                {monthSummary.deductedLeaves === 1 ? 'day deducted' : 'days deducted'}
              </span>
            </div>

            {/* 3-strike visual bar */}
            <div className="mt-3">
              <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
                {[0, 1, 2].map((slot) => (
                  <div
                    key={slot}
                    className={`h-1.5 rounded-full transition-colors ${
                      slot < deductionProgressCount
                        ? monthSummary.deductedLeaves > 0
                          ? 'bg-md-error'
                          : 'bg-md-warning'
                        : monthSummary.deductedLeaves > 0
                          ? 'bg-md-on-error-container/20'
                          : 'bg-md-surface-container-highest'
                    }`}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-xs opacity-80 tabular-nums">
                {deductionProgressCount === 0
                  ? '3 non-compliances = 1 leave deducted'
                  : `${nextDeductionRemaining} more until next leave deduction`}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
