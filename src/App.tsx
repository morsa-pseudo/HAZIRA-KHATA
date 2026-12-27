import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, FileSpreadsheet, Home, Moon, Settings, Sun } from 'lucide-react';
import type { AppSettings, AttendanceRecord, LeaveType, UserProfile } from './types/attendance';
import {
  computeArrivalWithSafetyOffset,
  buildSampleMonthRecords,
  computeMonthSummary,
  evaluateRecord,
  formatTimeDisplay,
  getLocalDateKey,
  getMonthKey,
} from './lib/attendanceMath';
import {
  confirmNativeWidgetConfigure,
  consumeNativePendingRoute,
  pullTodayFromNativeWidget,
  pushTodayToNativeWidget,
  setNativeSystemBarStyle,
} from './lib/nativeWidgetBridge';
import { applyBrowserFavicon } from './lib/appIcons';
import { getSafeExternalUrl } from './lib/urlSafety';
import { HomeView } from './components/HomeView';
import { HistoryView } from './components/HistoryView';
import { SheetGuideView } from './components/SheetGuideView';
import { SettingsModal, type SettingsTabId } from './components/SettingsModal';
import { LeaveModal } from './components/LeaveModal';
import { EditRecordModal } from './components/EditRecordModal';
import { ProfileSetupModal } from './components/ProfileSetupModal';
import { WelcomeScreen } from './components/WelcomeScreen';

type AppRoute = 'home' | 'history' | 'sheet';

const RECORDS_STORAGE_KEY = 'hazira_khata_records_v1';
const SETTINGS_STORAGE_KEY = 'hazira_khata_settings_v1';
const PROFILE_STORAGE_KEY = 'hazira_khata_profile_v1';

const DEFAULT_SETTINGS: AppSettings = {
  palette: 'navy',
  themeMode: 'system',
  widget: {
    layout: 'duo',
    primaryShape: 'cookie9',
    secondaryShape: 'clover4',
    colorRole: 'primary',
    fillStyle: 'soft',
    showCardBackground: true,
    use24Hour: false,
    showDateLabel: true,
    showComplianceNote: true,
  },
  notifications: {
    enabled: false,
    arrivalReminder: true,
    arrivalReminderTime: '09:15',
    cutoffWarning: true,
    cutoffWarningTime: '09:50',
    minExitReminder: true,
    exitEligibleAlert: true,
  },
  googleSheetUrl: '',
};

function loadInitialRecords(): AttendanceRecord[] {
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      widget: { ...DEFAULT_SETTINGS.widget, ...(parsed.widget ?? {}) },
      notifications: { ...DEFAULT_SETTINGS.notifications, ...(parsed.notifications ?? {}) },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadInitialProfile(): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.name === 'string') {
      const name = parsed.name.trim();
      const staffId = typeof parsed.staffId === 'string' ? parsed.staffId.trim() : '';
      if (name) return { name, staffId };
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [profile, setProfile] = useState<UserProfile | null>(loadInitialProfile);
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(
    () => loadInitialProfile() === null
  );
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [records, setRecords] = useState<AttendanceRecord[]>(loadInitialRecords);
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [homeMonthKey, setHomeMonthKey] = useState<string>(() => getMonthKey());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getMonthKey());
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('profile');
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const toastHideTimerRef = useRef<number | null>(null);
  const toastRemoveTimerRef = useRef<number | null>(null);
  const toastEnterRafRef = useRef<number | null>(null);
  const lastWidgetSyncSigRef = useRef<string>('');

  const resolvedDark =
    settings.themeMode === 'dark' || (settings.themeMode === 'system' && systemDark);

  // Sync system dark-mode listener
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Apply palette & .dark class on <html>, and match Android status bar icons
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-palette', settings.palette);
    root.classList.toggle('dark', resolvedDark);
    setNativeSystemBarStyle(welcomeOpen ? true : resolvedDark);
  }, [settings.palette, resolvedDark, welcomeOpen]);

  // Apply official app icon to browser favicon
  useEffect(() => {
    applyBrowserFavicon();
  }, []);

  // Persist records and settings
  useEffect(() => {
    try {
      window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore quota errors
    }
  }, [records]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    if (!profile) return;
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore quota errors
    }
  }, [profile]);

  const handleToggleDarkLight = () => {
    setSettings((prev) => ({
      ...prev,
      themeMode: resolvedDark ? 'light' : 'dark',
    }));
  };

  const handleSaveProfile = (nextProfile: UserProfile) => {
    setProfile(nextProfile);
    setProfileModalOpen(false);
    showToast(`Profile saved for ${nextProfile.name}`);
  };

  const handleSaveWidget = async () => {
    await pushTodayToNativeWidget(todayKey, todayRecord, settings.widget);
    const finished = await confirmNativeWidgetConfigure();
    if (!finished) {
      setSettingsOpen(false);
      showToast('Widget saved');
    }
  };

  const showToast = useCallback((message: string, durationMs = 2000) => {
    if (toastHideTimerRef.current !== null) {
      window.clearTimeout(toastHideTimerRef.current);
      toastHideTimerRef.current = null;
    }
    if (toastRemoveTimerRef.current !== null) {
      window.clearTimeout(toastRemoveTimerRef.current);
      toastRemoveTimerRef.current = null;
    }
    if (toastEnterRafRef.current !== null) {
      window.cancelAnimationFrame(toastEnterRafRef.current);
      toastEnterRafRef.current = null;
    }

    setToast(message);
    setToastVisible(false);
    toastEnterRafRef.current = window.requestAnimationFrame(() => {
      setToastVisible(true);
      toastEnterRafRef.current = null;
    });

    toastHideTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
      toastHideTimerRef.current = null;
      toastRemoveTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastRemoveTimerRef.current = null;
      }, 450);
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (toastHideTimerRef.current !== null) window.clearTimeout(toastHideTimerRef.current);
      if (toastRemoveTimerRef.current !== null) window.clearTimeout(toastRemoveTimerRef.current);
      if (toastEnterRafRef.current !== null) window.cancelAnimationFrame(toastEnterRafRef.current);
    };
  }, []);

  // Refresh todayKey automatically at midnight or when returning from background (paused when hidden)
  useEffect(() => {
    let id: number | null = null;
    const checkDateRollover = () => {
      const nextKey = getLocalDateKey();
      setTodayKey((prev) => (prev === nextKey ? prev : nextKey));
    };
    const startTimer = () => {
      if (id !== null || document.visibilityState !== 'visible') return;
      id = window.setInterval(checkDateRollover, 60000);
    };
    const stopTimer = () => {
      if (id !== null) {
        window.clearInterval(id);
        id = null;
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        checkDateRollover();
        startTimer();
      } else {
        stopTimer();
      }
    };
    startTimer();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', checkDateRollover);
    return () => {
      stopTimer();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', checkDateRollover);
    };
  }, []);

  const todayRecord = useMemo(
    () => records.find((r) => r.date === todayKey) ?? null,
    [records, todayKey]
  );

  // Pull any taps made directly on the Android Home Screen Widget when opening/resuming app
  useEffect(() => {
    const syncFromWidget = async () => {
      const widgetState = await pullTodayFromNativeWidget(todayKey);
      if (!widgetState) return;
      setRecords((prev) => {
        const existing = prev.find((r) => r.date === todayKey);
        if (widgetState.status === 'leave') return prev;
        if (!widgetState.arrivalIso) return prev;
        const sameArrival = existing?.arrivalTime === widgetState.arrivalIso;
        const sameExit = (existing?.exitTime ?? null) === (widgetState.exitIso ?? null);
        const sameOffset = (existing?.exitSafetyOffsetMinutes ?? 0) === (widgetState.exitSafetyOffsetMinutes ?? 0);
        if (existing && sameArrival && sameExit && sameOffset) return prev;
        const merged: AttendanceRecord = {
          id: existing?.id ?? `att-${todayKey}`,
          date: todayKey,
          status: 'present',
          arrivalTime: existing?.arrivalTime ?? widgetState.arrivalIso,
          exitTime: widgetState.exitIso ?? existing?.exitTime ?? null,
          note: existing?.note,
          exitSafetyOffsetMinutes:
            existing?.arrivalTime != null
              ? existing.exitSafetyOffsetMinutes
              : widgetState.exitSafetyOffsetMinutes || undefined,
        };
        return [merged, ...prev.filter((r) => r.date !== todayKey)];
      });
    };
    syncFromWidget();
    const checkPendingRoute = async () => {
      const pending = await consumeNativePendingRoute();
      if (
        pending === 'widget' ||
        pending === 'profile' ||
        pending === 'themes' ||
        pending === 'notifications' ||
        pending === 'updates'
      ) {
        if (pending === 'widget') setWelcomeOpen(false);
        setSettingsTab(pending);
        setSettingsOpen(true);
      }
    };
    checkPendingRoute();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncFromWidget();
        checkPendingRoute();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', syncFromWidget);
    window.addEventListener('focus', checkPendingRoute);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', syncFromWidget);
      window.removeEventListener('focus', checkPendingRoute);
    };
  }, [todayKey]);

  // Push today's record, full Shape Clock config, and active theme colors to the native widget
  // Skip redundant Binder IPC calls when payload signature is unchanged
  useEffect(() => {
    const sig = JSON.stringify({
      todayKey,
      status: todayRecord?.status ?? 'none',
      arrivalTime: todayRecord?.arrivalTime ?? '',
      exitTime: todayRecord?.exitTime ?? '',
      exitSafetyOffsetMinutes: todayRecord?.exitSafetyOffsetMinutes ?? 0,
      widget: settings.widget,
      palette: settings.palette,
      resolvedDark,
    });
    if (sig === lastWidgetSyncSigRef.current) return;
    const raf = window.requestAnimationFrame(() => {
      lastWidgetSyncSigRef.current = sig;
      pushTodayToNativeWidget(todayKey, todayRecord, settings.widget);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [todayKey, todayRecord, settings.widget, settings.palette, resolvedDark]);

  const evaluatedToday = useMemo(
    () => (todayRecord ? evaluateRecord(todayRecord, new Date(), settings.widget.use24Hour) : null),
    [todayRecord, settings.widget.use24Hour]
  );

  const homeMonthSummary = useMemo(
    () => computeMonthSummary(records, homeMonthKey),
    [records, homeMonthKey]
  );

  const historyMonthSummary = useMemo(
    () => computeMonthSummary(records, selectedMonth),
    [records, selectedMonth]
  );

  const recentRecords = useMemo(
    () => [...records].sort((a, b) => b.date.localeCompare(a.date)),
    [records]
  );

  const handleRecordArrival = () => {
    // Capture rules: before 9:00 AM clamps to sharp 9:00 AM; sharp 10:00 AM keeps
    // arrival at 10:00 AM (compliant) with +1m exit margin (6:31 PM); otherwise +1m arrival.
    const { arrivalDate, exitSafetyOffsetMinutes, clampedToFlexStart } =
      computeArrivalWithSafetyOffset(new Date());
    const newRecord: AttendanceRecord = {
      id: `att-${todayKey}`,
      date: todayKey,
      status: 'present',
      arrivalTime: arrivalDate.toISOString(),
      exitTime: null,
      ...(exitSafetyOffsetMinutes > 0 ? { exitSafetyOffsetMinutes } : {}),
    };
    setRecords((prev) => {
      const filtered = prev.filter((r) => r.date !== todayKey);
      return [newRecord, ...filtered];
    });
    const ev = evaluateRecord(newRecord, arrivalDate, settings.widget.use24Hour);
    const arrLabel = formatTimeDisplay(arrivalDate, settings.widget.use24Hour);
    showToast(
      clampedToFlexStart
        ? `Arrival recorded as ${arrLabel} (earliest entry) · Exit at ${ev.targetExitLabel}`
        : ev.isLateArrival
          ? `Arrival recorded at ${arrLabel} (+1m) · Exit by 6:30 PM`
          : exitSafetyOffsetMinutes > 0
            ? `Arrival recorded at ${arrLabel} · Exit at ${ev.targetExitLabel} (+1m)`
            : `Arrival recorded at ${arrLabel} (+1m) · Exit at ${ev.targetExitLabel}`
    );
  };

  const handleRecordExit = () => {
    if (!todayRecord) return;
    const now = new Date();
    const updated: AttendanceRecord = {
      ...todayRecord,
      exitTime: now.toISOString(),
    };
    setRecords((prev) => prev.map((r) => (r.id === todayRecord.id ? updated : r)));
    const ev = evaluateRecord(updated, now, settings.widget.use24Hour);
    showToast(
      ev.isEarlyExit
        ? `Exit recorded at ${formatTimeDisplay(now, settings.widget.use24Hour)} · Early exit non-compliance`
        : `Exit recorded at ${formatTimeDisplay(now, settings.widget.use24Hour)} · Shift complete`
    );
  };

  const handleOpenSheetRecords = () => {
    const trimmedUrl = settings.googleSheetUrl.trim();
    if (!trimmedUrl) {
      showToast('Please add your Google sheet link first', 2000);
      return;
    }
    const safeUrl = getSafeExternalUrl(trimmedUrl, false);
    if (!safeUrl) {
      showToast('Please enter a valid https:// Google Sheet link', 2500);
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = safeUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handleSaveLeaveDates = (dates: string[], leaveType: LeaveType, note: string) => {
    setRecords((prev) => {
      const map = new Map(prev.map((r) => [r.date, r]));
      for (const d of dates) {
        map.set(d, {
          id: `att-${d}`,
          date: d,
          status: 'leave',
          leaveType,
          arrivalTime: null,
          exitTime: null,
          note: note || undefined,
        });
      }
      return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
    });
    showToast(
      dates.length === 1
        ? `Marked ${dates[0]} as ${leaveType} leave`
        : `Marked ${dates.length} days as ${leaveType} leave`
    );
  };

  const handleSaveEditedRecord = (updated: AttendanceRecord) => {
    setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    showToast(`Updated record for ${updated.date}`);
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
    showToast('Record deleted');
  };

  const handleLoadSampleMonth = () => {
    const samples = buildSampleMonthRecords(selectedMonth);
    setRecords((prev) => {
      const map = new Map(prev.map((r) => [r.date, r]));
      for (const s of samples) {
        if (!map.has(s.date)) map.set(s.date, s);
      }
      return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
    });
    showToast('Loaded sample entries for preview');
  };

  const openSettings = (tab: SettingsTabId = 'profile') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const navItems: Array<{ id: AppRoute; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'history', label: 'History', icon: CalendarDays },
    { id: 'sheet', label: 'Sheet', icon: FileSpreadsheet },
  ];

  return (
    <div className="min-h-screen bg-md-surface text-md-on-surface flex flex-col">
      {/* Compact Sticky Top App Bar with Android status-bar safe-area clearance */}
      <header className="sticky top-0 z-30 bg-md-surface/92 backdrop-blur-md border-b border-md-outline-variant/40 pt-safe">
        <div className="max-w-6xl mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setRoute('home')}
            className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-md-on-surface whitespace-nowrap shrink-0 cursor-pointer"
          >
            HAZIRA KHATA
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRoute(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-md-primary border-md-primary'
                      : 'text-md-on-surface-variant border-transparent hover:text-md-on-surface'
                  }`}
                >
                  {item.id === 'sheet' ? 'Google Sheet' : item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleToggleDarkLight}
              aria-label={resolvedDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={resolvedDark ? 'Dark mode (tap for Light)' : 'Light mode (tap for Dark)'}
              className="min-h-[44px] min-w-[44px] rounded-full inline-flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface hover:bg-md-surface-container-high m3-press cursor-pointer"
            >
              {resolvedDark ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => openSettings('profile')}
              aria-label="Open settings"
              title="Settings"
              className="min-h-[44px] min-w-[44px] rounded-full inline-flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface hover:bg-md-surface-container-high m3-press cursor-pointer"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-28 md:pb-12">
        {route === 'home' && (
          <HomeView
            profile={profile}
            todayRecord={todayRecord}
            homeMonthKey={homeMonthKey}
            onChangeHomeMonth={setHomeMonthKey}
            monthSummary={homeMonthSummary}
            widgetConfig={settings.widget}
            use24Hour={settings.widget.use24Hour}
            onRecordArrival={handleRecordArrival}
            onRecordExit={handleRecordExit}
            onOpenLeaveModal={() => setLeaveModalOpen(true)}
            onEditRecord={setEditingRecord}
            onOpenWidgetSettings={() => openSettings('widget')}
          />
        )}

        {route === 'history' && (
          <HistoryView
            records={records}
            selectedMonth={selectedMonth}
            onChangeMonth={setSelectedMonth}
            monthSummary={historyMonthSummary}
            use24Hour={settings.widget.use24Hour}
            googleSheetUrl={settings.googleSheetUrl}
            onOpenSheetRecords={handleOpenSheetRecords}
            onEditRecord={setEditingRecord}
            onOpenLeaveModal={() => setLeaveModalOpen(true)}
            onLoadSampleMonth={handleLoadSampleMonth}
          />
        )}

        {route === 'sheet' && (
          <SheetGuideView
            records={recentRecords}
            use24Hour={settings.widget.use24Hour}
            googleSheetUrl={settings.googleSheetUrl}
            onUpdateSheetUrl={(googleSheetUrl) =>
              setSettings((prev) => ({ ...prev, googleSheetUrl }))
            }
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (slightly larger Material 3 Expressive tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 pb-safe bg-md-surface-container-low/95 backdrop-blur-md border-t border-md-outline-variant/50"
      >
        <div className="grid grid-cols-3 h-[74px] max-w-md mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className="flex flex-col items-center justify-center gap-1 cursor-pointer"
              >
                <span
                  className={`w-16 h-8 rounded-full flex items-center justify-center transition-colors ${
                    active
                      ? 'bg-md-primary-container text-md-on-primary-container'
                      : 'text-md-on-surface-variant'
                  }`}
                >
                  <Icon className="w-[21px] h-[21px]" />
                </span>
                <span
                  className={`text-xs font-medium leading-tight ${
                    active ? 'text-md-on-surface' : 'text-md-on-surface-variant'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Subtle Toast Notification with smooth fade-in and fade-out */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-md-on-surface text-md-surface text-sm font-medium shadow-lg max-w-[90vw] text-center transition-all duration-[450ms] ease-out pointer-events-none ${
            toastVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
          }`}
        >
          {toast}
        </div>
      )}

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        settings={settings}
        profile={profile}
        resolvedDark={resolvedDark}
        evaluatedToday={evaluatedToday}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={setSettings}
        onSaveProfile={handleSaveProfile}
        onSaveWidget={handleSaveWidget}
      />

      <LeaveModal
        open={leaveModalOpen}
        onClose={() => setLeaveModalOpen(false)}
        onSaveLeaveDates={handleSaveLeaveDates}
      />

      <EditRecordModal
        record={editingRecord}
        use24Hour={settings.widget.use24Hour}
        onClose={() => setEditingRecord(null)}
        onSave={handleSaveEditedRecord}
        onDelete={handleDeleteRecord}
      />

      <ProfileSetupModal
        open={profileModalOpen}
        initialProfile={profile}
        required={profile === null}
        onClose={() => setProfileModalOpen(false)}
        onSave={handleSaveProfile}
      />

      <WelcomeScreen
        open={welcomeOpen}
        initialProfile={profile}
        onComplete={(nextProfile) => {
          handleSaveProfile(nextProfile);
          setWelcomeOpen(false);
        }}
      />
    </div>
  );
}
