import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Flame } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { DrivingSurfaceKind, TransmissionMode, VehicleKind } from '../types/game';

interface VehicleDashboardGaugeProps {
  vehicleName: string;
  vehicleKind: VehicleKind | null;
  speedKmh: number;
  engineRpm: number;
  currentGear: number;
  gearMaxSpeedKmh?: number;
  revLimiterActive?: boolean;
  transmissionMode?: TransmissionMode;
  isShifting?: boolean;
  onToggleTransmission?: () => void;
  onShiftUp?: () => void;
  onShiftDown?: () => void;
  throttleInput: boolean;
  brakeInput: boolean;
  nitro: number;
  vehicleDamage: number;
  engineStalled: boolean;
  surfaceType: DrivingSurfaceKind;
  tireGrip: number;
  tireSlipIntensity: number;
  compact?: boolean;
}

const MAX_DISPLAY_RPM = 8000;
const DIAL_START_DEG = -130;
const DIAL_SPAN_DEG = 260;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const MAJOR_TICKS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const SHIFT_LED_THRESHOLDS = [0.48, 0.56, 0.63, 0.70, 0.77, 0.83, 0.88, 0.93];

export const VehicleDashboardGauge: React.FC<VehicleDashboardGaugeProps> = React.memo(({
  vehicleName,
  vehicleKind,
  speedKmh,
  engineRpm,
  currentGear,
  gearMaxSpeedKmh = 0,
  revLimiterActive = false,
  transmissionMode = 'auto',
  isShifting = false,
  onToggleTransmission,
  onShiftUp,
  onShiftDown,
  throttleInput,
  brakeInput,
  nitro,
  vehicleDamage,
  engineStalled,
  surfaceType,
  tireGrip,
  tireSlipIntensity,
  compact = false,
}) => {
  const { t, formatSurface } = useI18n();
  const dmg = Math.max(0, Math.min(1, vehicleDamage));
  const isMildDamage = dmg >= 0.4 && dmg < 0.72 && !engineStalled;
  const isSevereDamage = dmg >= 0.72 || engineStalled;
  const isBlackedOut = engineStalled || dmg >= 0.88;

  const effectiveRpmNorm = isBlackedOut
    ? 0
    : Math.max(0, Math.min(1.06, engineRpm));
  const rpmValue = Math.round(Math.min(1.0, effectiveRpmNorm) * 7600);
  const rpmDisplay = String(rpmValue).padStart(4, '0');

  const needleDeg = DIAL_START_DEG + Math.min(1.02, effectiveRpmNorm) * DIAL_SPAN_DEG;
  const activeArcEndDeg = Math.max(
    DIAL_START_DEG + 2,
    DIAL_START_DEG + Math.min(1, effectiveRpmNorm) * DIAL_SPAN_DEG
  );
  const isRedline = !isBlackedOut && (effectiveRpmNorm >= 0.84 || revLimiterActive);
  const gearLabel = engineStalled ? 'N' : currentGear === 0 ? 'R' : String(Math.max(1, currentGear));
  const durabilityPct = Math.max(0, Math.round((1 - dmg) * 100));

  const gaugeShakeClass = isSevereDamage
    ? 'budai-gauge-shake-severe'
    : isMildDamage
      ? 'budai-gauge-shake-mild'
      : '';
  const scaleFlickerClass = isBlackedOut
    ? 'opacity-15 transition-opacity duration-150'
    : isSevereDamage
      ? 'budai-gauge-flicker-out'
      : '';

  const containerBorder = isSevereDamage
    ? 'border-rose-500/65 shadow-[0_0_20px_rgba(244,63,94,0.24)]'
    : revLimiterActive && !isBlackedOut
      ? 'border-rose-400/55 shadow-[0_0_18px_rgba(244,63,94,0.18)]'
      : isMildDamage
        ? 'border-amber-400/55'
        : 'border-white/14';

  const statusText = engineStalled
    ? t('gauge.stalled')
    : dmg >= 0.88
      ? t('gauge.blackout')
      : isSevereDamage
        ? t('gauge.severe')
        : isMildDamage
          ? t('gauge.mild')
          : null;

  if (compact) {
    return (
      <div
        data-vehicle-dashboard="true"
        data-damage-tier={isBlackedOut ? 'blackout' : isSevereDamage ? 'severe' : isMildDamage ? 'mild' : 'normal'}
        className={`w-[206px] rounded-xl bg-[#060a12]/94 border ${containerBorder} px-2.5 py-2 shadow-[0_10px_28px_rgba(2,6,23,0.7)] select-none`}
      >
        <div className="grid grid-cols-8 gap-1 mb-1.5" aria-hidden="true">
          {SHIFT_LED_THRESHOLDS.map((thresh, idx) => {
            const lit = !isBlackedOut && effectiveRpmNorm >= thresh;
            const colorCls = !lit
              ? 'bg-slate-800/90'
              : idx >= 6
                ? 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.85)]'
                : idx >= 3
                  ? 'bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.7)]'
                  : 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.7)]';
            return <span key={thresh} className={`h-1 rounded-full transition-colors duration-75 ${colorCls}`} />;
          })}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className={`relative w-[78px] h-[72px] shrink-0 ${gaugeShakeClass}`}>
            <svg viewBox="0 0 100 92" className="w-full h-full overflow-visible" aria-label={t('gauge.rpmAria')}>
              <g className={scaleFlickerClass}>
                <circle cx="50" cy="52" r="42" fill="#050911" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
                <path
                  d={describeArc(50, 52, 37, DIAL_START_DEG, DIAL_START_DEG + DIAL_SPAN_DEG)}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d={describeArc(50, 52, 37, DIAL_START_DEG + DIAL_SPAN_DEG * 0.8, DIAL_START_DEG + DIAL_SPAN_DEG)}
                  fill="none"
                  stroke="#7f1d1d"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                {effectiveRpmNorm > 0.02 && (
                  <path
                    d={describeArc(50, 52, 37, DIAL_START_DEG, activeArcEndDeg)}
                    fill="none"
                    stroke={isRedline ? '#ef4444' : isSevereDamage ? '#f59e0b' : '#38bdf8'}
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                )}
                {MAJOR_TICKS.map((tick) => {
                  const ratio = tick / (MAX_DISPLAY_RPM / 1000);
                  const ang = DIAL_START_DEG + ratio * DIAL_SPAN_DEG;
                  const pOut = polarToCartesian(50, 52, 33, ang);
                  const pIn = polarToCartesian(50, 52, 27, ang);
                  return (
                    <line
                      key={tick}
                      x1={pOut.x}
                      y1={pOut.y}
                      x2={pIn.x}
                      y2={pIn.y}
                      stroke={tick >= 7 ? '#f87171' : '#94a3b8'}
                      strokeWidth={tick % 2 === 0 ? '2' : '1.2'}
                    />
                  );
                })}
                <g
                  style={{
                    transform: `rotate(${needleDeg.toFixed(1)}deg)`,
                    transformOrigin: '50px 52px',
                    transition: 'transform 55ms linear',
                  }}
                >
                  <line x1="50" y1="52" x2="50" y2="18" stroke={isRedline ? '#f87171' : '#f59e0b'} strokeWidth="2.6" strokeLinecap="round" />
                </g>
                <circle cx="50" cy="52" r="4.5" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
              </g>
            </svg>
            <div className={`absolute inset-x-0 bottom-0 text-center font-mono-num text-[10px] font-bold ${isBlackedOut ? 'text-slate-600' : 'text-slate-200'}`}>
              {rpmDisplay} <span className="text-[8px] text-slate-400">RPM</span>
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col items-end gap-1">
            <div className="flex items-center gap-1">
              {onToggleTransmission && vehicleKind !== 'scooter' && vehicleKind !== 'boat' && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={onToggleTransmission}
                  className={`px-1 py-0.5 rounded text-[8px] font-black border overflow-hidden transition-colors ${
                    transmissionMode === 'manual'
                      ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                      : 'bg-slate-900 border-white/15 text-slate-300'
                  }`}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={transmissionMode}
                      initial={{ opacity: 0, x: -7 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 7 }}
                      transition={{ type: 'spring', stiffness: 430, damping: 28 }}
                      className="inline-block"
                    >
                      {transmissionMode === 'manual' ? t('gauge.manual') : t('gauge.auto')}
                    </motion.span>
                  </AnimatePresence>
                </motion.button>
              )}
              <motion.div
                animate={{ scale: isShifting ? 1.12 : 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                className={`px-1.5 py-0.5 rounded border font-display font-mono-num text-xs font-black leading-none ${
                  isShifting ? 'ring-1 ring-sky-400' : ''
                } ${
                  isBlackedOut
                    ? 'bg-slate-950 border-slate-800 text-slate-600'
                    : isRedline
                      ? 'bg-rose-500/25 border-rose-400/75 text-rose-200'
                      : 'bg-slate-900 border-amber-400/45 text-amber-300'
                }`}
              >
                {gearLabel}
              </motion.div>
              <span className={`text-xl font-black font-display font-mono-num leading-none ${isBlackedOut ? 'text-slate-600' : 'text-white'}`}>
                {speedKmh}
              </span>
              <span className="text-[9px] font-bold text-slate-400">KM/H</span>
            </div>

            {vehicleKind !== 'boat' && gearMaxSpeedKmh > 0 && !isBlackedOut && (
              <div className="w-full flex items-center justify-between gap-1 text-[9px] font-mono-num">
                <span className={revLimiterActive ? 'text-rose-400 font-black' : 'text-slate-400'}>
                  {revLimiterActive ? t('gauge.cutOff') : `${t('gauge.gearMax')} ${gearMaxSpeedKmh}`}
                </span>
                {tireSlipIntensity >= 0.16 && (
                  <span className="text-amber-300 font-black">
                    {t('gauge.slip')} {Math.round(Math.min(1, tireSlipIntensity) * 100)}%
                  </span>
                )}
              </div>
            )}

            <AnimatePresence initial={false}>
              {transmissionMode === 'manual' && onShiftDown && onShiftUp && vehicleKind !== 'scooter' && vehicleKind !== 'boat' && (
                <motion.div
                  key="compact-manual-paddles"
                  initial={{ opacity: 0, y: -6, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 410, damping: 28 }}
                  className="w-full grid grid-cols-2 gap-1"
                >
                  <button
                    type="button"
                    onClick={onShiftDown}
                    className="h-4 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-[9px] font-black text-amber-300"
                  >
                    {t('gauge.shiftDownCompact')}
                  </button>
                  <button
                    type="button"
                    onClick={onShiftUp}
                    className="h-4 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-[9px] font-black text-sky-300"
                  >
                    {t('gauge.shiftUpCompact')}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className={`w-full grid grid-cols-2 gap-1 ${scaleFlickerClass}`}>
              <div
                className={`h-4 rounded border px-1 flex items-center justify-between text-[9px] font-bold transition-colors ${
                  throttleInput && !isBlackedOut
                    ? 'bg-emerald-500/25 border-emerald-400/75 text-emerald-200'
                    : 'bg-[#0b111c] border-white/10 text-slate-500'
                }`}
              >
                <span className="truncate">{t('gauge.throttle')}</span>
                <span className={`w-1.5 h-2 rounded-xs shrink-0 ${throttleInput && !isBlackedOut ? 'bg-emerald-400' : 'bg-slate-700'}`} />
              </div>
              <div
                className={`h-4 rounded border px-1 flex items-center justify-between text-[9px] font-bold transition-colors ${
                  brakeInput && !isBlackedOut
                    ? 'bg-rose-500/25 border-rose-400/75 text-rose-200'
                    : 'bg-[#0b111c] border-white/10 text-slate-500'
                }`}
              >
                <span className="truncate">{t('gauge.brake')}</span>
                <span className={`w-1.5 h-2 rounded-xs shrink-0 ${brakeInput && !isBlackedOut ? 'bg-rose-400' : 'bg-slate-700'}`} />
              </div>
            </div>

            <div className="w-full h-1 bg-slate-800 rounded-xs overflow-hidden">
              <div
                className={`h-full transition-[width] duration-100 ${isBlackedOut ? 'bg-slate-700' : 'bg-sky-400'}`}
                style={{ width: `${nitro}%` }}
              />
            </div>
          </div>
        </div>

        {statusText && (
          <div className="mt-1.5 pt-1 border-t border-white/10 flex items-center justify-between gap-1 text-[9px] font-bold">
            <span className={`flex items-center gap-1 truncate ${isSevereDamage ? 'text-rose-400' : 'text-amber-300'}`}>
              {isSevereDamage ? <Flame className="w-2.5 h-2.5 shrink-0" /> : <AlertTriangle className="w-2.5 h-2.5 shrink-0" />}
              <span className="truncate">{statusText}</span>
            </span>
            <span className="font-mono-num text-slate-300 shrink-0">{durabilityPct}%</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-vehicle-dashboard="true"
      data-damage-tier={isBlackedOut ? 'blackout' : isSevereDamage ? 'severe' : isMildDamage ? 'mild' : 'normal'}
      className={`w-[292px] rounded-xl bg-[#060a12]/94 border ${containerBorder} px-4 py-3 shadow-[0_14px_34px_rgba(2,6,23,0.74)] select-none`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
        <span className="text-[11px] font-bold text-slate-100 truncate font-display">{vehicleName}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          {isShifting && (
            <span className="px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400/60 text-[9px] font-black text-sky-200 leading-none">
              {t('gauge.shifting')}
            </span>
          )}
          <span className="text-[10px] font-mono-num text-slate-400">
            {t('gauge.durability')} {durabilityPct}%
          </span>
        </div>
      </div>

      {/* Sequential F1 / GT Shift Lights */}
      <div className="mt-2 grid grid-cols-8 gap-1.5" aria-hidden="true">
        {SHIFT_LED_THRESHOLDS.map((thresh, idx) => {
          const lit = !isBlackedOut && effectiveRpmNorm >= thresh;
          const colorCls = !lit
            ? 'bg-slate-800/90 border border-white/5'
            : idx >= 6
              ? 'bg-rose-500 border border-rose-300/70 shadow-[0_0_8px_rgba(244,63,94,0.85)]'
              : idx >= 3
                ? 'bg-amber-400 border border-amber-200/70 shadow-[0_0_6px_rgba(251,191,36,0.7)]'
                : 'bg-emerald-400 border border-emerald-200/70 shadow-[0_0_6px_rgba(52,211,153,0.65)]';
          return <span key={thresh} className={`h-1.5 rounded-full transition-colors duration-75 ${colorCls}`} />;
        })}
      </div>

      <div className="mt-2 flex items-center gap-3.5">
        {/* Tachometer Dial */}
        <div className={`relative w-[114px] h-[102px] shrink-0 ${gaugeShakeClass}`}>
          <svg viewBox="0 0 120 108" className="w-full h-full overflow-visible" aria-label={t('gauge.rpmAria')}>
            <g className={scaleFlickerClass}>
              <circle cx="60" cy="60" r="51" fill="#050810" stroke="rgba(255,255,255,0.07)" strokeWidth="1.2" />
              <path
                d={describeArc(60, 60, 45, DIAL_START_DEG, DIAL_START_DEG + DIAL_SPAN_DEG)}
                fill="none"
                stroke="#1e293b"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d={describeArc(60, 60, 45, DIAL_START_DEG + DIAL_SPAN_DEG * 0.8, DIAL_START_DEG + DIAL_SPAN_DEG)}
                fill="none"
                stroke="#7f1d1d"
                strokeWidth="7"
                strokeLinecap="round"
              />
              {effectiveRpmNorm > 0.02 && (
                <path
                  d={describeArc(60, 60, 45, DIAL_START_DEG, activeArcEndDeg)}
                  fill="none"
                  stroke={isRedline ? '#ef4444' : isSevereDamage ? '#f59e0b' : '#38bdf8'}
                  strokeWidth="7"
                  strokeLinecap="round"
                />
              )}

              {Array.from({ length: 17 }, (_, idx) => {
                const tickVal = idx * 0.5;
                const isMajor = idx % 2 === 0;
                const ang = DIAL_START_DEG + (tickVal / 8) * DIAL_SPAN_DEG;
                const pOut = polarToCartesian(60, 60, 40, ang);
                const pIn = polarToCartesian(60, 60, isMajor ? 32.5 : 36, ang);
                const labelPos = isMajor ? polarToCartesian(60, 60, 24.5, ang) : null;
                return (
                  <g key={tickVal}>
                    <line
                      x1={pOut.x}
                      y1={pOut.y}
                      x2={pIn.x}
                      y2={pIn.y}
                      stroke={tickVal >= 6.5 ? '#ef4444' : tickVal >= 5.5 ? '#f59e0b' : '#94a3b8'}
                      strokeWidth={isMajor ? '2' : '1'}
                    />
                    {labelPos && (
                      <text
                        x={labelPos.x}
                        y={labelPos.y + 3}
                        textAnchor="middle"
                        fill={tickVal >= 6.5 ? '#fca5a5' : '#cbd5e1'}
                        fontSize="7.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        {tickVal}
                      </text>
                    )}
                  </g>
                );
              })}

              <g
                style={{
                  transform: `rotate(${needleDeg.toFixed(1)}deg)`,
                  transformOrigin: '60px 60px',
                  transition: 'transform 55ms linear',
                }}
              >
                <polygon
                  points="58.4,62 61.6,62 60.5,19 59.5,19"
                  fill={isRedline ? '#f87171' : '#f59e0b'}
                />
              </g>
              <circle cx="60" cy="60" r="5.5" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.6" />
            </g>
          </svg>

          <div
            className={`absolute inset-x-0 bottom-0 text-center font-mono-num text-[11px] font-bold ${
              isBlackedOut ? 'text-slate-600' : isRedline ? 'text-rose-400' : 'text-sky-200'
            }`}
          >
            {rpmDisplay} <span className="text-[9px] text-slate-400">RPM</span>
          </div>
        </div>

        {/* Speed, Gear & Pedal Inputs */}
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div className="flex items-end justify-between gap-2">
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] tracking-wider text-slate-400 uppercase">{t('gauge.gear')}</span>
                {onToggleTransmission && vehicleKind !== 'scooter' && vehicleKind !== 'boat' && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={onToggleTransmission}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-black border overflow-hidden cursor-pointer transition-colors ${
                      transmissionMode === 'manual'
                        ? 'bg-amber-500/25 border-amber-400/65 text-amber-200'
                        : 'bg-[#0b1220] border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={transmissionMode}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        transition={{ type: 'spring', stiffness: 430, damping: 28 }}
                        className="inline-block"
                      >
                        {transmissionMode === 'manual' ? t('gauge.manualKey') : t('gauge.autoKey')}
                      </motion.span>
                    </AnimatePresence>
                  </motion.button>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1">
                <motion.div
                  data-gear-display="true"
                  animate={{ scale: isShifting ? 1.1 : 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center font-display font-mono-num text-xl font-black overflow-hidden ${
                    isShifting ? 'ring-2 ring-sky-400/80' : ''
                  } ${
                    isBlackedOut
                      ? 'bg-slate-950 border-slate-800 text-slate-600'
                      : isRedline
                        ? 'bg-rose-500/25 border-rose-400/80 text-rose-200'
                        : currentGear === 0
                          ? 'bg-amber-500/20 border-amber-400/65 text-amber-300'
                          : 'bg-[#0b1220] border-sky-400/45 text-white'
                  }`}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={gearLabel}
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.11 }}
                    >
                      {gearLabel}
                    </motion.span>
                  </AnimatePresence>
                </motion.div>
                <AnimatePresence initial={false}>
                  {transmissionMode === 'manual' && onShiftDown && onShiftUp && vehicleKind !== 'scooter' && vehicleKind !== 'boat' && (
                    <motion.div
                      key="desktop-manual-paddles"
                      initial={{ opacity: 0, x: -12, scale: 0.92 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 10, scale: 0.92 }}
                      transition={{ type: 'spring', stiffness: 410, damping: 28 }}
                      className="flex flex-col gap-1"
                    >
                      <button
                        type="button"
                        onClick={onShiftUp}
                        className="h-4.5 px-1.5 rounded bg-[#0b1220] hover:bg-sky-500/25 border border-[#00f0ff]/50 text-[9px] font-black text-sky-300 cursor-pointer leading-none"
                      >
                        {t('gauge.shiftUp')}
                      </button>
                      <button
                        type="button"
                        onClick={onShiftDown}
                        className="h-4.5 px-1.5 rounded bg-[#0b1220] hover:bg-amber-500/25 border border-amber-400/40 text-[9px] font-black text-amber-300 cursor-pointer leading-none"
                      >
                        {t('gauge.shiftDown')}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="text-right">
              <div
                className={`text-3xl font-black font-display font-mono-num leading-none ${
                  isBlackedOut ? 'text-slate-600' : 'text-white'
                }`}
              >
                {speedKmh}
              </div>
              <div className="flex items-center justify-end gap-1 mt-0.5">
                {revLimiterActive && !isBlackedOut && (
                  <span className="px-1 py-0.5 rounded bg-rose-500/25 border border-rose-400/75 text-[8px] font-black text-rose-200 leading-none font-mono-num">
                    {t('gauge.cutOffShort')}
                  </span>
                )}
                <span className="text-[10px] font-bold text-amber-400">KM/H</span>
              </div>
              {vehicleKind !== 'boat' && gearMaxSpeedKmh > 0 && !isBlackedOut && (
                <div className={`text-[9px] font-mono-num mt-0.5 ${revLimiterActive ? 'text-rose-300 font-black' : 'text-slate-400'}`}>
                  {gearLabel}{t('gauge.gearLimitSuffix')} {gearMaxSpeedKmh}
                </div>
              )}
            </div>
          </div>

          {/* Live Throttle / Brake Bars */}
          <div className={`space-y-1.5 ${scaleFlickerClass}`}>
            <div className="flex items-center gap-2">
              <span className="w-10 text-[10px] font-bold text-slate-300 shrink-0 truncate">{t('gauge.throttle')}</span>
              <div className="flex-1 h-2.5 rounded-xs bg-slate-900 border border-white/10 overflow-hidden p-0.5">
                <div
                  data-throttle-bar="true"
                  className={`h-full rounded-xs transition-[transform,opacity] duration-75 origin-left ${
                    throttleInput && !isBlackedOut
                      ? 'bg-emerald-400 opacity-100 scale-x-100'
                      : 'bg-emerald-700 opacity-20 scale-x-[0.06]'
                  }`}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-10 text-[10px] font-bold text-slate-300 shrink-0 truncate">{t('gauge.brake')}</span>
              <div className="flex-1 h-2.5 rounded-xs bg-slate-900 border border-white/10 overflow-hidden p-0.5">
                <div
                  data-brake-bar="true"
                  className={`h-full rounded-xs transition-[transform,opacity] duration-75 origin-left ${
                    brakeInput && !isBlackedOut
                      ? 'bg-rose-500 opacity-100 scale-x-100'
                      : 'bg-rose-900 opacity-20 scale-x-[0.06]'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Nitro & Surface Grip Strip */}
      <div className={`mt-2.5 ${scaleFlickerClass}`}>
        <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono-num mb-1">
          <span>{t('gauge.nitro')}</span>
          <span>{nitro}%</span>
        </div>
        <div className="h-1.5 bg-slate-800 rounded-xs overflow-hidden">
          <div
            className={`h-full transition-[width] duration-100 ${isBlackedOut ? 'bg-slate-600' : 'bg-sky-400'}`}
            style={{ width: `${nitro}%` }}
          />
        </div>
      </div>

      {vehicleKind !== 'boat' && (
        <div className="mt-2 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
            <span
              className={
                surfaceType === 'sand'
                  ? 'text-amber-300 font-bold'
                  : surfaceType === 'gravel'
                    ? 'text-stone-300 font-bold'
                    : 'text-slate-300'
              }
            >
              {formatSurface(surfaceType, true)}
            </span>
            <span className={tireSlipIntensity >= 0.18 ? 'text-sky-300 font-bold' : 'text-emerald-300'}>
              {tireSlipIntensity >= 0.18
                ? `${t('gauge.slip')} ${Math.round(Math.min(1, tireSlipIntensity) * 100)}% · ${t('gauge.grip')} ${Math.round(tireGrip * 100)}%`
                : `${t('gauge.grip')} ${Math.round(tireGrip * 100)}%`}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-xs bg-slate-800/90 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                tireSlipIntensity >= 0.45
                  ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.65)]'
                  : tireSlipIntensity >= 0.18
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
              }`}
              style={{
                width: `${Math.max(8, Math.round((tireSlipIntensity >= 0.18 ? Math.min(1, tireSlipIntensity) : tireGrip) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {statusText && (
        <div
          className={`mt-2 pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 text-[10px] font-bold ${
            isSevereDamage ? 'text-rose-400' : 'text-amber-300'
          }`}
        >
          <span className="flex items-center gap-1.5">
            {isSevereDamage ? <Flame className="w-3.5 h-3.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
            <span>{statusText}</span>
          </span>
          <span className="font-mono-num">{durabilityPct}%</span>
        </div>
      )}

      {vehicleKind === 'boat' && (
        <div className="mt-1.5 text-[10px] text-sky-300 font-bold">
          {t('gauge.boatHint')}
        </div>
      )}
    </div>
  );
});
VehicleDashboardGauge.displayName = 'VehicleDashboardGauge';
