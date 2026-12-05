import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import { useWeatherDialogueLine } from '../hooks/useWeatherDialogueLine';
import {
  Box,
  Briefcase,
  Camera,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Cloud,
  CloudFog,
  CloudLightning,
  Crosshair,
  Disc3,
  Flashlight,
  Map as MapIcon,
  Pause,
  Radio,
  Save,
  Siren,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { RepeatableJobId, WEAPON_CATALOG } from '../game/gtaSystems';
import { HudSnapshot, PlayerToolId, WeaponId, WeatherState } from '../types/game';
import { DrivingAssistBar } from './DrivingAssistBar';
import { RadarMinimap } from './RadarMinimap';
import { VehicleDashboardGauge } from './VehicleDashboardGauge';

const WEATHER_ICON: Record<WeatherState, React.FC<{ className?: string }>> = {
  clear: Sun,
  overcast: Cloud,
  thunderstorm: CloudLightning,
  haze: CloudFog,
};

interface DesktopHudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onOpenMap: () => void;
  onSwitchToTablet: () => void;
  onSwitchProtagonist: () => void;
  onCycleTime: () => void;
  onCycleCamera: () => void;
  onToggleTransmission?: () => void;
  onShiftUp?: () => void;
  onShiftDown?: () => void;
  onToggleMute: () => void;
  onCycleRadio: () => void;
  onOpenActionWheel: () => void;
  onOpenMultiplayer: () => void;
  onToggleBloom: () => void;
  onUseCamera: () => void;
  onOpenLivePartner: () => void;
  onOpenWorkshop: () => void;
  onOpenAaaShowcase: () => void;
  onCycleWeather: () => void;
  onQuickSave: () => void;
  onStartJob: (id: RepeatableJobId) => void;
  onCancelMission: () => void;
  onSelectWeapon?: (weapon: WeaponId) => void;
}

const TOOL_LABELS: Record<'zh-TW' | 'en' | 'ja', Record<PlayerToolId, string>> = {
  'zh-TW': {
    unarmed: '徒手',
    flashlight: '強光手電筒',
    camera: '海岸相機',
    lockpick_kit: '萬能撬鎖組',
    oyster_meal: '鮮蚵便當',
  },
  en: {
    unarmed: 'Unarmed',
    flashlight: 'Tactical Light',
    camera: 'Coastal Camera',
    lockpick_kit: 'Lockpick Kit',
    oyster_meal: 'Oyster Meal',
  },
  ja: {
    unarmed: '素手',
    flashlight: 'ライト',
    camera: 'カメラ',
    lockpick_kit: 'ピッキング組',
    oyster_meal: '牡蠣弁当',
  },
};

export const DesktopHud: React.FC<DesktopHudProps> = ({
  hud,
  onPause,
  onOpenMap,
  onSwitchToTablet,
  onSwitchProtagonist,
  onCycleTime,
  onCycleCamera,
  onToggleTransmission,
  onShiftUp,
  onShiftDown,
  onToggleMute,
  onCycleRadio,
  onOpenActionWheel,
  onOpenMultiplayer,
  onToggleBloom,
  onUseCamera,
  onOpenLivePartner,
  onOpenWorkshop,
  onOpenAaaShowcase,
  onCycleWeather,
  onQuickSave,
  onStartJob,
  onCancelMission,
  onSelectWeapon,
}) => {
  const { lang, t, formatSurface, formatWeather, formatRadio, formatHero, formatCardinals } = useI18n();
  // 操作鍵預設收起，需要時再展開
  const [dockCollapsed, setDockCollapsed] = useState(true);
  // 右上角快捷按鈕預設收起，只留下快捷鍵切換
  const [quickOpen, setQuickOpen] = useState(false);
  const [jobsOpen, setJobsOpen] = useState(false);
  const storyLine = useWeatherDialogueLine(hud.story.activeDialogue, hud.weather);
  const WeatherIcon = WEATHER_ICON[hud.weather] ?? Sun;

  const toolLabelMap = TOOL_LABELS[lang];

  const navTarget = hud.mission.active
    ? { x: hud.mission.targetX, z: hud.mission.targetZ, color: '#facc15', label: hud.mission.title }
    : hud.gpsTarget
      ? { x: hud.gpsTarget.x, z: hud.gpsTarget.z, color: '#38bdf8', label: hud.gpsTarget.name }
      : !hud.story.completed
        ? { x: hud.story.targetX, z: hud.story.targetZ, color: '#f43f5e', label: hud.story.chapterTitle }
        : null;

  const yawToCompassDeg = (yawRad: number) => {
    const raw = (Math.atan2(Math.sin(yawRad), Math.cos(yawRad)) * 180) / Math.PI;
    return ((Math.round(raw) % 360) + 360) % 360;
  };
  const camCompassDeg = yawToCompassDeg(hud.camYaw);
  const camCardinal = formatCardinals(camCompassDeg);
  const navDistM = navTarget ? Math.round(Math.hypot(navTarget.x - hud.playerX, navTarget.z - hud.playerZ)) : 0;
  const navBearingDeg = navTarget
    ? yawToCompassDeg(Math.atan2(navTarget.x - hud.playerX, navTarget.z - hud.playerZ))
    : 0;
  const navCardinal = formatCardinals(navBearingDeg);
  const navEtaSec = navTarget ? Math.max(1, Math.round(navDistM / 22)) : 0;
  const isFirstPersonFoot = !hud.inVehicle && hud.cameraMode === 'cockpit';
  const isFirstPersonCar = hud.inVehicle && hud.cameraMode === 'cockpit';

  const activeWeaponId = hud.weapons.activeWeapon;
  const activeWeaponSpec = activeWeaponId !== 'none' ? WEAPON_CATALOG[activeWeaponId] : null;
  const activeAmmo = activeWeaponId !== 'none' ? hud.weapons.ammo[activeWeaponId] : 0;
  const weatherLocalized = formatWeather(hud.weather, hud.weatherLabel);
  const heroLabel = formatHero(hud.protagonist, false);
  const hudSpring = { type: 'spring' as const, stiffness: 380, damping: 28, mass: 0.78 };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-5">
      {isFirstPersonFoot && !activeWeaponSpec && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
        >
          <span className="block w-1.5 h-1.5 rounded-full bg-white/85 ring-2 ring-slate-950/70 shadow" />
        </div>
      )}
      {(isFirstPersonFoot || isFirstPersonCar) && (
        <div
          data-firstperson-compass="true"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none bg-[#070b13]/92 border border-sky-400/35 px-3.5 py-1 rounded-lg shadow-lg flex items-center gap-2.5 text-[11px] font-mono-num tabular-nums"
        >
          <span className="font-bold text-sky-300">
            {isFirstPersonCar ? t('hud.cockpit') : t('hud.firstPerson')}
          </span>
          <span className="text-white/25">|</span>
          <span className="font-black text-white">
            {camCardinal} {String(camCompassDeg).padStart(3, '0')}°
          </span>
          {navTarget && (
            <>
              <span className="text-white/25">|</span>
              <span style={{ color: navTarget.color }} className="font-bold truncate max-w-[180px]">
                {t('hud.targetLabel')} {navCardinal} · {navDistM}m
              </span>
            </>
          )}
        </div>
      )}
      {!hud.inVehicle && activeWeaponSpec && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
        >
          <div className="relative w-6 h-6 flex items-center justify-center">
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-0.5 bg-white/85 shadow" />
            <span className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-0.5 bg-white/85 shadow" />
            <span className="absolute top-0 left-1/2 -translate-x-1/2 w-0.5 h-1.5 bg-white/85 shadow" />
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0.5 h-1.5 bg-white/85 shadow" />
            <span className="w-1 h-1 rounded-full bg-orange-400" />
          </div>
        </div>
      )}
      {hud.hitFlash > 0 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-30 pointer-events-none"
          style={{
            background: `radial-gradient(circle at center, transparent 48%, rgba(185, 28, 28, ${Math.min(
              0.68,
              hud.hitFlash * 0.65
            )}) 100%)`,
          }}
        />
      )}
      {/* Top Row: District + Story/Mission Tracker (Left) + Wanted/Cash/Controls (Right) */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: District, Storyline & Side Mission Status */}
        <div className="flex flex-col gap-2 max-w-sm">
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={hudSpring}
            className="bg-[#060a12]/92 border border-white/14 border-l-2 border-l-amber-400 shadow-[0_12px_30px_rgba(2,6,23,0.68)] px-4 py-2.5 rounded-xl"
          >
            <div className="flex items-center justify-between gap-3 text-[11px] font-mono-num tabular-nums">
              <span className="text-amber-300 font-bold tracking-wider truncate">
                {t('hud.worldTag')}
              </span>
              <span className="text-rose-300 font-bold shrink-0">
                {heroLabel} · {`${String(Math.floor(hud.worldHour)).padStart(2, '0')}:${String(
                  Math.floor((hud.worldHour % 1) * 60)
                ).padStart(2, '0')}`}
              </span>
            </div>
            <div className="text-lg font-black text-white tracking-tight mt-0.5 font-display">
              {hud.district}
            </div>
            <div className="text-xs text-slate-300 mt-1 flex items-center gap-2 flex-wrap font-mono-num tabular-nums">
              {hud.packagesFound > 0 && (
                <>
                  <span>{t('hud.packages')} {hud.packagesFound}/{hud.packagesTotal}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                </>
              )}
              {(hud.saltBags > 0 || hud.saltDryingActive) && (
                <>
                  <span className="text-amber-200">{t('hud.salt')} {hud.saltBags} {t('hud.bags')}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                </>
              )}
              {(hud.salvageFound > 0 || hud.vehicleKind === 'boat') && (
                <>
                  <span className="text-sky-300">{t('hud.salvage')} {hud.salvageFound}/{hud.salvageTotal}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                </>
              )}
              {hud.speedTrapsCleared > 0 && (
                <>
                  <span className="text-amber-300">{t('hud.speedTraps')} {hud.speedTrapsCleared}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                </>
              )}
              <span className="text-sky-300">{t('hud.equipped')}: {toolLabelMap[hud.activeTool]}</span>
            </div>
            {hud.gpsTarget && (
              <div className="text-[11px] text-sky-400 mt-1 truncate font-mono-num">
                {t('hud.gpsTarget')}: {hud.gpsTarget.name} · {navCardinal} {navDistM}m
              </div>
            )}
          </motion.div>

          <AnimatePresence>
            {hud.saltDryingActive && (
              <motion.div
                key="salt-drying-card"
                initial={{ opacity: 0, x: -16, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -16, scale: 0.96 }}
                transition={hudSpring}
                className="bg-[#0a1320]/96 border border-sky-400/50 px-4 py-2 rounded-lg"
              >
                <div className="flex items-center justify-between gap-3 text-xs font-bold">
                  <span className="text-sky-300">{t('hud.saltDrying')}</span>
                  <span className="text-white font-mono-num tabular-nums">{hud.saltDryingSecondsLeft}s</span>
                </div>
                <div className="mt-1.5 h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-amber-300 transition-[width] duration-150"
                    style={{ width: `${Math.round(hud.saltDryingProgress * 100)}%` }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false}>
            {hud.mission.active ? (
              <motion.div
                key="active-mission-card"
                initial={{ opacity: 0, x: -18, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -14, scale: 0.97 }}
                transition={hudSpring}
                className="pointer-events-auto bg-[#0b111c]/96 border border-amber-400/55 px-4 py-2.5 rounded-xl shadow-xl"
              >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-black text-amber-400">{t('hud.jobPrefix')}: {hud.mission.title}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white font-mono-num tabular-nums">
                    {Math.max(0, Math.ceil(hud.mission.timeLeft))}s
                  </span>
                  <button
                    type="button"
                    onClick={onCancelMission}
                    title={t('hud.cancelMission')}
                    className="p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-200 mt-1 leading-relaxed">{hud.mission.objective}</p>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-mono-num tabular-nums text-amber-200/90 border-t border-white/10 pt-1">
                <span>{t('hud.bearing')} {navCardinal} · {t('hud.distance')} {navDistM}m</span>
                <span className="text-slate-400">{t('hud.eta')} ~{navEtaSec}s</span>
              </div>
              {hud.missionTask && hud.missionTask.kind !== 'waypoint' && (
                <div
                  className={`mt-2 rounded-md border px-2.5 py-1.5 ${
                    hud.missionTask.inZone
                      ? 'border-amber-300/70 bg-amber-500/15'
                      : 'border-white/10 bg-black/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className={hud.missionTask.inZone ? 'text-amber-300' : 'text-slate-300'}>
                      {hud.missionTask.inZone ? `● ${t('hud.inZone')}: ${hud.missionTask.holdKeyLabel}` : `${t('hud.stepLabel')}: ${hud.missionTask.holdKeyLabel}`}
                    </span>
                    {hud.missionTask.progress > 0 && (
                      <span className="font-mono-num text-emerald-300">
                        {Math.round(hud.missionTask.progress * 100)}%
                      </span>
                    )}
                  </div>
                  {(hud.missionTask.inZone || hud.missionTask.progress > 0) &&
                    (hud.missionTask.kind === 'cargo_load' ||
                      hud.missionTask.kind === 'cargo_unload' ||
                      hud.missionTask.kind === 'decrypt_signal') && (
                      <div className="mt-1.5 h-1.5 w-full rounded-sm bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-[width] duration-75"
                          style={{ width: `${Math.round(hud.missionTask.progress * 100)}%` }}
                        />
                      </div>
                    )}
                </div>
              )}
            </motion.div>
          ) : !hud.story.completed ? (
            <motion.div
              key="story-objective-card"
              initial={{ opacity: 0, x: -18, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -14, scale: 0.97 }}
              transition={hudSpring}
              className="bg-[#070b13]/95 border border-rose-400/40 px-4 py-2 rounded-xl shadow-lg"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-black text-rose-300">
                <span>{t('hud.storyPrefix')} {hud.story.chapter}/{hud.story.totalChapters} · {hud.story.chapterTitle}</span>
                <span className="font-mono-num tabular-nums text-white shrink-0">{navDistM}m ({navCardinal})</span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5 leading-snug line-clamp-2">
                {hud.story.objective}
              </p>
            </motion.div>
          ) : null}
          </AnimatePresence>
        </div>

        {/* Top-Right: Streamlined Command Dock + Unified Cash/Wanted Strip */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto relative flex items-center justify-end gap-1.5 flex-wrap">
            <button
              data-save-btn="true"
              onClick={onQuickSave}
              title={t('hud.saveF5')}
              className="h-10 px-3 rounded-lg bg-[#060a12]/94 hover:bg-slate-800 border border-emerald-400/45 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 text-emerald-400" />
              <span>{hud.cloudSyncing ? t('hud.syncing') : t('hud.saveF5')}</span>
            </button>

            <button
              data-workshop-btn="true"
              onClick={onOpenWorkshop}
              title={t('hud.workshopB')}
              className="h-10 px-3 rounded-lg bg-[#060a12]/94 hover:bg-slate-800 border border-amber-400/45 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('hud.workshopB')}</span>
            </button>

            <button
              data-aaa-btn="true"
              onClick={onOpenAaaShowcase}
              title={t('hud.aaaU')}
              className="h-10 px-3 rounded-lg bg-[#060a12]/94 hover:bg-slate-800 border border-cyan-400/45 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Box className="w-3.5 h-3.5 text-cyan-400" />
              <span>{t('hud.aaaU')}</span>
            </button>

            <button
              data-camera-btn="true"
              onClick={onCycleCamera}
              title={t('hud.cameraC')}
              className={`h-10 px-3 rounded-lg bg-[#060a12]/94 hover:bg-slate-800 border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                hud.cameraMode === 'cockpit'
                  ? 'border-sky-400/60 text-sky-200'
                  : 'border-white/15 text-slate-200'
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-sky-400" />
              <span>
                {hud.cameraMode === 'cockpit'
                  ? hud.inVehicle
                    ? t('hud.cockpitC')
                    : t('hud.firstPersonC')
                  : t('hud.cameraC')}
              </span>
            </button>

            <button
              data-weather-btn="true"
              onClick={onCycleWeather}
              title={weatherLocalized}
              className={`h-10 px-3 rounded-lg bg-[#060a12]/94 hover:bg-slate-800 border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                hud.weather === 'thunderstorm'
                  ? 'border-sky-400/60 text-sky-200'
                  : hud.weather === 'haze'
                    ? 'border-amber-300/45 text-amber-100'
                    : 'border-white/15 text-slate-200'
              }`}
            >
              <WeatherIcon className="w-3.5 h-3.5 text-sky-400" />
              <span>
                {hud.weatherTransitioning && hud.weatherNextLabel
                  ? `${weatherLocalized} → ${hud.weatherNextLabel}`
                  : weatherLocalized}
              </span>
              <span
                className={`text-[10px] font-mono-num tabular-nums border-l border-white/15 pl-1.5 ${
                  hud.tireSlipIntensity >= 0.2
                    ? 'text-sky-300 font-bold'
                    : hud.surfaceType === 'sand'
                      ? 'text-amber-300'
                      : hud.surfaceType === 'gravel'
                        ? 'text-stone-300'
                        : 'text-slate-400'
                }`}
              >
                {formatSurface(hud.surfaceType)} · {t('gauge.grip')} {Math.round(hud.tireGrip * 100)}%
              </span>
            </button>

            <button
              data-mp-btn="true"
              onClick={onOpenMultiplayer}
              title={t('hud.mpLobbyL')}
              className={`h-10 px-3 rounded-lg bg-[#060a12]/94 hover:bg-slate-800 border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                hud.mpConnected
                  ? 'border-emerald-400/55 text-emerald-200'
                  : 'border-white/15 text-slate-200'
              }`}
            >
              {hud.mpConnected ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>
                {hud.mpConnected
                  ? `${t('hud.mpJoined')} ${hud.mpRoom} (${hud.mpPlayers.length + 1})`
                  : t('hud.mpLobbyL')}
              </span>
            </button>

            {hud.gtaFlags.missions && !hud.mission.active && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setQuickOpen(false);
                    setJobsOpen((v) => !v);
                  }}
                  className="h-10 px-3 rounded-lg bg-[#060a12]/94 hover:bg-slate-800 border border-[#ff2e93]/55 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <ClipboardList className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('hud.jobsBtn')}</span>
                </button>
                <AnimatePresence>
                  {jobsOpen && (
                    <motion.div
                      key="desktop-jobs-menu"
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.96 }}
                      transition={hudSpring}
                      className="absolute right-0 top-12 z-30 w-64 rounded-xl bg-[#060a12]/98 border border-white/15 shadow-2xl p-2 space-y-1"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setJobsOpen(false);
                          onStartJob('delivery_loop');
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/10 text-xs cursor-pointer"
                      >
                        <div className="font-bold text-amber-300">{t('hud.job.delivery')}</div>
                        <div className="text-[10px] text-slate-400">{t('hud.job.deliveryDesc')}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setJobsOpen(false);
                          onStartJob('taxi_fare');
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/10 text-xs cursor-pointer"
                      >
                        <div className="font-bold text-sky-300">{t('hud.job.taxi')}</div>
                        <div className="text-[10px] text-slate-400">{t('hud.job.taxiDesc')}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setJobsOpen(false);
                          onStartJob('freight_haul');
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/10 text-xs cursor-pointer"
                      >
                        <div className="font-bold text-emerald-300">{t('hud.job.freight')}</div>
                        <div className="text-[10px] text-slate-400">{t('hud.job.freightDesc')}</div>
                      </button>
                      <div className="border-t border-white/10 my-1 pt-1 text-[10px] font-black text-rose-300 px-2.5">
                        {t('hud.job.countyTitle')}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setJobsOpen(false);
                          onStartJob('dongshi_heist');
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/10 text-xs cursor-pointer"
                      >
                        <div className="font-bold text-rose-300">{t('hud.job.dongshi')}</div>
                        <div className="text-[10px] text-slate-400">{t('hud.job.dongshiDesc')}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setJobsOpen(false);
                          onStartJob('thsr_intercept');
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/10 text-xs cursor-pointer"
                      >
                        <div className="font-bold text-violet-300">{t('hud.job.thsr')}</div>
                        <div className="text-[10px] text-slate-400">{t('hud.job.thsrDesc')}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setJobsOpen(false);
                          onStartJob('alishan_convoy');
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/10 text-xs cursor-pointer"
                      >
                        <div className="font-bold text-amber-200">{t('hud.job.alishan')}</div>
                        <div className="text-[10px] text-slate-400">{t('hud.job.alishanDesc')}</div>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <button
              onClick={() => {
                setJobsOpen(false);
                setQuickOpen((v) => !v);
              }}
              className="h-10 px-3 rounded-lg bg-[#060a12]/94 hover:bg-slate-800 border border-white/16 text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              {quickOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{t('hud.quickToggle')}</span>
            </button>

            <AnimatePresence>
              {quickOpen && (
                <motion.div
                  key="desktop-quick-drawer"
                  initial={{ opacity: 0, y: -10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.96 }}
                  transition={hudSpring}
                  className="absolute right-0 top-12 z-30 w-[320px] rounded-xl bg-[#060a12]/97 border border-white/16 shadow-2xl p-2 grid grid-cols-2 gap-1.5"
                >
                  <button
                    onClick={() => {
                      setQuickOpen(false);
                      onOpenActionWheel();
                    }}
                    className="h-10 px-3 rounded-lg bg-[#0b1220] hover:bg-slate-800 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Briefcase className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="truncate">{t('hud.actionWheel')}</span>
                  </button>

                  <button
                    onClick={() => {
                      setQuickOpen(false);
                      onOpenMap();
                    }}
                    className="h-10 px-3 rounded-lg bg-[#0b1220] hover:bg-slate-800 border border-white/14 text-slate-100 text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <MapIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{t('hud.map')} (M)</span>
                  </button>

                  {hud.activeTool === 'camera' && (
                    <button
                      onClick={() => {
                        setQuickOpen(false);
                        onUseCamera();
                      }}
                      className="col-span-2 h-10 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Camera className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('hud.photoBonus')}</span>
                    </button>
                  )}

                  <button
                    onClick={onCycleRadio}
                    className={`h-10 px-3 rounded-lg bg-[#0b1220] hover:bg-slate-800 border text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                      hud.radioStation !== 'off' && hud.bgmEnabled
                        ? 'border-amber-400/45 text-amber-200'
                        : 'border-white/14 text-slate-400'
                    }`}
                  >
                    <Disc3 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{formatRadio(hud.radioStation)}</span>
                  </button>

                  <button
                    onClick={() => {
                      setQuickOpen(false);
                      onOpenLivePartner();
                    }}
                    className="h-10 px-3 rounded-lg bg-[#0b1220] hover:bg-slate-800 border border-[#00f0ff]/50 text-sky-200 text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Radio className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="truncate">{t('hud.radioPartner')}</span>
                  </button>

                  <button
                    onClick={() => {
                      setQuickOpen(false);
                      onSwitchProtagonist();
                    }}
                    className="h-10 px-3 rounded-lg bg-[#0b1220] hover:bg-slate-800 border border-rose-400/35 text-rose-200 text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="truncate">{hud.protagonist === 'ahhai' ? t('hud.switchToLanV') : t('hud.switchToHaiV')}</span>
                  </button>

                  <button
                    onClick={onCycleTime}
                    className="h-10 px-3 rounded-lg bg-[#0b1220] hover:bg-slate-800 border border-white/14 text-slate-200 text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap font-mono-num"
                  >
                    <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">
                      {`${String(Math.floor(hud.worldHour)).padStart(2, '0')}:${String(
                        Math.floor((hud.worldHour % 1) * 60)
                      ).padStart(2, '0')}`} · {t('pause.timeOfDay')}
                    </span>
                  </button>

                  <button
                    onClick={onToggleBloom}
                    className={`h-10 px-3 rounded-lg bg-[#0b1220] hover:bg-slate-800 border text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                      hud.bloomEnabled
                        ? 'border-amber-400/45 text-amber-200'
                        : 'border-emerald-400/40 text-emerald-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{hud.bloomEnabled ? t('hud.bloomOn') : t('hud.bloomOff')}</span>
                  </button>

                  <button
                    onClick={onToggleMute}
                    className="h-10 px-3 rounded-lg bg-[#0b1220] hover:bg-slate-800 border border-white/14 text-slate-200 text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    {hud.isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400 shrink-0" /> : <Volume2 className="w-3.5 h-3.5 shrink-0" />}
                    <span className="truncate">{hud.isMuted ? t('mobile.menuUnmute') : t('mobile.menuMute')}</span>
                  </button>

                  <button
                    onClick={onSwitchToTablet}
                    className="h-10 px-3 rounded-lg bg-[#0b1220] hover:bg-slate-800 border border-white/14 text-emerald-300 text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Smartphone className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t('pause.tabletHd')}</span>
                  </button>

                  <button
                    onClick={() => {
                      setQuickOpen(false);
                      onPause();
                    }}
                    className="h-10 px-3 rounded-lg bg-[#0b1220] hover:bg-slate-800 border border-white/14 text-slate-200 text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Pause className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Esc · {t('pause.resume')}</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <motion.div
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={hudSpring}
            className="bg-[#060a12]/94 border border-white/14 shadow-[0_10px_28px_rgba(2,6,23,0.68)] px-4 py-2 rounded-xl flex items-center gap-3.5"
          >
            <div
              className={`flex items-center gap-1 pr-3 border-r border-white/12 ${
                hud.wantedLevel > 0 ? 'opacity-100' : 'opacity-65'
              }`}
            >
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`w-4 h-4 ${
                    s <= hud.wantedLevel
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-600'
                  }`}
                />
              ))}
            </div>
            {hud.flashlightOn && (
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1">
                <Flashlight className="w-3.5 h-3.5" />
                <span>{t('hud.flashlightOn')}</span>
              </span>
            )}
            <div className="text-right">
              <div className="text-2xl font-bold text-emerald-400 font-display font-mono-num tabular-nums tracking-wider leading-none">
                ${hud.cash.toLocaleString()}
              </div>
              {hud.saltBags > 0 && (
                <div className="text-[10px] text-slate-300 font-mono-num tabular-nums mt-0.5">
                  {t('hud.saltPriceHint').replace('{count}', String(hud.saltBags))}
                </div>
              )}
            </div>
          </motion.div>

          <AnimatePresence>
          {(hud.wantedLevel > 0 || hud.policeAlert.threat > 0) && (
            <motion.div
              key="desktop-police-threat"
              initial={{ opacity: 0, x: 20, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 18, scale: 0.96 }}
              transition={hudSpring}
              data-police-threat="true"
              className={`w-[260px] rounded-lg border px-3.5 py-2.5 shadow-xl bg-[#070b13]/95 ${
                hud.policeAlert.mode === 'pursuing'
                  ? 'border-rose-500/65'
                  : hud.policeAlert.mode === 'searching'
                    ? 'border-amber-400/55'
                    : 'border-sky-400/45'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Siren
                    className={`w-3.5 h-3.5 ${
                      hud.policeAlert.mode === 'pursuing'
                        ? 'text-rose-400'
                        : hud.policeAlert.mode === 'searching'
                          ? 'text-amber-300'
                          : 'text-sky-300'
                    }`}
                  />
                  <span className="text-[11px] font-bold tracking-wide text-slate-200">
                    {t('hud.policeThreat')}
                  </span>
                </div>
                <span
                  className={`text-sm font-black font-mono-num tabular-nums ${
                    hud.policeAlert.threat >= 70
                      ? 'text-rose-400'
                      : hud.policeAlert.threat >= 35
                        ? 'text-amber-300'
                        : 'text-sky-300'
                  }`}
                >
                  {Math.round(hud.policeAlert.threat)}%
                </span>
              </div>

              <div className="mt-1.5 h-1.5 w-full rounded-sm bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-150 ${
                    hud.policeAlert.mode === 'pursuing'
                      ? 'bg-rose-500'
                      : hud.policeAlert.mode === 'searching'
                        ? 'bg-amber-400'
                        : 'bg-sky-400'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, hud.policeAlert.threat))}%` }}
                />
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[10px]">
                <span
                  className={`font-bold ${
                    hud.policeAlert.mode === 'pursuing'
                      ? 'text-rose-300'
                      : hud.policeAlert.mode === 'searching'
                        ? 'text-amber-200'
                        : 'text-sky-200'
                  }`}
                >
                  {hud.policeAlert.mode === 'pursuing'
                    ? t('hud.policePursuing')
                    : hud.policeAlert.mode === 'searching'
                      ? t('hud.policeSearching')
                      : t('hud.policeCooling')}
                </span>
                {hud.policeAlert.activeUnits > 0 && (
                  <span className="font-mono-num text-slate-400">
                    {hud.policeAlert.activeUnits} {t('hud.policeUnits')}
                  </span>
                )}
              </div>

              {!hud.policeAlert.inSight && hud.wantedLevel > 0 && (
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-[9px] text-slate-400 whitespace-nowrap">{t('hud.starCooldown')}</span>
                  <div className="flex-1 h-1 rounded-sm bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-[width] duration-150"
                      style={{
                        width: `${Math.min(100, Math.max(0, hud.policeAlert.cooldownRatio * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </motion.div>
          )}
          </AnimatePresence>
        </div>
      </div>

      {/* Center-Top Floating Toast / Proximity Prompts */}
      <div className="fixed top-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
        <AnimatePresence>
          {hud.skyZoomActive && (
            <motion.div
              key="sky-zoom-banner"
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={hudSpring}
              className="bg-[#070b13]/95 border border-rose-400/60 text-rose-200 text-xs font-black tracking-widest uppercase px-4 py-1.5 rounded-lg shadow-lg"
            >
              {t('hud.skySwitchBanner')} · {heroLabel}
            </motion.div>
          )}
          {hud.toastMessage && (
            <motion.div
              key={hud.toastMessage}
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={hudSpring}
              className="bg-[#070b13]/95 border border-amber-400/40 text-slate-100 text-sm font-medium px-5 py-2 rounded-lg shadow-lg"
            >
              {hud.toastMessage}
            </motion.div>
          )}
          {(hud.nearVehiclePrompt || hud.nearActionPrompt) && (
            <motion.div
              key="near-prompt-banner"
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={hudSpring}
              className="bg-[#091525]/96 border border-sky-400/60 text-sky-100 text-sm font-bold px-5 py-2 rounded-lg shadow-lg"
            >
              {hud.nearActionPrompt || hud.nearVehiclePrompt}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* GTA 6 Radio / Story Dialogue Banner above controls */}
      <AnimatePresence>
        {hud.story.activeDialogue && (
          <motion.div
            key="desktop-story-dialogue"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={hudSpring}
            className={`fixed ${
              hud.inVehicle && hud.vehicleKind !== 'boat' ? 'bottom-40' : 'bottom-24'
            } left-1/2 -translate-x-1/2 max-w-xl w-[92%] bg-[#070b13]/96 border border-white/18 rounded-xl px-5 py-3 shadow-2xl pointer-events-none`}
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              <Radio className="w-3.5 h-3.5" style={{ color: hud.story.activeDialogue.accentColor }} />
              <span style={{ color: hud.story.activeDialogue.accentColor }}>
                {hud.story.activeDialogue.speaker}
              </span>
              <span className="text-slate-400 font-normal">· {hud.story.activeDialogue.role}</span>
            </div>
            <p className="text-sm text-white mt-1 leading-relaxed">
              「{storyLine}」
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Row: Radar Minimap (Left) + Collapsible Controls Dock (Center) + Speedometer (Right) */}
      <div className="flex items-end justify-between gap-4">
        <RadarMinimap
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          playerYaw={hud.playerYaw}
          camYaw={hud.camYaw}
          blips={hud.blips}
          size={156}
          health={hud.health}
          armor={hud.armor}
          navTarget={navTarget}
          onOpenMap={onOpenMap}
        />

        {/* Bottom-Center: Driving Assist Status Bar + Collapsible Desktop Keyboard Guide */}
        <div className="pointer-events-auto flex flex-col items-center gap-2">
          <AnimatePresence>
            {hud.inVehicle && hud.vehicleKind !== 'boat' && (
              <motion.div
                key="desktop-driving-assist-bar"
                initial={{ opacity: 0, y: 10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={hudSpring}
              >
                <DrivingAssistBar
                  active={hud.counterSteerActive}
                  intensity={hud.counterSteerIntensity}
                  compensation={hud.counterSteerCompensation}
                  driftAngleDeg={hud.driftAngleDeg}
                  tireGrip={hud.tireGrip}
                  surfaceType={hud.surfaceType}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col items-center">
            <button
              onClick={() => setDockCollapsed((v) => !v)}
              className="px-3 py-1 bg-[#070b13]/94 border border-b-0 border-white/14 rounded-t-md text-[11px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{dockCollapsed ? t('hud.showControls') : t('hud.hideControls')}</span>
            </button>
            <AnimatePresence>
              {!dockCollapsed && (
                <motion.div
                  key="desktop-controls-dock"
                  initial={{ opacity: 0, y: 12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.97 }}
                  transition={hudSpring}
                  className="bg-[#070b13]/95 border border-white/14 px-4 py-2 rounded-lg text-xs text-slate-200 flex items-center gap-2.5 flex-wrap justify-center max-w-[780px]"
                >
                  <span>{t('title.controls.desktop')}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Bottom-Right: Weapon Status & GTA Digital Speedometer / Nitro */}
        <div className="flex flex-col items-end gap-2">
          <AnimatePresence>
            {!hud.inVehicle && activeWeaponSpec && (
              <motion.div
                key="desktop-weapon-panel"
                initial={{ opacity: 0, x: 20, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 18, scale: 0.95 }}
                transition={hudSpring}
                className="pointer-events-auto bg-[#070b13]/95 border border-orange-400/45 px-4 py-2.5 rounded-lg min-w-[205px] text-right shadow-lg"
              >
                <div className="flex items-center justify-end gap-1.5 text-[11px] font-bold text-orange-300">
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{activeWeaponSpec.name}</span>
                </div>
                <div className="flex items-baseline justify-end gap-1.5 mt-0.5 font-mono-num tabular-nums">
                  <span className="text-2xl font-black text-white">{activeAmmo}</span>
                  <span className="text-xs text-slate-400">/ {activeWeaponSpec.maxAmmo} {t('hud.ammoUnit')}</span>
                </div>
                <div className="mt-1 flex items-center justify-end gap-2 text-[10px] text-slate-400">
                  <span>{t('hud.fireHint')}</span>
                  {onSelectWeapon && (
                    <button
                      type="button"
                      onClick={() => onSelectWeapon('none')}
                      className="text-amber-300 hover:text-amber-200 underline cursor-pointer"
                    >
                      {t('hud.holsterKey')}
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="popLayout" initial={false}>
            {hud.inVehicle ? (
              <motion.div
                key="desktop-vehicle-gauge"
                initial={{ opacity: 0, x: 24, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 20, scale: 0.95 }}
                transition={hudSpring}
              >
                <VehicleDashboardGauge
                  vehicleName={hud.vehicleName}
                  vehicleKind={hud.vehicleKind}
                  speedKmh={hud.speedKmh}
                  engineRpm={hud.engineRpm}
                  currentGear={hud.currentGear}
                  gearMaxSpeedKmh={hud.gearMaxSpeedKmh}
                  revLimiterActive={hud.revLimiterActive}
                  transmissionMode={hud.transmissionMode}
                  isShifting={hud.isShifting}
                  throttleInput={hud.throttleInput}
                  brakeInput={hud.brakeInput}
                  nitro={hud.nitro}
                  vehicleDamage={hud.vehicleDamage}
                  engineStalled={hud.engineStalled}
                  surfaceType={hud.surfaceType}
                  tireGrip={hud.tireGrip}
                  tireSlipIntensity={hud.tireSlipIntensity}
                  onToggleTransmission={onToggleTransmission}
                  onShiftUp={onShiftUp}
                  onShiftDown={onShiftDown}
                />
              </motion.div>
            ) : hud.nearVehiclePrompt ? (
              <motion.div
                key="desktop-near-vehicle"
                initial={{ opacity: 0, x: 18, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 16, scale: 0.96 }}
                transition={hudSpring}
                className="bg-[#070b13]/95 border border-white/14 px-5 py-3 rounded-lg min-w-[190px] text-right"
              >
                <div className="text-xs text-slate-400 font-medium truncate">
                  {hud.vehicleName}
                </div>
                <div className="text-sm text-sky-300 font-medium mt-1">
                  {t('hud.nearVehicleHint')}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
