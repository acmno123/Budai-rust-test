import React from 'react';
import { ChevronLeft, ChevronRight, Compass } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { DrivingSurfaceKind } from '../types/game';

interface DrivingAssistBarProps {
  active: boolean;
  intensity: number;
  compensation: number;
  driftAngleDeg: number;
  tireGrip: number;
  surfaceType: DrivingSurfaceKind;
  compact?: boolean;
}

export const DrivingAssistBar: React.FC<DrivingAssistBarProps> = React.memo(({
  active,
  intensity,
  compensation,
  driftAngleDeg,
  tireGrip,
  surfaceType,
  compact = false,
}) => {
  const { t, formatSurface } = useI18n();
  const clampedIntensity = Math.max(0, Math.min(1, intensity));
  const clampedComp = Math.max(-1, Math.min(1, compensation));
  const absDriftDeg = Math.min(89, Math.abs(driftAngleDeg));
  const isDrifting = absDriftDeg >= 6;
  const isGlowing = active && clampedIntensity > 0.025;

  // Positive compensation = counter-steering toward Left (+yaw / KeyA); Negative = Right (-yaw / KeyD)
  const assistDir: 'left' | 'right' | 'center' = !isGlowing
    ? 'center'
    : clampedComp > 0.015
      ? 'left'
      : clampedComp < -0.015
        ? 'right'
        : 'center';

  const compMagnitude = Math.max(Math.abs(clampedComp), clampedIntensity * 0.45);
  const compPct = isGlowing ? Math.min(100, Math.round(compMagnitude * 100)) : 0;
  const barHalfWidthPct = isGlowing ? Math.min(50, Math.max(5, compMagnitude * 50)) : 0;

  const glowShadow = isGlowing
    ? `0 0 ${16 + clampedIntensity * 22}px rgba(56, 189, 248, ${(0.32 + clampedIntensity * 0.38).toFixed(2)}), inset 0 0 ${10 + clampedIntensity * 14}px rgba(125, 211, 252, ${(0.14 + clampedIntensity * 0.24).toFixed(2)})`
    : '0 6px 20px rgba(2, 6, 23, 0.5)';

  return (
    <div
      data-driving-assist="true"
      data-assist-active={isGlowing ? 'true' : 'false'}
      role="status"
      aria-live="polite"
      style={{ boxShadow: glowShadow }}
      className={`pointer-events-none select-none rounded-xl border transition-[border-color,background-color,box-shadow] duration-100 ${
        compact ? 'w-[224px] sm:w-[254px] px-3 py-1.5' : 'w-[328px] px-3.5 py-2'
      } ${
        isGlowing
          ? 'bg-[#07162a]/84 border-sky-300/85'
          : isDrifting
            ? 'bg-[#07111f]/78 border-sky-400/45'
            : 'bg-[#060a12]/66 border-white/14'
      }`}
    >
      {/* Header Row: System Title + Live Status / Compensation % */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Compass
            className={`shrink-0 ${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${
              isGlowing ? 'text-sky-300' : isDrifting ? 'text-sky-400' : 'text-slate-400'
            }`}
          />
          <span
            className={`truncate font-bold tracking-wide font-display ${
              compact ? 'text-[9px]' : 'text-[10px]'
            } ${isGlowing ? 'text-sky-100' : 'text-slate-300'}`}
          >
            {compact ? t('assist.titleCompact') : t('assist.title')}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 font-mono-num tabular-nums">
          {isGlowing ? (
            <>
              <span
                className={`rounded px-1.5 py-0.5 font-black uppercase leading-none border ${
                  compact ? 'text-[8px]' : 'text-[9px]'
                } bg-sky-400/20 border-sky-300/65 text-sky-100`}
              >
                {t('assist.active')}
              </span>
              <span
                className={`font-black text-sky-200 ${
                  compact ? 'text-[10px]' : 'text-xs'
                }`}
              >
                {compPct}%
              </span>
            </>
          ) : (
            <span
              className={`font-semibold text-slate-400 ${
                compact ? 'text-[9px]' : 'text-[10px]'
              }`}
            >
              {t('assist.standby')}
            </span>
          )}
        </div>
      </div>

      {/* Center-Zero Bi-Directional Counter-Steer Compensation Track */}
      <div className={`flex items-center gap-1.5 ${compact ? 'mt-1' : 'mt-1.5'}`}>
        <div
          className={`flex items-center font-mono-num font-black transition-colors duration-75 ${
            compact ? 'text-[9px]' : 'text-[10px]'
          } ${
            assistDir === 'left'
              ? 'text-sky-200 drop-shadow-[0_0_6px_rgba(125,211,252,0.9)]'
              : 'text-slate-600'
          }`}
        >
          <ChevronLeft className={compact ? 'w-3 h-3 -mr-0.5' : 'w-3.5 h-3.5 -mr-0.5'} />
          <span>L</span>
        </div>

        <div
          className={`relative flex-1 rounded-full overflow-hidden border transition-colors duration-100 ${
            compact ? 'h-2' : 'h-2.5'
          } ${
            isGlowing
              ? 'bg-[#040e1d]/90 border-sky-300/45'
              : 'bg-slate-950/75 border-white/10'
          }`}
        >
          {/* Calibration quarter ticks */}
          <span aria-hidden="true" className="absolute left-1/4 top-0 bottom-0 w-px bg-white/10" />
          <span aria-hidden="true" className="absolute left-3/4 top-0 bottom-0 w-px bg-white/10" />

          {/* Directional Pale-Blue Luminescent Compensation Fill */}
          {barHalfWidthPct > 0 && assistDir === 'left' && (
            <div
              className="absolute top-0 bottom-0 right-1/2 rounded-l-full bg-gradient-to-l from-sky-400/95 via-sky-300 to-cyan-100 transition-[width,opacity] duration-75"
              style={{
                width: `${barHalfWidthPct.toFixed(1)}%`,
                boxShadow: '0 0 12px rgba(125, 211, 252, 0.9)',
              }}
            />
          )}
          {barHalfWidthPct > 0 && assistDir === 'right' && (
            <div
              className="absolute top-0 bottom-0 left-1/2 rounded-r-full bg-gradient-to-r from-sky-400/95 via-sky-300 to-cyan-100 transition-[width,opacity] duration-75"
              style={{
                width: `${barHalfWidthPct.toFixed(1)}%`,
                boxShadow: '0 0 12px rgba(125, 211, 252, 0.9)',
              }}
            />
          )}

          {/* Center Zero Datum Marker */}
          <span
            aria-hidden="true"
            className={`absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-0.5 transition-colors duration-100 ${
              isGlowing ? 'bg-sky-100' : 'bg-slate-400/60'
            }`}
          />
        </div>

        <div
          className={`flex items-center font-mono-num font-black transition-colors duration-75 ${
            compact ? 'text-[9px]' : 'text-[10px]'
          } ${
            assistDir === 'right'
              ? 'text-sky-200 drop-shadow-[0_0_6px_rgba(125,211,252,0.9)]'
              : 'text-slate-600'
          }`}
        >
          <span>R</span>
          <ChevronRight className={compact ? 'w-3 h-3 -ml-0.5' : 'w-3.5 h-3.5 -ml-0.5'} />
        </div>
      </div>

      {/* Telemetry Sub-row: Drift Slip Angle · Surface · Grip */}
      <div
        className={`flex items-center justify-between font-mono-num tabular-nums ${
          compact ? 'mt-1 text-[8px]' : 'mt-1.5 text-[9px]'
        }`}
      >
        <span className={isGlowing || isDrifting ? 'text-sky-200 font-bold' : 'text-slate-400'}>
          {t('assist.slipAngle')} {absDriftDeg.toFixed(1)}°
        </span>
        <span className={tireGrip < 0.72 ? 'text-amber-300' : 'text-slate-400'}>
          {formatSurface(surfaceType, !compact)} · {t('gauge.grip')} {Math.round(tireGrip * 100)}%
        </span>
      </div>
    </div>
  );
});

DrivingAssistBar.displayName = 'DrivingAssistBar';
