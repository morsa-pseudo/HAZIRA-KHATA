import type {
  AttendanceRecord,
  EvaluatedAttendance,
  LeaveType,
  MonthlySummary,
} from '../types/attendance';

export const LEAVE_TYPES: LeaveType[] = ['Casual', 'Earned', 'Exam', 'Others'];

/** Core office timing rules (minutes since local midnight) */
export const FLEX_START_MINUTES = 9 * 60; // 09:00 AM
export const FLEX_END_MINUTES = 10 * 60; // 10:00 AM
export const SHIFT_DURATION_MINUTES = 8 * 60 + 30; // 8h 30m
export const MIN_EXIT_MINUTES = 17 * 60 + 30; // 05:30 PM
export const MAX_NONCOMPLIANT_EXIT_MINUTES = 18 * 60 + 30; // 06:30 PM
export const NON_COMPLIANCE_PER_LEAVE = 3;
export const ENTRY_SAFETY_OFFSET_MINUTES = 1; // Record arrival +1 min later for safety

/** Returns true if the local YYYY-MM-DD date falls on Friday (5) or Saturday (6). */
export function isWeekendDateKey(dateKey: string): boolean {
  const [y, m, d] = dateKey.split('-').map(Number);
  const day = new Date(y, m - 1, d).getDay();
  return day === 5 || day === 6;
}

/** Returns all Friday & Saturday YYYY-MM-DD date keys within a YYYY-MM month. */
export function getWeekendDatesInMonth(monthKey: string): string[] {
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const result: string[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay();
    if (dow === 5 || dow === 6) {
      result.push(getLocalDateKey(dt));
    }
  }
  return result;
}

export function applyArrivalSafetyOffset(date: Date = new Date()): Date {
  return new Date(date.getTime() + ENTRY_SAFETY_OFFSET_MINUTES * 60 * 1000);
}

/**
 * Apply arrival capture rules on tap:
 * - Before 9:00 AM (Sun–Thu early arrival), capture arrival as sharp 9:00 AM
 *   with no extra safety offset (calculated exit = 5:30 PM).
 * - At sharp 10:00 AM (10:00:00–10:00:59), keep arrival at 10:00 AM (compliant)
 *   and apply the +1m safety margin to the calculated exit time (6:31 PM) instead.
 * - At all other times, record arrival +1 minute later as before.
 */
export function computeArrivalWithSafetyOffset(tapDate: Date = new Date()): {
  arrivalDate: Date;
  exitSafetyOffsetMinutes: number;
  clampedToFlexStart: boolean;
} {
  const tapMinutes = tapDate.getHours() * 60 + tapDate.getMinutes();
  if (tapMinutes < FLEX_START_MINUTES) {
    const clamped = new Date(
      tapDate.getFullYear(),
      tapDate.getMonth(),
      tapDate.getDate(),
      Math.floor(FLEX_START_MINUTES / 60),
      FLEX_START_MINUTES % 60,
      0,
      0
    );
    return {
      arrivalDate: clamped,
      exitSafetyOffsetMinutes: 0,
      clampedToFlexStart: true,
    };
  }
  if (tapMinutes === FLEX_END_MINUTES) {
    return {
      arrivalDate: new Date(tapDate.getTime()),
      exitSafetyOffsetMinutes: ENTRY_SAFETY_OFFSET_MINUTES,
      clampedToFlexStart: false,
    };
  }
  return {
    arrivalDate: applyArrivalSafetyOffset(tapDate),
    exitSafetyOffsetMinutes: 0,
    clampedToFlexStart: false,
  };
}

export function formatDayMonthYear(date: Date = new Date()): string {
  const day = date.getDate();
  const month = date.toLocaleDateString('en-US', { month: 'long' });
  const year = date.getFullYear();
  return `${day} ${month}, ${year}`;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getMinutesSinceMidnight(date: Date): number {
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}

export function createDateOnKeyAtMinutes(dateKey: string, totalMinutes: number): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  const hours = Math.floor(totalMinutes / 60);
  const mins = Math.round(totalMinutes % 60);
  return new Date(y, m - 1, d, hours, mins, 0, 0);
}

export function parseTimeInputToIso(dateKey: string, timeHHMM: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0, 0, 0).toISOString();
}

export function isoToTimeInput(iso: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

export function formatTimeDisplay(date: Date | null, use24Hour = false): string {
  if (!date) return '--:--';
  if (use24Hour) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
  let h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${m} ${suffix}`;
}

export function formatTimeParts(
  date: Date | null,
  use24Hour = false
): { hour: string; minute: string; meridiem: string } {
  if (!date) return { hour: '--', minute: '--', meridiem: '' };
  const rawHour = date.getHours();
  const minute = String(date.getMinutes()).padStart(2, '0');
  if (use24Hour) {
    return { hour: String(rawHour).padStart(2, '0'), minute, meridiem: '' };
  }
  const meridiem = rawHour >= 12 ? 'PM' : 'AM';
  let h = rawHour % 12;
  if (h === 0) h = 12;
  return { hour: String(h).padStart(2, '0'), minute, meridiem };
}

export function formatDuration(totalMinutes: number | null): string {
  if (totalMinutes === null || Number.isNaN(totalMinutes)) return '--';
  const clamped = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatPrettyDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return getMonthKey(dt);
}

/**
 * Evaluate a single attendance record against HAZIRA KHATA rules:
 * - Permitted flexible entry: 9:00 AM to 10:00 AM -> Calculated Exit = Arrival + 8h 30m (min 5:30 PM)
 * - Entry after 10:00 AM -> Non-compliance (calculated exit = 6:30 PM)
 * - Exit anytime before the Calculated Exit time -> 1 instance of non-compliance
 */
export function evaluateRecord(
  record: AttendanceRecord,
  now: Date = new Date(),
  use24Hour = false
): EvaluatedAttendance {
  if (record.status === 'leave') {
    const leaveLabel = record.leaveType
      ? `Out of Office · ${record.leaveType}`
      : 'Out of Office';
    return {
      record,
      isLateArrival: false,
      isEarlyExit: false,
      nonComplianceCount: 0,
      targetExitTime: null,
      targetExitLabel: 'Out of Office',
      workedMinutes: null,
      remainingMinutes: null,
      isBeforeFlexStart: false,
      complianceSummary: leaveLabel,
      sheetStatus: 'Out of Office',
    };
  }

  if (!record.arrivalTime) {
    return {
      record,
      isLateArrival: false,
      isEarlyExit: false,
      nonComplianceCount: 0,
      targetExitTime: null,
      targetExitLabel: '--:--',
      workedMinutes: null,
      remainingMinutes: null,
      isBeforeFlexStart: false,
      complianceSummary: 'Not punched in',
      sheetStatus: 'Present',
    };
  }

  const arrival = new Date(record.arrivalTime);
  const arrivalMinutes = arrival.getHours() * 60 + arrival.getMinutes();
  // Strictly after 10:00 AM (10:01 AM or later) counts as late arrival non-compliance
  const isLateArrival = arrivalMinutes > FLEX_END_MINUTES;
  const isBeforeFlexStart = arrivalMinutes < FLEX_START_MINUTES;

  // Any 10:00 AM arrival (widget tap, app arrival button, or manual adjustment)
  // stays compliant at 10:00 AM and gets a +1m safety margin on calculated exit (6:31 PM).
  const effectiveExitSafetyMinutes =
    arrivalMinutes === FLEX_END_MINUTES
      ? Math.max(ENTRY_SAFETY_OFFSET_MINUTES, record.exitSafetyOffsetMinutes ?? 0)
      : Math.max(0, record.exitSafetyOffsetMinutes ?? 0);
  const exitSafetyMs = effectiveExitSafetyMinutes * 60 * 1000;
  const rawTargetExit = new Date(
    arrival.getTime() + SHIFT_DURATION_MINUTES * 60 * 1000 + exitSafetyMs
  );
  const minExitFloor = createDateOnKeyAtMinutes(record.date, MIN_EXIT_MINUTES);
  const targetExitTime = isLateArrival
    ? createDateOnKeyAtMinutes(record.date, MAX_NONCOMPLIANT_EXIT_MINUTES)
    : rawTargetExit.getTime() < minExitFloor.getTime()
      ? minExitFloor
      : rawTargetExit;
  const targetExitLabel = formatTimeDisplay(targetExitTime, use24Hour);

  let isEarlyExit = false;
  let workedMinutes: number | null = null;
  let remainingMinutes: number | null = null;

  if (record.exitTime) {
    const exit = new Date(record.exitTime);
    const exitMinuteStamp = new Date(
      exit.getFullYear(),
      exit.getMonth(),
      exit.getDate(),
      exit.getHours(),
      exit.getMinutes(),
      0,
      0
    ).getTime();
    const targetMinuteStamp = new Date(
      targetExitTime.getFullYear(),
      targetExitTime.getMonth(),
      targetExitTime.getDate(),
      targetExitTime.getHours(),
      targetExitTime.getMinutes(),
      0,
      0
    ).getTime();
    // Leaving anytime before the calculated exit time counts as 1 non-compliance
    isEarlyExit = exitMinuteStamp < targetMinuteStamp;
    workedMinutes = Math.max(0, (exit.getTime() - arrival.getTime()) / 60000);
    remainingMinutes = 0;
  } else {
    const isToday = record.date === getLocalDateKey(now);
    const refTime = isToday ? now : targetExitTime;
    workedMinutes = Math.max(0, (refTime.getTime() - arrival.getTime()) / 60000);
    remainingMinutes = isToday
      ? Math.max(0, (targetExitTime.getTime() - now.getTime()) / 60000)
      : 0;
  }

  const nonComplianceCount = (isLateArrival ? 1 : 0) + (isEarlyExit ? 1 : 0);

  let complianceSummary = 'On time';
  if (isLateArrival && isEarlyExit) {
    complianceSummary = `Late arrival · Early exit (<${targetExitLabel})`;
  } else if (isLateArrival) {
    complianceSummary = 'Late arrival (after 10:00 AM)';
  } else if (isEarlyExit) {
    complianceSummary = `Early exit (before ${targetExitLabel})`;
  } else if (!record.exitTime) {
    complianceSummary = remainingMinutes === 0 ? 'Eligible to leave' : 'In office';
  }

  let sheetStatus: EvaluatedAttendance['sheetStatus'] = 'In Office';
  if (record.exitTime) {
    sheetStatus = nonComplianceCount > 0 ? 'Non-Compliant' : 'Present';
  } else if (isLateArrival) {
    sheetStatus = 'Non-Compliant';
  }

  return {
    record,
    isLateArrival,
    isEarlyExit,
    nonComplianceCount,
    targetExitTime,
    targetExitLabel,
    workedMinutes,
    remainingMinutes,
    isBeforeFlexStart,
    complianceSummary,
    sheetStatus,
  };
}

export function computeMonthSummary(
  records: AttendanceRecord[],
  monthKey: string,
  now: Date = new Date()
): MonthlySummary {
  const monthRecords = records.filter((r) => r.date.startsWith(monthKey));

  let presentDays = 0;
  let leaveDays = 0;
  let lateArrivals = 0;
  let earlyExits = 0;
  let nonComplianceCount = 0;
  let totalWorkedMinutes = 0;
  let completedDays = 0;

  for (const rec of monthRecords) {
    if (rec.status === 'leave') {
      leaveDays += 1;
      continue;
    }
    const ev = evaluateRecord(rec, now);
    if (rec.arrivalTime) presentDays += 1;
    if (ev.isLateArrival) lateArrivals += 1;
    if (ev.isEarlyExit) earlyExits += 1;
    nonComplianceCount += ev.nonComplianceCount;
    if (rec.exitTime && ev.workedMinutes !== null) {
      totalWorkedMinutes += ev.workedMinutes;
      completedDays += 1;
    }
  }

  const deductedLeaves = Math.floor(nonComplianceCount / NON_COMPLIANCE_PER_LEAVE);
  const progressToNextDeduction = nonComplianceCount % NON_COMPLIANCE_PER_LEAVE;
  const avgWorkedMinutes = completedDays > 0 ? Math.round(totalWorkedMinutes / completedDays) : 0;

  return {
    monthKey,
    presentDays,
    leaveDays,
    lateArrivals,
    earlyExits,
    nonComplianceCount,
    deductedLeaves,
    progressToNextDeduction,
    totalWorkedMinutes: Math.round(totalWorkedMinutes),
    avgWorkedMinutes,
  };
}

export function exportRecordsToCsv(records: AttendanceRecord[], use24Hour = false): string {
  const headers = [
    'Date',
    'Status',
    'Leave Type',
    'Purpose of Leave',
    'Arrival Time',
    'Calculated Exit Time',
    'Actual Exit Time',
    'Worked Hours',
    'Late Arrival (>10:00 AM)',
    'Early Exit (<Calculated Exit)',
    'Non-Compliance Count',
    'Notes',
  ];

  const byDate = new Map(records.map((r) => [r.date, r]));
  const months = new Set(records.map((r) => r.date.slice(0, 7)));
  const weekendDates: string[] = [];
  for (const mk of months) {
    for (const wd of getWeekendDatesInMonth(mk)) {
      if (!byDate.has(wd)) weekendDates.push(wd);
    }
  }

  const escapeCsvCell = (raw: string): string => {
    const str = String(raw);
    const needsFormulaGuard =
      /^[=+@\t\r]/.test(str) || (/^-/.test(str) && str !== '--:--' && !/^-\d+(\.\d+)?$/.test(str));
    const safe = needsFormulaGuard ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const allDates = [...Array.from(byDate.keys()), ...weekendDates].sort((a, b) =>
    a.localeCompare(b)
  );
  const rows = allDates.map((dateStr) => {
    const rec = byDate.get(dateStr);
    if (!rec) {
      const cells = [dateStr, 'Weekend', '', '', '', '', '', '', 'No', 'No', '0', ''];
      return cells.map(escapeCsvCell).join(',');
    }
    const ev = evaluateRecord(rec, new Date(), use24Hour);
    const leaveTypeStr = rec.status === 'leave' ? rec.leaveType ?? '' : '';
    const leavePurposeStr = rec.status === 'leave' ? rec.note ?? '' : '';
    const arrivalStr =
      rec.status === 'leave'
        ? 'On leave'
        : rec.arrivalTime
          ? formatTimeDisplay(new Date(rec.arrivalTime), use24Hour)
          : '';
    const targetExitStr = rec.status === 'leave' ? '--:--' : ev.targetExitLabel;
    const actualExitStr =
      rec.status === 'leave'
        ? '--:--'
        : rec.exitTime
          ? formatTimeDisplay(new Date(rec.exitTime), use24Hour)
          : '';
    const workedStr =
      rec.status === 'leave' || !rec.exitTime ? '' : formatDuration(ev.workedMinutes);

    const cells = [
      rec.date,
      ev.sheetStatus,
      leaveTypeStr,
      leavePurposeStr,
      arrivalStr,
      targetExitStr,
      actualExitStr,
      workedStr,
      ev.isLateArrival ? 'Yes' : 'No',
      ev.isEarlyExit ? 'Yes' : 'No',
      String(ev.nonComplianceCount),
      rec.status === 'leave' ? '' : rec.note || '',
    ];
    return cells.map(escapeCsvCell).join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export function buildSampleMonthRecords(monthKey: string): AttendanceRecord[] {
  const [year, month] = monthKey.split('-').map(Number);
  const sampleSpecs: Array<{
    day: number;
    status: 'present' | 'leave';
    leaveType?: LeaveType;
    arrival?: [number, number];
    exit?: [number, number];
    note?: string;
  }> = [
    { day: 1, status: 'present', arrival: [9, 15], exit: [17, 45], note: 'Smooth morning' },
    { day: 2, status: 'present', arrival: [9, 30], exit: [18, 0] },
    { day: 3, status: 'present', arrival: [10, 18], exit: [18, 30], note: 'Traffic delay' },
    { day: 4, status: 'leave', leaveType: 'Casual', note: 'Personal errand' },
    { day: 5, status: 'present', arrival: [9, 45], exit: [18, 15] },
    { day: 8, status: 'present', arrival: [9, 10], exit: [17, 15], note: 'Left early for clinic' },
    { day: 9, status: 'present', arrival: [9, 55], exit: [18, 25] },
    { day: 10, status: 'present', arrival: [10, 24], exit: [18, 30], note: 'Metro outage' },
    { day: 11, status: 'present', arrival: [9, 20], exit: [17, 50] },
    { day: 12, status: 'present', arrival: [10, 12], exit: [18, 30], note: 'Client call from home' },
    { day: 15, status: 'leave', leaveType: 'Earned', note: 'Family event' },
    { day: 16, status: 'present', arrival: [9, 5], exit: [17, 35] },
  ];

  const todayKey = getLocalDateKey(new Date());
  return sampleSpecs
    .map((spec) => {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(spec.day).padStart(2, '0')}`;
      // Skip today and Friday/Saturday weekends
      if (dateStr === todayKey || isWeekendDateKey(dateStr)) return null;
      const arrivalIso = spec.arrival
        ? new Date(year, month - 1, spec.day, spec.arrival[0], spec.arrival[1]).toISOString()
        : null;
      const exitIso = spec.exit
        ? new Date(year, month - 1, spec.day, spec.exit[0], spec.exit[1]).toISOString()
        : null;
      return {
        id: `sample-${dateStr}`,
        date: dateStr,
        status: spec.status,
        ...(spec.status === 'leave' ? { leaveType: spec.leaveType ?? 'Casual' } : {}),
        arrivalTime: arrivalIso,
        exitTime: exitIso,
        note: spec.note,
      } as AttendanceRecord;
    })
    .filter(Boolean) as AttendanceRecord[];
}
