import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  LayoutGrid,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  ShieldAlert,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { TimePickerField } from './ModernTimePicker';
import type {
  AppSettings,
  EvaluatedAttendance,
  ExpressiveShapeId,
  NotificationConfig,
  ThemeMode,
  ThemePaletteId,
  UserProfile,
  WidgetColorRole,
  WidgetConfig,
  WidgetFillStyle,
  WidgetLayoutMode,
} from '../types/attendance';
import { PALETTE_OPTIONS } from '../lib/themes';
import { EXPRESSIVE_SHAPES, getShapePath } from './ExpressiveShapes';
import { ShapeClockWidget } from './ShapeClockWidget';
import { AutoProfileField } from './AutoProfileField';
import {
  compareVersions,
  fetchLatestGithubRelease,
  formatApkSize,
  formatReleaseDate,
  getBuildEnvRepo,
  getBuildEnvVersion,
  loadSavedUpdateRepo,
  normalizeGithubRepo,
  saveUpdateRepo,
  type GithubReleaseInfo,
} from '../lib/appUpdater';
import { isTrustedGithubHttpsUrl } from '../lib/urlSafety';
import {
  addUpdateProgressListener,
  getNativeAppInfo,
  installNativeApkUpdate,
  isNativeAndroidApp,
  retryNativeApkInstall,
  type NativeAppInfo,
} from '../lib/nativeWidgetBridge';

export type SettingsTabId = 'profile' | 'themes' | 'notifications' | 'widget' | 'updates';

interface SettingsModalProps {
  open: boolean;
  initialTab: SettingsTabId;
  settings: AppSettings;
  profile: UserProfile | null;
  resolvedDark: boolean;
  evaluatedToday: EvaluatedAttendance | null;
  onClose: () => void;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onSaveProfile: (profile: UserProfile) => void;
  onSaveWidget?: () => void;
}

export function SettingsModal({
  open,
  initialTab,
  settings,
  profile,
  resolvedDark,
  evaluatedToday,
  onClose,
  onUpdateSettings,
  onSaveProfile,
  onSaveWidget,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [notifFeedback, setNotifFeedback] = useState<string>('');
  const [draftName, setDraftName] = useState<string>(profile?.name ?? '');
  const [draftStaffId, setDraftStaffId] = useState<string>(profile?.staffId ?? '');
  const [profileError, setProfileError] = useState<string>('');
  const [profileSaved, setProfileSaved] = useState<boolean>(false);
  const profileSavedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (profileSavedTimerRef.current !== null) {
        window.clearTimeout(profileSavedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setDraftName(profile?.name ?? '');
      setDraftStaffId(profile?.staffId ?? '');
      setProfileError('');
      setProfileSaved(false);
    }
  }, [open, initialTab, profile]);

  if (!open) return null;

  const setPalette = (palette: ThemePaletteId) =>
    onUpdateSettings((prev) => ({ ...prev, palette }));

  const setThemeMode = (themeMode: ThemeMode) =>
    onUpdateSettings((prev) => ({ ...prev, themeMode }));

  const updateWidget = (patch: Partial<WidgetConfig>) =>
    onUpdateSettings((prev) => ({
      ...prev,
      widget: { ...prev.widget, ...patch },
    }));

  const updateNotifications = (patch: Partial<NotificationConfig>) =>
    onUpdateSettings((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, ...patch },
    }));

  const handleRequestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifFeedback('Browser notifications are not supported in this window.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      if (result === 'granted') {
        updateNotifications({ enabled: true });
        setNotifFeedback('Notifications enabled.');
        new Notification('HAZIRA KHATA', {
          body: 'Test alert: your attendance reminders are active.',
        });
      } else {
        setNotifFeedback('Permission was declined. You can enable it in browser settings.');
      }
    } catch {
      setNotifFeedback('Unable to request notification permission in this frame.');
    }
  };

  const handleSaveProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = draftName.trim();
    const trimmedId = draftStaffId.trim();
    if (!trimmedName) {
      setProfileError('Please enter your name.');
      return;
    }
    onSaveProfile({ name: trimmedName, staffId: trimmedId });
    setProfileError('');
    setProfileSaved(true);
    if (profileSavedTimerRef.current !== null) {
      window.clearTimeout(profileSavedTimerRef.current);
    }
    profileSavedTimerRef.current = window.setTimeout(() => setProfileSaved(false), 2000);
  };

  const tabs: Array<{ id: SettingsTabId; label: string; icon: typeof Palette }> = [
    { id: 'profile', label: 'Profile', icon: UserRound },
    { id: 'themes', label: 'Themes & Colors', icon: Palette },
    { id: 'notifications', label: 'Notification', icon: Bell },
    { id: 'widget', label: 'Widget settings', icon: LayoutGrid },
    { id: 'updates', label: 'App update', icon: Download },
  ];

  const widgetLayouts: Array<{ id: WidgetLayoutMode; label: string; desc: string }> = [
    { id: 'duo', label: 'Duo', desc: 'Entry & exit split across two shapes' },
    { id: 'stacked', label: 'Stacked', desc: 'Entry over exit inside one shape' },
    { id: 'inline', label: 'Inline', desc: 'Compact horizontal home bar' },
    { id: 'analog', label: 'Analog', desc: 'Expressive shape as clock dial' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-3xl max-h-full sm:max-h-[90vh] h-[100dvh] sm:h-auto bg-md-surface text-md-on-surface rounded-none sm:rounded-[32px] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar (blends seamlessly behind the Android status bar) */}
        <div
          className="px-6 pb-4 flex items-center justify-between border-b border-md-outline-variant/50 shrink-0"
          style={{
            paddingTop:
              'max(1.25rem, calc(max(env(safe-area-inset-top, 0px), var(--native-safe-top, 0px)) + 0.75rem))',
          }}
        >
          <div>
            <h2 id="settings-modal-title" className="font-display font-bold text-2xl">
              Settings
            </h2>
            <p className="text-xs text-md-on-surface-variant">
              Personalize profile, appearance, reminders, and your widget
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-11 h-11 rounded-full hover:bg-md-surface-container-high flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Settings Navigation Tabs */}
        <div className="px-5 pt-4 shrink-0">
          <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-md-surface-container overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 min-h-[44px] px-4 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-md-primary text-md-on-primary'
                      : 'text-md-on-surface-variant hover:text-md-on-surface'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* TAB 1: THEMES AND COLORS */}
          {activeTab === 'themes' && (
            <>
              {/* Light / Dark / System Mode Switch */}
              <section>
                <h3 className="font-display font-semibold text-base text-md-on-surface">
                  Appearance Mode
                </h3>
                <p className="text-xs text-md-on-surface-variant mt-0.5 mb-3">
                  Switch smoothly between light, dark, or match your device setting
                </p>

                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'light', label: 'Light', icon: Sun },
                      { id: 'dark', label: 'Dark', icon: Moon },
                      { id: 'system', label: 'System', icon: Monitor },
                    ] as Array<{ id: ThemeMode; label: string; icon: typeof Sun }>
                  ).map((mode) => {
                    const Icon = mode.icon;
                    const active = settings.themeMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setThemeMode(mode.id)}
                        className={`min-h-[68px] p-3 rounded-[22px] border flex flex-col items-center justify-center gap-1.5 m3-press cursor-pointer ${
                          active
                            ? 'bg-md-primary-container text-md-on-primary-container border-md-primary'
                            : 'bg-md-surface-container-low text-md-on-surface-variant border-md-outline-variant/60 hover:bg-md-surface-container'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span className="text-sm font-medium">{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Dynamic Color Palette Grid */}
              <section className="pt-4 border-t border-md-outline-variant/40">
                <h3 className="font-display font-semibold text-base text-md-on-surface">
                  Color Palette
                </h3>
                <p className="text-xs text-md-on-surface-variant mt-0.5 mb-4">
                  Choose a Material 3 Expressive tonal palette for the entire app and widget
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PALETTE_OPTIONS.map((pal) => {
                    const sw = resolvedDark ? pal.darkSwatch : pal.lightSwatch;
                    const active = settings.palette === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => setPalette(pal.id)}
                        className={`p-4 rounded-[24px] border text-left flex items-center gap-4 m3-press cursor-pointer ${
                          active
                            ? 'bg-md-surface-container-high border-md-primary'
                            : 'bg-md-surface-container-low border-md-outline-variant/50 hover:bg-md-surface-container'
                        }`}
                      >
                        {/* Material You 3-segment tonal circle swatch */}
                        <div className="relative w-12 h-12 rounded-full overflow-hidden shrink-0 border border-black/10">
                          <div
                            className="absolute inset-x-0 top-0 h-1/2"
                            style={{ backgroundColor: sw.primary }}
                          />
                          <div
                            className="absolute bottom-0 left-0 w-1/2 h-1/2"
                            style={{ backgroundColor: sw.container }}
                          />
                          <div
                            className="absolute bottom-0 right-0 w-1/2 h-1/2"
                            style={{ backgroundColor: sw.tertiary }}
                          />
                          {active && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                              <Check className="w-5 h-5 text-white drop-shadow" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-md-on-surface">
                            {pal.name}
                          </div>
                          <div className="text-xs text-md-on-surface-variant mt-0.5 line-clamp-2">
                            {pal.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* TAB 2: NOTIFICATION */}
          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <div className="bg-md-surface-container-low rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-semibold text-base text-md-on-surface">
                    Enable Reminders
                  </h3>
                  <p className="text-xs text-md-on-surface-variant mt-0.5">
                    Get gentle alerts for entry cutoff, calculated exit, and early exit guard
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={handleRequestNotificationPermission}
                    className="min-h-[40px] px-4 rounded-full bg-md-secondary-container text-md-on-secondary-container text-xs font-medium cursor-pointer m3-press whitespace-nowrap"
                  >
                    Allow &amp; Test
                  </button>
                  <SwitchToggle
                    checked={settings.notifications.enabled}
                    onChange={(enabled) => updateNotifications({ enabled })}
                    label="Enable all notifications"
                  />
                </div>
              </div>

              {notifFeedback && (
                <p className="text-xs text-md-primary px-1">{notifFeedback}</p>
              )}

              <div className="bg-md-surface-container-low rounded-[24px] divide-y divide-md-outline-variant/40">
                <div className="p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-md-on-surface">
                      Morning arrival reminder
                    </div>
                    <div className="text-xs text-md-on-surface-variant">
                      Prompt to tap Record Arrival during your 9:00–10:00 AM window
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <TimePickerField
                      label="Arrival Reminder Time"
                      ariaLabel="Arrival reminder time"
                      value={settings.notifications.arrivalReminderTime}
                      onChange={(arrivalReminderTime) =>
                        updateNotifications({ arrivalReminderTime })
                      }
                      use24Hour={settings.widget.use24Hour}
                      allowClear={false}
                      compact
                    />
                    <SwitchToggle
                      checked={settings.notifications.arrivalReminder}
                      onChange={(arrivalReminder) => updateNotifications({ arrivalReminder })}
                      label="Toggle morning arrival reminder"
                    />
                  </div>
                </div>

                <div className="p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-md-on-surface">
                      10:00 AM cutoff alert
                    </div>
                    <div className="text-xs text-md-on-surface-variant">
                      Warn before arrival counts as non-compliance
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <TimePickerField
                      label="Cutoff Warning Time"
                      ariaLabel="Cutoff warning time"
                      value={settings.notifications.cutoffWarningTime}
                      onChange={(cutoffWarningTime) =>
                        updateNotifications({ cutoffWarningTime })
                      }
                      use24Hour={settings.widget.use24Hour}
                      allowClear={false}
                      compact
                    />
                    <SwitchToggle
                      checked={settings.notifications.cutoffWarning}
                      onChange={(cutoffWarning) => updateNotifications({ cutoffWarning })}
                      label="Toggle 10 AM cutoff alert"
                    />
                  </div>
                </div>

                <div className="p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-md-on-surface">
                      8h 30m exit eligible alert
                    </div>
                    <div className="text-xs text-md-on-surface-variant">
                      Notify the moment your calculated exit time arrives
                    </div>
                  </div>
                  <SwitchToggle
                    checked={settings.notifications.exitEligibleAlert}
                    onChange={(exitEligibleAlert) => updateNotifications({ exitEligibleAlert })}
                    label="Toggle exit eligible alert"
                  />
                </div>

                <div className="p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-md-on-surface">
                      Early exit guard
                    </div>
                    <div className="text-xs text-md-on-surface-variant">
                      Remind that leaving earlier than your calculated 8h 30m exit counts as non-compliance
                    </div>
                  </div>
                  <SwitchToggle
                    checked={settings.notifications.minExitReminder}
                    onChange={(minExitReminder) => updateNotifications({ minExitReminder })}
                    label="Toggle early exit guard reminder"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: WIDGET SETTINGS (Shape Clock from memehammad/expressive-widgets) */}
          {activeTab === 'widget' && (
            <div className="space-y-6">
              {/* Live Widget Preview */}
              <div className="bg-md-surface-container rounded-[28px] p-4 sm:p-5">
                <ShapeClockWidget config={settings.widget} evaluatedToday={evaluatedToday} compact />
              </div>

              {/* Layout Style */}
              <section>
                <h3 className="font-display font-semibold text-base text-md-on-surface mb-2.5">
                  Shape Clock Layout
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {widgetLayouts.map((lay) => {
                    const active = settings.widget.layout === lay.id;
                    return (
                      <button
                        key={lay.id}
                        type="button"
                        onClick={() => updateWidget({ layout: lay.id })}
                        className={`p-3.5 rounded-[20px] border text-left m3-press cursor-pointer ${
                          active
                            ? 'bg-md-primary-container text-md-on-primary-container border-md-primary'
                            : 'bg-md-surface-container-low text-md-on-surface border-md-outline-variant/50 hover:bg-md-surface-container'
                        }`}
                      >
                        <div className="font-semibold text-sm">{lay.label}</div>
                        <div className="text-[11px] opacity-75 mt-0.5 leading-snug">{lay.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Color Role & Fill Style */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-md-outline-variant/40">
                <div>
                  <h3 className="font-display font-semibold text-sm text-md-on-surface mb-2.5">
                    Color Role
                  </h3>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-md-surface-container">
                    {(['primary', 'secondary', 'tertiary'] as WidgetColorRole[]).map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => updateWidget({ colorRole: role })}
                        className={`min-h-[40px] rounded-xl text-xs font-medium capitalize transition-colors cursor-pointer ${
                          settings.widget.colorRole === role
                            ? 'bg-md-primary text-md-on-primary'
                            : 'text-md-on-surface-variant hover:text-md-on-surface'
                        }`}
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-display font-semibold text-sm text-md-on-surface mb-2.5">
                    Fill Style
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-md-surface-container">
                    {(['soft', 'bold'] as WidgetFillStyle[]).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => updateWidget({ fillStyle: style })}
                        className={`min-h-[40px] rounded-xl text-xs font-medium capitalize transition-colors cursor-pointer ${
                          settings.widget.fillStyle === style
                            ? 'bg-md-primary text-md-on-primary'
                            : 'text-md-on-surface-variant hover:text-md-on-surface'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Shape Picker (Primary Shape — all 35 Material 3 Expressive shapes) */}
              {settings.widget.layout !== 'inline' && (
                <section className="pt-4 border-t border-md-outline-variant/40">
                  <div className="flex items-center justify-between mb-2.5">
                    <h3 className="font-display font-semibold text-sm text-md-on-surface">
                      {settings.widget.layout === 'duo'
                        ? 'Entry Shape (Left)'
                        : settings.widget.layout === 'analog'
                          ? 'Clock Dial Shape'
                          : 'Widget Shape'}
                    </h3>
                    <span className="text-xs text-md-on-surface-variant">
                      {EXPRESSIVE_SHAPES.length} shapes
                    </span>
                  </div>
                  <ShapePickerGrid
                    selected={settings.widget.primaryShape}
                    onSelect={(primaryShape) => updateWidget({ primaryShape })}
                    fill="var(--md-primary-container)"
                    activeFill="var(--md-primary)"
                  />
                </section>
              )}

              {/* Second Shape Picker for Duo Mode */}
              {settings.widget.layout === 'duo' && (
                <section className="pt-4 border-t border-md-outline-variant/40">
                  <div className="flex items-center justify-between mb-2.5">
                    <h3 className="font-display font-semibold text-sm text-md-on-surface">
                      Exit Shape (Right)
                    </h3>
                    <span className="text-xs text-md-on-surface-variant">
                      {EXPRESSIVE_SHAPES.length} shapes
                    </span>
                  </div>
                  <ShapePickerGrid
                    selected={settings.widget.secondaryShape}
                    onSelect={(secondaryShape) => updateWidget({ secondaryShape })}
                    fill="var(--md-tertiary-container)"
                    activeFill="var(--md-tertiary)"
                  />
                </section>
              )}

              {/* Toggle Options */}
              <section className="bg-md-surface-container-low rounded-[24px] divide-y divide-md-outline-variant/40">
                <div className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium">Card background</div>
                    <div className="text-xs text-md-on-surface-variant">
                      Show soft tonal container behind shapes
                    </div>
                  </div>
                  <SwitchToggle
                    checked={settings.widget.showCardBackground}
                    onChange={(showCardBackground) => updateWidget({ showCardBackground })}
                    label="Show card background"
                  />
                </div>
                <div className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium">24-hour clock format</div>
                    <div className="text-xs text-md-on-surface-variant">
                      Display times as 18:00 instead of 6:00 PM
                    </div>
                  </div>
                  <SwitchToggle
                    checked={settings.widget.use24Hour}
                    onChange={(use24Hour) => updateWidget({ use24Hour })}
                    label="Use 24-hour format"
                  />
                </div>
              </section>
              <p className="text-xs text-md-on-surface-variant bg-md-surface-container-low rounded-2xl px-4 py-3 leading-relaxed">
                Every layout, shape, color role, fill style, and 24-hour setting above syncs to your
                Android home screen widget. Tap <strong className="text-md-on-surface">Save Widget</strong>{' '}
                below to confirm and keep the widget on your home screen.
              </p>

              <div className="pt-1 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => onSaveWidget?.()}
                  className="min-h-[46px] px-7 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold m3-press hover:brightness-95 cursor-pointer"
                >
                  Save Widget
                </button>
              </div>
            </div>
          )}

          {/* PROFILE TAB */}
          {activeTab === 'profile' && (
            <form
              onSubmit={handleSaveProfileSubmit}
              className="bg-md-surface-container-low rounded-[24px] p-5 sm:p-6 space-y-4"
            >
              <div>
                <h3 className="font-display font-semibold text-base text-md-on-surface">
                  Edit Name &amp; Optional Note
                </h3>
                <p className="text-xs text-md-on-surface-variant mt-0.5">
                  Update the details shown in the card at the top of your Home screen
                </p>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-md-on-surface-variant">Full Name</span>
                <AutoProfileField
                  value={draftName}
                  placeholder="e.g. Ikhtiyar Uddin Muhammad bin Bakhtiyar Khilji"
                  onChange={(next) => {
                    setDraftName(next);
                    setProfileError('');
                    setProfileSaved(false);
                  }}
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-md-on-surface-variant">Optional note</span>
                <AutoProfileField
                  value={draftStaffId}
                  placeholder="e.g. Commander of Eastern campaign, Ghurid Empire"
                  onChange={(next) => {
                    setDraftStaffId(next);
                    setProfileError('');
                    setProfileSaved(false);
                  }}
                />
              </label>

              {profileError && <p className="text-xs text-md-error">{profileError}</p>}

              <div className="pt-1 flex items-center justify-end gap-3">
                {profileSaved && (
                  <span className="text-xs font-medium text-md-success inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>Saved</span>
                  </span>
                )}
                <button
                  type="submit"
                  className="min-h-[46px] px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold m3-press hover:brightness-95 cursor-pointer"
                >
                  Save Profile
                </button>
              </div>
            </form>
          )}

          {/* TAB 5: APP UPDATE */}
          {activeTab === 'updates' && <AppUpdatePanel />}
        </div>
      </div>
    </div>
  );
}

function ShapePickerGrid({
  selected,
  onSelect,
  fill,
  activeFill,
}: {
  selected: ExpressiveShapeId;
  onSelect: (id: ExpressiveShapeId) => void;
  fill: string;
  activeFill: string;
}) {
  return (
    <div className="grid grid-cols-5 sm:grid-cols-7 gap-2 max-h-[280px] overflow-y-auto pr-1">
      {EXPRESSIVE_SHAPES.map((shape) => {
        const active = selected === shape.id;
        return (
          <button
            key={shape.id}
            type="button"
            onClick={() => onSelect(shape.id)}
            title={shape.name}
            aria-label={shape.name}
            aria-pressed={active}
            className={`aspect-square rounded-2xl p-2 flex flex-col items-center justify-center border m3-press cursor-pointer ${
              active
                ? 'bg-md-surface-container-highest border-md-primary'
                : 'bg-md-surface-container-low border-transparent hover:bg-md-surface-container'
            }`}
          >
            <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
              <path d={getShapePath(shape.id)} fill={active ? activeFill : fill} />
            </svg>
          </button>
        );
      })}
    </div>
  );
}

function SwitchToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-[52px] h-[32px] rounded-full transition-colors shrink-0 cursor-pointer border-2 ${
        checked
          ? 'bg-md-primary border-md-primary'
          : 'bg-md-surface-container-highest border-md-outline'
      }`}
    >
      <span
        className={`block rounded-full transition-transform duration-200 ${
          checked
            ? 'w-5 h-5 bg-md-on-primary translate-x-[22px]'
            : 'w-4 h-4 bg-md-outline translate-x-[4px]'
        }`}
      />
    </button>
  );
}

type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'available'
  | 'downloading'
  | 'permission_required'
  | 'installing'
  | 'error';

function AppUpdatePanel() {
  const isNative = isNativeAndroidApp();
  const [nativeInfo, setNativeInfo] = useState<NativeAppInfo | null>(null);
  const [repoInput, setRepoInput] = useState<string>(
    () => loadSavedUpdateRepo() || getBuildEnvRepo()
  );
  const [phase, setPhase] = useState<UpdatePhase>('idle');
  const [release, setRelease] = useState<GithubReleaseInfo | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [progress, setProgress] = useState<number>(0);

  useEffect(() => {
    let active = true;
    getNativeAppInfo().then((info) => {
      if (!active || !info) return;
      setNativeInfo(info);
      setRepoInput((prev) => {
        if (prev.trim()) return prev;
        return info.githubRepo || getBuildEnvRepo();
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let cleanup: (() => void) | null = null;
    let mounted = true;
    addUpdateProgressListener((event) => {
      if (!mounted) return;
      if (event.status === 'downloading') {
        setPhase('downloading');
        setProgress(Math.max(0, Math.min(100, event.percent)));
      } else if (event.status === 'ready') {
        setProgress(100);
      } else if (event.status === 'permission_required') {
        setProgress(100);
        setPhase('permission_required');
      } else if (event.status === 'installing') {
        setProgress(100);
        setPhase('installing');
      } else if (event.status === 'error') {
        setPhase('error');
      }
    }).then((fn) => {
      if (mounted) {
        cleanup = fn;
      } else if (fn) {
        fn();
      }
    });
    return () => {
      mounted = false;
      if (cleanup) cleanup();
    };
  }, []);

  const currentVersionRaw = nativeInfo?.versionName || getBuildEnvVersion();
  const currentVersionDisplay = currentVersionRaw
    ? currentVersionRaw.startsWith('v')
      ? currentVersionRaw
      : `v${currentVersionRaw}`
    : isNative
      ? 'Installed'
      : 'Web Preview';

  const handleRepoChange = (value: string) => {
    setRepoInput(value);
    saveUpdateRepo(value);
    if (phase === 'error') {
      setErrorMsg('');
      setPhase('idle');
    }
  };

  const handleCheckForUpdates = async () => {
    const normalized = normalizeGithubRepo(repoInput);
    if (!normalized) {
      setErrorMsg('Enter your GitHub repository below (for example: username/hazira-khata).');
      setPhase('error');
      return;
    }
    if (normalized !== repoInput.trim()) {
      setRepoInput(normalized);
      saveUpdateRepo(normalized);
    }

    setPhase('checking');
    setErrorMsg('');
    setProgress(0);
    try {
      const latest = await fetchLatestGithubRelease(normalized);
      setRelease(latest);
      if (currentVersionRaw && compareVersions(currentVersionRaw, latest.tagName) >= 0) {
        setPhase('up_to_date');
      } else {
        setPhase('available');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to check for updates right now.'
      );
      setPhase('error');
    }
  };

  const handleInstallUpdate = async () => {
    if (!release?.apkUrl) return;
    setErrorMsg('');
    setProgress(0);
    setPhase('downloading');
    try {
      const result = await installNativeApkUpdate(release.apkUrl, release.tagName);
      if (result.status === 'permission_required') {
        setPhase('permission_required');
      } else if (result.status === 'installing') {
        setPhase('installing');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to install the update APK.');
      setPhase('error');
    }
  };

  const handleRetryInstall = async () => {
    setErrorMsg('');
    try {
      const result = await retryNativeApkInstall();
      if (result.status === 'permission_required') {
        setPhase('permission_required');
      } else if (result.status === 'installing') {
        setPhase('installing');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not open the package installer.');
      setPhase('error');
    }
  };

  const busy = phase === 'checking' || phase === 'downloading';

  return (
    <div className="space-y-4">
      {/* Main App update card with Check for updates button beside it */}
      <div className="bg-md-surface-container-low rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display font-semibold text-base text-md-on-surface">
            App update
          </h3>
          <p className="text-xs text-md-on-surface-variant mt-0.5">
            Current version:{' '}
            <span className="font-medium text-md-on-surface">{currentVersionDisplay}</span>
            {nativeInfo?.versionCode ? ` (build ${nativeInfo.versionCode})` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={handleCheckForUpdates}
          disabled={busy}
          className="min-h-[44px] px-5 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 m3-press hover:brightness-95 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 shrink-0 ${phase === 'checking' ? 'animate-spin' : ''}`} />
          <span>{phase === 'checking' ? 'Checking...' : 'Check for updates'}</span>
        </button>
      </div>

      {/* Status & Release Result Card */}
      {phase === 'up_to_date' && release && (
        <div className="bg-md-surface-container-low rounded-[24px] p-5 flex items-start gap-3.5 border border-md-outline-variant/40">
          <CheckCircle2 className="w-5 h-5 text-md-success shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-md-on-surface">
              You are on the latest version
            </div>
            <p className="text-xs text-md-on-surface-variant mt-0.5">
              {release.tagName}
              {release.publishedAt ? ` · Released ${formatReleaseDate(release.publishedAt)}` : ''}
            </p>
          </div>
        </div>
      )}

      {(phase === 'available' ||
        phase === 'downloading' ||
        phase === 'permission_required' ||
        phase === 'installing') &&
        release && (
          <div className="bg-md-surface-container rounded-[24px] p-5 space-y-4 border border-md-primary/40">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-display font-semibold text-base text-md-on-surface">
                  Update available: {release.tagName}
                </div>
                <p className="text-xs text-md-on-surface-variant mt-0.5">
                  {[
                    release.publishedAt ? `Released ${formatReleaseDate(release.publishedAt)}` : '',
                    release.apkSizeBytes ? formatApkSize(release.apkSizeBytes) : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || release.name}
                </p>
              </div>
              {isTrustedGithubHttpsUrl(release.htmlUrl) && (
                <a
                  href={release.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="View release on GitHub"
                  className="w-9 h-9 rounded-full hover:bg-md-surface-container-high flex items-center justify-center text-md-on-surface-variant shrink-0"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>

            {release.body && (
              <p className="text-xs text-md-on-surface-variant whitespace-pre-line line-clamp-4 leading-relaxed bg-md-surface-container-low rounded-2xl p-3.5">
                {release.body}
              </p>
            )}

            {phase === 'downloading' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-md-on-surface">
                  <span>Downloading update...</span>
                  <span>{progress}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-md-surface-container-highest overflow-hidden">
                  <div
                    className="h-full rounded-full bg-md-primary transition-all duration-200"
                    style={{ width: `${Math.max(progress, 4)}%` }}
                  />
                </div>
              </div>
            )}

            {phase === 'permission_required' && (
              <div className="bg-md-surface-container-low rounded-2xl p-4 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-md-warning shrink-0 mt-0.5" />
                <div className="space-y-2.5 min-w-0">
                  <p className="text-xs text-md-on-surface leading-relaxed">
                    Allow <strong>Install unknown apps</strong> for HAZIRA KHATA in Android
                    settings, then return and tap <strong>Retry Install</strong>. The update is
                    already downloaded.
                  </p>
                  <button
                    type="button"
                    onClick={handleRetryInstall}
                    className="min-h-[40px] px-5 rounded-full bg-md-primary text-md-on-primary text-xs font-semibold m3-press cursor-pointer"
                  >
                    Retry Install
                  </button>
                </div>
              </div>
            )}

            {phase === 'installing' && (
              <div className="bg-md-surface-container-low rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-md-on-surface leading-relaxed">
                  Android installer opened. Tap <strong>Update</strong> to install in place while
                  keeping your records.
                </p>
                <button
                  type="button"
                  onClick={handleRetryInstall}
                  className="min-h-[40px] px-4 rounded-full bg-md-secondary-container text-md-on-secondary-container text-xs font-semibold whitespace-nowrap shrink-0 m3-press cursor-pointer"
                >
                  Open Again
                </button>
              </div>
            )}

            {phase === 'available' && (
              <div className="flex flex-wrap items-center gap-3">
                {isNative && release.apkUrl && isTrustedGithubHttpsUrl(release.apkUrl) ? (
                  <button
                    type="button"
                    onClick={handleInstallUpdate}
                    className="min-h-[44px] px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 m3-press hover:brightness-95 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download &amp; Update</span>
                  </button>
                ) : release.apkUrl && isTrustedGithubHttpsUrl(release.apkUrl) ? (
                  <a
                    href={release.apkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 m3-press hover:brightness-95"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download APK</span>
                  </a>
                ) : isTrustedGithubHttpsUrl(release.htmlUrl) ? (
                  <a
                    href={release.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 m3-press hover:brightness-95"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open Release</span>
                  </a>
                ) : null}
              </div>
            )}
          </div>
        )}

      {phase === 'error' && errorMsg && (
        <div className="bg-md-error-container/60 text-md-on-error-container rounded-[24px] p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed">{errorMsg}</p>
        </div>
      )}

      {/* GitHub Repository source setting */}
      <div className="bg-md-surface-container-low rounded-[24px] p-5 space-y-2.5">
        <label className="block">
          <span className="text-sm font-medium text-md-on-surface">GitHub Repository</span>
          <span className="block text-xs text-md-on-surface-variant mt-0.5 mb-2.5">
            Automatically filled by your release build, or paste your repo manually
          </span>
          <input
            type="text"
            value={repoInput}
            onChange={(e) => handleRepoChange(e.target.value)}
            placeholder="username/hazira-khata"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="w-full min-h-[44px] px-4 rounded-2xl bg-md-surface-container text-sm text-md-on-surface border border-md-outline-variant/60 focus:outline-none focus:border-md-primary"
          />
        </label>
        <p className="text-xs text-md-on-surface-variant leading-relaxed">
          {isNative
            ? 'New releases download and open directly in the Android updater so you can update without uninstalling. Your saved attendance records stay on your device.'
            : 'In the Android APK, tapping Download & Update installs releases directly over the existing app without uninstalling.'}
        </p>
      </div>
    </div>
  );
}
