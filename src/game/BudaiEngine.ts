import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import {
  AaaQualityPreset,
  BudaiSavePayload,
  CameraMode,
  CloudUserSummary,
  EngineLoadingState,
  GamePhase,
  GtaFeatureFlags,
  HornStyle,
  HudSnapshot,
  IntroState,
  LoadedCustomModelSummary,
  LockpickState,
  MinimapBlip,
  MissionCutsceneState,
  MissionState,
  MissionTaskHudState,
  MobileInputState,
  MpChatMessage,
  PaintFinish,
  PlatformMode,
  PlayerToolId,
  PoliceAlertState,
  PoliceSearchMode,
  ProtagonistId,
  RadioStationId,
  RemotePlayerHud,
  SavedVehicleState,
  SaveSlotId,
  SaveSlotSummary,
  SpoilerStyle,
  StoryDialogue,
  StoryState,
  TimeOfDay,
  TransmissionMode,
  WeatherState,
  WeaponId,
  WeaponInventoryState,
  VehicleKind,
  VehicleWorkshopState,
  WastedReason,
  WheelRimStyle,
} from '../types/game';
import {
  createDefaultWeaponsState,
  deleteCloudSlot,
  deleteLocalSlot,
  getLatestLocalSlot,
  loadAllLocalSlots,
  loadCloudSlots,
  loadLocalWeapons,
  mergeSaveSlots,
  sanitizeSavePayload,
  saveCloudSlot,
  saveLocalSlot,
  saveLocalWeapons,
} from './saveSystem';
import { BgmZone, EngineSoundProfileId, GameAudio, getEngineGearCount, RADIO_STATION_LABELS } from './audio';
import {
  buildBudaiWorld,
  BUDAI_SCHOOL_CAMPUSES,
  WORLD_BOUNDS,
  WorldRefs,
} from './budaiWorld';
import {
  BUDAI_PEDESTRIAN_WALK_ROUTES,
  BUDAI_WATERFRONT_WALK_ROUTES,
  DrivingSurfaceKind,
  classifyDrivingSurface,
  createInitialMultiplayerState,
  evaluateTrafficSignal,
  getAllSignalIntersections,
  getIntersectionAxisSignalMode,
  HWY61_X,
  isNearWaterfront,
  isNightTrafficCautionHour,
  isOnFourLaneMedian,
  PROTAGONIST_ALTIS_VARIANT,
  ROAD_SPANS,
  RoadIntersection,
  sanitizeRoomCode,
  TAIWAN_STREET_CAR_VARIANTS,
  TaiwanStreetCarVariant,
} from './worldLayout';
import {
  applyHumanPose,
  applyShadowLodVisual,
  applyVehicleWorkshopAppearance,
  attachHandgun,
  attachPedestrianPhoneProp,
  attachPedestrianTrashProp,
  attachUmbrella,
  createGltfSupercarVisual,
  createPedestrianSpeechBubble,
  createPlayerNameplate,
  createProtagonistMesh,
  createRealisticHumanMesh,
  createVehicleMesh,
  disposePedestrianPhoneProp,
  disposePedestrianSpeechBubble,
  disposePedestrianTrashProp,
  GltfSupercarVariant,
  HumanPose,
  HumanVisual,
  populateVehicleWithNpcCrew,
  preloadGltfSupercarAssets,
  syncHumanWeaponVisual,
  VehicleVisual,
} from './models';
import {
  createCoastalEnvTexture,
  createContactShadowTexture,
  createCrackedGlassTexture,
  createSmokeParticleTexture,
} from './textures';
import {
  DAY_HOURS_PER_SEC,
  RainSystem,
  SkyFrame,
  WEATHER_LABEL,
  WeatherDirector,
  createSkyFrame,
  formatTimePhaseLabel,
  hourForPreset,
  presetForHour,
  sampleSky,
} from './skyCycle';
import {
  computeRealisticBrakingStep,
  computeUpgradedSpecs,
  evaluateDriftAndDriveDynamics,
  evaluateTireFrictionAndSlip,
  getBaseSpecsForKind,
  getUpgradeCost,
  HORN_OPTIONS,
  interpolateRoadSurface,
  interpolateWeatherDrivingPhysics,
  NEON_OPTIONS,
  PAINT_FINISH_OPTIONS,
  PAINT_OPTIONS,
  RIM_COLOR_OPTIONS,
  RIM_STYLE_OPTIONS,
  SPOILER_OPTIONS,
  WORKSHOP_MAX_UPGRADE_LEVEL,
} from './workshopAndWeather';
import {
  AaaAssetManager,
  AaaChunkStreamer,
  buildAaaStats,
  disposeOwnedObject3D,
  getAaaQualityConfig,
  MAX_OFFLINE_GC_DISPOSES_PER_FRAME,
  OFFLINE_GC_DELAY_SEC,
} from './aaaAssetPipeline';
import {
  AAA_PREFAB_CATALOG,
  buildAaaPrefabInstance,
  createBudaiAaaPlacements,
  createSharedAaaPalette,
  SharedAaaPalette,
} from './aaaPrefabs';
import {
  CompressedTextureCodec,
  MaterialCompressionReport,
  SsaoQualityTier,
  evaluateAdaptiveSsaoTier,
  evaluateShadowLodTier,
  getShadowLodThresholds,
  optimizeSceneMaterials,
} from './aaaShadowAndCompression';
import {
  DEFAULT_GTA_FLAGS,
  ENGINE_STARTUP_DURATION_SEC,
  FrameProfiler,
  GUN_SHOP_ARMOR_GAIN,
  GUN_SHOP_ARMOR_PRICE,
  GovernorHysteresisState,
  IdleAnimationManager,
  MissionCutscenePreset,
  ObbOverlapResult,
  PEDESTRIAN_INTERACTION_CLEANUP_DIST_M,
  PedestrianIdleActivity,
  PedestrianReactionKind,
  PedestrianWaterfrontActivity,
  RepeatableJobId,
  RepeatableJobTemplate,
  WANTED_COOLDOWN_MAX_SEC,
  WEAPON_CATALOG,
  buildMissionCutscenePreset,
  checkVehicleObbOverlap,
  checkVehicleObbVsAabb,
  TrafficObstacleProbe,
  TrafficSpawnOccupiedVehicle,
  CrashImpactZone,
  RealisticCrashInput,
  RealisticCrashResult,
  computeCrashDamageAndExplosion,
  computeRealisticCrashDamage,
  computeExplosionBlastFactor,
  computePedestrianEnvironmentFactor,
  computeRealisticCoastingSpeed,
  computeSirenDopplerShift,
  computeTrafficDensityMultiplier,
  computeWantedResponsePlan,
  evaluateCounterSteerAssist,
  evaluateEngineStartupEnvelope,
  evaluateGovernorStep,
  evaluateMissionHoldTask,
  evaluatePedestrianHornOrProximityReaction,
  evaluatePedestrianWaterfrontCycle,
  evaluatePoliceSearchAndThreat,
  evaluateShiftOrBrakeDamageAudio,
  evaluateTrafficVehicleAi,
  evaluateVehicleGearAndRpm,
  findSafeTrafficRespawnAlongCoord,
  generateRepeatableJob,
  getHornReactionRangeMeters,
  getVehicleHalfExtents,
  getVehicleMassKg,
  getVehiclePhysicsProfile,
  pickChiayiHornReactionLine,
  resolveMissionTaskConfig,
  selectDiverseTrafficSpawnSpec,
  shouldCleanupPedestrianInteraction,
  shouldPedestrianYieldToPlayer,
} from './gtaSystems';

const BudaiCoastalShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.11 },
    uSaturation: { value: 1.16 },
    uWarmth: { value: 0.048 },
    uVignette: { value: 0.34 },
    uSlipBlur: { value: 0.0 },
    uSlipTime: { value: 0.0 },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uSharpen: { value: 0.48 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uWarmth;
    uniform float uVignette;
    uniform float uSlipBlur;
    uniform float uSlipTime;
    uniform vec2 uTexelSize;
    uniform float uSharpen;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;
      vec2 uv = (vUv - 0.5) * 2.0;
      float dist = dot(uv, uv);

      // Contrast-Adaptive Sharpening (CAS-inspired) to eliminate post-FXAA softness
      if (uSharpen > 0.01 && uSlipBlur < 0.25) {
        vec3 n = texture2D(tDiffuse, clamp(vUv + vec2(0.0, uTexelSize.y), 0.0, 1.0)).rgb;
        vec3 s = texture2D(tDiffuse, clamp(vUv - vec2(0.0, uTexelSize.y), 0.0, 1.0)).rgb;
        vec3 e = texture2D(tDiffuse, clamp(vUv + vec2(uTexelSize.x, 0.0), 0.0, 1.0)).rgb;
        vec3 w = texture2D(tDiffuse, clamp(vUv - vec2(uTexelSize.x, 0.0), 0.0, 1.0)).rgb;
        vec3 mn = min(col, min(min(n, s), min(e, w)));
        vec3 mx = max(col, max(max(n, s), max(e, w)));
        vec3 amp = clamp(min(mn, 1.0 - mx) / max(mx, vec3(0.001)), 0.0, 1.0);
        vec3 weight = amp * (-0.125 * uSharpen);
        col = clamp((col + (n + s + e + w) * weight) / (1.0 + 4.0 * weight), 0.0, 1.0);
      }

      if (uSlipBlur > 0.008) {
        float radialMask = smoothstep(0.45, 1.32, dist);
        float jitter = 1.0 + 0.12 * sin(uSlipTime * 28.0);
        vec2 dir = normalize(uv + vec2(0.0001)) * radialMask * uSlipBlur * 0.015 * jitter;
        vec3 blurSum = col * 0.42;
        blurSum += texture2D(tDiffuse, clamp(vUv - dir * 0.45, 0.0, 1.0)).rgb * 0.29;
        blurSum += texture2D(tDiffuse, clamp(vUv + dir * 0.45, 0.0, 1.0)).rgb * 0.29;
        float rShift = texture2D(tDiffuse, clamp(vUv + dir * 0.95, 0.0, 1.0)).r;
        float bShift = texture2D(tDiffuse, clamp(vUv - dir * 0.95, 0.0, 1.0)).b;
        vec3 chroma = vec3(rShift, blurSum.g, bShift);
        blurSum = mix(blurSum, chroma, clamp(uSlipBlur * 0.52, 0.0, 0.52));
        col = mix(col, blurSum, clamp(radialMask * (0.25 + uSlipBlur * 0.35), 0.0, 0.55));
      }

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      // Subtle GTA 6 Vice/Coastal warm golden highlights + cool shadow split
      vec3 warmHighlight = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.35, 1.0 - uWarmth * 0.65);
      vec3 coolShadow = vec3(0.96, 0.99, 1.04);
      col *= mix(coolShadow, warmHighlight, smoothstep(0.18, 0.82, luma));
      float overloadVignette = uVignette + uSlipBlur * 0.14;
      col *= 1.0 - dist * overloadVignette * 0.36;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

class BudaiAdaptiveSSAOPass extends SSAOPass {
  public excludedObjects: THREE.Object3D[];
  public ssaoScale = 0.78;
  private prevVisible: boolean[] = [];

  constructor(
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
    excludedObjects: THREE.Object3D[]
  ) {
    super(scene, camera, width, height, 12);
    this.excludedObjects = excludedObjects;
  }

  public override setSize(width: number, height: number): void {
    const w = Math.max(128, Math.round(width * this.ssaoScale));
    const h = Math.max(128, Math.round(height * this.ssaoScale));
    super.setSize(w, h);
  }

  public override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean
  ): void {
    const ssaoMat = (this as unknown as { ssaoMaterial?: THREE.ShaderMaterial }).ssaoMaterial;
    if (ssaoMat) {
      ssaoMat.uniforms['cameraProjectionMatrix']?.value.copy(this.camera.projectionMatrix);
      ssaoMat.uniforms['cameraInverseProjectionMatrix']?.value.copy(
        this.camera.projectionMatrixInverse
      );
    }
    for (let i = 0; i < this.excludedObjects.length; i++) {
      const obj = this.excludedObjects[i];
      this.prevVisible[i] = obj.visible;
      obj.visible = false;
    }
    try {
      super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    } finally {
      for (let i = 0; i < this.excludedObjects.length; i++) {
        this.excludedObjects[i].visible = this.prevVisible[i];
      }
    }
  }
}

interface VehicleEntity {
  id: number;
  kind: VehicleKind;
  name: string;
  colorHex: number;
  rimStyle: WheelRimStyle;
  rimColorHex: number;
  paintFinish: PaintFinish;
  spoilerStyle: SpoilerStyle;
  neonColorHex: number | null;
  hornStyle: HornStyle;
  accelLevel: number;
  topSpeedLevel: number;
  handlingLevel: number;
  nitroLevel: number;
  nitroDrainMult: number;
  nitroBoostMult: number;
  nitroRegenMult: number;
  driftAngle: number;
  streetVariant?: TaiwanStreetCarVariant;
  gltfModelVariant?: GltfSupercarVariant;
  customEngineProfile?: EngineSoundProfileId;
  visual: VehicleVisual;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  radius: number;
  isPolice: boolean;
  aiAxis: 'x' | 'z';
  aiDir: 1 | -1;
  aiLaneCoord: number;
  aiBaseRoute: number;
  aiRouteMin: number;
  aiRouteMax: number;
  aiCruiseSpeed?: number;
  aiLaneOffset?: number;
  aiLanes?: 2 | 4;
  aiBraking?: boolean;
  aiTurnCooldown?: number;
  aiTurnArc?: {
    fromX: number;
    fromZ: number;
    ctrlX: number;
    ctrlZ: number;
    toX: number;
    toZ: number;
    nextAxis: 'x' | 'z';
    nextDir: 1 | -1;
    nextBaseRoute: number;
    nextRouteMin: number;
    nextRouteMax: number;
    nextLanes: 2 | 4;
    nextLaneCoord: number;
    t: number;
    arcLen: number;
    steerAngle: number;
  };
  occupiedByPlayer: boolean;
  driverRemoved: boolean;
  isParkedLocked?: boolean;
  tierRank: 0 | 1 | 2;
  flashTimer: number;
  glassHp: number;
  damage: number;
  smokeAccum?: number;
  exploded?: boolean;
  fireTimer?: number;
  wreckBurnTimer?: number;
  currentGear?: number;
  manualGear?: number;
  shiftTimer?: number;
  downshiftDragTimer?: number;
  startupTimer?: number;
  startupDuration?: number;
  engineRpm?: number;
  prevThrottle?: boolean;
  stallTimer?: number;
  backfireCooldown?: number;
  damageAudioCooldown?: number;
  brakePressure?: number;
  reverseHoldTimer?: number;
  driftAngularVel?: number;
}

interface RemoteMpStatePacket {
  id: string;
  name: string;
  protagonist: ProtagonistId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  inVehicle: boolean;
  vehicleKind: VehicleKind | null;
  vehicleColor: number;
  vehicleName: string;
  animState: 'idle' | 'walk' | 'run' | 'drive_car' | 'drive_scooter';
  district: string;
  flashlightOn?: boolean;
}

interface RemoteMpVisual {
  state: RemoteMpStatePacket;
  root: THREE.Group;
  humanVisual: HumanVisual;
  vehicleVisual: VehicleVisual | null;
  vehicleKind: VehicleKind | null;
  vehicleColor: number;
  nameplate: THREE.Sprite;
  renderX: number;
  renderY: number;
  renderZ: number;
  renderYaw: number;
  animTime: number;
}

interface NpcPedestrian {
  visual: HumanVisual;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  animTime: number;
  tierRank: 0 | 1 | 2;
  isStudent?: boolean;
  isRunning?: boolean;
  fleeTimer?: number;
  dodgeOffsetX?: number;
  dodgeOffsetZ?: number;
  dodgeTargetX?: number;
  dodgeTargetZ?: number;
  dodgeTimer?: number;
  reactionCooldown?: number;
  chatLookTimer?: number;
  chatYaw?: number;
  speechSprite?: THREE.Sprite | null;
  speechTimer?: number;
  activeReaction?: PedestrianReactionKind;
  nearWaterfront?: boolean;
  waterfrontSeaYaw?: number;
  waterfrontActivity?: PedestrianWaterfrontActivity;
  waterfrontTimer?: number;
  waterfrontCycleAccum?: number;
  waterfrontCycleCount?: number;
  hasWaterfrontProp?: boolean;
  idleActivity?: PedestrianIdleActivity;
  idleTimer?: number;
  idleCooldown?: number;
  idlePauseTimer?: number;
  idlePauseCooldown?: number;
  hasPhoneProp?: boolean;
}

interface StoryChapterDef {
  chapter: number;
  title: string;
  objective: string;
  targetX: number;
  targetZ: number;
  triggerRadius: number;
  reward: number;
  wantedGain: number;
  clearWantedOnComplete?: boolean;
  dialogue: StoryDialogue;
}

const BUDAI_STORY_CHAPTERS: StoryChapterDef[] = [
  {
    chapter: 1,
    title: '第 1 章：港灣暗流',
    objective: '駕車跨越布新橋，前往「高跟鞋教堂海景公園」北側與線人會合',
    targetX: -790,
    targetZ: -240,
    triggerRadius: 16,
    reward: 1800,
    wantedGain: 0,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '搭檔通訊',
      accentColor: '#fb7185',
      line: '阿海，漁會加密帳冊被扣在高跟鞋教堂北側。馬上發動車子過布新橋，別讓港口巡邏隊搶先！',
      weatherLines: {
        clear: '阿海，今天海面平靜，漁會帳冊還在高跟鞋教堂北側。過布新橋時看好港口巡邏船，別讓他們搶先！',
        overcast: '阿海，天色轉陰海風變冷了，漁會帳冊還在高跟鞋教堂北側。趁能見度不錯快點過布新橋！',
        thunderstorm: '阿海！雷陣雨傾盆而下，布新橋面全是積水反光、輪胎會打滑，過橋收點油門別讓巡邏隊抓到空檔！',
        haze: '阿海，今天海岸起霧霾、視線有點白茫茫，過布新橋開好車燈再找線人！',
      },
    },
  },
  {
    chapter: 2,
    title: '第 2 章：蚵市香火',
    objective: '返回布袋市區「嘉應廟牌樓廣場」找廟前線人取得第二份密鑰',
    targetX: 525,
    targetZ: -195,
    triggerRadius: 14,
    reward: 2000,
    wantedGain: 0,
    dialogue: {
      speaker: '阿海 Ah-Hai',
      role: '行動主導',
      accentColor: '#38bdf8',
      line: '線人把一半金鑰寄放在嘉應廟旁攤位。沿中山路切進市區拿鑰匙，順便避開港警視線。',
      weatherLines: {
        clear: '線人把金鑰寄在嘉應廟旁的攤位，今天攤子擺得滿滿的，人多正好混進去。沿中山路走，別太顯眼。',
        overcast: '多雲時陰的天氣剛好幫我們遮掩行蹤，沿中山路切進嘉應廟攤位，拿到鑰匙馬上閃。',
        thunderstorm: '雷陣雨把嘉應廟前的攤子都吹收了，路面反光又滑，貼著屋簷煞車走，別被甩進港口！',
        haze: '霧霾壓在布袋市區上空，嘉應廟牌樓霧霧的，照著雷達導航慢慢切進巷口拿鑰匙。',
      },
    },
  },
  {
    chapter: 3,
    title: '第 3 章：鐘聲暗號',
    objective: '前往「布袋國小」大門前校道，回收教師聯絡人留下的學區地圖',
    targetX: 650,
    targetZ: 48,
    triggerRadius: 14,
    reward: 2200,
    wantedGain: 0,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '搭檔通訊',
      accentColor: '#fb7185',
      line: '聯絡人把布袋海岸密道的備份放到布袋國小門前了，放學鐘聲剛響，過去拿了趕緊往北走！',
    },
  },
  {
    chapter: 4,
    title: '第 4 章：洲南白金',
    objective: '衝往「洲南鹽場結晶池」奪回藏在鹽堆中的交易硬碟',
    targetX: 700,
    targetZ: -610,
    triggerRadius: 16,
    reward: 2800,
    wantedGain: 1,
    dialogue: {
      speaker: '阿海 Ah-Hai',
      role: '行動主導',
      accentColor: '#38bdf8',
      line: '硬碟就在洲南鹽場鹽山之間！警方已經察覺異動，拿完立刻準備撤回市區！',
    },
  },
  {
    chapter: 5,
    title: '第 5 章：塗裝洗牌',
    objective: '全速駛入「布袋塗裝修車廠」更換車色，洗掉警方追蹤',
    targetX: 525,
    targetZ: 120,
    triggerRadius: 10,
    reward: 2500,
    wantedGain: 0,
    clearWantedOnComplete: true,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '搭檔通訊',
      accentColor: '#fb7185',
      line: '警車緊咬著不放！直接開進太平路旁的塗裝修車廠重新噴漆，馬上就能消除追蹤訊號！',
      weatherLines: {
        clear: '警車還緊咬著不放！直接開進太平路旁的塗裝修車廠重新噴漆，馬上就能消除追蹤訊號！',
        thunderstorm: '雷陣雨讓路面抓地力掉很多，小心別失控！直接滑進太平路旁的塗裝修車廠重新噴漆消除通緝！',
      },
    },
  },
  {
    chapter: 6,
    title: '第 6 章：西濱狂飆',
    objective: '從 172 交流道駛上「台61線西濱高架橋」北段追蹤載貨車隊',
    targetX: HWY61_X,
    targetZ: -1200,
    triggerRadius: 22,
    reward: 3200,
    wantedGain: 0,
    dialogue: {
      speaker: '阿海 Ah-Hai',
      role: '行動主導',
      accentColor: '#38bdf8',
      line: '車身煥然一新！上 172 交流道單線匝道直衝台61線高架橋，這條 17.6 公里真實西濱直線正是我們的賽道！',
    },
  },
  {
    chapter: 7,
    title: '第 7 章：過溝建德',
    objective: '下過溝交流道前往「過溝建德宮」前廣場攔截北岸走私接頭人',
    targetX: 1260,
    targetZ: -4055,
    triggerRadius: 16,
    reward: 3500,
    wantedGain: 1,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '搭檔通訊',
      accentColor: '#fb7185',
      line: '對方車隊從過溝建德宮方向切出去了，趕在廟埕集結前攔下他們的副手！',
    },
  },
  {
    chapter: 8,
    title: '第 8 章：風車海岸',
    objective: '沿北岸防汛道路衝往「北布袋風力發電群」截取衛星訊號',
    targetX: 900,
    targetZ: -4320,
    triggerRadius: 18,
    reward: 3800,
    wantedGain: 0,
    dialogue: {
      speaker: '阿海 Ah-Hai',
      role: '行動主導',
      accentColor: '#38bdf8',
      line: '過溝國小、過溝國中西側就是大風車海堤，海風強到快吹翻車頂——把轉發器架設起來！',
      weatherLines: {
        clear: '晴天的海堤風很大，但視野很好。過溝國中小西側就是大風車海堤，把轉發器架起來！',
        overcast: '多雲時陰的海風壓低了海面水氣，風車葉片呼呼作響。把轉發器架起來就準備撤離！',
        thunderstorm: '雷陣雨中的風車海堤超滑又打雷！轉發器架好就撤，入彎前早點煞車！',
        haze: '霧霾讓整排風車只剩半截輪廓，照著路標進堤防把轉發器架好！',
      },
    },
  },
  {
    chapter: 9,
    title: '第 9 章：新塭魚韻',
    objective: '趕往「新塭水產聚落」與新塭國小東側清查偽造貨櫃單',
    targetX: 310,
    targetZ: 3340,
    triggerRadius: 16,
    reward: 4000,
    wantedGain: 1,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '搭檔通訊',
      accentColor: '#fb7185',
      line: '貨單源頭指向新塭養殖集貨中心，沿嘉29或台17線一路南下就能直達，趕快過去截圖存證！',
    },
  },
  {
    chapter: 10,
    title: '第 10 章：東港大寮',
    objective: '沿台17線與 172 縣道切入「大寮振寮聚落」避開路檢並會合',
    targetX: 2215,
    targetZ: -18,
    triggerRadius: 18,
    reward: 4200,
    wantedGain: 0,
    dialogue: {
      speaker: '阿海 Ah-Hai',
      role: '行動主導',
      accentColor: '#38bdf8',
      line: '省道設了臨檢，沿四線道 172 縣道東行切往大寮農漁聚落與貴林國小之間的稻田小路，警察追不上來！',
    },
  },
  {
    chapter: 11,
    title: '第 11 章：景山田野',
    objective: '前往布袋最東端「景山國小」前農路領取關鍵航運密碼',
    targetX: 3710,
    targetZ: -660,
    triggerRadius: 18,
    reward: 4500,
    wantedGain: 0,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '搭檔通訊',
      accentColor: '#fb7185',
      line: '老船長退休後住在景山國小附近，他手里有所有外港暗哨的無線電頻率！',
    },
  },
  {
    chapter: 12,
    title: '第 12 章：龍江海堤',
    objective: '折返西岸衝上「龍江海堤景觀公路」攔截南下接駁車隊',
    targetX: 124,
    targetZ: 1480,
    triggerRadius: 18,
    reward: 4800,
    wantedGain: 1,
    dialogue: {
      speaker: '阿海 Ah-Hai',
      role: '行動主導',
      accentColor: '#38bdf8',
      line: '船隊已經南下龍江漁村外海！沿著嘉29海堤消波塊旁一路南飆，別讓海巡和敵方先碰頭！',
    },
  },
  {
    chapter: 13,
    title: '第 13 章：新岑守護',
    objective: '高速通過「新岑國小」南堤入口，切斷對方的陸路接應線',
    targetX: 40,
    targetZ: 2480,
    triggerRadius: 16,
    reward: 5000,
    wantedGain: 1,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '搭檔通訊',
      accentColor: '#fb7185',
      line: '新岑國小門口發現接駁休旅車蹤跡，壓過去逼停他們的車隊！',
    },
  },
  {
    chapter: 14,
    title: '第 14 章：好美里密碼',
    objective: '衝抵「好美里 3D 彩繪村廣場」解密最終碼頭與潮汐座標',
    targetX: -1620,
    targetZ: 4415,
    triggerRadius: 16,
    reward: 6000,
    wantedGain: 1,
    dialogue: {
      speaker: '阿海 Ah-Hai',
      role: '行動主導',
      accentColor: '#38bdf8',
      line: '就差最後一步！在好美里彩繪村與好美國小旁解密，馬上就能鎖定商港主船的位置！',
    },
  },
  {
    chapter: 15,
    title: '第 15 章：長堤終局決戰',
    objective: '全速衝入「布袋商港外防波堤燈塔」攔截接應渡輪！',
    targetX: -2420,
    targetZ: 495,
    triggerRadius: 18,
    reward: 12000,
    wantedGain: 2,
    clearWantedOnComplete: true,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '布袋終章',
      accentColor: '#fb7185',
      line: '商港長堤的客貨渡輪正在鳴笛準備離岸！踩死油門加氮氣衝向防波堤燈塔，拿下線索後立刻南下追擊台南北門！',
    },
  },
  {
    chapter: 16,
    title: '第 16 章：跨海赴北門',
    objective: '沿台61線南下北門交流道或跨越台17線五王大橋，前往台南「南鯤鯓代天府」廟埕',
    targetX: -1375,
    targetZ: 10105,
    triggerRadius: 18,
    reward: 6500,
    wantedGain: 0,
    dialogue: {
      speaker: '阿海 Ah-Hai',
      role: '跨縣追擊',
      accentColor: '#38bdf8',
      line: '幕後金主連夜沿西濱撤進台南北門！開上台61線一路往南切出八掌溪出海口，在南鯤鯓代天府前攔下接頭人！',
    },
  },
  {
    chapter: 17,
    title: '第 17 章：水晶映夕照',
    objective: '穿越北門遊客中心前往「北門水晶教堂」湖畔廣場，奪取加密海防發報器',
    targetX: -1680,
    targetZ: 12120,
    triggerRadius: 16,
    reward: 7500,
    wantedGain: 1,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '搭檔通訊',
      accentColor: '#fb7185',
      line: '對方把最後一台海上加密中繼站藏在北門水晶教堂水岸！拿到就沿濱海路往南衝進井仔腳！',
    },
  },
  {
    chapter: 18,
    title: '第 18 章：井仔腳黃金海鹽',
    objective: '衝抵台南北門最南端「井仔腳瓦盤鹽田」，收網最後的走私貨倉！',
    targetX: -1720,
    targetZ: 13000,
    triggerRadius: 18,
    reward: 15000,
    wantedGain: 0,
    clearWantedOnComplete: true,
    dialogue: {
      speaker: '阿海 & 小嵐',
      role: '南瀛收網・轉戰全縣',
      accentColor: '#34d399',
      line: '日落灑在井仔腳瓦盤鹽田的七彩鹽堆上——拿下這座鹽倉後，更大的幕後集團正沿台82與阿里山線撤退！',
    },
  },
  {
    chapter: 19,
    title: '第 19 章：東石漁人截擊',
    objective: '沿台17線北衝「東石漁人碼頭・彩霞海堤」，截獲外港洗錢貨輪的加密衛星鑰匙',
    targetX: -2090,
    targetZ: -8310,
    triggerRadius: 24,
    reward: 8500,
    wantedGain: 1,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '全縣主線追擊',
      accentColor: '#fb7185',
      line: '東石漁人碼頭外海停著接應母船！沿台17線一路北飆過鰲鼓前緣，把甲板上的衛星金鑰搶下來！',
    },
  },
  {
    chapter: 20,
    title: '第 20 章：朴子配天暗樁',
    objective: '沿縣道168線東進「朴子配天宮・海通路商圈」，於廟埕巷口破解資金流向帳簿',
    targetX: 9245,
    targetZ: -9695,
    triggerRadius: 24,
    reward: 9000,
    wantedGain: 0,
    dialogue: {
      speaker: '阿海 Ah-Hai',
      role: '行動主導',
      accentColor: '#38bdf8',
      line: '金流線索指向朴子配天宮後街當鋪！沿 168 線直進朴子市區，切進巷口把總帳搶在銷毀前拷貝出來。',
    },
  },
  {
    chapter: 21,
    title: '第 21 章：高鐵太保風暴',
    objective: '全速進駐「高鐵嘉義站・太保特區」外環道，攔截準備搭高鐵北逃的核心財務長',
    targetX: 17010,
    targetZ: -9080,
    triggerRadius: 28,
    reward: 10500,
    wantedGain: 2,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '搭檔通訊',
      accentColor: '#fb7185',
      line: '目標已刷卡進高鐵嘉義站接駁道！油門踩到底切過故宮南院大道，把車橫在站前攔下這班特快！',
    },
  },
  {
    chapter: 22,
    title: '第 22 章：噴水圓環狂飆',
    objective: '殺入「嘉義中央噴水圓環・文化路夜市」，甩開市區警網並在圓環前宣告主權',
    targetX: 29980,
    targetZ: -11360,
    triggerRadius: 28,
    reward: 12000,
    wantedGain: 1,
    clearWantedOnComplete: true,
    dialogue: {
      speaker: '阿海 Ah-Hai',
      role: '行動主導',
      accentColor: '#38bdf8',
      line: '整座嘉義市區的霓虹都在閃爍！繞進中央噴水圓環，在文化路夜市眾目睽睽下把幕後名單公開！',
    },
  },
  {
    chapter: 23,
    title: '第 23 章：曾文湖畔對決',
    objective: '沿台3線與山區聯絡道抵達「大埔曾文水庫・湖濱觀景壩」，攔阻走私直升機補給車隊',
    targetX: 44890,
    targetZ: 8795,
    triggerRadius: 32,
    reward: 14000,
    wantedGain: 1,
    dialogue: {
      speaker: '小嵐 Xiao-Lan',
      role: '搭檔通訊',
      accentColor: '#fb7185',
      line: '他們棄車改走大埔曾文水庫大壩想從水上機場撤離！過觸口後沿大埔山道壓下去，截斷後勤車隊！',
    },
  },
  {
    chapter: 24,
    title: '第 24 章：阿里山雲海終戰',
    objective: '沿台18線阿里山公路攀升至海拔 860m「阿里山神木站」雲海之巔，奪回全部加密核心！',
    targetX: 66040,
    targetZ: -14735,
    triggerRadius: 34,
    reward: 25000,
    wantedGain: 0,
    clearWantedOnComplete: true,
    dialogue: {
      speaker: '阿海 & 小嵐',
      role: '嘉義全境傳奇終章',
      accentColor: '#34d399',
      line: '從布袋港海平面一路攀上 860 公尺阿里山神木車站——退低檔補滿扭力衝過雲海彎道，整座嘉義縣山海都將銘記今晚！',
    },
  },
];

interface PooledParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
  r: number;
  g: number;
  b: number;
}

interface PoliceOfficer {
  id: number;
  visual: HumanVisual;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  shootCooldown: number;
  animTime: number;
  alive: boolean;
  deadTimer: number;
}

interface PooledBulletSlot {
  active: boolean;
  owner: 'police' | 'player';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
}

const PARTICLE_POOL_SIZE = 256;
const BULLET_POOL_SIZE = 64;
const STREET_LIGHT_POOL_SIZE = 6;

// 自適應解析度下限：畫質幾乎無感，但能保住 60FPS
const MIN_RENDER_SCALE = 0.7;
// 目標畫面間隔：固定 60FPS 節奏（高刷新螢幕會略過多餘的幀）
const FRAME_INTERVAL_MS = 1000 / 60;
// 切換時段時，時間以每秒 3 小時的速度平滑推進（不會瞬間跳變）
const HOUR_TWEEN_RATE = 3;
// 環境反射淡出／淡入各需要的秒數
const ENV_FADE_SEC = 1.2;
const WEATHER_ORDER: WeatherState[] = ['clear', 'overcast', 'thunderstorm', 'haze'];

// 模組級複用暫存數學物件：嚴禁在每幀更新迴圈內重複 new Vector3/Quaternion/Matrix4/Color
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _vec3Scale = new THREE.Vector3();
const _quatA = new THREE.Quaternion();
const _mat4A = new THREE.Matrix4();
const _colorA = new THREE.Color();
const _charredColor = new THREE.Color(0x16161a);
const _zeroScaleMat = new THREE.Matrix4().makeScale(0, 0, 0);

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class BudaiEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private pmremGenerator!: THREE.PMREMGenerator;
  private currentEnvMap: THREE.Texture | null = null;
  private skyDome!: THREE.Mesh;
  private skyDomeMat!: THREE.ShaderMaterial;
  private currentSkyTex: THREE.Texture | null = null;

  private composer: EffectComposer | null = null;
  private ssaoPass: BudaiAdaptiveSSAOPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private vignettePass: ShaderPass | null = null;
  private fxaaPass: ShaderPass | null = null;
  private studioEnvRT: THREE.WebGLRenderTarget | null = null;
  private aaaPreset: AaaQualityPreset = 'high';
  private aaaPalette!: SharedAaaPalette;
  private aaaStreamer!: AaaChunkStreamer;
  private aaaAssetManager!: AaaAssetManager;
  private spawnedAaaSeq = 1;
  private ssaoEnabled = true;
  private currentSsaoTier: SsaoQualityTier = 'off';
  private shadowDynamicCount = 0;
  private shadowBakedCount = 0;
  private shadowLodAccum = 0;
  private compressedTexturesToDispose: THREE.CompressedTexture[] = [];
  private lastCompressionReport: MaterialCompressionReport = {
    codec: 'none',
    codecLabel: '未壓縮 RGBA8',
    materialsScanned: 0,
    materialsOptimized: 0,
    texturesCompressed: 0,
    rawBytesBefore: 0,
    compressedBytesAfter: 0,
    memorySavedBytes: 0,
    memorySavedMb: 0,
  };

  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private interiorLight!: THREE.PointLight;
  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;
  private streetLightPool: THREE.PointLight[] = [];
  private streetLightAccum = 0;
  private vehicleHeadlight!: THREE.SpotLight;
  private vehicleHeadlightTarget!: THREE.Object3D;
  private world!: WorldRefs;
  private audio = new GameAudio();

  private playerVisuals!: Record<ProtagonistId, HumanVisual>;
  private activeProtagonist: ProtagonistId = 'ahhai';
  private protagonistSavedPos: Record<ProtagonistId, { x: number; y: number; z: number; yaw: number }> = {
    ahhai: { x: -92, y: 0, z: 16, yaw: Math.PI },
    xiaolan: { x: -790, y: 0, z: -220, yaw: 0.4 },
  };
  private vehicles: VehicleEntity[] = [];
  private pedestrians: NpcPedestrian[] = [];
  private policeOfficers: PoliceOfficer[] = [];
  private bulletPool: PooledBulletSlot[] = Array.from({ length: BULLET_POOL_SIZE }, () => ({
    active: false,
    owner: 'police' as const,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    damage: 10,
  }));
  private bulletPoolCursor = 0;
  private bulletPoolMesh!: THREE.InstancedMesh;
  private bulletMatrixDirty = false;
  private particlePool: PooledParticleSlot[] = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    gravity: 0,
    life: 0,
    maxLife: 1,
    scaleStart: 0.5,
    scaleEnd: 2.0,
    r: 1,
    g: 1,
    b: 1,
  }));
  private particlePoolCursor = 0;
  private particlePoolMesh!: THREE.InstancedMesh;
  private particleBufferDirty = false;
  private contactShadowTex!: THREE.CanvasTexture;
  private smokeTex!: THREE.CanvasTexture;
  private crackedGlassTex!: THREE.CanvasTexture;
  private missionWaypointMesh!: THREE.Mesh;
  private gpsWaypointMesh!: THREE.Mesh;
  private storyWaypointMesh!: THREE.Mesh;

  // Game State
  private phase: GamePhase = 'title';
  private wastedReason: WastedReason = 'wasted';
  private wastedSlowMoTimer = 0;
  private policeBustTimer = 0;
  private platform: PlatformMode;
  private bloomEnabled = false;
  private timeOfDay: TimeOfDay = 'sunset';
  private worldHour = 18;
  private autoTimeCycle = true;
  private timeCycleSpeed = 1;
  private skyFrame: SkyFrame = createSkyFrame();
  private weather = new WeatherDirector();
  private rain!: RainSystem;
  private envBucket: TimeOfDay | null = null;
  private envCooldown = 0;
  // 環境反射淡入淡出：時段切換時先淡出舊反射，換貼圖後再淡入，避免瞬間跳變
  private envFade = 1;
  private envFadeDir: -1 | 0 | 1 = 0;
  private pendingBucket: TimeOfDay | null = null;
  private currentEnvRT: THREE.WebGLRenderTarget | null = null;
  private renderScale = 1;
  private lowFpsWindows = 0;
  private lastFrameStampMs = 0;
  private wading = false;
  private hourTarget: number | null = null;
  private signalTime = 0;
  private signalIntersections: RoadIntersection[] = getAllSignalIntersections();
  private highFpsWindows = 0;
  private aiFrameCounter = 0;
  private lastSkyMaterialSyncStamp = -10;
  private cameraMode: CameraMode = 'chase';
  private activeTool: PlayerToolId = 'unarmed';
  private flashlightOn = false;
  private cameraFlashTimer = 0;

  // Sky-Zoom Protagonist Switch Transition
  private skyZoomTimer = 0;
  private readonly skyZoomDuration = 1.35;
  private skyZoomFrom = new THREE.Vector3();
  private skyZoomTo = new THREE.Vector3();

  private cash = 1200;
  private health = 100;
  private armor = 50;
  private wantedLevel = 0;
  private wantedCooldown = 0;
  private policeThreat = 0;
  private policeInSight = false;
  private policeSearchMode: PoliceSearchMode = 'idle';
  private policeActiveUnits = 0;
  private lastKnownPlayerX = -92;
  private lastKnownPlayerZ = 16;
  private policeSearchPhase = 0;
  private policeAlertToastMode: PoliceSearchMode = 'idle';
  private nitro = 100;
  private packagesFound = 0;
  private salvageFound = 0;
  private speedTrapsCleared = 0;
  private speedTrapToastCooldown = 0;
  private saltBags = 0;
  private saltDryingActive = false;
  private saltDryingElapsed = 0;
  private readonly saltDryingDuration = 10;

  // Player On-Foot State (Start right outside 布袋觀光魚市 & 布新橋!)
  private playerX = -92;
  private playerY = 0;
  private playerZ = 16;
  private playerVy = 0;
  private playerYaw = Math.PI;
  private walkAnimTime = 0;
  private lastAnimState: 'idle' | 'walk' | 'run' | 'drive_car' | 'drive_scooter' = 'idle';
  private currentVehicle: VehicleEntity | null = null;
  private lastDrivenVehicleId: number | null = 1;
  private uiBlockingInput = false;
  private airborneTime = 0;
  private interiorActionCooldown = 0;

  // Save & Cloud Sync State
  private autoSaveAccum = 0;
  private readonly autoSaveIntervalSec = 12;
  private lastSavedAt: number | null = null;
  private saveSlots: SaveSlotSummary[] = [];
  private cloudUser: CloudUserSummary | null = null;
  private cloudSyncing = false;
  private cloudWriteInFlight = false;
  private onSaveErrorCb: ((err: unknown) => void) | null = null;
  private onOpenWorkshopCb: (() => void) | null = null;
  private onOpenGunShopCb: (() => void) | null = null;

  // Global Async Loading & Weapon State
  private loadingState: EngineLoadingState = {
    ready: false,
    progress: 0,
    stage: '準備載入布袋沿海資源...',
  };
  private pendingStartAction:
    | { type: 'start'; skipCutscene: boolean }
    | { type: 'new' }
    | { type: 'continue' }
    | { type: 'loadSlot'; slotId: SaveSlotId }
    | null = null;
  private weaponInventory: WeaponInventoryState = createDefaultWeaponsState();
  private weaponFireCooldown = 0;
  private playerAimTimer = 0;

  // 10 秒區域離線垃圾回收（Offline Zone GC）狀態
  private currentZoneKey = '';
  private engineElapsedSec = 0;
  private offlineZoneGcQueue: Array<{
    zoneKey: string;
    objects: THREE.Object3D[];
    disposeAtSec: number;
    protectedSet: Set<unknown>;
  }> = [];
  private offlineProtectedSet = new Set<unknown>();
  private offlineZoneGcDisposedTotal = 0;
  private offlineIdleScheduled = false;

  // Real Multiplayer (/mp WebSocket) State — strictly offline single-player until user enters room in MultiplayerModal
  private mpWs: WebSocket | null = null;
  private mpConnected = false;
  private mpConnecting = false;
  private mpManualDisconnect = true;
  private mpPendingAction: 'create' | 'join' = 'join';
  private mpClientId = '';
  private mpRoom = createInitialMultiplayerState().room;
  private mpPlayerName = `海岸車手${Math.floor(100 + Math.random() * 899)}`;
  private mpSendAccum = 0;
  private mpReconnectTimer: number | null = null;
  private mpChat: MpChatMessage[] = [];
  private remotePlayers = new Map<string, RemoteMpVisual>();

  // Story & Intro Cutscene State
  private introElapsed = 0;
  private readonly introDuration = 12.0;
  private introShotIndex = 0;
  private introCaptionTitle = '嘉義縣布袋鎮 · BUDAI COAST';
  private introCaptionSubtitle = '台灣海峽黃金夕陽下，港口與鹽田背後的暗流正在翻湧';
  private storyChapterIndex = 0;
  private storyCompleted = false;
  private activeDialogue: StoryDialogue | null = null;
  private dialogueTimer = 0;
  private missionCutsceneActive: MissionCutscenePreset | null = null;
  private missionCutsceneElapsed = 0;
  private missionTaskProgress = 0;
  private missionHoldActive = false;
  private transmissionMode: TransmissionMode = 'auto';
  private currentVehicleShifting = false;
  private currentVehicleEngineBrakeLoad = 0;
  private currentVehicleStartupRpm: number | undefined = undefined;
  private currentVehicleStartupCranking = false;
  private currentVehicleStartupVib = 0;
  private currentCounterSteerActive = false;
  private currentCounterSteerIntensity = 0;
  private currentCounterSteerComp = 0;
  private currentDriftAngleDeg = 0;
  private lastCamNear = 0.65;

  // Mission & GPS State
  private gpsTarget: { x: number; z: number; name: string } | null = null;
  private mission: MissionState = {
    active: false,
    id: null,
    title: '',
    objective: '',
    timeLeft: 0,
    targetX: 0,
    targetZ: 0,
    progress: 0,
    total: 0,
  };
  private saltTargets: Array<[number, number]> = [
    [675, -625],
    [735, -590],
    [645, -685],
    [770, -675],
  ];
  private campusTargets: Array<[number, number, string]> = [
    [650, 78, '布袋國小'],
    [670, 245, '布袋國中'],
    [1180, -3910, '過溝國中'],
    [-1520, 4445, '好美國小'],
  ];

  // 布袋戲偶急送：從海港戲偶社出發，依序送到嘉應廟、鎮民廣場與布袋國小
  private puppetTargets: Array<[number, number, string]> = [
    [525, -195, '布袋嘉應廟牌樓廣場'],
    [390, 200, '布袋鎮民廣場'],
    [650, 48, '布袋國小校門'],
  ];

  // 海岸快艇巡航：依序通過高跟鞋海灣、外航道、布袋商港外防波堤口後返回遊艇碼頭
  private seaPatrolTargets: Array<[number, number, string]> = [
    [-460, -180, '高跟鞋海灣浮標'],
    [-1120, 40, '布袋外航道浮標'],
    [-1620, 120, '布袋商港防波堤口'],
    [-348, -125, '布袋遊艇碼頭'],
  ];

  // Camera & Feel
  private camPos = new THREE.Vector3(-110, 14, 34);
  private camLook = new THREE.Vector3(-92, 1.5, 16);
  private freeCamYaw = Math.PI;
  private camYawOffset = 0;
  private camPitchOffset = 0.14;
  private lastCamFov = 60;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private pointerMoved = false;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private titlePanTime = 0;
  private policeSpawnTimer = 0;
  private officerSpawnTimer = 0;
  private officerIdSeq = 1;
  private hitFlashTimer = 0;
  private sprayCooldown = 0;
  private fuelCooldown = 0;
  private lockpickHoldDir: -1 | 0 | 1 = 0;
  private lockpick: LockpickState = {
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
  };

  private get playerVisual(): HumanVisual {
    return this.playerVisuals[this.activeProtagonist];
  }

  // Input State
  private heldKeys = new Set<string>();
  private justPressed = new Set<string>();
  private mobileInput: MobileInputState = {
    steerX: 0,
    moveY: 0,
    throttle: false,
    brake: false,
    handbrake: false,
    nitro: false,
    jump: false,
    fire: false,
  };

  // Loop & Timing + 60FPS Governor + GTA Systems
  private clock = new THREE.Clock();
  private frameId = 0;
  private hudSyncAccum = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private visRangeScale = 1.0;
  private disposed = false;

  private gtaFlags: GtaFeatureFlags = { ...DEFAULT_GTA_FLAGS };
  private profiler = new FrameProfiler();
  private governorState: GovernorHysteresisState = {
    lowFpsDuration: 0,
    highFpsDuration: 0,
    cooldownRemaining: 0,
  };
  private readonly lampTopIdx = new Int32Array(STREET_LIGHT_POOL_SIZE);
  private readonly lampTopDist = new Float32Array(STREET_LIGHT_POOL_SIZE);
  private readonly scratchNearbySpans: typeof ROAD_SPANS = [];
  private readonly scratchTrafficObstacles: TrafficObstacleProbe[] = [];
  private readonly scratchTrafficOccupied: TrafficSpawnOccupiedVehicle[] = [];
  private readonly scratchKeepMpIds = new Set<string>();
  private readonly scratchRemoveMpIds: string[] = [];
  private readonly scratchObbHit: ObbOverlapResult = { hit: false, nx: 0, nz: 0, overlap: 0 };
  private stageTrafficMs = 0;
  private stagePedsMs = 0;
  private stageStreamerMs = 0;
  private stageParticlesMs = 0;

  private repeatableJobSeed = 0;
  private activeRepeatableJob: RepeatableJobTemplate | null = null;
  private jobOffVehicleTimer = 0;

  private roadblockMeshes: Array<{ group: THREE.Group; x: number; z: number; radius: number }> = [];
  private roadblockConcreteGeo: THREE.BoxGeometry | null = null;
  private roadblockBeaconGeo: THREE.BoxGeometry | null = null;
  private roadblockConcreteMat: THREE.MeshStandardMaterial | null = null;
  private roadblockStripeMat: THREE.MeshStandardMaterial | null = null;
  private roadblockNextSpawnCooldown = 0;
  private policeHeliGroup: THREE.Group | null = null;
  private policeHeliRotor: THREE.Object3D | null = null;
  private policeHeliSpot: THREE.SpotLight | null = null;
  private policeHeliAngle = 0;
  private policeHeliPos = new THREE.Vector3();

  private prevPlayerX = -92;
  private prevPlayerZ = 16;
  private playerVx = 0;
  private playerVz = 0;
  private closestPoliceDist = 999;
  private closestPoliceX = 0;
  private closestPoliceZ = 0;
  private closestPoliceVx = 0;
  private closestPoliceVz = 0;

  // Pedestrian Horn/Proximity Reaction & Auto-Cleanup State
  private pendingHornPulse = false;
  private pendingHornX = 0;
  private pendingHornZ = 0;
  private pendingHornYaw = 0;
  private pendingHornRange = 26;
  private pendingHornStyle: HornStyle = 'standard';
  private activePedInteractionSet = new Set<NpcPedestrian>();

  // Real-Time Tire Friction & Slip Overload State
  private currentSurfaceType: DrivingSurfaceKind = 'asphalt';
  private currentTireGrip = 1.0;
  private currentTireSlip = 0.0;
  private slipToastCooldown = 0;

  // Vehicle Gear / RPM / Pedal / Stall Audio & Dashboard Sync Telemetry
  private currentVehicleGearRpm = 0;
  private currentVehicleGear = 1;
  private currentGearMaxSpeedKmh = 60;
  private currentRevLimiterActive = false;
  private currentThrottleInput = false;
  private currentBrakeInput = false;
  private currentVehicleStalled = false;
  private idleAnimManager = new IdleAnimationManager();
  private staticWorldBlips: MinimapBlip[] | null = null;

  constructor(
    container: HTMLElement,
    initialPlatform: PlatformMode,
    onHudUpdate: (snapshot: HudSnapshot) => void
  ) {
    this.container = container;
    this.platform = initialPlatform;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();
    this.bloomEnabled = initialPlatform === 'desktop' && !this.isSoftwareGl;
    this.ssaoEnabled = initialPlatform === 'desktop' && !this.isSoftwareGl;
    this.aaaPreset =
      initialPlatform === 'desktop' && !this.isSoftwareGl ? 'high' : 'standard';

    this.saveSlots = loadAllLocalSlots();
    this.lastSavedAt = this.saveSlots[0]?.savedAtMs ?? null;
    this.initRendererShell();
    this.bindEvents();
    this.emitLoadingProgress(8, '初始化 WebGL2 光影渲染管線...');
    void this.initializeWorldAsync();
  }

  private yieldFrame(): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(() => resolve());
      } else {
        setTimeout(resolve, 16);
      }
    });
  }

  private emitLoadingProgress(progress: number, stage: string, ready = false): void {
    this.loadingState = {
      ready,
      progress: Math.max(0, Math.min(100, Math.round(progress))),
      stage,
    };
    this.pushHudSnapshot();
  }

  private initRendererShell(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setSize(width, height);
    const aaaInitCfg = getAaaQualityConfig(this.aaaPreset, this.isSoftwareGl);
    const pxRatio =
      this.platform === 'desktop' ? aaaInitCfg.pixelRatioCap : this.platform === 'tablet' ? 1.4 : 1.2;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, pxRatio)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc98468);
    this.scene.fog = new THREE.FogExp2(0xc98468, 0.00098);
    this.rain = new RainSystem(this.platform === 'desktop' ? 1100 : 600);
    this.scene.add(this.rain.object);
    const initialFar = this.platform === 'desktop' ? 1450 : this.platform === 'tablet' ? 1050 : 850;
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.65, initialFar);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();

    this.skyDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      uniforms: {
        uZenithColor: { value: new THREE.Color(0x1e3557) },
        uHorizonColor: { value: new THREE.Color(0xf0ab76) },
        uGroundColor: { value: new THREE.Color(0x24262c) },
        uSunDir: { value: new THREE.Vector3(-140, 48, 80).normalize() },
        uSunColor: { value: new THREE.Color(0xffb56b) },
        uSunElevation: { value: 0.25 },
        uStarIntensity: { value: 0.08 },
        uCloudDesat: { value: 0 },
        uFlash: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunElevation;
        uniform float uStarIntensity;
        uniform float uCloudDesat;
        uniform float uFlash;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float y = dir.y;
          float above = clamp(y, 0.0, 1.0);
          float below = clamp(-y * 3.0, 0.0, 1.0);

          vec3 sky = mix(uHorizonColor, uZenithColor, pow(above, 0.56));
          sky = mix(sky, uGroundColor, below);

          float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
          float horizonGlow = pow(1.0 - above, 3.2) * pow(sunCos, 2.2) * (1.0 - uCloudDesat * 0.65);
          float corona = pow(sunCos, 18.0) * 0.42 * (1.0 - uCloudDesat * 0.72);
          float disc = smoothstep(0.9982, 0.9994, sunCos) * (1.0 - uCloudDesat * 0.85);
          sky += uSunColor * (horizonGlow * 0.55 + corona + disc * 1.35);

          if (y > 0.02) {
            vec2 uv = dir.xz / (y + 0.24) * 1.15 + vec2(uTime * 0.008, uTime * 0.003);
            float n = fbm(uv);
            float cloudDensity = mix(0.46, 0.78, uCloudDesat);
            float cloudMask = smoothstep(0.56 - uCloudDesat * 0.26, 0.84, n) * smoothstep(0.02, 0.26, y);
            vec3 cloudTint = mix(uHorizonColor * 0.7 + vec3(0.28), uZenithColor * 0.85 + uSunColor * 0.28, 0.45);
            cloudTint = mix(cloudTint, vec3(0.42, 0.46, 0.52), uCloudDesat * 0.65);
            sky = mix(sky, cloudTint, cloudMask * cloudDensity);
          }

          if (uStarIntensity > 0.01 && y > 0.08) {
            vec2 starUv = floor(vec2(atan(dir.z, dir.x), asin(clamp(dir.y, -1.0, 1.0))) * vec2(160.0, 95.0));
            float h = hash21(starUv);
            if (h > 0.9945) {
              float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + h * 120.0);
              float elevFade = smoothstep(0.08, 0.38, y);
              sky += vec3(0.88, 0.93, 1.0) * uStarIntensity * twinkle * elevFade * 0.95;
            }
          }

          sky += vec3(0.85, 0.9, 1.0) * (uFlash * 0.35);
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(720, 32, 16), this.skyDomeMat);
    this.scene.add(this.skyDome);

    this.hemiLight = new THREE.HemisphereLight(0x9ac8eb, 0x3b352c, 0.82);
    this.scene.add(this.hemiLight);

    this.interiorLight = new THREE.PointLight(0xffdca8, 0, 36, 1.15);
    this.scene.add(this.interiorLight);

    this.flashlight = new THREE.SpotLight(0xfff7e2, 0, 48, Math.PI / 5.2, 0.45, 1.3);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    for (let i = 0; i < STREET_LIGHT_POOL_SIZE; i++) {
      const sl = new THREE.PointLight(0xffcf7d, 0, 46, 1.35);
      this.scene.add(sl);
      this.streetLightPool.push(sl);
    }

    this.vehicleHeadlight = new THREE.SpotLight(0xfff5dc, 0, 122, Math.PI / 3.2, 0.56, 1.08);
    this.vehicleHeadlightTarget = new THREE.Object3D();
    this.scene.add(this.vehicleHeadlight);
    this.scene.add(this.vehicleHeadlightTarget);
    this.vehicleHeadlight.target = this.vehicleHeadlightTarget;

    this.sunLight = new THREE.DirectionalLight(0xffb56b, 2.0);
    this.sunLight.position.set(-140, 48, 80);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const initShadowSize = this.platform === 'desktop' ? 2048 : this.platform === 'tablet' ? 1024 : 512;
    this.sunLight.shadow.mapSize.width = initShadowSize;
    this.sunLight.shadow.mapSize.height = initShadowSize;
    const d = this.platform === 'desktop' ? 56 : this.platform === 'tablet' ? 40 : 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.radius = 1.65;
    this.sunLight.shadow.bias = -0.00018;
    this.sunLight.shadow.normalBias = 0.015;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 3A 三點補光：反向海面反射冷色輪廓光（勾勒車身鈑金與建築立體感）
    this.rimLight = new THREE.DirectionalLight(0x9ad4ff, 0.36);
    this.rimLight.position.set(98, 42, -56);
    this.rimLight.castShadow = false;
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.contactShadowTex = createContactShadowTexture();
    this.smokeTex = createSmokeParticleTexture();
    this.crackedGlassTex = createCrackedGlassTexture(maxAniso);

    const particleGeo = new THREE.PlaneGeometry(1, 1);
    const particleMat = new THREE.MeshBasicMaterial({
      map: this.smokeTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.particlePoolMesh = new THREE.InstancedMesh(particleGeo, particleMat, PARTICLE_POOL_SIZE);
    this.particlePoolMesh.frustumCulled = false;
    this.particlePoolMesh.renderOrder = 8;
    _colorA.setHex(0xffffff);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particlePoolMesh.setMatrixAt(i, _zeroScaleMat);
      this.particlePoolMesh.setColorAt(i, _colorA);
    }
    this.particlePoolMesh.instanceMatrix.needsUpdate = true;
    if (this.particlePoolMesh.instanceColor) this.particlePoolMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particlePoolMesh);

    const bulletGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    this.bulletPoolMesh = new THREE.InstancedMesh(bulletGeo, bulletMat, BULLET_POOL_SIZE);
    this.bulletPoolMesh.frustumCulled = false;
    for (let i = 0; i < BULLET_POOL_SIZE; i++) {
      this.bulletPoolMesh.setMatrixAt(i, _zeroScaleMat);
    }
    this.bulletPoolMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.bulletPoolMesh);

    this.missionWaypointMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 28, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.missionWaypointMesh.visible = false;
    this.scene.add(this.missionWaypointMesh);

    this.gpsWaypointMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 32, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.gpsWaypointMesh.visible = false;
    this.scene.add(this.gpsWaypointMesh);

    this.storyWaypointMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(3.1, 3.1, 38, 22, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.storyWaypointMesh.visible = false;
    this.scene.add(this.storyWaypointMesh);
  }

  private async initializeWorldAsync(): Promise<void> {
    if (this.disposed) return;
    await this.yieldFrame();
    if (this.disposed) return;

    this.emitLoadingProgress(22, '生成程序化 PBR 材質與海岸環境反射...');
    if (!this.isSoftwareGl) {
      const roomEnv = new RoomEnvironment();
      this.studioEnvRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
      this.scene.environment = this.studioEnvRT.texture;
      roomEnv.dispose();
    }
    await this.yieldFrame();
    if (this.disposed) return;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.emitLoadingProgress(48, '建構布袋鎮 1:1 沿岸地景、魚市、槍店與街道...');
    await this.yieldFrame();
    if (this.disposed) return;

    this.world = buildBudaiWorld(
      this.scene,
      maxAniso,
      this.isSoftwareGl,
      this.platform === 'mobile'
    );
    this.offlineProtectedSet.add(this.contactShadowTex);
    this.offlineProtectedSet.add(this.smokeTex);
    this.offlineProtectedSet.add(this.crackedGlassTex);
    for (const d of this.world.disposables) {
      this.offlineProtectedSet.add(d);
    }

    this.emitLoadingProgress(72, '初始化 3A 海岸資產與 10 秒離線垃圾回收池...');
    await this.yieldFrame();
    if (this.disposed) return;

    this.aaaPalette = createSharedAaaPalette(maxAniso, this.contactShadowTex);
    this.aaaAssetManager = new AaaAssetManager(this.scene, this.contactShadowTex);
    this.aaaStreamer = new AaaChunkStreamer(
      this.scene,
      (desc) => buildAaaPrefabInstance(desc.prefabId, this.aaaPalette, !this.isSoftwareGl),
      this.aaaPalette.protectedResources
    );
    const initialAaaPlacements = createBudaiAaaPlacements(this.world.groundHeightAt);
    for (const p of initialAaaPlacements) {
      this.aaaStreamer.registerPlacement(p);
    }

    this.emitLoadingProgress(86, '載入 GLTF 旗艦跑車、雙主角模型與海港行人...');
    await preloadGltfSupercarAssets();
    await this.yieldFrame();
    if (this.disposed) return;

    this.playerVisuals = {
      ahhai: createProtagonistMesh('ahhai', this.contactShadowTex),
      xiaolan: createProtagonistMesh('xiaolan', this.contactShadowTex),
    };
    this.playerVisuals.ahhai.root.position.set(this.playerX, 0, this.playerZ);
    this.playerVisuals.xiaolan.root.position.set(
      this.protagonistSavedPos.xiaolan.x,
      0,
      this.protagonistSavedPos.xiaolan.z
    );
    this.playerVisuals.xiaolan.root.visible = true;
    this.scene.add(this.playerVisuals.ahhai.root);
    this.scene.add(this.playerVisuals.xiaolan.root);

    this.spawnInitialVehicles();
    this.spawnSidewalkPedestrians();

    this.emitLoadingProgress(96, '編譯 GPU 著色器並預熱日落光影...');
    await this.yieldFrame();
    if (this.disposed) return;

    this.applyTimeOfDay(this.timeOfDay);
    this.applyPlatformProfile(this.platform);
    this.currentZoneKey = this.world.getDistrictAt(this.playerX, this.playerZ, this.playerY);
    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Ignore shader warmup exceptions on constrained contexts
      }
      window.setTimeout(() => {
        if (!this.disposed) {
          this.optimizeAaaMaterials('auto', true);
        }
      }, 180);
    }

    this.emitLoadingProgress(100, '布袋鎮海岸開放世界就緒！', true);
    this.startLoop();

    if (this.pendingStartAction) {
      const pending = this.pendingStartAction;
      this.pendingStartAction = null;
      if (pending.type === 'new') {
        this.startNewGame();
      } else if (pending.type === 'continue') {
        this.continueSavedGame();
      } else if (pending.type === 'loadSlot') {
        this.loadSlotProgress(pending.slotId);
      } else {
        this.startGame(pending.skipCutscene);
      }
    }
  }

  private disposePostProcessing(): void {
    if (this.ssaoPass) {
      (this.ssaoPass as unknown as { dispose?: () => void }).dispose?.();
      this.ssaoPass = null;
    }
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.vignettePass = null;
    this.fxaaPass = null;
    this.currentSsaoTier = 'off';
  }

  private setupPostProcessing(width: number, height: number): void {
    this.disposePostProcessing();
    const cfg = getAaaQualityConfig(this.aaaPreset, this.isSoftwareGl);
    const useSsao = this.ssaoEnabled && cfg.preset !== 'standard';
    if (
      this.isSoftwareGl ||
      this.platform !== 'desktop' ||
      (!this.bloomEnabled && !cfg.fxaaEnabled && !useSsao)
    ) {
      return;
    }

    const renderTarget = new THREE.WebGLRenderTarget(width, height, {
      samples: cfg.preset === 'ultra' ? 2 : 0,
      type: THREE.HalfFloatType,
    });
    const composer = new EffectComposer(this.renderer, renderTarget);
    composer.addPass(new RenderPass(this.scene, this.camera));

    if (useSsao) {
      const ssaoInit = evaluateAdaptiveSsaoTier(
        this.aaaPreset,
        this.isSoftwareGl,
        this.ssaoEnabled,
        10,
        0,
        this.currentFps
      );
      const ssaoPass = new BudaiAdaptiveSSAOPass(
        this.scene,
        this.camera,
        Math.max(256, width >> 1),
        Math.max(256, height >> 1),
        [
          this.skyDome,
          this.world.lampConesInst,
          this.missionWaypointMesh,
          this.gpsWaypointMesh,
          this.storyWaypointMesh,
        ]
      );
      ssaoPass.ssaoScale = Math.min(0.75, Math.max(0.3, ssaoInit.resolutionScale || 0.68));
      ssaoPass.kernelRadius = ssaoInit.kernelRadius;
      ssaoPass.minDistance = ssaoInit.minDistance;
      ssaoPass.maxDistance = ssaoInit.maxDistance;
      ssaoPass.enabled = ssaoInit.tier !== 'off';
      const pr = this.renderer.getPixelRatio();
      ssaoPass.setSize(width * pr, height * pr);
      composer.addPass(ssaoPass);
      this.ssaoPass = ssaoPass;
      this.currentSsaoTier = ssaoInit.tier;
    }

    let bloom: UnrealBloomPass | null = null;
    if (this.bloomEnabled) {
      // 半解析度 Bloom + 高閾值：保持材質邊緣清晰，同時保留夜間霓虹與車尾回火高光
      bloom = new UnrealBloomPass(
        new THREE.Vector2(Math.max(256, width >> 1), Math.max(256, height >> 1)),
        0.28 * cfg.bloomStrengthScale,
        0.32,
        0.90
      );
      composer.addPass(bloom);
    }

    const coastalPass = new ShaderPass(BudaiCoastalShader);
    const prNow = this.renderer.getPixelRatio();
    coastalPass.uniforms['uTexelSize'].value.set(1 / (width * prNow), 1 / (height * prNow));
    coastalPass.uniforms['uSharpen'].value =
      cfg.preset === 'ultra' ? 0.48 : cfg.preset === 'high' ? 0.38 : 0.24;
    composer.addPass(coastalPass);

    let fxaa: ShaderPass | null = null;
    if (cfg.fxaaEnabled) {
      fxaa = new ShaderPass(FXAAShader);
      fxaa.uniforms['resolution'].value.set(1 / (width * prNow), 1 / (height * prNow));
      composer.addPass(fxaa);
    }

    composer.addPass(new OutputPass());

    this.composer = composer;
    this.bloomPass = bloom;
    this.vignettePass = coastalPass;
    this.fxaaPass = fxaa;
  }

  private spawnInitialVehicles(): void {
    const pickVariant = (idx: number): TaiwanStreetCarVariant =>
      TAIWAN_STREET_CAR_VARIANTS[idx % TAIWAN_STREET_CAR_VARIANTS.length];

    const starterList: Array<{
      kind: VehicleKind;
      name: string;
      color: number;
      x: number;
      z: number;
      yaw: number;
      variant?: TaiwanStreetCarVariant;
      gltfVariant?: GltfSupercarVariant;
      customEngineProfile?: EngineSoundProfileId;
    }> = [
      {
        kind: 'sports',
        name: 'Obsidian GT 碳纖特仕版 (V8)',
        color: 0x1e293b,
        x: -96,
        z: 12,
        yaw: Math.PI,
        gltfVariant: 'obsidian_gt',
        customEngineProfile: 'gltf_gt_v8',
      },
      { kind: 'pickup', name: '鮮蚵海港貨卡', color: 0x0284c7, x: -84, z: 22, yaw: 0 },
      {
        kind: 'sedan',
        name: pickVariant(2).name,
        color: pickVariant(2).defaultColors[0],
        x: -74,
        z: 24,
        yaw: Math.PI / 2,
        variant: pickVariant(2),
      },
      { kind: 'scooter', name: '台式白牌 125 機車', color: 0xdc2626, x: -80, z: 12, yaw: Math.PI / 2 },
      {
        kind: 'sports',
        name: PROTAGONIST_ALTIS_VARIANT.name,
        color: PROTAGONIST_ALTIS_VARIANT.defaultColors[0],
        x: -66,
        z: 24,
        yaw: Math.PI / 2,
        variant: PROTAGONIST_ALTIS_VARIANT,
      },
      {
        kind: 'sports',
        name: 'Apex RS 賽道版 (V10)',
        color: 0xdc2626,
        x: -755,
        z: -220,
        yaw: Math.PI / 2,
        gltfVariant: 'apex_rs',
        customEngineProfile: 'gltf_apex_v10',
      },
      {
        kind: 'sedan',
        name: pickVariant(5).name,
        color: pickVariant(5).defaultColors[0],
        x: -790,
        z: -220,
        yaw: Math.PI / 2,
        variant: pickVariant(5),
      },
      { kind: 'sports', name: '台61線西濱超跑', color: 0xea580c, x: HWY61_X + 7, z: 24, yaw: Math.PI },
      { kind: 'pickup', name: '商港貨櫃運輸車', color: 0x0369a1, x: -1490, z: 420, yaw: Math.PI / 2 },
      {
        kind: 'sedan',
        name: pickVariant(8).name,
        color: pickVariant(8).defaultColors[1],
        x: 700,
        z: -720,
        yaw: Math.PI / 2,
        variant: pickVariant(8),
      },
      {
        kind: 'sedan',
        name: pickVariant(11).name,
        color: pickVariant(11).defaultColors[1],
        x: 1260,
        z: -4020,
        yaw: Math.PI / 2,
        variant: pickVariant(11),
      },
      { kind: 'suv', name: '大寮農漁越野 SUV', color: 0x4d7c0f, x: 2180, z: 16, yaw: -Math.PI / 2 },
      { kind: 'scooter', name: '龍江海堤機車', color: 0x0d9488, x: 160, z: 1480, yaw: 0 },
      { kind: 'suv', name: '好美里彩繪村休旅 SUV', color: 0x0284c7, x: -1480, z: 4380, yaw: Math.PI / 2 },
      {
        kind: 'sedan',
        name: pickVariant(9).name,
        color: pickVariant(9).defaultColors[0],
        x: 160,
        z: 2540,
        yaw: 0,
        variant: pickVariant(9),
      },
      { kind: 'scooter', name: '北堤風電巡檢機車', color: 0xf59e0b, x: 960, z: -4220, yaw: Math.PI / 2 },
      { kind: 'sports', name: '五王大橋海岸跑車', color: 0x0ea5e9, x: 1049, z: 9920, yaw: 0 },
      {
        kind: 'sedan',
        name: pickVariant(4).name,
        color: pickVariant(4).defaultColors[1],
        x: -1375,
        z: 10200,
        yaw: -Math.PI / 2,
        variant: pickVariant(4),
      },
      { kind: 'pickup', name: '井仔腳鹽田海鹽貨卡', color: 0xf8fafc, x: -1480, z: 13040, yaw: Math.PI / 2 },
      // 停泊於布袋漁港、遊艇碼頭、商港、高跟鞋海灣、好美寮潟湖與北門外海的可駕駛快艇
      { kind: 'boat', name: '布袋觀光快艇', color: 0x0284c7, x: -152, z: 62, yaw: Math.PI },
      { kind: 'boat', name: '遊艇碼頭競速艇', color: 0xf8fafc, x: -355, z: -152, yaw: -Math.PI / 2 },
      { kind: 'boat', name: '商港海巡快艇', color: 0xea580c, x: -1490, z: 200, yaw: Math.PI },
      { kind: 'boat', name: '高跟鞋海灣遊艇', color: 0x0ea5e9, x: -955, z: -200, yaw: Math.PI / 2 },
      { kind: 'boat', name: '好美寮潟湖汽艇', color: 0x10b981, x: -1455, z: 4880, yaw: Math.PI },
      { kind: 'boat', name: '北門鹽海巡航艇', color: 0xf59e0b, x: -1855, z: 11880, yaw: Math.PI },
    ];

    let idCounter = 1;
    starterList.forEach((s) => {
      const visual = s.gltfVariant
        ? createGltfSupercarVisual(s.gltfVariant, s.color, this.contactShadowTex, this.isSoftwareGl)
        : createVehicleMesh(
            s.kind,
            s.color,
            this.contactShadowTex,
            this.isSoftwareGl,
            s.variant
          );
      const yHint = Math.abs(s.x - HWY61_X) <= 24 ? 11.5 : 0;
      const y = s.kind === 'boat' || this.world.isWaterAt(s.x, s.z)
        ? -0.35
        : this.world.groundHeightAt(s.x, s.z, yHint);
      visual.root.position.set(s.x, y, s.z);
      visual.root.rotation.y = s.yaw;
      this.scene.add(visual.root);

      const specs = computeUpgradedSpecs(s.kind, 0, 0, 0, 0);
      const gltfSpeedBoost = s.gltfVariant === 'apex_rs' ? 1.24 : s.gltfVariant === 'obsidian_gt' ? 1.16 : 1.0;
      const gltfAccelBoost = s.gltfVariant === 'apex_rs' ? 1.26 : s.gltfVariant === 'obsidian_gt' ? 1.18 : 1.0;
      this.vehicles.push({
        id: idCounter++,
        kind: s.kind,
        name: s.name,
        colorHex: s.color,
        rimStyle: visual.rimStyle,
        rimColorHex: visual.rimColorHex,
        paintFinish: visual.paintFinish,
        spoilerStyle: visual.spoilerStyle,
        neonColorHex: visual.neonColorHex,
        hornStyle: s.kind === 'pickup' ? 'air_horn' : s.kind === 'sports' ? 'sport' : 'standard',
        accelLevel: 0,
        topSpeedLevel: 0,
        handlingLevel: 0,
        nitroLevel: 0,
        nitroDrainMult: specs.nitroDrainMult,
        nitroBoostMult: specs.nitroBoostMult,
        nitroRegenMult: specs.nitroRegenMult,
        driftAngle: 0,
        streetVariant: s.variant,
        gltfModelVariant: s.gltfVariant,
        customEngineProfile: s.customEngineProfile,
        visual,
        x: s.x,
        y,
        z: s.z,
        vy: 0,
        yaw: s.yaw,
        speed: 0,
        steerAngle: 0,
        maxSpeed: Number((specs.maxSpeed * gltfSpeedBoost).toFixed(2)),
        accel: Number((specs.accel * gltfAccelBoost).toFixed(2)),
        turnSpeed: specs.turnSpeed,
        radius: specs.radius,
        isPolice: false,
        aiAxis: 'z',
        aiDir: 1,
        aiLaneCoord: s.x,
        aiBaseRoute: s.x,
        aiRouteMin: s.z - 200,
        aiRouteMax: s.z + 200,
        occupiedByPlayer: false,
        driverRemoved: true,
        tierRank: 0,
        flashTimer: 0,
        glassHp: 2,
        damage: 0,
      });
    });

    // 多樣化路面交通車流：經典國產轎車／掀背車、台式小黃計程車、外送與通勤機車、都會 SUV、海港與冷凍貨卡、西濱 GT 跑車
    // 96 輛動態車流依市區／港區與外圍路網加權生成，嚴格遵守台灣靠右行駛與安全車距
    const allTrafficSpans = ROAD_SPANS.filter((sp) => sp.max - sp.min >= 160);
    const coreUrbanSpans = allTrafficSpans.filter(
      (sp) =>
        (sp.axis === 'ns' && sp.coord >= -900 && sp.coord <= 1150 && sp.min <= 600 && sp.max >= -800) ||
        (sp.axis === 'ew' && sp.coord >= -750 && sp.coord <= 600 && sp.min <= 1200 && sp.max >= -1900)
    );
    const activeCoreSpans = coreUrbanSpans.length > 0 ? coreUrbanSpans : allTrafficSpans;

    for (let i = 0; i < 96; i++) {
      const isHwy61Npc = i % 7 === 0;
      const spec = selectDiverseTrafficSpawnSpec(i, isHwy61Npc);
      const kind: VehicleKind = spec.kind;
      const variant = spec.variant;
      const colorHex = spec.colorHex;

      let axis: 'x' | 'z' = 'z';
      let baseRoute = HWY61_X;
      let rMin = -4350;
      let rMax = 13150;
      let dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      let laneOffsetMag = 7.0;
      let lanesCount: 2 | 4 = 4;

      if (!isHwy61Npc) {
        // 前 56% 集中於布袋市區、漁市、高跟鞋公園、商港與台17幹道讓街頭顯得繁榮熱鬧，其餘分布於外圍聚落
        const useCore = (i % 9) < 5;
        const pool = useCore ? activeCoreSpans : allTrafficSpans;
        const span = pool[(i * 5 + Math.floor(i / 4) * 3) % pool.length];
        axis = span.axis === 'ns' ? 'z' : 'x';
        baseRoute = span.coord;
        rMin = span.min + 12;
        rMax = span.max - 12;
        dir = Math.floor(i / 2) % 2 === 0 ? 1 : -1;
        lanesCount = span.lanes;
        laneOffsetMag = span.lanes === 4 ? (i % 2 === 0 ? 7.2 : 3.6) : kind === 'scooter' ? 4.35 : 3.2;
      } else {
        laneOffsetMag = i % 2 === 0 ? 7.2 : 3.6;
      }

      // Taiwan right-hand road traffic (靠右行駛):
      // NS (+Z south -> West/-X, -Z north -> East/+X); EW (+X east -> South/+Z, -X west -> North/-Z)
      const laneCoord = axis === 'z' ? baseRoute - dir * laneOffsetMag : baseRoute + dir * laneOffsetMag;
      const frac = ((i * 0.173 + Math.floor(i / 11) * 0.083) % 0.88) + 0.06;
      let posAlong = rMin + (rMax - rMin) * frac;

      // 避免初期生成重疊或直接生成於主角正前方
      for (let shiftTry = 0; shiftTry < 4; shiftTry++) {
        const candX = axis === 'z' ? laneCoord : posAlong;
        const candZ = axis === 'z' ? posAlong : laneCoord;
        let overlap = Math.hypot(candX - -96, candZ - 12) < 26;
        if (!overlap) {
          for (let vi = 0; vi < this.vehicles.length; vi++) {
            const ev = this.vehicles[vi];
            if (Math.abs(ev.x - candX) < 16 && Math.abs(ev.z - candZ) < 16) {
              overlap = true;
              break;
            }
          }
        }
        if (!overlap) break;
        posAlong = rMin + ((posAlong - rMin + 34) % Math.max(40, rMax - rMin));
      }

      const x = axis === 'z' ? laneCoord : posAlong;
      const z = axis === 'z' ? posAlong : laneCoord;
      const yaw = axis === 'z' ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const y = this.world.groundHeightAt(x, z, isHwy61Npc ? 11.5 : 0);

      const visual = createVehicleMesh(
        kind,
        colorHex,
        this.contactShadowTex,
        this.isSoftwareGl,
        variant,
        true
      );
      populateVehicleWithNpcCrew(visual, kind, false, i + 7);
      visual.root.position.set(x, y, z);
      visual.root.rotation.y = yaw;
      this.scene.add(visual.root);

      const tierRank: 0 | 1 | 2 = i < 48 ? 0 : i < 72 ? 1 : 2;
      const specs = computeUpgradedSpecs(kind, 0, 0, 0, 0);

      this.vehicles.push({
        id: idCounter++,
        kind,
        name: spec.name,
        colorHex,
        rimStyle: visual.rimStyle,
        rimColorHex: visual.rimColorHex,
        paintFinish: visual.paintFinish,
        spoilerStyle: visual.spoilerStyle,
        neonColorHex: visual.neonColorHex,
        hornStyle: kind === 'pickup' ? 'air_horn' : kind === 'sports' ? 'sport' : 'standard',
        accelLevel: 0,
        topSpeedLevel: 0,
        handlingLevel: 0,
        nitroLevel: 0,
        nitroDrainMult: specs.nitroDrainMult,
        nitroBoostMult: specs.nitroBoostMult,
        nitroRegenMult: specs.nitroRegenMult,
        driftAngle: 0,
        streetVariant: variant,
        visual,
        x,
        y,
        z,
        vy: 0,
        yaw,
        speed: spec.cruiseSpeedMs,
        steerAngle: 0,
        maxSpeed: specs.maxSpeed,
        accel: specs.accel,
        turnSpeed: specs.turnSpeed,
        radius: specs.radius,
        isPolice: false,
        aiAxis: axis,
        aiDir: dir,
        aiLaneCoord: laneCoord,
        aiBaseRoute: baseRoute,
        aiRouteMin: rMin,
        aiRouteMax: rMax,
        aiCruiseSpeed: spec.cruiseSpeedMs,
        aiLaneOffset: 0,
        aiLanes: lanesCount,
        aiBraking: false,
        aiTurnCooldown: 3 + (i % 7),
        occupiedByPlayer: false,
        driverRemoved: false,
        tierRank,
        flashTimer: 0,
        glassHp: 2,
        damage: 0,
      });
    }

    // 22 Roadside Parked Locked Cars aligned neatly along real-scale roads (Toyota Altis/Camry + Nissan Sentra/Teana/Tiida + Trucks/SUVs)
    const baySpots: Array<[number, number, number, VehicleKind, string, number, TaiwanStreetCarVariant?]> = [
      [-54, 10.6, Math.PI / 2, 'sedan', '2021 Toyota Altis Hybrid (魚市中山路)', 0xf1f5f9, TAIWAN_STREET_CAR_VARIANTS[2]],
      [-36, 10.6, Math.PI / 2, 'sedan', '2016 Nissan Big Tiida 5D (中山路)', 0x0284c7, TAIWAN_STREET_CAR_VARIANTS[12]],
      [10, 10.6, Math.PI / 2, 'sports', '2020 Toyota Camry 旗艦版 (中山路)', 0x090d16, TAIWAN_STREET_CAR_VARIANTS[5]],
      [95, 10.6, Math.PI / 2, 'pickup', '路邊上鎖貨卡 (市區西段)', 0x0369a1],
      [220, 10.6, Math.PI / 2, 'sedan', '2015 Nissan Super Sentra (市區中段)', 0x94a3b8, TAIWAN_STREET_CAR_VARIANTS[7]],
      [480, 10.6, Math.PI / 2, 'sedan', '2011 Nissan Teana 2.5 XV (公所旁)', 0x0f172a, TAIWAN_STREET_CAR_VARIANTS[10]],
      [710, 8.2, Math.PI / 2, 'sedan', '2014 Toyota Altis 尊爵 (布袋國小旁)', 0xf8fafc, TAIWAN_STREET_CAR_VARIANTS[1]],
      [512, 146, Math.PI / 2, 'sports', '2021 Nissan All-New Sentra (修車廠旁)', 0xea580c, TAIWAN_STREET_CAR_VARIANTS[8]],
      [-770, -234.6, Math.PI / 2, 'suv', '路邊上鎖休旅 (高跟鞋公園)', 0x15803d],
      [-730, -234.6, Math.PI / 2, 'sedan', '2009 Nissan Tiida 5D (海景園區)', 0xbe123c, TAIWAN_STREET_CAR_VARIANTS[11]],
      [-1450, 310.6, Math.PI / 2, 'pickup', '路邊上鎖商港貨卡 (布袋商港)', 0x0284c7],
      [-1520, 310.6, Math.PI / 2, 'sedan', '2015 Toyota Camry 2.5 (旅運中心)', 0x475569, TAIWAN_STREET_CAR_VARIANTS[4]],
      [-62.6, 48, 0, 'scooter', '路邊上鎖重型白牌機車 (漁港路)', 0xdc2626],
      [334.6, 86, 0, 'sedan', '2006 Toyota Altis 1.8 (新興路)', 0xe2e8f0, TAIWAN_STREET_CAR_VARIANTS[0]],
      [1046, 105, 0, 'suv', '路邊上鎖休旅車 (台17線市區段)', 0x4d7c0f],
      [1046, 220, 0, 'pickup', '路邊上鎖養殖貨卡 (台17線南段)', 0x0369a1],
      [1220, -4008, Math.PI / 2, 'sedan', '2006 Nissan Teana 2.3 (過溝建德宮)', 0x1e293b, TAIWAN_STREET_CAR_VARIANTS[9]],
      [1360, -4008, Math.PI / 2, 'sedan', '2008 Toyota Camry 2.4 (過溝聚落)', 0x111827, TAIWAN_STREET_CAR_VARIANTS[3]],
      [-1560, 4391, Math.PI / 2, 'suv', '路邊上鎖休旅 (好美里彩繪村)', 0x0d9488],
      [-1410, 10194, Math.PI / 2, 'sedan', '2007 Nissan Sentra M1 (南鯤鯓)', 0xcbd5e1, TAIWAN_STREET_CAR_VARIANTS[6]],
      [-1474, 12154, Math.PI / 2, 'sports', '路邊上鎖水晶跑車 (北門教堂)', 0x0284c7],
      [-1474, 13034, Math.PI / 2, 'pickup', '路邊上鎖鹽田貨卡 (井仔腳)', 0xd97706],
    ];

    baySpots.forEach(([bx, bz, byaw, bKind, bName, bColor, variant], idx) => {
      const visual = createVehicleMesh(bKind, bColor, this.contactShadowTex, this.isSoftwareGl, variant, true);
      const y = this.world.groundHeightAt(bx, bz, 0);
      visual.root.position.set(bx, y, bz);
      visual.root.rotation.y = byaw;
      this.scene.add(visual.root);

      const specs = computeUpgradedSpecs(bKind, 0, 0, 0, 0);
      this.vehicles.push({
        id: idCounter++,
        kind: bKind,
        name: bName,
        colorHex: bColor,
        rimStyle: visual.rimStyle,
        rimColorHex: visual.rimColorHex,
        paintFinish: visual.paintFinish,
        spoilerStyle: visual.spoilerStyle,
        neonColorHex: visual.neonColorHex,
        hornStyle: bKind === 'pickup' ? 'air_horn' : bKind === 'sports' ? 'sport' : 'standard',
        accelLevel: 0,
        topSpeedLevel: 0,
        handlingLevel: 0,
        nitroLevel: 0,
        nitroDrainMult: specs.nitroDrainMult,
        nitroBoostMult: specs.nitroBoostMult,
        nitroRegenMult: specs.nitroRegenMult,
        driftAngle: 0,
        streetVariant: variant,
        visual,
        x: bx,
        y,
        z: bz,
        vy: 0,
        yaw: byaw,
        speed: 0,
        steerAngle: 0,
        maxSpeed: specs.maxSpeed,
        accel: specs.accel,
        turnSpeed: specs.turnSpeed,
        radius: specs.radius,
        isPolice: false,
        aiAxis: 'z',
        aiDir: 1,
        aiLaneCoord: bx,
        aiBaseRoute: bx,
        aiRouteMin: bz - 50,
        aiRouteMax: bz + 50,
        occupiedByPlayer: false,
        driverRemoved: true,
        isParkedLocked: true,
        tierRank: idx < 12 ? 0 : idx < 18 ? 1 : 2,
        flashTimer: 0,
        glassHp: 2,
        damage: 0,
      });
    });

    // Police Cruisers (布袋派出所、商港巡邏車、台17線巡邏)
    this.spawnPoliceCruiser(525, 16, Math.PI, true);
    this.spawnPoliceCruiser(-1480, 320, Math.PI / 2, true);
    this.spawnPoliceCruiser(1062, -720, 0, false);
  }

  private spawnSidewalkPedestrians(): void {
    const routes: Array<[number, number, number, number]> = [
      [-86, 4, -86, 32],
      [-58, 9, 24, 9],
      [-104, -18, -72, -18],
      [-820, -232, -750, -232],
      [-800, -168, -760, -168],
      [152, 42, 152, 92],
      [332, 48, 332, 112],
      [480, 7, 560, 7],
      [680, -695, 740, -695],
      [-1640, 4392, -1520, 4392],
      [152, 1450, 152, 1520],
      [-1520, 311, -1440, 311],
      [1200, -4032, 1300, -4032],
      [1044, 40, 1044, 140],
      [-1460, 10192, -1360, 10192],
      [-74, -12, -48, -12],
      [552, -18, 552, 60],
      [-780, -195, -730, -195],
      [690, -630, 740, -630],
      [38, 146, 110, 146],
      [-1500, 11912, -1440, 11912],
      [2172, -28, 2172, 68],
      ...BUDAI_WATERFRONT_WALK_ROUTES,
      ...BUDAI_PEDESTRIAN_WALK_ROUTES,
    ];
    const shirts = ['#0369a1', '#be123c', '#0f766e', '#b45309', '#475569', '#15803d', '#ca8a04'];
    const skins = ['#e5b699', '#d89f7c', '#ecc6ae', '#d49d79'];

    routes.forEach(([x1, z1, x2, z2], idx) => {
      const visual = createRealisticHumanMesh(
        {
          skinHex: skins[idx % skins.length],
          shirtHex: shirts[idx % shirts.length],
          shirtPattern: idx % 3 === 0 ? 'hawaiian' : idx % 3 === 1 ? 'jacket' : 'casual',
          pantsHex: idx % 2 === 0 ? '#1e293b' : '#334155',
          headgear: idx % 3 === 1 ? 'ponytail' : 'swept',
          lipstick: idx % 3 === 1,
          shades: idx % 4 === 0,
          scale: idx % 3 === 1 ? 0.66 : 0.69,
        },
        this.contactShadowTex
      );
      const t0 = (idx * 0.23) % 1;
      const px = THREE.MathUtils.lerp(x1, x2, t0);
      const pz = THREE.MathUtils.lerp(z1, z2, t0);
      const py = this.world.groundHeightAt(px, pz, 0);
      visual.root.position.set(px, py, pz);
      this.scene.add(visual.root);

      const pedVisual = visual;
      attachUmbrella(pedVisual, idx % 2 === 0 ? 0x0284c7 : 0xe11d48);
      const wfCheck = isNearWaterfront((x1 + x2) * 0.5, (z1 + z2) * 0.5, 22);
      const tierRank: 0 | 1 | 2 = wfCheck.near ? 0 : idx < 8 ? 0 : idx < 14 ? 1 : 2;
      this.pedestrians.push({
        visual: pedVisual,
        x1,
        z1,
        x2,
        z2,
        t: t0,
        dir: idx % 2 === 0 ? 1 : -1,
        speed: 1.5 + (idx % 4) * 0.28,
        animTime: idx * 1.1,
        tierRank,
        fleeTimer: 0,
        nearWaterfront: wfCheck.near,
        waterfrontSeaYaw: wfCheck.seaYaw,
        waterfrontActivity: 'none',
        waterfrontTimer: 0,
        waterfrontCycleAccum: (idx * 2.1) % 6.5,
        waterfrontCycleCount: idx,
        hasWaterfrontProp: false,
        idleActivity: 'none',
        idleTimer: 0,
        idleCooldown: (idx % 5) * 1.4,
        idlePauseTimer: 0,
        idlePauseCooldown: 3.5 + (idx % 7) * 1.7,
        hasPhoneProp: false,
      });
    });

    // Spawn 55 Animated Uniformed Students Inside All 11 Real Budai School Campuses
    const bagPalette = ['#1e293b', '#be123c', '#0369a1', '#0f766e', '#b45309'];
    const tiePalette = ['#dc2626', '#1e40af', '#f59e0b'];
    const peColors = ['#0284c7', '#16a34a', '#dc2626', '#f59e0b'];
    this.world.studentSpawnSpecs.forEach((sp, sIdx) => {
      const isGirl = sIdx % 2 === 1;
      const isPe = sp.isRunning || sIdx % 5 === 2;
      const visual = createRealisticHumanMesh(
        {
          skinHex: skins[sIdx % skins.length],
          shirtHex: isPe
            ? peColors[sIdx % peColors.length]
            : sp.kind === 'junior_high'
              ? '#f8fafc'
              : '#fef9c3',
          shirtPattern: isPe
            ? 'pe_track'
            : sp.kind === 'junior_high'
              ? 'uniform_jhs'
              : 'uniform_elem',
          pantsHex: sp.kind === 'junior_high' ? '#1e293b' : '#1d4ed8',
          headgear: isGirl ? 'ponytail' : 'swept',
          backpack: !sp.isRunning,
          backpackHex: bagPalette[sIdx % bagPalette.length],
          tieColorHex: isPe ? undefined : tiePalette[sIdx % tiePalette.length],
          scale: sp.kind === 'elementary' ? 0.56 : 0.62,
          withShadow: false,
        },
        this.contactShadowTex
      );
      const t0 = ((sIdx * 0.37) % 0.9) + 0.05;
      const sx = THREE.MathUtils.lerp(sp.x1, sp.x2, t0);
      const sz = THREE.MathUtils.lerp(sp.z1, sp.z2, t0);
      visual.root.position.set(sx, this.world.groundHeightAt(sx, sz, 0), sz);
      this.scene.add(visual.root);

      this.pedestrians.push({
        visual,
        x1: sp.x1,
        z1: sp.z1,
        x2: sp.x2,
        z2: sp.z2,
        t: t0,
        dir: sIdx % 2 === 0 ? 1 : -1,
        speed: sp.isRunning ? 3.2 + (sIdx % 3) * 0.45 : 1.35 + (sIdx % 3) * 0.25,
        animTime: sIdx * 0.85,
        tierRank: 0,
        isStudent: true,
        isRunning: sp.isRunning,
      });
    });
  }

  private spawnPoliceCruiser(x: number, z: number, yaw: number, parked = false): VehicleEntity {
    const visual = createVehicleMesh('police', 0x0f172a, this.contactShadowTex, this.isSoftwareGl);
    populateVehicleWithNpcCrew(visual, 'police', true, Math.floor(Math.abs(x + z)) + 1);
    const y = this.world.groundHeightAt(x, z, 0);
    visual.root.position.set(x, y, z);
    visual.root.rotation.y = yaw;
    this.scene.add(visual.root);

    const specs = computeUpgradedSpecs('police', 0, 0, 0, 0);
    const ent: VehicleEntity = {
      id: Date.now() + Math.floor(Math.random() * 10000),
      kind: 'police',
      name: '嘉義縣警局巡邏車',
      colorHex: 0x0f172a,
      rimStyle: visual.rimStyle,
      rimColorHex: visual.rimColorHex,
      paintFinish: visual.paintFinish,
      spoilerStyle: visual.spoilerStyle,
      neonColorHex: visual.neonColorHex,
      hornStyle: 'dual_tone',
      accelLevel: 0,
      topSpeedLevel: 0,
      handlingLevel: 0,
      nitroLevel: 0,
      nitroDrainMult: specs.nitroDrainMult,
      nitroBoostMult: specs.nitroBoostMult,
      nitroRegenMult: specs.nitroRegenMult,
      driftAngle: 0,
      visual,
      x,
      y,
      z,
      vy: 0,
      yaw,
      speed: parked ? 0 : 20,
      steerAngle: 0,
      maxSpeed: specs.maxSpeed,
      accel: specs.accel,
      turnSpeed: specs.turnSpeed,
      radius: specs.radius,
      isPolice: true,
      aiAxis: 'z',
      aiDir: 1,
      aiLaneCoord: x,
      aiBaseRoute: x,
      aiRouteMin: z - 400,
      aiRouteMax: z + 400,
      occupiedByPlayer: false,
      driverRemoved: false,
      tierRank: 0,
      flashTimer: 0,
      glassHp: 2,
      damage: 0,
    };
    this.vehicles.push(ent);
    return ent;
  }

  private getSpecsForKind(kind: VehicleKind) {
    return getBaseSpecsForKind(kind);
  }

  private resolveVehicleAudioProfile(v: VehicleEntity | null): EngineSoundProfileId {
    if (!v) return 'sedan';
    if (v.customEngineProfile) return v.customEngineProfile;
    const sv = v.streetVariant?.id;
    if (sv) {
      if (sv.startsWith('altis_')) return 'toyota_altis';
      if (sv.startsWith('camry_')) return 'toyota_camry';
      if (sv.startsWith('sentra_')) return 'nissan_sentra';
      if (sv.startsWith('teana_')) return 'nissan_teana';
      if (sv.startsWith('tiida_')) return 'nissan_tiida';
    }
    return v.kind;
  }

  // --- PUBLIC API ---

  public setSaveErrorHandler(cb: ((err: unknown) => void) | null): void {
    this.onSaveErrorCb = cb;
  }

  public setOnOpenWorkshop(cb: (() => void) | null): void {
    this.onOpenWorkshopCb = cb;
  }

  public setOnOpenGunShop(cb: (() => void) | null): void {
    this.onOpenGunShopCb = cb;
  }

  public getOfflineGcStats(): {
    pendingZoneEntries: number;
    pendingChunkProps: number;
    disposedZonesCount: number;
    currentZone: string;
  } {
    return {
      pendingZoneEntries: this.offlineZoneGcQueue.length,
      pendingChunkProps: this.aaaStreamer?.getPendingOfflineGcCount() ?? 0,
      disposedZonesCount: this.offlineZoneGcDisposedTotal,
      currentZone: this.currentZoneKey,
    };
  }

  public equipWeapon(weaponId: WeaponId): void {
    if (!this.loadingState.ready) return;
    if (weaponId !== 'none' && !this.weaponInventory.ownedWeapons.includes(weaponId)) {
      this.showToast('尚未購買此武器，請前往「布袋戰術軍械行（槍店）」選購！');
      return;
    }
    this.weaponInventory.activeWeapon = weaponId;
    if (!this.currentVehicle) {
      syncHumanWeaponVisual(this.playerVisual, weaponId);
    }
    saveLocalWeapons('autosave', this.weaponInventory);
    const label =
      weaponId === 'none'
        ? '已收起武器（徒手模式）'
        : `已裝備：${WEAPON_CATALOG[weaponId].name}`;
    this.showToast(label);
    this.pushHudSnapshot();
  }

  public purchaseWeapon(weaponId: Exclude<WeaponId, 'none'>): { ok: boolean; message: string } {
    const spec = WEAPON_CATALOG[weaponId];
    if (this.weaponInventory.ownedWeapons.includes(weaponId)) {
      this.equipWeapon(weaponId);
      return { ok: true, message: `已裝備 ${spec.name}` };
    }
    if (this.cash < spec.price) {
      this.showToast(`遊戲幣不足！購買 ${spec.name} 需要 $${spec.price}`);
      return { ok: false, message: `現金不足 $${spec.price}` };
    }
    this.cash -= spec.price;
    this.weaponInventory.ownedWeapons = [...this.weaponInventory.ownedWeapons, weaponId];
    this.weaponInventory.ammo[weaponId] = Math.min(
      spec.maxAmmo,
      this.weaponInventory.ammo[weaponId] + spec.initialAmmo
    );
    this.weaponInventory.activeWeapon = weaponId;
    if (!this.currentVehicle) {
      syncHumanWeaponVisual(this.playerVisual, weaponId);
    }
    this.audio.playLockUnlock();
    saveLocalWeapons('autosave', this.weaponInventory);
    void this.saveProgress('autosave', false);
    this.showToast(`購得 ${spec.name}（附 ${spec.initialAmmo} 發彈藥）！點擊左鍵或 J 鍵開火`);
    this.pushHudSnapshot();
    return { ok: true, message: `已購買並裝備 ${spec.name}` };
  }

  public purchaseAmmo(weaponId: Exclude<WeaponId, 'none'>): { ok: boolean; message: string } {
    const spec = WEAPON_CATALOG[weaponId];
    if (!this.weaponInventory.ownedWeapons.includes(weaponId)) {
      return { ok: false, message: '請先購買該款武器' };
    }
    if (this.weaponInventory.ammo[weaponId] >= spec.maxAmmo) {
      return { ok: false, message: '彈藥已達攜帶上限' };
    }
    if (this.cash < spec.ammoPackPrice) {
      return { ok: false, message: `現金不足 $${spec.ammoPackPrice}` };
    }
    this.cash -= spec.ammoPackPrice;
    this.weaponInventory.ammo[weaponId] = Math.min(
      spec.maxAmmo,
      this.weaponInventory.ammo[weaponId] + spec.ammoPackCount
    );
    this.audio.playPickup();
    saveLocalWeapons('autosave', this.weaponInventory);
    void this.saveProgress('autosave', false);
    this.showToast(`${spec.name} 補充 +${spec.ammoPackCount} 發彈藥`);
    this.pushHudSnapshot();
    return { ok: true, message: `已補充 +${spec.ammoPackCount} 發彈藥` };
  }

  public purchaseGunShopArmor(): { ok: boolean; message: string } {
    if (this.armor >= 100) {
      return { ok: false, message: '防彈護甲已經是 100% 滿格' };
    }
    if (this.cash < GUN_SHOP_ARMOR_PRICE) {
      return { ok: false, message: `現金不足 $${GUN_SHOP_ARMOR_PRICE}` };
    }
    this.cash -= GUN_SHOP_ARMOR_PRICE;
    this.armor = Math.min(100, this.armor + GUN_SHOP_ARMOR_GAIN);
    this.audio.playPickup();
    void this.saveProgress('autosave', false);
    this.showToast(`已穿戴戰術防彈背心 (+${GUN_SHOP_ARMOR_GAIN} 護甲)`);
    this.pushHudSnapshot();
    return { ok: true, message: `護甲提升至 ${Math.round(this.armor)}%` };
  }

  public firePlayerWeapon(): void {
    if (!this.loadingState.ready || this.phase !== 'playing' || this.currentVehicle) return;
    if (this.weaponFireCooldown > 0) return;

    const wId = this.weaponInventory.activeWeapon;
    if (wId === 'none') {
      // Unarmed melee attack against nearby pedestrians -> raises wanted if hitting a civilian
      this.weaponFireCooldown = 0.45;
      this.playerAimTimer = 0.35;
      this.playerYaw = this.freeCamYaw;
      this.audio.playBodyHit();
      const hitX = this.playerX + Math.sin(this.playerYaw) * 1.4;
      const hitZ = this.playerZ + Math.cos(this.playerYaw) * 1.4;
      for (let i = 0; i < this.pedestrians.length; i++) {
        const ped = this.pedestrians[i];
        if (!ped.visual.root.visible) continue;
        const px = ped.visual.root.position.x;
        const py = ped.visual.root.position.y;
        const pz = ped.visual.root.position.z;
        if (Math.hypot(px - hitX, pz - hitZ) < 1.85 && Math.abs(py - this.playerY) < 1.6) {
          this.spawnBloodSplatter(px, py + 1.1, pz, 7);
          ped.dir = (ped.dir === 1 ? -1 : 1) as 1 | -1;
          ped.fleeTimer = 8.0;
          if (this.gtaFlags.wantedPolice) this.raiseWanted(1);
          this.showToast('攻擊路人！警方接獲報案追緝中');
          break;
        }
      }
      return;
    }

    const ammoLeft = this.weaponInventory.ammo[wId];
    if (ammoLeft <= 0) {
      this.weaponFireCooldown = 0.35;
      this.audio.playLockClick(false);
      this.showToast(`${WEAPON_CATALOG[wId].name} 彈藥用罄，請前往布袋槍店補彈！`);
      return;
    }

    const spec = WEAPON_CATALOG[wId];
    this.weaponInventory.ammo[wId] = Math.max(0, ammoLeft - 1);
    this.weaponFireCooldown = spec.cooldownSec;
    this.playerAimTimer = 0.72;
    this.playerYaw = this.freeCamYaw;
    syncHumanWeaponVisual(this.playerVisual, wId);

    const aimPitch = (this.camPitchOffset - 0.14) * -0.55;
    const muzzleX = this.playerX + Math.sin(this.playerYaw) * 0.72;
    const muzzleY = this.playerY + 0.96;
    const muzzleZ = this.playerZ + Math.cos(this.playerYaw) * 0.72;
    const horiz = Math.cos(aimPitch);

    for (let p = 0; p < spec.pellets; p++) {
      const yawJitter = (Math.random() - 0.5) * spec.spreadRad;
      const pitchJitter = (Math.random() - 0.5) * spec.spreadRad * 0.65;
      const fireYaw = this.playerYaw + yawJitter;
      const slotIdx = this.bulletPoolCursor;
      this.bulletPoolCursor = (this.bulletPoolCursor + 1) % BULLET_POOL_SIZE;
      const bSlot = this.bulletPool[slotIdx];
      bSlot.active = true;
      bSlot.owner = 'player';
      bSlot.x = muzzleX;
      bSlot.y = muzzleY;
      bSlot.z = muzzleZ;
      bSlot.vx = Math.sin(fireYaw) * horiz * spec.bulletSpeed;
      bSlot.vy = (Math.sin(aimPitch) + pitchJitter) * spec.bulletSpeed;
      bSlot.vz = Math.cos(fireYaw) * horiz * spec.bulletSpeed;
      bSlot.life = 0;
      bSlot.damage = spec.damage;
    }
    this.bulletMatrixDirty = true;
    this.audio.playGunshot(2);
    this.spawnParticles(muzzleX, muzzleY, muzzleZ, 3, 0xfde047, 3.2);
    this.shakeIntensity = Math.max(this.shakeIntensity, wId === 'shotgun' ? 0.24 : 0.1);
  }

  public async refreshSaveSlots(cloudUser: CloudUserSummary | null): Promise<void> {
    this.cloudUser = cloudUser;
    const localSlots = loadAllLocalSlots();
    if (!cloudUser || !cloudUser.emailVerified) {
      this.saveSlots = localSlots;
      this.lastSavedAt = this.saveSlots[0]?.savedAtMs ?? this.lastSavedAt;
      this.pushHudSnapshot();
      return;
    }

    this.cloudSyncing = true;
    this.pushHudSnapshot();
    try {
      const cloudSlots = await loadCloudSlots();
      this.saveSlots = mergeSaveSlots(localSlots, cloudSlots);
      this.lastSavedAt = this.saveSlots[0]?.savedAtMs ?? this.lastSavedAt;
    } catch (err) {
      this.saveSlots = localSlots;
      this.onSaveErrorCb?.(err);
    } finally {
      this.cloudSyncing = false;
      this.pushHudSnapshot();
    }
  }

  public exportSavePayload(): BudaiSavePayload {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const yaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;

    const ahhaiPos =
      this.activeProtagonist === 'ahhai'
        ? { x: px, y: py, z: pz, yaw }
        : { ...this.protagonistSavedPos.ahhai };
    const xiaolanPos =
      this.activeProtagonist === 'xiaolan'
        ? { x: px, y: py, z: pz, yaw }
        : { ...this.protagonistSavedPos.xiaolan };

    const collectedPackages: number[] = [];
    this.world.collectibles.forEach((c, idx) => {
      if (c.collected) collectedPackages.push(idx);
    });

    const collectedSalvages: number[] = [];
    this.world.seaSalvageItems.forEach((s, idx) => {
      if (s.collected) collectedSalvages.push(idx);
    });

    const clearedSpeedTraps: number[] = [];
    this.world.speedTrapGates.forEach((tr, idx) => {
      if (tr.cleared) clearedSpeedTraps.push(idx);
    });

    // Save current vehicle, last driven vehicle, customized/upgraded vehicles, and starter GT (capped <= 12)
    const savedVehIds = new Set<number>();
    const vehiclesToSave: SavedVehicleState[] = [];
    const pushVehicle = (v: VehicleEntity | undefined) => {
      if (!v || savedVehIds.has(v.id) || v.isPolice || vehiclesToSave.length >= 12) return;
      savedVehIds.add(v.id);
      vehiclesToSave.push({
        id: v.id,
        colorHex: v.colorHex,
        rimStyle: v.rimStyle,
        rimColorHex: v.rimColorHex,
        paintFinish: v.paintFinish,
        spoilerStyle: v.spoilerStyle,
        neonColorHex: v.neonColorHex,
        hornStyle: v.hornStyle,
        accelLevel: v.accelLevel,
        topSpeedLevel: v.topSpeedLevel,
        handlingLevel: v.handlingLevel,
        nitroLevel: v.nitroLevel,
        x: v.x,
        y: v.y,
        z: v.z,
        yaw: v.yaw,
        glassHp: v.glassHp,
        unlocked: !v.isParkedLocked,
      });
    };

    if (this.currentVehicle && !this.currentVehicle.isPolice) {
      pushVehicle(this.currentVehicle);
    }
    if (this.lastDrivenVehicleId !== null) {
      pushVehicle(this.vehicles.find((v) => v.id === this.lastDrivenVehicleId));
    }
    for (const v of this.vehicles) {
      if (vehiclesToSave.length >= 12) break;
      if (
        v.accelLevel > 0 ||
        v.topSpeedLevel > 0 ||
        v.handlingLevel > 0 ||
        v.nitroLevel > 0 ||
        v.neonColorHex !== null ||
        v.spoilerStyle !== 'none' ||
        v.paintFinish !== 'gloss' ||
        v.id <= 6 ||
        (v.kind === 'boat' && v.id <= 26)
      ) {
        pushVehicle(v);
      }
    }

    return sanitizeSavePayload({
      version: 1,
      platform: this.platform,
      bloomEnabled: this.bloomEnabled,
      timeOfDay: this.timeOfDay,
      worldHour: this.worldHour,
      weather: this.weather.state,
      activeProtagonist: this.activeProtagonist,
      ahhaiPos,
      xiaolanPos,
      playerX: px,
      playerY: py,
      playerZ: pz,
      playerYaw: yaw,
      cash: this.cash,
      health: this.health,
      armor: this.armor,
      nitro: this.nitro,
      saltBags: this.saltBags,
      storyChapterIndex: this.storyChapterIndex,
      storyCompleted: this.storyCompleted,
      activeTool: this.activeTool,
      flashlightOn: this.flashlightOn,
      radioStation: this.audio.getRadioStation(),
      lastDrivenVehicleId: this.lastDrivenVehicleId,
      inVehicle: Boolean(this.currentVehicle),
      gpsTarget: this.gpsTarget ? { ...this.gpsTarget } : null,
      collectedPackages,
      collectedSalvages,
      clearedSpeedTraps,
      vehicles: vehiclesToSave,
    });
  }

  public async saveProgress(
    slotId: SaveSlotId = 'autosave',
    showFeedback = true
  ): Promise<SaveSlotSummary | null> {
    if (this.phase !== 'playing' && this.phase !== 'paused') {
      return null;
    }
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const district = this.world.getDistrictAt(px, pz, py);
    const storyChapter = this.storyCompleted
      ? BUDAI_STORY_CHAPTERS.length
      : Math.min(BUDAI_STORY_CHAPTERS.length, this.storyChapterIndex + 1);
    const payload = this.exportSavePayload();

    const localSummary = saveLocalSlot({
      slotId,
      district,
      storyChapter,
      payload,
    });
    saveLocalWeapons(slotId, this.weaponInventory);
    this.lastSavedAt = localSummary.savedAtMs;
    this.saveSlots = mergeSaveSlots(
      loadAllLocalSlots(),
      this.saveSlots.filter((s) => s.source !== 'local')
    );

    if (showFeedback) {
      this.audio.playPickup();
      this.showToast(
        this.cloudUser?.emailVerified
          ? `已保存「${localSummary.slotLabel}」，正同步雲端...`
          : `已保存進度至「${localSummary.slotLabel}」`
      );
    }
    this.pushHudSnapshot();

    if (this.cloudUser?.emailVerified) {
      if (slotId === 'autosave' && this.cloudWriteInFlight) {
        return localSummary;
      }
      this.cloudWriteInFlight = true;
      this.cloudSyncing = true;
      this.pushHudSnapshot();
      try {
        const synced = await saveCloudSlot({
          slotId,
          district,
          storyChapter,
          payload,
        });
        if (synced) {
          this.saveSlots = mergeSaveSlots(loadAllLocalSlots(), [
            ...this.saveSlots.filter((s) => s.slotId !== slotId && s.source !== 'local'),
            synced,
          ]);
          this.lastSavedAt = synced.savedAtMs;
          if (showFeedback) {
            this.showToast(`「${synced.slotLabel}」已成功保存並同步至 Google 雲端存檔！`);
          }
          this.pushHudSnapshot();
          return synced;
        }
      } catch (err) {
        this.onSaveErrorCb?.(err);
        if (showFeedback) {
          this.showToast(`「${localSummary.slotLabel}」已本機保存（雲端同步失敗）`);
        }
      } finally {
        this.cloudWriteInFlight = false;
        this.cloudSyncing = false;
        this.pushHudSnapshot();
      }
    }

    return localSummary;
  }

  public saveToLocalSync(): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const district = this.world.getDistrictAt(px, pz, py);
    const storyChapter = this.storyCompleted
      ? BUDAI_STORY_CHAPTERS.length
      : Math.min(BUDAI_STORY_CHAPTERS.length, this.storyChapterIndex + 1);
    const summary = saveLocalSlot({
      slotId: 'autosave',
      district,
      storyChapter,
      payload: this.exportSavePayload(),
    });
    saveLocalWeapons('autosave', this.weaponInventory);
    this.lastSavedAt = summary.savedAtMs;
    this.saveSlots = mergeSaveSlots(
      loadAllLocalSlots(),
      this.saveSlots.filter((s) => s.source !== 'local')
    );
  }

  public applySavePayload(rawPayload: BudaiSavePayload, toastMsg?: string): void {
    const data = sanitizeSavePayload(rawPayload);
    this.audio.unlock();
    this.clearPoliceCombat();
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.policeBustTimer = 0;
    this.wastedSlowMoTimer = 0;
    this.hitFlashTimer = 0;
    this.mission.active = false;
    this.mission.id = null;
    this.missionWaypointMesh.visible = false;
    this.saltDryingActive = false;
    this.saltDryingElapsed = 0;

    if (this.currentVehicle) {
      this.exitVehicle();
    }

    if (this.platform !== data.platform) {
      this.platform = data.platform;
      this.applyPlatformProfile(data.platform);
    }
    if (this.bloomEnabled !== data.bloomEnabled) {
      this.bloomEnabled = data.bloomEnabled;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.setupPostProcessing(w, h);
    }

    this.weather.force(data.weather);
    this.hourTarget = null;
    this.worldHour = data.worldHour;
    this.timeOfDay = data.timeOfDay;
    this.syncDayPhase(true);

    this.cash = data.cash;
    this.health = Math.max(35, data.health);
    this.armor = data.armor;
    this.nitro = data.nitro;
    this.saltBags = data.saltBags;
    this.activeTool = data.activeTool;
    this.flashlightOn = data.flashlightOn && data.activeTool === 'flashlight';
    if (!this.flashlightOn) this.flashlight.intensity = 0;
    this.audio.setRadioStation(data.radioStation);

    // Collectibles
    const pkgSet = new Set(data.collectedPackages);
    this.packagesFound = 0;
    this.world.collectibles.forEach((c, idx) => {
      const got = pkgSet.has(idx);
      c.collected = got;
      c.mesh.visible = !got;
      if (got) this.packagesFound++;
    });

    const salSet = new Set(data.collectedSalvages);
    this.salvageFound = 0;
    this.world.seaSalvageItems.forEach((s, idx) => {
      const got = salSet.has(idx);
      s.collected = got;
      s.mesh.visible = !got;
      if (got) this.salvageFound++;
    });

    const trapSet = new Set(data.clearedSpeedTraps);
    this.speedTrapsCleared = 0;
    this.world.speedTrapGates.forEach((tr, idx) => {
      const cleared = trapSet.has(idx);
      tr.cleared = cleared;
      if (cleared) this.speedTrapsCleared++;
    });

    // Vehicles
    for (const sv of data.vehicles) {
      const veh = this.vehicles.find((v) => v.id === sv.id);
      if (!veh) continue;
      veh.colorHex = sv.colorHex;
      veh.rimStyle = sv.rimStyle;
      veh.rimColorHex = sv.rimColorHex;
      veh.paintFinish = sv.paintFinish ?? 'gloss';
      veh.spoilerStyle = sv.spoilerStyle ?? 'none';
      veh.neonColorHex = sv.neonColorHex ?? null;
      veh.hornStyle = sv.hornStyle ?? 'standard';
      veh.accelLevel = sv.accelLevel;
      veh.topSpeedLevel = sv.topSpeedLevel;
      veh.handlingLevel = sv.handlingLevel ?? 0;
      veh.nitroLevel = sv.nitroLevel ?? 0;
      const specs = computeUpgradedSpecs(
        veh.kind,
        veh.accelLevel,
        veh.topSpeedLevel,
        veh.handlingLevel,
        veh.nitroLevel
      );
      veh.accel = specs.accel;
      veh.maxSpeed = specs.maxSpeed;
      veh.turnSpeed = specs.turnSpeed;
      veh.nitroDrainMult = specs.nitroDrainMult;
      veh.nitroBoostMult = specs.nitroBoostMult;
      veh.nitroRegenMult = specs.nitroRegenMult;
      applyVehicleWorkshopAppearance(
        veh.visual,
        veh.colorHex,
        veh.rimStyle,
        veh.rimColorHex,
        veh.paintFinish,
        veh.spoilerStyle,
        veh.neonColorHex
      );
      if (sv.unlocked) veh.isParkedLocked = false;
      veh.x = sv.x;
      veh.y = sv.y;
      veh.z = sv.z;
      veh.yaw = sv.yaw;
      veh.speed = 0;
      veh.damage = 0;
      veh.exploded = false;
      veh.fireTimer = 0;
      veh.wreckBurnTimer = 0;
      veh.visual.bodyPivot.position.set(0, 0, 0);
      veh.visual.bodyPivot.rotation.set(0, 0, 0);
      veh.visual.bodyPivot.scale.set(1, 1, 1);
      veh.visual.root.position.set(sv.x, sv.y, sv.z);
      veh.visual.root.rotation.y = sv.yaw;
      if (sv.glassHp >= 2) {
        this.restoreVehicleGlass(veh);
      } else {
        veh.glassHp = 2;
        this.damageVehicleGlass(veh, 2 - sv.glassHp, sv.x, sv.y + 1.2, sv.z);
      }
    }

    // Protagonists & position
    this.protagonistSavedPos.ahhai = { ...data.ahhaiPos };
    this.protagonistSavedPos.xiaolan = { ...data.xiaolanPos };
    this.activeProtagonist = data.activeProtagonist;
    const other: ProtagonistId = data.activeProtagonist === 'ahhai' ? 'xiaolan' : 'ahhai';
    const otherPos = this.protagonistSavedPos[other];
    this.playerVisuals[other].root.position.set(otherPos.x, otherPos.y, otherPos.z);
    this.playerVisuals[other].root.rotation.y = otherPos.yaw;
    this.playerVisuals[other].root.visible = true;
    applyHumanPose(this.playerVisuals[other], 'idle', 0);

    this.playerX = data.playerX;
    this.playerY = data.playerY;
    this.playerZ = data.playerZ;
    this.playerYaw = data.playerYaw;
    this.freeCamYaw = data.playerYaw;
    this.playerVy = 0;

    this.lastDrivenVehicleId = data.lastDrivenVehicleId;
    if (data.inVehicle && data.lastDrivenVehicleId !== null) {
      const targetVeh =
        this.vehicles.find((v) => v.id === data.lastDrivenVehicleId) ?? this.vehicles[0];
      if (targetVeh) {
        targetVeh.x = data.playerX;
        targetVeh.y = data.playerY;
        targetVeh.z = data.playerZ;
        targetVeh.yaw = data.playerYaw;
        targetVeh.speed = 0;
        targetVeh.visual.root.position.set(targetVeh.x, targetVeh.y, targetVeh.z);
        targetVeh.visual.root.rotation.y = targetVeh.yaw;
        this.enterVehicle(targetVeh, true);
      }
    } else {
      this.playerVisual.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerVisual.root.rotation.y = this.playerYaw;
      this.playerVisual.root.visible = true;
      if (this.playerVisual.contactShadow) this.playerVisual.contactShadow.visible = true;
      applyHumanPose(this.playerVisual, 'idle', 0);
    }

    // Story & GPS
    this.storyCompleted = data.storyCompleted || data.storyChapterIndex >= BUDAI_STORY_CHAPTERS.length;
    this.storyChapterIndex = Math.min(data.storyChapterIndex, BUDAI_STORY_CHAPTERS.length - 1);
    if (this.storyCompleted) {
      this.storyWaypointMesh.visible = false;
    } else {
      const ch = BUDAI_STORY_CHAPTERS[this.storyChapterIndex];
      const deckHint = Math.abs(ch.targetX - HWY61_X) <= 24 ? 11.5 : 0;
      this.storyWaypointMesh.position.set(
        ch.targetX,
        this.world.groundHeightAt(ch.targetX, ch.targetZ, deckHint) + 19,
        ch.targetZ
      );
      this.storyWaypointMesh.visible = true;
    }

    if (data.gpsTarget) {
      this.gpsTarget = { ...data.gpsTarget };
      this.gpsWaypointMesh.position.set(data.gpsTarget.x, 16, data.gpsTarget.z);
      this.gpsWaypointMesh.visible = true;
    } else {
      this.gpsTarget = null;
      this.gpsWaypointMesh.visible = false;
    }

    // Snap camera immediately to loaded position
    const camDist = this.currentVehicle ? 10 : 5.6;
    const camH = this.currentVehicle ? 4.2 : 2.8;
    this.camPos.set(
      this.playerX - Math.sin(this.playerYaw) * camDist,
      this.playerY + camH,
      this.playerZ - Math.cos(this.playerYaw) * camDist
    );
    this.camLook.set(this.playerX, this.playerY + 0.98, this.playerZ);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.autoSaveAccum = 0;
    this.phase = 'playing';
    this.showToast(toastMsg ?? '已載入保存進度，歡迎回到布袋鎮！');
    this.pushHudSnapshot();
  }

  public loadSlotProgress(slotId: SaveSlotId): boolean {
    if (!this.loadingState.ready) {
      this.pendingStartAction = { type: 'loadSlot', slotId };
      return true;
    }
    const found =
      this.saveSlots.find((s) => s.slotId === slotId) ??
      loadAllLocalSlots().find((s) => s.slotId === slotId);
    if (!found) {
      this.showToast('找不到該存檔槽資料');
      return false;
    }
    this.weaponInventory = loadLocalWeapons(slotId);
    this.applySavePayload(found.payload, `已載入「${found.slotLabel}」（第 ${found.storyChapter} 章）`);
    if (!this.currentVehicle) {
      syncHumanWeaponVisual(this.playerVisual, this.weaponInventory.activeWeapon);
    }
    return true;
  }

  public async deleteSlotProgress(slotId: SaveSlotId): Promise<void> {
    deleteLocalSlot(slotId);
    if (this.cloudUser?.emailVerified) {
      try {
        await deleteCloudSlot(slotId);
      } catch (err) {
        this.onSaveErrorCb?.(err);
      }
    }
    await this.refreshSaveSlots(this.cloudUser);
    this.showToast('已清除該存檔槽紀錄');
  }

  public continueSavedGame(): boolean {
    if (!this.loadingState.ready) {
      this.pendingStartAction = { type: 'continue' };
      return true;
    }
    const latest = this.saveSlots[0] ?? getLatestLocalSlot();
    if (!latest) return false;
    this.weaponInventory = loadLocalWeapons(latest.slotId);
    this.applySavePayload(latest.payload, `歡迎回來！已讀取「${latest.slotLabel}」`);
    if (!this.currentVehicle) {
      syncHumanWeaponVisual(this.playerVisual, this.weaponInventory.activeWeapon);
    }
    return true;
  }

  public startNewGame(): void {
    if (!this.loadingState.ready) {
      this.pendingStartAction = { type: 'new' };
      return;
    }
    this.clearPoliceCombat();
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.policeThreat = 0;
    this.policeInSight = false;
    this.policeSearchMode = 'idle';
    this.policeActiveUnits = 0;
    this.policeAlertToastMode = 'idle';
    for (const v of this.vehicles) {
      if (v.exploded || v.damage > 0) {
        this.restoreVehicleVisualCondition(v);
      }
    }
    this.cash = 1200;
    this.health = 100;
    this.armor = 50;
    this.nitro = 100;
    this.saltBags = 0;
    this.weaponInventory = createDefaultWeaponsState();
    syncHumanWeaponVisual(this.playerVisuals.ahhai, 'none');
    syncHumanWeaponVisual(this.playerVisuals.xiaolan, 'none');
    this.packagesFound = 0;
    this.salvageFound = 0;
    this.speedTrapsCleared = 0;
    this.world.collectibles.forEach((c) => {
      c.collected = false;
      c.mesh.visible = true;
    });
    this.world.seaSalvageItems.forEach((s) => {
      s.collected = false;
      s.mesh.visible = true;
    });
    this.world.speedTrapGates.forEach((tr) => {
      tr.cleared = false;
    });
    this.gpsTarget = null;
    this.gpsWaypointMesh.visible = false;
    this.mission.active = false;
    this.mission.id = null;
    this.mission.missionStage = undefined;
    this.activeRepeatableJob = null;
    this.missionTaskProgress = 0;
    this.missionHoldActive = false;
    this.missionCutsceneActive = null;
    this.missionCutsceneElapsed = 0;
    this.missionWaypointMesh.visible = false;
    this.phase = 'title';
    this.startGame(false);
  }

  public startGame(skipCutscene = false): void {
    if (!this.loadingState.ready) {
      this.pendingStartAction = { type: 'start', skipCutscene };
      return;
    }
    this.audio.unlock();
    if (this.phase === 'title') {
      if (skipCutscene) {
        this.finishIntroCutscene();
      } else {
        this.beginIntroCutscene();
      }
      return;
    }
    if (this.phase === 'wasted') {
      this.health = 100;
      this.armor = 50;
      this.wantedLevel = 0;
      this.wantedCooldown = 0;
      this.policeThreat = 0;
      this.policeInSight = false;
      this.policeSearchMode = 'idle';
      this.policeActiveUnits = 0;
      this.policeAlertToastMode = 'idle';
      this.wastedSlowMoTimer = 0;
      this.policeBustTimer = 0;
      this.hitFlashTimer = 0;
      this.clearPoliceCombat();
      this.exitVehicle();
      this.playerX = -92;
      this.playerZ = 16;
      this.playerY = 0;
      this.phase = 'playing';
      if (this.vehicles.length > 0) {
        if (this.vehicles[0].exploded || this.vehicles[0].damage > 0.3) {
          this.restoreVehicleVisualCondition(this.vehicles[0]);
        }
        this.vehicles[0].x = -96;
        this.vehicles[0].z = 12;
        this.vehicles[0].y = this.world.groundHeightAt(-96, 12, 0);
        this.vehicles[0].yaw = Math.PI;
        this.vehicles[0].speed = 0;
        this.enterVehicle(this.vehicles[0]);
      }
      void this.saveProgress('autosave', false);
      this.showToast(
        this.wastedReason === 'busted'
          ? '已從布袋派出所交保釋放，繼續你的海岸行動！'
          : '已於布袋海港醫護站重生，繼續你的海岸行動！'
      );
      this.pushHudSnapshot();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.pushHudSnapshot();
    }
  }

  private beginIntroCutscene(): void {
    this.exitVehicle();
    this.phase = 'intro';
    this.introElapsed = 0;
    this.introShotIndex = 0;
    this.introCaptionTitle = '嘉義縣布袋鎮 · BUDAI COAST';
    this.introCaptionSubtitle = '海風吹過高跟鞋教堂與觀光漁市——大布袋的暗流正式揭開序幕';
    this.storyChapterIndex = 0;
    this.storyCompleted = false;
    this.activeDialogue = null;
    this.dialogueTimer = 0;

    // Position both GTA 6 style protagonists side by side at Budai Fish Market boardwalk
    this.playerVisuals.ahhai.root.visible = true;
    this.playerVisuals.xiaolan.root.visible = true;
    this.playerVisuals.ahhai.root.position.set(-90.4, 0, 23);
    this.playerVisuals.xiaolan.root.position.set(-88.7, 0, 23.4);
    this.playerVisuals.ahhai.root.rotation.y = Math.PI;
    this.playerVisuals.xiaolan.root.rotation.y = Math.PI;
    if (this.playerVisuals.ahhai.contactShadow) this.playerVisuals.ahhai.contactShadow.visible = true;
    if (this.playerVisuals.xiaolan.contactShadow) this.playerVisuals.xiaolan.contactShadow.visible = true;

    this.audio.playIntroStinger();
    this.pushHudSnapshot();
  }

  public skipIntro(): void {
    if (this.phase !== 'intro') return;
    this.finishIntroCutscene();
  }

  private finishIntroCutscene(): void {
    this.phase = 'playing';
    this.protagonistSavedPos.ahhai = { x: -96, y: 0, z: 12, yaw: Math.PI };
    this.protagonistSavedPos.xiaolan = { x: -790, y: 0, z: -220, yaw: 0.4 };

    // Keep Xiaolan waiting realistically at High-Heel Ocean Park when 阿海 starts
    this.playerVisuals.xiaolan.root.position.set(
      this.protagonistSavedPos.xiaolan.x,
      this.world.groundHeightAt(this.protagonistSavedPos.xiaolan.x, this.protagonistSavedPos.xiaolan.z, 0),
      this.protagonistSavedPos.xiaolan.z
    );
    this.playerVisuals.xiaolan.root.rotation.y = this.protagonistSavedPos.xiaolan.yaw;
    this.playerVisuals.xiaolan.root.visible = true;
    applyHumanPose(this.playerVisuals.xiaolan, 'idle', 0);

    this.playerX = -96;
    this.playerZ = 12;
    this.playerY = this.world.groundHeightAt(-96, 12, 0);
    this.playerYaw = Math.PI;

    if (this.vehicles.length > 0) {
      this.vehicles[0].x = -96;
      this.vehicles[0].z = 12;
      this.vehicles[0].y = this.world.groundHeightAt(-96, 12, 0);
      this.vehicles[0].yaw = Math.PI;
      this.vehicles[0].speed = 0;
      this.enterVehicle(this.vehicles[0]);
    }

    this.camPos.set(-96, 4.1, 22);
    this.camLook.set(-96, 1.3, 6);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.activateStoryChapter(0);
    this.saveToLocalSync();
    this.showToast('單人探索模式啟動！系統會自動保存進度（按 F5 可隨時快速存檔）');
    this.pushHudSnapshot();
  }

  private activateStoryChapter(index: number, withCutscene = false): void {
    if (index >= BUDAI_STORY_CHAPTERS.length) {
      this.storyCompleted = true;
      this.storyWaypointMesh.visible = false;
      this.audio.playMissionComplete();
      this.triggerDialogue({
        speaker: '阿海 & 小嵐',
        role: '主線全 24 章破關',
        accentColor: '#34d399',
        line: '從嘉義布袋漁港、東石漁人碼頭、嘉義中央噴水圓環一路挺進阿里山 860m 神木車站與台南北門鹽田，整個嘉義縣山海已經盡在掌握！',
      });
      if (withCutscene) {
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('story_chapter', {
            badge: 'STORY FINALE · 主線全章破關',
            title: '制霸布袋・嘉南鹽海傳說',
            targetX: -92,
            targetZ: 16,
            speaker: '阿海 & 小嵐',
            subtitle: '整條嘉南西濱海岸線已盡在掌握，自由駕駛與接單模式持續開放！',
            accentColor: '#34d399',
          })
        );
      }
      return;
    }
    this.storyChapterIndex = index;
    const ch = BUDAI_STORY_CHAPTERS[index];
    const deckHint = Math.abs(ch.targetX - HWY61_X) <= 24 ? 11.5 : 0;
    this.storyWaypointMesh.position.set(
      ch.targetX,
      this.world.groundHeightAt(ch.targetX, ch.targetZ, deckHint) + 19,
      ch.targetZ
    );
    this.storyWaypointMesh.visible = true;
    this.triggerDialogue(ch.dialogue);
    if (withCutscene) {
      this.triggerMissionCutscene(
        buildMissionCutscenePreset('story_chapter', {
          title: ch.title,
          targetX: ch.targetX,
          targetZ: ch.targetZ,
          speaker: ch.dialogue.speaker,
          subtitle: ch.objective,
          accentColor: ch.dialogue.accentColor,
        })
      );
    }
  }

  private triggerDialogue(dlg: StoryDialogue): void {
    this.activeDialogue = dlg;
    this.dialogueTimer = 7.2;
    this.audio.playRadioChirp();
  }

  public switchProtagonist(): void {
    if (this.phase !== 'playing' || this.skyZoomTimer > 0) return;

    const fromX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const fromY = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const fromZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const fromYaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;

    // Save departing protagonist spot on map cleanly
    if (this.currentVehicle) {
      this.exitVehicle();
    }
    this.protagonistSavedPos[this.activeProtagonist] = {
      x: fromX,
      y: fromY,
      z: fromZ,
      yaw: fromYaw,
    };
    const prevVisual = this.playerVisual;
    prevVisual.root.position.set(fromX, fromY, fromZ);
    prevVisual.root.rotation.y = fromYaw;
    prevVisual.root.visible = true;
    applyHumanPose(prevVisual, 'idle', 0);

    const next: ProtagonistId = this.activeProtagonist === 'ahhai' ? 'xiaolan' : 'ahhai';
    this.activeProtagonist = next;
    const target = this.protagonistSavedPos[next];
    this.playerX = target.x;
    this.playerY = this.world.groundHeightAt(target.x, target.z, target.y);
    this.playerZ = target.z;
    this.playerYaw = target.yaw;
    this.playerVy = 0;
    this.freeCamYaw = target.yaw;

    const nextVisual = this.playerVisual;
    nextVisual.root.position.set(this.playerX, this.playerY, this.playerZ);
    nextVisual.root.rotation.y = this.playerYaw;
    nextVisual.root.visible = true;
    if (nextVisual.contactShadow) nextVisual.contactShadow.visible = true;
    syncHumanWeaponVisual(prevVisual, 'none');
    syncHumanWeaponVisual(nextVisual, this.weaponInventory.activeWeapon);
    applyHumanPose(nextVisual, 'idle', 0);

    // Trigger GTA 6 signature 3-stage Aerial Sky-Zoom Swoop!
    this.skyZoomFrom.set(fromX, fromY, fromZ);
    this.skyZoomTo.set(this.playerX, this.playerY, this.playerZ);
    this.skyZoomTimer = this.skyZoomDuration;
    this.audio.playSkyZoomWhoosh();
    this.showToast(`高空衛星切換：${next === 'ahhai' ? '阿海 Ah-Hai' : '小嵐 Xiao-Lan'}`);
    this.pushHudSnapshot();
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    this.heldKeys.clear();
    this.pushHudSnapshot();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.heldKeys.clear();
      void this.saveProgress('autosave', false);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
    }
    this.pushHudSnapshot();
  }

  public setGpsTarget(x: number, z: number, name: string): void {
    this.gpsTarget = { x, z, name };
    this.gpsWaypointMesh.position.set(x, 16, z);
    this.gpsWaypointMesh.visible = true;
    this.showToast(`GPS 導航已設定：${name}`);
    this.pushHudSnapshot();
  }

  public clearGpsTarget(): void {
    this.gpsTarget = null;
    this.gpsWaypointMesh.visible = false;
    this.pushHudSnapshot();
  }

  public teleportTo(targetX: number, targetZ: number, label: string): void {
    const rSearch = [0, 12, 20, 28, 36];
    const preferElev = Math.abs(targetX - HWY61_X) <= 24 ? 11.5 : 0;
    let safeX = THREE.MathUtils.clamp(targetX, WORLD_BOUNDS.minX + 60, WORLD_BOUNDS.maxX - 60);
    let safeZ = THREE.MathUtils.clamp(targetZ, WORLD_BOUNDS.minZ + 60, WORLD_BOUNDS.maxZ - 60);
    let safeY = this.world.groundHeightAt(safeX, safeZ, preferElev);

    outer: for (const rad of rSearch) {
      const steps = rad === 0 ? 1 : 8;
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const cx = THREE.MathUtils.clamp(targetX + Math.cos(ang) * rad, WORLD_BOUNDS.minX + 60, WORLD_BOUNDS.maxX - 60);
        const cz = THREE.MathUtils.clamp(targetZ + Math.sin(ang) * rad, WORLD_BOUNDS.minZ + 60, WORLD_BOUNDS.maxZ - 60);
        const cy = this.world.groundHeightAt(cx, cz, preferElev);
        if (!this.world.isWaterAt(cx, cz) && !this.collidesWithBuildings(cx, cz, 2.2, cy)) {
          safeX = cx;
          safeZ = cz;
          safeY = cy;
          break outer;
        }
      }
    }

    if (this.currentVehicle) {
      this.currentVehicle.x = safeX;
      this.currentVehicle.z = safeZ;
      this.currentVehicle.y = safeY;
      this.currentVehicle.vy = 0;
      this.currentVehicle.speed = 0;
      this.currentVehicle.visual.root.position.set(safeX, safeY, safeZ);
    } else {
      this.playerVisual.root.position.set(safeX, safeY, safeZ);
    }
    this.playerX = safeX;
    this.playerY = safeY;
    this.playerZ = safeZ;
    this.playerVy = 0;
    if (!this.currentVehicle) {
      this.freeCamYaw = this.playerYaw;
    }
    this.camPos.set(safeX - Math.sin(this.playerYaw) * 14, safeY + 8, safeZ - Math.cos(this.playerYaw) * 14);
    this.camLook.set(safeX, safeY + 1.5, safeZ);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.showToast(`已快速傳送至：${label}`);
    this.pushHudSnapshot();
  }

  public setPlatformMode(mode: PlatformMode): void {
    if (this.platform === mode) return;
    this.platform = mode;
    this.applyPlatformProfile(mode);
    const labelMap: Record<PlatformMode, string> = {
      desktop: '已切換：電腦 100% 60FPS 高畫質引擎',
      tablet: '已切換：平板均衡高畫質 (觸控介面)',
      mobile: '已切換：手機流暢觸控版 (極速 60fps 優化)',
    };
    this.showToast(labelMap[mode]);
    this.pushHudSnapshot();
  }

  public toggleBloom(): void {
    this.bloomEnabled = !this.bloomEnabled;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.setupPostProcessing(width, height);
    this.showToast(
      this.bloomEnabled
        ? '已開啟電影光暈 Bloom 後製（可隨時關閉保 60FPS）'
        : '已關閉 Bloom 後製：鎖定電腦版 100% 60FPS 極速直連渲染'
    );
    this.pushHudSnapshot();
  }

  public toggleSsao(): void {
    if (this.isSoftwareGl) {
      this.showToast('軟體 WebGL 模式下已停用 SSAO 以確保流暢度');
      return;
    }
    this.ssaoEnabled = !this.ssaoEnabled;
    if (this.ssaoEnabled && this.aaaPreset === 'standard') {
      this.aaaPreset = 'high';
    }
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.setupPostProcessing(width, height);
    this.showToast(
      this.ssaoEnabled
        ? '已開啟自適應距離環境光遮蔽 (Adaptive SSAO)'
        : '已關閉 SSAO 環境光遮蔽'
    );
    this.pushHudSnapshot();
  }

  public optimizeAaaMaterials(
    preferredCodec: 'auto' | CompressedTextureCodec = 'auto',
    silent = false
  ): MaterialCompressionReport {
    const gl = this.renderer.getContext() as WebGL2RenderingContext | null;
    const skipTextures = new Set<THREE.Texture | null | undefined>([
      this.world.waterNormalTex,
      this.contactShadowTex,
      this.smokeTex,
      this.crackedGlassTex,
      this.currentSkyTex,
    ]);
    const report = optimizeSceneMaterials(this.scene, gl, {
      preferredCodec,
      skipTextures,
      maxAnisotropy: Math.min(16, this.renderer.capabilities.getMaxAnisotropy()),
      onCompressedTextureCreated: (tex) => {
        this.compressedTexturesToDispose.push(tex);
      },
    });

    const totalCompressed =
      this.lastCompressionReport.texturesCompressed + report.texturesCompressed;
    const totalRawBefore =
      this.lastCompressionReport.rawBytesBefore + report.rawBytesBefore;
    const totalAfter =
      this.lastCompressionReport.compressedBytesAfter + report.compressedBytesAfter;
    const totalSavedBytes = Math.max(0, totalRawBefore - totalAfter);

    this.lastCompressionReport = {
      codec:
        report.codec !== 'none'
          ? report.codec
          : this.lastCompressionReport.codec,
      codecLabel:
        report.codec !== 'none'
          ? report.codecLabel
          : this.lastCompressionReport.codecLabel,
      materialsScanned: report.materialsScanned,
      materialsOptimized:
        this.lastCompressionReport.materialsOptimized + report.materialsOptimized,
      texturesCompressed: totalCompressed,
      rawBytesBefore: totalRawBefore,
      compressedBytesAfter: totalAfter,
      memorySavedBytes: totalSavedBytes,
      memorySavedMb: Number((totalSavedBytes / (1024 * 1024)).toFixed(2)),
    };

    if (!silent) {
      if (report.texturesCompressed > 0) {
        this.showToast(
          `WebGL2 ${report.codecLabel} 完成：壓縮 ${report.texturesCompressed} 張紋理（省下 ${report.memorySavedMb} MB VRAM）`
        );
      } else if (this.lastCompressionReport.texturesCompressed > 0) {
        this.showToast(
          `全部材質已完成 ${this.lastCompressionReport.codecLabel} 最佳化（累計省下 ${this.lastCompressionReport.memorySavedMb} MB VRAM）`
        );
      } else {
        this.showToast(`材質偵測完成（${report.codecLabel}）`);
      }
    }
    this.pushHudSnapshot();
    return this.lastCompressionReport;
  }

  public setAaaQualityPreset(preset: AaaQualityPreset): void {
    if (this.isSoftwareGl && preset !== 'standard') {
      this.aaaPreset = 'standard';
      this.showToast('偵測為軟體 WebGL 環境，已維持標準流暢畫質');
      this.pushHudSnapshot();
      return;
    }
    this.aaaPreset = preset;
    const cfg = getAaaQualityConfig(preset, this.isSoftwareGl);
    if (this.platform === 'desktop') {
      this.bloomEnabled = cfg.bloomEnabled;
      this.ssaoEnabled = preset !== 'standard';
    }
    this.applyPlatformProfile(this.platform);
    const labels: Record<AaaQualityPreset, string> = {
      standard: '已切換：標準清晰模式 (1024px 陰影 · CAS 銳利 · 420m 串流)',
      high: '已切換：AAA 高畫質引擎 (2048px 陰影 · Adaptive SSAO + CAS + 2x MSAA)',
      ultra: '已切換：3A 旗艦極致光影 (4096px 陰影 · 4x MSAA + SSAO + CAS 銳利化)',
    };
    this.showToast(labels[preset]);
    this.pushHudSnapshot();
  }

  public spawnAaaPrefabNearPlayer(prefabId: string): void {
    const item = AAA_PREFAB_CATALOG.find((p) => p.id === prefabId);
    if (!item) return;
    const baseYaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;
    const baseX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const baseZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const dist = prefabId === 'harbor_ferris_wheel' || prefabId === 'harbor_gantry_crane' ? 28 : 16;
    const sx = THREE.MathUtils.clamp(
      baseX + Math.sin(baseYaw) * dist,
      WORLD_BOUNDS.minX + 60,
      WORLD_BOUNDS.maxX - 60
    );
    const sz = THREE.MathUtils.clamp(
      baseZ + Math.cos(baseYaw) * dist,
      WORLD_BOUNDS.minZ + 60,
      WORLD_BOUNDS.maxZ - 60
    );
    const sy =
      prefabId === 'luxury_yacht'
        ? -1.3
        : this.world.groundHeightAt(sx, sz, this.currentVehicle ? this.currentVehicle.y : this.playerY);
    this.aaaStreamer.mountImmediate({
      uid: `spawned_${prefabId}_${this.spawnedAaaSeq++}`,
      prefabId,
      x: sx,
      y: sy,
      z: sz,
      yaw: baseYaw + Math.PI,
      scale: 0.92,
      persistentSpawn: true,
    });
    this.audio.playPickup();
    this.showToast(`已在前方生成 3A 資產：${item.name}`);
    this.pushHudSnapshot();
  }

  public teleportToAaaShowcase(prefabId: string): void {
    const item = AAA_PREFAB_CATALOG.find((p) => p.id === prefabId);
    if (!item) return;
    const offsetZ = prefabId === 'luxury_yacht' ? 42 : 24;
    this.teleportTo(item.showcaseX + 16, item.showcaseZ + offsetZ, `3A 地標 · ${item.name}`);
  }

  public async loadCustomGlbFile(file: File): Promise<LoadedCustomModelSummary> {
    const baseYaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;
    const baseX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const baseZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const sx = THREE.MathUtils.clamp(
      baseX + Math.sin(baseYaw) * 11,
      WORLD_BOUNDS.minX + 60,
      WORLD_BOUNDS.maxX - 60
    );
    const sz = THREE.MathUtils.clamp(
      baseZ + Math.cos(baseYaw) * 11,
      WORLD_BOUNDS.minZ + 60,
      WORLD_BOUNDS.maxZ - 60
    );
    const sy = this.world.groundHeightAt(sx, sz, this.currentVehicle ? this.currentVehicle.y : this.playerY);
    const summary = await this.aaaAssetManager.loadFromFile(
      file,
      sx,
      sy,
      sz,
      baseYaw + Math.PI,
      !this.isSoftwareGl
    );
    this.audio.playPickup();
    this.showToast(
      `成功載入 3A 模型：${summary.name} (${summary.triangleCount.toLocaleString()} 三角面)`
    );
    this.pushHudSnapshot();
    return summary;
  }

  public cycleCustomModelAnimation(id: string): void {
    const updated = this.aaaAssetManager.cycleAnimation(id);
    if (updated?.activeClipName) {
      this.showToast(`${updated.name} 切換動作：${updated.activeClipName}`);
    }
    this.pushHudSnapshot();
  }

  public removeCustomModel(id: string): void {
    if (this.aaaAssetManager.removeModel(id)) {
      this.showToast('已移除自訂 3A 模型並釋放 GPU 記憶體');
      this.pushHudSnapshot();
    }
  }

  public teleportToCustomModel(id: string): void {
    const pos = this.aaaAssetManager.getModelPosition(id);
    if (!pos) return;
    this.teleportTo(pos.x + 8, pos.z + 8, pos.name);
  }

  public clearSpawnedAaaProps(): void {
    const count = this.aaaStreamer.clearSpawnedProps();
    if (count > 0) {
      this.showToast(`已清除 ${count} 個手動生成的 3A 場景物件`);
    } else {
      this.showToast('目前沒有手動生成的臨時 3A 物件');
    }
    this.pushHudSnapshot();
  }

  private applyPlatformProfile(mode: PlatformMode): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aaaCfg = getAaaQualityConfig(this.aaaPreset, this.isSoftwareGl);

    if (!this.isSoftwareGl) {
      this.renderScale = 1;
      this.applyPixelRatio();
      const maxCapShadow = Math.min(2048, this.renderer.capabilities.maxTextureSize || 2048);
      const desktopShadow =
        aaaCfg.preset === 'ultra' ? maxCapShadow : aaaCfg.preset === 'high' ? 1024 : 512;
      const shadowRes =
        mode === 'desktop'
          ? desktopShadow
          : mode === 'tablet'
            ? 1024
            : 512;
      this.sunLight.shadow.mapSize.width = shadowRes;
      this.sunLight.shadow.mapSize.height = shadowRes;
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    const nextFar = mode === 'desktop' ? 1450 : mode === 'tablet' ? 1050 : 850;
    if (this.camera.far !== nextFar) {
      this.camera.far = nextFar;
      this.camera.updateProjectionMatrix();
    }

    const d = mode === 'desktop' ? Math.min(62, aaaCfg.shadowRange + 6) : mode === 'tablet' ? 40 : 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.updateProjectionMatrix();

    this.renderer.toneMappingExposure =
      mode === 'desktop' ? aaaCfg.toneMappingExposure : 1.08;
    this.world.waterUniforms.uDetailScale.value =
      mode === 'desktop' ? aaaCfg.waterDetailScale : mode === 'tablet' ? 0.9 : 0.65;
    this.world.waterMaterial.clearcoat = this.isSoftwareGl
      ? 0.2
      : mode === 'desktop'
        ? aaaCfg.waterClearcoat
        : mode === 'tablet'
          ? 0.35
          : 0;

    const maxTier = mode === 'desktop' ? 2 : mode === 'tablet' ? 1 : 0;
    for (const v of this.vehicles) {
      if (!v.occupiedByPlayer && !v.isPolice) {
        v.visual.root.visible = v.tierRank <= maxTier;
      }
    }
    for (const p of this.pedestrians) {
      p.visual.root.visible = p.tierRank <= maxTier;
    }

    if (
      mode === 'desktop' &&
      (this.bloomEnabled || aaaCfg.fxaaEnabled || (this.ssaoEnabled && aaaCfg.preset !== 'standard'))
    ) {
      this.setupPostProcessing(width, height);
    } else {
      this.disposePostProcessing();
    }
  }

  public cycleTimeOfDay(): TimeOfDay {
    const order: TimeOfDay[] = ['sunset', 'noon', 'night'];
    // 若正在過渡中，以目標時段為基準，連按也會依序前進
    const current = this.hourTarget !== null ? presetForHour(this.hourTarget) : this.timeOfDay;
    const next = order[(order.indexOf(current) + 1) % order.length];
    this.applyTimeOfDay(next);
    const names: Record<TimeOfDay, string> = {
      sunset: '布袋黃金夕陽 (Golden Hour)',
      noon: '嘉義海風正午 (Coastal Noon)',
      night: '港灣霓虹夜色 (Neon Night)',
    };
    this.showToast(`時段切換：${names[next]}`);
    this.pushHudSnapshot();
    return next;
  }

  public applyTimeOfDay(tod: TimeOfDay): void {
    if (this.phase === 'title') {
      // 標題畫面：直接設定，方便預覽
      this.hourTarget = null;
      this.worldHour = hourForPreset(tod);
      this.syncDayPhase(true);
    } else {
      // 遊戲中：平滑過渡到目標時段
      this.hourTarget = hourForPreset(tod);
    }
  }

  public setAutoTimeCycle(enabled: boolean): void {
    this.autoTimeCycle = enabled;
    this.showToast(
      enabled
        ? `日夜自動循環已啟用（24 分鐘一輪 · ${this.timeCycleSpeed}x）`
        : '日夜自動循環已暫停（手動定格目前光影）'
    );
    this.pushHudSnapshot();
  }

  public setTimeCycleSpeed(speed: number): void {
    const clamped = Math.max(0.25, Math.min(120, speed));
    this.timeCycleSpeed = clamped;
    this.autoTimeCycle = true;
    this.showToast(`時間推進倍率：${clamped}x${clamped === 1 ? '（真實 24 分鐘 = 24 小時）' : ''}`);
    this.pushHudSnapshot();
  }

  public setWorldHour(hour: number): void {
    const normalized = ((hour % 24) + 24) % 24;
    this.hourTarget = null;
    this.worldHour = normalized;
    this.syncDayPhase(false, 0);
    this.pushHudSnapshot();
  }

  /** 切換動態天氣（晴朗 → 多雲時陰 → 雷陣雨 → 霧霾 → 晴朗，平滑漸變過場） */
  public cycleWeather(): WeatherState {
    const i = WEATHER_ORDER.indexOf(this.weather.state);
    const next = WEATHER_ORDER[(i + 1) % WEATHER_ORDER.length];
    if (this.phase === 'playing') {
      this.weather.transitionTo(next, 5.0);
    } else {
      this.weather.force(next);
    }
    this.syncDayPhase(false, 0);
    this.showToast(`天氣切換：${WEATHER_LABEL[next]}`);
    this.pushHudSnapshot();
    return next;
  }

  // --- 連續日夜與天氣：每幀插值；環境貼圖只在時段切換時節流重建 ---
  private syncDayPhase(force: boolean, dt = 0): void {
    const bucket = presetForHour(this.worldHour);
    this.timeOfDay = bucket;

    if (force) {
      this.rebuildEnvironment(bucket);
      this.envFade = 1;
      this.envFadeDir = 0;
      this.pendingBucket = null;
    } else if (bucket !== this.envBucket) {
      this.pendingBucket = bucket;
      this.envFadeDir = -1;
    } else if (this.pendingBucket !== null) {
      // 時間又回到目前的時段：取消切換，淡回來
      this.pendingBucket = null;
      this.envFadeDir = 1;
    }

    if (this.envFadeDir !== 0) {
      this.envFade = THREE.MathUtils.clamp(this.envFade + (this.envFadeDir * dt) / ENV_FADE_SEC, 0, 1);
      if (this.envFadeDir < 0 && this.envFade <= 0) {
        this.rebuildEnvironment(this.pendingBucket ?? bucket);
        this.pendingBucket = null;
        this.envFadeDir = 1;
      } else if (this.envFadeDir > 0 && this.envFade >= 1) {
        this.envFadeDir = 0;
      }
    }

    this.scene.environmentIntensity = 0.6 + 0.4 * this.envFade;

    sampleSky(this.skyFrame, this.worldHour, this.weather.levels, this.weather.flash);
    this.applySkyFrame();
  }

  private rebuildEnvironment(tod: TimeOfDay): void {
    const skyTex = createCoastalEnvTexture(tod);
    const envRT = this.pmremGenerator.fromEquirectangular(skyTex);
    this.currentEnvRT?.dispose();
    this.currentEnvRT = envRT;
    this.currentEnvMap = envRT.texture;
    this.scene.environment = this.currentEnvMap;
    this.currentSkyTex?.dispose();
    this.currentSkyTex = skyTex;
    this.envBucket = tod;
    this.envCooldown = 2.5;
  }

  private applySkyFrame(): void {
    const f = this.skyFrame;
    this.sunLight.color.copy(f.sunColor);
    this.sunLight.intensity = f.sunIntensity;
    const refX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const refZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    this.sunLight.position.set(refX + f.sunPos.x, f.sunPos.y, refZ + f.sunPos.z);

    if (this.rimLight) {
      this.rimLight.color.copy(f.hemiSky).lerp(f.waterShallow, 0.38);
      this.rimLight.intensity =
        f.lampEmissive > 0.45 ? 0.42 : Math.max(0.24, Math.min(0.46, f.hemiIntensity * 0.42));
    }
    this.hemiLight.color.copy(f.hemiSky);
    this.hemiLight.groundColor.copy(f.hemiGround);
    this.hemiLight.intensity = f.hemiIntensity;

    const aaaCfg = getAaaQualityConfig(this.aaaPreset, this.isSoftwareGl);
    const baseExposure = this.platform === 'desktop' ? aaaCfg.toneMappingExposure : 1.08;
    this.renderer.toneMappingExposure = Math.round(baseExposure * f.exposureScale * 1000) / 1000;

    if (!(this.scene.background instanceof THREE.Color)) {
      this.scene.background = new THREE.Color();
    }
    (this.scene.background as THREE.Color).copy(f.fogColor);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(f.fogColor);
    const farCompensation = this.platform === 'mobile' ? 1.3 : this.platform === 'tablet' ? 1.15 : 1.02;
    fog.density = f.fogDensity * farCompensation;

    const skyUniforms = this.skyDomeMat.uniforms;
    skyUniforms.uZenithColor.value.copy(f.skyZenith);
    skyUniforms.uHorizonColor.value.copy(f.skyHorizon);
    skyUniforms.uGroundColor.value.copy(f.skyGround);
    skyUniforms.uSunDir.value.copy(f.sunPos).normalize();
    skyUniforms.uSunColor.value.copy(f.sunColor);
    skyUniforms.uSunElevation.value = f.sunElevation;
    skyUniforms.uStarIntensity.value = f.starIntensity;
    skyUniforms.uCloudDesat.value = Math.min(
      1,
      0.45 * this.weather.levels.cloud + 0.55 * this.weather.levels.storm + 0.35 * this.weather.levels.haze
    );
    skyUniforms.uFlash.value = this.weather.flash;
    skyUniforms.uTime.value = this.engineElapsedSec;

    this.world.waterMaterial.color.copy(f.waterBase);
    this.world.waterUniforms.uSunDir.value.copy(f.sunPos).normalize();
    this.world.waterUniforms.uSunColor.value.copy(f.waterSun);
    this.world.waterUniforms.uDeepColor.value.copy(f.waterDeep);
    this.world.waterUniforms.uShallowColor.value.copy(f.waterShallow);
    this.world.waterUniforms.uStormLevel.value = this.weather.levels.storm;

    // 節流整場景材質陣列掃描（約每 0.14 秒同步一次即可平滑反映日夜與路面濕度）
    if (Math.abs(this.engineElapsedSec - this.lastSkyMaterialSyncStamp) >= 0.14) {
      this.lastSkyMaterialSyncStamp = this.engineElapsedSec;
      const visualAtmo = this.gtaFlags.visualAtmosphere;
      const lampsLit = f.lampEmissive > 0.08;
      for (const m of this.world.streetLampGlowMats) m.emissiveIntensity = lampsLit ? f.lampEmissive : 0;
      this.world.lampConesInst.visible = lampsLit && visualAtmo;
      this.world.lampGroundGlowMat.opacity =
        lampsLit && visualAtmo ? Math.min(0.62, f.lampEmissive * 0.25) : 0;
      for (const m of this.world.signEmissiveMats) {
        m.emissiveIntensity = visualAtmo ? f.signEmissive : Math.min(0.35, f.signEmissive);
      }
      for (const m of this.world.facadeMaterials) {
        m.emissiveIntensity = visualAtmo ? f.facadeEmissive : Math.min(0.25, f.facadeEmissive);
      }
      if (this.bloomPass) {
        const wantBloom = visualAtmo && f.bloom > 0.06;
        this.bloomPass.enabled = wantBloom;
        this.bloomPass.strength = wantBloom ? f.bloom * aaaCfg.bloomStrengthScale : 0;
      }

      // 動態更新路面反光參數：晴天乾燥消光 ↔ 多雲轉陰 ↔ 雷陣雨濕滑積水強反光
      const roadSurface = interpolateRoadSurface(
        visualAtmo ? this.weather.levels.wetness : 0,
        this.isSoftwareGl,
        visualAtmo ? this.weather.levels.cloud : 0
      );
      const wetnessVal = visualAtmo ? this.weather.levels.wetness : 0;
      for (const rm of this.world.roadMaterials) {
        rm.roughness = roadSurface.roughness;
        rm.metalness = roadSurface.metalness;
        rm.envMapIntensity = roadSurface.envMapIntensity;
        rm.clearcoat = visualAtmo ? roadSurface.clearcoat : 0;
        rm.clearcoatRoughness = roadSurface.clearcoatRoughness;
        if (rm.normalMap) {
          rm.normalScale.set(roadSurface.normalScale, roadSurface.normalScale);
        }
        const wetUniform = rm.userData?.uRoadWetness as { value: number } | undefined;
        if (wetUniform) {
          wetUniform.value = wetnessVal;
        }
      }
    }
  }

  // --- 自適應效能：先降像素比（畫質幾乎無感），仍不足才縮短遠景 ---
  private setRenderScale(scale: number): void {
    this.renderScale = scale;
    this.applyPixelRatio();
  }

  private applyPixelRatio(): void {
    if (this.isSoftwareGl) return;
    const desktopCap = getAaaQualityConfig(this.aaaPreset, this.isSoftwareGl).pixelRatioCap;
    const cap = this.platform === 'desktop' ? desktopCap : this.platform === 'tablet' ? 1.4 : 1.2;
    const pr = Math.min(window.devicePixelRatio || 1, cap) * this.renderScale;
    this.renderer.setPixelRatio(pr);
    this.composer?.setPixelRatio(pr);
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (this.vignettePass) {
      this.vignettePass.uniforms['uTexelSize'].value.set(1 / (width * pr), 1 / (height * pr));
    }
    if (this.fxaaPass) {
      this.fxaaPass.uniforms['resolution'].value.set(1 / (width * pr), 1 / (height * pr));
    }
  }

  private runPerformanceGovernor(fps: number, dt: number): void {
    const action = evaluateGovernorStep(this.governorState, fps, dt);
    if (action === 'step_down') {
      if (this.renderScale > MIN_RENDER_SCALE + 1e-3) {
        this.setRenderScale(Math.max(MIN_RENDER_SCALE, this.renderScale - 0.1));
      } else {
        this.visRangeScale = Math.max(0.55, this.visRangeScale - 0.08);
      }
    } else if (action === 'step_up') {
      if (this.renderScale < 1) {
        this.setRenderScale(Math.min(1, this.renderScale + 0.05));
      } else if (this.visRangeScale < 1) {
        this.visRangeScale = Math.min(1, this.visRangeScale + 0.05);
      }
    }
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['chase', 'cockpit', 'hood', 'cinematic'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    const labels: Record<CameraMode, string> = {
      chase: '第三人稱追焦視角',
      cockpit: this.currentVehicle ? '第一人稱駕駛艙視角' : '第一人稱視角',
      hood: '車頭極速視角',
      cinematic: '電影遠景視角',
    };
    const inFirstPerson = this.cameraMode === 'cockpit';
    this.playerVisual.head.visible = !inFirstPerson;
    this.playerVisual.root.visible = !inFirstPerson;
    if (!inFirstPerson && this.camPitchOffset < 0.08) {
      this.camPitchOffset = 0.14;
    }
    this.showToast(`攝影機：${labels[this.cameraMode]}`);
    this.pushHudSnapshot();
  }

  public toggleTransmissionMode(): void {
    this.audio.unlock();
    this.transmissionMode = this.transmissionMode === 'auto' ? 'manual' : 'auto';
    if (this.currentVehicle && this.transmissionMode === 'manual') {
      this.currentVehicle.manualGear = Math.max(1, this.currentVehicle.currentGear ?? 1);
    }
    this.showToast(
      this.transmissionMode === 'manual'
        ? '已切換為【手排變速箱】([ / ] 或 , / . 進退檔)'
        : '已切換為【自排變速箱】'
    );
    this.pushHudSnapshot();
  }

  public shiftGearManual(delta: 1 | -1): void {
    this.audio.unlock();
    const v = this.currentVehicle;
    if (!v || v.kind === 'scooter' || v.kind === 'boat') return;
    if (this.transmissionMode !== 'manual') {
      this.transmissionMode = 'manual';
      v.manualGear = Math.max(1, v.currentGear ?? 1);
    }
    const maxGears = getEngineGearCount(this.resolveVehicleAudioProfile(v));
    const cur = v.manualGear ?? v.currentGear ?? 1;
    const next = Math.max(1, Math.min(maxGears, cur + delta));
    if (next === cur) return;
    v.manualGear = next;
    v.shiftTimer = delta > 0 ? 0.16 : 0.12;
    if (delta < 0) {
      v.downshiftDragTimer = 0.45;
    }
    this.currentVehicleShifting = true;
    this.audio.playGearShift(delta > 0, v.kind === 'sports' || v.kind === 'police', false);
    this.pushHudSnapshot();
  }

  public setMissionHoldAction(held: boolean): void {
    this.missionHoldActive = held;
  }

  public skipMissionCutscene(): void {
    if (!this.missionCutsceneActive) return;
    this.missionCutsceneActive = null;
    this.missionCutsceneElapsed = 0;
    this.heldKeys.clear();
    this.pushHudSnapshot();
  }

  private triggerMissionCutscene(preset: MissionCutscenePreset): void {
    this.missionCutsceneActive = preset;
    this.missionCutsceneElapsed = 0;
    this.missionHoldActive = false;
    this.audio.playIntroStinger();
    this.pushHudSnapshot();
  }

  public toggleMute(): void {
    this.audio.unlock();
    const m = this.audio.toggleMute();
    this.showToast(m ? '音效與音樂已靜音' : '音效與音樂已開啟');
    this.pushHudSnapshot();
  }

  public toggleBgm(): void {
    this.audio.unlock();
    const enabled = this.audio.toggleBgm();
    this.showToast(enabled ? `背景音樂開啟：${this.audio.getBgmLabel()}` : '背景音樂已暫停');
    this.pushHudSnapshot();
  }

  public cycleRadioStation(): void {
    this.audio.unlock();
    const st = this.audio.cycleRadioStation();
    this.audio.playRadioChirp();
    this.showToast(`GTA6 車載電台：${RADIO_STATION_LABELS[st]}`);
    this.pushHudSnapshot();
  }

  public setRadioStation(station: RadioStationId): void {
    this.audio.unlock();
    this.audio.setRadioStation(station);
    this.audio.playRadioChirp();
    this.showToast(`電台切換至：${RADIO_STATION_LABELS[station]}`);
    this.pushHudSnapshot();
  }

  public getGtaFlags(): GtaFeatureFlags {
    return { ...this.gtaFlags };
  }

  public setGtaFlag(key: keyof GtaFeatureFlags, enabled: boolean): void {
    this.gtaFlags[key] = enabled;
    const labels: Record<keyof GtaFeatureFlags, string> = {
      trafficAi: '1. 交通車流與讓行 AI',
      pedestrianLife: '2. 行人斑馬線與雨夜生活感',
      wantedPolice: '3. 通緝星級與警力圍捕',
      missions: '4. 外送／計程車／貨運差事',
      vehicleHandling: '5. 分級車輛物理手感與車損',
      spatialAudio: '6. 引擎／警笛都卜勒與環境音效',
      visualAtmosphere: '7. 夜間光暈與雨天路面／鏡頭氛圍',
    };
    if (key === 'wantedPolice' && !enabled) {
      this.wantedLevel = 0;
      this.wantedCooldown = 0;
      this.policeThreat = 0;
      this.policeInSight = false;
      this.policeSearchMode = 'idle';
      this.policeActiveUnits = 0;
      this.policeAlertToastMode = 'idle';
      this.clearPoliceCombat();
      this.clearRoadblocks();
      if (this.policeHeliGroup) this.policeHeliGroup.visible = false;
      if (this.policeHeliSpot) this.policeHeliSpot.intensity = 0;
    } else if (key === 'missions' && !enabled && this.activeRepeatableJob) {
      this.cancelActiveMission();
    } else if (key === 'pedestrianLife' && !enabled) {
      for (let i = 0; i < this.pedestrians.length; i++) {
        this.pedestrians[i].visual.root.visible = false;
      }
    } else if (key === 'spatialAudio' && !enabled) {
      this.audio.setSirenDoppler(1.0, 999, 0, false);
      this.audio.updateSpatialEnvironment(0, 0, 0, '', this.worldHour, 0, false);
    } else if (key === 'visualAtmosphere') {
      this.applySkyFrame();
    }
    this.showToast(`${labels[key]}：${enabled ? '已開啟' : '已關閉'}`);
    this.pushHudSnapshot();
  }

  public startRepeatableJob(jobId: RepeatableJobId): void {
    this.audio.unlock();
    if (!this.gtaFlags.missions) {
      this.showToast('差事任務系統目前已關閉，請於暫停選單開啟');
      return;
    }
    if (this.phase !== 'playing') {
      this.phase = 'playing';
    }
    if (this.mission.active) {
      this.showToast('目前已有進行中的任務，請先完成或取消再接新單');
      return;
    }

    if (jobId === 'dongshi_heist' || jobId === 'thsr_intercept' || jobId === 'alishan_convoy') {
      this.activeRepeatableJob = null;
      this.jobOffVehicleTimer = 0;
      this.missionTaskProgress = 0;
      if (jobId === 'dongshi_heist') {
        this.mission = {
          active: true,
          id: 'dongshi_heist',
          title: '東石漁人碼頭・金庫截擊',
          objective: '於東石漁人碼頭長按 [E] 駭入海巡押運鎖載貨，再送往太保秘倉 ($8,500)',
          timeLeft: 240,
          targetX: -2072,
          targetZ: -8290,
          progress: 0,
          total: 2,
          missionStage: 'pickup',
        };
        this.missionWaypointMesh.position.set(-2072, 14, -8290);
        this.missionWaypointMesh.visible = true;
        this.audio.playPickup();
        this.showToast('縣級行動啟動：東石碼頭長按 E 駭入金庫後突圍送往太保！');
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_start', {
            title: '東石漁人碼頭・金庫截擊',
            targetX: -2072,
            targetZ: -8290,
            speaker: '東石暗網主事者',
            subtitle: '海岸貨輪已經卸下加密金庫，長按 E 裝貨後沿縣 168 線一路奔向太保領取 $8,500！',
          })
        );
      } else if (jobId === 'thsr_intercept') {
        this.mission = {
          active: true,
          id: 'thsr_intercept',
          title: '高鐵嘉義站・特快攔截',
          objective: '停靠高鐵嘉義站旁長按 [E] 搶收晶片箱，再狂飆送達嘉義噴水圓環 ($7,800)',
          timeLeft: 230,
          targetX: 16992,
          targetZ: -9062,
          progress: 0,
          total: 2,
          missionStage: 'pickup',
        };
        this.missionWaypointMesh.position.set(16992, 14, -9062);
        this.missionWaypointMesh.visible = true;
        this.audio.playPickup();
        this.showToast('縣級行動啟動：高鐵嘉義站長按 E 搶收晶片箱並送往嘉義噴水圓環！');
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_start', {
            title: '高鐵嘉義站・特快攔截',
            targetX: 16992,
            targetZ: -9062,
            speaker: '太保站前情報員',
            subtitle: '晶片押運車正停在太保特區北側車道！拿貨後一路衝向嘉義市噴水圓環！',
          })
        );
      } else {
        this.mission = {
          active: true,
          id: 'alishan_convoy',
          title: '台18線・阿里山山道攻頂',
          objective: '於觸口山門長按 [E] 干擾軍警通訊車，再一路攻頂阿里山 860m 神木站 ($12,500)',
          timeLeft: 320,
          targetX: 44978,
          targetZ: -7245,
          progress: 0,
          total: 2,
          missionStage: 'pickup',
        };
        this.missionWaypointMesh.position.set(
          44978,
          this.world.groundHeightAt(44978, -7245, 175) + 14,
          -7245
        );
        this.missionWaypointMesh.visible = true;
        this.audio.playPickup();
        this.showToast('縣級傳奇行動：觸口山門長按 E 干擾後攀升阿里山神木車站！');
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_start', {
            title: '台18線・阿里山山道攻頂',
            targetX: 44978,
            targetZ: -7245,
            speaker: '雲海無線電中樞',
            subtitle: '山區攔截網已架設，在觸口山門切斷頻道後，駕駛愛車爬上 860m 阿里山神木站！',
          })
        );
      }
      return;
    }

    const tpl = generateRepeatableJob(jobId, this.repeatableJobSeed++);
    this.activeRepeatableJob = tpl;
    this.jobOffVehicleTimer = 0;
    this.missionTaskProgress = 0;
    this.mission = {
      active: true,
      id: tpl.id,
      title: tpl.title,
      objective: `前往接取點「${tpl.pickupLabel}」（${tpl.vehicleHint}）`,
      timeLeft: tpl.pickupTimeSec,
      targetX: tpl.pickupX,
      targetZ: tpl.pickupZ,
      progress: 0,
      total: 2,
      missionStage: 'pickup',
    };
    this.missionWaypointMesh.position.set(tpl.pickupX, 14, tpl.pickupZ);
    this.missionWaypointMesh.visible = true;
    this.audio.playPickup();
    this.showToast(`接單成功：${tpl.title}！請先前往「${tpl.pickupLabel}」`);
    this.triggerMissionCutscene(
      buildMissionCutscenePreset('mission_start', {
        title: tpl.title,
        targetX: tpl.pickupX,
        targetZ: tpl.pickupZ,
        speaker: '布袋派單中心',
        subtitle: `前往「${tpl.pickupLabel}」執行接貨作業，再送達「${tpl.dropoffLabel}」領取 $${tpl.rewardCash.toLocaleString()}`,
      })
    );
  }

  public cancelActiveMission(): void {
    if (!this.mission.active) return;
    this.mission = {
      active: false,
      id: null,
      title: '',
      objective: '',
      timeLeft: 0,
      targetX: 0,
      targetZ: 0,
      progress: 0,
      total: 0,
      missionStage: undefined,
    };
    this.activeRepeatableJob = null;
    this.jobOffVehicleTimer = 0;
    this.missionTaskProgress = 0;
    this.missionHoldActive = false;
    this.missionWaypointMesh.visible = false;
    this.showToast('已取消目前進行中的任務');
    this.pushHudSnapshot();
  }

  public selectTool(tool: PlayerToolId): void {
    this.audio.unlock();
    if (tool === 'oyster_meal') {
      if (this.health >= 100) {
        this.showToast('體力已經 100% 滿格！');
      } else if (this.cash < 80) {
        this.showToast('現金不足 $80，無法購買鮮蚵能量便當！');
      } else {
        this.cash -= 80;
        this.health = Math.min(100, this.health + 45);
        this.audio.playPickup();
        this.showToast('享用隨身鮮蚵能量便當 (-$80)，生命值回復 +45！');
      }
      this.pushHudSnapshot();
      return;
    }
    this.activeTool = tool;
    this.flashlightOn = tool === 'flashlight';
    if (!this.flashlightOn) {
      this.flashlight.intensity = 0;
    }
    const labels: Record<PlayerToolId, string> = {
      unarmed: '裝備：徒手自由行動',
      flashlight: '開啟：戰術強光手電筒（夜間與室內照明）',
      camera: '裝備：Leonida 海岸相機（按 E 或拍照鍵打卡領 $350）',
      lockpick_kit: '裝備：萬能撬鎖組（撬鎖成功區間加大、耐力倍增）',
      oyster_meal: '鮮蚵能量便當',
    };
    this.showToast(labels[tool]);
    this.pushHudSnapshot();
  }

  public useCameraPhotoCheckin(): void {
    this.audio.unlock();
    if (this.cameraFlashTimer > 0) return;
    this.cameraFlashTimer = 1.2;
    this.audio.playCameraShutter();
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const district = this.world.getDistrictAt(px, pz, this.playerY);
    this.cash += 350;
    this.spawnParticles(px, this.playerY + 0.98, pz, 8, 0xfef08a, 4);
    this.showToast(`海岸打卡攝影「${district}」！社群按讚賞金 +$350`);
    this.pushHudSnapshot();
  }

  public setMobileInput(patch: Partial<MobileInputState>): void {
    Object.assign(this.mobileInput, patch);
  }

  public triggerVehicleToggle(): void {
    this.audio.unlock();
    this.handleEnterExitVehicle();
  }

  public triggerAction(): void {
    this.audio.unlock();
    if (
      this.mission.active &&
      (this.handleMissionInstantInteraction('photo_evidence') ||
        this.handleMissionInstantInteraction('honk_signal'))
    ) {
      return;
    }
    if (this.activeTool === 'camera') {
      this.useCameraPhotoCheckin();
      return;
    }
    this.tryAcceptNearbyMission();
  }

  public triggerHorn(): void {
    this.audio.unlock();
    const hornStyle = this.currentVehicle?.hornStyle ?? 'standard';
    this.audio.playHorn(hornStyle);
    if (this.phase === 'playing') {
      this.pendingHornPulse = true;
      this.pendingHornStyle = hornStyle;
      this.pendingHornX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
      this.pendingHornZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
      this.pendingHornYaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;
      this.pendingHornRange = getHornReactionRangeMeters(
        hornStyle,
        Boolean(this.currentVehicle)
      );
      if (this.mission.active) {
        this.handleMissionInstantInteraction('honk_signal');
      }
    }
  }

  public setUiBlockingInput(blocked: boolean): void {
    this.uiBlockingInput = blocked;
    if (blocked) {
      this.heldKeys.clear();
      this.justPressed.clear();
      this.mobileInput = {
        steerX: 0,
        moveY: 0,
        throttle: false,
        brake: false,
        handbrake: false,
        nitro: false,
        jump: false,
        fire: false,
      };
    }
  }

  public getWorkshopTargetVehicle(): VehicleEntity | null {
    if (this.currentVehicle) return this.currentVehicle;
    if (this.lastDrivenVehicleId !== null) {
      const last = this.vehicles.find((v) => v.id === this.lastDrivenVehicleId);
      if (last) return last;
    }
    const px = this.playerX;
    const pz = this.playerZ;
    let nearest: VehicleEntity | null = null;
    let bestDist = 14;
    for (const v of this.vehicles) {
      if (v.isParkedLocked) continue;
      const d = Math.hypot(v.x - px, v.z - pz);
      if (d < bestDist) {
        bestDist = d;
        nearest = v;
      }
    }
    return nearest ?? this.vehicles[0] ?? null;
  }

  public purchaseVehiclePaint(colorHex: number): { ok: boolean; message: string } {
    const v = this.getWorkshopTargetVehicle();
    if (!v) return { ok: false, message: '找不到可改裝車輛' };
    if (v.colorHex === colorHex) return { ok: false, message: '目前已經是這個車色塗裝' };

    const opt = PAINT_OPTIONS.find((p) => p.hex === colorHex);
    const cost = opt?.cost ?? 250;
    if (this.cash < cost) {
      this.showToast(`遊戲幣不足！需要 $${cost.toLocaleString()}`);
      return { ok: false, message: `遊戲幣不足 $${cost}` };
    }

    this.cash -= cost;
    v.colorHex = colorHex;
    applyVehicleWorkshopAppearance(
      v.visual,
      v.colorHex,
      v.rimStyle,
      v.rimColorHex,
      v.paintFinish,
      v.spoilerStyle,
      v.neonColorHex
    );
    this.audio.playPickup();
    this.spawnParticles(v.x, v.y + 1.0, v.z, 12, colorHex, 4.5);
    const label = opt?.name ?? '客製烤漆';
    this.showToast(`改裝完成：${v.name} 更換為「${label}」(-$${cost})`);
    void this.saveProgress('autosave', false);
    this.pushHudSnapshot();
    return { ok: true, message: `已噴塗 ${label}` };
  }

  public purchaseVehiclePaintFinish(finish: PaintFinish): { ok: boolean; message: string } {
    const v = this.getWorkshopTargetVehicle();
    if (!v) return { ok: false, message: '找不到可改裝車輛' };
    if (v.paintFinish === finish) return { ok: false, message: '目前已經使用此漆面質感' };
    const opt = PAINT_FINISH_OPTIONS.find((f) => f.id === finish);
    const cost = opt?.cost ?? 300;
    if (this.cash < cost) {
      this.showToast(`遊戲幣不足！漆面改裝需要 $${cost.toLocaleString()}`);
      return { ok: false, message: `遊戲幣不足 $${cost}` };
    }
    this.cash -= cost;
    v.paintFinish = finish;
    applyVehicleWorkshopAppearance(
      v.visual,
      v.colorHex,
      v.rimStyle,
      v.rimColorHex,
      v.paintFinish,
      v.spoilerStyle,
      v.neonColorHex
    );
    this.audio.playPickup();
    this.spawnParticles(v.x, v.y + 1.0, v.z, 10, v.colorHex, 4.0);
    const label = opt?.name ?? finish;
    this.showToast(`漆面質感更新：${label} (-$${cost})`);
    void this.saveProgress('autosave', false);
    this.pushHudSnapshot();
    return { ok: true, message: `已套用 ${label}` };
  }

  public purchaseVehicleSpoiler(spoiler: SpoilerStyle): { ok: boolean; message: string } {
    const v = this.getWorkshopTargetVehicle();
    if (!v) return { ok: false, message: '找不到可改裝車輛' };
    if (v.spoilerStyle === spoiler) return { ok: false, message: '目前已經安裝此擾流尾翼設定' };
    const opt = SPOILER_OPTIONS.find((s) => s.id === spoiler);
    const cost = opt?.cost ?? 550;
    if (this.cash < cost) {
      this.showToast(`遊戲幣不足！尾翼空力改裝需要 $${cost.toLocaleString()}`);
      return { ok: false, message: `遊戲幣不足 $${cost}` };
    }
    this.cash -= cost;
    v.spoilerStyle = spoiler;
    applyVehicleWorkshopAppearance(
      v.visual,
      v.colorHex,
      v.rimStyle,
      v.rimColorHex,
      v.paintFinish,
      v.spoilerStyle,
      v.neonColorHex
    );
    this.audio.playLockUnlock();
    this.spawnParticles(v.x, v.y + 1.2, v.z, 10, 0x38bdf8, 4.2);
    const label = opt?.name ?? spoiler;
    this.showToast(`空力改裝完成：${label} (-$${cost})`);
    void this.saveProgress('autosave', false);
    this.pushHudSnapshot();
    return { ok: true, message: `已安裝 ${label}` };
  }

  public purchaseVehicleNeon(neonColorHex: number | null): { ok: boolean; message: string } {
    const v = this.getWorkshopTargetVehicle();
    if (!v) return { ok: false, message: '找不到可改裝車輛' };
    if (v.neonColorHex === neonColorHex) return { ok: false, message: '目前已經是此底盤霓虹設定' };
    const opt = NEON_OPTIONS.find((n) => n.hex === neonColorHex);
    const cost = opt?.cost ?? 450;
    if (this.cash < cost) {
      this.showToast(`遊戲幣不足！底盤霓虹改裝需要 $${cost.toLocaleString()}`);
      return { ok: false, message: `遊戲幣不足 $${cost}` };
    }
    this.cash -= cost;
    v.neonColorHex = neonColorHex;
    applyVehicleWorkshopAppearance(
      v.visual,
      v.colorHex,
      v.rimStyle,
      v.rimColorHex,
      v.paintFinish,
      v.spoilerStyle,
      v.neonColorHex
    );
    this.audio.playPickup();
    this.spawnParticles(v.x, v.y + 0.35, v.z, 10, neonColorHex ?? 0x64748b, 3.6);
    const label = opt?.name ?? '底盤霓虹燈';
    this.showToast(`霓虹系統完成：${label} (-$${cost})`);
    void this.saveProgress('autosave', false);
    this.pushHudSnapshot();
    return { ok: true, message: `已設定 ${label}` };
  }

  public purchaseVehicleHorn(hornStyle: HornStyle): { ok: boolean; message: string } {
    const v = this.getWorkshopTargetVehicle();
    if (!v) return { ok: false, message: '找不到可改裝車輛' };
    if (v.hornStyle === hornStyle) {
      this.audio.unlock();
      this.audio.playHorn(hornStyle);
      return { ok: false, message: '目前已裝備此喇叭（已為您試鳴）' };
    }
    const opt = HORN_OPTIONS.find((h) => h.id === hornStyle);
    const cost = opt?.cost ?? 280;
    if (this.cash < cost) {
      this.showToast(`遊戲幣不足！喇叭升級需要 $${cost.toLocaleString()}`);
      return { ok: false, message: `遊戲幣不足 $${cost}` };
    }
    this.cash -= cost;
    v.hornStyle = hornStyle;
    this.audio.unlock();
    this.audio.playHorn(hornStyle);
    const label = opt?.name ?? hornStyle;
    this.showToast(`喇叭更換完成：${label} (-$${cost})`);
    void this.saveProgress('autosave', false);
    this.pushHudSnapshot();
    return { ok: true, message: `已更換 ${label}` };
  }

  public purchaseVehicleRim(
    rimStyle: WheelRimStyle,
    rimColorHex: number
  ): { ok: boolean; message: string } {
    const v = this.getWorkshopTargetVehicle();
    if (!v) return { ok: false, message: '找不到可改裝車輛' };

    const styleChanged = v.rimStyle !== rimStyle;
    const colorChanged = v.rimColorHex !== rimColorHex;
    if (!styleChanged && !colorChanged) {
      return { ok: false, message: '目前已經裝備此輪框設定' };
    }

    const styleCost = styleChanged
      ? RIM_STYLE_OPTIONS.find((r) => r.id === rimStyle)?.cost ?? 400
      : 0;
    const colorCost = colorChanged
      ? RIM_COLOR_OPTIONS.find((c) => c.hex === rimColorHex)?.cost ?? 200
      : 0;
    const totalCost = styleCost + colorCost;

    if (this.cash < totalCost) {
      this.showToast(`遊戲幣不足！輪框改裝需要 $${totalCost.toLocaleString()}`);
      return { ok: false, message: `遊戲幣不足 $${totalCost}` };
    }

    this.cash -= totalCost;
    v.rimStyle = rimStyle;
    v.rimColorHex = rimColorHex;
    applyVehicleWorkshopAppearance(
      v.visual,
      v.colorHex,
      v.rimStyle,
      v.rimColorHex,
      v.paintFinish,
      v.spoilerStyle,
      v.neonColorHex
    );
    this.audio.playLockUnlock();
    this.spawnParticles(v.x, v.y + 0.55, v.z, 10, rimColorHex, 3.8);
    const styleName = RIM_STYLE_OPTIONS.find((r) => r.id === rimStyle)?.name ?? rimStyle;
    this.showToast(`輪框換裝完成：${styleName} (-$${totalCost})`);
    void this.saveProgress('autosave', false);
    this.pushHudSnapshot();
    return { ok: true, message: `已換裝 ${styleName}` };
  }

  public upgradeVehiclePerformance(
    stat: 'accel' | 'topSpeed' | 'handling' | 'nitro'
  ): { ok: boolean; message: string } {
    const v = this.getWorkshopTargetVehicle();
    if (!v) return { ok: false, message: '找不到可升級車輛' };

    const curLvl =
      stat === 'accel'
        ? v.accelLevel
        : stat === 'topSpeed'
          ? v.topSpeedLevel
          : stat === 'handling'
            ? v.handlingLevel
            : v.nitroLevel;
    const cost = getUpgradeCost(stat, curLvl);
    if (cost === null) {
      return { ok: false, message: '此性能項目已達 Lv.5 頂級調校' };
    }
    if (this.cash < cost) {
      this.showToast(`遊戲幣不足！升級需要 $${cost.toLocaleString()}`);
      return { ok: false, message: `遊戲幣不足 $${cost}` };
    }

    this.cash -= cost;
    if (stat === 'accel') {
      v.accelLevel++;
    } else if (stat === 'topSpeed') {
      v.topSpeedLevel++;
    } else if (stat === 'handling') {
      v.handlingLevel++;
    } else {
      v.nitroLevel++;
      this.nitro = 100;
    }
    const nextSpecs = computeUpgradedSpecs(
      v.kind,
      v.accelLevel,
      v.topSpeedLevel,
      v.handlingLevel,
      v.nitroLevel
    );
    v.accel = nextSpecs.accel;
    v.maxSpeed = nextSpecs.maxSpeed;
    v.turnSpeed = nextSpecs.turnSpeed;
    v.nitroDrainMult = nextSpecs.nitroDrainMult;
    v.nitroBoostMult = nextSpecs.nitroBoostMult;
    v.nitroRegenMult = nextSpecs.nitroRegenMult;

    this.audio.playMissionComplete();
    this.spawnParticles(v.x, v.y + 0.9, v.z, 14, 0xfbbf24, 5.2);
    const newLvl =
      stat === 'accel'
        ? v.accelLevel
        : stat === 'topSpeed'
          ? v.topSpeedLevel
          : stat === 'handling'
            ? v.handlingLevel
            : v.nitroLevel;
    const labelMap: Record<'accel' | 'topSpeed' | 'handling' | 'nitro', string> = {
      accel: '渦輪加速性能',
      topSpeed: '極速變速箱調校',
      handling: '競技懸吊操控',
      nitro: '高壓氮氣增壓系統',
    };
    const statLabel = labelMap[stat];
    this.showToast(`${statLabel} 升至 Lv.${newLvl} (-$${cost})`);
    void this.saveProgress('autosave', false);
    this.pushHudSnapshot();
    return { ok: true, message: `${statLabel} Lv.${newLvl}` };
  }

  // --- REAL MULTIPLAYER CLIENT (/mp WebSocket — strictly on-demand from Multiplayer UI) ---
  public createMultiplayerRoom(roomName?: string, playerName?: string): void {
    if (playerName?.trim()) {
      this.mpPlayerName = playerName.trim().slice(0, 16);
    }
    const cleanRoom = sanitizeRoomCode(roomName || '');
    this.mpManualDisconnect = false;
    this.mpPendingAction = 'create';
    this.clearAllRemotePlayers();
    this.connectMultiplayer(cleanRoom, 'create');
  }

  public joinMultiplayerRoom(roomName: string, playerName?: string): void {
    if (playerName?.trim()) {
      this.mpPlayerName = playerName.trim().slice(0, 16);
    }
    const cleanRoom = sanitizeRoomCode(roomName);
    this.mpManualDisconnect = false;
    this.mpPendingAction = 'join';
    this.clearAllRemotePlayers();
    this.connectMultiplayer(cleanRoom, 'join');
  }

  public leaveMultiplayerRoom(): void {
    this.mpManualDisconnect = true;
    if (this.mpReconnectTimer !== null) {
      clearTimeout(this.mpReconnectTimer);
      this.mpReconnectTimer = null;
    }
    if (this.mpWs) {
      try {
        if (this.mpWs.readyState === WebSocket.OPEN) {
          this.mpWs.send(JSON.stringify({ type: 'mp:leave' }));
        }
        this.mpWs.close();
      } catch {
        // ignore close error
      }
      this.mpWs = null;
    }
    this.mpConnected = false;
    this.mpConnecting = false;
    this.mpClientId = '';
    this.mpRoom = '';
    this.mpChat = [];
    this.clearAllRemotePlayers();
    this.showToast('已離開多人房間，切回單人探索模式');
    this.pushHudSnapshot();
  }

  public connectMultiplayer(customRoom?: string, action: 'create' | 'join' = this.mpPendingAction): void {
    if (customRoom !== undefined) {
      this.mpRoom = sanitizeRoomCode(customRoom);
    } else if (!this.mpRoom) {
      this.mpRoom = sanitizeRoomCode('');
    }
    this.mpManualDisconnect = false;
    this.mpPendingAction = action;
    const packetType = action === 'create' ? 'mp:create' : 'mp:join';

    if (this.mpWs && (this.mpWs.readyState === WebSocket.OPEN || this.mpWs.readyState === WebSocket.CONNECTING)) {
      if (this.mpWs.readyState === WebSocket.OPEN) {
        this.mpWs.send(
          JSON.stringify({ type: packetType, room: this.mpRoom, name: this.mpPlayerName })
        );
      }
      return;
    }

    this.mpConnecting = true;
    this.pushHudSnapshot();

    if (typeof window === 'undefined' || window.location.protocol === 'file:' || !window.location.host) {
      this.mpConnecting = false;
      this.showToast('單檔離線模式不支援線上連線，請於伺服器環境開啟多人連線');
      this.pushHudSnapshot();
      return;
    }

    try {
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${proto}://${window.location.host}/mp`);
      this.mpWs = ws;

      ws.onopen = () => {
        if (this.disposed || this.mpManualDisconnect) {
          ws.close();
          return;
        }
        this.mpConnecting = false;
        this.mpConnected = true;
        ws.send(
          JSON.stringify({ type: packetType, room: this.mpRoom, name: this.mpPlayerName })
        );
        this.pushHudSnapshot();
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            clientId?: string;
            room?: string;
            playerName?: string;
            players?: RemoteMpStatePacket[];
            player?: RemoteMpStatePacket;
            id?: string;
            chat?: MpChatMessage[];
            entry?: MpChatMessage;
            error?: string;
          };

          if (msg.type === 'mp:welcome') {
            this.mpClientId = msg.clientId || '';
            this.mpRoom = msg.room || this.mpRoom;
            this.mpConnected = true;
            this.mpConnecting = false;
            if (msg.playerName) this.mpPlayerName = msg.playerName;
            this.mpChat = Array.isArray(msg.chat) ? msg.chat : [];
            this.syncRemotePlayerRoster(msg.players || []);
            this.showToast(`已進入多人房間：${this.mpRoom}`);
            this.pushHudSnapshot();
          } else if (msg.type === 'mp:left') {
            this.mpConnected = false;
            this.mpRoom = '';
            this.clearAllRemotePlayers();
            this.pushHudSnapshot();
          } else if (msg.type === 'mp:player_joined' && msg.player) {
            this.upsertRemotePlayer(msg.player);
            this.pushHudSnapshot();
          } else if (msg.type === 'mp:player_left' && msg.id) {
            this.removeRemotePlayer(msg.id);
            this.pushHudSnapshot();
          } else if (msg.type === 'mp:state_batch' && Array.isArray(msg.players)) {
            for (const p of msg.players) {
              this.upsertRemotePlayer(p);
            }
          } else if (msg.type === 'mp:chat' && msg.entry) {
            this.mpChat = [...this.mpChat.slice(-29), msg.entry];
            if (msg.entry.senderId !== this.mpClientId) {
              this.showToast(`【連線頻道】${msg.entry.senderName}: ${msg.entry.text}`);
            }
            this.pushHudSnapshot();
          } else if (msg.type === 'mp:error' && msg.error) {
            this.showToast(msg.error);
          }
        } catch {
          // ignore invalid packets
        }
      };

      ws.onclose = () => {
        this.mpConnected = false;
        this.mpConnecting = false;
        this.mpWs = null;
        this.clearAllRemotePlayers();
        this.pushHudSnapshot();
        if (!this.disposed && !this.mpManualDisconnect && this.mpRoom && this.mpReconnectTimer === null) {
          this.mpReconnectTimer = window.setTimeout(() => {
            this.mpReconnectTimer = null;
            if (!this.disposed && !this.mpManualDisconnect && this.mpRoom) {
              this.connectMultiplayer(this.mpRoom, 'join');
            }
          }, 4500);
        }
      };

      ws.onerror = () => {
        // handled cleanly by onclose
      };
    } catch {
      this.mpConnected = false;
      this.mpConnecting = false;
    }
  }

  public setMultiplayerName(name: string): void {
    const cleaned = name.replace(/[\r\n\t<>]/g, '').trim().slice(0, 16);
    if (!cleaned) return;
    this.mpPlayerName = cleaned;
    if (this.mpWs?.readyState === WebSocket.OPEN) {
      this.mpWs.send(JSON.stringify({ type: 'mp:rename', name: cleaned }));
    }
    this.showToast(`連線暱稱已更新為：${cleaned}`);
    this.pushHudSnapshot();
  }

  public setMultiplayerRoom(room: string): void {
    this.joinMultiplayerRoom(room);
  }

  public sendMultiplayerChat(text: string): void {
    const trimmed = text.trim().slice(0, 120);
    if (!trimmed || !this.mpWs || this.mpWs.readyState !== WebSocket.OPEN) return;
    this.mpWs.send(JSON.stringify({ type: 'mp:chat', text: trimmed }));
  }

  public teleportToRemotePlayer(id: string): void {
    const target = this.remotePlayers.get(id);
    if (!target) return;
    this.teleportTo(target.state.x + 3.5, target.state.z + 3.5, `隊友 ${target.state.name}`);
  }

  private syncRemotePlayerRoster(list: RemoteMpStatePacket[]): void {
    const keepIds = this.scratchKeepMpIds;
    keepIds.clear();
    for (let i = 0; i < list.length; i++) {
      keepIds.add(list[i].id);
    }
    const toRemove = this.scratchRemoveMpIds;
    toRemove.length = 0;
    for (const id of this.remotePlayers.keys()) {
      if (!keepIds.has(id)) toRemove.push(id);
    }
    for (let i = 0; i < toRemove.length; i++) {
      this.removeRemotePlayer(toRemove[i]);
    }
    for (let i = 0; i < list.length; i++) {
      this.upsertRemotePlayer(list[i]);
    }
  }

  private upsertRemotePlayer(packet: RemoteMpStatePacket): void {
    if (!packet.id || packet.id === this.mpClientId) return;
    let entry = this.remotePlayers.get(packet.id);
    if (!entry) {
      const root = new THREE.Group();
      const humanVisual = createProtagonistMesh(packet.protagonist, this.contactShadowTex);
      const nameplate = createPlayerNameplate(packet.name, '#38bdf8');
      nameplate.position.set(0, 2.55, 0);
      root.add(humanVisual.root, nameplate);
      root.position.set(packet.x, packet.y, packet.z);
      this.scene.add(root);

      entry = {
        state: packet,
        root,
        humanVisual,
        vehicleVisual: null,
        vehicleKind: null,
        vehicleColor: 0x111827,
        nameplate,
        renderX: packet.x,
        renderY: packet.y,
        renderZ: packet.z,
        renderYaw: packet.yaw,
        animTime: 0,
      };
      this.remotePlayers.set(packet.id, entry);
    } else {
      if (entry.state.name !== packet.name) {
        entry.root.remove(entry.nameplate);
        entry.nameplate.material.map?.dispose();
        entry.nameplate.material.dispose();
        entry.nameplate = createPlayerNameplate(packet.name, '#38bdf8');
        entry.nameplate.position.set(0, packet.inVehicle ? 2.85 : 2.55, 0);
        entry.root.add(entry.nameplate);
      }
      entry.state = packet;
    }

    // Sync remote vehicle mesh if player entered/switched car
    if (packet.inVehicle && packet.vehicleKind) {
      if (
        !entry.vehicleVisual ||
        entry.vehicleKind !== packet.vehicleKind ||
        entry.vehicleColor !== packet.vehicleColor
      ) {
        if (entry.vehicleVisual) {
          entry.vehicleVisual.driverAnchor.remove(entry.humanVisual.root);
          entry.root.remove(entry.vehicleVisual.root);
        }
        const vVis = createVehicleMesh(
          packet.vehicleKind,
          packet.vehicleColor || 0x0284c7,
          this.contactShadowTex,
          this.isSoftwareGl
        );
        entry.vehicleVisual = vVis;
        entry.vehicleKind = packet.vehicleKind;
        entry.vehicleColor = packet.vehicleColor;
        entry.root.add(vVis.root);
        vVis.driverAnchor.add(entry.humanVisual.root);
        entry.humanVisual.root.position.set(0, 0, 0);
        entry.humanVisual.root.rotation.set(0, 0, 0);
        if (entry.humanVisual.contactShadow) entry.humanVisual.contactShadow.visible = false;
        entry.nameplate.position.set(0, 2.85, 0);
      }
    } else if (entry.vehicleVisual) {
      entry.vehicleVisual.driverAnchor.remove(entry.humanVisual.root);
      entry.root.remove(entry.vehicleVisual.root);
      entry.root.add(entry.humanVisual.root);
      entry.humanVisual.root.position.set(0, 0, 0);
      entry.humanVisual.root.rotation.set(0, 0, 0);
      if (entry.humanVisual.contactShadow) entry.humanVisual.contactShadow.visible = true;
      entry.vehicleVisual = null;
      entry.vehicleKind = null;
      entry.nameplate.position.set(0, 2.55, 0);
    }
  }

  private removeRemotePlayer(id: string): void {
    const entry = this.remotePlayers.get(id);
    if (!entry) return;
    this.scene.remove(entry.root);
    entry.nameplate.material.map?.dispose();
    entry.nameplate.material.dispose();
    this.remotePlayers.delete(id);
  }

  private clearAllRemotePlayers(): void {
    for (const id of Array.from(this.remotePlayers.keys())) {
      this.removeRemotePlayer(id);
    }
  }

  private updateRemotePlayers(dt: number): void {
    for (const entry of this.remotePlayers.values()) {
      const s = entry.state;
      const lerpFactor = 1 - Math.exp(-12 * dt);
      entry.renderX = THREE.MathUtils.lerp(entry.renderX, s.x, lerpFactor);
      entry.renderY = THREE.MathUtils.lerp(entry.renderY, s.y, lerpFactor);
      entry.renderZ = THREE.MathUtils.lerp(entry.renderZ, s.z, lerpFactor);

      let diff = s.yaw - entry.renderYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      entry.renderYaw += diff * lerpFactor;

      entry.root.position.set(entry.renderX, entry.renderY, entry.renderZ);
      if (entry.vehicleVisual) {
        entry.vehicleVisual.root.rotation.y = entry.renderYaw;
        entry.humanVisual.root.rotation.y = 0;
        if (Math.abs(s.speed) > 0.2) {
          const spin = (s.speed * dt) / 0.36;
          entry.vehicleVisual.wheels.forEach((w) => {
            w.rotation.x += spin;
          });
        }
        applyHumanPose(
          entry.humanVisual,
          s.vehicleKind === 'scooter' ? 'drive_scooter' : 'drive_car',
          0,
          0,
          dt
        );
      } else {
        entry.humanVisual.root.rotation.y = entry.renderYaw;
        entry.animTime += dt * (s.animState === 'run' ? 11 : s.animState === 'walk' ? 7.5 : 1.5);
        applyHumanPose(entry.humanVisual, s.animState, entry.animTime, 0, dt);
      }
    }

    // Send local player state at ~15Hz
    if (this.mpConnected && this.mpWs?.readyState === WebSocket.OPEN && this.phase === 'playing') {
      this.mpSendAccum += dt;
      if (this.mpSendAccum >= 0.066) {
        this.mpSendAccum = 0;
        const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
        const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
        const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
        const yaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;
        this.mpWs.send(
          JSON.stringify({
            type: 'mp:state',
            state: {
              name: this.mpPlayerName,
              protagonist: this.activeProtagonist,
              x: Number(px.toFixed(2)),
              y: Number(py.toFixed(2)),
              z: Number(pz.toFixed(2)),
              yaw: Number(yaw.toFixed(3)),
              speed: this.currentVehicle ? Number(this.currentVehicle.speed.toFixed(2)) : 0,
              inVehicle: Boolean(this.currentVehicle),
              vehicleKind: this.currentVehicle?.kind ?? null,
              vehicleColor: this.currentVehicle?.colorHex ?? 0x111827,
              vehicleName: this.currentVehicle?.name ?? '步行探索',
              animState: this.currentVehicle
                ? this.currentVehicle.kind === 'scooter'
                  ? 'drive_scooter'
                  : 'drive_car'
                : this.lastAnimState,
              district: this.world.getDistrictAt(px, pz, py),
              flashlightOn: this.flashlightOn,
            },
          })
        );
      }
    }
  }

  // --- EVENTS ---

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.uiBlockingInput) return;

    if (e.code === 'Escape') {
      if (this.lockpick.active) {
        this.cancelLockpick();
        return;
      }
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.phase === 'intro' && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      this.skipIntro();
      return;
    }

    if (this.phase === 'playing' && this.missionCutsceneActive && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      this.skipMissionCutscene();
      return;
    }

    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      this.startGame();
      return;
    }

    if (!this.heldKeys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.heldKeys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onBlur = () => {
    this.heldKeys.clear();
    this.missionHoldActive = false;
    this.mobileInput = {
      steerX: 0,
      moveY: 0,
      throttle: false,
      brake: false,
      handbrake: false,
      nitro: false,
      jump: false,
      fire: false,
    };
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.audio.unlock();
    this.isDraggingCam = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.pointerMoved = false;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCam) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) > 7) {
      this.pointerMoved = true;
    }
    if (this.currentVehicle) {
      this.camYawOffset -= dx * 0.0055;
    } else {
      this.freeCamYaw -= dx * 0.0055;
    }
    const minPitch = this.cameraMode === 'cockpit' ? -0.45 : 0.08;
    this.camPitchOffset = THREE.MathUtils.clamp(this.camPitchOffset + dy * 0.004, minPitch, 0.72);
  };

  private onPointerUp = (e: PointerEvent) => {
    const wasDragging = this.isDraggingCam;
    this.isDraggingCam = false;
    if (
      wasDragging &&
      !this.pointerMoved &&
      e.button === 0 &&
      this.phase === 'playing' &&
      !this.uiBlockingInput &&
      !this.currentVehicle &&
      !this.lockpick.active &&
      this.skyZoomTimer <= 0 &&
      e.target === this.renderer.domElement
    ) {
      this.firePlayerWeapon();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private onContextRestored = () => {
    if (!this.disposed) {
      this.startLoop();
    }
  };

  private onResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(256, width >> 1), Math.max(256, height >> 1));
    }
    const pr = this.renderer.getPixelRatio();
    if (this.vignettePass) {
      this.vignettePass.uniforms['uTexelSize'].value.set(1 / (width * pr), 1 / (height * pr));
    }
    if (this.fxaaPass) {
      this.fxaaPass.uniforms['resolution'].value.set(1 / (width * pr), 1 / (height * pr));
    }
  };

  private onBeforeUnload = () => {
    this.saveToLocalSync();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('beforeunload', this.onBeforeUnload);
    window.addEventListener('pagehide', this.onBeforeUnload);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  // --- SIMULATION LOOP ---

  private startLoop(): void {
    this.clock.start();

    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = (now?: number) => {
      if (this.disposed) return;
      // 60FPS 節流：120/144Hz 螢幕每兩幀才模擬與繪製一次，讓節奏固定在 60
      const stamp = now ?? performance.now();
      if (
        !this.isSoftwareGl &&
        this.lastFrameStampMs > 0 &&
        stamp - this.lastFrameStampMs < FRAME_INTERVAL_MS - 2
      ) {
        this.frameId = requestAnimationFrame(tick);
        return;
      }
      this.lastFrameStampMs = stamp;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      this.fpsAccum += rawDt;
      this.fpsFrames++;
      if (this.fpsAccum >= 0.5) {
        this.currentFps = Math.max(1, Math.round(this.fpsFrames / this.fpsAccum));
        // Adaptive 60FPS Governor（帶遲滯防抖動）：降解析度 → 縮遠景；回升時反向恢復
        if (!this.isSoftwareGl && this.phase === 'playing') {
          this.runPerformanceGovernor(this.currentFps, this.fpsAccum);
        }
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }

      const tUpdateStart = performance.now();
      this.update(dt);
      const tUpdateEnd = performance.now();

      const tRenderStart = performance.now();
      if (!this.isSoftwareGl && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      const tRenderEnd = performance.now();

      this.profiler.recordFrame(
        tRenderEnd - tUpdateStart,
        tUpdateEnd - tUpdateStart,
        tRenderEnd - tRenderStart,
        this.stageTrafficMs,
        this.stagePedsMs,
        this.stageStreamerMs,
        this.stageParticlesMs
      );

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private update(dt: number): void {
    this.engineElapsedSec += dt;
    // 世界時鐘與天氣：暫停與標題畫面不推進
    if (this.phase !== 'title' && this.phase !== 'paused') {
      if (this.hourTarget !== null) {
        // 最短路徑平滑過渡（例如 23 點到 1 點會走過午夜）
        const diff = ((this.hourTarget - this.worldHour + 12) % 24 + 24) % 24 - 12;
        const step = dt * HOUR_TWEEN_RATE;
        if (Math.abs(diff) <= step) {
          this.worldHour = this.hourTarget;
          this.hourTarget = null;
        } else {
          this.worldHour += Math.sign(diff) * step;
        }
      } else if (this.autoTimeCycle) {
        this.worldHour = (this.worldHour + dt * DAY_HOURS_PER_SEC * this.timeCycleSpeed + 24) % 24;
      }
    }
    this.signalTime += dt;
    const nightCaution =
      this.timeOfDay === 'night' || isNightTrafficCautionHour(this.worldHour);
    this.world.updateSignals(this.signalTime, nightCaution);
    this.world.updateKnockdowns(dt, this.signalTime);
    const weatherChanged = this.weather.update(dt);
    if (weatherChanged && this.phase === 'playing') {
      this.showToast(`天氣轉變：${WEATHER_LABEL[weatherChanged]}`);
    }
    this.envCooldown = Math.max(0, this.envCooldown - dt);
    this.syncDayPhase(false, dt);

    // Animate ocean waves, water normal ripples & moored boats
    this.world.waterUniforms.uTime.value += dt;
    this.world.waterNormalTex.offset.x = (this.world.waterNormalTex.offset.x + dt * 0.025) % 1;
    this.world.waterNormalTex.offset.y = (this.world.waterNormalTex.offset.y + dt * 0.018) % 1;
    const t = this.world.waterUniforms.uTime.value;
    const curRefPx = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const curRefPz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    for (const b of this.world.boats) {
      if (Math.abs(b.mesh.position.x - curRefPx) > 520 || Math.abs(b.mesh.position.z - curRefPz) > 520) {
        continue;
      }
      b.mesh.position.y = b.baseY + Math.sin(t * 1.5 + b.phase) * 0.14;
      b.mesh.rotation.z = Math.sin(t * 1.1 + b.phase) * 0.02;
      b.mesh.rotation.x = Math.cos(t * 1.0 + b.phase) * 0.012;
    }

    for (const rotor of this.world.windTurbineRotors) {
      if (Math.abs(rotor.position.x - curRefPx) <= 850 && Math.abs(rotor.position.z - curRefPz) <= 850) {
        rotor.rotation.z -= dt * 1.15;
      }
    }
    this.world.updatePaddleWheels(t, curRefPx, curRefPz);

    for (const pkg of this.world.collectibles) {
      if (!pkg.collected && Math.abs(pkg.x - curRefPx) <= 240 && Math.abs(pkg.z - curRefPz) <= 240) {
        pkg.mesh.children[0].rotation.y += dt * 2.2;
        pkg.mesh.children[0].position.y = 1.4 + Math.sin(t * 3 + pkg.id) * 0.22;
      }
    }
    for (const sal of this.world.seaSalvageItems) {
      if (!sal.collected && Math.abs(sal.x - curRefPx) <= 240 && Math.abs(sal.z - curRefPz) <= 240) {
        sal.mesh.position.y = -0.95 + Math.sin(t * 2.2 + sal.id * 1.1) * 0.18;
        sal.mesh.rotation.y += dt * 0.9;
      }
    }

    for (const m of this.world.missionTriggers) {
      if (Math.abs(m.x - curRefPx) <= 280 && Math.abs(m.z - curRefPz) <= 280) {
        m.ringMesh.rotation.y += dt * 1.4;
      }
    }
    if (this.missionWaypointMesh.visible) {
      this.missionWaypointMesh.rotation.y += dt * 1.8;
    }
    if (this.gpsWaypointMesh.visible) {
      this.gpsWaypointMesh.rotation.y -= dt * 1.6;
    }
    if (this.storyWaypointMesh.visible) {
      this.storyWaypointMesh.rotation.y += dt * 2.2;
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt * 2.6);
    }
    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this.activeDialogue = null;
    }

    // Keep sky dome centered on camera
    this.skyDome.position.copy(this.camera.position);

    if (this.phase === 'title') {
      this.titlePanTime += dt * 0.18;
      const focusX = -104 + Math.sin(this.titlePanTime * 0.7) * 35;
      const focusZ = -58 + Math.cos(this.titlePanTime * 0.5) * 45;
      const camX = focusX + Math.cos(this.titlePanTime) * 92;
      const camZ = focusZ + Math.sin(this.titlePanTime) * 92;
      this.camera.position.set(camX, 34 + Math.sin(this.titlePanTime * 1.2) * 6, camZ);
      this.camera.lookAt(focusX, 4.0, focusZ);
      this.skyDome.position.copy(this.camera.position);
      this.aaaStreamer.update(focusX, focusZ, this.camera, dt, this.aaaPreset, this.visRangeScale);
      this.aaaAssetManager.update(dt);
      this.updateDistanceShadowLodAndSsao(dt, focusX, focusZ, 0);
      this.updateTrafficAndPolice(dt);
      this.updatePedestrians(dt);
      this.audio.updateContinuous(false, 0, false, 0, 0, false);
      return;
    }

    if (this.phase === 'intro') {
      this.updateIntroCutscene(dt);
      this.updateTrafficAndPolice(dt);
      this.updatePedestrians(dt);
      this.audio.updateContinuous(false, 0, false, 0, 0, false);
      this.hudSyncAccum += dt;
      if (this.hudSyncAccum >= 0.066) {
        this.hudSyncAccum = 0;
        this.pushHudSnapshot();
      }
      return;
    }

    if (this.phase !== 'playing') {
      this.audio.updateContinuous(false, 0, false, 0, 0, false);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.missionCutsceneActive) {
      this.updateMissionCutscene(dt);
      this.justPressed.clear();
      return;
    }

    if (this.lockpick.active) {
      const moveDir =
        (this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD') ? 1 : 0) -
        (this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA') ? 1 : 0) +
        this.lockpickHoldDir;
      if (moveDir !== 0) {
        this.lockpick.cursorPos = THREE.MathUtils.clamp(
          this.lockpick.cursorPos + Math.sign(moveDir) * 0.68 * dt,
          0.03,
          0.97
        );
      }

      if (
        this.justPressed.has('Space') ||
        this.justPressed.has('KeyE') ||
        this.justPressed.has('KeyW') ||
        this.justPressed.has('ArrowUp')
      ) {
        this.attemptLockpickPin();
      } else if (this.justPressed.has('KeyG')) {
        this.smashLockedVehicleWindow();
      } else if (this.justPressed.has('KeyF')) {
        this.cancelLockpick();
      }
      this.justPressed.clear();

      this.updateTrafficAndPolice(dt);
      this.updatePedestrians(dt);
      this.updateParticles(dt);
      this.updateCamera(dt);
      this.skyDome.position.copy(this.camera.position);
      this.audio.updateContinuous(false, 0, false, 0, this.wantedLevel, true);

      this.hudSyncAccum += dt;
      if (this.hudSyncAccum >= 0.033) {
        this.hudSyncAccum = 0;
        this.pushHudSnapshot();
      }
      return;
    }

    if (this.wastedSlowMoTimer > 0) {
      this.wastedSlowMoTimer -= dt;
      const slowDt = dt * 0.25;
      this.updateTrafficAndPolice(slowDt);
      this.updateParticles(slowDt);
      this.updateRemotePlayers(dt);
      this.camera.position.y += dt * 2.2;
      this.camera.lookAt(
        this.currentVehicle ? this.currentVehicle.x : this.playerX,
        (this.currentVehicle ? this.currentVehicle.y : this.playerY) + 0.8,
        this.currentVehicle ? this.currentVehicle.z : this.playerZ
      );
      this.camera.rotateZ(0.09);
      this.skyDome.position.copy(this.camera.position);
      this.audio.updateContinuous(false, 0, false, 0, 0, false);
      if (this.wastedSlowMoTimer <= 0) {
        this.phase = 'wasted';
        this.playerVisual.head.visible = true;
        this.playerVisual.root.visible = true;
        this.heldKeys.clear();
        this.pushHudSnapshot();
      }
      return;
    }

    if (this.skyZoomTimer > 0) {
      this.skyZoomTimer = Math.max(0, this.skyZoomTimer - dt);
      const u = 1 - this.skyZoomTimer / this.skyZoomDuration;
      // 3-Stage GTA 6 Sky-Zoom Camera Trajectory
      const midX = THREE.MathUtils.lerp(this.skyZoomFrom.x, this.skyZoomTo.x, Math.max(0, Math.min(1, (u - 0.15) / 0.7)));
      const midZ = THREE.MathUtils.lerp(this.skyZoomFrom.z, this.skyZoomTo.z, Math.max(0, Math.min(1, (u - 0.15) / 0.7)));
      const arcHeight = Math.sin(u * Math.PI) * 165;
      const camH = Math.max(4.5, arcHeight + 6.5);
      this.camera.position.set(midX - 6 * (1 - Math.sin(u * Math.PI)), camH, midZ + 10 * (1 - Math.sin(u * Math.PI)));
      this.camera.lookAt(midX, 1.5, midZ);
      this.camPos.copy(this.camera.position);
      this.camLook.set(midX, 1.5, midZ);
      this.skyDome.position.copy(this.camera.position);
      this.updateTrafficAndPolice(dt);
      this.updateRemotePlayers(dt);
      if (this.skyZoomTimer <= 0) {
        this.pushHudSnapshot();
      }
      return;
    }

    if (this.cameraFlashTimer > 0) this.cameraFlashTimer -= dt;
    if (this.weaponFireCooldown > 0) this.weaponFireCooldown = Math.max(0, this.weaponFireCooldown - dt);
    if (this.playerAimTimer > 0) this.playerAimTimer = Math.max(0, this.playerAimTimer - dt);

    if (this.justPressed.has('KeyF')) this.handleEnterExitVehicle();
    if (this.justPressed.has('KeyE')) {
      const handledPhotoMission =
        this.mission.active && this.handleMissionInstantInteraction('photo_evidence');
      if (!handledPhotoMission) {
        if (this.activeTool === 'camera') this.useCameraPhotoCheckin();
        else this.tryAcceptNearbyMission();
      }
    }
    if (this.justPressed.has('KeyC')) this.cycleCameraMode();
    if (this.justPressed.has('KeyG')) this.toggleTransmissionMode();
    if (this.justPressed.has('BracketRight') || this.justPressed.has('Period')) {
      this.shiftGearManual(1);
    }
    if (this.justPressed.has('BracketLeft') || this.justPressed.has('Comma')) {
      this.shiftGearManual(-1);
    }
    if (this.justPressed.has('KeyT')) this.cycleTimeOfDay();
    if (this.justPressed.has('KeyY')) this.cycleWeather();
    if (this.justPressed.has('KeyN')) this.toggleMute();
    if (this.justPressed.has('KeyH')) this.triggerHorn();
    if (this.justPressed.has('KeyV')) this.switchProtagonist();
    if (this.justPressed.has('KeyR')) this.cycleRadioStation();
    if (this.justPressed.has('Digit1')) this.equipWeapon('none');
    if (this.justPressed.has('Digit2')) this.equipWeapon('pistol');
    if (this.justPressed.has('Digit3')) this.equipWeapon('shotgun');
    if (this.justPressed.has('Digit4')) this.equipWeapon('smg');
    this.justPressed.clear();

    if (
      !this.currentVehicle &&
      (this.heldKeys.has('KeyJ') || this.heldKeys.has('ControlLeft') || this.mobileInput.fire)
    ) {
      this.firePlayerWeapon();
    }

    if (this.slipToastCooldown > 0) {
      this.slipToastCooldown = Math.max(0, this.slipToastCooldown - dt);
    }

    let driftIntensity = 0;
    if (this.currentVehicle) {
      driftIntensity = this.updatePlayerVehicle(this.currentVehicle, dt);
    } else {
      this.currentVehicleGearRpm = 0;
      this.currentVehicleGear = 1;
      this.currentGearMaxSpeedKmh = 0;
      this.currentRevLimiterActive = false;
      this.currentThrottleInput = false;
      this.currentBrakeInput = false;
      this.currentVehicleStalled = false;
      this.currentCounterSteerActive = false;
      this.currentCounterSteerIntensity = THREE.MathUtils.damp(this.currentCounterSteerIntensity, 0, 14, dt);
      this.currentCounterSteerComp = THREE.MathUtils.damp(this.currentCounterSteerComp, 0, 14, dt);
      this.currentDriftAngleDeg = THREE.MathUtils.damp(this.currentDriftAngleDeg, 0, 14, dt);
      this.updatePlayerOnFoot(dt);
      const footSurface = classifyDrivingSurface(this.playerX, this.playerZ, this.playerY);
      this.currentSurfaceType = footSurface;
      const basePhys = interpolateWeatherDrivingPhysics(
        this.weather.state,
        this.weather.levels.wetness
      );
      this.currentTireGrip = THREE.MathUtils.damp(this.currentTireGrip, basePhys.tireGrip, 6, dt);
      this.currentTireSlip = THREE.MathUtils.damp(this.currentTireSlip, 0, 12, dt);
    }

    if (this.vignettePass) {
      this.vignettePass.uniforms['uSlipBlur'].value = this.currentVehicle
        ? this.currentTireSlip
        : 0;
      this.vignettePass.uniforms['uSlipTime'].value = this.engineElapsedSec;
    }

    const tTraffic0 = performance.now();
    this.updateTrafficAndPolice(dt);
    this.updateBulletPool(dt);
    this.stageTrafficMs = performance.now() - tTraffic0;

    const tPeds0 = performance.now();
    this.updatePedestrians(dt);
    this.stagePedsMs = performance.now() - tPeds0;

    this.updateRemotePlayers(dt);
    this.updateWorldInteractions(dt);

    const tPart0 = performance.now();
    this.updateParticles(dt);

    // Update Attached Tactical Flashlight SpotLight
    if (this.flashlightOn && !this.currentVehicle) {
      const lx = this.playerX + Math.sin(this.playerYaw) * 0.45;
      const ly = this.playerY + 0.94;
      const lz = this.playerZ + Math.cos(this.playerYaw) * 0.45;
      this.flashlight.position.set(lx, ly, lz);
      this.flashlightTarget.position.set(
        lx + Math.sin(this.playerYaw) * 18,
        ly - 0.8,
        lz + Math.cos(this.playerYaw) * 18
      );
      this.flashlight.intensity = this.timeOfDay === 'night' ? 7.5 : 4.2;
    } else {
      this.flashlight.intensity = 0;
    }

    // Update Night Streetlight Pool (零 GC：預配置 TypedArray 找出最近 2~4 盞夜燈)
    const refPx = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const refPz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const activeLightBudget = this.platform === 'mobile' ? 2 : STREET_LIGHT_POOL_SIZE;
    if (this.skyFrame.lampEmissive > 0.08 && !this.isSoftwareGl) {
      const lampInt = Math.min(9.5, this.skyFrame.lampEmissive * 3.15);
      this.streetLightAccum += dt;
      if (this.streetLightAccum >= 0.15) {
        this.streetLightAccum = 0;
        const topIdx = this.lampTopIdx;
        const topDist = this.lampTopDist;
        const lastSlot = activeLightBudget - 1;
        for (let s = 0; s < STREET_LIGHT_POOL_SIZE; s++) {
          topIdx[s] = -1;
          topDist[s] = 115 * 115;
        }
        const list = this.world.lampHeadPositions;
        for (let i = 0; i < list.length; i++) {
          const lp = list[i];
          if (lp.off) continue;
          const dx = lp.x - refPx;
          const dz = lp.z - refPz;
          const d2 = dx * dx + dz * dz;
          if (d2 >= topDist[lastSlot]) continue;
          let pos = lastSlot;
          while (pos > 0 && d2 < topDist[pos - 1]) {
            topDist[pos] = topDist[pos - 1];
            topIdx[pos] = topIdx[pos - 1];
            pos--;
          }
          topDist[pos] = d2;
          topIdx[pos] = i;
        }
        for (let slot = 0; slot < this.streetLightPool.length; slot++) {
          const pl = this.streetLightPool[slot];
          const idx = slot < activeLightBudget ? topIdx[slot] : -1;
          if (idx >= 0) {
            const lp = list[idx];
            pl.position.set(lp.x, lp.y, lp.z);
            pl.intensity = lampInt;
          } else {
            pl.intensity = 0;
          }
        }
      } else {
        for (let slot = 0; slot < this.streetLightPool.length; slot++) {
          if (slot >= activeLightBudget) {
            this.streetLightPool[slot].intensity = 0;
          } else if (this.streetLightPool[slot].intensity > 0) {
            this.streetLightPool[slot].intensity = lampInt;
          }
        }
      }
    } else {
      for (let slot = 0; slot < this.streetLightPool.length; slot++) {
        this.streetLightPool[slot].intensity = 0;
      }
    }

    const rainHeadlightStrength = Math.max(this.weather.levels.rain, this.weather.levels.storm);
    if (this.currentVehicle && (this.skyFrame.lampEmissive > 0.12 || rainHeadlightStrength > 0.22)) {
      const cv = this.currentVehicle;
      const hx = cv.x + Math.sin(cv.yaw) * 2.15;
      const hy = cv.y + 0.95;
      const hz = cv.z + Math.cos(cv.yaw) * 2.15;
      this.vehicleHeadlight.position.set(hx, hy, hz);
      this.vehicleHeadlightTarget.position.set(
        cv.x + Math.sin(cv.yaw) * 48,
        cv.y - 1.2,
        cv.z + Math.cos(cv.yaw) * 48
      );
      const factor = Math.max(
        Math.min(1.65, this.skyFrame.lampEmissive * 0.9),
        rainHeadlightStrength * 1.35
      );
      this.vehicleHeadlight.intensity = 11.2 * factor;
    } else {
      this.vehicleHeadlight.intensity = 0;
    }

    if (this.saltDryingActive) {
      this.saltDryingElapsed += dt;
      if (this.saltDryingElapsed >= this.saltDryingDuration) {
        this.saltDryingActive = false;
        this.saltDryingElapsed = 0;
        this.saltBags += 5;
        this.audio.playPickup();
        const pxCur = this.currentVehicle ? this.currentVehicle.x : this.playerX;
        const pzCur = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
        this.spawnParticles(pxCur, 1.2, pzCur, 8, 0xf8fafc, 5);
        this.showToast(`日曬收鹽完成！獲得 +5 包海鹽 (目前共 ${this.saltBags} 包 · 每 5 包可賣 $200)`);
        void this.saveProgress('autosave', false);
      }
    }

    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const invDt = dt > 0.0005 ? 1 / dt : 60;
    this.playerVx = (px - this.prevPlayerX) * invDt;
    this.playerVz = (pz - this.prevPlayerZ) * invDt;
    this.prevPlayerX = px;
    this.prevPlayerZ = pz;

    const tStream0 = performance.now();
    this.aaaStreamer.update(px, pz, this.camera, dt, this.aaaPreset, this.visRangeScale);
    this.aaaAssetManager.update(dt);
    const pyCur = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const nextZone = this.world.getDistrictAt(px, pz, pyCur);
    if (nextZone !== this.currentZoneKey) {
      this.handleZoneTransitionOfflineGc(this.currentZoneKey, nextZone, px, pz);
      this.currentZoneKey = nextZone;
    }
    this.processOfflineZoneGcQueue();

    const igList = this.world.interiorCullGroups;
    for (let i = 0; i < igList.length; i++) {
      const ig = igList[i];
      const dx = ig.x - px;
      const dz = ig.z - pz;
      const inside = dx * dx + dz * dz <= ig.maxDist * ig.maxDist;
      if (inside) {
        if (!ig.group.parent) this.scene.add(ig.group);
        ig.group.visible = true;
      } else {
        ig.group.visible = false;
      }
    }
    this.stageStreamerMs = performance.now() - tStream0;

    const sunOffset = this.skyFrame.sunPos;
    this.sunLight.position.set(px + sunOffset.x, sunOffset.y, pz + sunOffset.z);
    this.sunLight.target.position.set(px, 0, pz);
    if (this.rimLight) {
      this.rimLight.position.set(
        px - sunOffset.x * 0.7,
        Math.max(24, sunOffset.y * 0.65 + 18),
        pz - sunOffset.z * 0.7
      );
      this.rimLight.target.position.set(px, 0, pz);
    }

    this.updateCamera(dt);
    this.skyDome.position.copy(this.camera.position);

    const playerSpeedKmh = this.currentVehicle
      ? Math.round(Math.abs(this.currentVehicle.speed) * 3.8)
      : 0;
    this.updateDistanceShadowLodAndSsao(dt, px, pz, playerSpeedKmh);

    const rainPlayerY = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const rainIndoor = !!this.getCurrentInteriorZone(px, rainPlayerY, pz);
    const wl = this.weather.levels;
    const rainAmount = rainIndoor ? 0 : Math.max(wl.rain, wl.storm);
    this.rain.update(dt, this.camera.position, rainAmount, -0.5 - 0.6 * wl.storm);
    this.stageParticlesMs = performance.now() - tPart0;

    const spdRatio = this.currentVehicle
      ? Math.abs(this.currentVehicle.speed) / this.currentVehicle.maxSpeed
      : 0;
    const throttleNow =
      Boolean(this.currentVehicle) &&
      !this.currentVehicleStalled &&
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') || this.mobileInput.throttle);
    const nitroNow =
      throttleNow &&
      this.nitro > 2 &&
      (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.mobileInput.nitro);

    this.audio.updateContinuous(
      Boolean(this.currentVehicle),
      spdRatio,
      this.resolveVehicleAudioProfile(this.currentVehicle),
      driftIntensity,
      this.gtaFlags.wantedPolice ? this.wantedLevel : 0,
      true,
      throttleNow,
      nitroNow,
      this.currentVehicle
        ? {
            gearRpm: this.currentVehicleGearRpm,
            currentGear: this.currentVehicleGear,
            engineStalled: this.currentVehicleStalled,
            damage: this.currentVehicle.damage ?? 0,
            engineBrakeLoad: this.currentVehicleEngineBrakeLoad,
            startupRpm: this.currentVehicleStartupRpm,
            startupCranking: this.currentVehicleStartupCranking,
            isShifting: this.currentVehicleShifting,
            surface: this.currentSurfaceType,
            revLimiterActive: this.currentRevLimiterActive,
          }
        : undefined
    );
    this.audio.updateBgm(this.resolveBgmZone(px, pz), this.wantedLevel, true);

    if (this.gtaFlags.spatialAudio) {
      const doppler =
        this.wantedLevel > 0 && this.closestPoliceDist < 260
          ? computeSirenDopplerShift(
              this.closestPoliceX,
              this.closestPoliceZ,
              this.closestPoliceVx,
              this.closestPoliceVz,
              px,
              pz,
              this.playerVx,
              this.playerVz
            )
          : 1.0;
      this.audio.setSirenDoppler(doppler, this.closestPoliceDist, this.wantedLevel, true);
      const listenerYaw = this.currentVehicle
        ? this.currentVehicle.yaw + this.camYawOffset
        : this.freeCamYaw;
      this.audio.updateSpatialEnvironment(
        px,
        pz,
        listenerYaw,
        this.world.getDistrictAt(px, pz, rainPlayerY),
        this.worldHour,
        rainAmount,
        true
      );
    } else {
      this.audio.setSirenDoppler(1.0, 999, 0, false);
      this.audio.updateSpatialEnvironment(0, 0, 0, '', this.worldHour, 0, false);
    }

    this.autoSaveAccum += dt;
    if (this.autoSaveAccum >= this.autoSaveIntervalSec && this.wastedSlowMoTimer <= 0) {
      this.autoSaveAccum = 0;
      void this.saveProgress('autosave', false);
    }

    this.hudSyncAccum += dt;
    const hudInterval = this.currentVehicle ? 0.033 : 0.10;
    if (this.hudSyncAccum >= hudInterval) {
      this.hudSyncAccum = 0;
      this.pushHudSnapshot();
    }
  }

  private resolveBgmZone(px: number, pz: number): BgmZone {
    if (this.wantedLevel > 0) return 'pursuit';
    for (const sc of BUDAI_SCHOOL_CAMPUSES) {
      if (Math.hypot(px - sc.x, pz - sc.z) < 85) {
        return 'campus';
      }
    }
    if (
      Math.hypot(px - 525, pz - -195) < 90 ||
      Math.hypot(px - 1260, pz - -4055) < 110 ||
      Math.hypot(px - -1620, pz - 4415) < 95 ||
      Math.hypot(px - -1375, pz - 10105) < 160 ||
      Math.hypot(px - 9245, pz - -9695) < 260 ||
      Math.hypot(px - 19560, pz - -19770) < 260 ||
      Math.hypot(px - 15170, pz - -3940) < 220
    ) {
      return 'temple';
    }
    if (Math.abs(px - HWY61_X) <= 45) return 'highway';
    if (
      (px < -140 && pz >= -340 && pz < -80) ||
      (pz > 4640 && pz < 5400 && px < -1150) ||
      pz > 11700 ||
      (pz < -350 && px >= 450 && px <= 980) ||
      px > 42000
    ) {
      return 'scenic';
    }
    if (
      (px < -140 && pz >= 220 && pz <= 580) ||
      (px >= -140 && px <= 40 && pz >= -20 && pz <= 80) ||
      Math.hypot(px - -2090, pz - -8310) < 420
    ) {
      return 'harbor';
    }
    return 'town';
  }

  private updateIntroCutscene(dt: number): void {
    this.introElapsed += dt;
    const p = this.introElapsed;

    if (p >= this.introDuration) {
      this.finishIntroCutscene();
      return;
    }

    // Both GTA 6-style protagonists walk side by side from Fish Market boardwalk toward the GT car
    const walkFrac = THREE.MathUtils.clamp((p - 1.0) / 8.5, 0, 1);
    const walkZ = THREE.MathUtils.lerp(24, 15.2, walkFrac);
    const ahhaiX = THREE.MathUtils.lerp(-90.4, -93.8, walkFrac);
    const xiaolanX = THREE.MathUtils.lerp(-88.6, -92.1, walkFrac);
    const yawToCar = Math.atan2(-93.8 - -90.4, 15.2 - 24);

    this.playerVisuals.ahhai.root.position.set(ahhaiX, 0, walkZ);
    this.playerVisuals.ahhai.root.rotation.y = yawToCar;
    this.playerVisuals.xiaolan.root.position.set(xiaolanX, 0, walkZ + 0.45);
    this.playerVisuals.xiaolan.root.rotation.y = yawToCar;

    const anim = p > 1.0 && p < 9.5 ? 'walk' : 'idle';
    applyHumanPose(this.playerVisuals.ahhai, anim, p * 5.2);
    applyHumanPose(this.playerVisuals.xiaolan, anim, p * 5.2 + 0.35);

    // Sun tracks the boardwalk during intro
    this.sunLight.position.set(-92 - 140, 48, 16 + 80);
    this.sunLight.target.position.set(-92, 0, 16);

    if (p < 4.2) {
      this.introShotIndex = 0;
      this.introCaptionTitle = '嘉義縣布袋鎮 · BUDAI COAST';
      this.introCaptionSubtitle = '高跟鞋教堂與觀光魚市的海風裡，港灣暗流正在重新洗牌';
      const u = p / 4.2;
      this.camera.position.set(
        THREE.MathUtils.lerp(-225, -124, u),
        THREE.MathUtils.lerp(42, 14, u),
        THREE.MathUtils.lerp(-145, -14, u)
      );
      this.camera.lookAt(
        THREE.MathUtils.lerp(-155, -92, u),
        THREE.MathUtils.lerp(10, 2.2, u),
        THREE.MathUtils.lerp(-85, 16, u)
      );
    } else if (p < 8.6) {
      this.introShotIndex = 1;
      this.introCaptionTitle = '阿海 AH-HAI  ×  小嵐 XIAO-LAN';
      this.introCaptionSubtitle = '「魚市、鹽田到西濱高架，今晚把整條布袋海岸拿回來。」';
      const u = (p - 4.2) / 4.4;
      this.camera.position.set(
        ahhaiX - 2.6 + u * 2.2,
        1.25 + u * 0.25,
        walkZ - 4.2
      );
      this.camera.lookAt(ahhaiX + 0.7, 0.95, walkZ + 0.4);
    } else {
      this.introShotIndex = 2;
      this.introCaptionTitle = '第一章：港灣暗流';
      this.introCaptionSubtitle = 'Obsidian GT 碳纖特仕版 (V8) 已經發動——準備跨過布新橋迎戰今夜第一筆單';
      const u = (p - 8.6) / 3.4;
      const gt = this.vehicles[0];
      if (gt) {
        gt.visual.headlightMat.emissiveIntensity = 2.6;
      }
      const ang = THREE.MathUtils.lerp(-0.9, 0.25, u);
      this.camera.position.set(-96 + Math.sin(ang) * 8.5, 2.8 - u * 0.4, 12 + Math.cos(ang) * 8.5);
      this.camera.lookAt(-95.5, 1.15, 12.5);
    }
    this.skyDome.position.copy(this.camera.position);
  }

  private attachPedestrianSpeech(
    ped: NpcPedestrian,
    text: string,
    accentHex: string,
    durationSec: number
  ): void {
    if (ped.speechSprite) {
      disposePedestrianSpeechBubble(ped.speechSprite);
      ped.speechSprite = null;
    }
    const bubble = createPedestrianSpeechBubble(text, accentHex);
    ped.visual.root.add(bubble);
    ped.speechSprite = bubble;
    ped.speechTimer = durationSec;
    this.activePedInteractionSet.add(ped);
  }

  private cleanupPedestrianInteraction(ped: NpcPedestrian, resetDodgeImmediate: boolean): void {
    if (ped.speechSprite) {
      disposePedestrianSpeechBubble(ped.speechSprite);
      ped.speechSprite = null;
    }
    ped.speechTimer = 0;
    if (resetDodgeImmediate) {
      ped.dodgeOffsetX = 0;
      ped.dodgeOffsetZ = 0;
      ped.dodgeTargetX = 0;
      ped.dodgeTargetZ = 0;
      ped.dodgeTimer = 0;
      ped.chatLookTimer = 0;
      ped.activeReaction = 'none';
      ped.waterfrontActivity = 'none';
      ped.waterfrontTimer = 0;
      if (ped.hasWaterfrontProp || ped.visual.trashBag) {
        disposePedestrianTrashProp(ped.visual);
        ped.hasWaterfrontProp = false;
      }
      this.idleAnimManager.preempt(ped);
      if (ped.visual.phoneProp) {
        disposePedestrianPhoneProp(ped.visual);
      }
      this.activePedInteractionSet.delete(ped);
    }
  }

  private cleanupAllPedestrianInteractions(): void {
    for (const ped of Array.from(this.activePedInteractionSet)) {
      this.cleanupPedestrianInteraction(ped, true);
    }
    for (let i = 0; i < this.pedestrians.length; i++) {
      const ped = this.pedestrians[i];
      if (
        ped.speechSprite ||
        ped.dodgeOffsetX ||
        ped.dodgeOffsetZ ||
        ped.hasWaterfrontProp ||
        ped.visual.trashBag ||
        ped.hasPhoneProp ||
        ped.visual.phoneProp ||
        (ped.idleActivity && ped.idleActivity !== 'none') ||
        (ped.waterfrontActivity && ped.waterfrontActivity !== 'none')
      ) {
        this.cleanupPedestrianInteraction(ped, true);
      }
    }
    this.activePedInteractionSet.clear();
  }

  private updatePedestrians(dt: number): void {
    if (!this.gtaFlags.pedestrianLife) {
      this.cleanupAllPedestrianInteractions();
      this.pendingHornPulse = false;
      for (let i = 0; i < this.pedestrians.length; i++) {
        this.pedestrians[i].visual.root.visible = false;
      }
      return;
    }

    const hornTriggeredNow = this.pendingHornPulse;
    this.pendingHornPulse = false;

    const refX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const refZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const refYaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;
    const baseVisDist = this.platform === 'desktop' ? 245 : this.platform === 'tablet' ? 185 : 140;
    const visDist = baseVisDist * this.visRangeScale;
    const maxTier = this.platform === 'desktop' ? 2 : this.platform === 'tablet' ? 1 : 0;

    const rainVal = Math.max(this.weather.levels.rain, this.weather.levels.storm);
    const pedEnv = computePedestrianEnvironmentFactor(this.worldHour, rainVal);
    const activePedCap = Math.max(6, Math.round(this.pedestrians.length * pedEnv.activeRatio));
    const playerSpeedAbs = this.currentVehicle ? Math.abs(this.currentVehicle.speed) : 0;
    const inVeh = Boolean(this.currentVehicle);
    const playerArmed = !inVeh && this.weaponInventory.activeWeapon !== 'none';
    const isRaining = rainVal > 0.25;
    const nightCaution =
      this.timeOfDay === 'night' || isNightTrafficCautionHour(this.worldHour);

    let closestHornVoiceDist = Infinity;
    let closestHornVoiceSpec: { line: string; emotion: 'surprised' | 'angry'; pitch: number; rate: number } | null = null;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const ped = this.pedestrians[i];
      if ((!ped.isStudent && ped.tierRank > maxTier) || (!ped.isStudent && i >= activePedCap)) {
        if (
          ped.speechSprite ||
          ped.dodgeOffsetX ||
          ped.dodgeOffsetZ ||
          ped.hasWaterfrontProp ||
          ped.hasPhoneProp ||
          (ped.idleActivity && ped.idleActivity !== 'none') ||
          (ped.waterfrontActivity && ped.waterfrontActivity !== 'none')
        ) {
          this.cleanupPedestrianInteraction(ped, true);
        }
        ped.visual.root.visible = false;
        continue;
      }

      const midX = (ped.x1 + ped.x2) * 0.5;
      const midZ = (ped.z1 + ped.z2) * 0.5;
      const farPed =
        this.phase === 'playing' &&
        (Math.abs(midX - refX) > visDist + 14 ||
          Math.abs(midZ - refZ) > visDist + 14 ||
          Math.hypot(midX - refX, midZ - refZ) > visDist);
      if (farPed) {
        if (
          ped.speechSprite ||
          ped.dodgeOffsetX ||
          ped.dodgeOffsetZ ||
          ped.hasWaterfrontProp ||
          ped.hasPhoneProp ||
          (ped.idleActivity && ped.idleActivity !== 'none') ||
          (ped.waterfrontActivity && ped.waterfrontActivity !== 'none')
        ) {
          this.cleanupPedestrianInteraction(ped, true);
        }
        ped.visual.root.visible = false;
        continue;
      }
      ped.visual.root.visible = true;

      if (ped.visual.umbrella) {
        ped.visual.umbrella.visible = pedEnv.useUmbrella;
      }

      const curX = THREE.MathUtils.lerp(ped.x1, ped.x2, ped.t);
      const curZ = THREE.MathUtils.lerp(ped.z1, ped.z2, ped.t);
      const actualX = curX + (ped.dodgeOffsetX ?? 0);
      const actualZ = curZ + (ped.dodgeOffsetZ ?? 0);
      const distToPlayer = Math.hypot(actualX - refX, actualZ - refZ);

      const segLen = Math.max(4, Math.hypot(ped.x2 - ped.x1, ped.z2 - ped.z1));
      const wdx = ((ped.x2 - ped.x1) * ped.dir) / segLen;
      const wdz = ((ped.z2 - ped.z1) * ped.dir) / segLen;

      if (ped.fleeTimer && ped.fleeTimer > 0) {
        ped.fleeTimer = Math.max(0, ped.fleeTimer - dt);
      }
      if (ped.reactionCooldown && ped.reactionCooldown > 0) {
        ped.reactionCooldown = Math.max(0, ped.reactionCooldown - dt);
      }
      if (ped.dodgeTimer && ped.dodgeTimer > 0) {
        ped.dodgeTimer = Math.max(0, ped.dodgeTimer - dt);
      }
      if (ped.chatLookTimer && ped.chatLookTimer > 0) {
        ped.chatLookTimer = Math.max(0, ped.chatLookTimer - dt);
      }
      if (ped.speechTimer && ped.speechTimer > 0) {
        ped.speechTimer = Math.max(0, ped.speechTimer - dt);
      }
      if (ped.waterfrontTimer && ped.waterfrontTimer > 0) {
        ped.waterfrontTimer = Math.max(0, ped.waterfrontTimer - dt);
      }
      if (ped.idleTimer && ped.idleTimer > 0) {
        ped.idleTimer = Math.max(0, ped.idleTimer - dt);
      }
      if (ped.idleCooldown && ped.idleCooldown > 0) {
        ped.idleCooldown = Math.max(0, ped.idleCooldown - dt);
      }
      if (ped.idlePauseTimer && ped.idlePauseTimer > 0) {
        ped.idlePauseTimer = Math.max(0, ped.idlePauseTimer - dt);
      }
      if (ped.idlePauseCooldown && ped.idlePauseCooldown > 0) {
        ped.idlePauseCooldown = Math.max(0, ped.idlePauseCooldown - dt);
      }

      // 距離玩家過遠或計時結束時，立即清理互動泡泡、閃避狀態、水域道具與閒置手機道具
      const cleanup = shouldCleanupPedestrianInteraction(
        distToPlayer,
        ped.speechTimer ?? 0,
        ped.dodgeTimer ?? 0,
        ped.visual.root.visible,
        PEDESTRIAN_INTERACTION_CLEANUP_DIST_M,
        ped.waterfrontTimer ?? 0,
        Boolean(ped.hasWaterfrontProp),
        ped.idleTimer ?? 0,
        Boolean(ped.hasPhoneProp)
      );
      if (cleanup.disposeAll) {
        if (
          ped.speechSprite ||
          ped.dodgeOffsetX ||
          ped.dodgeOffsetZ ||
          ped.dodgeTimer ||
          ped.hasWaterfrontProp ||
          ped.visual.trashBag ||
          ped.hasPhoneProp ||
          ped.visual.phoneProp ||
          (ped.idleActivity && ped.idleActivity !== 'none') ||
          (ped.waterfrontActivity && ped.waterfrontActivity !== 'none')
        ) {
          this.cleanupPedestrianInteraction(ped, true);
        }
      } else {
        if (cleanup.removeSpeech && ped.speechSprite) {
          this.cleanupPedestrianInteraction(ped, false);
        }
        if (cleanup.resetDodge && (ped.dodgeTargetX || ped.dodgeTargetZ)) {
          ped.dodgeTargetX = 0;
          ped.dodgeTargetZ = 0;
          ped.activeReaction = 'none';
        }
        if (ped.waterfrontActivity && ped.waterfrontActivity !== 'none' && (ped.waterfrontTimer ?? 0) <= 0) {
          ped.waterfrontActivity = 'none';
          if (ped.hasWaterfrontProp || ped.visual.trashBag) {
            disposePedestrianTrashProp(ped.visual);
            ped.hasWaterfrontProp = false;
          }
        }
        if (cleanup.cleanIdle || (ped.idleActivity && ped.idleActivity !== 'none' && (ped.idleTimer ?? 0) <= 0)) {
          ped.idleActivity = 'none';
          ped.idleTimer = 0;
        }
        if (cleanup.removePhoneProp && (ped.hasPhoneProp || ped.visual.phoneProp)) {
          disposePedestrianPhoneProp(ped.visual);
          ped.hasPhoneProp = false;
        }
      }

      // 評估玩家鳴按喇叭或近距離靠近的互動（閃避、對話回應與嘉義口音語音）
      const evalRadius = hornTriggeredNow ? this.pendingHornRange : 12;
      if (this.phase === 'playing' && distToPlayer <= evalRadius) {
        const decision = evaluatePedestrianHornOrProximityReaction({
          pedX: actualX,
          pedZ: actualZ,
          pedIndex: i,
          isStudent: Boolean(ped.isStudent),
          playerX: hornTriggeredNow ? this.pendingHornX : refX,
          playerZ: hornTriggeredNow ? this.pendingHornZ : refZ,
          playerYaw: hornTriggeredNow ? this.pendingHornYaw : refYaw,
          playerSpeedMs: playerSpeedAbs,
          inVehicle: inVeh,
          playerArmed,
          hornTriggered: hornTriggeredNow,
          hornRangeMeters: this.pendingHornRange,
          reactionCooldown: ped.reactionCooldown ?? 0,
        });

        if (decision.reaction !== 'none') {
          ped.activeReaction = decision.reaction;
          ped.reactionCooldown = decision.cooldownSec;
          // 互動發生時中斷水域循環與閒置行為並卸除臨時道具
          if (ped.waterfrontActivity && ped.waterfrontActivity !== 'none') {
            ped.waterfrontActivity = 'none';
            ped.waterfrontTimer = 0;
            if (ped.hasWaterfrontProp || ped.visual.trashBag) {
              disposePedestrianTrashProp(ped.visual);
              ped.hasWaterfrontProp = false;
            }
          }
          if ((ped.idleActivity && ped.idleActivity !== 'none') || ped.hasPhoneProp || ped.visual.phoneProp) {
            this.idleAnimManager.preempt(ped);
            disposePedestrianPhoneProp(ped.visual);
          }
          let dialogueText = decision.dialogueText;
          let dialogueAccent = decision.dialogueAccent;
          if (hornTriggeredNow && decision.reaction === 'dodge') {
            const chiayiSpeech = pickChiayiHornReactionLine(
              i,
              this.pendingHornStyle,
              playerSpeedAbs
            );
            dialogueText = chiayiSpeech.line;
            dialogueAccent = chiayiSpeech.emotion === 'angry' ? '#ef4444' : '#f59e0b';
            if (distToPlayer < closestHornVoiceDist) {
              closestHornVoiceDist = distToPlayer;
              closestHornVoiceSpec = chiayiSpeech;
            }
          }
          if (decision.dodgeDistance > 0) {
            ped.dodgeTargetX = decision.dodgeDirX * decision.dodgeDistance;
            ped.dodgeTargetZ = decision.dodgeDirZ * decision.dodgeDistance;
            ped.dodgeTimer = decision.dodgeDurationSec;
            this.activePedInteractionSet.add(ped);
          }
          if (decision.reaction === 'flee') {
            ped.fleeTimer = Math.max(ped.fleeTimer ?? 0, 4.5);
          }
          if (decision.facePlayer) {
            ped.chatLookTimer = Math.max(ped.chatLookTimer ?? 0, decision.dialogueDurationSec);
            ped.chatYaw = Math.atan2(refX - actualX, refZ - actualZ);
          }
          if (dialogueText) {
            this.attachPedestrianSpeech(
              ped,
              dialogueText,
              dialogueAccent,
              decision.dialogueDurationSec
            );
          }
        }
      }

      // 靠近水域（魚市碼頭／遊艇港／高跟鞋海堤／潟湖）且在互動距離內的路人循環「望海」與「撿拾垃圾」
      const inGeneralInteraction =
        (ped.fleeTimer ?? 0) > 0 ||
        (ped.dodgeTimer ?? 0) > 0 ||
        (ped.chatLookTimer ?? 0) > 0;
      if (
        ped.nearWaterfront &&
        this.phase === 'playing' &&
        distToPlayer <= PEDESTRIAN_INTERACTION_CLEANUP_DIST_M &&
        !inGeneralInteraction &&
        (!ped.waterfrontActivity || ped.waterfrontActivity === 'none') &&
        (ped.waterfrontTimer ?? 0) <= 0
      ) {
        ped.waterfrontCycleAccum = (ped.waterfrontCycleAccum ?? 0) + dt;
        const cycleThreshold = 7.2 + (i % 4) * 1.6;
        if (ped.waterfrontCycleAccum >= cycleThreshold) {
          ped.waterfrontCycleAccum = 0;
          ped.waterfrontCycleCount = (ped.waterfrontCycleCount ?? 0) + 1;
          const wfDecision = evaluatePedestrianWaterfrontCycle(
            true,
            i,
            ped.waterfrontCycleCount,
            false,
            isRaining
          );
          if (wfDecision.activity !== 'none') {
            // 進入水域望海／撿拾物品前先由閑置動畫管理器搶佔並收起手機，確保撿拾物品優先級
            if ((ped.idleActivity && ped.idleActivity !== 'none') || ped.hasPhoneProp || ped.visual.phoneProp) {
              this.idleAnimManager.preempt(ped);
              disposePedestrianPhoneProp(ped.visual);
            }
            ped.waterfrontActivity = wfDecision.activity;
            ped.waterfrontTimer = wfDecision.durationSec;
            this.activePedInteractionSet.add(ped);
            if (wfDecision.needsTrashProp) {
              attachPedestrianTrashProp(ped.visual);
              ped.hasWaterfrontProp = true;
            }
            if (wfDecision.dialogueText && distToPlayer <= 24 && !ped.speechSprite) {
              this.attachPedestrianSpeech(
                ped,
                wfDecision.dialogueText,
                wfDecision.activity === 'pickup_trash' ? '#34d399' : '#38bdf8',
                Math.min(3.2, wfDecision.durationSec)
              );
            }
          }
        }
      }

      const dodgeGoalX = (ped.dodgeTimer ?? 0) > 0 ? (ped.dodgeTargetX ?? 0) : 0;
      const dodgeGoalZ = (ped.dodgeTimer ?? 0) > 0 ? (ped.dodgeTargetZ ?? 0) : 0;
      ped.dodgeOffsetX = THREE.MathUtils.damp(ped.dodgeOffsetX ?? 0, dodgeGoalX, 7.5, dt);
      ped.dodgeOffsetZ = THREE.MathUtils.damp(ped.dodgeOffsetZ ?? 0, dodgeGoalZ, 7.5, dt);
      if (
        !ped.speechSprite &&
        dodgeGoalX === 0 &&
        dodgeGoalZ === 0 &&
        !ped.hasWaterfrontProp &&
        !ped.hasPhoneProp &&
        (!ped.idleActivity || ped.idleActivity === 'none') &&
        (!ped.waterfrontActivity || ped.waterfrontActivity === 'none') &&
        Math.abs(ped.dodgeOffsetX) < 0.02 &&
        Math.abs(ped.dodgeOffsetZ) < 0.02
      ) {
        ped.dodgeOffsetX = 0;
        ped.dodgeOffsetZ = 0;
        this.activePedInteractionSet.delete(ped);
      }

      let moveMult = pedEnv.speedMultiplier;
      let forceRun = Boolean(ped.isRunning);

      // 行人遇玩家車輛碰撞／閃避反應
      const react = shouldPedestrianYieldToPlayer(
        actualX,
        actualZ,
        wdx,
        wdz,
        refX,
        refZ,
        playerSpeedAbs,
        inVeh
      );
      if (
        inVeh &&
        this.currentVehicle &&
        Math.hypot(actualX - refX, actualZ - refZ) < this.currentVehicle.radius + 0.65 &&
        playerSpeedAbs > 3.6
      ) {
        if (!ped.fleeTimer || ped.fleeTimer < 2.0) {
          this.audio.playBodyHit();
          this.spawnBloodSplatter(actualX, ped.visual.root.position.y + 0.9, actualZ, 5);
          if (this.gtaFlags.wantedPolice) this.raiseWanted(1);
          ped.dir = (ped.dir === 1 ? -1 : 1) as 1 | -1;
        }
        ped.fleeTimer = 5.0;
      }

      const activelyDodging = (ped.dodgeTimer ?? 0) > 0.35 && ped.activeReaction === 'dodge';
      const activelyWaving = (ped.dodgeTimer ?? 0) > 0.25 && ped.activeReaction === 'wave';
      const activelyChatting =
        (ped.chatLookTimer ?? 0) > 0 &&
        ped.activeReaction === 'chat' &&
        distToPlayer < 6.0;
      const activelyGazingSea =
        ped.waterfrontActivity === 'gaze_sea' && (ped.waterfrontTimer ?? 0) > 0 && !inGeneralInteraction;
      const activelyPickingTrash =
        ped.waterfrontActivity === 'pickup_trash' && (ped.waterfrontTimer ?? 0) > 0 && !inGeneralInteraction;

      if ((ped.fleeTimer && ped.fleeTimer > 0) || react === 'flee') {
        moveMult = Math.max(moveMult, 1.95);
        forceRun = true;
      } else if (
        activelyDodging ||
        activelyWaving ||
        activelyChatting ||
        activelyGazingSea ||
        activelyPickingTrash ||
        react === 'yield'
      ) {
        moveMult = 0;
      } else {
        // 靠路口停等紅燈
        let waitingAtSignal = false;
        if (!ped.isStudent && distToPlayer < 85) {
          for (let ii = 0; ii < this.signalIntersections.length; ii++) {
            const inter = this.signalIntersections[ii];
            const dxI = Math.abs(curX - inter.x);
            const dzI = Math.abs(curZ - inter.z);
            if (dxI < inter.w * 0.65 && dzI < inter.d * 0.65) {
              const walkingNs = Math.abs(wdz) >= Math.abs(wdx);
              const sig = evaluateTrafficSignal(
                ii,
                walkingNs ? 'ns' : 'ew',
                getIntersectionAxisSignalMode(inter, walkingNs ? 'ns' : 'ew'),
                this.signalTime,
                nightCaution
              );
              if (!sig.allowStraight) {
                moveMult = 0;
                waitingAtSignal = true;
              }
              break;
            }
          }
        }
        // 若接近水域撿拾週期即將觸發，視為待命撿拾狀態，不主動插入閑置駐足
        const pendingWaterfrontPickup =
          Boolean(ped.nearWaterfront) &&
          (ped.waterfrontCycleAccum ?? 0) >= 6.4 + (i % 4) * 1.4;

        // 非交岔路口且非水域撿拾物品時，自然駐足交由「閑置動畫管理器」呼叫查看手機 / 伸懶腰 / 觀望天空
        if (
          !waitingAtSignal &&
          !ped.isStudent &&
          distToPlayer < 135 &&
          !inGeneralInteraction &&
          !pendingWaterfrontPickup &&
          (!ped.waterfrontActivity || ped.waterfrontActivity === 'none')
        ) {
          if ((ped.idlePauseTimer ?? 0) > 0) {
            moveMult = 0;
          } else if ((ped.idlePauseCooldown ?? 0) <= 0) {
            ped.idlePauseTimer = 3.6 + (i % 3) * 0.9;
            ped.idlePauseCooldown = 11.5 + (i % 5) * 2.2;
            moveMult = 0;
          }
        }
      }

      const pendingItemPickupNow =
        Boolean(ped.nearWaterfront) &&
        (ped.waterfrontActivity === 'pickup_trash' ||
          Boolean(ped.hasWaterfrontProp) ||
          (ped.waterfrontCycleAccum ?? 0) >= 6.4 + (i % 4) * 1.4);

      // 閑置動畫管理器：僅在停下且不與物品撿拾（pickup_trash）／一般互動衝突時隨機觸發查看手機、伸懶腰或觀望天空
      const idleBlocked = this.idleAnimManager.isBlockedByHigherPriority({
        inGeneralInteraction,
        waterfrontActivity: ped.waterfrontActivity ?? 'none',
        hasWaterfrontProp: Boolean(ped.hasWaterfrontProp),
        hasPendingItemPickup: pendingItemPickupNow,
      });
      if (idleBlocked || moveMult > 0) {
        if ((ped.idleActivity && ped.idleActivity !== 'none') || ped.hasPhoneProp || ped.visual.phoneProp) {
          this.idleAnimManager.preempt(ped);
          disposePedestrianPhoneProp(ped.visual);
        }
      } else if (
        distToPlayer < 165 &&
        (!ped.idleActivity || ped.idleActivity === 'none') &&
        (ped.idleTimer ?? 0) <= 0 &&
        (ped.idleCooldown ?? 0) <= 0
      ) {
        const idleDecision = this.idleAnimManager.chooseIdleActivity({
          isIdle: moveMult === 0,
          inGeneralInteraction,
          waterfrontActivity: ped.waterfrontActivity ?? 'none',
          hasWaterfrontProp: Boolean(ped.hasWaterfrontProp),
          hasPendingItemPickup: pendingItemPickupNow,
          isRaining,
          isStudent: Boolean(ped.isStudent),
          pedIndex: i,
          roll: Math.random(),
        });
        if (idleDecision.activity !== 'none') {
          ped.idleActivity = idleDecision.activity;
          ped.idleTimer = idleDecision.durationSec;
          ped.idleCooldown = idleDecision.cooldownSec;
          this.activePedInteractionSet.add(ped);
          if (idleDecision.needsPhoneProp && distToPlayer <= PEDESTRIAN_INTERACTION_CLEANUP_DIST_M) {
            attachPedestrianPhoneProp(ped.visual);
            ped.hasPhoneProp = true;
          }
        }
      }

      ped.t += ped.dir * ((ped.speed * moveMult) / segLen) * dt;
      if (ped.t >= 1) {
        ped.t = 1;
        ped.dir = -1;
      } else if (ped.t <= 0) {
        ped.t = 0;
        ped.dir = 1;
      }
      const px = THREE.MathUtils.lerp(ped.x1, ped.x2, ped.t) + (ped.dodgeOffsetX ?? 0);
      const pz = THREE.MathUtils.lerp(ped.z1, ped.z2, ped.t) + (ped.dodgeOffsetZ ?? 0);
      const py = this.world.groundHeightAt(px, pz, ped.visual.root.position.y);
      const dx = (ped.x2 - ped.x1) * ped.dir;
      const dz = (ped.z2 - ped.z1) * ped.dir;
      ped.visual.root.position.set(px, py, pz);

      const targetYaw =
        (activelyDodging || activelyWaving || activelyChatting) && ped.chatYaw !== undefined
          ? ped.chatYaw
          : (activelyGazingSea || activelyPickingTrash) && ped.waterfrontSeaYaw !== undefined
            ? ped.waterfrontSeaYaw
            : Math.atan2(dx, dz);
      ped.visual.root.rotation.y = targetYaw;

      if (distToPlayer < 175 || this.phase !== 'playing') {
        let pose: HumanPose = 'idle';
        if (activelyDodging) {
          ped.animTime += dt * 6.5;
          pose = 'dodge';
        } else if (activelyWaving) {
          ped.animTime += dt * 3.5;
          pose = 'wave';
        } else if (activelyGazingSea) {
          ped.animTime += dt * 1.4;
          pose = 'gaze_sea';
        } else if (activelyPickingTrash) {
          ped.animTime += dt * 1.85;
          pose = 'pickup_trash';
        } else if (moveMult === 0) {
          if (ped.idleActivity && ped.idleActivity !== 'none' && (ped.idleTimer ?? 0) > 0) {
            ped.animTime += dt * this.idleAnimManager.resolvePoseSpeedFactor(ped.idleActivity);
            pose = ped.idleActivity;
          } else {
            ped.animTime += dt * 1.2;
            pose = 'idle';
          }
        } else {
          ped.animTime += dt * (forceRun ? 11.2 : 7.2 * Math.min(1.5, moveMult));
          pose = forceRun ? 'run' : 'walk';
        }
        applyHumanPose(ped.visual, pose, ped.animTime, 0, dt);
      }
    }

    if (closestHornVoiceSpec) {
      this.audio.speakPedestrianChiayiLine(
        closestHornVoiceSpec.line,
        closestHornVoiceSpec.emotion,
        closestHornVoiceSpec.pitch,
        closestHornVoiceSpec.rate
      );
    }
  }

  private updatePlayerOnFoot(dt: number): void {
    const moveFwd =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0) +
      this.mobileInput.moveY;
    const moveStrafe =
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0) -
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0) +
      this.mobileInput.steerX;

    const sprint = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.mobileInput.nitro;
    const moveSpeed = sprint ? 11.5 : 6.8;

    const wadingNow = this.world.isShallowWadingAt(this.playerX, this.playerZ);
    if (wadingNow !== this.wading) {
      this.wading = wadingNow;
      if (wadingNow) this.showToast('進入淺灘：涉水前進中，速度減慢');
    }

    const inputLen = Math.hypot(moveFwd, moveStrafe);
    if (inputLen > 0.08) {
      // Camera yaw remains strictly independent when walking; only character model faces move direction
      const camAngle = this.freeCamYaw;
      const localAngle = Math.atan2(moveStrafe, moveFwd);
      const worldMoveYaw = camAngle - localAngle;

      // 淺灘涉水：速度減慢，但允許走進去（深水仍然擋住）
      const speedNow = moveSpeed * (this.world.isShallowWadingAt(this.playerX, this.playerZ) ? 0.55 : 1);
      const nx = this.playerX + Math.sin(worldMoveYaw) * speedNow * dt;
      const nz = this.playerZ + Math.cos(worldMoveYaw) * speedNow * dt;

      const enterable = !this.world.isWaterAt(nx, nz) || this.world.isShallowWadingAt(nx, nz);
      if (enterable && !this.collidesWithBuildings(nx, nz, 0.52, this.playerY)) {
        this.playerX = THREE.MathUtils.clamp(nx, WORLD_BOUNDS.minX + 40, WORLD_BOUNDS.maxX - 40);
        this.playerZ = THREE.MathUtils.clamp(nz, WORLD_BOUNDS.minZ + 40, WORLD_BOUNDS.maxZ - 40);
      }
      this.playerYaw = this.cameraMode === 'cockpit' ? this.freeCamYaw : worldMoveYaw;
      this.walkAnimTime += dt * (sprint ? 12.5 : 8.2);
    } else {
      if (this.cameraMode === 'cockpit') {
        this.playerYaw = this.freeCamYaw;
      }
      this.walkAnimTime += dt * 1.4;
    }

    const groundY = this.world.groundHeightAt(this.playerX, this.playerZ, this.playerY);
    if ((this.heldKeys.has('Space') || this.mobileInput.jump) && this.playerY <= groundY + 0.05) {
      this.playerVy = 7.4;
    }
    this.playerVy -= 20 * dt;
    this.playerY += this.playerVy * dt;
    if (this.playerY <= groundY) {
      this.playerY = groundY;
      this.playerVy = 0;
    }

    const inFootFp = this.cameraMode === 'cockpit';
    this.playerVisual.head.visible = !inFootFp;
    this.playerVisual.root.visible = !inFootFp;
    this.playerVisual.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerVisual.root.rotation.y = this.playerYaw;
    if (this.playerVisual.contactShadow) {
      this.playerVisual.contactShadow.visible = !inFootFp;
    }

    this.lastAnimState = inputLen > 0.08 ? (sprint ? 'run' : 'walk') : 'idle';
    const footPose =
      this.playerAimTimer > 0 && this.weaponInventory.activeWeapon !== 'none'
        ? 'aim_gun'
        : this.lastAnimState;
    applyHumanPose(this.playerVisual, footPose, this.walkAnimTime, 0, dt);
  }

  private updatePlayerVehicle(v: VehicleEntity, dt: number): number {
    const inCockpitView = this.cameraMode === 'cockpit';
    this.playerVisual.root.visible = !inCockpitView;
    this.playerVisual.head.visible = !inCockpitView;
    if (this.playerVisual.contactShadow) {
      this.playerVisual.contactShadow.visible = false;
    }

    const throttle =
      this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') || this.mobileInput.throttle;
    const brake =
      this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') || this.mobileInput.brake;
    const handbrake = this.heldKeys.has('Space') || this.mobileInput.handbrake;
    const useNitro =
      (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.mobileInput.nitro) &&
      this.nitro > 2;

    let steerInput =
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0) -
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0);
    if (Math.abs(this.mobileInput.steerX) > 0.05) {
      steerInput = -this.mobileInput.steerX;
    }

    if (v.exploded) {
      v.speed = 0;
      v.driftAngle = 0;
      this.currentVehicleGearRpm = 0;
      this.currentVehicleGear = 1;
      this.currentThrottleInput = throttle;
      this.currentBrakeInput = brake || handbrake;
      this.currentVehicleStalled = true;
      this.currentCounterSteerActive = false;
      this.currentCounterSteerIntensity = 0;
      this.currentCounterSteerComp = 0;
      this.currentDriftAngleDeg = 0;
      this.playerX = v.x;
      this.playerY = v.y;
      this.playerZ = v.z;
      this.playerYaw = v.yaw;
      return 0;
    }

    const phys = interpolateWeatherDrivingPhysics(this.weather.state, this.weather.levels.wetness);
    const prevSurface = this.currentSurfaceType;
    const surface: DrivingSurfaceKind =
      v.kind === 'boat' ? 'water' : classifyDrivingSurface(v.x, v.z, v.y);
    const tireState = evaluateTireFrictionAndSlip({
      weatherPhys: phys,
      surface,
      vehicleKind: v.kind,
      handlingLevel: v.handlingLevel,
      currentGrip: this.currentTireGrip,
      speedMs: v.speed,
      maxSpeedMs: v.maxSpeed,
      steerInput,
      driftAngleRad: v.driftAngle,
      throttle,
      brake,
      handbrake,
      dt,
    });
    this.currentSurfaceType = surface;
    this.currentTireGrip = tireState.effectiveGrip;
    this.currentTireSlip = THREE.MathUtils.damp(
      this.currentTireSlip,
      tireState.slipIntensity,
      10,
      dt
    );

    if (
      surface === 'sand' &&
      prevSurface === 'asphalt' &&
      v.kind !== 'boat' &&
      Math.abs(v.speed) > 7 &&
      this.slipToastCooldown <= 0
    ) {
      this.slipToastCooldown = 7.0;
      this.showToast('駛入沙地路面：輪胎抓地力即時下降，高速轉向易打滑');
    }

    const useHandling = this.gtaFlags.vehicleHandling;
    const prof = useHandling ? getVehiclePhysicsProfile(v.kind) : null;
    const damageFactor = useHandling ? Math.max(0.56, 1 - (v.damage ?? 0) * 0.42) : 1;
    const sputterMult =
      useHandling && (v.damage ?? 0) > 0.8 && Math.sin(this.engineElapsedSec * 19) > 0.45 ? 0.55 : 1;
    const accelMult = (prof?.accelMult ?? 1) * damageFactor * sputterMult;
    const brakeMult = prof?.brakeMult ?? 1;
    const steerResp = prof?.steerResponse ?? 1;
    const gripMult = prof?.lateralGripMult ?? 1;
    const wetSlip = prof?.wetSlipFactor ?? 1;

    const boostMult = useNitro ? v.nitroBoostMult : 1.0;

    if (v.stallTimer && v.stallTimer > 0) {
      v.stallTimer = Math.max(0, v.stallTimer - dt);
    }
    if (v.shiftTimer && v.shiftTimer > 0) {
      v.shiftTimer = Math.max(0, v.shiftTimer - dt);
    }
    if (v.downshiftDragTimer && v.downshiftDragTimer > 0) {
      v.downshiftDragTimer = Math.max(0, v.downshiftDragTimer - dt);
    }
    if (v.backfireCooldown && v.backfireCooldown > 0) {
      v.backfireCooldown = Math.max(0, v.backfireCooldown - dt);
    }
    if (v.damageAudioCooldown && v.damageAudioCooldown > 0) {
      v.damageAudioCooldown = Math.max(0, v.damageAudioCooldown - dt);
    }

    const stalledBeforeEval = (v.stallTimer ?? 0) > 0;
    const audioProfile = this.resolveVehicleAudioProfile(v);
    const overallTopSpeed = v.maxSpeed * tireState.topSpeedFactor * boostMult * damageFactor;
    const rpmState = evaluateVehicleGearAndRpm({
      speedMs: v.speed,
      maxSpeedMs: overallTopSpeed,
      gears: getEngineGearCount(audioProfile),
      prevGear: v.currentGear ?? 1,
      prevThrottle: v.prevThrottle ?? false,
      throttle,
      brake,
      handbrake,
      nitroActive: useNitro,
      stalled: stalledBeforeEval,
      isBoat: v.kind === 'boat',
      transmissionMode: this.transmissionMode,
      manualGear: v.manualGear ?? v.currentGear ?? 1,
      shiftTimer: v.shiftTimer ?? 0,
      downshiftDragTimer: v.downshiftDragTimer ?? 0,
      prevRpm: v.engineRpm,
    });
    v.currentGear = rpmState.gear;
    v.manualGear = rpmState.gear;
    v.prevThrottle = throttle;
    if ((rpmState.upshifted || rpmState.downshifted) && v.kind !== 'boat') {
      v.shiftTimer = rpmState.shiftDurationSec;
      if (rpmState.downshifted && (this.transmissionMode === 'manual' || brake || handbrake)) {
        v.downshiftDragTimer = 0.45;
      }
      this.audio.playGearShift(
        rpmState.upshifted,
        v.kind === 'sports' || v.kind === 'police',
        v.kind === 'scooter'
      );
    }

    const isHardBrake = (brake || handbrake) && v.speed > 12;
    const speedRatioNow = Math.abs(v.speed) / Math.max(8, v.maxSpeed);
    if (
      useHandling &&
      v.kind !== 'boat' &&
      (v.damage ?? 0) > 0.16 &&
      (v.damageAudioCooldown ?? 0) <= 0 &&
      (rpmState.isHighSpeedShift || isHardBrake)
    ) {
      const dmgAudio = evaluateShiftOrBrakeDamageAudio({
        isHighSpeedShift: rpmState.isHighSpeedShift,
        isHardBrake,
        damage: v.damage ?? 0,
        speedRatio: speedRatioNow,
        kind: v.kind,
        randomRollCrunch: Math.random(),
        randomRollStall: Math.random(),
      });
      if (dmgAudio.triggerEngineStall) {
        this.audio.playEngineStall();
        v.stallTimer = dmgAudio.stallDurationSec;
        v.damageAudioCooldown = Math.max(1.5, dmgAudio.stallDurationSec + 0.55);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
        const exhaustX = v.x - Math.sin(v.yaw) * 2.15;
        const exhaustZ = v.z - Math.cos(v.yaw) * 2.15;
        this.spawnParticles(exhaustX, v.y + 0.4, exhaustZ, 3, 0x334155, 2.2);
        this.showToast('車況受損過重：高負載換檔／急煞導致引擎熄火！');
      } else if (dmgAudio.triggerMetallicCrunch) {
        this.audio.playMetallicCrunch(dmgAudio.crunchStrength);
        v.damageAudioCooldown = 0.85;
        this.shakeIntensity = Math.max(
          this.shakeIntensity,
          0.11 + dmgAudio.crunchStrength * 0.12
        );
      }
    }

    const stalledNow = (v.stallTimer ?? 0) > 0;
    if (stalledBeforeEval && !stalledNow) {
      v.startupDuration = 0.65;
      v.startupTimer = 0.65;
      this.audio.playEngineStartup(audioProfile);
    }

    const startupDuration = v.startupDuration ?? ENGINE_STARTUP_DURATION_SEC;
    const startupRemaining = !stalledNow && v.startupTimer && v.startupTimer > 0 ? v.startupTimer : 0;
    const startupElapsed = startupRemaining > 0 ? startupDuration - startupRemaining : startupDuration;
    const startupEnv = evaluateEngineStartupEnvelope(startupElapsed, startupDuration);
    if (v.startupTimer && v.startupTimer > 0) {
      v.startupTimer = Math.max(0, v.startupTimer - dt);
    }

    const effectiveRpm = stalledNow
      ? rpmState.rpm
      : startupEnv.active
        ? Math.max(startupEnv.rpm, rpmState.rpm * 0.42)
        : rpmState.rpm;
    v.engineRpm = effectiveRpm;

    const effectiveThrottle = throttle && !stalledNow && !startupEnv.cranking;
    this.currentVehicleGearRpm = effectiveRpm;
    this.currentVehicleGear = rpmState.gear;
    this.currentVehicleShifting = rpmState.isShifting;
    this.currentThrottleInput = throttle;
    this.currentBrakeInput = brake || handbrake;
    this.currentVehicleStalled = stalledNow;
    this.currentVehicleStartupRpm = startupEnv.active && !stalledNow ? startupEnv.rpm : undefined;
    this.currentVehicleStartupCranking = startupEnv.active && !stalledNow ? startupEnv.cranking : false;
    this.currentVehicleStartupVib = startupEnv.active && !stalledNow ? startupEnv.vibrationIntensity : 0;
    this.currentVehicleEngineBrakeLoad =
      !effectiveThrottle && !stalledNow && !startupEnv.active && v.kind !== 'boat' && v.speed > 1.0
        ? THREE.MathUtils.clamp((rpmState.engineBrakeMult - 0.7) / 2.2, 0, 1.4)
        : 0;
    if (stalledNow) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.04);
    }

    if (rpmState.backfireTriggered && (v.backfireCooldown ?? 0) <= 0 && !stalledNow) {
      this.audio.playExhaustBackfire(rpmState.backfireIntensity, v.kind === 'sports');
      v.backfireCooldown = 0.32;
      const pipeX = v.x - Math.sin(v.yaw) * (v.kind === 'scooter' ? 0.95 : 2.18);
      const pipeZ = v.z - Math.cos(v.yaw) * (v.kind === 'scooter' ? 0.95 : 2.18);
      const pipeY = v.y + 0.34;
      const backVx = -Math.sin(v.yaw) * (3.2 + rpmState.backfireIntensity * 2.8);
      const backVz = -Math.cos(v.yaw) * (3.2 + rpmState.backfireIntensity * 2.8);
      this.allocParticleSlot(
        pipeX,
        pipeY,
        pipeZ,
        backVx,
        0.55,
        backVz,
        -0.4,
        0.22,
        0.38,
        0.9,
        v.kind === 'sports' ? 0xf97316 : 0xfacc15
      );
      this.allocParticleSlot(
        pipeX,
        pipeY + 0.05,
        pipeZ,
        backVx * 0.55,
        1.1,
        backVz * 0.55,
        -0.2,
        0.48,
        0.35,
        1.15,
        0x64748b
      );
    }

    if (useNitro && effectiveThrottle) {
      this.nitro = Math.max(0, this.nitro - 28 * v.nitroDrainMult * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 9 * v.nitroRegenMult * dt);
    }

    const prevSpeedForPitch = v.speed;
    // 進退檔嚴格綁定該檔位能達到的最高速度（自排與手排皆適用）；退檔超速觸發引擎壓縮減速
    const useGearCap = v.kind !== 'boat' && v.kind !== 'scooter';
    const gearMaxSpeed = useGearCap
      ? Math.min(overallTopSpeed, rpmState.gearTopSpeedMs)
      : overallTopSpeed;
    this.currentGearMaxSpeedKmh = Math.round(gearMaxSpeed * 3.8);
    this.currentRevLimiterActive =
      useGearCap &&
      (rpmState.atGearSpeedCap ||
        (effectiveThrottle && !stalledNow && v.engineRpm >= 0.985));

    const absSpeedForCs = Math.abs(v.speed);
    const csAssist =
      useHandling && v.kind !== 'boat'
        ? evaluateCounterSteerAssist({
            driftAngleRad: v.driftAngle,
            steerInput,
            speedMs: v.speed,
            tireGrip: tireState.effectiveGrip,
            handlingLevel: v.handlingLevel,
            handbrake,
            kind: v.kind,
          })
        : null;

    const driftDynamics = evaluateDriftAndDriveDynamics({
      speedMs: v.speed,
      maxSpeedMs: overallTopSpeed,
      steerInput,
      driftAngleRad: v.driftAngle,
      driftAngularVel: v.driftAngularVel ?? 0,
      tireGrip: tireState.effectiveGrip,
      accelTraction: tireState.accelTraction,
      lateralRecovery: tireState.lateralRecovery,
      slipIntensity: this.currentTireSlip,
      wetSlipFactor: wetSlip,
      gripMult,
      surface,
      vehicleKind: v.kind,
      throttle: effectiveThrottle,
      brake,
      handbrake,
      counterSteerRecoveryRate: csAssist?.driftRecoveryRate ?? 0,
      dt,
    });

    const brakeStep = computeRealisticBrakingStep({
      speedMs: v.speed,
      accelMs2: v.accel * accelMult,
      vehicleKind: v.kind,
      brake: brake && !effectiveThrottle,
      stalledOrCranking: stalledNow || startupEnv.cranking,
      tireBrakeFactor: tireState.brakeFactor,
      surfaceBrakeMult: brakeMult,
      engineBrakeDecelMs2: rpmState.engineBrakeDecelMs2,
      brakePressure: v.brakePressure ?? 0,
      reverseHoldTimer: v.reverseHoldTimer ?? 0,
      dt,
    });
    v.brakePressure = brakeStep.nextBrakePressure;
    v.reverseHoldTimer = brakeStep.nextReverseHoldTimer;

    if (effectiveThrottle) {
      if (!useGearCap || v.speed < gearMaxSpeed) {
        v.speed +=
          v.accel *
          accelMult *
          rpmState.torqueMult *
          driftDynamics.forwardTractionMult *
          boostMult *
          dt;
        if (useGearCap && v.speed > gearMaxSpeed) {
          v.speed = gearMaxSpeed;
        }
      }
    } else if (brake) {
      v.speed = brakeStep.nextSpeedMs;
    } else {
      v.speed = computeRealisticCoastingSpeed({
        speedMs: v.speed,
        dt,
        kind: v.kind,
        engineBrakeDecelMs2: rpmState.engineBrakeDecelMs2,
        rollingDrag: tireState.rollingDrag,
      });
    }

    if (useGearCap && v.speed > gearMaxSpeed) {
      // 退檔超速或觸及該檔位極速：引擎壓縮煞車平滑把車速拉回檔位極速內
      const overspeedDecel = Math.max(rpmState.engineBrakeDecelMs2, 6.8);
      v.speed = Math.max(gearMaxSpeed, v.speed - overspeedDecel * dt);
    }

    if (handbrake) {
      v.speed *= driftDynamics.handbrakeSpeedKeepFactor;
    }
    if (v.kind !== 'boat' && Math.abs(v.driftAngle) > 0.08) {
      v.speed *= driftDynamics.driftSlipSpeedBleedMult;
    }

    v.speed = THREE.MathUtils.clamp(
      v.speed,
      -14,
      useGearCap ? Math.max(gearMaxSpeed, v.speed) : overallTopSpeed
    );

    const longAccelGs = THREE.MathUtils.clamp((v.speed - prevSpeedForPitch) / Math.max(0.008, dt) / 18, -1.0, 1.0);

    // 速度感應漸進式轉向曲線 + 反饋轉向輔助（Counter-Steer Assist）：打滑甩尾時保持可控外甩並提升救車容錯率
    const absSpeedNow = Math.max(absSpeedForCs, Math.abs(v.speed));
    const effectiveSteerInput = csAssist?.active
      ? THREE.MathUtils.clamp(steerInput + csAssist.compensationSteer, -1.1, 1.1)
      : steerInput;
    const highSpeedSteerDamp = v.kind === 'scooter' ? 0.52 + 0.48 * Math.exp(-absSpeedNow / 34) : 0.42 + 0.58 * Math.exp(-absSpeedNow / 42);
    const progressiveSteer = effectiveSteerInput * highSpeedSteerDamp;
    const frontWheelTarget = csAssist?.active
      ? csAssist.targetFrontWheelAngleRad * 0.6 + effectiveSteerInput * 0.42
      : progressiveSteer * 0.48;
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, frontWheelTarget, 12 * steerResp, dt);
    const speedFactor = THREE.MathUtils.clamp(absSpeedNow / 8.5, 0.22, 1.0);
    const dirSign = v.speed >= -0.2 ? 1 : -1;
    const gripTurnScale = 0.76 + Math.min(1.15, tireState.effectiveGrip * gripMult) * 0.24;
    if (absSpeedNow > 0.5) {
      v.yaw +=
        progressiveSteer *
        v.turnSpeed *
        steerResp *
        speedFactor *
        driftDynamics.driftYawBoost *
        gripTurnScale *
        (csAssist?.yawTurnAuthority ?? 1) *
        dirSign *
        dt;
    }

    v.driftAngularVel = driftDynamics.nextDriftAngularVel;
    v.driftAngle = driftDynamics.nextDriftAngleRad;

    const targetCsIntensity = csAssist?.active ? csAssist.intensity : 0;
    const targetCsComp = csAssist?.active ? csAssist.compensationSteer : 0;
    this.currentCounterSteerIntensity = THREE.MathUtils.damp(
      this.currentCounterSteerIntensity,
      targetCsIntensity,
      csAssist?.active ? 16 : 11,
      dt
    );
    this.currentCounterSteerComp = THREE.MathUtils.damp(
      this.currentCounterSteerComp,
      targetCsComp,
      csAssist?.active ? 16 : 11,
      dt
    );
    this.currentCounterSteerActive =
      Boolean(csAssist?.active) || this.currentCounterSteerIntensity > 0.04;
    this.currentDriftAngleDeg =
      v.kind === 'boat'
        ? 0
        : THREE.MathUtils.damp(
            this.currentDriftAngleDeg,
            THREE.MathUtils.radToDeg(v.driftAngle),
            14,
            dt
          );
    const moveYaw = v.yaw - v.driftAngle;
    const nextX = v.x + Math.sin(moveYaw) * v.speed * dt;
    const nextZ = v.z + Math.cos(moveYaw) * v.speed * dt;

    if (v.kind === 'boat') {
      if (this.collidesVehicleObbWithBuildings(nextX, nextZ, moveYaw, v.kind, v.y)) {
        const impact = Math.abs(v.speed);
        if (impact > 8) {
          this.shakeIntensity = Math.min(0.85, impact / 28);
          this.audio.playImpact(impact / 38);
          this.spawnParticles(v.x, v.y + 0.7, v.z, 6, 0xe0f2fe, 4);
        }
        v.speed = -v.speed * 0.3;
      } else if (!this.world.isWaterAt(nextX, nextZ)) {
        this.spawnParticles(nextX, 0.2, nextZ, 4, 0xe0f2fe, 4);
        v.speed = -v.speed * 0.25;
        this.showToast('船隻請航行於水域！靠近岸邊或碼頭按 F 可登岸');
      } else {
        v.x = THREE.MathUtils.clamp(nextX, WORLD_BOUNDS.minX + 40, WORLD_BOUNDS.maxX - 40);
        v.z = THREE.MathUtils.clamp(nextZ, WORLD_BOUNDS.minZ + 40, WORLD_BOUNDS.maxZ - 40);
      }

      const waveTime = this.world.waterUniforms.uTime.value;
      v.y = -0.35 + Math.sin(waveTime * 2.2) * 0.14;
      v.vy = 0;
      this.airborneTime = 0;
    } else {
      if (this.collidesVehicleObbWithBuildings(nextX, nextZ, moveYaw, v.kind, v.y)) {
        const impact = Math.abs(v.speed);
        // 允許沿單軸貼牆滑行，避免輕微擦牆卡死，同時精算牆面法線垂直接觸速度
        const slideXFree = !this.collidesVehicleObbWithBuildings(nextX, v.z, moveYaw, v.kind, v.y) && !this.world.isWaterAt(nextX, v.z);
        const slideZFree = !this.collidesVehicleObbWithBuildings(v.x, nextZ, moveYaw, v.kind, v.y) && !this.world.isWaterAt(v.x, nextZ);
        const velX = Math.sin(moveYaw) * v.speed;
        const velZ = Math.cos(moveYaw) * v.speed;
        let wallNx = 0;
        let wallNz = 0;
        if (slideXFree && Math.abs(nextX - v.x) > 0.01) {
          wallNz = nextZ > v.z ? -1 : 1;
        } else if (slideZFree && Math.abs(nextZ - v.z) > 0.01) {
          wallNx = nextX > v.x ? -1 : 1;
        } else if (impact > 0.05) {
          wallNx = -velX / impact;
          wallNz = -velZ / impact;
        } else {
          wallNz = -1;
        }
        const closingNormal = impact > 0.05 ? Math.abs(velX * wallNx + velZ * wallNz) : 0;
        const tangentialSpd = Math.sqrt(Math.max(0, impact * impact - closingNormal * closingNormal));
        const normalCos = impact > 0.1 ? Math.min(1, closingNormal / impact) : 1;
        const fwdDotWall = Math.sin(v.yaw) * -wallNx + Math.cos(v.yaw) * -wallNz;
        const impactZone: CrashImpactZone =
          fwdDotWall > 0.45 ? 'front' : fwdDotWall < -0.45 ? 'rear' : 'side';

        if (impact > 4.2) {
          if (useHandling) {
            const crashRes = this.applyRealisticVehicleCrashDamage(
              v,
              {
                closingSpeedNormalMs: closingNormal,
                tangentialSpeedMs: tangentialSpd,
                impactNormalCos: normalCos,
                targetKind: 'wall',
                impactZone,
              },
              v.x,
              v.y + 0.85,
              v.z
            );
            if (crashRes && crashRes.severity !== 'scrape') {
              const eff = crashRes.effectiveImpulseMs;
              this.shakeIntensity = Math.min(1.25, Math.max(this.shakeIntensity, eff / 24));
              if (eff >= 12) this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);
              this.audio.playImpact(Math.min(1.15, eff / 28));
              this.spawnParticles(v.x, v.y + 0.7, v.z, eff > 18 ? 10 : 6, 0xfbbf24, 5.5);
            } else if (impact > 8.5) {
              this.audio.playImpact(Math.min(0.45, impact / 45));
              this.spawnParticles(v.x, v.y + 0.65, v.z, 3, 0xfde68a, 3.2);
            }
            if (v.exploded) return 0;
          } else if (impact > 9) {
            this.shakeIntensity = Math.min(1.2, impact / 24);
            this.hitstopTimer = 0.04;
            this.audio.playImpact(impact / 30);
            this.spawnParticles(v.x, v.y + 0.7, v.z, 9, 0xfbbf24, 6);
          }
        }
        if (slideXFree && Math.abs(nextX - v.x) > 0.01) {
          v.x = THREE.MathUtils.clamp(nextX, WORLD_BOUNDS.minX + 40, WORLD_BOUNDS.maxX - 40);
          v.speed *= normalCos < 0.45 ? 0.84 : 0.68;
        } else if (slideZFree && Math.abs(nextZ - v.z) > 0.01) {
          v.z = THREE.MathUtils.clamp(nextZ, WORLD_BOUNDS.minZ + 40, WORLD_BOUNDS.maxZ - 40);
          v.speed *= normalCos < 0.45 ? 0.84 : 0.68;
        } else {
          v.speed = -v.speed * 0.35;
        }
      } else if (v.y < 0.8 && isOnFourLaneMedian(nextX, nextZ, 0.55)) {
        // Raised central median curb deflection / bump on 4-lane roads
        if (Math.abs(v.speed) > 20) {
          // High-speed hop over median with slight curb kick
          v.vy = Math.max(v.vy, 2.4);
          v.speed *= 0.86;
          v.x = THREE.MathUtils.clamp(nextX, WORLD_BOUNDS.minX + 40, WORLD_BOUNDS.maxX - 40);
          v.z = THREE.MathUtils.clamp(nextZ, WORLD_BOUNDS.minZ + 40, WORLD_BOUNDS.maxZ - 40);
        } else {
          v.speed *= 0.65;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
        }
      } else if (this.world.isWaterAt(nextX, nextZ)) {
        this.spawnParticles(nextX, 0.2, nextZ, 6, 0x7dd3fc, 5);
        v.speed = -v.speed * 0.4;
        this.showToast('前方海域與港道，請沿跨港橋樑或防波堤行駛！');
      } else {
        v.x = THREE.MathUtils.clamp(nextX, WORLD_BOUNDS.minX + 40, WORLD_BOUNDS.maxX - 40);
        v.z = THREE.MathUtils.clamp(nextZ, WORLD_BOUNDS.minZ + 40, WORLD_BOUNDS.maxZ - 40);
      }

      const groundY = this.world.groundHeightAt(v.x, v.z, v.y);
      const prevGroundY = this.world.groundHeightAt(
        v.x - Math.sin(v.yaw) * 0.5,
        v.z - Math.cos(v.yaw) * 0.5,
        v.y
      );
      if (v.y <= groundY + 0.08 && groundY > prevGroundY + 0.04 && v.speed > 18) {
        v.vy = Math.max(v.vy, v.speed * 0.28);
      }

      v.vy -= 22 * dt;
      v.y += v.vy * dt;
      if (v.y <= groundY) {
        if (this.airborneTime > 0.65) {
          const bonus = Math.round(this.airborneTime * 320);
          this.cash += bonus;
          this.audio.playPickup();
          this.showToast(`特技飛車落地！獎勵 +$${bonus}`);
          if (this.mission.active && this.mission.id === 'high_heel_stunt') {
            this.completeMission(1500, '高跟鞋飛車挑戰完成！');
          }
        }
        this.airborneTime = 0;
        v.y = groundY;
        v.vy = 0;
      } else {
        this.airborneTime += dt;
      }

      if (Math.abs(v.speed) > 0.8) {
        const kd = this.world.checkVehicleKnockdown(
          v.x,
          v.y,
          v.z,
          v.radius,
          Math.sin(v.yaw) * v.speed,
          Math.cos(v.yaw) * v.speed
        );
        if (kd.hits > 0) {
          const impact = Math.abs(v.speed);
          this.audio.playImpact(Math.min(1, Math.max(0.28, impact / 22)));
          this.spawnParticles(
            v.x + Math.sin(v.yaw) * 1.4,
            v.y + 0.85,
            v.z + Math.cos(v.yaw) * 1.4,
            7,
            0xfbbf24,
            5.5
          );
          this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.55, impact / 34));
          const propMassKg = kd.highSpeedSignalBreak ? 165 : 95;
          const selfMassKg = getVehicleMassKg(v.kind);
          const propSlowRatio = Math.max(0.76, 1 - (propMassKg / (selfMassKg + propMassKg)) * 0.55);
          v.speed *= propSlowRatio;
          if (useHandling) {
            const propCrash = computeRealisticCrashDamage({
              currentDamage: v.damage ?? 0,
              vehicleKind: v.kind,
              closingSpeedNormalMs: impact,
              impactNormalCos: 0.72,
              targetKind: 'prop',
              otherMassKg: propMassKg,
              impactZone: v.speed >= 0 ? 'front' : 'rear',
            });
            v.damage = propCrash.nextDamage;
          }
          if (kd.extinguishedLamp) {
            this.streetLightAccum = 0.2;
          }
          if (kd.highSpeedSignalBreak) {
            this.spawnParticles(
              v.x + Math.sin(v.yaw) * 1.6,
              v.y + 2.0,
              v.z + Math.cos(v.yaw) * 1.6,
              12,
              0xfef08a,
              7.5
            );
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);
            this.hitstopTimer = 0.04;
            this.showToast('時速破 100 km/h 撞斷紅綠燈連桿！燈箱與燈罩散落一地');
          }
        }
      }
    }

    this.playerX = v.x;
    this.playerY = v.y;
    this.playerZ = v.z;
    this.playerYaw = v.yaw;

    v.visual.root.position.set(v.x, v.y, v.z);
    v.visual.root.rotation.y = v.yaw;
    const damageTilt = useHandling && (v.damage ?? 0) > 0.25 ? (v.damage ?? 0) * 0.045 : 0;
    const rollScale = prof?.bodyRollScale ?? 1;
    const pitchScale = prof?.pitchDiveScale ?? 1;
    v.visual.bodyPivot.rotation.z = THREE.MathUtils.damp(
      v.visual.bodyPivot.rotation.z,
      steerInput *
        (Math.abs(v.speed) / v.maxSpeed) *
        (v.kind === 'scooter' ? 0.22 : v.kind === 'boat' ? 0.16 : 0.068) *
        rollScale +
        damageTilt +
        startupEnv.torqueRollKick,
      10,
      dt
    );
    v.visual.bodyPivot.rotation.x = THREE.MathUtils.damp(
      v.visual.bodyPivot.rotation.x,
      ((v.kind === 'boat'
        ? effectiveThrottle
          ? -0.055
          : brake
            ? 0.035
            : 0
        : -longAccelGs * 0.036 +
          (effectiveThrottle ? -0.012 : brake ? 0.018 : 0)) +
        rpmState.shiftPitchImpulse) *
        pitchScale,
      11,
      dt
    );

    // 車損高時引擎蓋冒黑煙 + 重度受損起火燃燒最終引爆
    if (useHandling && (v.damage ?? 0) > 0.38 && v.kind !== 'boat' && !v.exploded) {
      v.smokeAccum = (v.smokeAccum ?? 0) + dt;
      const isBurning = v.damage > 0.74;
      const smokeInterval = isBurning ? 0.09 : v.damage > 0.6 ? 0.18 : 0.32;
      if (v.smokeAccum >= smokeInterval) {
        v.smokeAccum = 0;
        const hoodX = v.x + Math.sin(v.yaw) * 1.45;
        const hoodY = v.y + 1.0;
        const hoodZ = v.z + Math.cos(v.yaw) * 1.45;
        this.spawnParticles(hoodX, hoodY, hoodZ, 1, isBurning ? 0x18181b : 0x64748b, 2.4);
        if (isBurning) {
          this.allocParticleSlot(
            hoodX + (Math.random() - 0.5) * 0.3,
            hoodY + 0.08,
            hoodZ + (Math.random() - 0.5) * 0.3,
            (Math.random() - 0.5) * 1.4,
            2.2 + Math.random() * 1.8,
            (Math.random() - 0.5) * 1.4,
            -1.2,
            0.35 + Math.random() * 0.25,
            0.42,
            1.1,
            Math.random() < 0.5 ? 0xf97316 : 0xfacc15
          );
        }
      }
      if (isBurning) {
        v.damage = Math.min(1, v.damage + dt * 0.055);
        if (v.damage >= 1) {
          this.explodeVehicle(v);
          return 0;
        }
      }
    }

    v.visual.taillightMat.emissiveIntensity = brake || handbrake ? 2.6 : 0.85;
    const rainLampActive = Math.max(this.weather.levels.rain, this.weather.levels.storm) > 0.22;
    v.visual.headlightMat.emissiveIntensity =
      this.timeOfDay === 'night' || rainLampActive ? 2.5 : 0.85;

    for (let wi = 0; wi < v.visual.wheels.length; wi++) {
      const wRadius = v.visual.wheelDims[wi]?.radius ?? 0.36;
      v.visual.wheels[wi].rotation.x += (v.speed * dt) / wRadius;
    }
    v.visual.frontSteerPivots.forEach((p) => {
      p.rotation.y = v.steerAngle;
    });

    if (v.visual.steeringWheel) {
      const steerVibAmp =
        (startupEnv.active ? startupEnv.vibrationIntensity * 0.032 : 0) +
        (!stalledNow && effectiveRpm > 0.68 ? (effectiveRpm - 0.68) * 0.02 : 0);
      const steerVib = steerVibAmp * Math.sin(this.engineElapsedSec * 58);
      const csWheelFeedback = csAssist?.active ? csAssist.wheelVisualFeedbackRad : 0;
      if (v.kind === 'scooter') {
        v.visual.steeringWheel.rotation.y = v.steerAngle * 0.88 + csWheelFeedback * 0.35 + steerVib * 0.35;
      } else {
        v.visual.steeringWheel.rotation.z = -(v.steerAngle * 2.2 + csWheelFeedback * 0.85) + steerVib;
      }
    }
    if (v.visual.tachNeedleMesh) {
      const needleFlutter = startupEnv.active
        ? Math.sin(this.engineElapsedSec * 52) * 0.028 * startupEnv.vibrationIntensity
        : 0;
      const clampedTach = THREE.MathUtils.clamp(effectiveRpm + needleFlutter, 0, 1.04);
      v.visual.tachNeedleMesh.rotation.z = THREE.MathUtils.lerp(2.25, -2.15, clampedTach);
    }
    if (v.visual.speedNeedleMesh) {
      const speedKmhNorm = THREE.MathUtils.clamp((Math.abs(v.speed) * 3.8) / 240, 0, 1);
      v.visual.speedNeedleMesh.rotation.z = THREE.MathUtils.lerp(2.25, -2.15, speedKmhNorm);
    }
    if (v.visual.gearShifterMesh) {
      const targetShiftTilt =
        v.speed < -0.5 ? -0.26 : rpmState.gear % 2 === 1 ? -0.14 : 0.16;
      v.visual.gearShifterMesh.rotation.x = THREE.MathUtils.damp(
        v.visual.gearShifterMesh.rotation.x,
        targetShiftTilt,
        14,
        dt
      );
    }
    if (!inCockpitView) {
      applyHumanPose(
        this.playerVisual,
        v.kind === 'scooter' ? 'drive_scooter' : 'drive_car',
        0,
        v.steerAngle
      );
    }

    const drifting =
      (handbrake ||
        Math.abs(steerInput) > 0.7 ||
        (tireState.effectiveGrip < 0.82 && Math.abs(v.driftAngle) > 0.05) ||
        this.currentTireSlip > 0.2) &&
      Math.abs(v.speed) > 8.5;

    // 偵測到輪胎打滑時觸發螢幕輕微震動
    if (v.kind !== 'boat' && this.currentTireSlip > 0.14 && Math.abs(v.speed) > 3.5) {
      const slipShake = Math.min(
        0.16,
        0.025 + this.currentTireSlip * 0.105 * Math.min(1, Math.abs(v.speed) / 20)
      );
      this.shakeIntensity = Math.max(this.shakeIntensity, slipShake);
    }

    if (v.kind === 'boat' && Math.abs(v.speed) > 4) {
      if (Math.random() < 0.72) {
        this.spawnParticles(
          v.x - Math.sin(v.yaw) * 2.9,
          0.15,
          v.z - Math.cos(v.yaw) * 2.9,
          1,
          0xe0f2fe,
          3.4
        );
      }
    } else if (drifting || (surface === 'sand' && Math.abs(v.speed) > 9 && Math.random() < 0.6)) {
      this.spawnParticles(
        v.x - Math.sin(v.yaw) * 1.5,
        v.y + 0.24,
        v.z - Math.cos(v.yaw) * 1.5,
        1,
        tireState.dustColorHex,
        surface === 'sand' ? 2.8 : 2.2
      );
    } else if (
      this.gtaFlags.visualAtmosphere &&
      this.weather.levels.wetness > 0.35 &&
      Math.abs(v.speed) > 14 &&
      Math.random() < 0.55
    ) {
      // 雨天輪胎水花
      this.spawnParticles(
        v.x - Math.sin(v.yaw) * 1.6,
        v.y + 0.22,
        v.z - Math.cos(v.yaw) * 1.6,
        1,
        0xcbd5e1,
        2.1
      );
    }
    if (useNitro && throttle) {
      this.spawnParticles(
        v.x - Math.sin(v.yaw) * 2.1,
        v.y + 0.35,
        v.z - Math.cos(v.yaw) * 2.1,
        1,
        0x38bdf8,
        3.5
      );
    }

    if (throttle && !this.isDraggingCam) {
      this.camYawOffset = THREE.MathUtils.damp(this.camYawOffset, 0, 3.2, dt);
    }

    return Math.max(drifting ? Math.min(1, Math.abs(v.speed) / 28) : 0, this.currentTireSlip);
  }

  private clearRoadblocks(): void {
    for (let i = 0; i < this.roadblockMeshes.length; i++) {
      this.scene.remove(this.roadblockMeshes[i].group);
    }
    this.roadblockMeshes.length = 0;
  }

  private ensurePoliceHeli(): void {
    if (this.policeHeliGroup) return;
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.4 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.3 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 4.4), bodyMat);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 1.6), glassMat);
    cabin.position.set(0, 0.1, 1.5);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.35, 3.2), stripeMat);
    stripe.position.set(0, -0.1, -0.2);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 3.6), bodyMat);
    tail.position.set(0, 0.2, -3.7);

    const rotor = new THREE.Group();
    rotor.position.set(0, 1.05, 0.2);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.08, 0.28), bladeMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 8.6), bladeMat);
    rotor.add(b1, b2);

    const spot = new THREE.SpotLight(0xe0f2fe, 0, 90, Math.PI / 7, 0.45, 1.2);
    spot.position.set(0, -0.8, 1.0);
    g.add(body, cabin, stripe, tail, rotor, spot, spot.target);
    g.visible = false;
    this.scene.add(g);

    this.policeHeliGroup = g;
    this.policeHeliRotor = rotor;
    this.policeHeliSpot = spot;
  }

  private updateRoadblocksAndHelicopter(
    dt: number,
    px: number,
    py: number,
    pz: number,
    deployRoadblocks: boolean,
    deployHelicopter: boolean
  ): void {
    // 路障（通緝 3★ 以上）
    if (!deployRoadblocks) {
      if (this.roadblockMeshes.length > 0) this.clearRoadblocks();
    } else {
      this.roadblockNextSpawnCooldown = Math.max(0, this.roadblockNextSpawnCooldown - dt);
      for (let i = this.roadblockMeshes.length - 1; i >= 0; i--) {
        const rb = this.roadblockMeshes[i];
        const dist = Math.hypot(rb.x - px, rb.z - pz);
        if (dist > 260) {
          this.scene.remove(rb.group);
          this.roadblockMeshes.splice(i, 1);
          continue;
        }
        if (this.currentVehicle) {
          const cv = this.currentVehicle;
          const cvExt = getVehicleHalfExtents(cv.kind);
          const rbHit = checkVehicleObbOverlap(
            cv.x,
            cv.z,
            cv.yaw,
            cvExt.halfW,
            cvExt.halfL,
            rb.x,
            rb.z,
            rb.group.rotation.y,
            3.65,
            0.55,
            this.scratchObbHit
          );
          if (rbHit.hit && Math.abs(cv.y - rb.group.position.y) < 3.0) {
            cv.x += rbHit.nx * rbHit.overlap * 0.85;
            cv.z += rbHit.nz * rbHit.overlap * 0.85;
            const impact = Math.abs(cv.speed);
            if (impact > 6) {
              this.audio.playImpact(Math.min(1, impact / 24));
              this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.9, impact / 26));
              this.spawnParticles(rb.x, rb.group.position.y + 1.1, rb.z, 8, 0xf59e0b, 6);
              if (this.gtaFlags.vehicleHandling && impact > 16.0) {
                this.applyVehicleCrashDamage(cv, impact, rb.x, rb.group.position.y + 1.0, rb.z, 0.28);
              }
            }
            if (!cv.exploded) cv.speed = -cv.speed * 0.35;
          }
        }
      }
      if (this.roadblockMeshes.length < 2 && this.roadblockNextSpawnCooldown <= 0 && this.phase === 'playing') {
        this.roadblockNextSpawnCooldown = 7;
        const yaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;
        const rx = px + Math.sin(yaw) * 105;
        const rz = pz + Math.cos(yaw) * 105;
        const ry = this.world.groundHeightAt(rx, rz, py);
        if (!this.world.isWaterAt(rx, rz) && !this.collidesWithBuildings(rx, rz, 3.0, ry)) {
          if (!this.roadblockConcreteGeo) this.roadblockConcreteGeo = new THREE.BoxGeometry(3.2, 1.05, 0.8);
          if (!this.roadblockBeaconGeo) this.roadblockBeaconGeo = new THREE.BoxGeometry(0.45, 0.25, 0.45);
          if (!this.roadblockConcreteMat) {
            this.roadblockConcreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
          }
          if (!this.roadblockStripeMat) {
            this.roadblockStripeMat = new THREE.MeshStandardMaterial({
              color: 0xf59e0b,
              emissive: 0xf59e0b,
              emissiveIntensity: 0.65,
            });
          }
          const grp = new THREE.Group();
          for (let k = -1; k <= 1; k += 2) {
            const blk = new THREE.Mesh(this.roadblockConcreteGeo, this.roadblockConcreteMat);
            blk.position.set(k * 2.1, 0.52, 0);
            const beacon = new THREE.Mesh(this.roadblockBeaconGeo, this.roadblockStripeMat);
            beacon.position.set(k * 2.1, 1.18, 0);
            grp.add(blk, beacon);
          }
          grp.position.set(rx, ry, rz);
          grp.rotation.y = yaw;
          this.scene.add(grp);
          this.roadblockMeshes.push({ group: grp, x: rx, z: rz, radius: 3.1 });
          this.showToast('警方已在前方道路架設水泥路障攔檢！');
        }
      }
    }

    // 警用直升機（通緝 4★ 以上）
    if (deployHelicopter && this.phase === 'playing') {
      this.ensurePoliceHeli();
      if (this.policeHeliGroup && this.policeHeliRotor && this.policeHeliSpot) {
        this.policeHeliGroup.visible = true;
        this.policeHeliAngle += dt * 0.55;
        const hx = px + Math.cos(this.policeHeliAngle) * 34;
        const hz = pz + Math.sin(this.policeHeliAngle) * 34;
        const hy = py + 32;
        this.policeHeliPos.set(hx, hy, hz);
        this.policeHeliGroup.position.copy(this.policeHeliPos);
        this.policeHeliGroup.rotation.y = Math.atan2(px - hx, pz - hz);
        this.policeHeliRotor.rotation.y += dt * 26;
        this.policeHeliSpot.intensity = this.timeOfDay === 'night' ? 9.5 : 3.5;
        this.policeHeliSpot.target.position.set(0, -32, 34);
      }
    } else if (this.policeHeliGroup) {
      this.policeHeliGroup.visible = false;
      if (this.policeHeliSpot) this.policeHeliSpot.intensity = 0;
    }
  }

  private updateTrafficAndPolice(dt: number): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    if (!this.gtaFlags.wantedPolice) {
      this.wantedLevel = 0;
      this.wantedCooldown = 0;
      this.policeThreat = 0;
      this.policeInSight = false;
      this.policeSearchMode = 'idle';
      this.policeActiveUnits = 0;
      this.policeAlertToastMode = 'idle';
      this.policeBustTimer = 0;
      if (this.roadblockMeshes.length > 0) this.clearRoadblocks();
      if (this.policeHeliGroup) this.policeHeliGroup.visible = false;
      if (this.policeHeliSpot) this.policeHeliSpot.intensity = 0;
    }

    const wantedPlan = computeWantedResponsePlan(this.gtaFlags.wantedPolice ? this.wantedLevel : 0);
    let activePoliceCount = 0;
    let anyUnitInSight = false;
    if (wantedPlan.wantedLevel > 0) {
      for (let k = 0; k < this.vehicles.length; k++) {
        const pv = this.vehicles[k];
        if (pv.isPolice && !pv.occupiedByPlayer && !pv.exploded) {
          activePoliceCount++;
          const dPv = Math.hypot(pv.x - px, pv.z - pz);
          if (dPv < 135 && this.hasPoliceLineOfSight(pv.x, pv.z, pv.y, px, pz, py)) {
            anyUnitInSight = true;
          }
        }
      }
      for (let oi = 0; oi < this.policeOfficers.length; oi++) {
        const off = this.policeOfficers[oi];
        if (!off.alive) continue;
        const dOff = Math.hypot(off.x - px, off.z - pz);
        if (dOff < 78 && this.hasPoliceLineOfSight(off.x, off.z, off.y, px, pz, py)) {
          anyUnitInSight = true;
        }
      }
      if (wantedPlan.deployHelicopter && this.policeHeliGroup?.visible) {
        const dHeli = Math.hypot(this.policeHeliPos.x - px, this.policeHeliPos.z - pz);
        if (dHeli < 70 && !this.getCurrentInteriorZone(px, py, pz)) {
          anyUnitInSight = true;
        }
      }

      if (anyUnitInSight) {
        this.lastKnownPlayerX = px;
        this.lastKnownPlayerZ = pz;
      }
      this.policeInSight = anyUnitInSight;
      this.policeActiveUnits = activePoliceCount;
      this.policeSearchPhase += dt * 0.42;

      this.policeSpawnTimer -= dt;
      if (activePoliceCount < wantedPlan.maxCruisers && this.policeSpawnTimer <= 0) {
        this.policeSpawnTimer = 4.8;
        const spawnX = 1056; // 台17線濱海公路
        const spawnZ = THREE.MathUtils.clamp(
          this.playerZ + (this.playerZ > 0 ? -110 : 110),
          WORLD_BOUNDS.minZ + 200,
          WORLD_BOUNDS.maxZ - 200
        );
        this.spawnPoliceCruiser(spawnX, spawnZ, 0, false);
      }
    } else {
      this.policeInSight = false;
      this.policeActiveUnits = 0;
    }

    this.updateRoadblocksAndHelicopter(
      dt,
      px,
      py,
      pz,
      wantedPlan.deployRoadblocks,
      wantedPlan.deployHelicopter
    );

    const maxTier = this.platform === 'desktop' ? 2 : this.platform === 'tablet' ? 1 : 0;
    const baseVisDist = this.platform === 'desktop' ? 380 : this.platform === 'tablet' ? 280 : 210;
    const visDist = baseVisDist * this.visRangeScale;
    const district = this.world.getDistrictAt(px, pz, py);
    const densityMult = computeTrafficDensityMultiplier(this.worldHour, district, this.weather.state);
    const activeTrafficCap = Math.max(16, Math.round(96 * densityMult));
    const playerSpeedAbs = this.currentVehicle ? Math.abs(this.currentVehicle.speed) : 0;

    this.aiFrameCounter = (this.aiFrameCounter + 1) & 1023;
    const nightCaution =
      this.timeOfDay === 'night' || isNightTrafficCautionHour(this.worldHour);
    const activeFrameBucket = this.aiFrameCounter & 3;
    this.closestPoliceDist = 999;
    let movingNpcCount = 0;
    let cruiserSearchIdx = 0;

    for (const v of this.vehicles) {
      if (v.occupiedByPlayer) continue;
      if (v.exploded) {
        v.speed = 0;
        if (v.wreckBurnTimer && v.wreckBurnTimer > 0) {
          v.wreckBurnTimer = Math.max(0, v.wreckBurnTimer - dt);
          v.smokeAccum = (v.smokeAccum ?? 0) + dt;
          if (v.smokeAccum >= 0.22 && Math.hypot(v.x - px, v.z - pz) < 160) {
            v.smokeAccum = 0;
            this.allocParticleSlot(
              v.x + (Math.random() - 0.5) * 0.9,
              v.y + 0.95,
              v.z + (Math.random() - 0.5) * 0.9,
              (Math.random() - 0.5) * 1.1,
              2.6 + Math.random() * 1.5,
              (Math.random() - 0.5) * 1.1,
              -0.4,
              1.1,
              0.9,
              3.2,
              0x18181b
            );
          }
        }
        v.visual.root.visible = Math.hypot(v.x - px, v.z - pz) <= visDist;
        continue;
      }
      if (!v.isPolice && v.tierRank > maxTier) {
        v.visual.root.visible = false;
        continue;
      }

      if (!v.isPolice && !this.gtaFlags.trafficAi) {
        v.visual.root.visible = false;
        continue;
      }

      if (!v.isPolice && !v.isParkedLocked && !v.driverRemoved) {
        if (movingNpcCount >= activeTrafficCap) {
          v.visual.root.visible = false;
          continue;
        }
        movingNpcCount++;
      }

      if (v.isPolice) {
        v.flashTimer += dt * 11;
        const redOn = Math.sin(v.flashTimer) > 0;
        if (v.visual.lightbarRed && v.visual.lightbarBlue) {
          if (wantedPlan.wantedLevel > 0) {
            v.visual.lightbarRed.emissiveIntensity = redOn ? 3.0 : 0.15;
            v.visual.lightbarBlue.emissiveIntensity = redOn ? 0.15 : 3.0;
          } else {
            v.visual.lightbarRed.emissiveIntensity = 0.25;
            v.visual.lightbarBlue.emissiveIntensity = 0.25;
          }
        }

        if (wantedPlan.wantedLevel > 0) {
          const directDist = Math.hypot(px - v.x, pz - v.z);
          // 警匪搜尋演算法：目擊玩家時直接追擊；脫離視線後轉向最後目擊座標與環形搜索點巡邏
          let goalX = px;
          let goalZ = pz;
          let targetCruiseSpeed = directDist > 6 ? 26 + wantedPlan.wantedLevel * 2.6 : 8;
          if (!this.policeInSight) {
            const sweepAngle = this.policeSearchPhase + cruiserSearchIdx * 2.094;
            const sweepRadius = 18 + (cruiserSearchIdx % 3) * 16;
            goalX = this.lastKnownPlayerX + Math.cos(sweepAngle) * sweepRadius;
            goalZ = this.lastKnownPlayerZ + Math.sin(sweepAngle) * sweepRadius;
            targetCruiseSpeed = 16 + wantedPlan.wantedLevel * 1.4;
          }
          cruiserSearchIdx++;

          const dx = goalX - v.x;
          const dz = goalZ - v.z;
          let targetYaw = Math.atan2(dx, dz);

          // 雙前瞻障礙感測（提前繞過建築牆角、護欄與水域，避免警車卡牆）
          const probeDistNear = 7.5;
          const probeDistFar = 13.5;
          const fX = v.x + Math.sin(v.yaw) * probeDistNear;
          const fZ = v.z + Math.cos(v.yaw) * probeDistNear;
          const fBlocked =
            this.collidesVehicleObbWithBuildings(fX, fZ, v.yaw, v.kind, v.y) ||
            this.world.isWaterAt(fX, fZ);
          if (fBlocked) {
            const leftYaw = v.yaw - 0.52;
            const rightYaw = v.yaw + 0.52;
            const lx1 = v.x + Math.sin(leftYaw) * probeDistNear;
            const lz1 = v.z + Math.cos(leftYaw) * probeDistNear;
            const lx2 = v.x + Math.sin(leftYaw) * probeDistFar;
            const lz2 = v.z + Math.cos(leftYaw) * probeDistFar;
            const rx1 = v.x + Math.sin(rightYaw) * probeDistNear;
            const rz1 = v.z + Math.cos(rightYaw) * probeDistNear;
            const rx2 = v.x + Math.sin(rightYaw) * probeDistFar;
            const rz2 = v.z + Math.cos(rightYaw) * probeDistFar;
            const leftBlocked =
              this.collidesVehicleObbWithBuildings(lx1, lz1, leftYaw, v.kind, v.y) ||
              this.collidesVehicleObbWithBuildings(lx2, lz2, leftYaw, v.kind, v.y) ||
              this.world.isWaterAt(lx1, lz1);
            const rightBlocked =
              this.collidesVehicleObbWithBuildings(rx1, rz1, rightYaw, v.kind, v.y) ||
              this.collidesVehicleObbWithBuildings(rx2, rz2, rightYaw, v.kind, v.y) ||
              this.world.isWaterAt(rx1, rz1);
            if (!leftBlocked && rightBlocked) {
              targetYaw = v.yaw - 0.85;
            } else if (!rightBlocked && leftBlocked) {
              targetYaw = v.yaw + 0.85;
            } else {
              targetYaw = v.yaw + (v.id % 2 === 0 ? 1.15 : -1.15);
            }
            targetCruiseSpeed = Math.min(targetCruiseSpeed, 14.5);
          }

          let diff = targetYaw - v.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;

          const yawStep = THREE.MathUtils.clamp(
            diff,
            -2.65 * wantedPlan.pursuitAggression * dt,
            2.65 * wantedPlan.pursuitAggression * dt
          );
          v.yaw += yawStep;
          v.steerAngle = THREE.MathUtils.clamp(diff * 0.45, -0.45, 0.45);
          v.speed = THREE.MathUtils.damp(v.speed, targetCruiseSpeed, 3.2, dt);

          const svx = Math.sin(v.yaw) * v.speed;
          const svz = Math.cos(v.yaw) * v.speed;
          if (directDist < this.closestPoliceDist) {
            this.closestPoliceDist = directDist;
            this.closestPoliceX = v.x;
            this.closestPoliceZ = v.z;
            this.closestPoliceVx = svx;
            this.closestPoliceVz = svz;
          }

          const nx = v.x + svx * dt;
          const nz = v.z + svz * dt;
          if (!this.collidesVehicleObbWithBuildings(nx, nz, v.yaw, v.kind, v.y) && !this.world.isWaterAt(nx, nz)) {
            v.x = nx;
            v.z = nz;
            this.world.checkVehicleKnockdown(v.x, v.y, v.z, v.radius, svx, svz);
          } else {
            // 若仍遇阻，沿開放側平滑倒退轉向脫困
            v.yaw += (v.id % 2 === 0 ? 1.75 : -1.75) * dt;
            v.speed = Math.max(4, v.speed * 0.72);
          }
        }
      } else if (!v.isParkedLocked && !v.driverRemoved) {
        const isHwy61 = v.aiAxis === 'z' && v.aiBaseRoute === HWY61_X;
        const cruiseSpeed = v.aiCruiseSpeed ?? (isHwy61 ? 26 : 14);
        const laneHalf = isHwy61 ? 7.0 : Math.abs(v.aiLaneCoord - v.aiBaseRoute);
        const farOffscreenAi =
          this.phase === 'playing' &&
          !v.aiTurnArc &&
          (Math.abs(v.x - px) > visDist + 48 || Math.abs(v.z - pz) > visDist + 48);
        if (farOffscreenAi) {
          if ((v.id & 3) !== activeFrameBucket) {
            v.visual.root.visible = false;
            continue;
          }
          const stepDt = dt * 4;
          v.aiTurnCooldown = Math.max(0, (v.aiTurnCooldown ?? 0) - stepDt);
          v.speed = THREE.MathUtils.damp(v.speed, cruiseSpeed, 2.2, stepDt);
          if (v.speed > 0.05) {
            if (v.aiAxis === 'z') {
              v.z += v.aiDir * v.speed * stepDt;
              if (v.z > v.aiRouteMax) {
                v.aiDir = -1;
                v.yaw = Math.PI;
                v.x = v.aiBaseRoute + laneHalf;
                v.aiLaneCoord = v.x;
              } else if (v.z < v.aiRouteMin) {
                v.aiDir = 1;
                v.yaw = 0;
                v.x = v.aiBaseRoute - laneHalf;
                v.aiLaneCoord = v.x;
              }
            } else {
              v.x += v.aiDir * v.speed * stepDt;
              if (v.x > v.aiRouteMax) {
                v.aiDir = -1;
                v.yaw = -Math.PI / 2;
                v.z = v.aiBaseRoute - laneHalf;
                v.aiLaneCoord = v.z;
              } else if (v.x < v.aiRouteMin) {
                v.aiDir = 1;
                v.yaw = Math.PI / 2;
                v.z = v.aiBaseRoute + laneHalf;
                v.aiLaneCoord = v.z;
              }
            }
          }
          v.visual.root.visible = false;
          continue;
        }
        v.aiTurnCooldown = Math.max(0, (v.aiTurnCooldown ?? 0) - dt);

        let signalSpeedLimit = cruiseSpeed;
        let turnedAtSignal = false;
        if (v.aiTurnArc) {
          const arc = v.aiTurnArc;
          const cornerSpeed = Math.max(6.2, Math.min(cruiseSpeed * 0.72, 11.5));
          v.speed = THREE.MathUtils.damp(v.speed, cornerSpeed, 4.0, dt);
          arc.t = Math.min(1, arc.t + (v.speed * dt) / Math.max(5.0, arc.arcLen));
          const u = 1 - arc.t;
          const bx = u * u * arc.fromX + 2 * u * arc.t * arc.ctrlX + arc.t * arc.t * arc.toX;
          const bz = u * u * arc.fromZ + 2 * u * arc.t * arc.ctrlZ + arc.t * arc.t * arc.toZ;
          const dxdt = 2 * u * (arc.ctrlX - arc.fromX) + 2 * arc.t * (arc.toX - arc.ctrlX);
          const tanZ = 2 * u * (arc.ctrlZ - arc.fromZ) + 2 * arc.t * (arc.toZ - arc.ctrlZ);
          v.x = bx;
          v.z = bz;
          if (Math.hypot(dxdt, tanZ) > 0.05) {
            v.yaw = Math.atan2(dxdt, tanZ);
          }
          v.steerAngle = arc.steerAngle * Math.sin(arc.t * Math.PI);
          v.aiBraking = false;
          if (arc.t >= 1) {
            v.aiAxis = arc.nextAxis;
            v.aiDir = arc.nextDir;
            v.aiBaseRoute = arc.nextBaseRoute;
            v.aiRouteMin = arc.nextRouteMin;
            v.aiRouteMax = arc.nextRouteMax;
            v.aiLanes = arc.nextLanes;
            v.aiLaneOffset = 0;
            v.aiLaneCoord = arc.nextLaneCoord;
            v.x = arc.toX;
            v.z = arc.toZ;
            v.yaw =
              arc.nextAxis === 'z'
                ? arc.nextDir > 0
                  ? 0
                  : Math.PI
                : arc.nextDir > 0
                  ? Math.PI / 2
                  : -Math.PI / 2;
            v.steerAngle = 0;
            v.aiTurnArc = undefined;
          }
          turnedAtSignal = true;
        }

        // Taiwan 48-second traffic signal compliance, night sleep mode (trunk flashing red -> branch flashing yellow), & smooth corner turning
        const startSmoothTurn = (
          crossSpan: (typeof ROAD_SPANS)[number],
          interX: number,
          interZ: number,
          fromAxis: 'x' | 'z',
          nextDir: 1 | -1
        ) => {
          const nextAxis: 'x' | 'z' = fromAxis === 'z' ? 'x' : 'z';
          const nextLane = crossSpan.lanes === 4 ? 3.6 : v.kind === 'scooter' ? 4.35 : 3.2;
          const nextLaneCoord =
            nextAxis === 'x' ? crossSpan.coord + nextDir * nextLane : crossSpan.coord - nextDir * nextLane;
          let ctrlX = v.x;
          let ctrlZ = v.z;
          let toX = v.x;
          let toZ = v.z;
          if (fromAxis === 'z') {
            ctrlX = v.x;
            ctrlZ =
              v.aiDir > 0
                ? Math.max(v.z + 2.5, nextLaneCoord)
                : Math.min(v.z - 2.5, nextLaneCoord);
            toX = interX + nextDir * 9.5;
            toZ = nextLaneCoord;
          } else {
            ctrlX =
              v.aiDir > 0
                ? Math.max(v.x + 2.5, nextLaneCoord)
                : Math.min(v.x - 2.5, nextLaneCoord);
            ctrlZ = v.z;
            toX = nextLaneCoord;
            toZ = interZ + nextDir * 9.5;
          }
          const arcLen =
            Math.hypot(ctrlX - v.x, ctrlZ - v.z) + Math.hypot(toX - ctrlX, toZ - ctrlZ);
          const targetYaw =
            nextAxis === 'z' ? (nextDir > 0 ? 0 : Math.PI) : nextDir > 0 ? Math.PI / 2 : -Math.PI / 2;
          let yawDiff = targetYaw - v.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          v.aiTurnArc = {
            fromX: v.x,
            fromZ: v.z,
            ctrlX,
            ctrlZ,
            toX,
            toZ,
            nextAxis,
            nextDir,
            nextBaseRoute: crossSpan.coord,
            nextRouteMin: crossSpan.min + 12,
            nextRouteMax: crossSpan.max - 12,
            nextLanes: crossSpan.lanes,
            nextLaneCoord,
            t: 0,
            arcLen: Math.max(7.5, arcLen),
            steerAngle: Math.sign(yawDiff) * 0.42,
          };
          v.aiTurnCooldown = 10 + (v.id % 6);
          turnedAtSignal = true;
        };

        if (!turnedAtSignal && !isHwy61 && v.y < 3.0) {
          for (let ii = 0; ii < this.signalIntersections.length; ii++) {
            const inter = this.signalIntersections[ii];
            if (Math.abs(v.x - inter.x) > 42 || Math.abs(v.z - inter.z) > 42) continue;
            if (v.aiAxis === 'z' && Math.abs(v.aiBaseRoute - inter.x) < 2.0) {
              const stopLineZ = inter.z - v.aiDir * (inter.d * 0.5 + 3.6);
              const distToStop = (stopLineZ - v.z) * v.aiDir;
              if (distToStop > -5.5 && distToStop < 20) {
                const mode = getIntersectionAxisSignalMode(inter, 'ns');
                const sig = evaluateTrafficSignal(ii, 'ns', mode, this.signalTime, nightCaution);
                if (sig.phaseKind === 'flashing_red' || sig.phaseKind === 'flashing_yellow') {
                  if (sig.phaseKind === 'flashing_red') {
                    // 閃紅燈（幹道休眠）：停車線前減速停車再開
                    if (distToStop > 0.35 && distToStop < 11) {
                      signalSpeedLimit = Math.min(
                        signalSpeedLimit,
                        distToStop < 2.2 ? 0.5 : Math.max(2.5, cruiseSpeed * (distToStop / 11) * 0.55)
                      );
                    }
                  } else if (distToStop > 0.5 && distToStop < 15) {
                    // 閃黃燈（支線休眠）：減速警戒通過
                    signalSpeedLimit = Math.min(signalSpeedLimit, Math.max(6.8, cruiseSpeed * 0.65));
                  }
                  const approachZ = (inter.z - v.z) * v.aiDir;
                  if (
                    v.aiTurnCooldown <= 0 &&
                    approachZ >= 1.0 &&
                    approachZ <= 6.2 &&
                    ((v.id + ii) % 5 === 0)
                  ) {
                    const crossSpan = ROAD_SPANS.find(
                      (sp) =>
                        sp.axis === 'ew' &&
                        Math.abs(sp.coord - inter.z) < 1.5 &&
                        inter.x >= sp.min + 30 &&
                        inter.x <= sp.max - 30
                    );
                    if (crossSpan) {
                      startSmoothTurn(crossSpan, inter.x, inter.z, 'z', v.aiDir > 0 ? -1 : 1);
                    }
                  }
                  break;
                }
                const wantsLeftTurn = mode === 'arrow_4_primary' && !inter.isInterchange && (v.id % 3 === 0);
                const wantsRightTurn = !wantsLeftTurn && v.aiTurnCooldown <= 0 && ((v.id + ii) % 5 === 1);
                const approachZ = (inter.z - v.z) * v.aiDir;
                if (wantsLeftTurn) {
                  if (!sig.allowLeftTurn) {
                    if (distToStop > -0.2) {
                      signalSpeedLimit = distToStop <= 2.6 ? 0 : cruiseSpeed * Math.min(1, distToStop / 14);
                    }
                  } else if (approachZ >= 0.5 && approachZ <= 5.5) {
                    const crossSpan = ROAD_SPANS.find(
                      (sp) =>
                        sp.axis === 'ew' &&
                        Math.abs(sp.coord - inter.z) < 1.5 &&
                        inter.x >= sp.min + 25 &&
                        inter.x <= sp.max - 25
                    );
                    if (crossSpan) {
                      startSmoothTurn(crossSpan, inter.x, inter.z, 'z', v.aiDir);
                    }
                  }
                } else if (!sig.allowStraight && distToStop > -0.2) {
                  signalSpeedLimit = distToStop <= 2.6 ? 0 : cruiseSpeed * Math.min(1, distToStop / 14);
                } else if (wantsRightTurn && sig.allowStraight && approachZ >= 1.2 && approachZ <= 6.5) {
                  const crossSpan = ROAD_SPANS.find(
                    (sp) =>
                      sp.axis === 'ew' &&
                      Math.abs(sp.coord - inter.z) < 1.5 &&
                      inter.x >= sp.min + 30 &&
                      inter.x <= sp.max - 30
                  );
                  if (crossSpan) {
                    startSmoothTurn(crossSpan, inter.x, inter.z, 'z', v.aiDir > 0 ? -1 : 1);
                  }
                }
                break;
              }
            } else if (v.aiAxis === 'x' && Math.abs(v.aiBaseRoute - inter.z) < 2.0) {
              const stopLineX = inter.x - v.aiDir * (inter.w * 0.5 + 3.6);
              const distToStop = (stopLineX - v.x) * v.aiDir;
              if (distToStop > -5.5 && distToStop < 20) {
                const mode = getIntersectionAxisSignalMode(inter, 'ew');
                const sig = evaluateTrafficSignal(ii, 'ew', mode, this.signalTime, nightCaution);
                if (sig.phaseKind === 'flashing_red' || sig.phaseKind === 'flashing_yellow') {
                  if (sig.phaseKind === 'flashing_red') {
                    if (distToStop > 0.35 && distToStop < 11) {
                      signalSpeedLimit = Math.min(
                        signalSpeedLimit,
                        distToStop < 2.2 ? 0.5 : Math.max(2.5, cruiseSpeed * (distToStop / 11) * 0.55)
                      );
                    }
                  } else if (distToStop > 0.5 && distToStop < 15) {
                    signalSpeedLimit = Math.min(signalSpeedLimit, Math.max(6.8, cruiseSpeed * 0.65));
                  }
                  const approachX = (inter.x - v.x) * v.aiDir;
                  if (
                    v.aiTurnCooldown <= 0 &&
                    approachX >= 1.0 &&
                    approachX <= 6.2 &&
                    ((v.id + ii) % 5 === 0)
                  ) {
                    const crossSpan = ROAD_SPANS.find(
                      (sp) =>
                        sp.axis === 'ns' &&
                        Math.abs(sp.coord - inter.x) < 1.5 &&
                        inter.z >= sp.min + 30 &&
                        inter.z <= sp.max - 30
                    );
                    if (crossSpan) {
                      startSmoothTurn(crossSpan, inter.x, inter.z, 'x', v.aiDir > 0 ? 1 : -1);
                    }
                  }
                  break;
                }
                const wantsLeftTurn = mode === 'arrow_4_primary' && !inter.isInterchange && (v.id % 3 === 0);
                const wantsRightTurn = !wantsLeftTurn && v.aiTurnCooldown <= 0 && ((v.id + ii) % 5 === 1);
                const approachX = (inter.x - v.x) * v.aiDir;
                if (wantsLeftTurn) {
                  if (!sig.allowLeftTurn) {
                    if (distToStop > -0.2) {
                      signalSpeedLimit = distToStop <= 2.6 ? 0 : cruiseSpeed * Math.min(1, distToStop / 14);
                    }
                  } else if (approachX >= 0.5 && approachX <= 5.5) {
                    const crossSpan = ROAD_SPANS.find(
                      (sp) =>
                        sp.axis === 'ns' &&
                        Math.abs(sp.coord - inter.x) < 1.5 &&
                        inter.z >= sp.min + 25 &&
                        inter.z <= sp.max - 25
                    );
                    if (crossSpan) {
                      startSmoothTurn(crossSpan, inter.x, inter.z, 'x', v.aiDir > 0 ? -1 : 1);
                    }
                  }
                } else if (!sig.allowStraight && distToStop > -0.2) {
                  signalSpeedLimit = distToStop <= 2.6 ? 0 : cruiseSpeed * Math.min(1, distToStop / 14);
                } else if (wantsRightTurn && sig.allowStraight && approachX >= 1.2 && approachX <= 6.5) {
                  const crossSpan = ROAD_SPANS.find(
                    (sp) =>
                      sp.axis === 'ns' &&
                      Math.abs(sp.coord - inter.x) < 1.5 &&
                      inter.z >= sp.min + 30 &&
                      inter.z <= sp.max - 30
                  );
                  if (crossSpan) {
                    startSmoothTurn(crossSpan, inter.x, inter.z, 'x', v.aiDir > 0 ? 1 : -1);
                  }
                }
                break;
              }
            }
          }
        }

        if (!turnedAtSignal) {
          // 近距 (110m 內) 交通車 60Hz 全向避障；中遠距交錯奇偶幀前瞻評估以最佳化電腦版 CPU 效能
          const nearCoreAi = Math.abs(v.x - px) < 110 && Math.abs(v.z - pz) < 110;
          const nearPlayerForAi = Math.abs(v.x - px) < visDist + 40 && Math.abs(v.z - pz) < visDist + 40;
          const runAiEvalThisFrame = nearCoreAi || ((v.id + this.aiFrameCounter) & 1) === 0;

          if (runAiEvalThisFrame) {
            const obsList = this.scratchTrafficObstacles;
            obsList.length = 0;

            if (nearPlayerForAi) {
              if (this.currentVehicle) {
                const cv = this.currentVehicle;
                if (Math.abs(cv.x - v.x) < 42 && Math.abs(cv.z - v.z) < 42) {
                  obsList.push({
                    x: cv.x,
                    z: cv.z,
                    radius: cv.radius,
                    speedMs: playerSpeedAbs,
                    isStaticObstacle: playerSpeedAbs < 2.4,
                  });
                }
              } else if (Math.abs(px - v.x) < 28 && Math.abs(pz - v.z) < 28) {
                obsList.push({
                  x: px,
                  z: pz,
                  radius: 0.75,
                  speedMs: 0,
                  isStaticObstacle: true,
                  isPedestrian: true,
                });
              }

              for (let j = 0; j < this.vehicles.length; j++) {
                const other = this.vehicles[j];
                if (other === v || other.occupiedByPlayer) continue;
                if (!other.visual.root.visible && !other.isParkedLocked && !other.exploded) continue;
                if (Math.abs(other.x - v.x) > 42 || Math.abs(other.z - v.z) > 42) continue;
                obsList.push({
                  x: other.x,
                  z: other.z,
                  radius: other.radius,
                  speedMs: Math.abs(other.speed),
                  isStaticObstacle: Boolean(other.isParkedLocked || other.exploded || other.driverRemoved || other.speed < 2.2),
                });
              }

              if (nearCoreAi) {
                for (let pi = 0; pi < this.pedestrians.length; pi++) {
                  const ped = this.pedestrians[pi];
                  if (!ped.visual.root.visible) continue;
                  const pedX = ped.visual.root.position.x;
                  const pedZ = ped.visual.root.position.z;
                  if (Math.abs(pedX - v.x) > 22 || Math.abs(pedZ - v.z) > 22) continue;
                  obsList.push({
                    x: pedX,
                    z: pedZ,
                    radius: 0.65,
                    speedMs: ped.speed,
                    isStaticObstacle: false,
                    isPedestrian: true,
                  });
                }
              }
            }

            const aiRes = evaluateTrafficVehicleAi({
              x: v.x,
              z: v.z,
              speed: v.speed,
              cruiseSpeed,
              radius: v.radius,
              aiAxis: v.aiAxis,
              aiDir: v.aiDir,
              aiBaseRoute: v.aiBaseRoute,
              aiLaneCoord: v.aiLaneCoord,
              currentLaneOffset: v.aiLaneOffset ?? 0,
              lanes: v.aiLanes ?? (isHwy61 ? 4 : 2),
              isScooter: v.kind === 'scooter',
              signalSpeedLimit,
              obstacles: obsList,
              dt: nearCoreAi ? dt : dt * 2,
            });

            v.speed = aiRes.nextSpeed;
            v.aiLaneOffset = aiRes.nextLaneOffset;
            v.steerAngle = aiRes.steerAngle;
            v.aiBraking = aiRes.braking;

            const baseYaw = v.aiAxis === 'z' ? (v.aiDir > 0 ? 0 : Math.PI) : v.aiDir > 0 ? Math.PI / 2 : -Math.PI / 2;
            v.yaw = baseYaw + aiRes.yawDelta;
          } else {
            v.speed = Math.min(v.speed, signalSpeedLimit);
          }

          if (v.speed > 0.05) {
            if (v.aiAxis === 'z') {
              v.z += v.aiDir * v.speed * dt;
              v.x = v.aiLaneCoord - v.aiDir * (v.aiLaneOffset ?? 0);
              if (v.z > v.aiRouteMax) {
                v.aiDir = -1;
                v.yaw = Math.PI;
                v.aiLaneOffset = 0;
                v.x = v.aiBaseRoute + laneHalf;
                v.aiLaneCoord = v.x;
              } else if (v.z < v.aiRouteMin) {
                v.aiDir = 1;
                v.yaw = 0;
                v.aiLaneOffset = 0;
                v.x = v.aiBaseRoute - laneHalf;
                v.aiLaneCoord = v.x;
              }
            } else {
              v.x += v.aiDir * v.speed * dt;
              v.z = v.aiLaneCoord + v.aiDir * (v.aiLaneOffset ?? 0);
              if (v.x > v.aiRouteMax) {
                v.aiDir = -1;
                v.yaw = -Math.PI / 2;
                v.aiLaneOffset = 0;
                v.z = v.aiBaseRoute - laneHalf;
                v.aiLaneCoord = v.z;
              } else if (v.x < v.aiRouteMin) {
                v.aiDir = 1;
                v.yaw = Math.PI / 2;
                v.aiLaneOffset = 0;
                v.z = v.aiBaseRoute + laneHalf;
                v.aiLaneCoord = v.z;
              }
            }
          }
        }

        // Spatial NPC recycling: 動態於玩家周邊活躍街區安全補車（無重疊且不突兀閃現於鏡頭前）
        if (!turnedAtSignal && this.phase === 'playing' && !v.isParkedLocked && Math.hypot(v.x - px, v.z - pz) > 920) {
          const nearbySpans = this.scratchNearbySpans;
          nearbySpans.length = 0;
          for (let sIdx = 0; sIdx < ROAD_SPANS.length; sIdx++) {
            const sp = ROAD_SPANS[sIdx];
            if (sp.max - sp.min < 160) continue;
            if (sp.axis === 'ns') {
              if (Math.abs(sp.coord - px) < 760 && pz >= sp.min - 350 && pz <= sp.max + 350) {
                nearbySpans.push(sp);
              }
            } else if (Math.abs(sp.coord - pz) < 760 && px >= sp.min - 350 && px <= sp.max + 350) {
              nearbySpans.push(sp);
            }
          }

          const occupied = this.scratchTrafficOccupied;
          occupied.length = 0;
          for (let oi = 0; oi < this.vehicles.length; oi++) {
            const ov = this.vehicles[oi];
            if (ov === v) continue;
            occupied.push({
              x: ov.x,
              z: ov.z,
              laneCoord: ov.aiLaneCoord,
              axis: ov.aiAxis,
            });
          }

          if (nearbySpans.length > 0 && !isHwy61) {
            const pick = nearbySpans[(v.id + Math.floor(this.signalTime)) % nearbySpans.length];
            const nextAxis = pick.axis === 'ns' ? 'z' : 'x';
            const lOff = pick.lanes === 4 ? (v.id % 2 === 0 ? 7.2 : 3.6) : v.kind === 'scooter' ? 4.35 : 3.2;
            const nextLaneCoord =
              nextAxis === 'z' ? pick.coord - v.aiDir * lOff : pick.coord + v.aiDir * lOff;
            const safeAlong = findSafeTrafficRespawnAlongCoord({
              axis: nextAxis,
              dir: v.aiDir,
              laneCoord: nextLaneCoord,
              routeMin: pick.min + 12,
              routeMax: pick.max - 12,
              playerAlong: nextAxis === 'z' ? pz : px,
              vehicleId: v.id,
              occupied,
            });
            if (safeAlong !== null) {
              v.aiAxis = nextAxis;
              v.aiBaseRoute = pick.coord;
              v.aiRouteMin = pick.min + 12;
              v.aiRouteMax = pick.max - 12;
              v.aiLanes = pick.lanes;
              v.aiLaneOffset = 0;
              v.aiLaneCoord = nextLaneCoord;
              if (nextAxis === 'z') {
                v.x = nextLaneCoord;
                v.z = safeAlong;
                v.yaw = v.aiDir > 0 ? 0 : Math.PI;
              } else {
                v.z = nextLaneCoord;
                v.x = safeAlong;
                v.yaw = v.aiDir > 0 ? Math.PI / 2 : -Math.PI / 2;
              }
            }
          } else if (isHwy61) {
            const safeAlong = findSafeTrafficRespawnAlongCoord({
              axis: 'z',
              dir: v.aiDir,
              laneCoord: v.aiLaneCoord,
              routeMin: -4350,
              routeMax: 13150,
              playerAlong: pz,
              vehicleId: v.id,
              occupied,
            });
            if (safeAlong !== null) {
              v.aiLaneOffset = 0;
              v.x = v.aiLaneCoord;
              v.z = safeAlong;
            }
          }
        }
      }

      const dCam = Math.hypot(v.x - px, v.z - pz);
      if (this.phase === 'playing' && !v.isPolice && dCam > visDist) {
        v.visual.root.visible = false;
        continue;
      }
      v.visual.root.visible = true;

      v.y =
        v.kind === 'boat'
          ? -0.35 + Math.sin(this.world.waterUniforms.uTime.value * 1.6 + v.id) * 0.1
          : this.world.groundHeightAt(v.x, v.z, v.y);
      v.visual.root.position.set(v.x, v.y, v.z);
      v.visual.root.rotation.y = v.yaw;
      if (!v.isPolice && !v.isParkedLocked) {
        v.visual.taillightMat.emissiveIntensity = v.aiBraking
          ? 2.5
          : this.timeOfDay === 'night' || this.weather.levels.rain > 0.25
            ? 1.05
            : 0.65;
        v.visual.headlightMat.emissiveIntensity =
          this.timeOfDay === 'night' || this.weather.levels.rain > 0.25 ? 2.2 : 0.75;
        for (let fi = 0; fi < v.visual.frontSteerPivots.length; fi++) {
          v.visual.frontSteerPivots[fi].rotation.y = v.steerAngle;
        }
      }
      if (Math.abs(v.speed) > 0.1) {
        for (let wi = 0; wi < v.visual.wheels.length; wi++) {
          const wRadius = v.visual.wheelDims[wi]?.radius ?? 0.36;
          v.visual.wheels[wi].rotation.x += (v.speed * dt) / wRadius;
        }
      }

      if (
        this.currentVehicle &&
        Math.abs(this.currentVehicle.y - v.y) < 3.2 &&
        Math.abs(this.currentVehicle.x - v.x) < 10 &&
        Math.abs(this.currentVehicle.z - v.z) < 10
      ) {
        const cv = this.currentVehicle;
        const cvExt = getVehicleHalfExtents(cv.kind);
        const vExt = getVehicleHalfExtents(v.kind);
        const obbHit = checkVehicleObbOverlap(
          cv.x,
          cv.z,
          cv.yaw,
          cvExt.halfW,
          cvExt.halfL,
          v.x,
          v.z,
          v.yaw,
          vExt.halfW,
          vExt.halfL,
          this.scratchObbHit
        );
        if (obbHit.hit && obbHit.overlap > 0.002) {
          const cvMassKg = getVehicleMassKg(cv.kind);
          const vMassKg = getVehicleMassKg(v.kind);
          const totalMass = cvMassKg + vMassKg;
          const cvPushShare = vMassKg / totalMass;
          cv.x += obbHit.nx * obbHit.overlap * Math.max(0.25, cvPushShare);
          cv.z += obbHit.nz * obbHit.overlap * Math.max(0.25, cvPushShare);
          v.x -= obbHit.nx * obbHit.overlap * Math.max(0.25, 1 - cvPushShare);
          v.z -= obbHit.nz * obbHit.overlap * Math.max(0.25, 1 - cvPushShare);

          // 以完整 2D 相對速度投影至 OBB 接觸法線，結合兩車真實質量比與撞擊部位計算物理損壞
          const cvVx = Math.sin(cv.yaw) * cv.speed;
          const cvVz = Math.cos(cv.yaw) * cv.speed;
          const vVx = Math.sin(v.yaw) * v.speed;
          const vVz = Math.cos(v.yaw) * v.speed;
          const relVx = cvVx - vVx;
          const relVz = cvVz - vVz;
          const relMag = Math.hypot(relVx, relVz);
          const relNormal = Math.abs(relVx * obbHit.nx + relVz * obbHit.nz);
          const relTangential = Math.sqrt(Math.max(0, relMag * relMag - relNormal * relNormal));
          const normalCos = relMag > 0.1 ? Math.min(1, relNormal / relMag) : 1;

          if (relNormal > 3.5 || relMag > 6.5) {
            const contactX = (cv.x + v.x) * 0.5;
            const contactZ = (cv.z + v.z) * 0.5;
            // obbHit.nx/nz 指向分離 cv 的方向（從 v 指向 cv）；車頭向量與 -n 對齊代表 cv 車頭撞擊
            const cvFwdDot = -(Math.sin(cv.yaw) * obbHit.nx + Math.cos(cv.yaw) * obbHit.nz);
            const vFwdDot = Math.sin(v.yaw) * obbHit.nx + Math.cos(v.yaw) * obbHit.nz;
            const cvZone: CrashImpactZone = cvFwdDot > 0.45 ? 'front' : cvFwdDot < -0.45 ? 'rear' : 'side';
            const vZone: CrashImpactZone = vFwdDot > 0.45 ? 'front' : vFwdDot < -0.45 ? 'rear' : 'side';

            if (this.gtaFlags.vehicleHandling) {
              this.applyRealisticVehicleCrashDamage(
                v,
                {
                  closingSpeedNormalMs: relNormal,
                  tangentialSpeedMs: relTangential,
                  impactNormalCos: normalCos,
                  targetKind: 'vehicle',
                  otherMassKg: cvMassKg,
                  impactZone: vZone,
                },
                contactX,
                v.y + 0.8,
                contactZ
              );
              let cvRes: RealisticCrashResult | null = null;
              if (!cv.exploded) {
                cvRes = this.applyRealisticVehicleCrashDamage(
                  cv,
                  {
                    closingSpeedNormalMs: relNormal,
                    tangentialSpeedMs: relTangential,
                    impactNormalCos: normalCos,
                    targetKind: 'vehicle',
                    otherMassKg: vMassKg,
                    impactZone: cvZone,
                  },
                  contactX,
                  cv.y + 0.85,
                  contactZ
                );
              }
              if (cvRes && cvRes.severity !== 'scrape') {
                this.audio.playImpact(Math.min(1.2, cvRes.effectiveImpulseMs / 28));
                this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(1.05, cvRes.effectiveImpulseMs / 28));
                if (cvRes.effectiveImpulseMs >= 11) {
                  this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
                }
                this.spawnParticles(contactX, v.y + 0.8, contactZ, 7, 0xfbbf24, 5.2);
              } else if (relNormal > 6.5) {
                this.audio.playImpact(Math.min(0.45, relNormal / 40));
                this.spawnParticles(contactX, v.y + 0.7, contactZ, 3, 0xfde68a, 3.0);
              }
            } else if (relNormal > 7.5) {
              this.audio.playImpact(Math.min(1.1, relNormal / 28));
              this.shakeIntensity = Math.min(1.05, relNormal / 28);
              this.hitstopTimer = 0.032;
              this.spawnParticles(contactX, v.y + 0.8, contactZ, 8, 0xfbbf24, 5.5);
            }

            if (!cv.exploded) {
              const momentumSlow = 1 - Math.min(0.55, (vMassKg / totalMass) * (0.38 + 0.48 * normalCos));
              cv.speed *= momentumSlow;
            }
          }
        }
      }
    }

    const pursuitStep = evaluatePoliceSearchAndThreat({
      wantedLevel: this.gtaFlags.wantedPolice ? this.wantedLevel : 0,
      currentThreat: this.policeThreat,
      inSight: this.policeInSight,
      closestUnitDist: this.closestPoliceDist,
      activeUnits: this.policeActiveUnits,
      wantedCooldown: this.wantedCooldown,
      dt,
    });
    const prevWantedLvl = this.wantedLevel;
    this.wantedLevel = pursuitStep.wantedLevel;
    this.wantedCooldown = pursuitStep.wantedCooldown;
    this.policeThreat = pursuitStep.threat;
    this.policeSearchMode = pursuitStep.mode;
    if (prevWantedLvl > 0 && this.wantedLevel === 0) {
      this.clearPoliceCombat();
      this.clearRoadblocks();
      this.showToast('成功擺脫布袋警方追緝！通緝歸零');
    } else if (
      this.wantedLevel > 0 &&
      pursuitStep.mode === 'searching' &&
      this.policeAlertToastMode === 'pursuing'
    ) {
      this.showToast('已脫離警方視線！警車轉入搜尋模式，保持隱蔽可冷卻通緝');
    }
    this.policeAlertToastMode = pursuitStep.mode;

    if (
      this.gtaFlags.wantedPolice &&
      this.phase === 'playing' &&
      this.wastedSlowMoTimer <= 0 &&
      !this.lockpick.active
    ) {
      this.updateArmedPoliceAndBullets(dt);
    }

    // GTA 6 BUSTED check: if wanted >= 2 and cornered/stopped near a patrol cruiser
    if (
      this.gtaFlags.wantedPolice &&
      this.wantedLevel >= 2 &&
      this.closestPoliceDist < 6.5 &&
      playerSpeedAbs < 3.2 &&
      this.wastedSlowMoTimer <= 0
    ) {
      this.policeBustTimer += dt;
      if (this.policeBustTimer >= 2.6) {
        this.policeBustTimer = 0;
        this.wastedReason = 'busted';
        this.wastedSlowMoTimer = 1.65;
        this.audio.playWastedStinger();
        this.showToast('BUSTED · 警方包圍逮捕！');
      }
    } else {
      this.policeBustTimer = Math.max(0, this.policeBustTimer - dt * 1.5);
    }
  }

  private updateWorldInteractions(dt: number): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    if (this.interiorActionCooldown > 0) this.interiorActionCooldown -= dt;

    // 1. Collectibles (3D distance check so Hwy 61 elevated packages require driving on deck)
    for (const pkg of this.world.collectibles) {
      if (pkg.collected) continue;
      if (Math.hypot(px - pkg.x, py - pkg.y, pz - pkg.z) < 4.0) {
        pkg.collected = true;
        pkg.mesh.visible = false;
        this.packagesFound++;
        this.cash += 500;
        this.audio.playPickup();
        this.showToast(`拾獲布袋秘密鮮蚵包裹 (${this.packagesFound}/${this.world.collectibles.length}) +$500`);
        void this.saveProgress('autosave', false);
      }
    }

    // 1b. Offshore Sea Salvage Crates (海上飄流寶箱：開船接近即可打撈)
    for (const sal of this.world.seaSalvageItems) {
      if (sal.collected) continue;
      if (Math.hypot(px - sal.x, pz - sal.z) < 5.8) {
        sal.collected = true;
        sal.mesh.visible = false;
        this.salvageFound++;
        this.cash += 650;
        this.armor = Math.min(100, this.armor + 25);
        this.nitro = 100;
        this.audio.playPickup();
        this.spawnParticles(sal.x, 0.8, sal.z, 10, 0x38bdf8, 5);
        this.showToast(`打撈海上秘寶箱 (${this.salvageFound}/${this.world.seaSalvageItems.length})！+$650 · 護甲+25 · 氮氣全滿`);
        void this.saveProgress('autosave', false);
      }
    }

    // 1c. Hwy 61 & Tai-17 Speed Trap Gates (高速測速挑戰門)
    if (this.speedTrapToastCooldown > 0) this.speedTrapToastCooldown -= dt;
    if (this.currentVehicle && this.currentVehicle.kind !== 'boat') {
      const kmh = Math.round(Math.abs(this.currentVehicle.speed) * 3.8);
      for (const tr of this.world.speedTrapGates) {
        if (tr.cleared) continue;
        const gateY = tr.x === HWY61_X ? 11.5 : 0;
        if (Math.hypot(px - tr.x, pz - tr.z) < 13 && Math.abs(py - gateY) < 5) {
          if (kmh >= tr.targetKmh) {
            tr.cleared = true;
            this.speedTrapsCleared++;
            this.cash += 500;
            this.audio.playMissionComplete();
            this.spawnParticles(tr.x, gateY + 2, tr.z, 12, 0xf59e0b, 6);
            this.showToast(`測速挑戰達成！${tr.name.split(' ')[0]} 實測 ${kmh} km/h (+$500)`);
            void this.saveProgress('autosave', false);
          } else if (this.speedTrapToastCooldown <= 0 && kmh > 30) {
            this.speedTrapToastCooldown = 2.5;
            this.showToast(`${tr.name}：目前僅 ${kmh} km/h，再加速衝破門柱！`);
          }
        }
      }
    }

    // 2. GPS Arrival Check
    if (this.gpsTarget && Math.hypot(px - this.gpsTarget.x, pz - this.gpsTarget.z) < 10.0) {
      this.showToast(`已抵達 GPS 目的地：${this.gpsTarget.name}`);
      this.audio.playPickup();
      this.clearGpsTarget();
    }

    // 3. Physical Vehicle Mod Shop Bay (布袋塗裝修車廠：修復車況、消星並開啟實體改裝工作坊)
    if (this.sprayCooldown > 0) this.sprayCooldown -= dt;
    const sp = this.world.sprayZone;
    if (this.currentVehicle && this.sprayCooldown <= 0 && Math.hypot(px - sp.x, pz - sp.z) < sp.radius) {
      this.sprayCooldown = 8;
      this.restoreVehicleVisualCondition(this.currentVehicle);
      this.health = 100;
      this.wantedLevel = 0;
      this.wantedCooldown = 0;
      this.policeThreat = 0;
      this.policeInSight = false;
      this.policeSearchMode = 'idle';
      this.policeAlertToastMode = 'idle';
      this.clearPoliceCombat();
      this.audio.playMissionComplete();
      this.spawnParticles(px, 1.2, pz, 14, 0x22c55e, 6);
      this.showToast('布袋塗裝改裝廠：車身／車窗完全修復、通緝歸零！歡迎選購改裝');
      this.onOpenWorkshopCb?.();
    }

    // 3b. CPC Gas Station (中油布袋加油站 - Refill Nitro & Repair Vehicle)
    if (this.fuelCooldown > 0) this.fuelCooldown -= dt;
    const fz = this.world.fuelZone;
    if (this.currentVehicle && this.fuelCooldown <= 0 && Math.hypot(px - fz.x, pz - fz.z) < fz.radius) {
      this.fuelCooldown = 6;
      this.nitro = 100;
      this.currentVehicle.damage = Math.max(0, (this.currentVehicle.damage ?? 0) - 0.35);
      this.health = Math.min(100, this.health + 25);
      this.audio.playPickup();
      this.spawnParticles(px, 1.0, pz, 10, 0x38bdf8, 5);
      this.showToast('中油布袋加油站：氮氣已補滿 100%，車況回復！');
    }

    // 4b. Storyline Chapter Progression
    if (!this.storyCompleted && this.storyChapterIndex < BUDAI_STORY_CHAPTERS.length) {
      const ch = BUDAI_STORY_CHAPTERS[this.storyChapterIndex];
      const dStory = Math.hypot(px - ch.targetX, pz - ch.targetZ);
      if (dStory < ch.triggerRadius) {
        this.cash += ch.reward;
        this.audio.playMissionComplete();
        if (ch.clearWantedOnComplete) {
          this.wantedLevel = 0;
          this.wantedCooldown = 0;
        } else if (ch.wantedGain > 0) {
          this.raiseWanted(ch.wantedGain);
        }
        this.showToast(`${ch.title} 完成！獲得劇情賞金 +$${ch.reward.toLocaleString()}`);
        this.activateStoryChapter(this.storyChapterIndex + 1, true);
        void this.saveProgress('autosave', false);
      }
    }

    // 4. Active Mission Logic (Interactive Tasks + Stage Cutscenes)
    if (this.mission.active) {
      this.mission.timeLeft -= dt;
      if (this.mission.timeLeft <= 0) {
        this.mission.active = false;
        this.mission.missionStage = undefined;
        this.activeRepeatableJob = null;
        this.missionTaskProgress = 0;
        this.missionHoldActive = false;
        this.missionWaypointMesh.visible = false;
        this.showToast('任務超時失敗！再試一次吧');
        return;
      }

      if (
        this.mission.missionStage === 'dropoff' &&
        this.mission.id === 'taxi_fare' &&
        this.activeRepeatableJob
      ) {
        const fourWheel =
          Boolean(this.currentVehicle) &&
          this.currentVehicle!.kind !== 'scooter' &&
          this.currentVehicle!.kind !== 'boat';
        if (!fourWheel) {
          this.jobOffVehicleTimer += dt;
          if (this.jobOffVehicleTimer > 12) {
            this.cancelActiveMission();
            this.showToast('乘客久候下車，計程車載客任務失敗！');
            return;
          }
        } else {
          this.jobOffVehicleTimer = 0;
        }
      }

      const distToTarget = Math.hypot(px - this.mission.targetX, pz - this.mission.targetZ);
      const zoneRadius = this.getMissionZoneRadius(this.mission.id);
      const inZone = distToTarget < zoneRadius;
      const taskCfg = resolveMissionTaskConfig(
        this.mission.id,
        this.mission.missionStage ?? 'main'
      );

      if (
        taskCfg.kind === 'cargo_load' ||
        taskCfg.kind === 'cargo_unload' ||
        taskCfg.kind === 'decrypt_signal' ||
        taskCfg.kind === 'waypoint'
      ) {
        const speedMs = this.currentVehicle ? Math.abs(this.currentVehicle.speed) : 0;
        const holding = this.heldKeys.has('KeyE') || this.missionHoldActive;
        const evalRes = evaluateMissionHoldTask({
          kind: taskCfg.kind,
          inZone,
          speedMs,
          holdingAction: holding,
          currentProgress: this.missionTaskProgress,
          durationSec: taskCfg.durationSec,
          dt,
        });
        this.missionTaskProgress = evalRes.progress;

        if (evalRes.speedTooHigh && holding && this.speedTrapToastCooldown <= 0) {
          this.speedTrapToastCooldown = 2.0;
          this.showToast('請先減速停車穩住車身再進行現場作業！');
        }

        if (evalRes.completed) {
          this.missionTaskProgress = 0;
          this.missionHoldActive = false;
          if (taskCfg.triggerPoliceAmbush) {
            this.raiseWanted(1);
          }
          this.spawnParticles(this.mission.targetX, py + 1.2, this.mission.targetZ, 12, 0xfacc15, 5.5);
          this.advanceActiveMissionStage();
        }
      }
    }
  }

  private getMissionZoneRadius(missionId: string | null): number {
    if (missionId === 'sea_patrol') return 18;
    if (missionId === 'dongshi_heist' || missionId === 'thsr_intercept' || missionId === 'alishan_convoy') {
      return 24;
    }
    if (missionId === 'campus_courier' || missionId === 'puppet_delivery') return 15;
    if (
      missionId === 'beimen_salt_run' ||
      missionId === 'delivery_loop' ||
      missionId === 'taxi_fare' ||
      missionId === 'freight_haul'
    ) {
      return 12;
    }
    return 10.5;
  }

  private handleMissionInstantInteraction(kind: 'photo_evidence' | 'honk_signal'): boolean {
    if (!this.mission.active) return false;
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const dist = Math.hypot(px - this.mission.targetX, pz - this.mission.targetZ);
    if (dist > this.getMissionZoneRadius(this.mission.id) + 2) return false;

    const cfg = resolveMissionTaskConfig(this.mission.id, this.mission.missionStage ?? 'main');
    if (cfg.kind !== kind) return false;

    if (kind === 'photo_evidence') {
      this.cameraFlashTimer = 0.9;
      this.audio.playCameraShutter();
      this.spawnParticles(this.mission.targetX, py + 1.4, this.mission.targetZ, 10, 0xfef08a, 4.8);
    } else {
      this.spawnParticles(this.mission.targetX, py + 1.1, this.mission.targetZ, 10, 0x38bdf8, 4.5);
    }
    this.advanceActiveMissionStage();
    return true;
  }

  private advanceActiveMissionStage(): void {
    const id = this.mission.id;
    if (!id) return;

    if (id === 'oyster_express') {
      this.completeMission(1800, '鮮蚵卸貨點交完成！獲得賞金 $1,800', '主廚已簽收布袋鮮蚵，這批貨準時上桌了！');
      return;
    }
    if (id === 'haomeili_express') {
      this.completeMission(2400, '好美里彩繪村拍照交貨成功！獲得賞金 $2,400', '送達憑證上傳完畢，彩繪村商家已即時撥款！');
      return;
    }
    if (id === 'high_heel_stunt') {
      this.completeMission(1500, '高跟鞋教堂廣場特技打卡完成！獲得賞金 $1,500', '整座海景公園都在看你的座駕表現！');
      return;
    }
    if (id === 'beimen_salt_run') {
      this.completeMission(3600, '北門鮮鹽跨縣急運成功送達布袋觀光魚市！獲得賞金 $3,600', '井仔腳特選日曬海鹽安全入庫，跨縣報酬已入帳！');
      return;
    }

    if (id === 'salt_smuggler') {
      this.mission.progress++;
      this.audio.playPickup();
      if (this.mission.progress >= this.mission.total) {
        this.completeMission(2600, '洲南鹽場走私全部送達！獲得賞金 $2,600', '所有結晶鹽包已安全封存並避開海巡掃蕩！');
      } else {
        const nextPt = this.saltTargets[this.mission.progress];
        this.mission.targetX = nextPt[0];
        this.mission.targetZ = nextPt[1];
        this.missionWaypointMesh.position.set(nextPt[0], 14, nextPt[1]);
        this.showToast(`信標已關閉並裝車 (${this.mission.progress}/${this.mission.total})！前往下一處鹽堆`);
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_stage', {
            title: this.mission.title,
            targetX: nextPt[0],
            targetZ: nextPt[1],
            speaker: '鹽場線人',
            subtitle: `第 ${this.mission.progress} 批鹽包封存完畢！警力已察覺異常，火速前往下一處鹽堆！`,
          })
        );
      }
      return;
    }

    if (id === 'campus_courier') {
      this.mission.progress++;
      this.audio.playPickup();
      if (this.mission.progress >= this.mission.total) {
        this.completeMission(3200, '布袋全區校際教材急件派送成功！獲得賞金 $3,200', '四所校園教材與冰飲補給已全數簽收完成！');
      } else {
        const nextPt = this.campusTargets[this.mission.progress];
        this.mission.targetX = nextPt[0];
        this.mission.targetZ = nextPt[1];
        this.missionWaypointMesh.position.set(nextPt[0], 14, nextPt[1]);
        this.showToast(`補給搬運完成 (${this.mission.progress}/${this.mission.total})！下一站：${nextPt[2]}`);
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_stage', {
            title: this.mission.title,
            targetX: nextPt[0],
            targetZ: nextPt[1],
            speaker: '校區行政主任',
            subtitle: `簽收完成！下一批教材急件送往「${nextPt[2]}」。`,
          })
        );
      }
      return;
    }

    if (id === 'puppet_delivery') {
      this.mission.progress++;
      this.audio.playPickup();
      if (this.mission.progress >= this.mission.total) {
        this.completeMission(2600, '布袋戲偶順利登台！掌中戲開演，獲得賞金 $2,600', '鑼鼓聲響起，百年掌中戲班準時在布袋開演！');
      } else {
        const nextPt = this.puppetTargets[this.mission.progress];
        this.mission.targetX = nextPt[0];
        this.mission.targetZ = nextPt[1];
        this.missionWaypointMesh.position.set(nextPt[0], 14, nextPt[1]);
        this.showToast(`戲偶通知交接 (${this.mission.progress}/${this.mission.total})！下一站：${nextPt[2]}`);
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_stage', {
            title: this.mission.title,
            targetX: nextPt[0],
            targetZ: nextPt[1],
            speaker: '戲班團長',
            subtitle: `戲偶箱安全接應！立刻趕往下一站「${nextPt[2]}」。`,
          })
        );
      }
      return;
    }

    if (id === 'sea_patrol') {
      this.mission.progress++;
      this.audio.playPickup();
      if (this.mission.progress >= this.mission.total) {
        this.completeMission(1800, '海岸快艇巡航圓滿完成！獲得海巡賞金 $1,800', '布袋外海巡邏拍照蒐證回報完成！');
      } else {
        const nextPt = this.seaPatrolTargets[this.mission.progress];
        this.mission.targetX = nextPt[0];
        this.mission.targetZ = nextPt[1];
        this.missionWaypointMesh.position.set(nextPt[0], 14, nextPt[1]);
        this.showToast(`海域蒐證完成 (${this.mission.progress}/${this.mission.total})！下一航點：${nextPt[2]}`);
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_stage', {
            title: this.mission.title,
            targetX: nextPt[0],
            targetZ: nextPt[1],
            speaker: '海巡觀測站',
            subtitle: `影像已傳回！調轉船頭前往下一航點「${nextPt[2]}」。`,
          })
        );
      }
      return;
    }

    if ((id === 'delivery_loop' || id === 'taxi_fare' || id === 'freight_haul') && this.activeRepeatableJob) {
      const job = this.activeRepeatableJob;
      const fourWheel =
        Boolean(this.currentVehicle) &&
        this.currentVehicle!.kind !== 'scooter' &&
        this.currentVehicle!.kind !== 'boat';

      if (this.mission.missionStage === 'pickup') {
        if (id === 'taxi_fare' && !fourWheel) {
          this.showToast('計程車載客需駕駛四輪汽車前來接送！');
          return;
        }
        this.mission.missionStage = 'dropoff';
        this.mission.progress = 1;
        this.mission.targetX = job.dropoffX;
        this.mission.targetZ = job.dropoffZ;
        this.mission.timeLeft = job.dropoffTimeSec;
        this.mission.objective = `送往終點「${job.dropoffLabel}」完成交接，領取 $${job.rewardCash.toLocaleString()}`;
        this.missionWaypointMesh.position.set(job.dropoffX, 14, job.dropoffZ);
        this.audio.playPickup();
        this.showToast(`已完成現場取貨／載客！火速前往「${job.dropoffLabel}」`);
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_stage', {
            title: job.title,
            targetX: job.dropoffX,
            targetZ: job.dropoffZ,
            speaker: id === 'taxi_fare' ? '沿海乘客' : '現場發貨員',
            subtitle:
              id === 'taxi_fare'
                ? `乘客已坐穩上車，請開往「${job.dropoffLabel}」！`
                : `貨箱已裝載鎖固，出發前往「${job.dropoffLabel}」進行點交！`,
          })
        );
      } else {
        this.activeRepeatableJob = null;
        this.jobOffVehicleTimer = 0;
        this.completeMission(
          job.rewardCash,
          `${job.title} 完成！獲得報酬 +$${job.rewardCash.toLocaleString()}`,
          `已於「${job.dropoffLabel}」完成現場點交簽收！`
        );
      }
      return;
    }

    if (id === 'dongshi_heist') {
      if (this.mission.missionStage === 'pickup') {
        this.mission.missionStage = 'dropoff';
        this.mission.progress = 1;
        this.mission.targetX = 16990;
        this.mission.targetZ = -9060;
        this.mission.timeLeft = 280;
        this.mission.objective = '沿縣168線高速擺脫海巡警網，前往「太保高鐵特區秘倉」長按 [E] 拆封金庫';
        this.missionWaypointMesh.position.set(16990, 14, -9060);
        this.audio.playPickup();
        this.raiseWanted(2);
        this.showToast('加密金庫已上車！警網出動追緝，全速沿縣168線奔往太保！');
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_stage', {
            title: this.mission.title,
            targetX: 16990,
            targetZ: -9060,
            speaker: '東石海港內應',
            subtitle: '金庫安全載入後車廂！沿縣道 168 線殺出朴子切往太保秘倉，甩開兩星警車封鎖！',
          })
        );
      } else {
        this.wantedLevel = 0;
        this.wantedCooldown = 0;
        this.completeMission(
          8500,
          '東石海港金庫劫案成功分贓！獲得賞金 $8,500',
          '外港走私金庫已於太保秘倉全數拆封變現，全縣地下勢力重新洗牌！'
        );
      }
      return;
    }

    if (id === 'thsr_intercept') {
      if (this.mission.missionStage === 'pickup') {
        this.mission.missionStage = 'dropoff';
        this.mission.progress = 1;
        this.mission.targetX = 29980;
        this.mission.targetZ = -11360;
        this.mission.timeLeft = 240;
        this.mission.objective = '甩開警車沿縣168與台18線突入「嘉義中央噴水圓環」，按 [H] 鳴笛兩聲交接';
        this.missionWaypointMesh.position.set(29980, 32, -11360);
        this.audio.playPickup();
        this.raiseWanted(2);
        this.showToast('高鐵特快晶片箱奪取成功！飆往嘉義中央噴水圓環夜市側線交接！');
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_stage', {
            title: this.mission.title,
            targetX: 29980,
            targetZ: -11360,
            speaker: '嘉義市接應車手',
            subtitle: '貨箱在手！油門踩滿切入嘉義市區文化路圓環，按 H 鳴笛讓接應部隊混進夜市車陣！',
          })
        );
      } else {
        this.wantedLevel = 0;
        this.wantedCooldown = 0;
        this.completeMission(
          7800,
          '高鐵晶片箱於嘉義中央噴水圓環成功交接！獲得賞金 $7,800',
          '文化路夜市霓虹掩護下完成完美交接，特快任務圓滿收官！'
        );
      }
      return;
    }

    if (id === 'alishan_convoy') {
      if (this.mission.missionStage === 'pickup') {
        this.mission.missionStage = 'dropoff';
        this.mission.progress = 1;
        this.mission.targetX = 66040;
        this.mission.targetZ = -14735;
        this.mission.timeLeft = 340;
        this.mission.objective = '沿台18線阿里山山路全速攻頂至 860m「阿里山神木觀景台」，按 [E] 發送衛星信號';
        this.missionWaypointMesh.position.set(66040, this.world.groundHeightAt(66040, -14735, 860) + 14, -14735);
        this.audio.playPickup();
        this.raiseWanted(2);
        this.showToast('軍警頻道已干擾！全力攻頂海拔 860m 阿里山神木車站！');
        this.triggerMissionCutscene(
          buildMissionCutscenePreset('mission_stage', {
            title: this.mission.title,
            targetX: 66040,
            targetZ: -14735,
            speaker: '阿里山聯絡站',
            subtitle: '山門攔檢線已癱瘓！善用進退檔扭力攀升台 18 線阿里山公路，攻上 860m 雲海終點！',
          })
        );
      } else {
        this.wantedLevel = 0;
        this.wantedCooldown = 0;
        this.completeMission(
          12500,
          '台18線阿里山攻頂衛星攔截完成！獲得傳奇賞金 $12,500',
          '海拔 860 公尺雲海之上，加密訊號已完全接管，嘉義山海大行動大獲全勝！'
        );
      }
    }
  }

  private completeMission(reward: number, msg: string, cutsceneSubtitle?: string): void {
    const title = this.mission.title || '布袋差事';
    const tx = this.mission.targetX;
    const tz = this.mission.targetZ;
    this.cash += reward;
    this.mission.active = false;
    this.mission.id = null;
    this.mission.missionStage = undefined;
    this.activeRepeatableJob = null;
    this.missionTaskProgress = 0;
    this.missionHoldActive = false;
    this.missionWaypointMesh.visible = false;
    this.audio.playMissionComplete();
    this.showToast(msg);
    this.triggerMissionCutscene(
      buildMissionCutscenePreset('mission_complete', {
        title,
        targetX: tx,
        targetZ: tz,
        subtitle: cutsceneSubtitle ?? msg,
      })
    );
    void this.saveProgress('autosave', false);
  }

  private tryAcceptNearbyMission(): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    // First check Interior & Salt Field Action Zones
    for (const ia of this.world.interiorActions) {
      if (
        Math.abs(px - ia.x) > ia.radius ||
        Math.abs(pz - ia.z) > ia.radius ||
        (ia.y !== undefined && Math.abs(py - ia.y) > 4.5)
      ) {
        continue;
      }
      if (Math.hypot(px - ia.x, pz - ia.z) < ia.radius) {
        if (this.interiorActionCooldown > 0) return;
        this.interiorActionCooldown = 1.6;
        if (ia.actionType === 'oyster_heal') {
          if (this.cash >= 80) this.cash -= 80;
          this.health = 100;
          this.audio.playPickup();
          this.showToast('享用布袋鮮蚵美味！生命值已回復至 100');
        } else if (ia.actionType === 'restaurant_heal') {
          if (this.cash >= 65) this.cash -= 65;
          this.health = 100;
          this.nitro = Math.min(100, this.nitro + 35);
          this.audio.playPickup();
          this.spawnParticles(ia.x, py + 1.1, ia.z, 6, 0x34d399, 3.2);
          this.showToast('在地餐廳熱食補給完成！生命值回滿 100，體力精氣神十足！');
        } else if (ia.actionType === 'dept_mall') {
          if (this.cash >= 95) this.cash -= 95;
          this.health = 100;
          this.armor = Math.min(100, this.armor + 40);
          this.nitro = 100;
          this.audio.playPickup();
          this.spawnParticles(ia.x, py + 1.1, ia.z, 8, 0xa855f7, 3.6);
          this.showToast('百貨商場精品補給完成！生命與氮氣回滿，戰術護甲 +40！');
        } else if (ia.actionType === 'open_workshop') {
          if (this.currentVehicle) {
            this.restoreVehicleGlass(this.currentVehicle);
          }
          this.audio.playLockUnlock();
          this.onOpenWorkshopCb?.();
        } else if (ia.actionType === 'open_gunshop') {
          this.audio.playLockUnlock();
          this.onOpenGunShopCb?.();
        } else if (ia.actionType === 'store_heal') {
          if (this.cash >= 50) this.cash -= 50;
          this.health = 100;
          this.nitro = 100;
          this.audio.playPickup();
          this.showToast('超商補給完成！生命與氮氣已補滿');
        } else if (ia.actionType === 'temple_pray') {
          this.armor = Math.min(100, this.armor + 50);
          this.wantedLevel = Math.max(0, this.wantedLevel - 1);
          this.audio.playMissionComplete();
          this.showToast(
            pz > 2260
              ? '南鯤鯓代天府五府千歲保佑！護甲 +50，通緝星級降低'
              : '嘉應廟媽祖保佑！護甲 +50，通緝星級降低'
          );
        } else if (ia.actionType === 'police_armor') {
          this.armor = 100;
          this.audio.playPickup();
          this.raiseWanted(1);
          this.showToast('已取得警用防彈背心 (護甲 100)！小心警方注意');
        } else if (ia.actionType === 'salt_info') {
          this.cash += 250;
          this.audio.playPickup();
          this.showToast('完成鹽田文化導覽！獲得觀光獎勵 +$250');
        } else if (ia.actionType === 'salt_dry') {
          if (this.saltDryingActive) {
            const left = Math.max(1, Math.ceil(this.saltDryingDuration - this.saltDryingElapsed));
            this.showToast(`鹽田日曬結晶進行中，還剩 ${left} 秒即可收成 +5 包海鹽！`);
          } else {
            this.saltDryingActive = true;
            this.saltDryingElapsed = 0;
            this.audio.playPickup();
            this.spawnParticles(ia.x, 1.0, ia.z, 6, 0xf8fafc, 3.2);
            this.showToast(`開始在鹽田曬鹽 (${this.saltDryingDuration} 秒完成結晶，每次產出 5 包海鹽)！`);
          }
        } else if (ia.actionType === 'salt_sell') {
          const batches = Math.floor(this.saltBags / 5);
          if (batches >= 1) {
            const soldBags = batches * 5;
            const earned = batches * 200;
            this.saltBags -= soldBags;
            this.cash += earned;
            this.audio.playMissionComplete();
            this.spawnParticles(ia.x, 1.2, ia.z, 10, 0x34d399, 5);
            this.showToast(`收購成功！賣出 ${soldBags} 包日曬海鹽 (每 5 包 $200)，獲得 +$${earned.toLocaleString()}`);
            void this.saveProgress('autosave', false);
          } else {
            this.showToast(`目前共有 ${this.saltBags} 包海鹽，需集滿 5 包才能整批賣出 $200！`);
          }
        } else if (ia.actionType === 'house_rest') {
          this.health = Math.min(100, this.health + 35);
          this.audio.playPickup();
          this.showToast('在家中客廳沙發喝茶休息，體力回復 +35！');
        } else if (ia.actionType === 'fishing') {
          const catchVal = 120 + Math.floor(Math.random() * 121);
          this.cash += catchVal;
          this.health = Math.min(100, this.health + 10);
          this.audio.playPickup();
          this.spawnParticles(ia.x, 0.8, ia.z, 8, 0x38bdf8, 4);
          this.showToast(`海釣大豐收！現場漁獲售得 +$${catchVal}，體力 +10`);
        }
        return;
      }
    }

    if (this.mission.active) return;

    for (const m of this.world.missionTriggers) {
      if (Math.hypot(px - m.x, pz - m.z) < 7.0) {
        this.audio.playPickup();
        this.missionTaskProgress = 0;
        if (m.id === 'oyster_express') {
          this.mission = {
            active: true,
            id: 'oyster_express',
            title: '鮮蚵急速外送',
            objective: '駕駛車輛跨過布新橋送至高跟鞋教堂海景公園，停車長按 [E] 卸貨點交',
            timeLeft: 95,
            targetX: -790,
            targetZ: -240,
            progress: 0,
            total: 1,
          };
          this.missionWaypointMesh.position.set(-790, 14, -240);
          this.missionWaypointMesh.visible = true;
          this.showToast('任務開始：鮮蚵急速外送！抵達公園後長按 E 卸貨點交');
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '鮮蚵急速外送',
              targetX: -790,
              targetZ: -240,
              speaker: '魚市鮮蚵盤商',
              subtitle: '這批特選鮮蚵趁新鮮送往高跟鞋教堂海景公園，停穩後長按 E 卸貨交給主廚！',
            })
          );
        } else if (m.id === 'salt_smuggler') {
          const pt = this.saltTargets[0];
          this.mission = {
            active: true,
            id: 'salt_smuggler',
            title: '洲南鹽場走私',
            objective: '抵達結晶鹽堆後長按 [E] 干擾海巡信標並封存鹽包（共 4 處）',
            timeLeft: 120,
            targetX: pt[0],
            targetZ: pt[1],
            progress: 0,
            total: this.saltTargets.length,
          };
          this.missionWaypointMesh.position.set(pt[0], 14, pt[1]);
          this.missionWaypointMesh.visible = true;
          this.showToast('任務開始：洲南鹽場走私！抵達後長按 E 干擾信標領貨');
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '洲南鹽場走私',
              targetX: pt[0],
              targetZ: pt[1],
              speaker: '海港接頭人',
              subtitle: '潛入洲南鹽田封存 4 處私鹽，每次長按 E 干擾雷達都會驚動附近巡警！',
            })
          );
        } else if (m.id === 'high_heel_stunt') {
          this.mission = {
            active: true,
            id: 'high_heel_stunt',
            title: '高跟鞋飛車挑戰',
            objective: '衝上高跟鞋教堂旁海岸跳台騰空飛躍，或於廣場按 [H] 鳴笛打卡',
            timeLeft: 75,
            targetX: -790,
            targetZ: -98,
            progress: 0,
            total: 1,
          };
          this.missionWaypointMesh.position.set(-790, 14, -98);
          this.missionWaypointMesh.visible = true;
          this.showToast('任務開始：全速衝上高跟鞋教堂海景跳台！');
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '高跟鞋飛車挑戰',
              targetX: -790,
              targetZ: -98,
              speaker: '街頭車手俱樂部',
              subtitle: '全速衝向高跟鞋海景跳台滯空飛躍，展現布袋最狂的海岸飛車特技！',
            })
          );
        } else if (m.id === 'haomeili_express') {
          this.mission = {
            active: true,
            id: 'haomeili_express',
            title: '好美里南堤急速直送',
            objective: '沿台61線衝往好美里 3D 彩繪村廣場，抵達後按 [E] 拍照驗收',
            timeLeft: 175,
            targetX: -1620,
            targetZ: 4415,
            progress: 0,
            total: 1,
          };
          this.missionWaypointMesh.position.set(-1620, 14, 4415);
          this.missionWaypointMesh.visible = true;
          this.showToast('任務開始：南下衝往好美里彩繪村並拍照交貨！');
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '好美里南堤急速直送',
              targetX: -1620,
              targetZ: 4415,
              speaker: '彩繪村文創工坊',
              subtitle: '沿台 61 線快速公路全速南下，送抵廣場後別忘了按 E 拍照回傳驗收！',
            })
          );
        } else if (m.id === 'beimen_salt_run') {
          this.mission = {
            active: true,
            id: 'beimen_salt_run',
            title: '北門鮮鹽跨縣急運',
            objective: '載運北門井仔腳精品日曬鹽北返布袋魚市，停妥後長按 [E] 裝卸交貨',
            timeLeft: 265,
            targetX: -68,
            targetZ: 16,
            progress: 0,
            total: 1,
          };
          this.missionWaypointMesh.position.set(-68, 14, 16);
          this.missionWaypointMesh.visible = true;
          this.showToast('任務開始：北返布袋觀光魚市並長按 E 交付海鹽！');
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '北門鮮鹽跨縣急運',
              targetX: -68,
              targetZ: 16,
              speaker: '井仔腳鹽田班長',
              subtitle: '跨縣 13 公里長征啟動，把這車頂級瓦盤海鹽安全送回布袋觀光魚市！',
            })
          );
        } else if (m.id === 'campus_courier') {
          const pt = this.campusTargets[0];
          this.mission = {
            active: true,
            id: 'campus_courier',
            title: '校際教材急件派送',
            objective: '依序送往布袋四所校區，停靠校門長按 [E] 搬運補給簽收',
            timeLeft: 195,
            targetX: pt[0],
            targetZ: pt[1],
            progress: 0,
            total: this.campusTargets.length,
          };
          this.missionWaypointMesh.position.set(pt[0], 14, pt[1]);
          this.missionWaypointMesh.visible = true;
          this.showToast(`任務開始：派送教材至 ${pt[2]} 等 4 所校區（停穩後長按 E 搬運）！`);
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '校際教材急件派送',
              targetX: pt[0],
              targetZ: pt[1],
              speaker: '布袋文教補給站',
              subtitle: `首站「${pt[2]}」，抵達校門口停穩後長按 E 將冰飲教材搬進帳篷！`,
            })
          );
        } else if (m.id === 'puppet_delivery') {
          const pt = this.puppetTargets[0];
          this.mission = {
            active: true,
            id: 'puppet_delivery',
            title: '布袋戲偶急送登台',
            objective: '依序送達嘉應廟、鎮民廣場與布袋國小，抵達後按 [H] 鳴笛通知劇團接手',
            timeLeft: 250,
            targetX: pt[0],
            targetZ: pt[1],
            progress: 0,
            total: this.puppetTargets.length,
          };
          this.missionWaypointMesh.position.set(pt[0], 14, pt[1]);
          this.missionWaypointMesh.visible = true;
          this.showToast(`任務開始：戲偶箱已上車，抵達 ${pt[2]} 後按 H 鳴笛通知！`);
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '布袋戲偶急送登台',
              targetX: pt[0],
              targetZ: pt[1],
              speaker: '布袋戲偶社老師傅',
              subtitle: `吉時快到了！第一站「${pt[2]}」，到場後按 H 鳴笛通知戲班接棚！`,
            })
          );
        } else if (m.id === 'sea_patrol') {
          const pt = this.seaPatrolTargets[0];
          this.mission = {
            active: true,
            id: 'sea_patrol',
            title: '海岸快艇巡航',
            objective: '駕駛快艇接近各海域浮標，按 [E] 拍攝海域蒐證影像回報',
            timeLeft: 155,
            targetX: pt[0],
            targetZ: pt[1],
            progress: 0,
            total: this.seaPatrolTargets.length,
          };
          this.missionWaypointMesh.position.set(pt[0], 14, pt[1]);
          this.missionWaypointMesh.visible = true;
          this.showToast(`任務開始：請駕艇航向 ${pt[2]} 並按 E 拍照蒐證！`);
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '海岸快艇巡航',
              targetX: pt[0],
              targetZ: pt[1],
              speaker: '布袋海巡分隊',
              subtitle: `海上警戒升起，依序巡航 4 座海域浮標並按 E 拍下現場回報！`,
            })
          );
        } else if (m.id === 'dongshi_heist') {
          this.mission = {
            active: true,
            id: 'dongshi_heist',
            title: '東石漁人碼頭・金庫截擊',
            objective: '於東石漁人碼頭長按 [E] 駭入海巡押運鎖載貨，再送往太保秘倉 ($8,500)',
            timeLeft: 240,
            targetX: -2072,
            targetZ: -8290,
            progress: 0,
            total: 2,
            missionStage: 'pickup',
          };
          this.missionWaypointMesh.position.set(-2072, 14, -8290);
          this.missionWaypointMesh.visible = true;
          this.showToast('縣級行動啟動：東石碼頭長按 E 駭入金庫後突圍送往太保！');
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '東石漁人碼頭・金庫截擊',
              targetX: -2072,
              targetZ: -8290,
              speaker: '東石暗網主事者',
              subtitle: '海岸貨輪已經卸下加密金庫，長按 E 裝貨後沿縣 168 線一路奔向太保領取 $8,500！',
            })
          );
        } else if (m.id === 'thsr_intercept') {
          this.mission = {
            active: true,
            id: 'thsr_intercept',
            title: '高鐵嘉義站・特快攔截',
            objective: '停靠高鐵嘉義站旁長按 [E] 搶收晶片箱，再狂飆送達嘉義噴水圓環 ($7,800)',
            timeLeft: 230,
            targetX: 16992,
            targetZ: -9062,
            progress: 0,
            total: 2,
            missionStage: 'pickup',
          };
          this.missionWaypointMesh.position.set(16992, 14, -9062);
          this.missionWaypointMesh.visible = true;
          this.showToast('縣級行動啟動：高鐵嘉義站長按 E 搶收晶片箱並送往嘉義噴水圓環！');
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '高鐵嘉義站・特快攔截',
              targetX: 16992,
              targetZ: -9062,
              speaker: '太保站前情報員',
              subtitle: '晶片押運車正停在太保特區北側車道！拿貨後一路衝向嘉義市噴水圓環！',
            })
          );
        } else if (m.id === 'alishan_convoy') {
          this.mission = {
            active: true,
            id: 'alishan_convoy',
            title: '台18線・阿里山山道攻頂',
            objective: '於觸口山門長按 [E] 干擾軍警通訊車，再一路攻頂阿里山 860m 神木站 ($12,500)',
            timeLeft: 320,
            targetX: 44978,
            targetZ: -7245,
            progress: 0,
            total: 2,
            missionStage: 'pickup',
          };
          this.missionWaypointMesh.position.set(44978, this.world.groundHeightAt(44978, -7245, 175) + 14, -7245);
          this.missionWaypointMesh.visible = true;
          this.showToast('縣級傳奇行動：觸口山門長按 E 干擾後攀升阿里山神木車站！');
          this.triggerMissionCutscene(
            buildMissionCutscenePreset('mission_start', {
              title: '台18線・阿里山山道攻頂',
              targetX: 44978,
              targetZ: -7245,
              speaker: '雲海無線電中樞',
              subtitle: '山區攔截網已架設，在觸口山門切斷頻道後，駕駛愛車爬上 860m 阿里山神木站！',
            })
          );
        }
        return;
      }
    }
  }

  private handleEnterExitVehicle(): void {
    if (this.currentVehicle) {
      this.exitVehicle();
      return;
    }

    let best: VehicleEntity | null = null;
    let bestDist = 7.2;
    for (const v of this.vehicles) {
      const maxRange = v.kind === 'boat' ? 7.2 : 4.8;
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      if (d < maxRange && d < bestDist) {
        bestDist = d;
        best = v;
      }
    }

    if (best) {
      if (best.exploded) {
        this.showToast('這台車輛已經嚴重炸毀報廢，請改搭其他車輛！');
        return;
      }
      if (best.isParkedLocked) {
        this.beginLockpick(best);
        return;
      }
      this.enterVehicle(best);
      if (best.isPolice) {
        this.raiseWanted(2);
        this.showToast('你搶走了嘉義縣警局巡邏車！警方通緝中');
      } else {
        this.showToast(`已上車：${best.name}`);
      }
    }
  }

  private beginLockpick(v: VehicleEntity): void {
    const difficulty = v.kind === 'sports' || v.kind === 'suv' ? 4 : 3;
    const baseWidth = difficulty === 4 ? 0.14 : 0.19;
    const width = this.activeTool === 'lockpick_kit' ? baseWidth * 1.38 : baseWidth;
    this.heldKeys.clear();
    this.lockpickHoldDir = 0;
    this.lockpick = {
      active: true,
      vehicleId: v.id,
      vehicleName: v.name,
      difficulty,
      currentPin: 0,
      pinsUnlocked: Array(difficulty).fill(false),
      cursorPos: 0.5,
      targetCenter: 0.2 + Math.random() * 0.6,
      targetWidth: width,
      tension: 100,
      lastFeedback: 'none',
    };
    this.audio.playLockClick(true);
    this.pushHudSnapshot();
  }

  public nudgeLockpick(dir: -1 | 0 | 1): void {
    this.lockpickHoldDir = dir;
  }

  public attemptLockpickPin(): void {
    if (!this.lockpick.active || this.lockpick.vehicleId === null) return;
    const v = this.vehicles.find((item) => item.id === this.lockpick.vehicleId);
    if (!v) {
      this.cancelLockpick();
      return;
    }

    const hit =
      Math.abs(this.lockpick.cursorPos - this.lockpick.targetCenter) <=
      this.lockpick.targetWidth * 0.55;

    if (hit) {
      this.audio.playLockClick(true);
      this.lockpick.lastFeedback = 'hit';
      this.lockpick.pinsUnlocked[this.lockpick.currentPin] = true;
      this.lockpick.currentPin++;

      if (this.lockpick.currentPin >= this.lockpick.difficulty) {
        this.audio.playLockUnlock();
        v.isParkedLocked = false;
        this.lockpick.active = false;
        this.lockpickHoldDir = 0;
        this.cash += 150;
        this.enterVehicle(v);
        this.showToast(`撬鎖成功！俐落發動 ${v.name} (+$150 無聲偷車獎金)`);
      } else {
        this.lockpick.targetCenter = 0.16 + Math.random() * 0.68;
      }
    } else {
      this.audio.playLockClick(false);
      this.lockpick.lastFeedback = 'miss';
      const loss = this.activeTool === 'lockpick_kit' ? 14 : 28;
      this.lockpick.tension = Math.max(0, this.lockpick.tension - loss);
      if (this.lockpick.tension <= 0) {
        this.audio.playCarAlarm();
        this.lockpick.active = false;
        this.lockpickHoldDir = 0;
        this.raiseWanted(1);
        this.showToast('撬針斷裂並觸發防盜警報！(+1 ★ 通緝)');
      }
    }
    this.pushHudSnapshot();
  }

  public smashLockedVehicleWindow(): void {
    if (!this.lockpick.active || this.lockpick.vehicleId === null) return;
    const v = this.vehicles.find((item) => item.id === this.lockpick.vehicleId);
    this.lockpick.active = false;
    this.lockpickHoldDir = 0;
    if (!v) {
      this.pushHudSnapshot();
      return;
    }

    this.audio.playCarAlarm();
    this.damageVehicleGlass(v, 2, v.x, v.y + 1.15, v.z);
    v.isParkedLocked = false;
    this.raiseWanted(1);
    this.enterVehicle(v);
    this.showToast(`已敲破車窗強行偷走 ${v.name}！觸發防盜警報 (+1 ★ 通緝)`);
    this.pushHudSnapshot();
  }

  public cancelLockpick(): void {
    if (!this.lockpick.active) return;
    this.lockpick.active = false;
    this.lockpickHoldDir = 0;
    this.showToast('已放棄撬鎖');
    this.pushHudSnapshot();
  }

  private enterVehicle(v: VehicleEntity, silent = false): void {
    this.currentVehicle = v;
    this.lastDrivenVehicleId = v.id;
    v.occupiedByPlayer = true;
    v.visual.root.visible = true;
    v.speed = Math.max(0, v.speed * 0.4);
    v.driftAngle = 0;
    v.shiftTimer = 0;
    v.downshiftDragTimer = 0;
    v.startupDuration = ENGINE_STARTUP_DURATION_SEC;
    v.startupTimer = silent ? 0 : ENGINE_STARTUP_DURATION_SEC;
    v.manualGear = Math.max(1, v.currentGear ?? 1);
    this.currentCounterSteerActive = false;
    this.currentCounterSteerIntensity = 0;
    this.currentCounterSteerComp = 0;
    this.currentDriftAngleDeg = 0;

    // Clear NPC driver from seat when player takes the wheel
    if (!v.driverRemoved) {
      for (const child of v.visual.driverAnchor.children) {
        child.visible = false;
      }
      v.driverRemoved = true;
    }

    // Seat realistic human protagonist cleanly inside driverAnchor
    v.visual.driverAnchor.add(this.playerVisual.root);
    this.playerVisual.root.position.set(0, 0, 0);
    this.playerVisual.root.rotation.set(0, 0, 0);
    const inCockpit = this.cameraMode === 'cockpit';
    this.playerVisual.root.visible = !inCockpit;
    this.playerVisual.head.visible = !inCockpit;
    syncHumanWeaponVisual(this.playerVisual, 'none');
    if (this.playerVisual.contactShadow) {
      this.playerVisual.contactShadow.visible = false;
    }
    applyHumanPose(
      this.playerVisual,
      v.kind === 'scooter' ? 'drive_scooter' : 'drive_car',
      0,
      v.steerAngle
    );

    if (!silent) {
      this.audio.playEngineStartup(this.resolveVehicleAudioProfile(v));
      this.currentVehicleStartupVib = 0.85;
    }
  }

  private exitVehicle(): void {
    if (!this.currentVehicle) return;
    const v = this.currentVehicle;
    v.occupiedByPlayer = false;
    v.startupTimer = 0;
    this.playerVisual.root.visible = true;
    this.playerVisual.head.visible = true;
    this.currentVehicleShifting = false;
    this.currentVehicleEngineBrakeLoad = 0;
    this.currentVehicleStartupRpm = undefined;
    this.currentVehicleStartupCranking = false;
    this.currentVehicleStartupVib = 0;
    this.currentCounterSteerActive = false;
    this.currentCounterSteerIntensity = 0;
    this.currentCounterSteerComp = 0;
    this.currentDriftAngleDeg = 0;
    v.visual.driverAnchor.remove(this.playerVisual.root);
    this.scene.add(this.playerVisual.root);

    if (v.kind === 'boat') {
      let foundShore = false;
      const radii = [4, 7, 10, 14, 18];
      outer: for (const r of radii) {
        for (let a = 0; a < 12; a++) {
          const ang = (a / 12) * Math.PI * 2;
          const cx = v.x + Math.cos(ang) * r;
          const cz = v.z + Math.sin(ang) * r;
          const gy = this.world.groundHeightAt(cx, cz, 0);
          if (!this.world.isWaterAt(cx, cz) && !this.collidesWithBuildings(cx, cz, 0.6, gy)) {
            this.playerX = cx;
            this.playerZ = cz;
            this.playerY = gy;
            foundShore = true;
            break outer;
          }
        }
      }
      if (!foundShore) {
        this.playerX = -348;
        this.playerZ = -125;
        this.playerY = this.world.groundHeightAt(-348, -125, 0);
        this.showToast('外海無法涉水，已接駁返回布袋遊艇碼頭！');
      } else {
        this.showToast('已靠岸登陸！');
      }
    } else {
      this.playerX = v.x - Math.cos(v.yaw) * 2.2;
      this.playerZ = v.z + Math.sin(v.yaw) * 2.2;
      this.playerY = this.world.groundHeightAt(this.playerX, this.playerZ, v.y);
    }
    this.playerYaw = v.yaw;
    this.freeCamYaw = v.yaw + this.camYawOffset;
    this.camYawOffset = 0;
    this.currentVehicle = null;
    this.playerVisual.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerVisual.root.rotation.set(0, this.playerYaw, 0);
    this.playerVisual.root.visible = true;
    this.playerVisual.head.visible = true;
    syncHumanWeaponVisual(this.playerVisual, this.weaponInventory.activeWeapon);
    if (this.playerVisual.contactShadow) {
      this.playerVisual.contactShadow.visible = true;
    }
    applyHumanPose(this.playerVisual, 'idle', 0);
  }

  private raiseWanted(amount: number): void {
    const prev = this.wantedLevel;
    this.wantedLevel = Math.min(5, this.wantedLevel + amount);
    this.wantedCooldown = WANTED_COOLDOWN_MAX_SEC;
    this.policeInSight = true;
    this.policeSearchMode = 'pursuing';
    this.policeThreat = Math.max(this.policeThreat, Math.min(100, 42 + this.wantedLevel * 12));
    this.lastKnownPlayerX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    this.lastKnownPlayerZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    this.policeAlertToastMode = 'pursuing';
    if (this.wantedLevel > prev) {
      this.showToast(`通緝等級提升至 ${this.wantedLevel} ★！前往「塗裝修車廠」或脫離視線可消除通緝`);
    }
  }

  private hasPoliceLineOfSight(
    x1: number,
    z1: number,
    y1: number,
    x2: number,
    z2: number,
    y2: number
  ): boolean {
    const steps = 10;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + (x2 - x1) * t;
      const sz = z1 + (z2 - z1) * t;
      const sy = y1 + (y2 - y1) * t + 1.1;
      if (this.collidesWithBuildings(sx, sz, 0.35, sy)) {
        return false;
      }
    }
    return true;
  }

  private restoreVehicleVisualCondition(v: VehicleEntity): void {
    v.damage = 0;
    v.exploded = false;
    v.fireTimer = 0;
    v.wreckBurnTimer = 0;
    v.visual.bodyPivot.position.set(0, 0, 0);
    v.visual.bodyPivot.rotation.set(0, 0, 0);
    v.visual.bodyPivot.scale.set(1, 1, 1);
    applyVehicleWorkshopAppearance(
      v.visual,
      v.colorHex,
      v.rimStyle,
      v.rimColorHex,
      v.paintFinish,
      v.spoilerStyle,
      v.neonColorHex
    );
    this.restoreVehicleGlass(v);
  }

  private applyVehicleCrashDamage(
    v: VehicleEntity,
    impactSpeedMs: number,
    hx: number,
    hy: number,
    hz: number,
    massFactor = 1.0
  ): void {
    if (v.exploded || v.kind === 'boat') return;
    const prevDmg = v.damage ?? 0;
    const res = computeCrashDamageAndExplosion(prevDmg, impactSpeedMs, massFactor);
    v.damage = res.nextDamage;

    // 物理變形與車身焦黑損傷視覺
    v.visual.bodyPivot.position.y = -v.damage * 0.08;
    v.visual.bodyPivot.scale.set(1 + v.damage * 0.015, 1 - v.damage * 0.05, 1 - v.damage * 0.06);
    if (v.damage > 0.35) {
      _colorA.setHex(v.colorHex);
      _colorA.lerp(_charredColor, Math.min(0.85, (v.damage - 0.35) * 1.15));
      v.visual.paintMat.color.copy(_colorA);
    }

    if (res.explodedNow) {
      this.explodeVehicle(v);
      return;
    }

    if (prevDmg <= 0.74 && v.damage > 0.74 && v.occupiedByPlayer) {
      this.showToast('警告：引擎室起火瀕臨爆炸！請立即跳車 (F) 或進修車廠搶修！');
      this.spawnParticles(hx, hy, hz, 8, 0xf97316, 4.8);
    }
  }

  private applyRealisticVehicleCrashDamage(
    v: VehicleEntity,
    crashInput: Omit<RealisticCrashInput, 'currentDamage' | 'vehicleKind'>,
    hx: number,
    hy: number,
    hz: number
  ): RealisticCrashResult | null {
    if (v.exploded || v.kind === 'boat') return null;
    const prevDmg = v.damage ?? 0;
    const res = computeRealisticCrashDamage({
      ...crashInput,
      currentDamage: prevDmg,
      vehicleKind: v.kind,
    });
    v.damage = res.nextDamage;

    if (res.damageDelta > 0) {
      v.visual.bodyPivot.position.y = -v.damage * 0.085;
      v.visual.bodyPivot.scale.set(
        1 + v.damage * 0.016,
        1 - v.damage * 0.052,
        1 - v.damage * 0.065
      );
      if (v.damage > 0.35) {
        _colorA.setHex(v.colorHex);
        _colorA.lerp(_charredColor, Math.min(0.85, (v.damage - 0.35) * 1.15));
        v.visual.paintMat.color.copy(_colorA);
      }
    }

    if (res.glassDamageDelta > 0 && v.glassHp > 0) {
      this.damageVehicleGlass(v, res.glassDamageDelta >= 0.65 ? 2 : 1, hx, hy + 0.35, hz);
    }

    if (res.explodedNow) {
      this.explodeVehicle(v);
      return res;
    }

    if (res.driverHealthLoss > 0 && v.occupiedByPlayer) {
      this.damagePlayer(res.driverHealthLoss, false);
    }

    if (res.shouldStallEngine && v.occupiedByPlayer) {
      v.stallTimer = Math.max(v.stallTimer ?? 0, res.stallDurationSec);
      this.audio.playEngineStall();
      this.showToast('撞擊衝擊過大：引擎熄火！稍候重新點火發動');
      this.spawnParticles(hx, hy, hz, 6, 0x334155, 2.8);
    }

    if (prevDmg <= 0.74 && v.damage > 0.74 && v.occupiedByPlayer) {
      this.showToast('警告：引擎室起火瀕臨爆炸！請立即跳車 (F) 或進修車廠搶修！');
      this.spawnParticles(hx, hy, hz, 8, 0xf97316, 4.8);
    }

    return res;
  }

  private explodeVehicle(v: VehicleEntity): void {
    if (v.exploded) return;
    v.exploded = true;
    v.damage = 1;
    v.speed = 0;
    v.wreckBurnTimer = 14;

    // 1. 焦黑變形報廢外觀
    v.visual.paintMat.color.setHex(0x141418);
    v.visual.paintMat.roughness = 0.96;
    v.visual.paintMat.clearcoat = 0;
    v.visual.headlightMat.emissiveIntensity = 0;
    v.visual.taillightMat.emissiveIntensity = 0;
    v.visual.bodyPivot.position.y = -0.13;
    v.visual.bodyPivot.rotation.z += (v.id % 2 === 0 ? 1 : -1) * 0.085;
    v.visual.bodyPivot.rotation.x = 0.05;
    v.visual.bodyPivot.scale.set(1.03, 0.89, 0.9);
    if (v.glassHp > 0) {
      this.damageVehicleGlass(v, 2, v.x, v.y + 1.2, v.z);
    }

    // 2. 零 GC 爆炸火球 + 飛散火花 + 黑煙粒子群
    const ex = v.x;
    const ey = v.y + 0.9;
    const ez = v.z;
    const burstBudget = this.platform === 'desktop' ? 16 : 9;
    for (let i = 0; i < burstBudget; i++) {
      const ang = (i / burstBudget) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.5 + Math.random() * 6.5;
      this.allocParticleSlot(
        ex + Math.cos(ang) * 0.5,
        ey + Math.random() * 0.5,
        ez + Math.sin(ang) * 0.5,
        Math.cos(ang) * spd,
        3.2 + Math.random() * 4.8,
        Math.sin(ang) * spd,
        -1.0,
        0.55 + Math.random() * 0.35,
        1.2,
        3.8,
        i % 3 === 0 ? 0xfef08a : i % 3 === 1 ? 0xf97316 : 0xef4444
      );
      this.allocParticleSlot(
        ex,
        ey + 0.3,
        ez,
        (Math.random() - 0.5) * 14,
        6.5 + Math.random() * 7.5,
        (Math.random() - 0.5) * 14,
        19,
        0.7 + Math.random() * 0.45,
        0.35,
        0.15,
        0xfbbf24
      );
      this.allocParticleSlot(
        ex + (Math.random() - 0.5) * 1.4,
        ey + 0.6,
        ez + (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 3.5,
        3.0 + Math.random() * 3.5,
        (Math.random() - 0.5) * 3.5,
        -0.5,
        1.4 + Math.random() * 0.8,
        1.3,
        4.6,
        0x18181b
      );
    }

    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const distToPlayer = Math.hypot(ex - px, ez - pz);
    this.audio.playExplosion(distToPlayer);
    if (distToPlayer < 48) {
      this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(1.8, 1.4 * (1 - distToPlayer / 48)));
      if (distToPlayer < 20) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
      }
    }

    // 3. 徑向爆炸衝擊波：推開並損傷附近車輛（不含引發警星），僅波及行人會提高通緝
    for (let i = 0; i < this.vehicles.length; i++) {
      const other = this.vehicles[i];
      if (other === v || other.exploded || other.kind === 'boat') continue;
      const dx = other.x - ex;
      const dz = other.z - ez;
      const d = Math.hypot(dx, dz);
      const factor = computeExplosionBlastFactor(d, 11.5);
      if (factor > 0 && d > 0.01) {
        const push = factor * 2.4;
        other.x += (dx / d) * push;
        other.z += (dz / d) * push;
        other.damage = Math.min(1, (other.damage ?? 0) + factor * 0.72);
        if (other.damage >= 1) {
          this.explodeVehicle(other);
        }
      }
    }

    let pedHitByBlast = false;
    for (let pi = 0; pi < this.pedestrians.length; pi++) {
      const ped = this.pedestrians[pi];
      if (!ped.visual.root.visible) continue;
      const dPed = Math.hypot(ped.visual.root.position.x - ex, ped.visual.root.position.z - ez);
      if (dPed < 9.5) {
        ped.fleeTimer = 9.0;
        pedHitByBlast = true;
      }
    }
    if (pedHitByBlast && this.gtaFlags.wantedPolice) {
      this.raiseWanted(1);
    }

    // 4. 玩家在車內或近距離時承受爆炸傷害並被迫棄車
    if (v.occupiedByPlayer) {
      this.exitVehicle();
      this.damagePlayer(58, true);
      if (this.health > 0) {
        this.showToast('車輛起火爆炸！快遠離殘骸');
      }
    } else {
      const blastFactor = computeExplosionBlastFactor(distToPlayer, 10.5);
      if (blastFactor > 0) {
        this.damagePlayer(Math.round(blastFactor * 64), true);
      }
    }
  }

  private damagePlayer(dmg: number, isBodyHit = false): void {
    if (this.wastedSlowMoTimer > 0) return;
    if (isBodyHit) {
      this.hitFlashTimer = 1;
      this.audio.playBodyHit();
      const bx = this.currentVehicle ? this.currentVehicle.x : this.playerX;
      const by = (this.currentVehicle ? this.currentVehicle.y : this.playerY) + 1.15;
      const bz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
      this.spawnBloodSplatter(bx, by, bz, 12);
    }
    if (this.armor > 0) {
      const absorb = Math.min(this.armor, dmg * 0.7);
      this.armor -= absorb;
      dmg -= absorb;
    }
    this.health = Math.max(0, this.health - dmg);
    if (this.health <= 0) {
      this.wastedReason = 'wasted';
      this.wastedSlowMoTimer = 1.65;
      this.audio.playWastedStinger();
      this.showToast('WASTED · 中彈倒地！');
    }
  }

  private damageVehicleGlass(v: VehicleEntity, amount: number, hx: number, hy: number, hz: number): void {
    if (v.glassHp <= 0 || v.visual.glassMeshes.length === 0) return;
    const prev = v.glassHp;
    v.glassHp = Math.max(0, v.glassHp - amount);
    if (v.glassHp > 0 && prev > v.glassHp) {
      v.visual.glassMat.map = this.crackedGlassTex;
      v.visual.glassMat.opacity = 0.72;
      v.visual.glassMat.needsUpdate = true;
      this.audio.playGlassShatter();
      this.spawnParticles(hx, hy, hz, 8, 0xe0f2fe, 5.5);
      if (v.occupiedByPlayer) {
        this.showToast('警示：車窗玻璃出現裂痕！');
      }
    } else if (v.glassHp <= 0 && !v.visual.glassBroken) {
      v.visual.glassBroken = true;
      v.visual.glassMeshes.forEach((m) => {
        m.visible = false;
      });
      this.audio.playGlassShatter();
      this.spawnParticles(hx, hy, hz, 16, 0xbae6fd, 7.2);
      if (v.occupiedByPlayer) {
        this.showToast('車窗玻璃已碎裂！人員已無車窗防護，小心警員子彈！');
      }
    }
  }

  private restoreVehicleGlass(v: VehicleEntity): void {
    v.glassHp = 2;
    v.visual.glassBroken = false;
    v.visual.glassMat.map = null;
    v.visual.glassMat.opacity = 0.56;
    v.visual.glassMat.needsUpdate = true;
    v.visual.glassMeshes.forEach((m) => {
      m.visible = true;
    });
  }

  private spawnBloodSplatter(x: number, y: number, z: number, count: number): void {
    const budget = this.platform === 'desktop' ? count : Math.min(count, 8);
    for (let i = 0; i < budget; i++) {
      const tone = i % 2 === 0 ? 0xb91c1c : 0x7f1d1d;
      this.allocParticleSlot(
        x + (Math.random() - 0.5) * 0.25,
        y + (Math.random() - 0.5) * 0.25,
        z + (Math.random() - 0.5) * 0.25,
        (Math.random() - 0.5) * 5.2,
        1.4 + Math.random() * 2.6,
        (Math.random() - 0.5) * 5.2,
        16,
        0.55 + Math.random() * 0.35,
        0.28 + Math.random() * 0.12,
        0.65,
        tone
      );
    }
  }

  private clearPoliceCombat(): void {
    for (const off of this.policeOfficers) {
      this.scene.remove(off.visual.root);
    }
    this.policeOfficers = [];
    for (let i = 0; i < BULLET_POOL_SIZE; i++) {
      if (this.bulletPool[i].active) {
        this.bulletPool[i].active = false;
        this.bulletPoolMesh.setMatrixAt(i, _zeroScaleMat);
      }
    }
    this.bulletPoolMesh.instanceMatrix.needsUpdate = true;
    this.bulletMatrixDirty = false;
    this.officerSpawnTimer = 0;
  }

  private spawnArmedOfficer(x: number, z: number): void {
    const visual = createRealisticHumanMesh(
      {
        skinHex: '#e0ad8c',
        shirtHex: '#1e3a8a',
        shirtPattern: 'police',
        pantsHex: '#0f172a',
        headgear: 'police_cap',
        shades: this.officerIdSeq % 2 === 0,
        scale: 0.70,
      },
      this.contactShadowTex
    );
    attachHandgun(visual);
    const y = this.world.groundHeightAt(x, z, 0);
    visual.root.position.set(x, y, z);
    this.scene.add(visual.root);
    this.policeOfficers.push({
      id: this.officerIdSeq++,
      visual,
      x,
      y,
      z,
      yaw: 0,
      hp: 45,
      shootCooldown: 0.75 + Math.random() * 0.6,
      animTime: Math.random() * 3,
      alive: true,
      deadTimer: 0,
    });
  }

  private updateArmedPoliceAndBullets(dt: number): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    // 1. Deploy dismounted armed police officers when wanted > 0 and cruiser is near player
    this.officerSpawnTimer = Math.max(0, this.officerSpawnTimer - dt);
    let aliveCount = 0;
    for (let i = 0; i < this.policeOfficers.length; i++) {
      if (this.policeOfficers[i].alive) aliveCount++;
    }
    const maxOfficers = this.wantedLevel > 0 ? Math.min(5, this.wantedLevel + 1) : 0;

    if (this.wantedLevel > 0 && aliveCount < maxOfficers && this.officerSpawnTimer <= 0) {
      let deployed = false;
      for (const v of this.vehicles) {
        if (!v.isPolice || v.occupiedByPlayer) continue;
        const d = Math.hypot(v.x - px, v.z - pz);
        if (d < 30 && !this.world.isWaterAt(v.x, v.z)) {
          const sx = v.x - Math.cos(v.yaw) * 2.3;
          const sz = v.z + Math.sin(v.yaw) * 2.3;
          if (!this.world.isWaterAt(sx, sz) && !this.collidesWithBuildings(sx, sz, 0.5, v.y)) {
            this.spawnArmedOfficer(sx, sz);
            this.officerSpawnTimer = 2.6;
            deployed = true;
            if (aliveCount === 0) {
              this.showToast('警告：警員已下車拔槍追擊！掩體與車窗可擋下首波子彈');
            }
            break;
          }
        }
      }
      if (!deployed && !this.currentVehicle && this.wantedLevel >= 1) {
        // Fallback tactical perimeter unit if player is on foot far from patrol road
        const ang = Math.random() * Math.PI * 2;
        const sx = px + Math.cos(ang) * 24;
        const sz = pz + Math.sin(ang) * 24;
        const sy = this.world.groundHeightAt(sx, sz, 0);
        if (!this.world.isWaterAt(sx, sz) && !this.collidesWithBuildings(sx, sz, 0.5, sy)) {
          this.spawnArmedOfficer(sx, sz);
          this.officerSpawnTimer = 3.2;
        }
      }
    }

    // 2. Update each armed officer: pursue, aim_gun, fire bullets, or get knocked down by player car
    for (let i = this.policeOfficers.length - 1; i >= 0; i--) {
      const off = this.policeOfficers[i];
      if (!off.alive) {
        off.deadTimer += dt;
        off.visual.root.rotation.x = THREE.MathUtils.lerp(off.visual.root.rotation.x, -Math.PI / 2, Math.min(1, dt * 10));
        if (off.deadTimer > 4.5) {
          this.scene.remove(off.visual.root);
          this.policeOfficers.splice(i, 1);
        }
        continue;
      }

      const distToPlayer = Math.hypot(px - off.x, pz - off.z);
      if (this.wantedLevel === 0 || distToPlayer > 140) {
        this.scene.remove(off.visual.root);
        this.policeOfficers.splice(i, 1);
        continue;
      }

      // Knockdown check if player rams officer with a vehicle
      if (this.currentVehicle && Math.abs(this.currentVehicle.speed) > 6.5) {
        const dCar = Math.hypot(this.currentVehicle.x - off.x, this.currentVehicle.z - off.z);
        if (dCar < this.currentVehicle.radius + 0.7) {
          off.alive = false;
          off.deadTimer = 0;
          this.spawnBloodSplatter(off.x, off.y + 1.0, off.z, 14);
          this.audio.playBodyHit();
          this.raiseWanted(1);
          this.showToast('撞倒持槍警員！通緝等級上升');
          continue;
        }
      }

      const targetYaw = Math.atan2(px - off.x, pz - off.z);
      let diff = targetYaw - off.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      off.yaw += THREE.MathUtils.clamp(diff, -6.5 * dt, 6.5 * dt);

      if (distToPlayer > 14) {
        const spd = distToPlayer > 26 ? 6.2 : 4.2;
        const nx = off.x + Math.sin(off.yaw) * spd * dt;
        const nz = off.z + Math.cos(off.yaw) * spd * dt;
        if (!this.world.isWaterAt(nx, nz) && !this.collidesWithBuildings(nx, nz, 0.45, off.y)) {
          off.x = nx;
          off.z = nz;
        }
        off.animTime += dt * (spd > 5 ? 10 : 7);
        applyHumanPose(off.visual, spd > 5 ? 'run' : 'walk', off.animTime, 0, dt);
      } else {
        off.animTime += dt;
        applyHumanPose(off.visual, 'aim_gun', off.animTime, 0, dt);
      }

      off.y = this.world.groundHeightAt(off.x, off.z, off.y);
      off.visual.root.position.set(off.x, off.y, off.z);
      off.visual.root.rotation.y = off.yaw;

      // Fire weapon when within 38m and aligned
      off.shootCooldown -= dt;
      if (distToPlayer < 38 && Math.abs(diff) < 0.42 && off.shootCooldown <= 0) {
        off.shootCooldown = Math.max(0.55, 1.45 - this.wantedLevel * 0.16) + Math.random() * 0.35;
        const muzzleX = off.x + Math.sin(off.yaw) * 0.65;
        const muzzleY = off.y + 1.38;
        const muzzleZ = off.z + Math.cos(off.yaw) * 0.65;

        const targetAimY = py + (this.currentVehicle ? 1.15 : 1.18);
        const dx = px - muzzleX;
        const dy = targetAimY - muzzleY;
        const dz = pz - muzzleZ;
        const len = Math.max(0.01, Math.hypot(dx, dy, dz));
        const spread = 0.045;
        const vx = (dx / len + (Math.random() - 0.5) * spread) * 74;
        const vy = (dy / len + (Math.random() - 0.5) * spread * 0.5) * 74;
        const vz = (dz / len + (Math.random() - 0.5) * spread) * 74;

        const slotIdx = this.bulletPoolCursor;
        this.bulletPoolCursor = (this.bulletPoolCursor + 1) % BULLET_POOL_SIZE;
        const bSlot = this.bulletPool[slotIdx];
        bSlot.active = true;
        bSlot.owner = 'police';
        bSlot.x = muzzleX;
        bSlot.y = muzzleY;
        bSlot.z = muzzleZ;
        bSlot.vx = vx;
        bSlot.vy = vy;
        bSlot.vz = vz;
        bSlot.life = 0;
        bSlot.damage = 9 + this.wantedLevel * 2;
        this.bulletMatrixDirty = true;
        this.audio.playGunshot(distToPlayer);
        this.spawnParticles(muzzleX, muzzleY, muzzleZ, 2, 0xfde047, 2.5);
      }
    }
  }

  private updateBulletPool(dt: number): void {
    // 3. Advance pooled bullet projectiles via InstancedMesh (zero GC)
    let anyBulletUpdated = false;
    _quatA.identity();
    _vec3Scale.set(1, 1, 1);
    for (let i = 0; i < BULLET_POOL_SIZE; i++) {
      const b = this.bulletPool[i];
      if (!b.active) continue;
      anyBulletUpdated = true;
      b.life += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      let remove = b.life > 1.2 || this.collidesWithBuildings(b.x, b.z, 0.15, b.y);
      if (!remove && b.owner === 'player') {
        // Player projectile hits pedestrians -> raises wanted!
        for (let pi = 0; pi < this.pedestrians.length; pi++) {
          const ped = this.pedestrians[pi];
          if (!ped.visual.root.visible) continue;
          const pedX = ped.visual.root.position.x;
          const pedY = ped.visual.root.position.y;
          const pedZ = ped.visual.root.position.z;
          if (Math.hypot(b.x - pedX, b.z - pedZ) < 0.78 && Math.abs(b.y - (pedY + 1.0)) < 1.15) {
            remove = true;
            this.audio.playBodyHit();
            this.spawnBloodSplatter(pedX, pedY + 1.05, pedZ, 8);
            ped.dir = (ped.dir === 1 ? -1 : 1) as 1 | -1;
            ped.fleeTimer = 8.0;
            if (this.gtaFlags.wantedPolice) this.raiseWanted(1);
            break;
          }
        }
        // Player projectile hits armed officers
        if (!remove) {
          for (let oi = 0; oi < this.policeOfficers.length; oi++) {
            const off = this.policeOfficers[oi];
            if (!off.alive) continue;
            if (Math.hypot(b.x - off.x, b.z - off.z) < 0.78 && Math.abs(b.y - (off.y + 1.05)) < 1.15) {
              remove = true;
              off.hp -= b.damage;
              this.audio.playBodyHit();
              this.spawnBloodSplatter(off.x, off.y + 1.05, off.z, 9);
              if (this.gtaFlags.wantedPolice) this.raiseWanted(1);
              if (off.hp <= 0) {
                off.alive = false;
                off.deadTimer = 0;
                this.showToast('擊倒持槍警員！');
              }
              break;
            }
          }
        }
        // Player projectile hits ambient/parked vehicles (no wanted on vehicles; accumulates damage -> explosion)
        if (!remove) {
          for (let vi = 0; vi < this.vehicles.length; vi++) {
            const v = this.vehicles[vi];
            if (v.occupiedByPlayer || !v.visual.root.visible) continue;
            if (Math.hypot(b.x - v.x, b.z - v.z) < v.radius * 0.9 && Math.abs(b.y - (v.y + 1.0)) < 1.2) {
              remove = true;
              this.audio.playImpact(0.35);
              this.spawnParticles(b.x, b.y, b.z, 5, 0xfbbf24, 4.5);
              if (v.glassHp > 0) this.damageVehicleGlass(v, 1, b.x, b.y, b.z);
              if (this.gtaFlags.vehicleHandling && !v.exploded) {
                this.applyVehicleCrashDamage(v, 13.5, b.x, b.y, b.z, 0.14);
              }
              break;
            }
          }
        }
      } else if (!remove && b.owner === 'police') {
        if (this.currentVehicle) {
          const cv = this.currentVehicle;
          const dHoriz = Math.hypot(b.x - cv.x, b.z - cv.z);
          if (dHoriz < cv.radius * 0.92 && Math.abs(b.y - (cv.y + 1.05)) < 1.3) {
            remove = true;
            if (this.gtaFlags.vehicleHandling && !cv.exploded) {
              this.applyVehicleCrashDamage(cv, 10.5, b.x, b.y, b.z, 0.11);
            }
            if (!cv.exploded) {
              const openVehicle = cv.kind === 'scooter' || cv.kind === 'boat';
              if (!openVehicle && cv.glassHp > 0) {
                this.damageVehicleGlass(cv, 1, b.x, b.y, b.z);
              } else {
                this.damagePlayer(b.damage, true);
                this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
              }
            }
          }
        } else {
          const dFoot = Math.hypot(b.x - this.playerX, b.z - this.playerZ);
          if (dFoot < 0.72 && Math.abs(b.y - (this.playerY + 0.72)) < 0.76) {
            remove = true;
            this.damagePlayer(b.damage, true);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
          }
        }
      }

      if (remove) {
        b.active = false;
        this.bulletPoolMesh.setMatrixAt(i, _zeroScaleMat);
      } else {
        _vec3A.set(b.x, b.y, b.z);
        _mat4A.compose(_vec3A, _quatA, _vec3Scale);
        this.bulletPoolMesh.setMatrixAt(i, _mat4A);
      }
    }
    if (anyBulletUpdated || this.bulletMatrixDirty) {
      this.bulletPoolMesh.instanceMatrix.needsUpdate = true;
      this.bulletMatrixDirty = false;
    }
  }

  private handleZoneTransitionOfflineGc(
    oldZoneKey: string,
    newZoneKey: string,
    px: number,
    pz: number
  ): void {
    // 1. 若玩家於 10 秒延遲內重返舊區域，立即取消待銷毀佇列並還原至場景
    for (let i = this.offlineZoneGcQueue.length - 1; i >= 0; i--) {
      const entry = this.offlineZoneGcQueue[i];
      if (entry.zoneKey === newZoneKey) {
        for (let j = 0; j < entry.objects.length; j++) {
          this.scene.add(entry.objects[j]);
        }
        this.offlineZoneGcQueue.splice(i, 1);
      }
    }

    // 2. 將已離開舊區域且距離夠遠的動態區域物件先移除渲染、排入 10 秒離線垃圾回收佇列
    const detached: THREE.Object3D[] = [];
    for (let i = this.roadblockMeshes.length - 1; i >= 0; i--) {
      const rb = this.roadblockMeshes[i];
      if (Math.hypot(rb.x - px, rb.z - pz) > 130) {
        this.scene.remove(rb.group);
        detached.push(rb.group);
        this.roadblockMeshes.splice(i, 1);
      }
    }
    for (let i = this.policeOfficers.length - 1; i >= 0; i--) {
      const off = this.policeOfficers[i];
      if (!off.alive && Math.hypot(off.x - px, off.z - pz) > 55) {
        this.scene.remove(off.visual.root);
        detached.push(off.visual.root);
        this.policeOfficers.splice(i, 1);
      }
    }

    if (detached.length > 0 && oldZoneKey) {
      this.offlineZoneGcQueue.push({
        zoneKey: oldZoneKey,
        objects: detached,
        disposeAtSec: this.engineElapsedSec + OFFLINE_GC_DELAY_SEC,
        protectedSet: this.offlineProtectedSet,
      });
    }
  }

  private processOfflineZoneGcQueue(): void {
    if (this.offlineZoneGcQueue.length === 0) return;

    const flushBatch = () => {
      if (this.disposed) return;
      let disposedNow = 0;
      for (let i = 0; i < this.offlineZoneGcQueue.length && disposedNow < MAX_OFFLINE_GC_DISPOSES_PER_FRAME; ) {
        const entry = this.offlineZoneGcQueue[i];
        if (this.engineElapsedSec < entry.disposeAtSec) {
          i++;
          continue;
        }
        while (entry.objects.length > 0 && disposedNow < MAX_OFFLINE_GC_DISPOSES_PER_FRAME) {
          const obj = entry.objects.pop();
          if (obj) {
            this.scene.remove(obj);
            disposeOwnedObject3D(obj, entry.protectedSet);
            disposedNow++;
            this.offlineZoneGcDisposedTotal++;
          }
        }
        if (entry.objects.length === 0) {
          this.offlineZoneGcQueue.splice(i, 1);
        } else {
          i++;
        }
      }
    };

    const hasReady = this.offlineZoneGcQueue.some((e) => this.engineElapsedSec >= e.disposeAtSec);
    if (!hasReady) return;

    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
      .requestIdleCallback;
    if (typeof ric === 'function') {
      if (this.offlineIdleScheduled) return;
      this.offlineIdleScheduled = true;
      ric(
        () => {
          this.offlineIdleScheduled = false;
          flushBatch();
        },
        { timeout: 250 }
      );
    } else {
      flushBatch();
    }
  }

  private collidesWithBuildings(x: number, z: number, radius: number, entityY = 0): boolean {
    const nearby = this.world.queryNearbyColliders(x, z, radius + 24);
    for (let i = 0; i < nearby.length; i++) {
      const c = nearby[i];
      const minY = c.minY ?? 0;
      if (entityY >= c.maxY - 0.5 || entityY + 1.8 <= minY) continue;
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  private collidesVehicleObbWithBuildings(
    x: number,
    z: number,
    yaw: number,
    kind: VehicleKind,
    entityY = 0
  ): boolean {
    const ext = getVehicleHalfExtents(kind);
    const nearby = this.world.queryNearbyColliders(x, z, Math.max(ext.halfW, ext.halfL) + 28);
    for (let i = 0; i < nearby.length; i++) {
      const c = nearby[i];
      const minY = c.minY ?? 0;
      if (entityY >= c.maxY - 0.5 || entityY + 1.8 <= minY) continue;
      if (checkVehicleObbVsAabb(x, z, yaw, ext.halfW, ext.halfL, c.minX, c.maxX, c.minZ, c.maxZ)) {
        return true;
      }
    }
    return false;
  }

  private getCurrentInteriorZone(x: number, y: number, z: number) {
    for (const iz of this.world.interiorZones) {
      if (x >= iz.minX && x <= iz.maxX && z >= iz.minZ && z <= iz.maxZ && y < iz.ceilingY) {
        return iz;
      }
    }
    return null;
  }

  private updateMissionCutscene(dt: number): void {
    const preset = this.missionCutsceneActive;
    if (!preset) return;
    this.missionCutsceneElapsed += dt;
    const totalDur = Math.max(0.5, preset.durationSec);
    const shotCount = Math.max(1, preset.shots.length);
    const shotDur = totalDur / shotCount;
    const shotIdx = Math.min(shotCount - 1, Math.floor(this.missionCutsceneElapsed / shotDur));
    const localU = THREE.MathUtils.clamp((this.missionCutsceneElapsed - shotIdx * shotDur) / shotDur, 0, 1);
    const shot = preset.shots[shotIdx];

    const deckHint = Math.abs(preset.targetX - HWY61_X) <= 24 ? 11.5 : 0;
    const focusY = this.world.groundHeightAt(preset.targetX, preset.targetZ, deckHint);
    this.camera.position.set(
      preset.targetX + shot.camOffsetX + shot.endDriftX * localU,
      focusY + shot.camOffsetY + shot.endDriftY * localU,
      preset.targetZ + shot.camOffsetZ + shot.endDriftZ * localU
    );
    this.camPos.copy(this.camera.position);
    this.camLook.set(preset.targetX, focusY + shot.lookHeight, preset.targetZ);
    this.camera.lookAt(this.camLook);

    if (Math.abs(shot.fov - this.lastCamFov) > 0.2) {
      this.camera.fov = shot.fov;
      this.lastCamFov = shot.fov;
      this.camera.updateProjectionMatrix();
    }
    if (Math.abs(this.lastCamNear - 0.65) > 0.01) {
      this.camera.near = 0.65;
      this.lastCamNear = 0.65;
      this.camera.updateProjectionMatrix();
    }

    this.skyDome.position.copy(this.camera.position);
    this.updateTrafficAndPolice(dt * 0.5);
    this.updatePedestrians(dt * 0.5);
    this.updateParticles(dt);
    this.audio.updateContinuous(Boolean(this.currentVehicle), 0, false, 0, this.wantedLevel, false);

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.05) {
      this.hudSyncAccum = 0;
      this.pushHudSnapshot();
    }

    if (this.missionCutsceneElapsed >= totalDur) {
      this.skipMissionCutscene();
    }
  }

  private updateCamera(dt: number): void {
    const targetX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const targetY = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const targetZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const yaw = this.currentVehicle
      ? this.currentVehicle.yaw + this.camYawOffset
      : this.freeCamYaw;

    const interior = this.getCurrentInteriorZone(targetX, targetY, targetZ);
    if (interior) {
      this.interiorLight.position.set(
        (interior.minX + interior.maxX) / 2,
        interior.ceilingY - 0.7,
        (interior.minZ + interior.maxZ) / 2
      );
      this.interiorLight.intensity = THREE.MathUtils.damp(this.interiorLight.intensity, 2.5, 8, dt);
    } else {
      this.interiorLight.intensity = THREE.MathUtils.damp(this.interiorLight.intensity, 0, 8, dt);
    }

    const inVehicleCockpit = Boolean(this.currentVehicle && this.cameraMode === 'cockpit');
    const inFootFirstPerson = !this.currentVehicle && this.cameraMode === 'cockpit';
    const inFirstPerson = inVehicleCockpit || inFootFirstPerson;
    this.playerVisual.head.visible = !inFirstPerson;
    this.playerVisual.root.visible = !inFirstPerson;

    const desiredNear = inFirstPerson ? 0.14 : 0.65;
    let projectionDirty = false;
    if (Math.abs(desiredNear - this.lastCamNear) > 0.01) {
      this.camera.near = desiredNear;
      this.lastCamNear = desiredNear;
      projectionDirty = true;
    }

    const speedRatio = this.currentVehicle
      ? Math.abs(this.currentVehicle.speed) / this.currentVehicle.maxSpeed
      : 0;

    const isPortrait = this.camera.aspect < 0.85;
    const baseFov = inFootFirstPerson
      ? (isPortrait ? 80 : 75)
      : inVehicleCockpit
        ? (isPortrait ? 78 : 71)
        : isPortrait
          ? 74
          : this.platform === 'mobile'
            ? 66
            : 58;
    const footSprintBonus =
      inFootFirstPerson && this.lastAnimState === 'run' ? 4.5 : 0;
    const targetFov =
      baseFov +
      footSprintBonus +
      speedRatio * (inVehicleCockpit ? 9 : this.platform === 'desktop' ? 14 : 8);
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    if (Math.abs(nextFov - this.lastCamFov) > 0.08) {
      this.camera.fov = nextFov;
      this.lastCamFov = nextFov;
      projectionDirty = true;
    }
    if (projectionDirty) {
      this.camera.updateProjectionMatrix();
    }

    let cockpitVibRoll = 0;
    if (inVehicleCockpit && this.currentVehicle) {
      const v = this.currentVehicle;
      const eye = v.visual.cockpitEyeOffset;
      const cosV = Math.cos(v.yaw);
      const sinV = Math.sin(v.yaw);
      const turnLeanX = -v.steerAngle * 0.065 * speedRatio;
      // Local (+X left/right, +Z forward) rotated by vehicle yaw around Y
      const worldOffsetX = (eye.x + turnLeanX) * cosV + eye.z * sinV;
      const worldOffsetZ = -(eye.x + turnLeanX) * sinV + eye.z * cosV;
      const bodyBounce = v.visual.bodyPivot.rotation.x * 0.45;

      // 第一人稱駕駛艙引擎啟動劇烈震動 + 怠速／高轉／引擎煞車細微機械震顫
      const t = this.engineElapsedSec;
      const startupVib = this.currentVehicleStartupVib;
      const idleMechVib = this.currentVehicleStalled
        ? 0.0045
        : 0.0014 +
          (this.currentVehicleGearRpm > 0.72 ? (this.currentVehicleGearRpm - 0.72) * 0.0055 : 0) +
          this.currentVehicleEngineBrakeLoad * 0.0024;
      const vibAmp = startupVib * 0.022 + idleMechVib;
      const vibLocalX = (Math.sin(t * 43) * 0.65 + Math.cos(t * 71) * 0.35) * vibAmp;
      const vibLocalY = (Math.cos(t * 53) * 0.7 + Math.sin(t * 89) * 0.3) * vibAmp * 1.15;
      const vibWorldX = vibLocalX * cosV;
      const vibWorldZ = -vibLocalX * sinV;
      cockpitVibRoll =
        v.visual.bodyPivot.rotation.z * 0.52 +
        startupVib * Math.sin(t * 49) * 0.007;

      const cornerPreviewYaw = yaw + v.steerAngle * 0.1 * speedRatio;
      _vec3B.set(
        targetX + worldOffsetX + vibWorldX,
        targetY + eye.y + bodyBounce + vibLocalY,
        targetZ + worldOffsetZ + vibWorldZ
      );
      const lookPitchY = -Math.tan(this.camPitchOffset - 0.08) * 14 - v.visual.bodyPivot.rotation.x * 3.2;
      _vec3C.set(
        _vec3B.x + Math.sin(cornerPreviewYaw) * 18,
        _vec3B.y - 0.52 + lookPitchY + vibLocalY * 0.65,
        _vec3B.z + Math.cos(cornerPreviewYaw) * 18
      );
      this.camPos.copy(_vec3B);
      this.camLook.copy(_vec3C);
    } else if (inFootFirstPerson) {
      const isMoving = this.lastAnimState === 'walk' || this.lastAnimState === 'run';
      const bobAmp = this.lastAnimState === 'run' ? 0.042 : isMoving ? 0.026 : 0.006;
      const bobRate = this.lastAnimState === 'run' ? 1.15 : isMoving ? 1.0 : 0;
      const headBobY = isMoving
        ? Math.sin(this.walkAnimTime * bobRate) * bobAmp
        : Math.sin(this.engineElapsedSec * 2.2) * bobAmp;
      const headSwayX = isMoving ? Math.cos(this.walkAnimTime * bobRate * 0.5) * (bobAmp * 0.6) : 0;
      const cosF = Math.cos(this.freeCamYaw);
      const sinF = Math.sin(this.freeCamYaw);
      _vec3B.set(
        targetX + headSwayX * cosF,
        targetY + 1.14 + headBobY,
        targetZ - headSwayX * sinF
      );
      const pitchRad = THREE.MathUtils.clamp((0.14 - this.camPitchOffset) * 1.48, -0.82, 0.88);
      const horizDist = Math.cos(pitchRad) * 18;
      _vec3C.set(
        _vec3B.x + Math.sin(this.freeCamYaw) * horizDist,
        _vec3B.y + Math.sin(pitchRad) * 18,
        _vec3B.z + Math.cos(this.freeCamYaw) * horizDist
      );
      this.camPos.lerp(_vec3B, 1 - Math.exp(-26 * dt));
      this.camLook.lerp(_vec3C, 1 - Math.exp(-28 * dt));
      cockpitVibRoll = isMoving ? Math.sin(this.walkAnimTime * bobRate * 0.5) * 0.008 : 0;
    } else if (this.currentVehicle && this.cameraMode === 'hood') {
      _vec3B.set(
        targetX + Math.sin(yaw) * 1.1,
        targetY + 1.55,
        targetZ + Math.cos(yaw) * 1.1
      );
      _vec3C.set(
        targetX + Math.sin(yaw) * 20,
        targetY + 1.2,
        targetZ + Math.cos(yaw) * 20
      );
      this.camPos.copy(_vec3B);
      this.camLook.copy(_vec3C);
    } else {
      const drivePullback =
        this.currentVehicle && !interior && this.cameraMode === 'chase'
          ? speedRatio * (this.platform === 'mobile' ? 0.75 : 1.15)
          : 0;
      const dist = (interior
        ? this.currentVehicle
          ? 4.6
          : 2.4
        : this.cameraMode === 'cinematic'
          ? 18
          : this.currentVehicle
            ? this.platform === 'mobile'
              ? 8.8
              : 10.2
            : 5.6) + drivePullback;
      const height = interior
        ? Math.min(interior.ceilingY - 0.85, this.currentVehicle ? 2.1 : 1.58)
        : this.cameraMode === 'cinematic'
          ? 7.5
          : (this.currentVehicle ? 3.8 : 2.6) + this.camPitchOffset * 4.5;

      const cornerOrbitYaw =
        this.currentVehicle && !interior && this.cameraMode === 'chase'
          ? yaw - this.currentVehicle.driftAngle * 0.24
          : yaw;
      let desiredX = targetX - Math.sin(cornerOrbitYaw) * dist;
      let desiredZ = targetZ - Math.cos(cornerOrbitYaw) * dist;
      const desiredY = targetY + height;

      if (interior && !this.currentVehicle) {
        desiredX = THREE.MathUtils.clamp(desiredX, interior.minX + 0.5, interior.maxX - 0.5);
        desiredZ = THREE.MathUtils.clamp(desiredZ, interior.minZ + 0.5, interior.maxZ - 0.5);
      }

      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredX, interior ? 12 : 8, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredY, interior ? 12 : 7, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredZ, interior ? 12 : 8, dt);

      const lookAhead = interior ? 2.2 : this.currentVehicle ? 4.8 : 1.5;
      const cornerLookYaw =
        this.currentVehicle && !interior && this.cameraMode === 'chase'
          ? yaw + this.currentVehicle.steerAngle * 0.14 * speedRatio - this.currentVehicle.driftAngle * 0.18
          : yaw;
      _vec3C.set(
        targetX + Math.sin(cornerLookYaw) * lookAhead,
        targetY + (interior ? 1.25 : 1.4),
        targetZ + Math.cos(cornerLookYaw) * lookAhead
      );
      this.camLook.lerp(_vec3C, 1 - Math.exp(-12 * dt));
    }

    if (this.shakeIntensity > 0.005) {
      const shakeScale = inFirstPerson ? 0.45 : 1.0;
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * this.shakeIntensity * shakeScale,
        this.camPos.y + (Math.random() - 0.5) * this.shakeIntensity * shakeScale,
        this.camPos.z + (Math.random() - 0.5) * this.shakeIntensity * shakeScale
      );
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 10, dt);
    } else {
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camLook);
    if (inFirstPerson && Math.abs(cockpitVibRoll) > 0.0002) {
      this.camera.rotateZ(cockpitVibRoll);
    }
  }

  private allocParticleSlot(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    maxLife: number,
    scaleStart: number,
    scaleEnd: number,
    colorHex: number
  ): void {
    const slot = this.particlePool[this.particlePoolCursor];
    this.particlePoolCursor = (this.particlePoolCursor + 1) % PARTICLE_POOL_SIZE;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.gravity = gravity;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.scaleStart = scaleStart;
    slot.scaleEnd = scaleEnd;
    _colorA.setHex(colorHex);
    slot.r = _colorA.r;
    slot.g = _colorA.g;
    slot.b = _colorA.b;
    this.particleBufferDirty = true;
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed: number
  ): void {
    const budget = this.platform === 'desktop' ? count : this.platform === 'tablet' ? Math.min(count, 8) : Math.min(count, 5);
    for (let i = 0; i < budget; i++) {
      this.allocParticleSlot(
        x,
        y,
        z,
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.6 + 0.8,
        (Math.random() - 0.5) * speed,
        0,
        0.45 + Math.random() * 0.35,
        0.55,
        2.2,
        colorHex
      );
    }
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    _quatA.copy(this.camera.quaternion);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      anyActive = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.particlePoolMesh.setMatrixAt(i, _zeroScaleMat);
        continue;
      }
      const t = p.life / p.maxLife;
      if (p.gravity !== 0) {
        p.vy -= p.gravity * dt;
      }
      p.x += p.vx * dt;
      p.y = Math.max(0.04, p.y + p.vy * dt);
      p.z += p.vz * dt;
      // 結尾自然縮小淡出，保持 InstancedMesh 單一 Draw Call 零 GC
      const fadeEnvelope = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
      const s = THREE.MathUtils.lerp(p.scaleStart, p.scaleEnd, t) * Math.max(0.05, fadeEnvelope);
      _vec3A.set(p.x, p.y, p.z);
      _vec3Scale.set(s, s, s);
      _mat4A.compose(_vec3A, _quatA, _vec3Scale);
      this.particlePoolMesh.setMatrixAt(i, _mat4A);
      const bright = 1 - t * 0.45;
      _colorA.setRGB(p.r * bright, p.g * bright, p.b * bright);
      this.particlePoolMesh.setColorAt(i, _colorA);
    }
    if (anyActive || this.particleBufferDirty) {
      this.particlePoolMesh.instanceMatrix.needsUpdate = true;
      if (this.particlePoolMesh.instanceColor) this.particlePoolMesh.instanceColor.needsUpdate = true;
      this.particleBufferDirty = false;
    }
  }

  private updateDistanceShadowLodAndSsao(
    dt: number,
    focusX: number,
    focusZ: number,
    speedKmh: number
  ): void {
    this.shadowLodAccum += dt;
    if (this.shadowLodAccum < 0.16) return;
    this.shadowLodAccum = 0;

    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    const camY = this.camera.position.y;
    const allowDynamic = !this.isSoftwareGl && this.sunLight.castShadow;
    const thresholds = getShadowLodThresholds(this.aaaPreset, this.visRangeScale);

    let dynCount = 0;
    let bakedCount = 0;

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.visual.root.visible) continue;
      const dx = v.x - camX;
      const dz = v.z - camZ;
      const tier =
        allowDynamic && v.occupiedByPlayer
          ? 'dynamic'
          : allowDynamic
            ? evaluateShadowLodTier(dx * dx + dz * dz, thresholds.vehicleDynamicDist)
            : 'baked';
      applyShadowLodVisual(v.visual.shadowCasters, v.visual.contactShadow, tier, allowDynamic);
      if (tier === 'dynamic') dynCount++;
      else bakedCount++;
    }

    if (!this.currentVehicle && this.playerVisual.root.visible) {
      const pTier = allowDynamic ? 'dynamic' : 'baked';
      applyShadowLodVisual(
        this.playerVisual.shadowCasters,
        this.playerVisual.contactShadow,
        pTier,
        allowDynamic
      );
      if (pTier === 'dynamic') dynCount++;
      else bakedCount++;
    }

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.visual.root.visible) continue;
      const dx = p.visual.root.position.x - camX;
      const dz = p.visual.root.position.z - camZ;
      const tier = allowDynamic
        ? evaluateShadowLodTier(dx * dx + dz * dz, thresholds.humanDynamicDist)
        : 'baked';
      applyShadowLodVisual(p.visual.shadowCasters, p.visual.contactShadow, tier, allowDynamic);
      if (tier === 'dynamic') dynCount++;
      else bakedCount++;
    }

    for (let i = 0; i < this.policeOfficers.length; i++) {
      const off = this.policeOfficers[i];
      if (!off.alive || !off.visual.root.visible) continue;
      const dx = off.x - camX;
      const dz = off.z - camZ;
      const tier = allowDynamic
        ? evaluateShadowLodTier(dx * dx + dz * dz, thresholds.humanDynamicDist)
        : 'baked';
      applyShadowLodVisual(off.visual.shadowCasters, off.visual.contactShadow, tier, allowDynamic);
      if (tier === 'dynamic') dynCount++;
      else bakedCount++;
    }

    const streamedShadow = this.aaaStreamer.applyShadowLod(
      camX,
      camZ,
      thresholds.propDynamicDist,
      allowDynamic
    );
    const customShadow = this.aaaAssetManager.applyShadowLod(
      camX,
      camZ,
      thresholds.propDynamicDist,
      allowDynamic
    );
    this.shadowDynamicCount = dynCount + streamedShadow.dynamicCount + customShadow.dynamicCount;
    this.shadowBakedCount = bakedCount + streamedShadow.bakedCount + customShadow.bakedCount;

    const focusY = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const focusDist = Math.hypot(focusX - camX, focusY - camY, focusZ - camZ);
    const nextSsao = evaluateAdaptiveSsaoTier(
      this.aaaPreset,
      this.isSoftwareGl,
      this.ssaoEnabled,
      focusDist,
      speedKmh,
      this.currentFps
    );

    if (this.ssaoPass) {
      const highSpeedBypass = speedKmh > 72;
      this.ssaoPass.enabled = !highSpeedBypass && nextSsao.tier !== 'off';
      this.ssaoPass.kernelRadius = nextSsao.kernelRadius;
      this.ssaoPass.minDistance = nextSsao.minDistance;
      this.ssaoPass.maxDistance = nextSsao.maxDistance;
      if (!highSpeedBypass && nextSsao.tier !== 'off' && nextSsao.tier !== this.currentSsaoTier) {
        this.ssaoPass.ssaoScale = nextSsao.resolutionScale;
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        const pr = this.renderer.getPixelRatio();
        this.ssaoPass.setSize(w * pr, h * pr);
      }
      this.currentSsaoTier = highSpeedBypass ? 'off' : nextSsao.tier;
    } else {
      this.currentSsaoTier = 'off';
    }
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastTimer = 4.0;
  }

  private pushHudSnapshot(): void {
    if (!this.loadingState.ready || !this.world || !this.playerVisuals || !this.aaaStreamer) {
      this.onHudUpdate({
        loading: { ...this.loadingState },
        phase: this.phase,
        wastedReason: this.wastedReason,
        platform: this.platform,
        timeOfDay: this.timeOfDay,
        worldHour: this.worldHour,
        autoTimeCycle: this.autoTimeCycle,
        timeCycleSpeed: this.timeCycleSpeed,
        timePhaseLabel: formatTimePhaseLabel(this.worldHour),
        weather: this.weather.state,
        weatherLabel: WEATHER_LABEL[this.weather.state],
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
        renderScale: this.renderScale,
        cameraMode: this.cameraMode,
        protagonist: this.activeProtagonist,
        protagonistName: this.activeProtagonist === 'ahhai' ? '阿海 Ah-Hai' : '小嵐 Xiao-Lan',
        skyZoomActive: false,
        bloomEnabled: this.bloomEnabled,
        activeTool: this.activeTool,
        weapons: {
          activeWeapon: this.weaponInventory.activeWeapon,
          ownedWeapons: [...this.weaponInventory.ownedWeapons],
          ammo: { ...this.weaponInventory.ammo },
        },
        flashlightOn: this.flashlightOn,
        radioStation: this.audio.getRadioStation(),
        radioLabel: this.audio.getRadioLabel(),
        cash: this.cash,
        health: Math.round(this.health),
        armor: Math.round(this.armor),
        hitFlash: 0,
        wantedLevel: 0,
        wantedCooldown: 0,
        policeAlert: {
          mode: 'idle',
          threat: 0,
          inSight: false,
          activeUnits: 0,
          cooldownRatio: 0,
          lastKnownX: this.playerX,
          lastKnownZ: this.playerZ,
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
        transmissionMode: this.transmissionMode,
        isShifting: false,
        throttleInput: false,
        brakeInput: false,
        engineStalled: false,
        nitro: Math.round(this.nitro),
        district: '嘉義縣布袋鎮',
        bgmLabel: this.audio.getBgmLabel(),
        bgmEnabled: this.audio.isBgmEnabled(),
        nearVehiclePrompt: null,
        nearActionPrompt: null,
        playerX: this.playerX,
        playerZ: this.playerZ,
        playerYaw: this.playerYaw,
        camYaw: this.freeCamYaw,
        packagesFound: 0,
        packagesTotal: 24,
        salvageFound: 0,
        salvageTotal: 10,
        speedTrapsCleared: 0,
        saltBags: this.saltBags,
        saltDryingActive: false,
        saltDryingProgress: 0,
        saltDryingSecondsLeft: 0,
        mission: { ...this.mission },
        missionTask: null,
        missionCutscene: null,
        story: {
          chapter: 1,
          totalChapters: BUDAI_STORY_CHAPTERS.length,
          chapterTitle: BUDAI_STORY_CHAPTERS[0].title,
          objective: BUDAI_STORY_CHAPTERS[0].objective,
          targetX: BUDAI_STORY_CHAPTERS[0].targetX,
          targetZ: BUDAI_STORY_CHAPTERS[0].targetZ,
          completed: false,
          activeDialogue: null,
        },
        intro: {
          shotIndex: 0,
          progress: 0,
          captionTitle: this.introCaptionTitle,
          captionSubtitle: this.introCaptionSubtitle,
        },
        lockpick: {
          ...this.lockpick,
          pinsUnlocked: [...this.lockpick.pinsUnlocked],
        },
        workshop: {
          vehicleId: null,
          vehicleName: '尚未選取車輛',
          vehicleKind: null,
          paintHex: 0x111827,
          paintFinish: 'gloss',
          rimStyle: 'classic_5spoke',
          rimColorHex: 0xd4d8e0,
          spoilerStyle: 'none',
          neonColorHex: null,
          hornStyle: 'standard',
          accelLevel: 0,
          topSpeedLevel: 0,
          handlingLevel: 0,
          nitroLevel: 0,
          maxUpgradeLevel: WORKSHOP_MAX_UPGRADE_LEVEL,
          baseAccel: 0,
          baseMaxSpeedKmh: 0,
          effectiveAccel: 0,
          effectiveMaxSpeedKmh: 0,
          effectiveTurnSpeed: 0,
        },
        gpsTarget: null,
        blips: [],
        toastMessage: this.toastMessage,
        isMuted: this.audio.isMuted(),
        fps: this.currentFps,
        gtaFlags: { ...this.gtaFlags },
        perfMetrics: this.profiler.computeSnapshot(0, 0, 0, 0),
        rainScreenIntensity: 0,
        mpConnected: false,
        mpConnecting: false,
        mpClientId: this.mpClientId,
        mpRoom: this.mpRoom,
        mpPlayerName: this.mpPlayerName,
        mpPlayers: [],
        mpChat: [],
        hasLocalSave: this.saveSlots.length > 0,
        lastSavedAt: this.lastSavedAt,
        saveSlots: this.saveSlots,
        cloudUser: this.cloudUser,
        cloudSyncing: this.cloudSyncing,
        aaaStats: {
          preset: this.aaaPreset,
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
        aaaShowcaseCatalog: AAA_PREFAB_CATALOG,
        customModels: [],
      });
      return;
    }

    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const yaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;

    let nearVehiclePrompt: string | null = null;
    if (!this.currentVehicle) {
      let bestDist = 7.2;
      for (const v of this.vehicles) {
        const maxRange = v.kind === 'boat' ? 7.2 : 4.8;
        const d = Math.hypot(v.x - px, v.z - pz);
        if (d < maxRange && d < bestDist) {
          bestDist = d;
          nearVehiclePrompt = v.exploded
            ? `${v.name} [已爆炸報廢]`
            : v.isParkedLocked
              ? `按 F 撬鎖／敲破車窗偷車：${v.name} [已上鎖]`
              : v.kind === 'boat'
                ? `按 F 登船駕艇：${v.name}`
                : `按 F 上車：${v.name}`;
        }
      }
    }

    let nearActionPrompt: string | null = null;
    for (const ia of this.world.interiorActions) {
      if (
        Math.abs(px - ia.x) > ia.radius ||
        Math.abs(pz - ia.z) > ia.radius ||
        (ia.y !== undefined && Math.abs(py - ia.y) > 4.5)
      ) {
        continue;
      }
      if (Math.hypot(px - ia.x, pz - ia.z) < ia.radius) {
        if (ia.actionType === 'salt_dry' && this.saltDryingActive) {
          const left = Math.max(1, Math.ceil(this.saltDryingDuration - this.saltDryingElapsed));
          nearActionPrompt = `正在日曬結晶中... 剩 ${left} 秒 (收成 +5 包海鹽)`;
        } else if (ia.actionType === 'salt_sell') {
          const batches = Math.floor(this.saltBags / 5);
          nearActionPrompt =
            batches >= 1
              ? `按 E 賣出 ${batches * 5} 包海鹽 (+$${batches * 200})`
              : `目前有 ${this.saltBags} 包海鹽 (需滿 5 包才可賣 $200)`;
        } else {
          nearActionPrompt = ia.prompt;
        }
        break;
      }
    }
    const missionTaskHud = this.buildMissionTaskHudState(px, pz);
    if (!nearActionPrompt && missionTaskHud?.inZone) {
      nearActionPrompt = missionTaskHud.holdKeyLabel;
    } else if (!nearActionPrompt && !this.mission.active) {
      for (const m of this.world.missionTriggers) {
        if (Math.hypot(px - m.x, pz - m.z) < 7.0) {
          nearActionPrompt = m.label;
          break;
        }
      }
    }

    if (!this.staticWorldBlips) {
      const staticList: MinimapBlip[] = [
        {
          x: this.world.sprayZone.x,
          z: this.world.sprayZone.z,
          type: 'spray',
          color: '#22c55e',
        },
        {
          x: this.world.gunShopZone.x,
          z: this.world.gunShopZone.z,
          type: 'gunshop',
          color: '#f97316',
          label: '布袋槍店',
        },
        {
          x: this.world.fuelZone.x,
          z: this.world.fuelZone.z,
          type: 'gas',
          color: '#ef4444',
        },
        { x: 700, z: -610, type: 'salt', color: '#f8fafc', label: '洲南曬鹽' },
        { x: -1720, z: 13000, type: 'salt', color: '#f8fafc', label: '井仔腳曬鹽' },
      ];
      for (const sc of this.world.schoolCampuses) {
        staticList.push({
          x: sc.x,
          z: sc.z,
          type: 'school',
          color: sc.accentColor,
          label: sc.shortName,
        });
      }
      this.staticWorldBlips = staticList;
    }

    const blips: MinimapBlip[] = [...this.staticWorldBlips];
    if (this.gpsTarget) {
      blips.push({
        x: this.gpsTarget.x,
        z: this.gpsTarget.z,
        type: 'gps',
        color: '#38bdf8',
      });
    }
    if (this.mission.active) {
      blips.push({
        x: this.mission.targetX,
        z: this.mission.targetZ,
        type: 'mission',
        color: '#facc15',
        emphasis: true,
      });
    } else {
      for (const m of this.world.missionTriggers) {
        blips.push({ x: m.x, z: m.z, type: 'mission', color: '#facc15' });
      }
    }
    const activeCh =
      !this.storyCompleted && this.storyChapterIndex < BUDAI_STORY_CHAPTERS.length
        ? BUDAI_STORY_CHAPTERS[this.storyChapterIndex]
        : null;
    if (activeCh) {
      blips.push({
        x: activeCh.targetX,
        z: activeCh.targetZ,
        type: 'story',
        color: '#f43f5e',
      });
    }

    for (const v of this.vehicles) {
      if (v.isPolice && !v.occupiedByPlayer) {
        blips.push({ x: v.x, z: v.z, type: 'police', color: '#ef4444' });
      } else if (v.kind === 'boat' && !v.occupiedByPlayer) {
        blips.push({ x: v.x, z: v.z, type: 'boat', color: '#38bdf8', label: v.name });
      }
    }
    for (const off of this.policeOfficers) {
      if (off.alive) {
        blips.push({ x: off.x, z: off.z, type: 'officer', color: '#fb7185', label: '持槍警員' });
      }
    }
    for (const sal of this.world.seaSalvageItems) {
      if (!sal.collected) {
        blips.push({ x: sal.x, z: sal.z, type: 'salvage', color: '#0ea5e9', label: '海上打撈' });
      }
    }
    for (const tr of this.world.speedTrapGates) {
      if (!tr.cleared) {
        blips.push({ x: tr.x, z: tr.z, type: 'speedtrap', color: '#f59e0b', label: tr.name });
      }
    }

    const mpPlayersHud: RemotePlayerHud[] = [];
    for (const entry of this.remotePlayers.values()) {
      const s = entry.state;
      mpPlayersHud.push({
        id: s.id,
        name: s.name,
        protagonist: s.protagonist,
        x: s.x,
        z: s.z,
        district: s.district,
        inVehicle: s.inVehicle,
        vehicleName: s.vehicleName,
      });
      blips.push({
        x: s.x,
        z: s.z,
        type: 'player',
        color: '#22d3ee',
        label: s.name,
      });
    }

    const story: StoryState = {
      chapter: this.storyCompleted ? BUDAI_STORY_CHAPTERS.length : this.storyChapterIndex + 1,
      totalChapters: BUDAI_STORY_CHAPTERS.length,
      chapterTitle: activeCh ? activeCh.title : '全主線章節完成',
      objective: activeCh ? activeCh.objective : '恭喜通關！繼續暢遊布袋海岸與台南北門支線及曬鹽賺錢',
      targetX: activeCh ? activeCh.targetX : -92,
      targetZ: activeCh ? activeCh.targetZ : 16,
      completed: this.storyCompleted,
      activeDialogue: this.activeDialogue,
    };

    const intro: IntroState = {
      shotIndex: this.introShotIndex,
      progress: THREE.MathUtils.clamp(this.introElapsed / this.introDuration, 0, 1),
      captionTitle: this.introCaptionTitle,
      captionSubtitle: this.introCaptionSubtitle,
    };

    const activeCamYaw = this.currentVehicle
      ? this.currentVehicle.yaw + this.camYawOffset
      : this.freeCamYaw;

    const phys = interpolateWeatherDrivingPhysics(this.weather.state, this.weather.levels.wetness);
    const workshopVeh = this.getWorkshopTargetVehicle();
    const baseSpecs = workshopVeh ? getBaseSpecsForKind(workshopVeh.kind) : null;
    const workshop: VehicleWorkshopState = workshopVeh && baseSpecs
      ? {
          vehicleId: workshopVeh.id,
          vehicleName: workshopVeh.name,
          vehicleKind: workshopVeh.kind,
          paintHex: workshopVeh.colorHex,
          paintFinish: workshopVeh.paintFinish,
          rimStyle: workshopVeh.rimStyle,
          rimColorHex: workshopVeh.rimColorHex,
          spoilerStyle: workshopVeh.spoilerStyle,
          neonColorHex: workshopVeh.neonColorHex,
          hornStyle: workshopVeh.hornStyle,
          accelLevel: workshopVeh.accelLevel,
          topSpeedLevel: workshopVeh.topSpeedLevel,
          handlingLevel: workshopVeh.handlingLevel,
          nitroLevel: workshopVeh.nitroLevel,
          maxUpgradeLevel: WORKSHOP_MAX_UPGRADE_LEVEL,
          baseAccel: baseSpecs.accel,
          baseMaxSpeedKmh: Math.round(baseSpecs.maxSpeed * 3.8),
          effectiveAccel: workshopVeh.accel,
          effectiveMaxSpeedKmh: Math.round(workshopVeh.maxSpeed * 3.8),
          effectiveTurnSpeed: Number(workshopVeh.turnSpeed.toFixed(2)),
        }
      : {
          vehicleId: null,
          vehicleName: '尚未選取車輛',
          vehicleKind: null,
          paintHex: 0x111827,
          paintFinish: 'gloss',
          rimStyle: 'classic_5spoke',
          rimColorHex: 0xd4d8e0,
          spoilerStyle: 'none',
          neonColorHex: null,
          hornStyle: 'standard',
          accelLevel: 0,
          topSpeedLevel: 0,
          handlingLevel: 0,
          nitroLevel: 0,
          maxUpgradeLevel: WORKSHOP_MAX_UPGRADE_LEVEL,
          baseAccel: 0,
          baseMaxSpeedKmh: 0,
          effectiveAccel: 0,
          effectiveMaxSpeedKmh: 0,
          effectiveTurnSpeed: 0,
        };

    const weatherSummary = this.weather.getTransitionSummary();
    this.onHudUpdate({
      loading: { ...this.loadingState },
      phase: this.phase,
      wastedReason: this.wastedReason,
      platform: this.platform,
      timeOfDay: this.timeOfDay,
      worldHour: this.worldHour,
      autoTimeCycle: this.autoTimeCycle,
      timeCycleSpeed: this.timeCycleSpeed,
      timePhaseLabel: formatTimePhaseLabel(this.worldHour),
      weather: this.weather.state,
      weatherLabel: WEATHER_LABEL[this.weather.state],
      weatherNextLabel: weatherSummary.isTransitioning ? weatherSummary.nextLabel : null,
      weatherTransitioning: weatherSummary.isTransitioning,
      roadWetness: phys.roadWetness,
      tireGrip: Number(this.currentTireGrip.toFixed(2)),
      surfaceType: this.currentSurfaceType,
      tireSlipIntensity: Number(this.currentTireSlip.toFixed(2)),
      counterSteerActive: Boolean(this.currentVehicle && this.currentVehicle.kind !== 'boat' && this.currentCounterSteerActive),
      counterSteerIntensity: this.currentVehicle && this.currentVehicle.kind !== 'boat'
        ? Number(this.currentCounterSteerIntensity.toFixed(3))
        : 0,
      counterSteerCompensation: this.currentVehicle && this.currentVehicle.kind !== 'boat'
        ? Number(this.currentCounterSteerComp.toFixed(3))
        : 0,
      driftAngleDeg: this.currentVehicle && this.currentVehicle.kind !== 'boat'
        ? Number(this.currentDriftAngleDeg.toFixed(1))
        : 0,
      renderScale: this.renderScale,
      cameraMode: this.cameraMode,
      protagonist: this.activeProtagonist,
      protagonistName: this.activeProtagonist === 'ahhai' ? '阿海 Ah-Hai' : '小嵐 Xiao-Lan',
      skyZoomActive: this.skyZoomTimer > 0,
      bloomEnabled: this.bloomEnabled,
      activeTool: this.activeTool,
      weapons: {
        activeWeapon: this.weaponInventory.activeWeapon,
        ownedWeapons: [...this.weaponInventory.ownedWeapons],
        ammo: { ...this.weaponInventory.ammo },
      },
      flashlightOn: this.flashlightOn,
      radioStation: this.audio.getRadioStation(),
      radioLabel: this.audio.getRadioLabel(),
      cash: this.cash,
      health: Math.round(this.health),
      armor: Math.round(this.armor),
      hitFlash: Number(this.hitFlashTimer.toFixed(2)),
      wantedLevel: this.wantedLevel,
      wantedCooldown: Math.ceil(this.wantedCooldown),
      policeAlert: {
        mode: this.policeSearchMode,
        threat: Math.round(this.policeThreat),
        inSight: this.policeInSight,
        activeUnits: this.policeActiveUnits,
        cooldownRatio:
          this.wantedLevel > 0
            ? Math.max(0, Math.min(1, this.wantedCooldown / WANTED_COOLDOWN_MAX_SEC))
            : 0,
        lastKnownX: this.lastKnownPlayerX,
        lastKnownZ: this.lastKnownPlayerZ,
      },
      inVehicle: Boolean(this.currentVehicle),
      vehicleName: this.currentVehicle?.name ?? '步行探索',
      vehicleKind: this.currentVehicle?.kind ?? null,
      vehicleDamage: this.currentVehicle ? Number((this.currentVehicle.damage ?? 0).toFixed(2)) : 0,
      speedKmh: this.currentVehicle ? Math.round(Math.abs(this.currentVehicle.speed) * 3.8) : 0,
      engineRpm: this.currentVehicle ? Number(this.currentVehicleGearRpm.toFixed(3)) : 0,
      currentGear: this.currentVehicle ? this.currentVehicleGear : 1,
      gearMaxSpeedKmh: this.currentVehicle ? this.currentGearMaxSpeedKmh : 0,
      revLimiterActive: this.currentVehicle ? this.currentRevLimiterActive : false,
      transmissionMode: this.transmissionMode,
      isShifting: this.currentVehicle ? this.currentVehicleShifting : false,
      throttleInput: this.currentVehicle ? this.currentThrottleInput : false,
      brakeInput: this.currentVehicle ? this.currentBrakeInput : false,
      engineStalled: this.currentVehicle ? this.currentVehicleStalled : false,
      nitro: Math.round(this.nitro),
      district: this.world.getDistrictAt(px, pz, py),
      bgmLabel: this.audio.getBgmLabel(),
      bgmEnabled: this.audio.isBgmEnabled(),
      nearVehiclePrompt,
      nearActionPrompt,
      playerX: px,
      playerZ: pz,
      playerYaw: yaw,
      camYaw: activeCamYaw,
      packagesFound: this.packagesFound,
      packagesTotal: this.world.collectibles.length,
      salvageFound: this.salvageFound,
      salvageTotal: this.world.seaSalvageItems.length,
      speedTrapsCleared: this.speedTrapsCleared,
      saltBags: this.saltBags,
      saltDryingActive: this.saltDryingActive,
      saltDryingProgress: this.saltDryingActive
        ? THREE.MathUtils.clamp(this.saltDryingElapsed / this.saltDryingDuration, 0, 1)
        : 0,
      saltDryingSecondsLeft: this.saltDryingActive
        ? Math.max(0, Math.ceil(this.saltDryingDuration - this.saltDryingElapsed))
        : 0,
      mission: { ...this.mission },
      missionTask: missionTaskHud,
      missionCutscene: this.buildMissionCutsceneHudState(),
      story,
      intro,
      lockpick: {
        ...this.lockpick,
        pinsUnlocked: [...this.lockpick.pinsUnlocked],
      },
      workshop,
      gpsTarget: this.gpsTarget,
      blips,
      toastMessage: this.toastMessage,
      isMuted: this.audio.isMuted(),
      fps: this.currentFps,
      gtaFlags: { ...this.gtaFlags },
      perfMetrics: this.profiler.computeSnapshot(
        this.renderer.info.render.calls,
        this.renderer.info.render.triangles,
        this.renderer.info.memory.geometries,
        this.renderer.info.memory.textures
      ),
      rainScreenIntensity:
        this.gtaFlags.visualAtmosphere && !this.getCurrentInteriorZone(px, py, pz)
          ? Number(
              Math.min(
                1,
                Math.max(this.weather.levels.rain, this.weather.levels.storm) *
                  (this.currentVehicle && this.currentVehicle.kind !== 'scooter' ? 1.0 : 0.65)
              ).toFixed(2)
            )
          : 0,
      mpConnected: this.mpConnected,
      mpConnecting: this.mpConnecting,
      mpClientId: this.mpClientId,
      mpRoom: this.mpRoom,
      mpPlayerName: this.mpPlayerName,
      mpPlayers: mpPlayersHud,
      mpChat: [...this.mpChat],
      hasLocalSave: this.saveSlots.length > 0,
      lastSavedAt: this.lastSavedAt,
      saveSlots: this.saveSlots,
      cloudUser: this.cloudUser,
      cloudSyncing: this.cloudSyncing,
      aaaStats: buildAaaStats(
        this.aaaPreset,
        this.aaaStreamer,
        this.aaaAssetManager,
        this.renderer.info,
        {
          shadowDynamicCount: this.shadowDynamicCount,
          shadowBakedCount: this.shadowBakedCount,
          ssaoTier: this.currentSsaoTier,
          ssaoEnabled: this.ssaoEnabled,
          compressedCodec: this.lastCompressionReport.codec,
          compressedTexturesCount: this.lastCompressionReport.texturesCompressed,
          vramSavedMb: this.lastCompressionReport.memorySavedMb,
        }
      ),
      aaaShowcaseCatalog: AAA_PREFAB_CATALOG,
      customModels: this.aaaAssetManager.getSummaries(),
    });
  }

  private buildMissionTaskHudState(px: number, pz: number): MissionTaskHudState | null {
    if (!this.mission.active) return null;
    const cfg = resolveMissionTaskConfig(this.mission.id, this.mission.missionStage ?? 'main');
    const dist = Math.hypot(px - this.mission.targetX, pz - this.mission.targetZ);
    const radius = this.getMissionZoneRadius(this.mission.id);
    return {
      active: true,
      kind: cfg.kind,
      prompt: cfg.prompt,
      progress: Number(this.missionTaskProgress.toFixed(3)),
      inZone: dist < radius,
      holdKeyLabel: cfg.holdKeyLabel,
    };
  }

  private buildMissionCutsceneHudState(): MissionCutsceneState | null {
    const preset = this.missionCutsceneActive;
    if (!preset) return null;
    const totalDur = Math.max(0.5, preset.durationSec);
    const shotCount = Math.max(1, preset.shots.length);
    const shotIndex = Math.min(shotCount - 1, Math.floor((this.missionCutsceneElapsed / totalDur) * shotCount));
    return {
      active: true,
      badge: preset.badge,
      title: preset.title,
      speaker: preset.speaker,
      subtitle: preset.subtitle,
      accentColor: preset.accentColor,
      progress: THREE.MathUtils.clamp(this.missionCutsceneElapsed / totalDur, 0, 1),
      shotIndex,
      totalShots: shotCount,
    };
  }

  public dispose(): void {
    this.saveToLocalSync();
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.mpReconnectTimer !== null) {
      clearTimeout(this.mpReconnectTimer);
      this.mpReconnectTimer = null;
    }
    try {
      this.mpWs?.close();
    } catch {
      // ignore close error
    }
    this.clearAllRemotePlayers();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    window.removeEventListener('pagehide', this.onBeforeUnload);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    this.clearPoliceCombat();
    this.clearRoadblocks();
    this.cleanupAllPedestrianInteractions();
    this.roadblockConcreteGeo?.dispose();
    this.roadblockBeaconGeo?.dispose();
    this.roadblockConcreteMat?.dispose();
    this.roadblockStripeMat?.dispose();
    this.roadblockConcreteGeo = null;
    this.roadblockBeaconGeo = null;
    this.roadblockConcreteMat = null;
    this.roadblockStripeMat = null;
    if (this.policeHeliGroup) {
      disposeOwnedObject3D(this.policeHeliGroup);
      this.scene.remove(this.policeHeliGroup);
      this.policeHeliGroup = null;
    }
    if (this.particlePoolMesh) {
      this.scene.remove(this.particlePoolMesh);
      this.particlePoolMesh.geometry.dispose();
      (this.particlePoolMesh.material as THREE.Material).dispose();
      this.particlePoolMesh.dispose();
    }
    if (this.bulletPoolMesh) {
      this.scene.remove(this.bulletPoolMesh);
      this.bulletPoolMesh.geometry.dispose();
      (this.bulletPoolMesh.material as THREE.Material).dispose();
      this.bulletPoolMesh.dispose();
    }
    if (this.skyDome) {
      this.scene.remove(this.skyDome);
      this.skyDome.geometry.dispose();
      this.skyDomeMat.dispose();
    }
    for (const entry of this.offlineZoneGcQueue) {
      for (const obj of entry.objects) {
        this.scene.remove(obj);
        disposeOwnedObject3D(obj, entry.protectedSet);
      }
    }
    this.offlineZoneGcQueue = [];
    this.audio.dispose();
    this.contactShadowTex?.dispose();
    this.smokeTex?.dispose();
    this.crackedGlassTex?.dispose();
    this.currentEnvRT?.dispose();
    this.studioEnvRT?.dispose();
    this.currentSkyTex?.dispose();
    this.rain?.dispose();
    this.aaaStreamer?.dispose();
    this.aaaAssetManager?.dispose();
    this.aaaPalette?.dispose();
    this.pmremGenerator?.dispose();
    this.world?.dispose();
    for (const tex of this.compressedTexturesToDispose) {
      tex.dispose();
    }
    this.compressedTexturesToDispose = [];
    this.disposePostProcessing();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
