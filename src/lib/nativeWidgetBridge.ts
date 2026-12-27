import type { AttendanceRecord, WidgetConfig } from '../types/attendance';

interface ResolvedWidgetColors {
  shapeFill: string;
  shapeText: string;
  secondaryFill: string;
  secondaryText: string;
  cardBg: string;
  cardStroke: string;
  surfaceText: string;
  surfaceMuted: string;
  handColor: string;
  tickColor: string;
  successColor: string;
  errorColor: string;
}

interface NativeWidgetPlugin {
  syncTodayState(payload: {
    date: string;
    status: string;
    arrivalIso: string;
    exitIso: string;
    exitSafetyOffsetMinutes?: number;
    use24Hour: boolean;
    widgetConfig?: Pick<
      WidgetConfig,
      | 'layout'
      | 'primaryShape'
      | 'secondaryShape'
      | 'showCardBackground'
      | 'showDateLabel'
      | 'showComplianceNote'
    >;
    colors?: ResolvedWidgetColors;
  }): Promise<void>;
  getWidgetState(): Promise<{
    date: string;
    status: string;
    arrivalIso: string;
    exitIso: string;
    exitSafetyOffsetMinutes?: number;
  }>;
  consumePendingRoute?(): Promise<{ tab: string; configuringWidget?: boolean }>;
  confirmWidgetConfigure?(): Promise<{ finished: boolean }>;
  setSystemBarsAppearance?(payload: { isDark: boolean }): Promise<void>;
  getAppInfo?(): Promise<NativeAppInfo>;
  installApkUpdate?(payload: { downloadUrl: string; version?: string }): Promise<{ status: string }>;
  retryInstallUpdate?(): Promise<{ status: string }>;
  addListener?(
    eventName: 'updateProgress',
    listenerFunc: (event: UpdateProgressEvent) => void
  ): Promise<{ remove: () => Promise<void> | void }> | { remove: () => Promise<void> | void };
}

export interface NativeAppInfo {
  versionName: string;
  versionCode: number;
  packageName: string;
  githubRepo: string;
}

export interface UpdateProgressEvent {
  status: 'downloading' | 'ready' | 'permission_required' | 'installing' | 'error';
  percent: number;
}

function getPlugin(): NativeWidgetPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as {
    Capacitor?: { Plugins?: Record<string, NativeWidgetPlugin>; isNativePlatform?: () => boolean };
  }).Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
    return null;
  }
  return cap.Plugins?.HaziraWidgetBridge ?? null;
}

function readCssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

function resolveWidgetColors(config: WidgetConfig): ResolvedWidgetColors {
  const role = config.colorRole;
  const isBold = config.fillStyle === 'bold';

  const secondaryRole =
    role === 'primary' ? (isBold ? 'tertiary' : 'tertiary') : role === 'tertiary' ? (isBold ? 'primary' : 'secondary') : 'primary';

  const shapeFill = isBold
    ? readCssVar(`--md-${role}`, '#144a86')
    : readCssVar(`--md-${role}-container`, '#12365e');
  const shapeText = isBold
    ? readCssVar(`--md-on-${role}`, '#ffffff')
    : readCssVar(`--md-on-${role}-container`, '#ccebff');
  const secondaryFill = isBold
    ? readCssVar(`--md-${secondaryRole}`, '#1f6b8f')
    : readCssVar(`--md-${secondaryRole}-container`, '#12465e');
  const secondaryText = isBold
    ? readCssVar(`--md-on-${secondaryRole}`, '#ffffff')
    : readCssVar(`--md-on-${secondaryRole}-container`, '#c8f0ff');

  return {
    shapeFill,
    shapeText,
    secondaryFill,
    secondaryText,
    cardBg: readCssVar('--md-surface-container-low', '#0b1830'),
    cardStroke: readCssVar('--md-outline-variant', '#2b3f60'),
    surfaceText: readCssVar('--md-on-surface', '#e4eefc'),
    surfaceMuted: readCssVar('--md-on-surface-variant', '#b3c4dc'),
    handColor: isBold
      ? readCssVar(`--md-on-${role}`, '#ffffff')
      : readCssVar(`--md-${role}`, '#59c4ff'),
    tickColor: isBold
      ? readCssVar(`--md-on-${role}`, '#ffffff')
      : readCssVar(`--md-on-${role}-container`, '#ccebff'),
    successColor: readCssVar('--md-success', '#80db9c'),
    errorColor: readCssVar('--md-error', '#ffb4ab'),
  };
}

export function isNativeAndroidApp(): boolean {
  return getPlugin() !== null;
}

export async function pushTodayToNativeWidget(
  todayKey: string,
  todayRecord: AttendanceRecord | null,
  widgetConfig: WidgetConfig
): Promise<void> {
  const plugin = getPlugin();
  if (!plugin) return;
  try {
    await plugin.syncTodayState({
      date: todayKey,
      status: todayRecord?.status ?? 'none',
      arrivalIso: todayRecord?.arrivalTime ?? '',
      exitIso: todayRecord?.exitTime ?? '',
      exitSafetyOffsetMinutes: todayRecord?.exitSafetyOffsetMinutes ?? 0,
      use24Hour: widgetConfig.use24Hour,
      widgetConfig: {
        layout: widgetConfig.layout,
        primaryShape: widgetConfig.primaryShape,
        secondaryShape: widgetConfig.secondaryShape,
        showCardBackground: widgetConfig.showCardBackground,
        showDateLabel: widgetConfig.showDateLabel,
        showComplianceNote: widgetConfig.showComplianceNote,
      },
      colors: resolveWidgetColors(widgetConfig),
    });
  } catch {
    // Ignore bridge errors silently on unsupported hosts
  }
}

export async function pullTodayFromNativeWidget(
  todayKey: string
): Promise<{
  arrivalIso: string | null;
  exitIso: string | null;
  status: 'present' | 'leave' | null;
  exitSafetyOffsetMinutes?: number;
} | null> {
  const plugin = getPlugin();
  if (!plugin) return null;
  try {
    const state = await plugin.getWidgetState();
    if (!state || state.date !== todayKey) return null;
    if (state.status === 'leave') {
      return { status: 'leave', arrivalIso: null, exitIso: null };
    }
    if (state.arrivalIso) {
      return {
        status: 'present',
        arrivalIso: state.arrivalIso,
        exitIso: state.exitIso || null,
        exitSafetyOffsetMinutes: state.exitSafetyOffsetMinutes ?? 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function consumeNativePendingRoute(): Promise<string | null> {
  const plugin = getPlugin();
  if (!plugin || typeof plugin.consumePendingRoute !== 'function') return null;
  try {
    const res = await plugin.consumePendingRoute();
    return res?.tab ? res.tab : null;
  } catch {
    return null;
  }
}

export async function confirmNativeWidgetConfigure(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin || typeof plugin.confirmWidgetConfigure !== 'function') return false;
  try {
    const res = await plugin.confirmWidgetConfigure();
    return Boolean(res?.finished);
  } catch {
    return false;
  }
}

export async function setNativeSystemBarStyle(isDark: boolean): Promise<void> {
  const plugin = getPlugin();
  if (!plugin || typeof plugin.setSystemBarsAppearance !== 'function') return;
  try {
    await plugin.setSystemBarsAppearance({ isDark });
  } catch {
    // Ignore bridge errors silently on unsupported hosts
  }
}

export async function getNativeAppInfo(): Promise<NativeAppInfo | null> {
  const plugin = getPlugin();
  if (!plugin || typeof plugin.getAppInfo !== 'function') return null;
  try {
    const info = await plugin.getAppInfo();
    return {
      versionName: typeof info?.versionName === 'string' ? info.versionName : '',
      versionCode: typeof info?.versionCode === 'number' ? info.versionCode : 0,
      packageName: typeof info?.packageName === 'string' ? info.packageName : '',
      githubRepo: typeof info?.githubRepo === 'string' ? info.githubRepo : '',
    };
  } catch {
    return null;
  }
}

export async function addUpdateProgressListener(
  callback: (event: UpdateProgressEvent) => void
): Promise<(() => void) | null> {
  const plugin = getPlugin();
  if (!plugin || typeof plugin.addListener !== 'function') return null;
  try {
    const handle = await plugin.addListener('updateProgress', callback);
    if (handle && typeof handle.remove === 'function') {
      return () => {
        try {
          handle.remove();
        } catch {
          // Ignore cleanup errors
        }
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function installNativeApkUpdate(
  downloadUrl: string,
  version?: string
): Promise<{ status: string }> {
  const plugin = getPlugin();
  if (!plugin || typeof plugin.installApkUpdate !== 'function') {
    throw new Error('In-app APK updates require the Android app build.');
  }
  return plugin.installApkUpdate({ downloadUrl, version });
}

export async function retryNativeApkInstall(): Promise<{ status: string }> {
  const plugin = getPlugin();
  if (!plugin || typeof plugin.retryInstallUpdate !== 'function') {
    throw new Error('In-app APK installer is not available on this device.');
  }
  return plugin.retryInstallUpdate();
}
