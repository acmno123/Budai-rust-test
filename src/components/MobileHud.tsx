import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Box,
  Briefcase,
  Camera,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CarFront,
  Clock,
  Crosshair,
  Disc3,
  Flame,
  Map as MapIcon,
  Menu,
  Monitor,
  Navigation,
  Pause,
  Play,
  Radio,
  Save,
  Siren,
  Star,
  Sun,
  Sunrise,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { RepeatableJobId, WEAPON_CATALOG } from '../game/gtaSystems';
import { HudSnapshot, MobileInputState, WeaponId, WeatherState } from '../types/game';
import { DrivingAssistBar } from './DrivingAssistBar';
import { RadarMinimap } from './RadarMinimap';
import { VehicleDashboardGauge } from './VehicleDashboardGauge';
import { useWeatherDialogueLine } from '../hooks/useWeatherDialogueLine';

interface MobileHudProps {
  hud: HudSnapshot;
  onInput: (patch: Partial<MobileInputState>) => void;
  onToggleVehicle: () => void;
  onHorn?: () => void;
  onAction: () => void;
  onMissionHoldAction?: (held: boolean) => void;
  onCycleCamera?: () => void;
  onToggleTransmission?: () => void;
  onShiftUp?: () => void;
  onShiftDown?: () => void;
  onPause: () => void;
  onOpenMap: () => void;
  onSwitchToDesktop: () => void;
  onSwitchProtagonist: () => void;
  onCycleTime: () => void;
  onToggleMute: () => void;
  onCycleRadio: () => void;
  onOpenActionWheel: () => void;
  onOpenMultiplayer: () => void;
  onUseCamera: () => void;
  onOpenLivePartner: () => void;
  onCycleWeather: () => void;
  onOpenWorkshop: () => void;
  onOpenAaaShowcase: () => void;
  onQuickSave: () => void;
  onStartJob: (id: RepeatableJobId) => void;
  onCancelMission: () => void;
  onSelectWeapon?: (weapon: WeaponId) => void;
}

const WEATHER_ICON: Record<WeatherState, React.FC<{ className?: string }>> = {
  clear: Sun,
  overcast: Cloud,
  thunderstorm: CloudLightning,
  haze: CloudFog,
};

const pad2 = (n: number) => String(n).padStart(2, '0');

const formatWorldClock = (hourFloat: number): string => {
  const h = Math.floor(hourFloat) % 24;
  const m = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
  return `${pad2(h)}:${pad2(m)}`;
};

export const MobileHud: React.FC<MobileHudProps> = ({
  hud,
  onInput,
  onToggleVehicle,
  onHorn,
  onAction,
  onMissionHoldAction,
  onCycleCamera,
  onToggleTransmission,
  onShiftUp,
  onShiftDown,
  onPause,
  onOpenMap,
  onSwitchToDesktop,
  onSwitchProtagonist,
  onCycleTime,
  onToggleMute,
  onCycleRadio,
  onOpenActionWheel,
  onOpenMultiplayer,
  onUseCamera,
  onOpenLivePartner,
  onCycleWeather,
  onOpenWorkshop,
  onOpenAaaShowcase,
  onQuickSave,
  onStartJob,
  onCancelMission,
  onSelectWeapon,
}) => {
  const { t, formatSurface, formatWeather, formatHero, formatCardinals } = useI18n();
  const stickRef = useRef<HTMLDivElement | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [wheelSteer, setWheelSteer] = useState<number>(0);
  const wheelSteerRef = useRef<number>(0);
  const [arrowSteer, setArrowSteer] = useState<number>(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const activePointerId = useRef<number | null>(null);
  const wheelPointerId = useRef<number | null>(null);
  const wheelLastAngle = useRef<number>(0);
  const isTablet = hud.platform === 'tablet';
  const storyLine = useWeatherDialogueLine(hud.story.activeDialogue, hud.weather);

  // ---- 情境判斷：只有用得到時才顯示的控制項 ----
  const showVehicleButton = hud.inVehicle || !!hud.nearVehiclePrompt;
  const showNitro = hud.inVehicle;
  const showCamera = hud.activeTool === 'camera';
  const showWanted = hud.wantedLevel > 0 || hud.policeAlert.threat > 0;

  // 導航目標優先序：任務 > 玩家設定的 GPS > 主線（接近時才顯示）
  const storyDist = Math.hypot(hud.playerX - hud.story.targetX, hud.playerZ - hud.story.targetZ);
  const navTarget = hud.mission.active
    ? { label: hud.mission.title, x: hud.mission.targetX, z: hud.mission.targetZ, tone: 'text-amber-300' }
    : hud.gpsTarget
      ? { label: hud.gpsTarget.name, x: hud.gpsTarget.x, z: hud.gpsTarget.z, tone: 'text-sky-300' }
      : !hud.story.completed && storyDist < 160
        ? { label: `${t('hud.storyPrefix')} ${hud.story.chapter}`, x: hud.story.targetX, z: hud.story.targetZ, tone: 'text-rose-300' }
        : null;
  const navDistance = navTarget
    ? Math.round(Math.hypot(hud.playerX - navTarget.x, hud.playerZ - navTarget.z))
    : 0;
  const navCardinal = navTarget
    ? (() => {
        const deg =
          ((Math.round((Math.atan2(navTarget.x - hud.playerX, navTarget.z - hud.playerZ) * 180) / Math.PI) %
            360) +
            360) %
          360;
        return formatCardinals(deg);
      })()
    : '';

  const WeatherIcon = WEATHER_ICON[hud.weather] ?? Sun;
  const weatherLocalized = formatWeather(hud.weather, hud.weatherLabel);

  // 時間與天氣標籤平常隱藏，天氣變化或轉場過渡時顯示，或打開選單時顯示
  const [clockFlash, setClockFlash] = useState(false);
  const weatherSeen = useRef<WeatherState | null>(null);
  useEffect(() => {
    if (hud.weatherTransitioning) {
      setClockFlash(true);
    }
    if (weatherSeen.current === null) {
      weatherSeen.current = hud.weather;
      return;
    }
    if (weatherSeen.current === hud.weather && !hud.weatherTransitioning) return;
    weatherSeen.current = hud.weather;
    setClockFlash(true);
    const timer = window.setTimeout(() => setClockFlash(false), 6000);
    return () => window.clearTimeout(timer);
  }, [hud.weather, hud.weatherTransitioning]);

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onInput({
      steerX: dx / maxR,
      moveY: -dy / maxR,
    });
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onInput({ steerX: 0, moveY: 0 });
  };

  const updateSteeringWheel = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    let nextSteer: number;
    if (dist > rect.width * 0.14) {
      const ang = Math.atan2(dx, -dy);
      const delta = Math.atan2(Math.sin(ang - wheelLastAngle.current), Math.cos(ang - wheelLastAngle.current));
      wheelLastAngle.current = ang;
      nextSteer = Math.max(-1, Math.min(1, wheelSteerRef.current + delta / (Math.PI * 0.55)));
    } else {
      nextSteer = Math.max(-1, Math.min(1, dx / (rect.width * 0.42)));
    }
    wheelSteerRef.current = nextSteer;
    setWheelSteer(nextSteer);
    onInput({ steerX: nextSteer });
  };

  const resetSteeringWheel = () => {
    wheelPointerId.current = null;
    wheelSteerRef.current = 0;
    setWheelSteer(0);
    onInput({ steerX: arrowSteer });
  };

  const setArrowSteerValue = (val: number) => {
    setArrowSteer(val);
    if (wheelPointerId.current === null) {
      wheelSteerRef.current = val;
      setWheelSteer(val);
      onInput({ steerX: val });
    }
  };

  const runAndClose = (fn: () => void) => () => {
    setMenuOpen(false);
    fn();
  };

  const menuItems: Array<{
    key: string;
    label: string;
    icon: React.FC<{ className?: string }>;
    tone: string;
    onClick: () => void;
  }> = [
    { key: 'save', label: t('mobile.menuSave'), icon: Save, tone: 'text-emerald-300', onClick: runAndClose(onQuickSave) },
    { key: 'workshop', label: t('mobile.menuWorkshop'), icon: Wrench, tone: 'text-amber-300', onClick: runAndClose(onOpenWorkshop) },
    { key: 'aaa', label: t('mobile.menuAaa'), icon: Box, tone: 'text-cyan-300', onClick: runAndClose(onOpenAaaShowcase) },
    { key: 'tools', label: t('mobile.menuTools'), icon: Briefcase, tone: 'text-rose-300', onClick: runAndClose(onOpenActionWheel) },
    { key: 'radio', label: t('mobile.menuRadio'), icon: Disc3, tone: 'text-amber-300', onClick: runAndClose(onCycleRadio) },
    { key: 'live', label: t('mobile.menuLive'), icon: Radio, tone: 'text-sky-300', onClick: runAndClose(onOpenLivePartner) },
    {
      key: 'mp',
      label: hud.mpConnected ? `${t('mobile.menuMpConnected')} (${hud.mpPlayers.length + 1})` : t('mobile.menuMpLobby'),
      icon: hud.mpConnected ? Wifi : WifiOff,
      tone: hud.mpConnected ? 'text-emerald-300' : 'text-amber-300',
      onClick: runAndClose(onOpenMultiplayer),
    },
    {
      key: 'switch',
      label: hud.protagonist === 'ahhai' ? t('mobile.menuSwitchLan') : t('mobile.menuSwitchHai'),
      icon: Users,
      tone: 'text-rose-200',
      onClick: runAndClose(onSwitchProtagonist),
    },
    { key: 'time', label: t('mobile.menuTime'), icon: Sunrise, tone: 'text-amber-400', onClick: runAndClose(onCycleTime) },
    { key: 'weather', label: t('mobile.menuWeather'), icon: CloudRain, tone: 'text-sky-300', onClick: runAndClose(onCycleWeather) },
    ...(onCycleCamera
      ? [{
          key: 'camera',
          label: hud.cameraMode === 'cockpit' ? t('mobile.menuCockpit') : t('mobile.menuCamera'),
          icon: Camera,
          tone: 'text-sky-300',
          onClick: runAndClose(onCycleCamera),
        }]
      : []),
    {
      key: 'mute',
      label: hud.isMuted ? t('mobile.menuUnmute') : t('mobile.menuMute'),
      icon: hud.isMuted ? VolumeX : Volume2,
      tone: 'text-slate-200',
      onClick: runAndClose(onToggleMute),
    },
    { key: 'map', label: t('mobile.menuMap'), icon: MapIcon, tone: 'text-emerald-300', onClick: runAndClose(onOpenMap) },
    { key: 'desktop', label: t('mobile.menuDesktop'), icon: Monitor, tone: 'text-sky-400', onClick: runAndClose(onSwitchToDesktop) },
  ];

  const minimapSize = isTablet ? 112 : 88;
  const stickSize = isTablet ? 'w-28 h-28' : 'w-24 h-24';
  const throttleSize = isTablet ? 'w-20 h-24' : 'w-16 h-20';
  const brakeSize = isTablet ? 'w-16 h-20' : 'w-14 h-16';

  const radarNavTarget = hud.mission.active
    ? { x: hud.mission.targetX, z: hud.mission.targetZ, color: '#facc15', label: hud.mission.title }
    : hud.gpsTarget
      ? { x: hud.gpsTarget.x, z: hud.gpsTarget.z, color: '#38bdf8', label: hud.gpsTarget.name }
      : !hud.story.completed
        ? { x: hud.story.targetX, z: hud.story.targetZ, color: '#f43f5e', label: hud.story.chapterTitle }
        : null;

  const mobileSpring = { type: 'spring' as const, stiffness: 390, damping: 29, mass: 0.76 };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {!hud.inVehicle && hud.cameraMode === 'cockpit' && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
        >
          <span className="block w-1.5 h-1.5 rounded-full bg-white/85 ring-2 ring-slate-950/70 shadow" />
        </div>
      )}
      {hud.hitFlash > 0 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-30 pointer-events-none"
          style={{
            background: `radial-gradient(circle at center, transparent 46%, rgba(185, 28, 28, ${Math.min(
              0.7,
              hud.hitFlash * 0.65
            )}) 100%)`,
          }}
        />
      )}
      {/* ---------- 左上：小地圖 + 一行狀態 + 情境導航 ---------- */}
      <div className="absolute top-2 left-2 sm:top-3 sm:left-3 flex flex-col items-start gap-1.5">
        <RadarMinimap
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          playerYaw={hud.playerYaw}
          camYaw={hud.camYaw}
          blips={hud.blips}
          size={minimapSize}
          health={hud.health}
          armor={hud.armor}
          navTarget={radarNavTarget}
          onOpenMap={onOpenMap}
        />

        <AnimatePresence>
          {(clockFlash || menuOpen) && (
            <motion.div
              key="mobile-clock-strip"
              initial={{ opacity: 0, x: -12, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -12, scale: 0.96 }}
              transition={mobileSpring}
              className="flex items-center gap-1.5 bg-[#070b13]/92 border border-white/14 rounded-md px-2 py-0.5 text-[10px] font-mono-num tabular-nums text-slate-100"
            >
              <Clock className="w-3 h-3 text-amber-300" />
              <span>{formatWorldClock(hud.worldHour)}</span>
              <span className="w-px h-3 bg-white/15" />
              <WeatherIcon className="w-3 h-3 text-sky-300" />
              <span className="whitespace-nowrap">
                {hud.weatherTransitioning && hud.weatherNextLabel
                  ? `${weatherLocalized} → ${hud.weatherNextLabel}`
                  : weatherLocalized}
              </span>
              <span className={hud.tireSlipIntensity >= 0.2 ? 'text-rose-300 font-bold' : hud.surfaceType === 'gravel' ? 'text-stone-300' : 'text-amber-300'}>
                · {formatSurface(hud.surfaceType)} · {t('gauge.grip')} {Math.round(hud.tireGrip * 100)}%
              </span>
            </motion.div>
          )}

          {/* 導航與任務合併成一行：任務進行中會直接顯示剩餘時間 */}
          {navTarget && (
            <motion.div
              key="mobile-nav-strip"
              initial={{ opacity: 0, x: -14, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -12, scale: 0.96 }}
              transition={mobileSpring}
              className={`flex items-center gap-1.5 bg-[#070b13]/92 border border-white/14 rounded-md px-2 py-0.5 text-[10px] max-w-[60vw] ${navTarget.tone}`}
            >
              <Navigation className="w-3 h-3 shrink-0" />
              <span className="truncate">{navTarget.label}</span>
              <span className="font-mono-num tabular-nums text-white shrink-0">{navCardinal} {navDistance}m</span>
              {hud.mission.active && (
                <span className="font-mono-num tabular-nums text-amber-200 shrink-0">
                  {Math.max(0, Math.ceil(hud.mission.timeLeft))}s
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ---------- 右上：現金／通緝（有才顯示）+ 警力威脅度 + 選單 + 暫停 ---------- */}
      <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex flex-col items-end gap-1.5 pointer-events-auto">
        <div className="flex items-center gap-1.5">
          <AnimatePresence>
            {showWanted && (
              <motion.div
                key="mobile-wanted-stars"
                initial={{ opacity: 0, x: 14, scale: 0.94 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 14, scale: 0.94 }}
                transition={mobileSpring}
                className={`flex items-center gap-0.5 bg-[#060a12]/94 border rounded-lg px-2 h-10 ${
                  hud.wantedLevel > 0 ? 'border-rose-400/50' : 'border-amber-400/30'
                }`}
              >
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-3 h-3 ${s <= hud.wantedLevel ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}`}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="h-10 flex items-center gap-1.5 bg-[#060a12]/94 border border-white/14 rounded-lg px-2.5 shadow-lg">
            <span className="text-xs font-bold text-emerald-400 font-display font-mono-num tabular-nums">${hud.cash.toLocaleString()}</span>
            {hud.inVehicle && hud.vehicleKind !== 'boat' && (hud.surfaceType === 'sand' || hud.surfaceType === 'gravel' || hud.tireSlipIntensity >= 0.2) && (
              <span
                className={`text-[10px] font-bold font-mono-num border-l border-white/15 pl-1.5 ${
                  hud.tireSlipIntensity >= 0.2 ? 'text-sky-300' : hud.surfaceType === 'gravel' ? 'text-stone-300' : 'text-amber-300'
                }`}
              >
                {hud.tireSlipIntensity >= 0.2 ? t('gauge.slip') : formatSurface(hud.surfaceType)}
              </span>
            )}
          </div>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? t('common.close') : t('hud.quickToggle')}
            aria-expanded={menuOpen}
            className="h-10 w-10 rounded-lg bg-[#060a12]/95 border border-white/16 text-white flex items-center justify-center active:scale-95 cursor-pointer"
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <button
            onClick={onPause}
            aria-label={t('pause.resume')}
            className="h-10 w-10 rounded-lg bg-[#060a12]/95 border border-white/16 text-white flex items-center justify-center active:scale-95 cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        <AnimatePresence>
        {showWanted && (
          <motion.div
            key="mobile-police-threat"
            initial={{ opacity: 0, x: 16, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 16, scale: 0.95 }}
            transition={mobileSpring}
            data-police-threat="true"
            className={`w-[188px] rounded-md bg-[#070b13]/95 border px-2 py-1 pointer-events-none ${
              hud.policeAlert.mode === 'pursuing'
                ? 'border-rose-500/60'
                : hud.policeAlert.mode === 'searching'
                  ? 'border-[#ff2e93]/55'
                  : 'border-sky-400/45'
            }`}
          >
            <div className="flex items-center justify-between text-[10px]">
              <span className="flex items-center gap-1 font-bold text-slate-200">
                <Siren
                  className={`w-3 h-3 ${
                    hud.policeAlert.mode === 'pursuing'
                      ? 'text-rose-400'
                      : hud.policeAlert.mode === 'searching'
                        ? 'text-amber-300'
                        : 'text-sky-300'
                  }`}
                />
                <span>
                  {hud.policeAlert.mode === 'pursuing'
                    ? t('mobile.policePursuing')
                    : hud.policeAlert.mode === 'searching'
                      ? t('mobile.policeSearching')
                      : t('mobile.policeCooling')}
                </span>
              </span>
              <span
                className={`font-black font-mono-num tabular-nums ${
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
            <div className="mt-1 h-1 w-full rounded-sm bg-slate-800 overflow-hidden">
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
          </motion.div>
        )}

        {hud.inVehicle && !menuOpen && (
          <motion.div
            key="mobile-compact-gauge"
            initial={{ opacity: 0, x: 20, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 18, scale: 0.95 }}
            transition={mobileSpring}
            className="pointer-events-auto"
          >
            <VehicleDashboardGauge
              compact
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
        )}
        </AnimatePresence>
      </div>

      {/* ---------- 選單面板（點背景關閉） ---------- */}
      <AnimatePresence>
      {menuOpen && (
        <React.Fragment key="mobile-menu-overlay">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-20 bg-black/40 pointer-events-auto"
            onClick={() => setMenuOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={mobileSpring}
            className="absolute top-12 right-2 sm:right-3 z-30 w-[min(92vw,300px)] pointer-events-auto bg-[#070b13]/98 border border-white/14 rounded-xl p-2.5 shadow-2xl"
          >
            <div className="grid grid-cols-3 gap-1.5">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    onClick={item.onClick}
                    className="h-14 rounded-lg bg-white/5 border border-white/10 flex flex-col items-center justify-center gap-1 active:scale-95"
                  >
                    <Icon className={`w-4 h-4 ${item.tone}`} />
                    <span className="text-[10px] text-slate-100 leading-none">{item.label}</span>
                  </button>
                );
              })}
            </div>
            {hud.gtaFlags.missions && (
              <div className="mt-2 pt-2 border-t border-white/10">
                {!hud.mission.active ? (
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={runAndClose(() => onStartJob('delivery_loop'))}
                      className="h-9 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[10px] font-bold active:scale-95"
                    >
                      {t('mobile.jobDelivery')}
                    </button>
                    <button
                      type="button"
                      onClick={runAndClose(() => onStartJob('taxi_fare'))}
                      className="h-9 rounded-lg bg-sky-500/15 border border-[#00f0ff]/50 text-sky-200 text-[10px] font-bold active:scale-95"
                    >
                      {t('mobile.jobTaxi')}
                    </button>
                    <button
                      type="button"
                      onClick={runAndClose(() => onStartJob('freight_haul'))}
                      className="h-9 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold active:scale-95"
                    >
                      {t('mobile.jobFreight')}
                    </button>
                    <button
                      type="button"
                      onClick={runAndClose(() => onStartJob('dongshi_heist'))}
                      className="h-9 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-200 text-[10px] font-bold active:scale-95"
                    >
                      {t('mobile.jobDongshi')}
                    </button>
                    <button
                      type="button"
                      onClick={runAndClose(() => onStartJob('thsr_intercept'))}
                      className="h-9 rounded-lg bg-violet-500/15 border border-violet-400/40 text-violet-200 text-[10px] font-bold active:scale-95"
                    >
                      {t('mobile.jobThsr')}
                    </button>
                    <button
                      type="button"
                      onClick={runAndClose(() => onStartJob('alishan_convoy'))}
                      className="h-9 rounded-lg bg-amber-500/20 border border-amber-300/45 text-amber-100 text-[10px] font-bold active:scale-95"
                    >
                      {t('mobile.jobAlishan')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={runAndClose(onCancelMission)}
                    className="w-full h-8 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-200 text-[10px] font-bold active:scale-95"
                  >
                    {t('mobile.abandonMission')} ({hud.mission.title})
                  </button>
                )}
              </div>
            )}
            <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400 px-1">
              <span>{t('mobile.currentHero')}: {formatHero(hud.protagonist, true)}</span>
              <span>{hud.district}</span>
            </div>
          </motion.div>
        </React.Fragment>
      )}
      </AnimatePresence>

      {/* ---------- 中央：提示、對話、互動按鈕（有才顯示） ---------- */}
      <div className="absolute inset-x-0 top-1/3 flex flex-col items-center gap-2 pointer-events-none px-6">
        <AnimatePresence>
          {hud.toastMessage && (
            <motion.div
              key={hud.toastMessage}
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={mobileSpring}
              className="bg-[#070b13]/95 border border-amber-400/40 text-white text-xs font-medium px-3 py-1.5 rounded-lg max-w-xs text-center"
            >
              {hud.toastMessage}
            </motion.div>
          )}
          {hud.story.activeDialogue && (
            <motion.div
              key="mobile-story-dialogue"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={mobileSpring}
              className="bg-[#070b13]/95 border border-white/15 text-white px-3 py-1.5 rounded-xl max-w-sm text-center shadow-xl"
            >
              <div className="flex items-center justify-center gap-1 text-[10px] font-bold">
                <Radio className="w-3 h-3" style={{ color: hud.story.activeDialogue.accentColor }} />
                <span style={{ color: hud.story.activeDialogue.accentColor }}>{hud.story.activeDialogue.speaker}</span>
              </div>
              <div className="text-[11px] text-slate-100 mt-0.5">「{storyLine}」</div>
            </motion.div>
          )}
        </AnimatePresence>
        {hud.nearActionPrompt && (
          hud.mission.active &&
          hud.missionTask?.inZone &&
          (hud.missionTask.kind === 'cargo_load' ||
            hud.missionTask.kind === 'cargo_unload' ||
            hud.missionTask.kind === 'decrypt_signal') ? (
            <div className="pointer-events-auto flex flex-col items-center gap-1.5">
              <button
                type="button"
                onPointerDown={() => onMissionHoldAction?.(true)}
                onPointerUp={() => onMissionHoldAction?.(false)}
                onPointerLeave={() => onMissionHoldAction?.(false)}
                onPointerCancel={() => onMissionHoldAction?.(false)}
                className="h-11 px-4 rounded-xl bg-amber-400 text-slate-950 font-black text-xs shadow-lg active:scale-95 flex items-center gap-1.5 touch-none"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{hud.nearActionPrompt}</span>
              </button>
              <div className="w-44 h-2 rounded-full bg-slate-900/90 border border-white/15 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-[width] duration-75"
                  style={{ width: `${Math.round((hud.missionTask.progress ?? 0) * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <button
              onClick={onAction}
              className="pointer-events-auto h-10 px-4 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs shadow-lg active:scale-95 flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{hud.nearActionPrompt}</span>
            </button>
          )
        )}
      </div>

      {/* ---------- 底部中央：反饋轉向駕駛輔助狀態條 ---------- */}
      <AnimatePresence>
        {hud.inVehicle && hud.vehicleKind !== 'boat' && !menuOpen && (
          <motion.div
            key="mobile-driving-assist-bar"
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={mobileSpring}
            className="fixed bottom-[164px] sm:bottom-3.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none"
          >
            <DrivingAssistBar
              compact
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

      {/* ---------- 底部：步行搖桿 / 車內雙模式方向盤+左右箭頭（左）+ 操作鍵（右） ---------- */}
      <motion.div
        key={hud.inVehicle ? 'mobile-drive-dock' : 'mobile-foot-dock'}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={mobileSpring}
        className="absolute inset-x-0 bottom-0 p-3 sm:p-4 flex items-end justify-between gap-2"
      >
        {hud.inVehicle ? (
          <div className="pointer-events-auto flex items-end gap-1.5 sm:gap-2">
            {/* 互動式旋轉方向盤 */}
            <div className="flex flex-col items-center gap-1">
              <div
                ref={wheelRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  wheelPointerId.current = e.pointerId;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const cx = rect.left + rect.width / 2;
                  const cy = rect.top + rect.height / 2;
                  wheelLastAngle.current = Math.atan2(e.clientX - cx, -(e.clientY - cy));
                  const horizSteer = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width * 0.48)));
                  wheelSteerRef.current = horizSteer;
                  setWheelSteer(horizSteer);
                  onInput({ steerX: horizSteer });
                }}
                onPointerMove={(e) => {
                  if (wheelPointerId.current === e.pointerId) {
                    updateSteeringWheel(e.clientX, e.clientY);
                  }
                }}
                onPointerUp={(e) => {
                  if (wheelPointerId.current === e.pointerId) {
                    resetSteeringWheel();
                  }
                }}
                onPointerCancel={resetSteeringWheel}
                aria-label={t('mobile.wheel')}
                className={`relative rounded-full bg-[#070b13]/88 border-2 border-amber-400/55 shadow-xl flex items-center justify-center touch-none cursor-grab active:cursor-grabbing ${
                  isTablet ? 'w-36 h-36' : 'w-32 h-32'
                }`}
              >
                <svg
                  viewBox="0 0 100 100"
                  className="w-[90%] h-[90%] transition-transform duration-75"
                  style={{ transform: `rotate(${(wheelSteer * 135).toFixed(1)}deg)` }}
                >
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#e2e8f0" strokeWidth="10" />
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#f59e0b" strokeWidth="10" strokeDasharray="16 248" strokeDashoffset="8" />
                  <line x1="12" y1="50" x2="88" y2="50" stroke="#94a3b8" strokeWidth="8" strokeLinecap="round" />
                  <line x1="50" y1="50" x2="50" y2="88" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
                  <circle cx="50" cy="50" r="14" fill="#1e293b" stroke="#fbbf24" strokeWidth="3" />
                </svg>
              </div>
              <span className="text-[9px] font-bold text-slate-300 bg-[#070b13]/85 px-1.5 rounded">
                {t('mobile.wheel')}
              </span>
            </div>

            {/* 左右方向箭頭按鍵 */}
            <div className="flex items-center gap-1 sm:gap-1.5 mb-1">
              <button
                type="button"
                aria-label={t('mobile.turnLeft')}
                onPointerDown={() => setArrowSteerValue(-1)}
                onPointerUp={() => setArrowSteerValue(0)}
                onPointerLeave={() => setArrowSteerValue(0)}
                onPointerCancel={() => setArrowSteerValue(0)}
                className={`${
                  isTablet ? 'w-14 h-16' : 'w-10 h-12 sm:w-12 sm:h-14'
                } rounded-xl bg-[#070b13]/92 border-2 ${
                  arrowSteer < 0 ? 'border-amber-400 bg-amber-500/30 text-amber-200' : 'border-white/25 text-white'
                } flex flex-col items-center justify-center active:scale-95 touch-none shadow-lg`}
              >
                <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-[9px] font-bold leading-none">{t('mobile.turnLeft')}</span>
              </button>
              <button
                type="button"
                aria-label={t('mobile.turnRight')}
                onPointerDown={() => setArrowSteerValue(1)}
                onPointerUp={() => setArrowSteerValue(0)}
                onPointerLeave={() => setArrowSteerValue(0)}
                onPointerCancel={() => setArrowSteerValue(0)}
                className={`${
                  isTablet ? 'w-14 h-16' : 'w-10 h-12 sm:w-12 sm:h-14'
                } rounded-xl bg-[#070b13]/92 border-2 ${
                  arrowSteer > 0 ? 'border-amber-400 bg-amber-500/30 text-amber-200' : 'border-white/25 text-white'
                } flex flex-col items-center justify-center active:scale-95 touch-none shadow-lg`}
              >
                <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-[9px] font-bold leading-none">{t('mobile.turnRight')}</span>
              </button>
            </div>
          </div>
        ) : (
          <div
            ref={stickRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              activePointerId.current = e.pointerId;
              updateStick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (activePointerId.current === e.pointerId) {
                updateStick(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (activePointerId.current === e.pointerId) {
                resetStick();
              }
            }}
            onPointerCancel={resetStick}
            className={`pointer-events-auto relative rounded-full bg-[#070b13]/75 border-2 border-white/20 flex items-center justify-center touch-none ${stickSize}`}
          >
            <div className="absolute inset-3 rounded-full border border-white/10" />
            <div
              className="w-11 h-11 rounded-full bg-amber-400/90 border-2 border-white shadow-lg flex items-center justify-center text-[10px] font-bold text-slate-950"
              style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
            >
              {t('mobile.moveStick')}
            </div>
          </div>
        )}

        {hud.inVehicle ? (
          <div className="pointer-events-auto flex flex-col sm:flex-row items-end gap-1.5 sm:gap-2">
            <div className="flex flex-col items-end gap-1.5">
              {showCamera && (
                <button
                  onClick={onUseCamera}
                  className="h-9 px-3 rounded-lg bg-gradient-to-b from-sky-300 to-sky-500 text-slate-950 text-[11px] font-black flex items-center gap-1 shadow-[0_0_14px_rgba(56,189,248,0.45)] active:scale-95"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{t('mobile.photo')}</span>
                </button>
              )}
              {onHorn && (
                <button
                  type="button"
                  onClick={onHorn}
                  className="h-9 px-3 rounded-lg bg-[#070b13]/94 border border-[#ff2e93]/55 text-amber-200 text-[11px] font-bold flex items-center gap-1 active:scale-95"
                >
                  <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                  <span>{t('mobile.horn')}</span>
                </button>
              )}
              {onCycleCamera && (
                <button
                  type="button"
                  onClick={onCycleCamera}
                  className="h-9 px-3 rounded-lg bg-[#070b13]/94 border border-white/20 text-slate-100 text-[11px] font-bold flex items-center gap-1 active:scale-95"
                >
                  <Camera className="w-3.5 h-3.5 text-sky-300" />
                  <span>{hud.cameraMode === 'cockpit' ? t('hud.firstPerson') : t('mobile.menuCamera')}</span>
                </button>
              )}
              <button
                onClick={onToggleVehicle}
                className="h-9 px-3 rounded-lg bg-[#070b13]/94 border border-sky-400/50 text-sky-200 text-[11px] font-bold flex items-center gap-1 active:scale-95"
              >
                <CarFront className="w-3.5 h-3.5" />
                <span>{hud.vehicleKind === 'boat' ? t('mobile.disembark') : t('mobile.exitVehicle')}</span>
              </button>
              {showNitro && (
                <button
                  onPointerDown={() => onInput({ nitro: true })}
                  onPointerUp={() => onInput({ nitro: false })}
                  onPointerLeave={() => onInput({ nitro: false })}
                  onPointerCancel={() => onInput({ nitro: false })}
                  className="h-9 px-3 rounded-lg bg-gradient-to-b from-sky-300 to-sky-600 text-slate-950 text-[11px] font-black flex items-center gap-1 shadow-[0_0_14px_rgba(56,189,248,0.5)] active:scale-95 touch-none"
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>{t('mobile.nitro')} {hud.nitro}%</span>
                </button>
              )}
            </div>

            <div className="flex items-end gap-1.5 sm:gap-2">
              <button
                onPointerDown={() => onInput({ brake: true, handbrake: true })}
                onPointerUp={() => onInput({ brake: false, handbrake: false })}
                onPointerLeave={() => onInput({ brake: false, handbrake: false })}
                onPointerCancel={() => onInput({ brake: false, handbrake: false })}
                className={`${brakeSize} rounded-xl bg-gradient-to-b from-rose-500 to-rose-700 border-2 border-rose-200/50 text-white font-bold text-xs flex flex-col items-center justify-center shadow-[0_0_14px_rgba(244,63,94,0.35)] active:scale-95 touch-none`}
              >
                <span>{t('mobile.brake')}</span>
                <span className="text-[9px] text-rose-100">{t('mobile.reverse')}</span>
              </button>

              <button
                onPointerDown={() => onInput({ throttle: true })}
                onPointerUp={() => onInput({ throttle: false })}
                onPointerLeave={() => onInput({ throttle: false })}
                onPointerCancel={() => onInput({ throttle: false })}
                className={`${throttleSize} rounded-xl bg-gradient-to-b from-emerald-300 to-emerald-600 border-2 border-emerald-100/70 text-slate-950 font-black text-sm flex flex-col items-center justify-center shadow-[0_0_18px_rgba(16,185,129,0.45)] active:scale-95 touch-none`}
              >
                <span>{t('mobile.throttle')}</span>
                <span className="text-[10px] font-bold">{t('mobile.forward')}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto flex items-end gap-2">
            <div className="flex flex-col items-end gap-1.5">
              {hud.weapons.ownedWeapons.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const cycleList: WeaponId[] = ['none', ...hud.weapons.ownedWeapons];
                    const idx = cycleList.indexOf(hud.weapons.activeWeapon);
                    const next = cycleList[(idx + 1) % cycleList.length];
                    onSelectWeapon?.(next);
                  }}
                  className="h-9 px-3 rounded-lg bg-[#070b13]/94 border border-orange-400/50 text-orange-200 text-[11px] font-bold flex items-center gap-1.5 active:scale-95"
                >
                  <Crosshair className="w-3.5 h-3.5 text-orange-400" />
                  <span>
                    {hud.weapons.activeWeapon === 'none'
                      ? t('mobile.switchWeapon')
                      : `${WEAPON_CATALOG[hud.weapons.activeWeapon].name.split(' ')[0]} · ${
                          hud.weapons.ammo[hud.weapons.activeWeapon]
                        }`}
                  </span>
                </button>
              )}
              {showCamera && (
                <button
                  onClick={onUseCamera}
                  className="h-9 px-3 rounded-lg bg-gradient-to-b from-sky-300 to-sky-500 text-slate-950 text-[11px] font-black flex items-center gap-1 shadow-[0_0_14px_rgba(56,189,248,0.45)] active:scale-95"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{t('mobile.photo')}</span>
                </button>
              )}
              {onCycleCamera && (
                <button
                  type="button"
                  onClick={onCycleCamera}
                  className="h-9 px-3 rounded-lg bg-[#070b13]/94 border border-white/20 text-slate-100 text-[11px] font-bold flex items-center gap-1 active:scale-95"
                >
                  <Camera className="w-3.5 h-3.5 text-sky-300" />
                  <span>{hud.cameraMode === 'cockpit' ? t('hud.firstPerson') : t('mobile.menuCamera')}</span>
                </button>
              )}
              {showVehicleButton && (
                <button
                  onClick={onToggleVehicle}
                  className="h-9 px-3 rounded-lg bg-[#070b13]/94 border border-sky-400/50 text-sky-200 text-[11px] font-bold flex items-center gap-1 active:scale-95"
                >
                  <CarFront className="w-3.5 h-3.5" />
                  <span>{hud.nearVehiclePrompt?.includes('已上鎖') ? t('mobile.stealCar') : t('mobile.enterCar')}</span>
                </button>
              )}
            </div>

            {hud.weapons.activeWeapon !== 'none' && (
              <button
                type="button"
                onPointerDown={() => onInput({ fire: true })}
                onPointerUp={() => onInput({ fire: false })}
                onPointerLeave={() => onInput({ fire: false })}
                onPointerCancel={() => onInput({ fire: false })}
                className={`${brakeSize} rounded-2xl bg-gradient-to-b from-orange-400 to-rose-600 border-2 border-orange-100/70 text-white font-black text-xs flex flex-col items-center justify-center shadow-[0_0_16px_rgba(249,115,22,0.5)] active:scale-95 touch-none`}
              >
                <Crosshair className="w-4 h-4 mb-0.5" />
                <span>{t('mobile.fire')}</span>
              </button>
            )}

            {/* 步行時：衝刺與跳躍（車內才有油門與煞車） */}
            <button
              onPointerDown={() => onInput({ nitro: true })}
              onPointerUp={() => onInput({ nitro: false })}
              onPointerLeave={() => onInput({ nitro: false })}
              onPointerCancel={() => onInput({ nitro: false })}
              className={`${brakeSize} rounded-2xl bg-gradient-to-b from-amber-300 to-amber-600 border-2 border-amber-100/60 text-slate-950 font-black text-xs flex flex-col items-center justify-center shadow-[0_0_14px_rgba(251,191,36,0.4)] active:scale-95 touch-none`}
            >
              <span>{t('mobile.sprint')}</span>
            </button>

            <button
              onPointerDown={() => onInput({ jump: true })}
              onPointerUp={() => onInput({ jump: false })}
              onPointerLeave={() => onInput({ jump: false })}
              onPointerCancel={() => onInput({ jump: false })}
              className={`${throttleSize} rounded-2xl bg-gradient-to-b from-sky-300 to-sky-600 border-2 border-sky-100/70 text-slate-950 font-black text-sm flex flex-col items-center justify-center shadow-[0_0_18px_rgba(56,189,248,0.5)] active:scale-95 touch-none`}
            >
              <span>{t('mobile.jump')}</span>
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
