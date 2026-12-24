import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock, Keyboard } from 'lucide-react';

interface TimePickerFieldProps {
  value: string; // "HH:mm" or ""
  onChange: (value: string) => void;
  use24Hour: boolean;
  label: string;
  placeholder?: string;
  allowClear?: boolean;
  compact?: boolean;
  ariaLabel?: string;
}

interface ModernTimePickerModalProps {
  open: boolean;
  title: string;
  value: string; // "HH:mm" or ""
  use24Hour: boolean;
  allowClear?: boolean;
  onClose: () => void;
  onConfirm: (value: string) => void;
}

const DIAL_SIZE = 248;
const DIAL_CENTER = DIAL_SIZE / 2;
const OUTER_RADIUS = 96;
const INNER_RADIUS = 62;
const INNER_THRESHOLD = 79;

const OUTER_HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const INNER_HOURS_24 = [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const MINUTE_MARKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseValue(value: string): { hour24: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (match) {
    const h = Math.min(23, Math.max(0, Number(match[1])));
    const m = Math.min(59, Math.max(0, Number(match[2])));
    return { hour24: h, minute: m };
  }
  const now = new Date();
  return { hour24: now.getHours(), minute: now.getMinutes() };
}

function formatTriggerTime(value: string, use24Hour: boolean): string {
  if (!value) return '';
  const { hour24, minute } = parseValue(value);
  if (use24Hour) return `${pad2(hour24)}:${pad2(minute)}`;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${pad2(minute)} ${period}`;
}

export function ModernTimePickerModal({
  open,
  title,
  value,
  use24Hour,
  allowClear = true,
  onClose,
  onConfirm,
}: ModernTimePickerModalProps) {
  const [hour24, setHour24] = useState(9);
  const [minute, setMinute] = useState(0);
  const [activeField, setActiveField] = useState<'hour' | 'minute'>('hour');
  const [inputMode, setInputMode] = useState<'dial' | 'keyboard'>('dial');
  const [hourText, setHourText] = useState('9');
  const [minuteText, setMinuteText] = useState('00');
  const [isDragging, setIsDragging] = useState(false);
  const dialRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const parsed = parseValue(value);
    setHour24(parsed.hour24);
    setMinute(parsed.minute);
    setActiveField('hour');
    setInputMode('dial');
    setHourText(use24Hour ? pad2(parsed.hour24) : String(parsed.hour24 % 12 || 12));
    setMinuteText(pad2(parsed.minute));
  }, [open, value, use24Hour]);

  // Keep keyboard inputs synced when hour/minute change from dial
  useEffect(() => {
    if (inputMode === 'dial') {
      setHourText(use24Hour ? pad2(hour24) : String(hour24 % 12 || 12));
      setMinuteText(pad2(minute));
    }
  }, [hour24, minute, inputMode, use24Hour]);

  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const displayHour = use24Hour ? pad2(hour24) : String(hour24 % 12 || 12);
  const displayMinute = pad2(minute);

  const setPeriod = (next: 'AM' | 'PM') => {
    setHour24((prev) => {
      const base = prev % 12;
      return next === 'PM' ? base + 12 : base;
    });
  };

  const applyPointerToDial = useCallback(
    (clientX: number, clientY: number) => {
      const el = dialRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const dx = clientX - (rect.left + rect.width / 2);
      const dy = clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);
      let angle = Math.atan2(dx, -dy);
      if (angle < 0) angle += Math.PI * 2;

      if (activeField === 'hour') {
        const step = Math.round((angle / (Math.PI * 2)) * 12) % 12;
        if (use24Hour) {
          const isInner = dist < INNER_THRESHOLD;
          if (isInner) {
            setHour24(step === 0 ? 0 : step + 12);
          } else {
            setHour24(step === 0 ? 12 : step);
          }
        } else {
          setHour24(period === 'PM' ? step + 12 : step);
        }
      } else {
        const nextMinute = Math.round((angle / (Math.PI * 2)) * 60) % 60;
        setMinute(nextMinute);
      }
    },
    [activeField, use24Hour, period],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    applyPointerToDial(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    applyPointerToDial(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    if (activeField === 'hour') {
      window.setTimeout(() => setActiveField('minute'), 140);
    }
  };

  const handleSet = () => {
    let finalHour24 = hour24;
    let finalMinute = minute;

    if (inputMode === 'keyboard') {
      const parsedH = Number.parseInt(hourText, 10);
      const parsedM = Number.parseInt(minuteText, 10);
      if (Number.isFinite(parsedM)) {
        finalMinute = Math.min(59, Math.max(0, parsedM));
      }
      if (Number.isFinite(parsedH)) {
        if (use24Hour) {
          finalHour24 = Math.min(23, Math.max(0, parsedH));
        } else {
          const clamped12 = Math.min(12, Math.max(1, parsedH));
          const base = clamped12 % 12;
          finalHour24 = period === 'PM' ? base + 12 : base;
        }
      }
    }

    onConfirm(`${pad2(finalHour24)}:${pad2(finalMinute)}`);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  // Hand geometry for dial
  const isInnerSelected =
    activeField === 'hour' && use24Hour && (hour24 === 0 || hour24 >= 13);
  const handRadius = isInnerSelected ? INNER_RADIUS : OUTER_RADIUS;
  const handAngleDeg =
    activeField === 'hour' ? (hour24 % 12) * 30 : minute * 6;
  const handAngleRad = (handAngleDeg * Math.PI) / 180;
  const knobX = DIAL_CENTER + Math.sin(handAngleRad) * handRadius;
  const knobY = DIAL_CENTER - Math.cos(handAngleRad) * handRadius;
  const isOnFiveMinuteMark = activeField === 'minute' && minute % 5 === 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[336px] bg-md-surface-container-high text-md-on-surface rounded-[28px] border border-md-outline-variant/45 p-6 shadow-2xl select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-[11px] font-semibold tracking-[0.12em] uppercase text-md-on-surface-variant mb-4">
          {title}
        </div>

        {/* Expressive Hour : Minute Display + AM/PM */}
        <div className="flex items-stretch justify-center gap-2.5">
          {inputMode === 'dial' ? (
            <>
              <button
                type="button"
                onClick={() => setActiveField('hour')}
                className={`flex-1 min-h-[76px] rounded-[20px] font-display font-bold text-[44px] leading-none tabular-nums flex items-center justify-center transition-colors m3-press cursor-pointer ${
                  activeField === 'hour'
                    ? 'bg-md-primary-container text-md-on-primary-container ring-2 ring-md-primary/60'
                    : 'bg-md-surface-container text-md-on-surface hover:bg-md-surface-container-highest'
                }`}
                aria-label="Select hour"
              >
                {displayHour}
              </button>
              <div className="font-display font-bold text-[42px] leading-none flex items-center text-md-on-surface-variant/80 pb-1">
                :
              </div>
              <button
                type="button"
                onClick={() => setActiveField('minute')}
                className={`flex-1 min-h-[76px] rounded-[20px] font-display font-bold text-[44px] leading-none tabular-nums flex items-center justify-center transition-colors m3-press cursor-pointer ${
                  activeField === 'minute'
                    ? 'bg-md-primary-container text-md-on-primary-container ring-2 ring-md-primary/60'
                    : 'bg-md-surface-container text-md-on-surface hover:bg-md-surface-container-highest'
                }`}
                aria-label="Select minute"
              >
                {displayMinute}
              </button>
            </>
          ) : (
            <>
              <div className="flex-1 flex flex-col items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  value={hourText}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '').slice(0, 2);
                    setHourText(clean);
                    const n = Number.parseInt(clean, 10);
                    if (Number.isFinite(n)) {
                      if (use24Hour && n >= 0 && n <= 23) setHour24(n);
                      else if (!use24Hour && n >= 1 && n <= 12) {
                        const base = n % 12;
                        setHour24(period === 'PM' ? base + 12 : base);
                      }
                    }
                  }}
                  aria-label="Hour"
                  className="w-full min-h-[76px] rounded-[20px] bg-md-surface-container border-2 border-md-outline-variant focus:border-md-primary focus:bg-md-primary-container/35 text-center font-display font-bold text-[44px] leading-none tabular-nums text-md-on-surface outline-none"
                />
                <span className="text-[11px] text-md-on-surface-variant">Hour</span>
              </div>
              <div className="font-display font-bold text-[42px] leading-none flex items-center text-md-on-surface-variant/80 pb-6">
                :
              </div>
              <div className="flex-1 flex flex-col items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  value={minuteText}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '').slice(0, 2);
                    setMinuteText(clean);
                    const n = Number.parseInt(clean, 10);
                    if (Number.isFinite(n) && n >= 0 && n <= 59) setMinute(n);
                  }}
                  aria-label="Minute"
                  className="w-full min-h-[76px] rounded-[20px] bg-md-surface-container border-2 border-md-outline-variant focus:border-md-primary focus:bg-md-primary-container/35 text-center font-display font-bold text-[44px] leading-none tabular-nums text-md-on-surface outline-none"
                />
                <span className="text-[11px] text-md-on-surface-variant">Minute</span>
              </div>
            </>
          )}

          {!use24Hour && (
            <div
              className={`w-[54px] rounded-[16px] border border-md-outline-variant/80 overflow-hidden flex flex-col shrink-0 ${
                inputMode === 'keyboard' ? 'h-[76px]' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => setPeriod('AM')}
                className={`flex-1 text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                  period === 'AM'
                    ? 'bg-md-tertiary-container text-md-on-tertiary-container'
                    : 'bg-md-surface-container text-md-on-surface-variant hover:bg-md-surface-container-highest'
                }`}
              >
                AM
              </button>
              <div className="h-px bg-md-outline-variant/70" />
              <button
                type="button"
                onClick={() => setPeriod('PM')}
                className={`flex-1 text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                  period === 'PM'
                    ? 'bg-md-tertiary-container text-md-on-tertiary-container'
                    : 'bg-md-surface-container text-md-on-surface-variant hover:bg-md-surface-container-highest'
                }`}
              >
                PM
              </button>
            </div>
          )}
        </div>

        {/* Interactive Circular Dial */}
        {inputMode === 'dial' && (
          <div className="mt-6 flex justify-center">
            <div
              ref={dialRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative rounded-full bg-md-surface-container touch-none cursor-pointer"
              style={{ width: DIAL_SIZE, height: DIAL_SIZE }}
            >
              {/* Hand SVG */}
              <svg
                width={DIAL_SIZE}
                height={DIAL_SIZE}
                viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
                className="pointer-events-none absolute inset-0"
              >
                <line
                  x1={DIAL_CENTER}
                  y1={DIAL_CENTER}
                  x2={knobX}
                  y2={knobY}
                  stroke="var(--md-primary)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
                <circle cx={DIAL_CENTER} cy={DIAL_CENTER} r={4} fill="var(--md-primary)" />
                <circle cx={knobX} cy={knobY} r={22} fill="var(--md-primary)" />
                {activeField === 'minute' && !isOnFiveMinuteMark && (
                  <circle cx={knobX} cy={knobY} r={3.5} fill="var(--md-on-primary)" />
                )}
              </svg>

              {/* Outer ring labels */}
              {(activeField === 'hour' ? OUTER_HOURS_12 : MINUTE_MARKS).map((val, idx) => {
                const angleRad = (idx * 30 * Math.PI) / 180;
                const x = DIAL_CENTER + Math.sin(angleRad) * OUTER_RADIUS;
                const y = DIAL_CENTER - Math.cos(angleRad) * OUTER_RADIUS;
                const selected =
                  activeField === 'hour'
                    ? use24Hour
                      ? !isInnerSelected && (hour24 === val || (hour24 === 12 && val === 12))
                      : (hour24 % 12 || 12) === val
                    : minute === val;
                const label = activeField === 'minute' ? pad2(val) : String(val);

                return (
                  <span
                    key={`o-${val}`}
                    className={`pointer-events-none absolute w-10 h-10 -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center text-sm tabular-nums transition-colors ${
                      selected
                        ? 'text-md-on-primary font-bold'
                        : 'text-md-on-surface font-medium'
                    }`}
                    style={{ left: x, top: y }}
                  >
                    {label}
                  </span>
                );
              })}

              {/* Inner 24-hour ring */}
              {activeField === 'hour' &&
                use24Hour &&
                INNER_HOURS_24.map((val, idx) => {
                  const angleRad = (idx * 30 * Math.PI) / 180;
                  const x = DIAL_CENTER + Math.sin(angleRad) * INNER_RADIUS;
                  const y = DIAL_CENTER - Math.cos(angleRad) * INNER_RADIUS;
                  const selected = hour24 === val;
                  return (
                    <span
                      key={`i-${val}`}
                      className={`pointer-events-none absolute w-9 h-9 -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center text-xs tabular-nums transition-colors ${
                        selected
                          ? 'text-md-on-primary font-bold'
                          : 'text-md-on-surface-variant font-medium'
                      }`}
                      style={{ left: x, top: y }}
                    >
                      {pad2(val)}
                    </span>
                  );
                })}
            </div>
          </div>
        )}

        {/* Footer actions */}
        <div className="mt-6 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              setInputMode((prev) => (prev === 'dial' ? 'keyboard' : 'dial'))
            }
            aria-label={inputMode === 'dial' ? 'Switch to keyboard input' : 'Switch to clock dial'}
            title={inputMode === 'dial' ? 'Keyboard input' : 'Clock dial'}
            className="w-10 h-10 rounded-full text-md-on-surface-variant hover:bg-md-surface-container-highest hover:text-md-on-surface flex items-center justify-center m3-press cursor-pointer"
          >
            {inputMode === 'dial' ? (
              <Keyboard className="w-5 h-5" />
            ) : (
              <Clock className="w-5 h-5" />
            )}
          </button>

          <div className="flex items-center gap-1">
            {allowClear && value && (
              <button
                type="button"
                onClick={() => {
                  onConfirm('');
                  onClose();
                }}
                className="min-h-[40px] px-3 rounded-full text-sm font-medium text-md-on-surface-variant hover:bg-md-surface-container-highest cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3.5 rounded-full text-sm font-medium text-md-on-surface-variant hover:bg-md-surface-container-highest cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSet}
              className="min-h-[40px] px-5 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold m3-press hover:brightness-95 cursor-pointer"
            >
              Set
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function TimePickerField({
  value,
  onChange,
  use24Hour,
  label,
  placeholder = '--:--',
  allowClear = true,
  compact = false,
  ariaLabel,
}: TimePickerFieldProps) {
  const [open, setOpen] = useState(false);
  const formatted = formatTriggerTime(value, use24Hour);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={ariaLabel ?? label}
        className={
          compact
            ? 'min-h-[38px] px-3 rounded-xl bg-md-surface-container border border-md-outline-variant hover:border-md-primary text-xs font-mono font-medium tabular-nums text-md-on-surface inline-flex items-center gap-1.5 m3-press cursor-pointer'
            : 'mt-1.5 w-full min-h-[46px] px-3.5 rounded-2xl bg-md-surface-container border border-md-outline-variant hover:border-md-primary text-sm font-mono font-medium tabular-nums text-md-on-surface flex items-center justify-between gap-2 m3-press cursor-pointer'
        }
      >
        <span className={formatted ? 'text-md-on-surface' : 'text-md-on-surface-variant/60'}>
          {formatted || placeholder}
        </span>
        <Clock className={compact ? 'w-3.5 h-3.5 text-md-on-surface-variant shrink-0' : 'w-4 h-4 text-md-on-surface-variant shrink-0'} />
      </button>

      <ModernTimePickerModal
        open={open}
        title={label}
        value={value}
        use24Hour={use24Hour}
        allowClear={allowClear}
        onClose={() => setOpen(false)}
        onConfirm={onChange}
      />
    </>
  );
}
