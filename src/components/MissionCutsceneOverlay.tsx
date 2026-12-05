import React from 'react';
import { FastForward, Film } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { MissionCutsceneState } from '../types/game';

interface MissionCutsceneOverlayProps {
  cutscene: MissionCutsceneState;
  onSkip: () => void;
}

export const MissionCutsceneOverlay: React.FC<MissionCutsceneOverlayProps> = ({
  cutscene,
  onSkip,
}) => {
  const { t } = useI18n();
  const pct = Math.max(0, Math.min(100, Math.round(cutscene.progress * 100)));

  return (
    <div
      data-mission-cutscene="true"
      className="fixed inset-0 z-35 pointer-events-none flex flex-col justify-between"
    >
      {/* Top 2.35:1 Cinema Letterbox Bar */}
      <div className="h-[11vh] min-h-[64px] bg-[#04070d]/96 border-b border-white/12 px-6 sm:px-10 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Film className="w-4 h-4 shrink-0" style={{ color: cutscene.accentColor }} />
          <span
            className="text-[11px] font-black tracking-[0.2em] uppercase truncate"
            style={{ color: cutscene.accentColor }}
          >
            {cutscene.badge}
          </span>
          <span className="text-xs text-slate-400 font-mono-num tabular-nums hidden sm:inline shrink-0">
            SHOT 0{cutscene.shotIndex + 1} / 0{Math.max(1, cutscene.totalShots)}
          </span>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="pointer-events-auto h-9 px-4 rounded-lg bg-[#090f1b] hover:bg-amber-400 hover:text-slate-950 border border-white/20 text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
        >
          <FastForward className="w-3.5 h-3.5" />
          <span>{t('mission.skip')}</span>
        </button>
      </div>

      {/* Bottom 2.35:1 Cinema Letterbox Bar */}
      <div className="h-[15vh] min-h-[106px] bg-[#04070d]/96 border-t border-white/12 px-6 sm:px-10 flex flex-col justify-center gap-1.5">
        <div className="max-w-3xl mx-auto w-full flex flex-col items-center text-center gap-1">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-black tracking-wide">
            <span style={{ color: cutscene.accentColor }}>{cutscene.title}</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-200">{cutscene.speaker}</span>
          </div>
          <p className="text-sm sm:text-base font-medium text-white tracking-wide leading-relaxed">
            {cutscene.subtitle}
          </p>
        </div>

        <div className="max-w-md mx-auto w-full h-1 bg-slate-800 rounded-full overflow-hidden mt-1">
          <div
            className="h-full transition-[width] duration-100"
            style={{
              width: `${pct}%`,
              backgroundColor: cutscene.accentColor,
            }}
          />
        </div>
      </div>
    </div>
  );
};
