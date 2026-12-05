import { Component, ErrorInfo, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { AaaShowcaseDock } from './components/AaaShowcaseDock';
import { ActionWheelModal } from './components/ActionWheelModal';
import { BudaiFullMapModal } from './components/BudaiFullMapModal';
import { DesktopHud } from './components/DesktopHud';
import { GunShopModal } from './components/GunShopModal';
import { IntroCutsceneOverlay } from './components/IntroCutsceneOverlay';
import { LivePartnerModal } from './components/LivePartnerModal';
import { LockpickModal } from './components/LockpickModal';
import { MissionCutsceneOverlay } from './components/MissionCutsceneOverlay';
import { MobileHud } from './components/MobileHud';
import { MultiplayerModal } from './components/MultiplayerModal';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { UpdateLogModal } from './components/UpdateLogModal';
import { VehicleWorkshopModal } from './components/VehicleWorkshopModal';
import { signInWithGooglePopup, signOutFirebase, subscribeFirebaseAuth } from './firebase';
import { BudaiEngine } from './game/BudaiEngine';
import {
  LATEST_UPDATE_LOG_VERSION,
  detectUpdateLogVersionChange,
  generateAutoUpdateLogPanel,
  hasSeenUpdateLog,
  markUpdateLogSeen,
} from './game/changelogData';
import { DEFAULT_GTA_FLAGS, RepeatableJobId, createEmptyPerfMetrics } from './game/gtaSystems';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { AppLanguage, TRANSLATIONS } from './i18n/translations';
import { GtaFeatureFlags, HudSnapshot, PlatformMode, SaveSlotId, TimeOfDay, WeaponId } from './types/game';

interface ErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || '發生未預期的系統錯誤' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Budai Coast ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let lang: AppLanguage = 'zh-TW';
      try {
        const stored = window.localStorage.getItem('budai_lang');
        if (stored === 'en' || stored === 'ja' || stored === 'zh-TW') lang = stored;
      } catch {
        // ignore storage errors
      }
      const dict = TRANSLATIONS[lang];
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911] p-6 text-slate-100">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#0c1424] p-6 shadow-2xl">
            <div className="text-xs font-black tracking-widest text-rose-400 uppercase">
              {dict['app.errorNotice']}
            </div>
            <h2 className="mt-1 text-xl font-black text-white">{dict['app.errorTitle']}</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {dict['app.errorDesc']}
            </p>
            <div className="mt-3 max-h-28 overflow-auto rounded-lg border border-white/10 bg-[#070b13] p-2.5 text-[11px] font-mono-num text-rose-300">
              {this.state.message}
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  this.props.onReset?.();
                  this.setState({ hasError: false, message: '' });
                }}
                className="flex-1 h-10 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                {dict['app.errorBack']}
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-10 px-4 rounded-xl bg-[#070b13] hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {dict['app.errorReload']}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function detectInitialPlatform(): PlatformMode {
  if (typeof window === 'undefined') return 'desktop';
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const isIpadOrTablet =
    /iPad|Tablet/i.test(navigator.userAgent) ||
    (coarsePointer && Math.min(window.innerWidth, window.innerHeight) >= 680);
  if (isIpadOrTablet) return 'tablet';
  const mobileUa = /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent);
  return coarsePointer || mobileUa || window.innerWidth < 768 ? 'mobile' : 'desktop';
}

function formatWorldClock(hourFloat: number): string {
  const h = Math.floor(hourFloat) % 24;
  const m = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const INITIAL_HUD: HudSnapshot = {
  loading: {
    ready: false,
    progress: 4,
    stage: '準備海港 3D 渲染管線與資源...',
  },
  phase: 'title',
  wastedReason: 'wasted',
  platform: detectInitialPlatform(),
  timeOfDay: 'sunset',
  worldHour: 18,
  autoTimeCycle: true,
  timeCycleSpeed: 1,
  timePhaseLabel: '布袋黃金夕陽',
  weather: 'clear',
  weatherLabel: '晴朗',
  weatherNextLabel: null,
  weatherTransitioning: false,
  roadWetness: 0,
  tireGrip: 1,
  surfaceType: 'asphalt',
  tireSlipIntensity: 0,
  counterSteerActive: false,
  counterSteerIntensity: 0,
  counterSteerCompensation: 0,
  driftAngleDeg: 0,
  renderScale: 1,
  cameraMode: 'chase',
  protagonist: 'ahhai',
  protagonistName: '阿海 Ah-Hai',
  skyZoomActive: false,
  bloomEnabled: false,
  activeTool: 'unarmed',
  weapons: {
    activeWeapon: 'none',
    ownedWeapons: [],
    ammo: {
      pistol: 0,
      shotgun: 0,
      smg: 0,
    },
  },
  flashlightOn: false,
  radioStation: 'auto',
  radioLabel: '自動區域音軌',
  cash: 1200,
  health: 100,
  armor: 50,
  hitFlash: 0,
  wantedLevel: 0,
  wantedCooldown: 0,
  policeAlert: {
    mode: 'idle',
    threat: 0,
    inSight: false,
    activeUnits: 0,
    cooldownRatio: 0,
    lastKnownX: -92,
    lastKnownZ: 16,
  },
  inVehicle: false,
  vehicleName: '步行探索',
  vehicleKind: null,
  vehicleDamage: 0,
  speedKmh: 0,
  engineRpm: 0,
  currentGear: 1,
  gearMaxSpeedKmh: 0,
  revLimiterActive: false,
  transmissionMode: 'auto',
  isShifting: false,
  throttleInput: false,
  brakeInput: false,
  engineStalled: false,
  nitro: 100,
  district: '布袋觀光魚市 · 中山路',
  bgmLabel: '布袋漁港海風 Chill-Hop',
  bgmEnabled: true,
  nearVehiclePrompt: null,
  nearActionPrompt: null,
  playerX: -92,
  playerZ: 16,
  playerYaw: 0,
  camYaw: Math.PI,
  packagesFound: 0,
  packagesTotal: 24,
  salvageFound: 0,
  salvageTotal: 10,
  speedTrapsCleared: 0,
  saltBags: 0,
  saltDryingActive: false,
  saltDryingProgress: 0,
  saltDryingSecondsLeft: 0,
  mission: {
    active: false,
    id: null,
    title: '',
    objective: '',
    timeLeft: 0,
    targetX: 0,
    targetZ: 0,
    progress: 0,
    total: 0,
  },
  missionTask: null,
  missionCutscene: null,
  story: {
    chapter: 1,
    totalChapters: 24,
    chapterTitle: '第 1 章：港灣暗流',
    objective: '駕車跨越布新橋，前往「高跟鞋教堂海景公園」北側與線人會合',
    targetX: -220,
    targetZ: -162,
    completed: false,
    activeDialogue: null,
  },
  intro: {
    shotIndex: 0,
    progress: 0,
    captionTitle: '嘉義縣布袋鎮 · BUDAI COAST',
    captionSubtitle: '海風吹過高跟鞋教堂與觀光魚市——大布袋的暗流正式揭開序幕',
  },
  lockpick: {
    active: false,
    vehicleId: null,
    vehicleName: '',
    difficulty: 3,
    currentPin: 0,
    pinsUnlocked: [false, false, false],
    cursorPos: 0.5,
    targetCenter: 0.5,
    targetWidth: 0.18,
    tension: 100,
    lastFeedback: 'none',
  },
  workshop: {
    vehicleId: 1,
    vehicleName: 'Obsidian GT 碳纖特仕版 (V8)',
    vehicleKind: 'sports',
    paintHex: 0x1f2226,
    paintFinish: 'matte',
    rimStyle: 'mesh_10spoke',
    rimColorHex: 0xdbe2ea,
    spoilerStyle: 'none',
    neonColorHex: null,
    hornStyle: 'standard',
    accelLevel: 0,
    topSpeedLevel: 0,
    handlingLevel: 0,
    nitroLevel: 0,
    maxUpgradeLevel: 5,
    baseAccel: 30,
    baseMaxSpeedKmh: 205,
    effectiveAccel: 30,
    effectiveMaxSpeedKmh: 205,
    effectiveTurnSpeed: 2.35,
  },
  gpsTarget: null,
  blips: [],
  toastMessage: null,
  isMuted: false,
  fps: 60,
  mpConnected: false,
  mpConnecting: false,
  mpClientId: '',
  mpRoom: '',
  mpPlayerName: '海港車手',
  mpPlayers: [],
  mpChat: [],
  hasLocalSave: false,
  lastSavedAt: null,
  saveSlots: [],
  cloudUser: null,
  cloudSyncing: false,
  aaaStats: {
    preset: 'high',
    activeChunks: 0,
    totalChunks: 0,
    mountedProps: 0,
    lodHighCount: 0,
    lodMidCount: 0,
    customModelsCount: 0,
    gpuGeometries: 0,
    gpuTextures: 0,
    gpuTriangles: 0,
    shadowDynamicCount: 0,
    shadowBakedCount: 0,
    ssaoTier: 'off',
    ssaoEnabled: false,
    compressedCodec: 'none',
    compressedTexturesCount: 0,
    vramSavedMb: 0,
  },
  aaaShowcaseCatalog: [],
  customModels: [],
  gtaFlags: { ...DEFAULT_GTA_FLAGS },
  perfMetrics: createEmptyPerfMetrics(),
  rainScreenIntensity: 0,
};

function CollisionShakeVisualManager({
  active,
  vehicleDamage,
  viewportTargetRef,
}: {
  active: boolean;
  vehicleDamage: number;
  viewportTargetRef: React.RefObject<HTMLDivElement | null>;
}) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const topEdgeRef = useRef<HTMLDivElement | null>(null);
  const bottomEdgeRef = useRef<HTMLDivElement | null>(null);
  const leftEdgeRef = useRef<HTMLDivElement | null>(null);
  const rightEdgeRef = useRef<HTMLDivElement | null>(null);
  const damageRef = useRef(vehicleDamage);
  damageRef.current = vehicleDamage;

  useEffect(() => {
    const viewportEl = viewportTargetRef.current;
    if (!active) {
      if (viewportEl) {
        viewportEl.style.transform = '';
      }
      return;
    }

    let rafId = 0;
    let lastTick = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      // ~30Hz randomized flicker cadence for gritty physical impact feel without excess layout thrash
      if (now - lastTick < 32) return;
      lastTick = now;

      const dmg = Math.max(0.5, Math.min(1, damageRef.current));
      const severity = Math.max(0, Math.min(1, (dmg - 0.5) * 2));
      const flickerA = 0.25 + Math.random() * 0.75;
      const flickerB = 0.2 + Math.random() * 0.8;
      const strobeSpike = Math.random() < 0.28 + severity * 0.35 ? 1 : 0.45;

      const borderAlpha = Math.min(0.95, (0.32 + severity * 0.52) * flickerA * strobeSpike);
      const glowAlpha = Math.min(0.72, (0.18 + severity * 0.44) * flickerB);
      const borderWidthPx = Math.round(3 + severity * 7 * (0.7 + Math.random() * 0.5));
      const insetSpreadPx = Math.round(28 + severity * 64 * flickerA);

      if (overlayRef.current) {
        overlayRef.current.style.borderWidth = `${borderWidthPx}px`;
        overlayRef.current.style.borderColor = `rgba(239, 68, 68, ${borderAlpha.toFixed(3)})`;
        overlayRef.current.style.boxShadow = [
          `inset 0 0 ${insetSpreadPx}px rgba(220, 38, 38, ${glowAlpha.toFixed(3)})`,
          `inset 0 0 ${Math.round(insetSpreadPx * 1.9)}px rgba(153, 27, 27, ${(glowAlpha * 0.55).toFixed(3)})`,
        ].join(', ');
      }

      if (topEdgeRef.current) {
        topEdgeRef.current.style.opacity = String((Math.random() * (0.35 + severity * 0.65)).toFixed(2));
      }
      if (bottomEdgeRef.current) {
        bottomEdgeRef.current.style.opacity = String((Math.random() * (0.35 + severity * 0.65)).toFixed(2));
      }
      if (leftEdgeRef.current) {
        leftEdgeRef.current.style.opacity = String((Math.random() * (0.3 + severity * 0.65)).toFixed(2));
      }
      if (rightEdgeRef.current) {
        rightEdgeRef.current.style.opacity = String((Math.random() * (0.3 + severity * 0.65)).toFixed(2));
      }

      if (viewportTargetRef.current) {
        const amp = 1.1 + severity * 3.4;
        const jx = (Math.random() * 2 - 1) * amp * strobeSpike;
        const jy = (Math.random() * 2 - 1) * amp * strobeSpike;
        const rot = (Math.random() * 2 - 1) * (0.08 + severity * 0.24) * strobeSpike;
        viewportTargetRef.current.style.transform = `translate3d(${jx.toFixed(2)}px, ${jy.toFixed(2)}px, 0) rotate(${rot.toFixed(3)}deg)`;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (viewportTargetRef.current) {
        viewportTargetRef.current.style.transform = '';
      }
    };
  }, [active, viewportTargetRef]);

  if (!active) return null;

  const pct = Math.min(100, Math.round(vehicleDamage * 100));

  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      data-collision-shake-manager="true"
      className="fixed inset-0 z-[8] pointer-events-none border-solid will-change-transform"
      style={{
        borderWidth: '4px',
        borderColor: 'rgba(239, 68, 68, 0.65)',
        boxShadow: 'inset 0 0 42px rgba(220, 38, 38, 0.42)',
      }}
    >
      {/* 隨機閃爍紅光四邊感應條 */}
      <div
        ref={topEdgeRef}
        className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-red-600/45 via-rose-500/18 to-transparent"
      />
      <div
        ref={bottomEdgeRef}
        className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-red-600/45 via-rose-500/18 to-transparent"
      />
      <div
        ref={leftEdgeRef}
        className="absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-red-600/45 via-rose-500/16 to-transparent"
      />
      <div
        ref={rightEdgeRef}
        className="absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-red-600/45 via-rose-500/16 to-transparent"
      />
      <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded bg-red-950/90 border border-red-400/70 text-[10px] font-black tracking-widest text-red-200 uppercase shadow-[0_0_14px_rgba(239,68,68,0.55)] font-mono-num">
        CHASSIS IMPACT · {pct}%
      </div>
    </div>
  );
}

function BudaiAppContent({ onFatalError }: { onFatalError: (err: Error) => void }) {
  const { t, formatWeather } = useI18n();
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const viewportShakeRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BudaiEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showFullMap, setShowFullMap] = useState(false);
  const [showLivePartner, setShowLivePartner] = useState(false);
  const [showActionWheel, setShowActionWheel] = useState(false);
  const [showMultiplayer, setShowMultiplayer] = useState(false);
  const [showWorkshop, setShowWorkshop] = useState(false);
  const [showGunShop, setShowGunShop] = useState(false);
  const [showAaaShowcase, setShowAaaShowcase] = useState(false);
  const [showUpdateLog, setShowUpdateLog] = useState(false);
  const [hasSeenUpdate, setHasSeenUpdate] = useState<boolean>(() =>
    hasSeenUpdateLog(LATEST_UPDATE_LOG_VERSION)
  );
  const autoCheckedVersionRef = useRef<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const autoUpdateLogPanel = useMemo(
    () => generateAutoUpdateLogPanel(LATEST_UPDATE_LOG_VERSION),
    [showUpdateLog, hasSeenUpdate]
  );

  useEffect(() => {
    const anyModal =
      showWorkshop ||
      showGunShop ||
      showFullMap ||
      showActionWheel ||
      showMultiplayer ||
      showLivePartner ||
      showUpdateLog;
    engineRef.current?.setUiBlockingInput(anyModal);
  }, [showWorkshop, showGunShop, showFullMap, showActionWheel, showMultiplayer, showLivePartner, showUpdateLog]);

  useEffect(() => {
    if (!hud.loading?.ready) {
      return;
    }
    if (autoCheckedVersionRef.current === LATEST_UPDATE_LOG_VERSION) {
      return;
    }
    autoCheckedVersionRef.current = LATEST_UPDATE_LOG_VERSION;
    const isAutostart =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';
    const versionCheck = detectUpdateLogVersionChange(LATEST_UPDATE_LOG_VERSION);
    setHasSeenUpdate(!versionCheck.shouldShow);
    if (!isAutostart && versionCheck.shouldShow) {
      setShowUpdateLog(true);
    }
  }, [hud.loading?.ready, hud.phase]);

  useEffect(() => {
    document.body.dataset.state = hud.phase === 'wasted' ? 'gameover' : hud.phase;
  }, [hud.phase]);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const initialMode = detectInitialPlatform();
    const engine = new BudaiEngine(mountEl, initialMode, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.setOnOpenWorkshop(() => setShowWorkshop(true));
    engine.setOnOpenGunShop(() => setShowGunShop(true));

    engine.setSaveErrorHandler((err) => {
      const errorObj = err instanceof Error ? err : new Error(String(err));
      if (
        errorObj.message.includes('the client is offline') ||
        errorObj.message.includes('Backend didn\'t respond') ||
        errorObj.message.includes('Failed to get document because the client is offline')
      ) {
        setAuthError('目前無法連線至 Firebase 雲端伺服器，已切換為本機存檔模式。');
        return;
      }
      onFatalError(errorObj);
    });

    const unsubAuth = subscribeFirebaseAuth((user) => {
      void engine.refreshSaveSlots(
        user
          ? {
              uid: user.uid,
              displayName: user.displayName || user.email || 'Google 玩家',
              emailVerified: user.emailVerified,
            }
          : null
      );
    });

    const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    if (autostart) {
      engine.startGame(true);
    }

    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Escape') {
        setShowWorkshop(false);
        setShowGunShop(false);
        setShowFullMap(false);
        setShowActionWheel(false);
        setShowMultiplayer(false);
        setShowLivePartner(false);
        setShowAaaShowcase(false);
        setShowUpdateLog(false);
        return;
      }
      if (e.code === 'KeyM') {
        setShowFullMap((prev) => !prev);
      } else if (e.code === 'Tab' || e.code === 'KeyQ') {
        e.preventDefault();
        setShowActionWheel((prev) => !prev);
      } else if (e.code === 'KeyL') {
        setShowMultiplayer((prev) => !prev);
      } else if (e.code === 'KeyB') {
        setShowWorkshop((prev) => !prev);
      } else if (e.code === 'KeyU') {
        setShowAaaShowcase((prev) => !prev);
      } else if (e.code === 'F5') {
        e.preventDefault();
        void engineRef.current?.saveProgress('autosave', true);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      unsubAuth();
      engine.setOnOpenWorkshop(null);
      engine.setOnOpenGunShop(null);
      engine.setSaveErrorHandler(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, [onFatalError]);

  const handleSelectPlatform = (mode: PlatformMode) => {
    engineRef.current?.setPlatformMode(mode);
  };

  const handleSelectTimeOfDay = (tod: TimeOfDay) => {
    engineRef.current?.applyTimeOfDay(tod);
    setHud((prev) => ({ ...prev, timeOfDay: tod }));
  };

  const handleSignInGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthError(err instanceof Error ? err.message : 'Google 登入失敗，請稍後再試');
    }
  };

  const handleSignOutGoogle = async () => {
    setAuthError(null);
    try {
      await signOutFirebase();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '登出失敗');
    }
  };

  const handleSaveSlot = (slotId: SaveSlotId) => {
    void engineRef.current?.saveProgress(slotId, true);
  };

  const handleLoadSlot = (slotId: SaveSlotId) => {
    engineRef.current?.loadSlotProgress(slotId);
  };

  const handleDeleteSlot = (slotId: SaveSlotId) => {
    void engineRef.current?.deleteSlotProgress(slotId);
  };

  const handleCloseUpdateLogTemporarily = () => {
    setShowUpdateLog(false);
  };

  const handleConfirmUpdateLogSeen = () => {
    markUpdateLogSeen(LATEST_UPDATE_LOG_VERSION);
    setHasSeenUpdate(true);
    setShowUpdateLog(false);
  };

  const loadingPct = Math.max(0, Math.min(100, Math.round(hud.loading?.progress ?? 0)));

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060911]">
      <div ref={viewportShakeRef} className="w-full h-full will-change-transform">
        <div ref={canvasMountRef} className="w-full h-full" />
      </div>

      <CollisionShakeVisualManager
        active={hud.phase === 'playing' && hud.inVehicle && hud.vehicleDamage > 0.5}
        vehicleDamage={hud.vehicleDamage}
        viewportTargetRef={viewportShakeRef}
      />

      {!hud.loading?.ready && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060911] px-6 text-slate-100"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/14 bg-[#0b1220] p-6 sm:p-7 shadow-2xl">
            <div className="text-[11px] font-bold tracking-[0.24em] text-amber-400 uppercase">
              {t('app.subtitle')}
            </div>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-black tracking-tight text-white font-display">
              {t('app.title')}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {t('app.loadingDesc')}
            </p>

            <div className="mt-6 flex items-baseline justify-between gap-3">
              <span className="text-xs font-medium text-sky-300 truncate">
                {hud.loading?.stage || t('app.loadingDefaultStage')}
              </span>
              <span className="text-xl font-black text-amber-300 font-mono-num shrink-0">
                {loadingPct}%
              </span>
            </div>

            <div className="mt-2.5 h-2.5 w-full rounded-full bg-slate-800/90 border border-white/10 overflow-hidden">
              <div
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-sky-400 transition-transform duration-150 ease-out"
                style={{ transform: `scaleX(${Math.max(0.02, loadingPct / 100)})` }}
              />
            </div>

            <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400 font-mono-num">
              <span>{t('app.loadingGcReady')}</span>
              <span>WEBGL2 PBR STREAM</span>
            </div>
          </div>
        </div>
      )}

      {hud.loading?.ready && hud.phase === 'title' && (
        <TitleScreen
          platform={hud.platform}
          timeOfDay={hud.timeOfDay}
          saveSlots={hud.saveSlots}
          cloudUser={hud.cloudUser}
          cloudSyncing={hud.cloudSyncing}
          authError={authError}
          hasSeenUpdateLog={hasSeenUpdate}
          onOpenUpdateLog={() => setShowUpdateLog(true)}
          onSelectPlatform={handleSelectPlatform}
          onSelectTimeOfDay={handleSelectTimeOfDay}
          onStart={() => engineRef.current?.startNewGame()}
          onContinueSaved={() => engineRef.current?.continueSavedGame()}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onSignInGoogle={() => void handleSignInGoogle()}
          onSignOutGoogle={() => void handleSignOutGoogle()}
        />
      )}

      <AnimatePresence>
        {showUpdateLog && hud.loading?.ready && (
          <UpdateLogModal
            key="update-log-modal"
            hasSeen={hasSeenUpdate}
            autoPanel={autoUpdateLogPanel}
            onConfirmSeen={handleConfirmUpdateLogSeen}
            onClose={handleCloseUpdateLogTemporarily}
          />
        )}
      </AnimatePresence>

      {hud.loading?.ready && hud.phase === 'intro' && (
        <IntroCutsceneOverlay
          intro={hud.intro}
          onSkip={() => engineRef.current?.skipIntro()}
        />
      )}

      {hud.phase === 'playing' && hud.missionCutscene?.active && (
        <MissionCutsceneOverlay
          cutscene={hud.missionCutscene}
          onSkip={() => engineRef.current?.skipMissionCutscene()}
        />
      )}

      {hud.phase === 'playing' && hud.rainScreenIntensity > 0.05 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[5] pointer-events-none budai-rain-overlay transition-opacity duration-300"
          style={{ opacity: Math.min(0.36, hud.rainScreenIntensity * 0.4) }}
        />
      )}

      {hud.phase === 'playing' && hud.inVehicle && hud.tireSlipIntensity > 0.22 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[6] pointer-events-none transition-opacity duration-150"
          style={{
            opacity: Math.min(0.6, hud.tireSlipIntensity * 0.65),
            background:
              hud.surfaceType === 'sand'
                ? `radial-gradient(circle at center, transparent 64%, rgba(217, 159, 76, ${(hud.tireSlipIntensity * 0.15).toFixed(2)}) 100%)`
                : `radial-gradient(circle at center, transparent 64%, rgba(56, 189, 248, ${(hud.tireSlipIntensity * 0.14).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {hud.phase === 'playing' && hud.platform === 'desktop' && (
        <DesktopHud
          hud={hud}
          onPause={() => engineRef.current?.togglePause()}
          onOpenMap={() => setShowFullMap(true)}
          onSwitchToTablet={() => handleSelectPlatform('tablet')}
          onSwitchProtagonist={() => engineRef.current?.switchProtagonist()}
          onCycleTime={() => engineRef.current?.cycleTimeOfDay()}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onToggleTransmission={() => engineRef.current?.toggleTransmissionMode()}
          onShiftUp={() => engineRef.current?.shiftGearManual(1)}
          onShiftDown={() => engineRef.current?.shiftGearManual(-1)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onCycleRadio={() => engineRef.current?.cycleRadioStation()}
          onOpenActionWheel={() => setShowActionWheel(true)}
          onOpenMultiplayer={() => setShowMultiplayer(true)}
          onToggleBloom={() => engineRef.current?.toggleBloom()}
          onUseCamera={() => engineRef.current?.useCameraPhotoCheckin()}
          onOpenLivePartner={() => setShowLivePartner(true)}
          onOpenWorkshop={() => setShowWorkshop(true)}
          onOpenAaaShowcase={() => setShowAaaShowcase((v) => !v)}
          onCycleWeather={() => engineRef.current?.cycleWeather()}
          onQuickSave={() => handleSaveSlot('autosave')}
          onStartJob={(id: RepeatableJobId) => engineRef.current?.startRepeatableJob(id)}
          onCancelMission={() => engineRef.current?.cancelActiveMission()}
          onSelectWeapon={(w: WeaponId) => engineRef.current?.equipWeapon(w)}
        />
      )}

      {hud.phase === 'playing' && (hud.platform === 'mobile' || hud.platform === 'tablet') && (
        <MobileHud
          hud={hud}
          onInput={(patch) => engineRef.current?.setMobileInput(patch)}
          onToggleVehicle={() => engineRef.current?.triggerVehicleToggle()}
          onHorn={() => engineRef.current?.triggerHorn()}
          onAction={() => engineRef.current?.triggerAction()}
          onMissionHoldAction={(held) => engineRef.current?.setMissionHoldAction(held)}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onToggleTransmission={() => engineRef.current?.toggleTransmissionMode()}
          onShiftUp={() => engineRef.current?.shiftGearManual(1)}
          onShiftDown={() => engineRef.current?.shiftGearManual(-1)}
          onPause={() => engineRef.current?.togglePause()}
          onOpenMap={() => setShowFullMap(true)}
          onSwitchToDesktop={() => handleSelectPlatform('desktop')}
          onSwitchProtagonist={() => engineRef.current?.switchProtagonist()}
          onCycleTime={() => engineRef.current?.cycleTimeOfDay()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onCycleRadio={() => engineRef.current?.cycleRadioStation()}
          onOpenActionWheel={() => setShowActionWheel(true)}
          onOpenMultiplayer={() => setShowMultiplayer(true)}
          onUseCamera={() => engineRef.current?.useCameraPhotoCheckin()}
          onOpenLivePartner={() => setShowLivePartner(true)}
          onCycleWeather={() => engineRef.current?.cycleWeather()}
          onOpenWorkshop={() => setShowWorkshop(true)}
          onOpenAaaShowcase={() => setShowAaaShowcase((v) => !v)}
          onQuickSave={() => handleSaveSlot('autosave')}
          onStartJob={(id: RepeatableJobId) => engineRef.current?.startRepeatableJob(id)}
          onCancelMission={() => engineRef.current?.cancelActiveMission()}
          onSelectWeapon={(w: WeaponId) => engineRef.current?.equipWeapon(w)}
        />
      )}

      {(hud.phase === 'paused' || hud.phase === 'wasted') && (
        <PauseModal
          hud={hud}
          authError={authError}
          onResume={() => engineRef.current?.togglePause()}
          onRespawn={() => engineRef.current?.startGame()}
          onSwitchPlatform={handleSelectPlatform}
          onCycleTime={() => engineRef.current?.cycleTimeOfDay()}
          onToggleBloom={() => engineRef.current?.toggleBloom()}
          onToggleGtaFlag={(key: keyof GtaFeatureFlags, enabled: boolean) =>
            engineRef.current?.setGtaFlag(key, enabled)
          }
          onSaveSlot={handleSaveSlot}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onSignInGoogle={() => void handleSignInGoogle()}
          onSignOutGoogle={() => void handleSignOutGoogle()}
        />
      )}

      <AnimatePresence>
        {showFullMap && hud.phase === 'playing' && (
          <BudaiFullMapModal
            key="budai-full-map-modal"
            playerX={hud.playerX}
            playerZ={hud.playerZ}
            playerYaw={hud.playerYaw}
            gpsTarget={hud.gpsTarget}
            blips={hud.blips}
            mission={hud.mission}
            story={hud.story}
            onSetGps={(x, z, name) => engineRef.current?.setGpsTarget(x, z, name)}
            onFastTravel={(x, z, name) => engineRef.current?.teleportTo(x, z, name)}
            onClearGps={() => engineRef.current?.clearGpsTarget()}
            onClose={() => setShowFullMap(false)}
            worldClock={formatWorldClock(hud.worldHour)}
            weatherLabel={formatWeather(hud.weather, hud.weatherLabel)}
          />
        )}
      </AnimatePresence>

      {showActionWheel && hud.phase === 'playing' && (
        <ActionWheelModal
          activeTool={hud.activeTool}
          weapons={hud.weapons}
          radioStation={hud.radioStation}
          cash={hud.cash}
          health={hud.health}
          onSelectTool={(tool) => engineRef.current?.selectTool(tool)}
          onSelectWeapon={(w) => engineRef.current?.equipWeapon(w)}
          onSelectRadio={(st) => engineRef.current?.setRadioStation(st)}
          onClose={() => setShowActionWheel(false)}
        />
      )}

      {showMultiplayer && hud.phase === 'playing' && (
        <MultiplayerModal
          connected={hud.mpConnected}
          connecting={hud.mpConnecting}
          room={hud.mpRoom}
          playerName={hud.mpPlayerName}
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          players={hud.mpPlayers}
          chat={hud.mpChat}
          onRename={(name) => engineRef.current?.setMultiplayerName(name)}
          onCreateRoom={(room, name) => engineRef.current?.createMultiplayerRoom(room, name)}
          onJoinRoom={(room, name) => engineRef.current?.joinMultiplayerRoom(room, name)}
          onLeaveRoom={() => engineRef.current?.leaveMultiplayerRoom()}
          onSendChat={(text) => engineRef.current?.sendMultiplayerChat(text)}
          onTeleportToPlayer={(id) => engineRef.current?.teleportToRemotePlayer(id)}
          onClose={() => setShowMultiplayer(false)}
        />
      )}

      {showLivePartner && hud.phase === 'playing' && (
        <LivePartnerModal
          district={hud.district}
          storyTitle={hud.story.chapterTitle}
          onClose={() => setShowLivePartner(false)}
        />
      )}

      {showWorkshop && hud.phase === 'playing' && (
        <VehicleWorkshopModal
          cash={hud.cash}
          tireGrip={hud.tireGrip}
          weatherLabel={formatWeather(hud.weather, hud.weatherLabel)}
          workshop={hud.workshop}
          onBuyPaint={(hex) =>
            engineRef.current?.purchaseVehiclePaint(hex) ?? { ok: false, message: '引擎未就緒' }
          }
          onBuyPaintFinish={(finish) =>
            engineRef.current?.purchaseVehiclePaintFinish(finish) ?? { ok: false, message: '引擎未就緒' }
          }
          onBuyRim={(style, hex) =>
            engineRef.current?.purchaseVehicleRim(style, hex) ?? { ok: false, message: '引擎未就緒' }
          }
          onBuySpoiler={(spoiler) =>
            engineRef.current?.purchaseVehicleSpoiler(spoiler) ?? { ok: false, message: '引擎未就緒' }
          }
          onBuyNeon={(neonHex) =>
            engineRef.current?.purchaseVehicleNeon(neonHex) ?? { ok: false, message: '引擎未就緒' }
          }
          onBuyHorn={(hornStyle) =>
            engineRef.current?.purchaseVehicleHorn(hornStyle) ?? { ok: false, message: '引擎未就緒' }
          }
          onUpgradeStat={(stat) =>
            engineRef.current?.upgradeVehiclePerformance(stat) ?? { ok: false, message: '引擎未就緒' }
          }
          onClose={() => setShowWorkshop(false)}
        />
      )}

      {showGunShop && hud.phase === 'playing' && (
        <GunShopModal
          cash={hud.cash}
          armor={hud.armor}
          weapons={hud.weapons}
          onBuyWeapon={(wId) =>
            engineRef.current?.purchaseWeapon(wId) ?? { ok: false, message: '引擎未就緒' }
          }
          onBuyAmmo={(wId) =>
            engineRef.current?.purchaseAmmo(wId) ?? { ok: false, message: '引擎未就緒' }
          }
          onBuyArmor={() =>
            engineRef.current?.purchaseGunShopArmor() ?? { ok: false, message: '引擎未就緒' }
          }
          onEquipWeapon={(wId) => engineRef.current?.equipWeapon(wId)}
          onClose={() => setShowGunShop(false)}
        />
      )}

      {hud.phase === 'playing' && showAaaShowcase && (
        <AaaShowcaseDock
          stats={hud.aaaStats}
          perfMetrics={hud.perfMetrics}
          bloomEnabled={hud.bloomEnabled}
          worldHour={hud.worldHour}
          autoTimeCycle={hud.autoTimeCycle}
          timeCycleSpeed={hud.timeCycleSpeed}
          timePhaseLabel={hud.timePhaseLabel}
          catalog={hud.aaaShowcaseCatalog}
          customModels={hud.customModels}
          onSetQuality={(preset) => engineRef.current?.setAaaQualityPreset(preset)}
          onToggleBloom={() => engineRef.current?.toggleBloom()}
          onToggleSsao={() => engineRef.current?.toggleSsao()}
          onOptimizeMaterials={() => engineRef.current?.optimizeAaaMaterials('auto', false)}
          onToggleAutoTimeCycle={() =>
            engineRef.current?.setAutoTimeCycle(!hud.autoTimeCycle)
          }
          onSetTimeCycleSpeed={(speed) => engineRef.current?.setTimeCycleSpeed(speed)}
          onSetWorldHour={(hour) => engineRef.current?.setWorldHour(hour)}
          onTeleportShowcase={(id) => engineRef.current?.teleportToAaaShowcase(id)}
          onSpawnNear={(id) => engineRef.current?.spawnAaaPrefabNearPlayer(id)}
          onClearSpawned={() => engineRef.current?.clearSpawnedAaaProps()}
          onLoadGlbFile={(file) =>
            engineRef.current
              ? engineRef.current.loadCustomGlbFile(file)
              : Promise.reject(new Error('引擎未就緒'))
          }
          onCycleCustomAnim={(id) => engineRef.current?.cycleCustomModelAnimation(id)}
          onTeleportCustom={(id) => engineRef.current?.teleportToCustomModel(id)}
          onRemoveCustom={(id) => engineRef.current?.removeCustomModel(id)}
          onClose={() => setShowAaaShowcase(false)}
        />
      )}

      {hud.phase === 'playing' && hud.lockpick.active && (
        <LockpickModal
          lockpick={hud.lockpick}
          onMovePick={(dir) => engineRef.current?.nudgeLockpick(dir)}
          onTryPin={() => engineRef.current?.attemptLockpickPin()}
          onSmashWindow={() => engineRef.current?.smashLockedVehicleWindow()}
          onCancel={() => engineRef.current?.cancelLockpick()}
        />
      )}
    </div>
  );
}

function FatalErrorTrigger({ error }: { error: Error | null }): null {
  if (error) {
    throw error;
  }
  return null;
}

export default function App() {
  const [fatalError, setFatalError] = useState<Error | null>(null);

  return (
    <MotionConfig reducedMotion="user">
      <I18nProvider>
        <AppErrorBoundary onReset={() => setFatalError(null)}>
          <FatalErrorTrigger error={fatalError} />
          <BudaiAppContent onFatalError={setFatalError} />
        </AppErrorBoundary>
      </I18nProvider>
    </MotionConfig>
  );
}
