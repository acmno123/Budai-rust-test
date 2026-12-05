import React, { useState } from 'react';
import {
  ArrowLeft,
  Globe,
  HardDrive,
  History,
  Monitor,
  Play,
  RotateCcw,
  Save,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
} from 'lucide-react';
import { BUDAI_LANDMARKS } from '../game/budaiWorld';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGE_OPTIONS } from '../i18n/translations';
import { GtaFeatureFlags, HudSnapshot, PlatformMode, SaveSlotId } from '../types/game';
import { ChangelogModal } from './ChangelogModal';
import { SaveSlotsPanel } from './SaveSlotsPanel';

const GTA_TOGGLE_ITEMS: Array<{ key: keyof GtaFeatureFlags; label: string; desc: string }> = [
  { key: 'trafficAi', label: '1. 交通車流 AI', desc: '路網行駛、紅燈停車、禮讓玩家後恢復行駛、碰撞損傷' },
  { key: 'pedestrianLife', label: '2. 行人與城市生氣', desc: '人行道動線、雨天撐傘快走、夜間人數減少與驚逃' },
  { key: 'wantedPolice', label: '3. 通緝與警察追緝', desc: '1–5 星警車追逐、3 星路障、4 星直升機與甩開冷卻' },
  { key: 'missions', label: '4. 街頭可重複差事', desc: '外送快遞、計程車載客、貨運運輸接單與導航' },
  { key: 'vehicleHandling', label: '5. 車種物理與車損', desc: '機車／轎車／貨車專屬加速與重心側傾、濕地打滑' },
  { key: 'spatialAudio', label: '6. 引擎轉速與都卜勒音', desc: '轉速引擎聲、警笛都卜勒、海浪／市場／雨聲環境音' },
  { key: 'visualAtmosphere', label: '7. 夜間霓虹與雨天水痕', desc: '夜間霓虹與路燈光暈、濕地反射、擋風玻璃雨滴' },
];

interface PauseModalProps {
  hud: HudSnapshot;
  authError?: string | null;
  onResume: () => void;
  onRespawn: () => void;
  onSwitchPlatform: (mode: PlatformMode) => void;
  onCycleTime: () => void;
  onToggleBloom: () => void;
  onToggleGtaFlag: (key: keyof GtaFeatureFlags, enabled: boolean) => void;
  onSaveSlot: (slotId: SaveSlotId) => void;
  onLoadSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  authError,
  onResume,
  onRespawn,
  onSwitchPlatform,
  onCycleTime,
  onToggleBloom,
  onToggleGtaFlag,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onSignInGoogle,
  onSignOutGoogle,
}) => {
  const { lang, setLang, t } = useI18n();
  const [subPanel, setSubPanel] = useState<'main' | 'saves' | 'systems'>('main');
  const [showChangelog, setShowChangelog] = useState(false);
  const isWasted = hud.phase === 'wasted';
  const isBusted = isWasted && hud.wastedReason === 'busted';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060911]/88 p-4">
      <div
        className={`w-full ${subPanel === 'main' ? 'max-w-lg' : 'max-w-xl'} bg-[#0b1220] border rounded-2xl p-6 shadow-2xl max-h-[92vh] overflow-y-auto ${
          isBusted
            ? 'border-sky-400/60'
            : isWasted
              ? 'border-rose-500/60'
              : 'border-white/15'
        }`}
      >
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <div
              className={`text-xs font-black tracking-widest uppercase ${
                isBusted ? 'text-sky-400' : isWasted ? 'text-rose-400' : 'text-amber-400'
              }`}
            >
              {isBusted
                ? t('pause.bustedKicker')
                : isWasted
                  ? t('pause.wastedKicker')
                  : t('pause.pausedKicker')}
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-1 font-display">
              {subPanel === 'saves'
                ? t('pause.titleSaves')
                : subPanel === 'systems'
                  ? t('pause.titleSystems')
                  : isBusted
                    ? t('pause.titleBusted')
                    : isWasted
                      ? t('pause.titleWasted')
                      : t('pause.titleMain')}
            </h2>
          </div>

          {!isWasted && (
            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setShowChangelog(true)}
                className="h-9 px-2.5 rounded-lg border bg-[#070b13] hover:bg-slate-800 border-amber-400/45 text-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                <span>{t('pause.updateLog')}</span>
              </button>
              <button
                type="button"
                onClick={() => setSubPanel((v) => (v === 'systems' ? 'main' : 'systems'))}
                className={`h-9 px-2.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  subPanel === 'systems'
                    ? 'bg-sky-500 border-sky-300 text-slate-950'
                    : 'bg-[#070b13] hover:bg-slate-800 border-sky-400/45 text-sky-300'
                }`}
              >
                {subPanel === 'systems' ? <ArrowLeft className="w-3.5 h-3.5" /> : <Sliders className="w-3.5 h-3.5" />}
                <span>{subPanel === 'systems' ? t('common.back') : t('pause.gtaSystems')}</span>
              </button>
              <button
                type="button"
                onClick={() => setSubPanel((v) => (v === 'saves' ? 'main' : 'saves'))}
                className={`h-9 px-2.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  subPanel === 'saves'
                    ? 'bg-slate-800 border-white/20 text-white'
                    : 'bg-[#070b13] hover:bg-slate-800 border-emerald-400/45 text-emerald-300'
                }`}
              >
                {subPanel === 'saves' ? <ArrowLeft className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />}
                <span>{subPanel === 'saves' ? t('common.back') : `${t('pause.saves')} (${hud.saveSlots.length})`}</span>
              </button>
            </div>
          )}
        </div>

        {subPanel === 'saves' && !isWasted ? (
          <div className="mt-4">
            <SaveSlotsPanel
              mode="pause"
              saveSlots={hud.saveSlots}
              cloudUser={hud.cloudUser}
              cloudSyncing={hud.cloudSyncing}
              authError={authError}
              onSaveSlot={(slotId) => onSaveSlot(slotId)}
              onLoadSlot={(slotId) => {
                setSubPanel('main');
                onLoadSlot(slotId);
              }}
              onDeleteSlot={onDeleteSlot}
              onSignInGoogle={onSignInGoogle}
              onSignOutGoogle={onSignOutGoogle}
            />
          </div>
        ) : subPanel === 'systems' && !isWasted ? (
          <div className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-300">{t('pause.systemsHeading')}</div>
              {GTA_TOGGLE_ITEMS.map((item) => {
                const enabled = hud.gtaFlags[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onToggleGtaFlag(item.key, !enabled)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                      enabled
                        ? 'bg-[#070b13] border-emerald-400/40 text-white'
                        : 'bg-[#070b13]/60 border-white/10 text-slate-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div className="text-[10px] text-slate-400 truncate">{item.desc}</div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-black ${
                        enabled
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : 'bg-slate-800 text-slate-400 border border-white/10'
                      }`}
                    >
                      {enabled ? t('common.on') : t('common.off')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-3 gap-2 bg-[#070b13] border border-white/10 rounded-xl p-3 text-center font-mono-num">
              <div>
                <div className="text-[11px] text-slate-400">{t('pause.cash')}</div>
                <div className="text-sm font-bold text-emerald-400 mt-0.5">${hud.cash.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">{t('pause.storyProgress')}</div>
                <div className="text-sm font-bold text-rose-400 mt-0.5">
                  {hud.story.chapter}/{hud.story.totalChapters}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">{t('pause.district')}</div>
                <div className="text-xs font-bold text-white mt-1 truncate">{hud.district}</div>
              </div>
            </div>

            {/* Language Switcher */}
            <div className="mt-3 flex items-center justify-between gap-2 bg-[#070b13] border border-white/10 rounded-xl px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <Globe className="w-3.5 h-3.5 text-sky-400" />
                <span>{t('common.language')}</span>
              </span>
              <div className="flex items-center gap-1">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLang(opt.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                      lang === opt.id
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#0c1424] text-slate-300 hover:text-white border border-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Landmarks quick guide */}
            <div className="mt-4">
              <div className="text-xs font-medium text-slate-400 mb-2">{t('pause.landmarksTitle')}</div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {BUDAI_LANDMARKS.slice(0, 8).map((lm) => (
                  <div
                    key={lm.id}
                    className="flex items-center gap-2 bg-[#070b13] px-2.5 py-1.5 rounded-lg border border-white/8"
                  >
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: lm.color }}
                    />
                    <span className="text-slate-200 truncate">{lm.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 3-Tier Platform Switcher */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onSwitchPlatform('desktop')}
                className={`py-2.5 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  hud.platform === 'desktop'
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-[#070b13] text-slate-300 border-white/15'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>{t('pause.desktopFps')}</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchPlatform('tablet')}
                className={`py-2.5 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  hud.platform === 'tablet'
                    ? 'bg-sky-400 text-slate-950 border-sky-300'
                    : 'bg-[#070b13] text-slate-300 border-white/15'
                }`}
              >
                <Tablet className="w-3.5 h-3.5" />
                <span>{t('pause.tabletHd')}</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchPlatform('mobile')}
                className={`py-2.5 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  hud.platform === 'mobile'
                    ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                    : 'bg-[#070b13] text-slate-300 border-white/15'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{t('pause.mobileSmooth')}</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={isWasted ? onRespawn : onResume}
                className="flex-1 min-w-[140px] h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {isWasted ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{isWasted ? t('pause.respawn') : t('pause.resume')}</span>
              </button>

              {!isWasted && (
                <button
                  type="button"
                  onClick={() => onSaveSlot('slot_1')}
                  className="h-11 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{t('pause.saveProgress')}</span>
                </button>
              )}

              {hud.platform === 'desktop' && (
                <button
                  type="button"
                  onClick={onToggleBloom}
                  className="h-11 px-3 rounded-xl bg-[#070b13] hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{hud.bloomEnabled ? t('pause.bloomOn') : t('pause.bloomDirect')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onCycleTime}
                className="h-11 px-3 rounded-xl bg-[#070b13] hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Sun className="w-4 h-4 text-amber-400" />
                <span>{t('pause.timeOfDay')}</span>
              </button>
            </div>
          </>
        )}
      </div>
      {showChangelog && <ChangelogModal onClose={() => setShowChangelog(false)} />}
    </div>
  );
};
