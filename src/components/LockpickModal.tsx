import React from 'react';
import { useI18n } from '../i18n/I18nContext';
import { LockpickState } from '../types/game';

interface LockpickModalProps {
  lockpick: LockpickState;
  onMovePick: (dir: -1 | 0 | 1) => void;
  onTryPin: () => void;
  onSmashWindow: () => void;
  onCancel: () => void;
}

export const LockpickModal: React.FC<LockpickModalProps> = ({
  lockpick,
  onMovePick,
  onTryPin,
  onSmashWindow,
  onCancel,
}) => {
  const { t } = useI18n();
  if (!lockpick.active) return null;

  const zoneLeft = Math.max(0, Math.min(100, (lockpick.targetCenter - lockpick.targetWidth * 0.55) * 100));
  const zoneWidth = Math.max(4, Math.min(100 - zoneLeft, lockpick.targetWidth * 1.1 * 100));
  const cursorLeft = Math.max(1, Math.min(99, lockpick.cursorPos * 100));
  const inSweetSpot =
    Math.abs(lockpick.cursorPos - lockpick.targetCenter) <= lockpick.targetWidth * 0.55;
  const totalPins = lockpick.pinsUnlocked.length;
  const unlockedCount = lockpick.pinsUnlocked.filter(Boolean).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050810]/85 px-4 select-none">
      <div className="w-full max-w-md rounded-2xl border border-amber-400/35 bg-[#090f1b] p-5 shadow-2xl text-slate-100">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="text-[11px] font-bold tracking-widest uppercase text-amber-400">
              {t('lockpick.kicker')}
            </div>
            <h3 className="mt-0.5 text-lg font-black text-white font-display">{lockpick.vehicleName}</h3>
            <p className="text-xs text-slate-400 tabular-nums">
              {t('lockpick.diff')}{lockpick.difficulty} · {t('lockpick.pinProgress')} {unlockedCount}/{totalPins}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-white/15 bg-[#070b13] px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            {t('lockpick.giveUp')}
          </button>
        </div>

        {/* Tumbler Pin Visualization */}
        <div className="mt-4 rounded-xl border border-white/10 bg-[#060a12] p-3.5">
          <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>{t('lockpick.tumbler')}</span>
            <span className="font-mono-num tabular-nums text-amber-300">
              {t('lockpick.tension')} {Math.max(0, Math.round(lockpick.tension))}%
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2.5 py-1">
            {lockpick.pinsUnlocked.map((unlocked, idx) => {
              const isCurrent = idx === lockpick.currentPin && !unlocked;
              return (
                <div
                  key={idx}
                  className={`flex h-16 flex-col items-center justify-end rounded-lg border p-1.5 transition-colors ${
                    unlocked
                      ? 'border-emerald-500/60 bg-emerald-950/40'
                      : isCurrent
                      ? 'border-amber-400/70 bg-amber-950/35'
                      : 'border-slate-800 bg-slate-900/70'
                  }`}
                >
                  <div
                    className={`w-3.5 rounded-t-sm transition-all duration-150 ${
                      unlocked
                        ? 'h-9 bg-emerald-400'
                        : isCurrent
                        ? 'h-6 bg-amber-400'
                        : 'h-4 bg-slate-600'
                    }`}
                  />
                  <span className="mt-1 text-[10px] font-bold text-slate-300 tabular-nums">
                    {unlocked ? t('lockpick.open') : `#${idx + 1}`}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Tension Bar */}
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-150 ${
                lockpick.tension > 45
                  ? 'bg-emerald-400'
                  : lockpick.tension > 20
                  ? 'bg-amber-400'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, lockpick.tension))}%` }}
            />
          </div>
        </div>

        {/* Interactive Sliding Pick Track */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-200">{t('lockpick.guide')}</span>
            <span
              className={`font-bold shrink-0 ${
                inSweetSpot ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              {inSweetSpot ? t('lockpick.sweetSpot') : t('lockpick.adjusting')}
            </span>
          </div>

          <div className="relative h-8 w-full overflow-hidden rounded-lg border border-white/15 bg-[#050810]">
            {/* Sweet Zone */}
            <div
              className={`absolute top-0 bottom-0 transition-colors ${
                inSweetSpot
                  ? 'bg-emerald-500/35 border-x border-emerald-400'
                  : 'bg-amber-500/25 border-x border-amber-400/70'
              }`}
              style={{ left: `${zoneLeft}%`, width: `${zoneWidth}%` }}
            />
            {/* Pick Cursor */}
            <div
              className="absolute top-0.5 bottom-0.5 w-1.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
              style={{ left: `${cursorLeft}%` }}
            />
          </div>

          {lockpick.lastFeedback !== 'none' && (
            <div
              className={`mt-2 text-center text-xs font-bold ${
                lockpick.lastFeedback === 'hit' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {lockpick.lastFeedback === 'hit' ? t('lockpick.hit') : t('lockpick.miss')}
            </div>
          )}
        </div>

        {/* Touch & Keyboard Controls for Lockpicking */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            onPointerDown={() => onMovePick(-1)}
            onPointerUp={() => onMovePick(0)}
            onPointerLeave={() => onMovePick(0)}
            onPointerCancel={() => onMovePick(0)}
            className="rounded-xl border border-white/15 bg-[#070b13] py-2.5 text-xs font-bold text-slate-100 active:bg-slate-800 cursor-pointer"
          >
            {t('lockpick.moveLeft')}
          </button>
          <button
            type="button"
            onClick={onTryPin}
            className="rounded-xl border border-amber-400/60 bg-amber-400 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 active:scale-[0.98] cursor-pointer"
          >
            {t('lockpick.tryPin')}
          </button>
          <button
            type="button"
            onPointerDown={() => onMovePick(1)}
            onPointerUp={() => onMovePick(0)}
            onPointerLeave={() => onMovePick(0)}
            onPointerCancel={() => onMovePick(0)}
            className="rounded-xl border border-white/15 bg-[#070b13] py-2.5 text-xs font-bold text-slate-100 active:bg-slate-800 cursor-pointer"
          >
            {t('lockpick.moveRight')}
          </button>
        </div>

        {/* Option B: Brute-Force Smash Window */}
        <div className="mt-4 border-t border-white/10 pt-3.5">
          <button
            type="button"
            onClick={onSmashWindow}
            className="flex w-full items-center justify-between rounded-xl border border-rose-500/60 bg-rose-600/20 px-4 py-2.5 text-left transition hover:bg-rose-600/30 active:scale-[0.99] cursor-pointer"
          >
            <div>
              <div className="text-sm font-black text-rose-300">{t('lockpick.smashTitle')}</div>
              <div className="text-[11px] text-rose-200/80">{t('lockpick.smashDesc')}</div>
            </div>
            <span className="rounded-md bg-rose-500 px-2.5 py-1 text-xs font-black text-white shrink-0">
              {t('lockpick.smashBtn')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
