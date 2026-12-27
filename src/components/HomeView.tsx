import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Flag,
  LogIn,
  LogOut,
  Pencil,
} from 'lucide-react';
import type {
  AttendanceRecord,
  MonthlySummary,
  UserProfile,
  WidgetConfig,
} from '../types/attendance';
import {
  NON_COMPLIANCE_PER_LEAVE,
  SHIFT_DURATION_MINUTES,
  evaluateRecord,
  formatDuration,
  formatMonthLabel,
  formatTimeDisplay,
  getLocalDateKey,
  isWeekendDateKey,
  shiftMonthKey,
} from '../lib/attendanceMath';
import { ShapeClockWidget } from './ShapeClockWidget';

interface HomeViewProps {
  profile: UserProfile | null;
  todayRecord: AttendanceRecord | null;
  homeMonthKey: string;
  onChangeHomeMonth: (monthKey: string) => void;
  monthSummary: MonthlySummary;
  widgetConfig: WidgetConfig;
  use24Hour: boolean;
  onRecordArrival: () => void;
  onRecordExit: () => void;
  onOpenLeaveModal: () => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onOpenWidgetSettings: () => void;
}

function SleepingBedIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <span className={`relative inline-flex items-end justify-center ${className}`} aria-hidden="true">
      <BedDouble className="w-5 h-5" strokeWidth={1.9} />
      <span className="absolute -top-1 -right-1.5 text-[9px] font-bold leading-none tracking-tight">
        Zz
      </span>
    </span>
  );
}

export function HomeView({
  profile,
  todayRecord,
  homeMonthKey,
  onChangeHomeMonth,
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

  // Battery-friendly minute-aligned tick (UI displays HH:mm, no seconds); paused when hidden
  useEffect(() => {
    let timerId: number | null = null;
    const clearScheduled = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };
    const scheduleNextMinute = () => {
      clearScheduled();
      if (document.visibilityState !== 'visible') return;
      const msUntilNextMinute = 60_000 - (Date.now() % 60_000) + 50;
      timerId = window.setTimeout(() => {
        setNow(new Date());
        scheduleNextMinute();
      }, msUntilNextMinute);
    };
    const syncNow = () => {
      setNow(new Date());
      scheduleNextMinute();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncNow();
      } else {
        clearScheduled();
      }
    };
    scheduleNextMinute();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncNow);
    return () => {
      clearScheduled();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncNow);
    };
  }, []);

  // Recompute live evaluation against current clock time so Elapsed bar always updates
  const evaluatedToday = useMemo(
    () => (todayRecord ? evaluateRecord(todayRecord, now, use24Hour) : null),
    [todayRecord, now, use24Hour]
  );

  const isLeaveToday = todayRecord?.status === 'leave';
  const isWeekendToday = !todayRecord && isWeekendDateKey(getLocalDateKey(now));
  const hasArrived = Boolean(todayRecord?.arrivalTime) && !isLeaveToday;
  const hasExited = Boolean(todayRecord?.exitTime) && !isLeaveToday;

  const progressPct = (() => {
    if (!hasArrived || evaluatedToday?.workedMinutes === null || evaluatedToday?.workedMinutes === undefined) {
      return 0;
    }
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
      {/* Top User Identity Card (larger Welcome + Name matching hero heading size) */}
      <section className="bg-md-surface-container-low rounded-[28px] px-6 py-5 sm:px-7 sm:py-6">
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-medium text-md-on-surface-variant leading-snug">
            Welcome
          </div>
          <div className="font-display font-bold text-3xl sm:text-4xl text-md-on-surface break-words leading-[1.15] tracking-tight mt-0.5">
            {profile?.name || 'Your Name'}
          </div>
          {profile?.staffId ? (
            <div className="mt-1.5 text-sm font-normal text-md-on-surface-variant break-words">
              {profile.staffId}
            </div>
          ) : null}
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
                  ? 'On Leave'
                  : isWeekendToday
                    ? 'Weekend'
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

              {isLeaveToday ? (
                <div className="mt-2.5 space-y-1 max-w-[60ch]">
                  <p className="text-sm sm:text-base font-medium text-md-on-surface">
                    {todayRecord?.leaveType ? `${todayRecord.leaveType} Leave` : 'Leave'}
                  </p>
                  {(() => {
                    const rawPurpose = todayRecord?.note?.trim() ?? '';
                    const isLegacyPlaceholder =
                      !rawPurpose ||
                      rawPurpose.toLowerCase() === 'out of office' ||
                      (todayRecord?.leaveType &&
                        rawPurpose.toLowerCase() === `${todayRecord.leaveType.toLowerCase()} leave`);
                    return !isLegacyPlaceholder ? (
                      <p className="text-sm text-md-on-surface-variant leading-relaxed whitespace-pre-wrap">
                        {rawPurpose}
                      </p>
                    ) : null;
                  })()}
                </div>
              ) : (
                <p className="mt-2 text-sm sm:text-base text-md-on-surface-variant leading-relaxed max-w-[60ch]">
                  {isWeekendToday
                    ? 'Friday and Saturday are weekly off days. No attendance entry is required today.'
                    : !hasArrived
                      ? 'Flexible entry window is 9:00 AM to 10:00 AM. Your exit time is calculated 8 hours 30 minutes after arrival.'
                      : evaluatedToday?.isLateArrival
                        ? hasExited && evaluatedToday?.isEarlyExit
                          ? `Late arrival (after 10:00 AM) and early exit before calculated exit (${evaluatedToday.targetExitLabel}).`
                          : 'Arrived after 10:00 AM (non-compliance). Calculated exit is set to 6:30 PM; leaving earlier counts as an additional non-compliance.'
                        : hasExited
                          ? evaluatedToday?.isEarlyExit
                            ? `Exit recorded before your calculated exit (${evaluatedToday.targetExitLabel}), which counts as an early exit non-compliance.`
                            : `Worked ${formatDuration(evaluatedToday?.workedMinutes ?? null)} today with compliant timings.`
                          : evaluatedToday?.remainingMinutes === 0
                            ? 'Your 8h 30m shift is complete. Tap Record Exit when you head out.'
                            : `${formatDuration(evaluatedToday?.remainingMinutes ?? null)} remaining to reach your calculated exit time.`}
                </p>
              )}
            </div>

            {/* Today's Entry / Calculated Exit / Actual Exit Readout (hidden on Leave & Weekend) */}
            {!isLeaveToday && !isWeekendToday && (
              <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-4 pt-5 border-t border-md-outline-variant/50">
                <div>
                  <div className="text-xs text-md-on-surface-variant">Arrival</div>
                  <div className="mt-1 font-mono font-bold text-lg sm:text-2xl tabular-nums text-md-on-surface">
                    {arrivalDisplay}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-md-on-surface-variant">Calculated Exit</div>
                  <div
                    className={`mt-1 font-mono font-bold text-lg sm:text-2xl tabular-nums ${
                      evaluatedToday?.isLateArrival ? 'text-md-error' : 'text-md-primary'
                    }`}
                  >
                    {evaluatedToday?.targetExitLabel ?? '--:--'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-md-on-surface-variant">Actual Exit</div>
                  <div className="mt-1 font-mono font-bold text-lg sm:text-2xl tabular-nums text-md-on-surface">
                    {exitActualDisplay}
                  </div>
                </div>
              </div>
            )}

            {/* Live Shift Progress Bar */}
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

          {/* Primary Action Buttons */}
          <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {!hasArrived && !isLeaveToday && !isWeekendToday && (
              <button
                type="button"
                onClick={onRecordArrival}
                className="flex-1 min-h-[56px] px-6 rounded-[28px] active:rounded-[18px] bg-md-primary text-md-on-primary font-display font-semibold text-base inline-flex items-center justify-center gap-2.5 m3-press hover:brightness-95 cursor-pointer"
              >
                <LogIn className="w-5 h-5" />
                <span>Record Arrival</span>
              </button>
            )}

            {isWeekendToday && (
              <div className="flex-1 min-h-[56px] px-5 rounded-[28px] bg-md-surface-container text-md-on-surface-variant text-sm font-medium inline-flex items-center justify-center text-center">
                It&apos;s the weekend — time to recharge for the upcoming hectic week.
              </div>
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

            {!isWeekendToday && (
              <button
                type="button"
                onClick={onOpenLeaveModal}
                className="min-h-[56px] px-5 rounded-[28px] bg-md-tertiary-container text-md-on-tertiary-container font-medium text-sm inline-flex items-center justify-center gap-2 m3-press hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
              >
                <CalendarOff className="w-4 h-4" />
                <span>Record Leave</span>
              </button>
            )}
          </div>
        </section>

        {/* Right Column: Live Widget Preview */}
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

      {/* Monthly Overview with Month Switcher Arrows */}
      <section aria-label="Monthly attendance summary">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeHomeMonth(shiftMonthKey(homeMonthKey, -1))}
              aria-label="Previous month"
              className="w-9 h-9 rounded-full hover:bg-md-surface-container-high inline-flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface m3-press cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="font-display font-semibold text-lg text-md-on-surface px-1">
              {formatMonthLabel(homeMonthKey)}
            </h2>
            <button
              type="button"
              onClick={() => onChangeHomeMonth(shiftMonthKey(homeMonthKey, 1))}
              aria-label="Next month"
              className="w-9 h-9 rounded-full hover:bg-md-surface-container-high inline-flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface m3-press cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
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
              <SleepingBedIcon className="w-6 h-6 text-md-tertiary" />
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
              (&lt;calc. exit)
            </p>
          </div>

          {/* Card 3: Leaves deducted due to Non-compliance with Red Flag icon */}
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
              <Flag
                className="w-5 h-5 shrink-0 text-red-500 fill-red-500/85"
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

      {/* Persistent non-compliance policy warning banner */}
      <div className="flex items-start gap-2.5 text-xs text-md-on-error-container bg-md-error-container/70 rounded-2xl px-4 py-3">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-md-error" />
        <span>
          Arrival after 10:00 AM is counted as 1 non-compliance. Every 3 non-compliances deduct 1
          day of leave.
        </span>
      </div>
    </div>
  );
}
