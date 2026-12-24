import type { AttendanceRecord } from '../types/attendance';

interface NativeWidgetPlugin {
  syncTodayState(payload: {
    date: string;
    status: string;
    arrivalIso: string;
    exitIso: string;
    use24Hour: boolean;
  }): Promise<void>;
  getWidgetState(): Promise<{
    date: string;
    status: string;
    arrivalIso: string;
    exitIso: string;
  }>;
}

function getPlugin(): NativeWidgetPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, NativeWidgetPlugin>; isNativePlatform?: () => boolean } }).Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
    return null;
  }
  return cap.Plugins?.HaziraWidgetBridge ?? null;
}

export function isNativeAndroidApp(): boolean {
  return getPlugin() !== null;
}

export async function pushTodayToNativeWidget(
  todayKey: string,
  todayRecord: AttendanceRecord | null,
  use24Hour: boolean
): Promise<void> {
  const plugin = getPlugin();
  if (!plugin) return;
  try {
    await plugin.syncTodayState({
      date: todayKey,
      status: todayRecord?.status ?? 'none',
      arrivalIso: todayRecord?.arrivalTime ?? '',
      exitIso: todayRecord?.exitTime ?? '',
      use24Hour,
    });
  } catch {
    // Ignore bridge errors silently on unsupported hosts
  }
}

export async function pullTodayFromNativeWidget(
  todayKey: string
): Promise<{ arrivalIso: string | null; exitIso: string | null; status: 'present' | 'leave' | null } | null> {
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
      };
    }
    return null;
  } catch {
    return null;
  }
}
