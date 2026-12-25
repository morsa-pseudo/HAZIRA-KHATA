export type ThemePaletteId =
  | 'navy'
  | 'sage'
  | 'teal'
  | 'indigo'
  | 'emerald'
  | 'amber'
  | 'coral'
  | 'plum'
  | 'rose'
  | 'slate';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface UserProfile {
  name: string;
  staffId: string;
}

export type RecordStatus = 'present' | 'leave';
export type LeaveType = 'Casual' | 'Earned' | 'Exam' | 'Others';

export interface AttendanceRecord {
  id: string;
  /** Local calendar date key YYYY-MM-DD */
  date: string;
  status: RecordStatus;
  /** Selected leave category when status === 'leave' */
  leaveType?: LeaveType;
  /** ISO timestamp or null if Out of Office / not punched yet */
  arrivalTime: string | null;
  /** ISO timestamp or null if Out of Office / not punched out yet */
  exitTime: string | null;
  /** Optional leave reason or daily remark */
  note?: string;
  /** Optional +1m safety margin applied to calculated exit instead of arrival (used at sharp 10:00 AM) */
  exitSafetyOffsetMinutes?: number;
}

export type ExpressiveShapeId =
  | 'circle'
  | 'square'
  | 'slanted'
  | 'arch'
  | 'fan'
  | 'arrow'
  | 'semiCircle'
  | 'oval'
  | 'pill'
  | 'triangle'
  | 'diamond'
  | 'clamShell'
  | 'pentagon'
  | 'gem'
  | 'sunny'
  | 'verySunny'
  | 'cookie4'
  | 'cookie6'
  | 'cookie7'
  | 'cookie9'
  | 'cookie12'
  | 'ghostish'
  | 'clover4'
  | 'clover8'
  | 'burst'
  | 'softBurst'
  | 'boom'
  | 'softBoom'
  | 'flower'
  | 'puffy'
  | 'puffyDiamond'
  | 'pixelCircle'
  | 'pixelTriangle'
  | 'bun'
  | 'heart';

export type WidgetLayoutMode = 'duo' | 'stacked' | 'inline' | 'analog';
export type WidgetColorRole = 'primary' | 'secondary' | 'tertiary';
export type WidgetFillStyle = 'soft' | 'bold';

export interface WidgetConfig {
  layout: WidgetLayoutMode;
  primaryShape: ExpressiveShapeId;
  secondaryShape: ExpressiveShapeId;
  colorRole: WidgetColorRole;
  fillStyle: WidgetFillStyle;
  showCardBackground: boolean;
  use24Hour: boolean;
  showDateLabel: boolean;
  showComplianceNote: boolean;
}

export interface NotificationConfig {
  enabled: boolean;
  arrivalReminder: boolean;
  arrivalReminderTime: string; // HH:MM
  cutoffWarning: boolean; // 9:50 AM heads up before 10:00 AM
  cutoffWarningTime: string;
  minExitReminder: boolean; // 5:30 PM reminder
  exitEligibleAlert: boolean; // exact 8h 30m completion alert
}

export interface AppSettings {
  palette: ThemePaletteId;
  themeMode: ThemeMode;
  widget: WidgetConfig;
  notifications: NotificationConfig;
  googleSheetUrl: string;
}

export interface EvaluatedAttendance {
  record: AttendanceRecord;
  isLateArrival: boolean;
  isEarlyExit: boolean;
  nonComplianceCount: number;
  targetExitTime: Date | null;
  targetExitLabel: string;
  workedMinutes: number | null;
  remainingMinutes: number | null;
  isBeforeFlexStart: boolean;
  complianceSummary: string;
  sheetStatus: 'Present' | 'Non-Compliant' | 'Out of Office' | 'In Office';
}

export interface MonthlySummary {
  monthKey: string; // YYYY-MM
  presentDays: number;
  leaveDays: number;
  lateArrivals: number;
  earlyExits: number;
  nonComplianceCount: number;
  deductedLeaves: number;
  progressToNextDeduction: number; // 0, 1, or 2
  totalWorkedMinutes: number;
  avgWorkedMinutes: number;
}
