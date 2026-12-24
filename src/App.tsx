import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, FileSpreadsheet, Home, Moon, Settings, Sun } from 'lucide-react';
import type { AppSettings, AttendanceRecord, UserProfile } from './types/attendance';
import {
  buildSampleMonthRecords,
  computeMonthSummary,
  evaluateRecord,
  formatTimeDisplay,
  getLocalDateKey,
  getMonthKey,
} from './lib/attendanceMath';
import { HomeView } from './components/HomeView';
import { HistoryView } from './components/HistoryView';
import { SheetGuideView } from './components/SheetGuideView';
import { SettingsModal, type SettingsTabId } from './components/SettingsModal';
import { LeaveModal } from './components/LeaveModal';
import { EditRecordModal } from './components/EditRecordModal';
import { ProfileSetupModal } from './components/ProfileSetupModal';

type AppRoute = 'home' | 'history' | 'sheet';

const RECORDS_STORAGE_KEY = 'hazira_khata_records_v1';
const SETTINGS_STORAGE_KEY = 'hazira_khata_settings_v1';
const PROFILE_STORAGE_KEY = 'hazira_khata_profile_v1';

const DEFAULT_SETTINGS: AppSettings = {
  palette: 'sage',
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
    if (parsed && typeof parsed.name === 'string' && typeof parsed.staffId === 'string') {
      const name = parsed.name.trim();
      const staffId = parsed.staffId.trim();
      if (name && staffId) return { name, staffId };
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [profile, setProfile] = useState<UserProfile | null>(loadInitialProfile);
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(
    () => loadInitialProfile() === null
  );
  const [records, setRecords] = useState<AttendanceRecord[]>(loadInitialRecords);
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getMonthKey());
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

  const todayKey = getLocalDateKey();
  const currentMonthKey = getMonthKey();

  const resolvedDark =
    settings.themeMode === 'dark' || (settings.themeMode === 'system' && systemDark);

  // Sync system dark-mode listener
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Apply palette & .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-palette', settings.palette);
    root.classList.toggle('dark', resolvedDark);
  }, [settings.palette, resolvedDark]);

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

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const todayRecord = useMemo(
    () => records.find((r) => r.date === todayKey) ?? null,
    [records, todayKey]
  );

  const evaluatedToday = useMemo(
    () => (todayRecord ? evaluateRecord(todayRecord, new Date(), settings.widget.use24Hour) : null),
    [todayRecord, settings.widget.use24Hour]
  );

  const currentMonthSummary = useMemo(
    () => computeMonthSummary(records, currentMonthKey),
    [records, currentMonthKey]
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
    const now = new Date();
    const newRecord: AttendanceRecord = {
      id: `att-${todayKey}`,
      date: todayKey,
      status: 'present',
      arrivalTime: now.toISOString(),
      exitTime: null,
    };
    setRecords((prev) => {
      const filtered = prev.filter((r) => r.date !== todayKey);
      return [newRecord, ...filtered];
    });
    const ev = evaluateRecord(newRecord, now, settings.widget.use24Hour);
    showToast(
      ev.isLateArrival
        ? `Arrival recorded at ${formatTimeDisplay(now, settings.widget.use24Hour)} · Non-compliant (exit by 6:30 PM)`
        : `Arrival recorded at ${formatTimeDisplay(now, settings.widget.use24Hour)} · Exit eligible at ${ev.targetExitLabel}`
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

  const handleSaveLeaveDates = (dates: string[], note: string) => {
    setRecords((prev) => {
      const map = new Map(prev.map((r) => [r.date, r]));
      for (const d of dates) {
        map.set(d, {
          id: `att-${d}`,
          date: d,
          status: 'leave',
          arrivalTime: null,
          exitTime: null,
          note: note || 'Out of Office',
        });
      }
      return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
    });
    showToast(
      dates.length === 1
        ? `Marked ${dates[0]} as Out of Office`
        : `Marked ${dates.length} days as Out of Office`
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
      {/* Compact Sticky Top App Bar (3-zone contract: Brand — Nav — Gear Action) */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-md-surface/90 backdrop-blur-md border-b border-md-outline-variant/40">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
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
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 md:pb-12">
        {route === 'home' && (
          <HomeView
            profile={profile}
            todayRecord={todayRecord}
            evaluatedToday={evaluatedToday}
            monthSummary={currentMonthSummary}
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

      {/* Mobile Fixed Bottom Navigation Bar (Material 3 Expressive Navigation Bar) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 pb-safe bg-md-surface-container-low/95 backdrop-blur-md border-t border-md-outline-variant/50"
      >
        <div className="grid grid-cols-3 h-full max-w-md mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className="flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                <span
                  className={`w-14 h-7 rounded-full flex items-center justify-center transition-colors ${
                    active
                      ? 'bg-md-primary-container text-md-on-primary-container'
                      : 'text-md-on-surface-variant'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                <span
                  className={`text-[11px] font-medium ${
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

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 px-5 py-3 rounded-2xl bg-md-on-surface text-md-surface text-sm font-medium shadow-lg max-w-[90vw] text-center"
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
    </div>
  );
}
