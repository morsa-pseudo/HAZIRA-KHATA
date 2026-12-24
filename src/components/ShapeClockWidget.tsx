import { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { EvaluatedAttendance, WidgetConfig } from '../types/attendance';
import {
  formatDayMonthYear,
  formatTimeDisplay,
  formatTimeParts,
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

export function ShapeClockWidget({
  config,
  evaluatedToday,
  onOpenWidgetSettings,
  compact = false,
}: ShapeClockWidgetProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', tick);
    };
  }, []);

  const tones = getToneColors(config);
  const arrivalDate = evaluatedToday?.record.arrivalTime
    ? new Date(evaluatedToday.record.arrivalTime)
    : null;
  const actualExitDate = evaluatedToday?.record.exitTime
    ? new Date(evaluatedToday.record.exitTime)
    : null;
  const isLeave = evaluatedToday?.record.status === 'leave';
  // Show actual exit once recorded, otherwise calculated exit
  const displayedExitDate = actualExitDate ?? evaluatedToday?.targetExitTime ?? null;
  const targetExitDate = displayedExitDate;

  const arrivalParts = formatTimeParts(arrivalDate, config.use24Hour);
  const exitParts = formatTimeParts(displayedExitDate, config.use24Hour);
  const arrivalLabel = isLeave
    ? 'OOO'
    : arrivalDate
      ? formatTimeDisplay(arrivalDate, config.use24Hour)
      : '--:--';
  const exitLabel = isLeave
    ? 'Leave'
    : displayedExitDate
      ? formatTimeDisplay(displayedExitDate, config.use24Hour)
      : '--:--';

  const dateText = formatDayMonthYear(now);

  const complianceText = isLeave
    ? 'Out of Office'
    : evaluatedToday?.isLateArrival
      ? actualExitDate
        ? 'Late entry · Exit recorded'
        : 'Late entry · Exit by 6:30 PM'
      : actualExitDate
        ? evaluatedToday?.isEarlyExit
          ? 'Early exit logged'
          : 'Shift complete'
        : arrivalDate
          ? '8h 30m calculated'
          : 'Tap Arrival to start';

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

  return (
    <div className={`${cardSurfaceClass} transition-colors duration-200`}>
      <div className="flex items-center justify-between mb-3 gap-2">
        <div className="min-w-0">
          {config.showDateLabel && (
            <div className="text-sm font-medium text-md-on-surface-variant truncate">
              {dateText}
            </div>
          )}
        </div>
        {onOpenWidgetSettings && (
          <button
            type="button"
            onClick={onOpenWidgetSettings}
            className="min-h-[36px] min-w-[36px] px-2.5 inline-flex items-center gap-1.5 rounded-full text-xs font-medium text-md-on-surface-variant hover:bg-md-surface-container-high hover:text-md-on-surface m3-press whitespace-nowrap shrink-0 cursor-pointer"
            title="Customize widget"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Customize</span>
          </button>
        )}
      </div>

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
              className="font-mono font-bold text-2xl leading-tight tabular-nums tracking-tight"
              style={{ color: tones.shapeText }}
            >
              {isLeave ? 'OOO' : arrivalDate ? `${arrivalParts.hour}:${arrivalParts.minute}` : '--:--'}
            </span>
            {!isLeave && arrivalParts.meridiem && (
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
              className="text-[11px] font-medium tracking-wide opacity-80"
              style={{ color: tones.secondaryText }}
            >
              Exit
            </span>
            <span
              className="font-mono font-bold text-2xl leading-tight tabular-nums tracking-tight"
              style={{ color: tones.secondaryText }}
            >
              {isLeave
                ? 'Leave'
                : targetExitDate
                  ? `${exitParts.hour}:${exitParts.minute}`
                  : '--:--'}
            </span>
            {!isLeave && exitParts.meridiem && (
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
                className="text-[11px] font-medium opacity-75 mb-0.5"
                style={{ color: tones.shapeText }}
              >
                In · Out
              </span>
              <span
                className="font-mono font-bold text-2xl sm:text-3xl tabular-nums tracking-tight"
                style={{ color: tones.shapeText }}
              >
                {isLeave
                  ? 'OUT'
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
                {isLeave
                  ? 'OFC'
                  : targetExitDate
                    ? `${exitParts.hour}:${exitParts.minute}`
                    : '--:--'}
              </span>
              {!isLeave && targetExitDate && exitParts.meridiem && (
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
          <div className="flex items-center gap-3 min-w-0">
            <svg viewBox="0 0 100 100" className="w-10 h-10 shrink-0" aria-hidden="true">
              <path
                d={getShapePath(config.primaryShape)}
                fill={tones.secondaryFill}
              />
              <text
                x="50"
                y="57"
                textAnchor="middle"
                fontSize="30"
                fontWeight="700"
                fill={tones.secondaryText}
                fontFamily="JetBrains Mono, monospace"
              >
                {String(now.getHours() % 12 || 12).padStart(2, '0')}
              </text>
            </svg>
            <div className="min-w-0">
              <div className="text-[11px] opacity-80">Arrival</div>
              <div className="font-mono font-bold text-lg tabular-nums leading-tight truncate">
                {arrivalLabel}
              </div>
            </div>
          </div>

          <div className="h-8 w-px opacity-25 shrink-0" style={{ backgroundColor: tones.shapeText }} />

          <div className="text-right min-w-0">
            <div className="text-[11px] opacity-80">Exit Target</div>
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
              <div className="text-[11px] text-md-on-surface-variant">Exit Target</div>
              <div className="font-mono font-semibold text-base tabular-nums text-md-on-surface">
                {exitLabel}
              </div>
            </div>
          </div>
        </div>
      )}

      {config.showComplianceNote && (
        <div className="mt-3 pt-2.5 border-t border-md-outline-variant/40 flex items-center justify-between text-xs text-md-on-surface-variant gap-2">
          <span className="truncate">{complianceText}</span>
          {!isLeave && evaluatedToday?.isLateArrival && (
            <span className="text-md-error font-medium shrink-0">Non-compliant</span>
          )}
        </div>
      )}
    </div>
  );
}
