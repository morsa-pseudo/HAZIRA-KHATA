import { memo, useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { EvaluatedAttendance, WidgetConfig } from '../types/attendance';
import {
  formatPrettyDate,
  formatTimeDisplay,
  formatTimeParts,
  getLocalDateKey,
  isWeekendDateKey,
} from '../lib/attendanceMath';
import { ExpressiveShapeContainer, getShapePath } from './ExpressiveShapes';

interface ShapeClockWidgetProps {
  config: WidgetConfig;
  evaluatedToday: EvaluatedAttendance | null;
  onOpenWidgetSettings?: () => void;
  compact?: boolean;
}

function getToneColors(config: WidgetConfig) {
  const role = config.colorRole;
  const isBold = config.fillStyle === 'bold';

  if (isBold) {
    return {
      shapeFill: `var(--md-${role})`,
      shapeText: `var(--md-on-${role})`,
      secondaryFill:
        role === 'primary'
          ? 'var(--md-tertiary)'
          : role === 'tertiary'
            ? 'var(--md-primary)'
            : 'var(--md-primary)',
      secondaryText:
        role === 'primary'
          ? 'var(--md-on-tertiary)'
          : role === 'tertiary'
            ? 'var(--md-on-primary)'
            : 'var(--md-on-primary)',
      handColor: `var(--md-on-${role})`,
      tickColor: `var(--md-on-${role})`,
    };
  }

  return {
    shapeFill: `var(--md-${role}-container)`,
    shapeText: `var(--md-on-${role}-container)`,
    secondaryFill:
      role === 'primary'
        ? 'var(--md-tertiary-container)'
        : role === 'tertiary'
          ? 'var(--md-secondary-container)'
          : 'var(--md-primary-container)',
    secondaryText:
      role === 'primary'
        ? 'var(--md-on-tertiary-container)'
        : role === 'tertiary'
          ? 'var(--md-on-secondary-container)'
          : 'var(--md-on-primary-container)',
    handColor: `var(--md-${role})`,
    tickColor: `var(--md-on-${role}-container)`,
  };
}

export const ShapeClockWidget = memo(function ShapeClockWidget({
  config,
  evaluatedToday,
  onOpenWidgetSettings,
  compact = false,
}: ShapeClockWidgetProps) {
  const [now, setNow] = useState(() => new Date());
  const isAnalog = config.layout === 'analog';

  useEffect(() => {
    let intervalId: number | null = null;
    let timeoutId: number | null = null;

    const clearTimers = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const scheduleTimers = () => {
      clearTimers();
      if (document.visibilityState !== 'visible') return;
      if (isAnalog) {
        // Only tick every second when the analog second hand is actively visible
        intervalId = window.setInterval(() => setNow(new Date()), 1000);
      } else {
        // Digital/duo/stacked/inline layouts only need date rollover updates
        const msUntilNextMinute = 60_000 - (Date.now() % 60_000) + 100;
        timeoutId = window.setTimeout(() => {
          setNow(new Date());
          scheduleTimers();
        }, msUntilNextMinute);
      }
    };

    const syncNow = () => {
      setNow(new Date());
      scheduleTimers();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncNow();
      } else {
        clearTimers();
      }
    };

    scheduleTimers();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', syncNow);
    return () => {
      clearTimers();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', syncNow);
    };
  }, [isAnalog]);

  const tones = getToneColors(config);
  const arrivalDate = evaluatedToday?.record.arrivalTime
    ? new Date(evaluatedToday.record.arrivalTime)
    : null;
  const actualExitDate = evaluatedToday?.record.exitTime
    ? new Date(evaluatedToday.record.exitTime)
    : null;
  const isLeave = evaluatedToday?.record.status === 'leave';
  const isWeekend = !evaluatedToday && isWeekendDateKey(getLocalDateKey(now));
  const isStatusDay = isLeave || isWeekend;
  const statusWord = isLeave ? 'On leave' : 'Weekend';
  // Show actual exit once recorded, otherwise calculated exit
  const displayedExitDate = actualExitDate ?? evaluatedToday?.targetExitTime ?? null;
  const targetExitDate = displayedExitDate;

  const arrivalParts = formatTimeParts(arrivalDate, config.use24Hour);
  const exitParts = formatTimeParts(displayedExitDate, config.use24Hour);
  const arrivalLabel = isStatusDay
    ? statusWord
    : arrivalDate
      ? formatTimeDisplay(arrivalDate, config.use24Hour)
      : '--:--';
  const exitLabel = isStatusDay
    ? '--:--'
    : displayedExitDate
      ? formatTimeDisplay(displayedExitDate, config.use24Hour)
      : '--:--';
  const exitHeadingLabel = actualExitDate ? 'Actual Exit' : 'Exit Target';
  const duoExitHeadingLabel = actualExitDate ? 'Actual Exit' : 'Exit';

  // Analog hand angles
  const hours = now.getHours() % 12;
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const hourAngle = (hours + minutes / 60) * 30;
  const minuteAngle = (minutes + seconds / 60) * 6;
  const secondAngle = seconds * 6;

  // Target/actual exit hand marker on analog clock
  const exitMarkerAngle = targetExitDate
    ? ((targetExitDate.getHours() % 12) + targetExitDate.getMinutes() / 60) * 30
    : null;
  const arrivalMarkerAngle = arrivalDate
    ? ((arrivalDate.getHours() % 12) + arrivalDate.getMinutes() / 60) * 30
    : null;

  const cardSurfaceClass = config.showCardBackground
    ? 'bg-md-surface-container-low border border-md-outline-variant/60 rounded-[28px] p-5'
    : 'p-2';

  const shapeSize = compact ? 104 : 124;

  const weekendDateLabel = isWeekend ? formatPrettyDate(getLocalDateKey(now)) : null;

  return (
    <div className={`${cardSurfaceClass} transition-colors duration-200`}>
      {(weekendDateLabel || onOpenWidgetSettings) && (
        <div
          className={`flex items-center gap-3 mb-2 ${
            weekendDateLabel ? 'justify-between' : 'justify-end'
          }`}
        >
          {weekendDateLabel && (
            <span className="text-xs font-medium text-md-on-surface-variant whitespace-nowrap">
              {weekendDateLabel}
            </span>
          )}
          {onOpenWidgetSettings && (
            <button
              type="button"
              onClick={onOpenWidgetSettings}
              className="min-h-[34px] px-2.5 inline-flex items-center gap-1.5 rounded-full text-xs font-medium text-md-on-surface-variant hover:bg-md-surface-container-high hover:text-md-on-surface m3-press whitespace-nowrap shrink-0 cursor-pointer"
              title="Customize widget"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Customize</span>
            </button>
          )}
        </div>
      )}

      {/* Layout 1: Duo (Arrival & Exit split across two expressive shapes) */}
      {config.layout === 'duo' && (
        <div className="flex items-center justify-center gap-3 sm:gap-4 py-1">
          <ExpressiveShapeContainer
            shape={config.primaryShape}
            fill={tones.shapeFill}
            size={shapeSize}
          >
            <span
              className="text-[11px] font-medium tracking-wide opacity-80"
              style={{ color: tones.shapeText }}
            >
              Entry
            </span>
            <span
              className={`font-bold leading-tight tracking-tight text-center ${
                isStatusDay ? 'text-base sm:text-lg' : 'font-mono text-2xl tabular-nums'
              }`}
              style={{ color: tones.shapeText }}
            >
              {isStatusDay
                ? statusWord
                : arrivalDate
                  ? `${arrivalParts.hour}:${arrivalParts.minute}`
                  : '--:--'}
            </span>
            {!isStatusDay && arrivalParts.meridiem && (
              <span
                className="text-[11px] font-medium opacity-75"
                style={{ color: tones.shapeText }}
              >
                {arrivalParts.meridiem}
              </span>
            )}
          </ExpressiveShapeContainer>

          <ExpressiveShapeContainer
            shape={config.secondaryShape}
            fill={tones.secondaryFill}
            size={shapeSize}
          >
            <span
              className="text-[11px] font-medium tracking-wide opacity-90"
              style={{ color: tones.secondaryText }}
            >
              {duoExitHeadingLabel}
            </span>
            <span
              className="font-mono font-bold text-2xl leading-tight tabular-nums tracking-tight"
              style={{ color: tones.secondaryText }}
            >
              {isStatusDay
                ? '--:--'
                : targetExitDate
                  ? `${exitParts.hour}:${exitParts.minute}`
                  : '--:--'}
            </span>
            {!isStatusDay && exitParts.meridiem && (
              <span
                className="text-[11px] font-medium opacity-75"
                style={{ color: tones.secondaryText }}
              >
                {exitParts.meridiem}
              </span>
            )}
          </ExpressiveShapeContainer>
        </div>
      )}

      {/* Layout 2: Stacked (Arrival above Exit inside one expressive shape) */}
      {config.layout === 'stacked' && (
        <div className="flex flex-col items-center justify-center py-1">
          <ExpressiveShapeContainer
            shape={config.primaryShape}
            fill={tones.shapeFill}
            size={compact ? 156 : 182}
          >
            <div className="flex flex-col items-center leading-none">
              <span
                className="text-[11px] font-medium opacity-90 mb-0.5"
                style={{ color: tones.shapeText }}
              >
                {actualExitDate ? 'In · Actual Exit' : 'In · Out'}
              </span>
              <span
                className={`font-bold tracking-tight text-center ${
                  isStatusDay
                    ? 'text-lg sm:text-xl'
                    : 'font-mono text-2xl sm:text-3xl tabular-nums'
                }`}
                style={{ color: tones.shapeText }}
              >
                {isStatusDay
                  ? statusWord
                  : arrivalDate
                    ? `${arrivalParts.hour}:${arrivalParts.minute}`
                    : '--:--'}
              </span>
              <div
                className="w-8 h-px my-1.5 opacity-30"
                style={{ backgroundColor: tones.shapeText }}
              />
              <span
                className="font-mono font-bold text-2xl sm:text-3xl tabular-nums tracking-tight opacity-90"
                style={{ color: tones.shapeText }}
              >
                {isStatusDay
                  ? '--:--'
                  : targetExitDate
                    ? `${exitParts.hour}:${exitParts.minute}`
                    : '--:--'}
              </span>
              {!isStatusDay && targetExitDate && exitParts.meridiem && (
                <span
                  className="text-[11px] font-medium opacity-75 mt-1"
                  style={{ color: tones.shapeText }}
                >
                  {arrivalParts.meridiem} → {exitParts.meridiem}
                </span>
              )}
            </div>
          </ExpressiveShapeContainer>
        </div>
      )}

      {/* Layout 3: Inline (Horizontal compact Android home bar) */}
      {config.layout === 'inline' && (
        <div
          className="rounded-[24px] px-5 py-4 flex items-center justify-between gap-4 transition-colors duration-200"
          style={{ backgroundColor: tones.shapeFill, color: tones.shapeText }}
        >
          <div className="flex-1 min-w-0 text-center">
            <div className="text-[11px] opacity-90">Arrival</div>
            <div className="font-mono font-bold text-lg tabular-nums leading-tight truncate">
              {arrivalLabel}
            </div>
          </div>

          <div className="h-9 w-px opacity-30 shrink-0" style={{ backgroundColor: tones.shapeText }} />

          <div className="flex-1 min-w-0 text-center">
            <div className="text-[11px] opacity-90">{exitHeadingLabel}</div>
            <div className="font-mono font-bold text-lg tabular-nums leading-tight truncate">
              {exitLabel}
            </div>
          </div>
        </div>
      )}

      {/* Layout 4: Analog (Customizable shape as clock dial with arrival/exit markers) */}
      {config.layout === 'analog' && (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-5 py-1">
          <div className="relative" style={{ width: compact ? 152 : 176, height: compact ? 152 : 176 }}>
            <svg viewBox="0 0 100 100" className="w-full h-full">
              <path
                d={getShapePath(config.primaryShape)}
                fill={tones.shapeFill}
              />
              {/* Hour tick marks */}
              {Array.from({ length: 12 }).map((_, i) => {
                const rad = ((i * 30 - 90) * Math.PI) / 180;
                const r1 = i % 3 === 0 ? 33 : 35.5;
                const r2 = 39;
                return (
                  <line
                    key={i}
                    x1={50 + r1 * Math.cos(rad)}
                    y1={50 + r1 * Math.sin(rad)}
                    x2={50 + r2 * Math.cos(rad)}
                    y2={50 + r2 * Math.sin(rad)}
                    stroke={tones.tickColor}
                    strokeWidth={i % 3 === 0 ? 2 : 1.1}
                    strokeLinecap="round"
                    opacity={i % 3 === 0 ? 0.65 : 0.3}
                  />
                );
              })}
              {/* Arrival marker dot */}
              {arrivalMarkerAngle !== null && (
                <circle
                  cx={50 + 30 * Math.cos(((arrivalMarkerAngle - 90) * Math.PI) / 180)}
                  cy={50 + 30 * Math.sin(((arrivalMarkerAngle - 90) * Math.PI) / 180)}
                  r="3.2"
                  fill="var(--md-success)"
                />
              )}
              {/* Target exit marker dot */}
              {exitMarkerAngle !== null && (
                <circle
                  cx={50 + 30 * Math.cos(((exitMarkerAngle - 90) * Math.PI) / 180)}
                  cy={50 + 30 * Math.sin(((exitMarkerAngle - 90) * Math.PI) / 180)}
                  r="3.2"
                  fill="var(--md-error)"
                />
              )}
              {/* Hour hand */}
              <line
                x1="50"
                y1="50"
                x2={50 + 21 * Math.cos(((hourAngle - 90) * Math.PI) / 180)}
                y2={50 + 21 * Math.sin(((hourAngle - 90) * Math.PI) / 180)}
                stroke={tones.handColor}
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              {/* Minute hand */}
              <line
                x1="50"
                y1="50"
                x2={50 + 30 * Math.cos(((minuteAngle - 90) * Math.PI) / 180)}
                y2={50 + 30 * Math.sin(((minuteAngle - 90) * Math.PI) / 180)}
                stroke={tones.handColor}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              {/* Second hand */}
              <line
                x1="50"
                y1="50"
                x2={50 + 32 * Math.cos(((secondAngle - 90) * Math.PI) / 180)}
                y2={50 + 32 * Math.sin(((secondAngle - 90) * Math.PI) / 180)}
                stroke="var(--md-tertiary)"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              <circle cx="50" cy="50" r="3" fill={tones.handColor} />
            </svg>
          </div>
          <div className="flex flex-row sm:flex-col gap-5 sm:gap-2.5 text-center sm:text-left">
            <div>
              <div className="text-[11px] text-md-on-surface-variant">Arrival</div>
              <div className="font-mono font-semibold text-base tabular-nums text-md-on-surface">
                {arrivalLabel}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-md-on-surface-variant">{exitHeadingLabel}</div>
              <div className="font-mono font-semibold text-base tabular-nums text-md-on-surface">
                {exitLabel}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
});
