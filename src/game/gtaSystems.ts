// GTA 化開放世界系統與效能剖析純邏輯模組（繁體中文註解）
import {
  FrameTimeSample,
  GtaFeatureFlags,
  HornStyle,
  PerfMetricsSnapshot,
  PoliceSearchMode,
  VehicleKind,
  WeaponId,
  WeatherState,
} from '../types/game';
import {
  TAIWAN_STREET_CAR_VARIANTS,
  TAIWAN_STREET_TAXI_VARIANTS,
  TRAFFIC_VEHICLE_ARCHETYPES,
  TaiwanStreetCarVariant,
} from './worldLayout';

export interface WeaponSpec {
  id: Exclude<WeaponId, 'none'>;
  name: string;
  subtitle: string;
  price: number;
  ammoPackPrice: number;
  ammoPackCount: number;
  initialAmmo: number;
  maxAmmo: number;
  damage: number;
  cooldownSec: number;
  pellets: number;
  spreadRad: number;
  bulletSpeed: number;
  rangeMeters: number;
}

export const GUN_SHOP_ARMOR_PRICE = 200;
export const GUN_SHOP_ARMOR_GAIN = 50;

export const WEAPON_CATALOG: Record<Exclude<WeaponId, 'none'>, WeaponSpec> = {
  pistol: {
    id: 'pistol',
    name: '9mm 海岸防衛手槍',
    subtitle: '精準點射 · 高機動單手配槍',
    price: 350,
    ammoPackPrice: 60,
    ammoPackCount: 24,
    initialAmmo: 36,
    maxAmmo: 240,
    damage: 34,
    cooldownSec: 0.28,
    pellets: 1,
    spreadRad: 0.018,
    bulletSpeed: 96,
    rangeMeters: 95,
  },
  shotgun: {
    id: 'shotgun',
    name: '12G 泵動鎮暴霰彈槍',
    subtitle: '近距 5 連彈丸扇形壓制',
    price: 780,
    ammoPackPrice: 95,
    ammoPackCount: 16,
    initialAmmo: 20,
    maxAmmo: 120,
    damage: 24,
    cooldownSec: 0.72,
    pellets: 5,
    spreadRad: 0.11,
    bulletSpeed: 88,
    rangeMeters: 52,
  },
  smg: {
    id: 'smg',
    name: 'MP9 港區衝鋒槍',
    subtitle: '高速連發 · 中近距離強火力掃射',
    price: 1150,
    ammoPackPrice: 120,
    ammoPackCount: 45,
    initialAmmo: 90,
    maxAmmo: 450,
    damage: 22,
    cooldownSec: 0.11,
    pellets: 1,
    spreadRad: 0.048,
    bulletSpeed: 102,
    rangeMeters: 86,
  },
};

/** 路燈標準高度：等於 5 台汽車高度 (5 × 1.50m = 7.50m) */
export const STREETLAMP_HEIGHT_M = 7.5;

/** 撞擊紅綠燈造成連桿斷裂與燈箱燈罩四散的門檻時速 (km/h) */
export const HIGH_SPEED_SIGNAL_BREAK_KMH = 100;

export const DEFAULT_GTA_FLAGS: GtaFeatureFlags = {
  trafficAi: true,
  pedestrianLife: true,
  wantedPolice: true,
  missions: true,
  vehicleHandling: true,
  spatialAudio: true,
  visualAtmosphere: true,
};

export function createEmptyPerfMetrics(): PerfMetricsSnapshot {
  return {
    avgFps: 60,
    low1PercentFps: 60,
    p95FrameMs: 16.6,
    updateMs: 0,
    renderMs: 0,
    trafficMs: 0,
    pedsMs: 0,
    streamerMs: 0,
    particlesMs: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    frameHistory: [],
  };
}

/**
 * 零 GC 幀時間剖析器：使用預配置 Float32Array(600) 統計平均 FPS、1% Low FPS 與 p95 幀時間
 */
export class FrameProfiler {
  private readonly capacity = 600;
  private readonly samples = new Float32Array(600);
  private readonly updateSamples = new Float32Array(600);
  private readonly renderSamples = new Float32Array(600);
  private readonly scratch = new Float32Array(600);
  private count = 0;
  private writeIdx = 0;
  private totalRecordedFrames = 0;

  private sumUpdateMs = 0;
  private sumRenderMs = 0;
  private sumTrafficMs = 0;
  private sumPedsMs = 0;
  private sumStreamerMs = 0;
  private sumParticlesMs = 0;
  private stageSamples = 0;

  public cachedSnapshot: PerfMetricsSnapshot = createEmptyPerfMetrics();

  public recordFrame(
    frameMs: number,
    updateMs: number,
    renderMs: number,
    trafficMs: number,
    pedsMs: number,
    streamerMs: number,
    particlesMs: number
  ): void {
    const clampedMs = Math.max(0.2, Math.min(250, frameMs));
    this.samples[this.writeIdx] = clampedMs;
    this.updateSamples[this.writeIdx] = Math.max(0, Math.min(250, updateMs));
    this.renderSamples[this.writeIdx] = Math.max(0, Math.min(250, renderMs));
    this.writeIdx = (this.writeIdx + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
    this.totalRecordedFrames++;

    this.sumUpdateMs += updateMs;
    this.sumRenderMs += renderMs;
    this.sumTrafficMs += trafficMs;
    this.sumPedsMs += pedsMs;
    this.sumStreamerMs += streamerMs;
    this.sumParticlesMs += particlesMs;
    this.stageSamples++;
  }

  public computeSnapshot(
    drawCalls: number,
    triangles: number,
    geometries: number,
    textures: number
  ): PerfMetricsSnapshot {
    const n = this.count;
    if (n <= 0) {
      this.cachedSnapshot.drawCalls = drawCalls;
      this.cachedSnapshot.triangles = triangles;
      this.cachedSnapshot.geometries = geometries;
      this.cachedSnapshot.textures = textures;
      return this.cachedSnapshot;
    }

    let sumMs = 0;
    for (let i = 0; i < n; i++) {
      const v = this.samples[i];
      this.scratch[i] = v;
      sumMs += v;
    }
    const view = this.scratch.subarray(0, n);
    view.sort();

    const avgMs = sumMs / n;
    const p95Idx = Math.min(n - 1, Math.floor(n * 0.95));
    const p99Idx = Math.min(n - 1, Math.floor(n * 0.99));
    const p95Ms = view[p95Idx];
    const p99Ms = view[p99Idx];

    const denom = Math.max(1, this.stageSamples);
    this.cachedSnapshot.avgFps = Math.round((1000 / Math.max(1, avgMs)) * 10) / 10;
    this.cachedSnapshot.low1PercentFps = Math.round((1000 / Math.max(1, p99Ms)) * 10) / 10;
    this.cachedSnapshot.p95FrameMs = Math.round(p95Ms * 100) / 100;
    this.cachedSnapshot.updateMs = Math.round((this.sumUpdateMs / denom) * 100) / 100;
    this.cachedSnapshot.renderMs = Math.round((this.sumRenderMs / denom) * 100) / 100;
    this.cachedSnapshot.trafficMs = Math.round((this.sumTrafficMs / denom) * 100) / 100;
    this.cachedSnapshot.pedsMs = Math.round((this.sumPedsMs / denom) * 100) / 100;
    this.cachedSnapshot.streamerMs = Math.round((this.sumStreamerMs / denom) * 100) / 100;
    this.cachedSnapshot.particlesMs = Math.round((this.sumParticlesMs / denom) * 100) / 100;
    this.cachedSnapshot.drawCalls = drawCalls;
    this.cachedSnapshot.triangles = triangles;
    this.cachedSnapshot.geometries = geometries;
    this.cachedSnapshot.textures = textures;

    const historyCount = Math.min(n, 60);
    const history: FrameTimeSample[] = new Array(historyCount);
    const oldestSlot = (this.writeIdx - historyCount + this.capacity) % this.capacity;
    const baseFrameIndex = Math.max(0, this.totalRecordedFrames - historyCount);
    for (let i = 0; i < historyCount; i++) {
      const slot = (oldestSlot + i) % this.capacity;
      const fMs = this.samples[slot];
      history[i] = {
        sampleIndex: baseFrameIndex + i + 1,
        frameMs: Math.round(fMs * 100) / 100,
        updateMs: Math.round(this.updateSamples[slot] * 100) / 100,
        renderMs: Math.round(this.renderSamples[slot] * 100) / 100,
        fps: Math.round((1000 / Math.max(1, fMs)) * 10) / 10,
      };
    }
    this.cachedSnapshot.frameHistory = history;

    // 滑動平均每 120 幀平滑重置分段累積，避免數值遲滯過久
    if (this.stageSamples >= 120) {
      this.sumUpdateMs *= 0.5;
      this.sumRenderMs *= 0.5;
      this.sumTrafficMs *= 0.5;
      this.sumPedsMs *= 0.5;
      this.sumStreamerMs *= 0.5;
      this.sumParticlesMs *= 0.5;
      this.stageSamples = Math.floor(this.stageSamples * 0.5);
    }

    return this.cachedSnapshot;
  }
}

export interface GovernorHysteresisState {
  lowFpsDuration: number;
  highFpsDuration: number;
  cooldownRemaining: number;
}

/**
 * 帶遲滯與冷卻的效能調控器判斷：防止畫質階梯在臨界 FPS 來回震盪
 */
export function evaluateGovernorStep(
  state: GovernorHysteresisState,
  fps: number,
  dt: number
): 'step_down' | 'step_up' | 'hold' {
  if (state.cooldownRemaining > 0) {
    state.cooldownRemaining = Math.max(0, state.cooldownRemaining - dt);
    state.lowFpsDuration = 0;
    state.highFpsDuration = 0;
    return 'hold';
  }

  if (fps < 51) {
    state.lowFpsDuration += dt;
    state.highFpsDuration = 0;
    if (state.lowFpsDuration >= 2.2) {
      state.lowFpsDuration = 0;
      state.cooldownRemaining = 4.0;
      return 'step_down';
    }
  } else if (fps >= 57.5) {
    state.highFpsDuration += dt;
    state.lowFpsDuration = Math.max(0, state.lowFpsDuration - dt * 2);
    if (state.highFpsDuration >= 6.0) {
      state.highFpsDuration = 0;
      state.cooldownRemaining = 4.5;
      return 'step_up';
    }
  } else {
    // 遲滯區間 [51, 57.5)：緩慢衰減計時器，不立即切換
    state.lowFpsDuration = Math.max(0, state.lowFpsDuration - dt * 0.5);
    state.highFpsDuration = Math.max(0, state.highFpsDuration - dt * 0.5);
  }
  return 'hold';
}

/**
 * 依時段、區域與天氣計算交通車流密度倍率 (0.32 ~ 1.15)
 */
export function computeTrafficDensityMultiplier(
  worldHour: number,
  district: string,
  weather: WeatherState
): number {
  const h = ((worldHour % 24) + 24) % 24;
  // 深夜 (23:00~05:00) 車流稀少；尖峰白天與傍晚市集較密
  let timeFactor = 0.88;
  if (h >= 23 || h < 5) timeFactor = 0.42;
  else if (h >= 7 && h <= 10) timeFactor = 1.02;
  else if (h >= 16 && h <= 20) timeFactor = 1.08;

  let zoneFactor = 0.9;
  if (district.includes('魚市') || district.includes('市區') || district.includes('街') || district.includes('7-11')) {
    zoneFactor = 1.08;
  } else if (district.includes('港') || district.includes('布新')) {
    zoneFactor = 0.96;
  } else if (district.includes('鹽田') || district.includes('濕地') || district.includes('北門')) {
    zoneFactor = 0.68;
  }

  const weatherFactor = weather === 'thunderstorm' ? 0.78 : weather === 'haze' ? 0.88 : 1.0;
  return Math.max(0.32, Math.min(1.15, timeFactor * zoneFactor * weatherFactor));
}

/**
 * 判斷 NPC 車輛是否遇到玩家車輛阻擋並需煞停禮讓：
 * 當玩家車輛在路人車前方同向車道（或極近橫向切入）且尚未開走時，回傳 true 讓路人車完全停下；
 * 當玩家開走或離開前方走廊後回傳 false 恢復行駛。
 */
export function shouldTrafficYieldToPlayer(
  npcX: number,
  npcZ: number,
  npcDirX: number,
  npcDirZ: number,
  npcHalfLen: number,
  playerX: number,
  playerZ: number,
  playerSpeedMs: number,
  playerInVehicle: boolean,
  playerForwardDotNpc = 0
): boolean {
  if (!playerInVehicle) return false;
  const dx = playerX - npcX;
  const dz = playerZ - npcZ;
  const forward = dx * npcDirX + dz * npcDirZ;
  const lateral = Math.abs(dx * -npcDirZ + dz * npcDirX);

  // 位於後方或超出前瞻偵測距離：不需禮讓
  const stopHorizon = npcHalfLen + 12.5;
  if (forward < 0.8 || forward > stopHorizon) return false;

  // 同車道寬度含緩衝區 (~2.9m)
  if (lateral > 2.9) return false;

  // 若玩家已經朝同一方向高速開離 (> 5.5 m/s 且距車頭大於 8.5m 且與 NPC 同向)，不強制煞死
  if (playerSpeedMs > 5.5 && forward > npcHalfLen + 7.5 && playerForwardDotNpc > 0.6) {
    return false;
  }
  return true;
}

/**
 * 行人遇到玩家車輛時的禮讓 / 避險判斷
 */
export function shouldPedestrianYieldToPlayer(
  pedX: number,
  pedZ: number,
  walkDirX: number,
  walkDirZ: number,
  playerX: number,
  playerZ: number,
  playerSpeedMs: number,
  playerInVehicle: boolean
): 'flee' | 'yield' | 'clear' {
  if (!playerInVehicle) return 'clear';
  const dx = playerX - pedX;
  const dz = playerZ - pedZ;
  const distSq = dx * dx + dz * dz;
  if (distSq > 72) return 'clear';

  const dist = Math.sqrt(distSq);
  if (playerSpeedMs > 7.8 && dist < 7.2) {
    return 'flee';
  }
  const invD = 1 / Math.max(0.01, dist);
  const dot = (dx * walkDirX + dz * walkDirZ) * invD;
  if (dist < 4.9 && (dot > 0.25 || dist < 3.1)) {
    return 'yield';
  }
  return 'clear';
}

export const PEDESTRIAN_INTERACTION_CLEANUP_DIST_M = 42;

export type PedestrianReactionKind = 'none' | 'dodge' | 'wave' | 'chat' | 'flee';

export interface PedestrianReactionInput {
  pedX: number;
  pedZ: number;
  pedIndex: number;
  isStudent: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  playerSpeedMs: number;
  inVehicle: boolean;
  playerArmed: boolean;
  hornTriggered: boolean;
  hornRangeMeters: number;
  reactionCooldown: number;
}

export interface PedestrianReactionDecision {
  reaction: PedestrianReactionKind;
  dodgeDirX: number;
  dodgeDirZ: number;
  dodgeDistance: number;
  dodgeDurationSec: number;
  dialogueText: string | null;
  dialogueAccent: string;
  dialogueDurationSec: number;
  facePlayer: boolean;
  cooldownSec: number;
}

const HORN_DODGE_LINES = [
  '哇！差點被嚇到！',
  '喇叭這麼大聲喔！',
  '借過借過，看路啊！',
  '緊閃喔，車來啊！',
  '開慢一點啦！',
];

const HORN_WAVE_LINES = [
  '安怎啦一直叭？',
  '嘿！要去漁市嗎？',
  '這台車喇叭真響！',
  '今天海風真涼喔！',
];

const VEHICLE_PROXIMITY_DODGE_LINES = [
  '小心！靠太近了啦！',
  '哎喲喂，差點貼到！',
  '先讓車過一下！',
];

const ARMED_FLEE_LINES = [
  '救命！他手上有武器！',
  '麥衝動，我先閃了！',
];

const FOOT_CHAT_LINES = [
  '吃飽沒？蚵仔包讚喔！',
  '高跟鞋教堂那邊好多人',
  '洲南鹽場今天有曬鹽喔',
  '布袋夕陽真的水噹噹！',
  '港邊海風吹起來真舒爽',
];

const STUDENT_CHAT_LINES = [
  '等一下還要去操場跑圈',
  '放學想去魚市喝飲料',
  '這台車塗裝看起來好帥',
  '早安！今天天氣不錯呢',
];

export function getHornReactionRangeMeters(hornStyle: HornStyle, inVehicle = true): number {
  if (!inVehicle) return 14;
  if (hornStyle === 'air_horn') return 38;
  if (hornStyle === 'sport') return 32;
  if (hornStyle === 'dual_tone') return 29;
  return 26;
}

function computeLateralDodgeVector(
  pedX: number,
  pedZ: number,
  playerX: number,
  playerZ: number,
  playerYaw: number
): { dirX: number; dirZ: number } {
  const fwdX = Math.sin(playerYaw);
  const fwdZ = Math.cos(playerYaw);
  // Right-hand perpendicular vector relative to heading
  const rightX = Math.cos(playerYaw);
  const rightZ = -Math.sin(playerYaw);
  const relX = pedX - playerX;
  const relZ = pedZ - playerZ;
  const sideSign = relX * rightX + relZ * rightZ >= 0 ? 1 : -1;
  // Blend lateral sidestep with slight away push so pedestrian clears the lane
  const awayLen = Math.max(0.01, Math.hypot(relX, relZ));
  const rawX = rightX * sideSign * 0.85 + (relX / awayLen) * 0.35 - fwdX * 0.08;
  const rawZ = rightZ * sideSign * 0.85 + (relZ / awayLen) * 0.35 - fwdZ * 0.08;
  const norm = Math.max(0.01, Math.hypot(rawX, rawZ));
  return { dirX: rawX / norm, dirZ: rawZ / norm };
}

/**
 * 評估玩家鳴按喇叭或靠近路人時的閃避與對話反應
 */
export function evaluatePedestrianHornOrProximityReaction(
  input: PedestrianReactionInput
): PedestrianReactionDecision {
  const none: PedestrianReactionDecision = {
    reaction: 'none',
    dodgeDirX: 0,
    dodgeDirZ: 0,
    dodgeDistance: 0,
    dodgeDurationSec: 0,
    dialogueText: null,
    dialogueAccent: '#38bdf8',
    dialogueDurationSec: 0,
    facePlayer: false,
    cooldownSec: 0,
  };

  const dx = input.pedX - input.playerX;
  const dz = input.pedZ - input.playerZ;
  const dist = Math.hypot(dx, dz);

  // 1. 鳴按喇叭反應（即使在一般對話冷卻期間，近距離按喇叭仍可觸發驚嚇閃避）
  if (input.hornTriggered && dist <= input.hornRangeMeters) {
    const { dirX, dirZ } = computeLateralDodgeVector(
      input.pedX,
      input.pedZ,
      input.playerX,
      input.playerZ,
      input.playerYaw
    );
    const closeStartleRadius = Math.max(12, input.hornRangeMeters * 0.56);
    if (dist <= closeStartleRadius) {
      const line = HORN_DODGE_LINES[Math.abs(input.pedIndex) % HORN_DODGE_LINES.length];
      return {
        reaction: 'dodge',
        dodgeDirX: dirX,
        dodgeDirZ: dirZ,
        dodgeDistance: 2.4 + (input.pedIndex % 3) * 0.28,
        dodgeDurationSec: 1.85,
        dialogueText: line,
        dialogueAccent: '#f59e0b',
        dialogueDurationSec: 2.8,
        facePlayer: true,
        cooldownSec: 4.5,
      };
    }

    if (input.reactionCooldown <= 0.6) {
      const line = HORN_WAVE_LINES[Math.abs(input.pedIndex) % HORN_WAVE_LINES.length];
      return {
        reaction: 'wave',
        dodgeDirX: dirX,
        dodgeDirZ: dirZ,
        dodgeDistance: 0.85,
        dodgeDurationSec: 1.35,
        dialogueText: line,
        dialogueAccent: '#38bdf8',
        dialogueDurationSec: 2.8,
        facePlayer: true,
        cooldownSec: 4.2,
      };
    }
  }

  if (input.reactionCooldown > 0) {
    return none;
  }

  // 2. 玩家駕車高速／近距離逼近：橫向閃避＋警示對話
  if (input.inVehicle && dist < 5.6 && Math.abs(input.playerSpeedMs) > 2.2) {
    const { dirX, dirZ } = computeLateralDodgeVector(
      input.pedX,
      input.pedZ,
      input.playerX,
      input.playerZ,
      input.playerYaw
    );
    const line =
      VEHICLE_PROXIMITY_DODGE_LINES[
        Math.abs(input.pedIndex) % VEHICLE_PROXIMITY_DODGE_LINES.length
      ];
    return {
      reaction: 'dodge',
      dodgeDirX: dirX,
      dodgeDirZ: dirZ,
      dodgeDistance: 2.25,
      dodgeDurationSec: 1.6,
      dialogueText: line,
      dialogueAccent: '#fb7185',
      dialogueDurationSec: 2.6,
      facePlayer: true,
      cooldownSec: 4.0,
    };
  }

  // 3. 玩家步行靠近：持械觸發驚嚇逃離，徒手則轉身打招呼／在地對話
  if (!input.inVehicle && dist < 4.5) {
    if (input.playerArmed) {
      const inv = 1 / Math.max(0.01, dist);
      const line = ARMED_FLEE_LINES[Math.abs(input.pedIndex) % ARMED_FLEE_LINES.length];
      return {
        reaction: 'flee',
        dodgeDirX: dx * inv,
        dodgeDirZ: dz * inv,
        dodgeDistance: 2.0,
        dodgeDurationSec: 1.4,
        dialogueText: line,
        dialogueAccent: '#ef4444',
        dialogueDurationSec: 3.0,
        facePlayer: false,
        cooldownSec: 5.5,
      };
    }

    if (dist < 3.4) {
      const pool = input.isStudent ? STUDENT_CHAT_LINES : FOOT_CHAT_LINES;
      const line = pool[Math.abs(input.pedIndex) % pool.length];
      return {
        reaction: 'chat',
        dodgeDirX: 0,
        dodgeDirZ: 0,
        dodgeDistance: 0,
        dodgeDurationSec: 0,
        dialogueText: line,
        dialogueAccent: input.isStudent ? '#22d3ee' : '#34d399',
        dialogueDurationSec: 3.2,
        facePlayer: true,
        cooldownSec: 7.5,
      };
    }
  }

  return none;
}

export interface PedestrianCleanupDecision {
  disposeAll: boolean;
  removeSpeech: boolean;
  resetDodge: boolean;
  cleanWaterfront: boolean;
  removeWaterfrontProp: boolean;
  cleanIdle: boolean;
  removePhoneProp: boolean;
}

/**
 * 距離過遠、角色被隱藏或計時到期時，自動清理互動對話泡泡、閃避狀態、閒置手機與水域循環動作道具以防記憶體堆積
 */
export function shouldCleanupPedestrianInteraction(
  distMeters: number,
  speechTimerSec: number,
  dodgeTimerSec: number,
  isVisible: boolean,
  maxDistMeters = PEDESTRIAN_INTERACTION_CLEANUP_DIST_M,
  waterfrontTimerSec = 0,
  hasWaterfrontProp = false,
  idleTimerSec = 0,
  hasPhoneProp = false
): PedestrianCleanupDecision {
  const disposeAll = !isVisible || distMeters > maxDistMeters;
  return {
    disposeAll,
    removeSpeech: disposeAll || speechTimerSec <= 0,
    resetDodge: disposeAll || dodgeTimerSec <= 0,
    cleanWaterfront: disposeAll || (waterfrontTimerSec <= 0 && !hasWaterfrontProp),
    removeWaterfrontProp: disposeAll || !hasWaterfrontProp,
    cleanIdle: disposeAll || (idleTimerSec <= 0 && !hasPhoneProp),
    removePhoneProp: disposeAll || !hasPhoneProp,
  };
}

export type PedestrianWaterfrontActivity = 'none' | 'gaze_sea' | 'pickup_trash';

export interface PedestrianWaterfrontDecision {
  activity: PedestrianWaterfrontActivity;
  durationSec: number;
  faceWater: boolean;
  needsTrashProp: boolean;
  dialogueText: string | null;
}

const WATERFRONT_GAZE_LINES = [
  '布袋海風吹起來真舒爽',
  '看那些漁船進港囉',
  '海面閃閃發亮真水！',
];

const WATERFRONT_TRASH_LINES = [
  '隨手撿一下港邊垃圾',
  '維護布袋海岸乾淨！',
  '奇怪誰把寶特瓶丟在這',
];

/**
 * 評估靠近水域（漁市碼頭／海堤／潟湖）行人的「望海」與「撿拾垃圾」循環動作
 */
export function evaluatePedestrianWaterfrontCycle(
  nearWater: boolean,
  pedIndex: number,
  cycleIndex: number,
  inInteraction: boolean,
  isRaining = false
): PedestrianWaterfrontDecision {
  if (!nearWater || inInteraction) {
    return {
      activity: 'none',
      durationSec: 0,
      faceWater: false,
      needsTrashProp: false,
      dialogueText: null,
    };
  }
  const seed = Math.abs(pedIndex * 7 + cycleIndex * 13);
  // 下雨天較短望海、晴天與多雲時交替進行「望海」與「撿拾垃圾」
  const pickTrash = seed % 5 === 1 || seed % 5 === 4;
  if (pickTrash) {
    return {
      activity: 'pickup_trash',
      durationSec: isRaining ? 2.8 : 4.2 + (seed % 3) * 0.6,
      faceWater: true,
      needsTrashProp: true,
      dialogueText: WATERFRONT_TRASH_LINES[seed % WATERFRONT_TRASH_LINES.length],
    };
  }
  return {
    activity: 'gaze_sea',
    durationSec: isRaining ? 2.6 : 4.8 + (seed % 3) * 0.8,
    faceWater: true,
    needsTrashProp: false,
    dialogueText: WATERFRONT_GAZE_LINES[seed % WATERFRONT_GAZE_LINES.length],
  };
}

export type PedestrianIdleActivity =
  | 'none'
  | 'idle_look_around'
  | 'idle_check_phone'
  | 'idle_stretch'
  | 'idle_gaze_sky';

export interface PedestrianIdleBehaviorInput {
  isIdle: boolean;
  inGeneralInteraction: boolean;
  waterfrontActivity: PedestrianWaterfrontActivity;
  hasWaterfrontProp: boolean;
  hasPendingItemPickup?: boolean;
  isRaining: boolean;
  isStudent: boolean;
  pedIndex: number;
  roll: number;
}

export interface PedestrianIdleBehaviorDecision {
  activity: PedestrianIdleActivity;
  durationSec: number;
  needsPhoneProp: boolean;
  cooldownSec: number;
}

export interface IdleAnimationTargetState {
  idleActivity?: PedestrianIdleActivity;
  idleTimer?: number;
  idleCooldown?: number;
  idlePauseTimer?: number;
  hasPhoneProp?: boolean;
  waterfrontActivity?: PedestrianWaterfrontActivity;
  hasWaterfrontProp?: boolean;
}

/**
 * AI 路人閒置行為樹：
 * 僅在非互動且未進行水域動作／物品撿拾（pickup_trash）的閒置狀態下，
 * 隨機觸發查看手機、伸懶腰、觀望天空或觀察四周動作；
 * 與撿拾物品邏輯嚴格分級互斥，撿拾優先級永遠高於閒置動作。
 */
export function evaluatePedestrianIdleBehavior(
  input: PedestrianIdleBehaviorInput
): PedestrianIdleBehaviorDecision {
  if (
    !input.isIdle ||
    input.inGeneralInteraction ||
    input.waterfrontActivity !== 'none' ||
    input.hasWaterfrontProp ||
    input.hasPendingItemPickup
  ) {
    return {
      activity: 'none',
      durationSec: 0,
      needsPhoneProp: false,
      cooldownSec: 0,
    };
  }

  const r = Math.max(0, Math.min(0.9999, input.roll));
  let activity: PedestrianIdleActivity;
  if (input.isRaining) {
    // 雨天降低看手機比例，仍支援伸懶腰、觀望天空雨勢與觀察四周
    activity =
      r < 0.34
        ? 'idle_look_around'
        : r < 0.62
          ? 'idle_gaze_sky'
          : r < 0.84
            ? 'idle_stretch'
            : 'idle_check_phone';
  } else if (input.isStudent) {
    activity =
      r < 0.42
        ? 'idle_check_phone'
        : r < 0.7
          ? 'idle_stretch'
          : r < 0.9
            ? 'idle_gaze_sky'
            : 'idle_look_around';
  } else {
    // 停下時隨機調用：觀察四周、查看手機、觀望天空與伸懶腰
    activity =
      r < 0.32
        ? 'idle_look_around'
        : r < 0.66
          ? 'idle_check_phone'
          : r < 0.84
            ? 'idle_gaze_sky'
            : 'idle_stretch';
  }

  const baseDur = input.isRaining ? 2.4 : 3.4;
  const durationSec = baseDur + (((input.pedIndex * 7 + Math.floor(r * 100)) % 5) * 0.42);
  const cooldownSec = 4.2 + r * 4.8;

  return {
    activity,
    durationSec,
    needsPhoneProp: activity === 'idle_check_phone',
    cooldownSec,
  };
}

/**
 * 閑置動畫管理器（IdleAnimationManager）：
 * 負責在 BudaiEngine 路人行為樹中管理「停下 -> 隨機觸發查看手機 / 伸懶腰 / 觀望天空」，
 * 並保證「物品撿拾 (pickup_trash) / 一般互動」擁有絕對優先級，任何撿拾請求皆會立即搶佔並清理閑置狀態。
 */
export class IdleAnimationManager {
  private readonly idlePool: readonly Exclude<
    PedestrianIdleActivity,
    'none' | 'idle_look_around'
  >[] = ['idle_check_phone', 'idle_stretch', 'idle_gaze_sky'];

  public isBlockedByHigherPriority(input: {
    inGeneralInteraction: boolean;
    waterfrontActivity: PedestrianWaterfrontActivity;
    hasWaterfrontProp: boolean;
    hasPendingItemPickup?: boolean;
  }): boolean {
    return (
      input.inGeneralInteraction ||
      input.waterfrontActivity === 'pickup_trash' ||
      input.waterfrontActivity !== 'none' ||
      input.hasWaterfrontProp ||
      Boolean(input.hasPendingItemPickup)
    );
  }

  public chooseIdleActivity(
    input: PedestrianIdleBehaviorInput
  ): PedestrianIdleBehaviorDecision {
    if (
      !input.isIdle ||
      this.isBlockedByHigherPriority({
        inGeneralInteraction: input.inGeneralInteraction,
        waterfrontActivity: input.waterfrontActivity,
        hasWaterfrontProp: input.hasWaterfrontProp,
        hasPendingItemPickup: input.hasPendingItemPickup,
      })
    ) {
      return {
        activity: 'none',
        durationSec: 0,
        needsPhoneProp: false,
        cooldownSec: 0,
      };
    }

    const r = Math.max(0, Math.min(0.9999, input.roll));
    let activity: PedestrianIdleActivity;
    if (input.isRaining) {
      activity = r < 0.44 ? 'idle_gaze_sky' : r < 0.78 ? 'idle_stretch' : 'idle_check_phone';
    } else if (input.isStudent) {
      activity = r < 0.46 ? 'idle_check_phone' : r < 0.74 ? 'idle_stretch' : 'idle_gaze_sky';
    } else {
      const idx = Math.min(this.idlePool.length - 1, Math.floor(r * this.idlePool.length));
      activity = this.idlePool[idx];
    }

    const baseDur = input.isRaining ? 2.5 : 3.4;
    const durationSec = baseDur + (((input.pedIndex * 7 + Math.floor(r * 100)) % 5) * 0.42);
    const cooldownSec = 4.0 + r * 4.5;

    return {
      activity,
      durationSec,
      needsPhoneProp: activity === 'idle_check_phone',
      cooldownSec,
    };
  }

  public preempt(state: IdleAnimationTargetState): boolean {
    const hadIdle = Boolean(
      (state.idleActivity && state.idleActivity !== 'none') ||
        (state.idleTimer ?? 0) > 0 ||
        state.hasPhoneProp
    );
    state.idleActivity = 'none';
    state.idleTimer = 0;
    state.idlePauseTimer = 0;
    state.hasPhoneProp = false;
    return hadIdle;
  }

  public resolvePoseSpeedFactor(activity: PedestrianIdleActivity): number {
    if (activity === 'idle_look_around') return 1.55;
    if (activity === 'idle_gaze_sky') return 1.15;
    if (activity === 'idle_stretch') return 1.3;
    return 1.35;
  }
}

export interface VehicleGearRpmInput {
  speedMs: number;
  maxSpeedMs: number;
  gears: number;
  prevGear: number;
  prevThrottle: boolean;
  throttle: boolean;
  brake: boolean;
  handbrake: boolean;
  nitroActive: boolean;
  stalled: boolean;
  isBoat?: boolean;
  transmissionMode?: 'auto' | 'manual';
  manualGear?: number;
  shiftTimer?: number;
  downshiftDragTimer?: number;
  prevRpm?: number;
}

export interface VehicleGearRpmResult {
  gear: number;
  rpm: number;
  gearTopSpeedMs: number;
  atGearSpeedCap: boolean;
  upshifted: boolean;
  downshifted: boolean;
  shiftType: 'upshift' | 'downshift' | 'none';
  isHighSpeedShift: boolean;
  isShifting: boolean;
  torqueMult: number;
  engineBrakeMult: number;
  engineBrakeDecelMs2: number;
  shiftPitchImpulse: number;
  shiftDurationSec: number;
  backfireTriggered: boolean;
  backfireIntensity: number;
}

export const ENGINE_STARTUP_DURATION_SEC = 0.95;

export interface EngineStartupEnvelope {
  active: boolean;
  phase: 'crank' | 'flare' | 'settle' | 'idle';
  rpm: number;
  cranking: boolean;
  vibrationIntensity: number;
  torqueRollKick: number;
}

/**
 * 引擎啟動（點火馬達拖動 → 燃燒爆發拉轉 → 穩定怠速）包絡曲線，用於駕駛艙震動、指針與聲浪同步
 */
export function evaluateEngineStartupEnvelope(
  elapsedSec: number,
  durationSec = ENGINE_STARTUP_DURATION_SEC
): EngineStartupEnvelope {
  if (elapsedSec < 0 || durationSec <= 0 || elapsedSec >= durationSec) {
    return {
      active: false,
      phase: 'idle',
      rpm: 0.21,
      cranking: false,
      vibrationIntensity: 0,
      torqueRollKick: 0,
    };
  }
  const u = Math.max(0, Math.min(1, elapsedSec / durationSec));
  if (u < 0.44) {
    const crankPulse = 0.5 + 0.5 * Math.sin(u * Math.PI * 6.5);
    return {
      active: true,
      phase: 'crank',
      rpm: Number((0.08 + crankPulse * 0.11).toFixed(3)),
      cranking: true,
      vibrationIntensity: Number((0.62 + crankPulse * 0.34).toFixed(3)),
      torqueRollKick: Number((Math.sin(u * Math.PI * 6.5) * 0.012).toFixed(4)),
    };
  }
  if (u < 0.72) {
    const f = (u - 0.44) / 0.28;
    const surge = Math.sin(Math.min(1, f * 1.15) * (Math.PI / 2));
    return {
      active: true,
      phase: 'flare',
      rpm: Number((0.20 + surge * 0.58).toFixed(3)),
      cranking: false,
      vibrationIntensity: Number((1.0 - f * 0.32).toFixed(3)),
      torqueRollKick: Number((Math.sin(f * Math.PI) * 0.024).toFixed(4)),
    };
  }
  const s = (u - 0.72) / 0.28;
  const ease = 1 - Math.pow(1 - s, 2);
  return {
    active: true,
    phase: 'settle',
    rpm: Number((0.78 - ease * 0.57).toFixed(3)),
    cranking: false,
    vibrationIntensity: Number(((1 - ease) * 0.68).toFixed(3)),
    torqueRollKick: Number(((1 - ease) * 0.008 * Math.sin(s * Math.PI * 2)).toFixed(4)),
  };
}

// 寫實多檔位齒比對應速度區間上限（佔車輛極速比例）
const GEAR_TOP_SPEED_RATIOS: Record<number, number[]> = {
  1: [1.02],
  2: [0.46, 1.04],
  4: [0.24, 0.48, 0.74, 1.04],
  5: [0.18, 0.36, 0.56, 0.78, 1.04],
  6: [0.16, 0.30, 0.45, 0.63, 0.82, 1.04],
  7: [0.14, 0.26, 0.39, 0.54, 0.70, 0.86, 1.04],
};

function getGearTopRatios(gears: number): number[] {
  if (GEAR_TOP_SPEED_RATIOS[gears]) return GEAR_TOP_SPEED_RATIOS[gears];
  const arr: number[] = [];
  for (let g = 1; g <= gears; g++) {
    arr.push((g / gears) * 1.03);
  }
  return arr;
}

/** 依車輛極速、總檔位數與當前檔位回傳該檔位可達到的最高速度 (m/s) */
export function getGearTopSpeedMs(maxSpeedMs: number, gears: number, gear: number): number {
  const maxSpd = Math.max(8, maxSpeedMs);
  const gCount = Math.max(1, Math.min(7, Math.round(gears)));
  if (gear <= 0) return 14;
  const ratios = getGearTopRatios(gCount);
  const clampedGear = Math.max(1, Math.min(gCount, Math.round(gear)));
  return Number((ratios[clampedGear - 1] * maxSpd).toFixed(3));
}

/**
 * 車輛變速箱進檔／退檔、真實齒比轉速 (RPM)、各檔位極速上限、扭力曲線與引擎煞車邏輯
 */
export function evaluateVehicleGearAndRpm(
  input: VehicleGearRpmInput
): VehicleGearRpmResult {
  const maxSpd = Math.max(8, input.maxSpeedMs);
  const absSpd = Math.abs(input.speedMs);
  const speedRatio = Math.max(0, Math.min(1.38, absSpd / maxSpd));
  const gears = Math.max(1, Math.min(7, Math.round(input.gears)));
  const ratios = getGearTopRatios(gears);

  if (input.speedMs < -0.8) {
    const revRpm = input.stalled ? 0.06 : Math.min(0.92, 0.22 + (absSpd / 14) * 0.65);
    return {
      gear: 0,
      rpm: revRpm,
      gearTopSpeedMs: 14,
      atGearSpeedCap: absSpd >= 13.8,
      upshifted: false,
      downshifted: false,
      shiftType: 'none',
      isHighSpeedShift: false,
      isShifting: false,
      torqueMult: input.stalled ? 0 : 1.05,
      engineBrakeMult: 0.4,
      engineBrakeDecelMs2: 0,
      shiftPitchImpulse: 0,
      shiftDurationSec: 0,
      backfireTriggered: false,
      backfireIntensity: 0,
    };
  }

  const prevValidGear = Math.max(1, Math.min(gears, input.prevGear || 1));
  const isManual = input.transmissionMode === 'manual' && gears > 1;
  let gear = 1;

  if (gears === 1) {
    gear = 1;
  } else if (isManual) {
    gear = Math.max(1, Math.min(gears, Math.round(input.manualGear ?? prevValidGear)));
  } else {
    // 自動變速箱邏輯：依目前車速與油門負載選擇最佳檔位，全油門/氮氣延後進檔至高轉區，重踩煞車或超車降檔（Kickdown）
    let candidate = gears;
    for (let g = 1; g <= gears; g++) {
      const topLimit = ratios[g - 1];
      const threshold = input.throttle || input.nitroActive ? topLimit * 0.94 : topLimit * 0.80;
      if (speedRatio <= threshold || g === gears) {
        candidate = g;
        break;
      }
    }

    // 降檔遲滯保護 + 重載油門 Kickdown 積極退檔
    if (candidate > prevValidGear) {
      const upshiftPoint = ratios[prevValidGear - 1] * (input.nitroActive ? 0.96 : input.throttle ? 0.91 : 0.76);
      gear = speedRatio >= upshiftPoint ? prevValidGear + 1 : prevValidGear;
    } else if (candidate < prevValidGear) {
      const prevFloor = prevValidGear >= 2 ? ratios[prevValidGear - 2] : 0;
      const downshiftPoint =
        prevFloor * (input.brake || input.handbrake ? 0.96 : input.throttle ? 0.93 : 0.78);
      gear = speedRatio <= downshiftPoint ? candidate : prevValidGear;
    } else {
      gear = candidate;
    }
  }

  gear = Math.max(1, Math.min(gears, gear));
  const upshifted = !input.stalled && gear > prevValidGear;
  const downshifted =
    !input.stalled &&
    gear < prevValidGear &&
    (speedRatio > 0.14 || isManual);
  const shiftType: 'upshift' | 'downshift' | 'none' = upshifted
    ? 'upshift'
    : downshifted
      ? 'downshift'
      : 'none';

  // 真實齒比對應的引擎轉速與各檔位極速上限：進檔解鎖更高車速，退檔／維持低檔則受限於該檔齒比極速
  const gearTopRatio = ratios[gear - 1];
  const gearTopSpeedMs = Number((gearTopRatio * maxSpd).toFixed(3));
  const overspeedRatio = input.speedMs > 0 ? input.speedMs / Math.max(1, gearTopSpeedMs) : 0;
  const atGearSpeedCap = !input.stalled && gears > 1 && overspeedRatio >= 0.985;
  const prevTopRatio = gear >= 2 ? ratios[gear - 2] : 0;
  let rpm: number;
  if (gears > 1) {
    const idleRpm = absSpd < 0.6 ? 0.18 : 0.24;
    const ratioDrivenRpm = (speedRatio / Math.max(0.14, gearTopRatio)) * 0.90;
    const gearSpanFloor = gear > 1 ? (prevTopRatio / Math.max(0.18, gearTopRatio)) * 0.42 : 0.18;
    const throttleSlip = input.throttle ? (input.nitroActive ? 0.10 : 0.06) : -0.04;
    const revFloor = absSpd < 1.2 && input.throttle ? 0.56 : idleRpm;
    rpm = Math.max(revFloor, Math.min(1.03, Math.max(gearSpanFloor * 0.6, ratioDrivenRpm) + throttleSlip));
    if (overspeedRatio >= 0.99) {
      rpm = Math.max(rpm, Math.min(1.04, 0.97 + Math.min(0.07, (overspeedRatio - 0.99) * 0.3)));
    }
    if (upshifted) {
      // 進檔瞬間離合器切斷並接合下一檔齒比，轉速回落至新檔位有效動力帶
      const targetRatioRpm = Math.max(0.36, Math.min(0.75, ratioDrivenRpm * 0.84 + 0.04));
      rpm = targetRatioRpm;
    } else if (downshifted) {
      // 退檔自動補油（Rev-Match Blip），轉速瞬間拉高提供引擎煞車與再加速爆發力
      rpm = Math.max(rpm, Math.min(0.98, ratioDrivenRpm + 0.17));
    } else if (
      input.prevRpm !== undefined &&
      (input.shiftTimer ?? 0) > 0.01
    ) {
      // 換檔離合器半接合過渡：平滑銜接上一幀轉速至目標齒比轉速，避免指針瞬間跳針
      const blend = Math.min(0.72, Math.max(0.18, (input.shiftTimer ?? 0) * 4.2));
      rpm = input.prevRpm * blend + rpm * (1 - blend);
    }
  } else {
    rpm = Math.max(0.20, Math.min(1.02, 0.22 + speedRatio * 0.68 + (input.throttle ? 0.12 : 0)));
  }

  if (input.stalled) {
    rpm = Math.max(0.05, rpm * 0.18);
  }

  const shiftActiveTimer = Math.max(0, input.shiftTimer ?? 0);
  const downshiftDragTimer = Math.max(0, input.downshiftDragTimer ?? 0);
  const shiftDurationSec = upshifted ? 0.17 : downshifted ? 0.13 : 0;
  const isShifting = !input.stalled && (upshifted || downshifted || shiftActiveTimer > 0.01);

  // 真實扭力帶曲線（低轉偏軟、中高速甜區 0.45~0.88 爆發最強、逼近該檔極速時斷油限轉）
  let torqueMult = 1.0;
  if (gears > 1) {
    const lowGearLeverage = 1.18 - ((gear - 1) / Math.max(1, gears - 1)) * 0.34;
    const powerband =
      rpm < 0.28
        ? 0.72 + rpm * 0.75
        : rpm <= 0.88
          ? 0.94 + Math.sin(((rpm - 0.28) / 0.6) * Math.PI) * 0.24
          : 0.78;
    torqueMult = lowGearLeverage * powerband;
    if (upshifted || shiftActiveTimer > 0.04) {
      torqueMult *= 0.28; // 進檔離合器頓挫
    } else if (downshifted) {
      torqueMult *= 0.85;
    }
    // 達到該檔齒比最高速上限時切斷前推扭力（斷油保護）
    if (overspeedRatio >= 1.0) {
      torqueMult = 0;
    } else if (overspeedRatio > 0.95) {
      torqueMult *= Math.max(0, (1.0 - overspeedRatio) / 0.05);
    }
    // 手排高檔低速拖檔（Lugging）扭力衰減，鼓勵退檔再加速
    if (isManual && gear >= 3 && ratioSpeedMismatch(speedRatio, ratios, gear)) {
      torqueMult *= 0.54;
    }
  }
  if (input.stalled) torqueMult = 0;

  // 進退檔引擎煞車阻力模擬：低檔高齒比 + 高轉速 + 退檔超轉時具備顯著壓縮減速阻力（手排與自排皆生效）
  const gearCompressionRatio =
    gears > 1 ? 1 + ((gears - gear) / Math.max(1, gears - 1)) * 1.55 : 1.0;
  const downshiftSurge = downshifted
    ? 1.5
    : downshiftDragTimer > 0
      ? 1 + Math.min(0.5, downshiftDragTimer)
      : 1.0;
  const coastingInGear = !input.throttle && absSpd > 0.4 && !input.isBoat;
  const isGearOverspeed = !input.isBoat && gears > 1 && overspeedRatio > 1.005;
  const hasActiveDownshift =
    (downshifted || downshiftDragTimer > 0) && (isManual || input.brake || input.handbrake);
  const engineBrakeMult =
    coastingInGear || isGearOverspeed
      ? Math.max(
          hasActiveDownshift ? 1.0 : 0.35,
          Math.min(
            4.0,
            gearCompressionRatio *
              (hasActiveDownshift ? 0.62 + rpm * 1.08 : 0.32 + rpm * 0.68) *
              downshiftSurge
          )
        )
      : 0.5;
  let engineBrakeDecelMs2 = 0;
  if (coastingInGear) {
    // 放開油門滑行時僅施加真實低壓縮比引擎牽阻 (~0.25–0.95 m/s²)；主動退檔才觸發強烈降檔制動
    engineBrakeDecelMs2 = hasActiveDownshift
      ? engineBrakeMult * (input.brake ? 1.85 : 2.65)
      : gearCompressionRatio * (0.14 + rpm * 0.34) * (input.brake ? 0.55 : 1.0);
  }
  if (isGearOverspeed) {
    const overspeedDrag = (overspeedRatio - 1.0) * 18.0 + gearCompressionRatio * 3.1;
    engineBrakeDecelMs2 = Math.max(engineBrakeDecelMs2, overspeedDrag);
  }

  // 換檔車身重心轉移俯仰（正值前傾點頭、負值抬頭後蹲）
  let shiftPitchImpulse = 0;
  if (!input.stalled && !input.isBoat && gears > 1) {
    if (upshifted || (shiftActiveTimer > 0.03 && input.throttle)) {
      shiftPitchImpulse = 0.022;
    } else if (downshifted || (downshiftDragTimer > 0.05 && !input.throttle)) {
      shiftPitchImpulse = 0.028 * Math.min(1.4, engineBrakeMult * 0.55);
    }
  }

  const isHighSpeedShift = (upshifted || downshifted) && speedRatio >= 0.38;

  const liftOffPop =
    !input.stalled &&
    !input.isBoat &&
    input.prevThrottle &&
    !input.throttle &&
    speedRatio >= 0.46 &&
    rpm >= 0.56;
  const shiftPop =
    !input.stalled &&
    !input.isBoat &&
    gears > 1 &&
    ((upshifted && gear >= 2 && (speedRatio >= 0.34 || input.nitroActive)) ||
      (downshifted && speedRatio >= 0.38 && (input.brake || input.handbrake || !input.throttle)));

  const backfireTriggered = Boolean(shiftPop || liftOffPop);
  const backfireIntensity = backfireTriggered
    ? Math.max(
        0.38,
        Math.min(
          1.0,
          0.42 + speedRatio * 0.42 + (input.nitroActive ? 0.24 : 0) + (upshifted ? 0.12 : downshifted ? 0.15 : 0)
        )
      )
    : 0;

  return {
    gear,
    rpm,
    gearTopSpeedMs,
    atGearSpeedCap,
    upshifted,
    downshifted,
    shiftType,
    isHighSpeedShift,
    isShifting,
    torqueMult: Math.max(0, Math.min(1.55, Number(torqueMult.toFixed(3)))),
    engineBrakeMult: Number(engineBrakeMult.toFixed(3)),
    engineBrakeDecelMs2: Number(engineBrakeDecelMs2.toFixed(3)),
    shiftPitchImpulse: Number(shiftPitchImpulse.toFixed(4)),
    shiftDurationSec,
    backfireTriggered,
    backfireIntensity,
  };
}

function ratioSpeedMismatch(speedRatio: number, ratios: number[], gear: number): boolean {
  const prevTop = gear >= 2 ? ratios[gear - 2] : 0;
  return speedRatio < prevTop * 0.62;
}

export interface RealisticCoastingInput {
  speedMs: number;
  dt: number;
  kind: VehicleKind;
  engineBrakeDecelMs2: number;
  rollingDrag: number;
}

/**
 * 寫實放開油門滑行減速物理：
 * 結合空氣阻力（速度平方）、輪胎／地面滾動阻力（柏油 vs 砂礫／沙灘）與柔和的引擎壓縮阻力，
 * 讓 100 km/h 放開油門時於平坦柏油路僅以約 0.7–1.0 m/s² 平順滑降而非瞬間急停。
 */
export function computeRealisticCoastingSpeed(input: RealisticCoastingInput): number {
  const { speedMs, dt, kind, engineBrakeDecelMs2, rollingDrag } = input;
  if (Math.abs(speedMs) < 0.08) return 0;

  const aeroCoeff =
    kind === 'scooter'
      ? 0.00095
      : kind === 'boat'
        ? 0.018
        : kind === 'pickup' || kind === 'suv'
          ? 0.00052
          : 0.0004;
  const baseRollingDecel = kind === 'boat' ? 0.24 : 0.14;
  const surfaceRollingDecel = baseRollingDecel + Math.max(0, rollingDrag) * 2.35;

  if (speedMs > 0) {
    const aeroDecel = aeroCoeff * speedMs * speedMs;
    const engineDrag = kind === 'boat' ? 0 : Math.max(0, engineBrakeDecelMs2);
    const totalDecel = aeroDecel + surfaceRollingDecel + engineDrag;
    const nextSpeed = Math.max(0, speedMs - totalDecel * dt);
    return nextSpeed < 0.08 ? 0 : nextSpeed;
  }

  // 倒車滑行阻力
  const reverseDecel = aeroCoeff * speedMs * speedMs + surfaceRollingDecel + 1.15;
  const nextReverse = Math.min(0, speedMs + reverseDecel * dt);
  return Math.abs(nextReverse) < 0.08 ? 0 : nextReverse;
}

export interface VehicleDamageAudioInput {
  isHighSpeedShift: boolean;
  isHardBrake: boolean;
  damage: number;
  speedRatio: number;
  kind: VehicleKind;
  randomRollCrunch: number;
  randomRollStall: number;
}

export interface VehicleDamageAudioResult {
  triggerMetallicCrunch: boolean;
  crunchStrength: number;
  triggerEngineStall: boolean;
  stallDurationSec: number;
}

/**
 * 當玩家進行高速換檔或急煞時，依車輛損壞程度隨機觸發「金屬擠壓」與「引擎熄火」音效與動力頓挫
 */
export function evaluateShiftOrBrakeDamageAudio(
  input: VehicleDamageAudioInput
): VehicleDamageAudioResult {
  const dmg = Math.max(0, Math.min(1, input.damage));
  if (
    input.kind === 'boat' ||
    (!input.isHighSpeedShift && !input.isHardBrake) ||
    input.speedRatio < 0.38 ||
    dmg <= 0.16
  ) {
    return {
      triggerMetallicCrunch: false,
      crunchStrength: 0,
      triggerEngineStall: false,
      stallDurationSec: 0,
    };
  }

  const crunchProb = Math.min(0.88, (dmg - 0.14) * (input.isHardBrake ? 0.95 : 0.72));
  const triggerMetallicCrunch = input.randomRollCrunch < crunchProb;
  const crunchStrength = triggerMetallicCrunch
    ? Math.max(0.32, Math.min(1.0, 0.28 + dmg * 0.72))
    : 0;

  const stallProb =
    dmg > 0.38
      ? Math.min(0.54, (dmg - 0.36) * (input.isHighSpeedShift ? 0.62 : 0.48))
      : 0;
  const triggerEngineStall = input.randomRollStall < stallProb;
  const stallDurationSec = triggerEngineStall ? 1.05 + dmg * 1.15 : 0;

  return {
    triggerMetallicCrunch,
    crunchStrength,
    triggerEngineStall,
    stallDurationSec,
  };
}

export type PedestrianHornEmotion = 'surprised' | 'angry';

export interface ChiayiHornReactionSpeech {
  emotion: PedestrianHornEmotion;
  line: string;
  pitch: number;
  rate: number;
}

export const CHIAYI_HORN_SURPRISED_LINES = [
  '哎喲喂呀！嚇死我啊啦！',
  '哇哩咧，喇叭按甲遐大聲！',
  '厚唷！差一點點就撞到了呢！',
  '夭壽喔！心臟差點跳出來！',
];

export const CHIAYI_HORN_ANGRY_LINES = [
  '安怎啦！是咧叭啥小喔！',
  '開慢一點會死喔，衝啥貨啦！',
  '沒看見有人在走路嗎？青冥喔！',
  '緊閃啦你，開甲像飛的一樣！',
];

/**
 * 依路人個性與車輛聲浪／車速挑選帶有嘉義在地口音語氣的驚訝或憤怒台詞與合成音高語速
 */
export function pickChiayiHornReactionLine(
  pedIndex: number,
  hornStyle: HornStyle,
  playerSpeedMs: number,
  forcedEmotion?: PedestrianHornEmotion
): ChiayiHornReactionSpeech {
  const seed = Math.abs(pedIndex * 11 + Math.round(Math.abs(playerSpeedMs) * 3));
  const angryBias = hornStyle === 'air_horn' || Math.abs(playerSpeedMs) > 9.5;
  const emotion: PedestrianHornEmotion =
    forcedEmotion ?? (angryBias ? (seed % 3 === 0 ? 'surprised' : 'angry') : seed % 2 === 0 ? 'surprised' : 'angry');

  if (emotion === 'angry') {
    const line = CHIAYI_HORN_ANGRY_LINES[seed % CHIAYI_HORN_ANGRY_LINES.length];
    return {
      emotion,
      line,
      pitch: 0.92 + (seed % 3) * 0.04,
      rate: 1.14,
    };
  }
  const line = CHIAYI_HORN_SURPRISED_LINES[seed % CHIAYI_HORN_SURPRISED_LINES.length];
  return {
    emotion,
    line,
    pitch: 1.14 + (seed % 3) * 0.05,
    rate: 1.18,
  };
}

export interface PedEnvBehavior {
  activeRatio: number;
  useUmbrella: boolean;
  briskRainWalk: boolean;
  speedMultiplier: number;
}

/**
 * 計算夜間與雨天對行人的密度、撐傘與快走影響
 */
export function computePedestrianEnvironmentFactor(
  worldHour: number,
  rainAmount: number
): PedEnvBehavior {
  const h = ((worldHour % 24) + 24) % 24;
  const isNight = h >= 21 || h < 5.5;
  const isRain = rainAmount > 0.25;
  let activeRatio = 1.0;
  if (isNight) activeRatio *= 0.48;
  if (isRain) activeRatio *= Math.max(0.45, 1.0 - rainAmount * 0.45);
  return {
    activeRatio: Math.max(0.28, Math.min(1.0, activeRatio)),
    useUmbrella: rainAmount > 0.24,
    briskRainWalk: isRain,
    speedMultiplier: isRain ? 1.38 : isNight ? 1.08 : 1.0,
  };
}

/**
 * 警笛都卜勒效應頻率倍率計算：
 * 警車朝聽者高速接近時音調升高，遠離時音調降低（夾限 0.78 ~ 1.28）
 */
export function computeSirenDopplerShift(
  sirenX: number,
  sirenZ: number,
  sirenVx: number,
  sirenVz: number,
  listenerX: number,
  listenerZ: number,
  listenerVx: number,
  listenerVz: number
): number {
  const rx = sirenX - listenerX;
  const rz = sirenZ - listenerZ;
  const dist = Math.hypot(rx, rz);
  if (dist < 0.2) return 1.0;
  const ux = rx / dist;
  const uz = rz / dist;
  // 相對徑向速度（正值表示靠近、負值表示遠離）
  const vApproach = (listenerVx - sirenVx) * ux + (listenerVz - sirenVz) * uz;
  // 遊戲比例音速縮放，讓時速 60~140 km/h 即可聽出清楚的警笛都卜勒感
  const cEff = 145;
  const ratio = cEff / Math.max(60, cEff - Math.max(-75, Math.min(75, vApproach)));
  return Math.max(0.78, Math.min(1.28, ratio));
}

export interface AmbientSoundLevels {
  oceanWaves: number;
  marketChatter: number;
  rainPatter: number;
}

export type SpatialAudioChannel = 'ocean' | 'boat' | 'market';

export interface SpatialEmitterDef {
  id: string;
  channel: SpatialAudioChannel;
  x: number;
  z: number;
  maxRange: number;
  weight: number;
}

export interface SpatialChannelState {
  gain: number;
  pan: number;
  nearestDist: number;
}

export interface HarborSpatialAudioMix {
  ocean: SpatialChannelState;
  boat: SpatialChannelState;
  market: SpatialChannelState;
  rainPatter: number;
}

/** 布袋觀光魚市與漁港空間音效發射源（海浪、停泊漁船／客輪引擎、魚市場人聲） */
export const BUDAI_SPATIAL_AUDIO_EMITTERS: SpatialEmitterDef[] = [
  // 海浪拍岸發射點（漁市西側堤岸、龍宮溪口、高跟鞋公園防波堤、商港）
  { id: 'ocean_quay_south', channel: 'ocean', x: -165, z: 65, maxRange: 260, weight: 0.95 },
  { id: 'ocean_quay_mid', channel: 'ocean', x: -240, z: -50, maxRange: 280, weight: 1.0 },
  { id: 'ocean_high_heel', channel: 'ocean', x: -880, z: -180, maxRange: 290, weight: 0.9 },
  { id: 'ocean_commercial_port', channel: 'ocean', x: -1580, z: 360, maxRange: 300, weight: 0.85 },

  // 停泊漁船 & 澎湖客輪引擎聲源（對應 budaiWorld 停泊船隻座標）
  { id: 'boat_quay_1', channel: 'boat', x: -158, z: 10, maxRange: 145, weight: 1.0 },
  { id: 'boat_quay_2', channel: 'boat', x: -158, z: 42, maxRange: 145, weight: 0.95 },
  { id: 'boat_quay_3', channel: 'boat', x: -158, z: 74, maxRange: 145, weight: 0.95 },
  { id: 'boat_quay_4', channel: 'boat', x: -158, z: 106, maxRange: 145, weight: 0.9 },
  { id: 'boat_canal_east', channel: 'boat', x: -10, z: -50, maxRange: 135, weight: 0.85 },
  { id: 'boat_canal_mid', channel: 'boat', x: -140, z: -50, maxRange: 140, weight: 0.9 },
  { id: 'boat_canal_west', channel: 'boat', x: -260, z: -50, maxRange: 145, weight: 0.85 },
  { id: 'boat_ferry_berth', channel: 'boat', x: -1880, z: 365, maxRange: 220, weight: 0.95 },

  // 布袋觀光魚市場攤商／海產市集／碼頭人聲
  { id: 'market_hall_center', channel: 'market', x: -68, z: -7, maxRange: 170, weight: 1.0 },
  { id: 'market_seafood_stalls', channel: 'market', x: -106, z: 24, maxRange: 145, weight: 0.92 },
  { id: 'market_harbor_plaza', channel: 'market', x: -132, z: 58, maxRange: 135, weight: 0.82 },

  // 東石漁人碼頭、朴子溪口、大埔曾文水庫與嘉義市文化路夜市空間音源
  { id: 'ocean_dongshi_wharf', channel: 'ocean', x: -2140, z: -8310, maxRange: 320, weight: 0.96 },
  { id: 'boat_dongshi_harbor', channel: 'boat', x: -2160, z: -8350, maxRange: 185, weight: 0.92 },
  { id: 'market_dongshi_wharf', channel: 'market', x: -2060, z: -8290, maxRange: 165, weight: 0.86 },
  { id: 'ocean_zengwen_dam', channel: 'ocean', x: 45120, z: 8840, maxRange: 340, weight: 0.85 },
  { id: 'market_chiayi_nightmarket', channel: 'market', x: 29980, z: -11360, maxRange: 210, weight: 0.95 },
];

/**
 * 計算單一空間音效頻道相對於聽者座標與朝向 (Three.js +Z forward, +Y up) 的音量衰減與左右聲道平衡 (pan -1..+1)
 */
export function computeSpatialChannelOutput(
  emitters: SpatialEmitterDef[],
  channel: SpatialAudioChannel,
  listenerX: number,
  listenerZ: number,
  listenerYaw: number
): SpatialChannelState {
  // Three.js Y-up: forward = (sin(yaw), cos(yaw)), right ear = forward × up = (-cos(yaw), sin(yaw))
  const rightX = -Math.cos(listenerYaw);
  const rightZ = Math.sin(listenerYaw);

  let weightedPan = 0;
  let totalWeight = 0;
  let peakGain = 0;
  let nearestDist = 9999;

  for (let i = 0; i < emitters.length; i++) {
    const em = emitters[i];
    if (em.channel !== channel) continue;
    const dx = em.x - listenerX;
    const dz = em.z - listenerZ;
    const dist = Math.hypot(dx, dz);
    if (dist < nearestDist) nearestDist = dist;
    if (dist >= em.maxRange) continue;

    const falloff = Math.pow(Math.max(0, 1 - dist / em.maxRange), 1.45);
    const contrib = Math.min(1, falloff * em.weight);
    if (contrib <= 0.002) continue;

    if (contrib > peakGain) peakGain = contrib;
    const pan = dist > 0.6 ? Math.max(-1, Math.min(1, (dx * rightX + dz * rightZ) / dist)) : 0;
    weightedPan += pan * contrib;
    totalWeight += contrib;
  }

  if (totalWeight <= 0.002) {
    return { gain: 0, pan: 0, nearestDist: Number(nearestDist.toFixed(1)) };
  }

  // Combine peak emitter proximity with subtle multi-source energy sum
  const combinedGain = Math.max(0, Math.min(1, peakGain + Math.max(0, totalWeight - peakGain) * 0.25));
  const finalPan = Math.max(-1, Math.min(1, weightedPan / totalWeight));
  return {
    gain: Number(combinedGain.toFixed(3)),
    pan: Number(finalPan.toFixed(3)),
    nearestDist: Number(nearestDist.toFixed(1)),
  };
}

/**
 * 依玩家座標、視角朝向、區域名稱、時段與雨勢計算空間化海浪、漁船引擎與魚市場人聲混音與聲道 (pan)
 */
export function computeHarborSpatialMix(
  listenerX: number,
  listenerZ: number,
  listenerYaw: number,
  district: string,
  worldHour: number,
  rainAmount: number,
  emitters: SpatialEmitterDef[] = BUDAI_SPATIAL_AUDIO_EMITTERS
): HarborSpatialAudioMix {
  const h = ((worldHour % 24) + 24) % 24;
  const oceanRaw = computeSpatialChannelOutput(emitters, 'ocean', listenerX, listenerZ, listenerYaw);
  const boatRaw = computeSpatialChannelOutput(emitters, 'boat', listenerX, listenerZ, listenerYaw);
  const marketRaw = computeSpatialChannelOutput(emitters, 'market', listenerX, listenerZ, listenerYaw);

  const isDayMarket = h >= 6 && h <= 21.5;
  const zoneMarketBoost = district.includes('魚市') || district.includes('市區') ? 0.18 : 0;
  const marketHourScale = isDayMarket ? 1.0 : 0.2;
  const marketRainScale = 1 - Math.max(0, Math.min(1, rainAmount)) * 0.45;
  const marketGain = Math.max(
    0,
    Math.min(1, (marketRaw.gain * marketHourScale + (marketRaw.gain > 0.05 ? zoneMarketBoost : 0)) * marketRainScale)
  );

  // Night fishing boats run slightly quieter harbor generator idle
  const boatHourScale = h >= 5 && h <= 22 ? 1.0 : 0.72;
  const boatGain = Math.max(0, Math.min(1, boatRaw.gain * boatHourScale));

  // Swell increases slightly in stormy weather
  const oceanGain = Math.max(0, Math.min(1, oceanRaw.gain * (1 + Math.max(0, Math.min(1, rainAmount)) * 0.25)));

  return {
    ocean: { ...oceanRaw, gain: Number(oceanGain.toFixed(3)) },
    boat: { ...boatRaw, gain: Number(boatGain.toFixed(3)) },
    market: { ...marketRaw, gain: Number(marketGain.toFixed(3)) },
    rainPatter: Math.max(0, Math.min(1, rainAmount)),
  };
}

/**
 * 依玩家座標、區域名稱、時段與雨勢計算環境空間音訊混音權重 (0~1)
 */
export function computeAmbientMix(
  playerX: number,
  playerZ: number,
  district: string,
  worldHour: number,
  rainAmount: number
): AmbientSoundLevels {
  const h = ((worldHour % 24) + 24) % 24;
  // 漁港西側海岸線與高跟鞋公園一帶海浪聲較強
  const coastDist = Math.max(0, playerX - -110);
  const oceanWaves = Math.max(0, Math.min(1, 1 - coastDist / 260));

  // 白天至晚間漁市 / 街區人聲
  const marketDist = Math.hypot(playerX - -68, playerZ - -7);
  const isDayMarket = h >= 6 && h <= 21.5;
  const zoneMarketBoost = district.includes('魚市') || district.includes('市區') ? 0.35 : 0;
  const rawMarket = isDayMarket
    ? Math.max(0, 1 - marketDist / 180) * 0.85 + zoneMarketBoost
    : 0.08;
  const marketChatter = Math.max(0, Math.min(1, rawMarket * (1 - rainAmount * 0.5)));

  const rainPatter = Math.max(0, Math.min(1, rainAmount));
  return { oceanWaves, marketChatter, rainPatter };
}

export interface VehiclePhysicsProfile {
  category: 'scooter' | 'car' | 'truck';
  massKg: number;
  accelMult: number;
  brakeMult: number;
  steerResponse: number;
  lateralGripMult: number;
  bodyRollScale: number;
  pitchDiveScale: number;
  wetSlipFactor: number;
}

/**
 * 區分輕型機車、小轎車、貨車三類以上物理手感參數
 */
export function getVehiclePhysicsProfile(kind: VehicleKind): VehiclePhysicsProfile {
  if (kind === 'scooter') {
    return {
      category: 'scooter',
      massKg: 118,
      accelMult: 1.16,
      brakeMult: 1.24,
      steerResponse: 1.38,
      lateralGripMult: 0.94,
      bodyRollScale: 1.85,
      pitchDiveScale: 1.25,
      wetSlipFactor: 1.32,
    };
  }
  if (kind === 'pickup') {
    return {
      category: 'truck',
      massKg: 2380,
      accelMult: 0.82,
      brakeMult: 0.78,
      steerResponse: 0.78,
      lateralGripMult: 0.88,
      bodyRollScale: 1.28,
      pitchDiveScale: 1.15,
      wetSlipFactor: 1.18,
    };
  }
  if (kind === 'suv') {
    return {
      category: 'car',
      massKg: 1860,
      accelMult: 0.93,
      brakeMult: 0.92,
      steerResponse: 0.9,
      lateralGripMult: 0.96,
      bodyRollScale: 1.15,
      pitchDiveScale: 1.05,
      wetSlipFactor: 1.08,
    };
  }
  if (kind === 'sports' || kind === 'police') {
    return {
      category: 'car',
      massKg: 1380,
      accelMult: 1.08,
      brakeMult: 1.12,
      steerResponse: 1.1,
      lateralGripMult: 1.06,
      bodyRollScale: 0.78,
      pitchDiveScale: 0.85,
      wetSlipFactor: 1.02,
    };
  }
  return {
    category: 'car',
    massKg: 1460,
    accelMult: 1.0,
    brakeMult: 1.0,
    steerResponse: 1.0,
    lateralGripMult: 1.0,
    bodyRollScale: 0.95,
    pitchDiveScale: 0.96,
    wetSlipFactor: 1.08,
  };
}

export interface WantedResponsePlan {
  wantedLevel: number;
  maxCruisers: number;
  deployRoadblocks: boolean;
  deployHelicopter: boolean;
  decayRatePerSec: number;
  pursuitAggression: number;
}

/**
 * 依 1-5 星通緝等級決定警力部署規模（警車、路障、直升機與甩開冷卻速率）
 */
export function computeWantedResponsePlan(wantedLevel: number): WantedResponsePlan {
  const lvl = Math.max(0, Math.min(5, Math.floor(wantedLevel)));
  if (lvl === 0) {
    return {
      wantedLevel: 0,
      maxCruisers: 0,
      deployRoadblocks: false,
      deployHelicopter: false,
      decayRatePerSec: 0,
      pursuitAggression: 0,
    };
  }
  return {
    wantedLevel: lvl,
    maxCruisers: lvl === 1 ? 1 : lvl === 2 ? 2 : lvl === 3 ? 3 : lvl === 4 ? 4 : 5,
    deployRoadblocks: lvl >= 3,
    deployHelicopter: lvl >= 4,
    decayRatePerSec: Math.max(0.65, 1.45 - lvl * 0.16),
    pursuitAggression: 0.72 + lvl * 0.14,
  };
}

export interface PolicePursuitStepInput {
  wantedLevel: number;
  currentThreat: number;
  inSight: boolean;
  closestUnitDist: number;
  activeUnits: number;
  wantedCooldown: number;
  dt: number;
}

export interface PolicePursuitStepResult {
  wantedLevel: number;
  wantedCooldown: number;
  threat: number;
  mode: PoliceSearchMode;
  cooldownRatio: number;
}

export const WANTED_COOLDOWN_MAX_SEC = 18;

/**
 * 警匪 AI 追捕／搜尋與即時警力威脅度 (0..100) 演算法：
 * - 目擊玩家 (inSight) 時警力鎖定並將威脅度推升，通緝星級不會消退。
 * - 玩家脫離建築遮蔽／警車與直升機視線後轉入「搜尋 / 脫離警戒」，威脅度平滑衰減且冷卻開始倒數。
 */
export function evaluatePoliceSearchAndThreat(
  input: PolicePursuitStepInput
): PolicePursuitStepResult {
  const lvl = Math.max(0, Math.min(5, Math.floor(input.wantedLevel)));
  const dt = Math.max(0, Math.min(0.25, input.dt));

  if (lvl === 0) {
    const cooledThreat = Math.max(0, input.currentThreat - 42 * dt);
    return {
      wantedLevel: 0,
      wantedCooldown: 0,
      threat: Math.round(cooledThreat * 10) / 10,
      mode: 'idle',
      cooldownRatio: 0,
    };
  }

  const plan = computeWantedResponsePlan(lvl);
  const proxFactor =
    input.closestUnitDist < 999
      ? Math.max(0, Math.min(1, 1 - input.closestUnitDist / 135))
      : 0;
  const unitBonus = Math.min(14, input.activeUnits * 3.5);

  let nextThreat = input.currentThreat;
  let nextCooldown = input.wantedCooldown;
  let nextWanted = lvl;

  if (input.inSight) {
    // 目擊中：重置或保持較高冷卻，威脅度快速升至與星級、距離成正比的區間
    const targetThreat = Math.min(100, 38 + lvl * 11 + proxFactor * 26 + unitBonus);
    const rate = targetThreat > nextThreat ? 55 : 18;
    nextThreat += Math.sign(targetThreat - nextThreat) * Math.min(Math.abs(targetThreat - nextThreat), rate * dt);
    nextCooldown = Math.max(nextCooldown, WANTED_COOLDOWN_MAX_SEC * (0.72 + lvl * 0.05));
  } else {
    // 脫離視線：進入搜尋冷卻期，威脅度隨距上次目擊與警車距離逐步冷卻
    const floorThreat = Math.max(8, lvl * 7 + proxFactor * 22);
    const coolSpeed = proxFactor < 0.25 ? 16 : 9;
    if (nextThreat > floorThreat) {
      nextThreat = Math.max(floorThreat, nextThreat - coolSpeed * dt);
    } else {
      nextThreat = Math.min(floorThreat, nextThreat + 8 * dt);
    }
    const evasionBoost = input.closestUnitDist > 95 ? 1.38 : 0.92;
    nextCooldown -= plan.decayRatePerSec * evasionBoost * dt;
    if (nextCooldown <= 0) {
      nextWanted = Math.max(0, lvl - 1);
      nextCooldown = nextWanted > 0 ? 14 : 0;
    }
  }

  nextThreat = Math.max(0, Math.min(100, nextThreat));
  const mode: PoliceSearchMode =
    nextWanted === 0
      ? 'idle'
      : input.inSight
        ? 'pursuing'
        : nextThreat >= 32
          ? 'searching'
          : 'evading';

  return {
    wantedLevel: nextWanted,
    wantedCooldown: Math.max(0, nextCooldown),
    threat: Math.round(nextThreat * 10) / 10,
    mode,
    cooldownRatio:
      nextWanted > 0
        ? Math.max(0, Math.min(1, nextCooldown / WANTED_COOLDOWN_MAX_SEC))
        : 0,
  };
}

/** 單次極嚴重撞擊立即引爆門檻 (m/s，約 202 km/h，避免正常擦撞過易爆炸) */
export const SEVERE_CRASH_EXPLOSION_SPEED_MS = 56;

export interface CrashDamageResult {
  damageDelta: number;
  nextDamage: number;
  explodedNow: boolean;
}

/**
 * 計算車輛撞擊累積損壞與是否因過重撞擊或耐久歸零而引爆
 */
export function computeCrashDamageAndExplosion(
  currentDamage: number,
  impactSpeedMs: number,
  massFactor = 1.0,
  speedThresholdMs = SEVERE_CRASH_EXPLOSION_SPEED_MS
): CrashDamageResult {
  const absSpd = Math.max(0, Math.abs(impactSpeedMs));
  if (absSpd < 8) {
    return {
      damageDelta: 0,
      nextDamage: Math.max(0, Math.min(1, currentDamage)),
      explodedNow: currentDamage >= 1,
    };
  }
  const severeHit = absSpd >= speedThresholdMs;
  const rawDelta = Math.min(0.22, (absSpd - 8.0) * 0.0145 * massFactor);
  const nextDamage = severeHit ? 1 : Math.min(1, Math.max(0, currentDamage) + rawDelta);
  return {
    damageDelta: rawDelta,
    nextDamage,
    explodedNow: severeHit || nextDamage >= 1,
  };
}

/**
 * 計算爆炸衝擊波隨距離衰減的傷害與推力係數 (0..1)
 */
export function computeExplosionBlastFactor(distanceMeters: number, blastRadiusMeters = 10.5): number {
  if (distanceMeters >= blastRadiusMeters || distanceMeters < 0) return 0;
  const falloff = 1 - distanceMeters / blastRadiusMeters;
  return Math.max(0, Math.min(1, falloff * falloff));
}

export interface CounterSteerInput {
  driftAngleRad: number;
  steerInput: number;
  speedMs: number;
  tireGrip: number;
  handlingLevel?: number;
  handbrake: boolean;
  kind: VehicleKind;
}

export interface CounterSteerResult {
  active: boolean;
  intensity: number;
  compensationSteer: number;
  targetFrontWheelAngleRad: number;
  yawTurnAuthority: number;
  driftRecoveryRate: number;
  wheelVisualFeedbackRad: number;
}

/**
 * 反饋轉向輔助系統（Counter-Steer Assist）：
 * 當輪胎側滑角過大時，依實車賽道動態自動計算反向補償轉向角、橫擺角速度阻尼與車尾回正率，
 * 在保留手煞車自主甩尾手感的同時提升高速救車容錯率。
 */
export function evaluateCounterSteerAssist(input: CounterSteerInput): CounterSteerResult {
  if (input.kind === 'boat') {
    return {
      active: false,
      intensity: 0,
      compensationSteer: 0,
      targetFrontWheelAngleRad: 0,
      yawTurnAuthority: 1,
      driftRecoveryRate: 0,
      wheelVisualFeedbackRad: 0,
    };
  }

  const absSpeed = Math.abs(input.speedMs);
  const absDrift = Math.abs(input.driftAngleRad);
  const activationThreshold = input.kind === 'scooter' ? 0.095 : 0.08;

  if (absSpeed < 6.0 || absDrift <= activationThreshold) {
    return {
      active: false,
      intensity: 0,
      compensationSteer: 0,
      targetFrontWheelAngleRad: 0,
      yawTurnAuthority: 1,
      driftRecoveryRate: 0,
      wheelVisualFeedbackRad: 0,
    };
  }

  // 依照側滑嚴重度（~4.6° → ~24°）與車速因子平滑介入
  const slipRatio = Math.max(0, Math.min(1, (absDrift - activationThreshold) / 0.34));
  const speedRatio = Math.max(0, Math.min(1, (absSpeed - 6.0) / 14.0));
  const handlingBonus = 1 + Math.max(0, Math.min(5, input.handlingLevel ?? 0)) * 0.045;
  const surfaceFactor = 0.82 + (1 - Math.max(0.35, Math.min(1, input.tireGrip))) * 0.32;
  const handbrakeAuthority = input.handbrake ? 0.42 : 1.0;

  const rawIntensity = Math.min(1, slipRatio * (0.45 + 0.55 * speedRatio) * handlingBonus * handbrakeAuthority);
  if (rawIntensity < 0.02) {
    return {
      active: false,
      intensity: 0,
      compensationSteer: 0,
      targetFrontWheelAngleRad: 0,
      yawTurnAuthority: 1,
      driftRecoveryRate: 0,
      wheelVisualFeedbackRad: 0,
    };
  }

  // driftAngle > 0 代表車頭朝左偏於行進軌跡，正確救車反打方向為負值（向右反打對準行進線）
  const counterDir = -Math.sign(input.driftAngleRad);
  const driverMatchesCounter =
    input.steerInput !== 0 && Math.sign(input.steerInput) === counterDir;
  const driverSteersIntoSpin =
    input.steerInput !== 0 && Math.sign(input.steerInput) !== counterDir;

  // 若玩家已主動反打，給予柔和追蹤；若玩家仍往打滑方向推頭或放開方向盤，系統積極介入補償
  const steerBlend = driverMatchesCounter
    ? 0.46
    : driverSteersIntoSpin
      ? 0.96
      : 0.78;

  const maxAssistSteer = input.kind === 'sports' ? 0.88 : 0.78;
  const compensationMag = Math.min(maxAssistSteer, rawIntensity * steerBlend * surfaceFactor);
  const compensationSteer = Number((counterDir * compensationMag).toFixed(4));

  // 嚴重打滑仍往同向打死時抑制過度橫擺力矩，防止車尾直接掉頭打轉
  const oversteerPenalty = driverSteersIntoSpin ? 0.56 * rawIntensity : 0.24 * rawIntensity;
  const yawTurnAuthority = Number(Math.max(0.36, 1 - oversteerPenalty).toFixed(3));

  const targetFrontWheelAngleRad = Number(
    Math.max(-0.52, Math.min(0.52, counterDir * Math.min(0.46, absDrift * 0.82 * rawIntensity))).toFixed(4)
  );
  const driftRecoveryRate = Number(
    ((input.handbrake ? 0.85 : 2.35) * rawIntensity * (0.7 + 0.3 * Math.max(0.4, input.tireGrip)) * handlingBonus).toFixed(3)
  );
  const wheelVisualFeedbackRad = Number((counterDir * Math.min(0.55, absDrift * 0.95 * rawIntensity)).toFixed(4));

  return {
    active: true,
    intensity: Number(rawIntensity.toFixed(3)),
    compensationSteer,
    targetFrontWheelAngleRad,
    yawTurnAuthority,
    driftRecoveryRate,
    wheelVisualFeedbackRad,
  };
}

const VEHICLE_REALISTIC_MASS_KG: Record<VehicleKind, number> = {
  scooter: 145,
  sedan: 1380,
  sports: 1420,
  police: 1620,
  suv: 2050,
  pickup: 2380,
  boat: 1850,
};

export function getVehicleMassKg(kind: VehicleKind): number {
  return VEHICLE_REALISTIC_MASS_KG[kind] ?? 1400;
}

export type CrashImpactZone = 'front' | 'side' | 'rear';
export type CrashTargetKind = 'wall' | 'vehicle' | 'prop';

export interface RealisticCrashInput {
  currentDamage: number;
  vehicleKind: VehicleKind;
  closingSpeedNormalMs: number;
  tangentialSpeedMs?: number;
  impactNormalCos?: number;
  targetKind: CrashTargetKind;
  otherMassKg?: number;
  impactZone?: CrashImpactZone;
}

export interface RealisticCrashResult {
  effectiveImpulseMs: number;
  massTransferRatio: number;
  damageDelta: number;
  nextDamage: number;
  glassDamageDelta: number;
  driverHealthLoss: number;
  shouldStallEngine: boolean;
  stallDurationSec: number;
  severity: 'scrape' | 'minor' | 'moderate' | 'severe' | 'catastrophic';
  explodedNow: boolean;
}

/**
 * 真實撞擊損壞判定：
 * 結合法線垂直撞擊分量（淺角度擦牆不會像正面撞牆重傷）、車對車真實質量比動量交換、
 * 撞擊部位（front / side / rear）機械敏感度與車體吸能曲線計算結構損壞、玻璃碎裂、熄火與人員Ｇ力傷害。
 */
export function computeRealisticCrashDamage(input: RealisticCrashInput): RealisticCrashResult {
  const prevDmg = Math.max(0, Math.min(1, input.currentDamage));
  const normalClosing = Math.max(0, input.closingSpeedNormalMs);
  const tangential = Math.max(0, input.tangentialSpeedMs ?? 0);
  const normalCos = Math.max(0.05, Math.min(1.0, input.impactNormalCos ?? 1.0));
  const selfMassKg = getVehicleMassKg(input.vehicleKind);
  const zone: CrashImpactZone = input.impactZone ?? 'front';

  // 車體結構吸能耐衝擊調整（梯形大樑皮卡/SUV 耐撞、輕型機車脆弱）
  const frameResilience =
    input.vehicleKind === 'pickup'
      ? 0.84
      : input.vehicleKind === 'suv' || input.vehicleKind === 'police'
        ? 0.90
        : input.vehicleKind === 'scooter'
          ? 1.18
          : 1.0;

  let massTransferRatio = 1.0;
  if (input.targetKind === 'wall') {
    massTransferRatio = frameResilience;
  } else if (input.targetKind === 'prop') {
    const propMass = Math.max(35, input.otherMassKg ?? 110);
    massTransferRatio = Math.min(0.65, (2 * propMass) / (selfMassKg + propMass) * 1.45) * frameResilience;
  } else {
    const otherMass = Math.max(120, input.otherMassKg ?? 1400);
    // 雙車碰撞動量分配：同等車重為 1.0，輕車撞重車承受遠高於重車撞輕車的速度變化 (Δv)
    massTransferRatio = Math.max(0.10, Math.min(1.88, (2 * otherMass) / (selfMassKg + otherMass))) * frameResilience;
  }

  // 垂直撞擊分量為主（淺角度摩擦僅轉化為極少量表層刮擦能）
  const glancingScaling = input.targetKind === 'wall' ? 0.35 + 0.65 * normalCos : 0.55 + 0.45 * normalCos;
  const tangentialScrapeContribution = tangential * (input.targetKind === 'wall' ? 0.045 : 0.06);
  const effectiveImpulseMs = normalClosing * glancingScaling * massTransferRatio + tangentialScrapeContribution;

  // 低速保險桿擦碰 (< 3.4 m/s ≈ 13 km/h) 不會累積結構毀損
  if (effectiveImpulseMs < 3.4) {
    return {
      effectiveImpulseMs: Number(effectiveImpulseMs.toFixed(3)),
      massTransferRatio: Number(massTransferRatio.toFixed(3)),
      damageDelta: 0,
      nextDamage: prevDmg,
      glassDamageDelta: 0,
      driverHealthLoss: 0,
      shouldStallEngine: false,
      stallDurationSec: 0,
      severity: 'scrape',
      explodedNow: prevDmg >= 1,
    };
  }

  // 部位敏感度：車頭水箱/引擎受創較易損與熄火；車側剛性較低容易傷及座艙；車尾緩衝較大
  const zoneDamageMult = zone === 'front' ? 1.12 : zone === 'side' ? 1.05 : 0.78;
  const excess = effectiveImpulseMs - 3.4;
  // 平方根+二次混合動能曲線：輕撞幾％刮傷，高速正面撞擊快速疊加結構毀損
  const kineticDamage = (excess * 0.0082 + excess * excess * 0.00032) * zoneDamageMult;
  const clampedDelta = Math.min(0.88, kineticDamage);

  const catastrophicHit =
    effectiveImpulseMs >= 48 && (input.targetKind === 'wall' || (input.otherMassKg ?? 1400) >= 850);
  const nextDamage = catastrophicHit ? 1 : Math.min(1, prevDmg + clampedDelta);
  const explodedNow = catastrophicHit || nextDamage >= 1;

  // 擋風玻璃受前向/側向劇烈減速或衝擊時產生裂痕
  const glassThreshold = zone === 'front' ? 11.5 : 15.0;
  const glassDamageDelta =
    effectiveImpulseMs >= glassThreshold
      ? Math.min(1, 0.18 + (effectiveImpulseMs - glassThreshold) * 0.028)
      : 0;

  // 座艙乘員僅在高速劇烈減速 (> 16.5 m/s ≈ 62 km/h 實質衝量) 或側撞侵入時承受 G 力傷害
  const gForceThreshold = zone === 'side' ? 14.0 : 17.5;
  const driverHealthLoss =
    effectiveImpulseMs >= gForceThreshold
      ? Math.min(28, Math.round((effectiveImpulseMs - gForceThreshold) * (zone === 'side' ? 0.95 : 0.65)))
      : 0;

  const stallThreshold = zone === 'front' ? 14.5 : zone === 'side' ? 19.5 : 22.5;
  const shouldStallEngine = !explodedNow && effectiveImpulseMs >= stallThreshold && input.vehicleKind !== 'boat';
  const stallDurationSec = shouldStallEngine
    ? Number(Math.min(4.2, 1.35 + (effectiveImpulseMs - stallThreshold) * 0.08).toFixed(2))
    : 0;

  const severity: RealisticCrashResult['severity'] = explodedNow
    ? 'catastrophic'
    : effectiveImpulseMs >= 22
      ? 'severe'
      : effectiveImpulseMs >= 11
        ? 'moderate'
        : 'minor';

  return {
    effectiveImpulseMs: Number(effectiveImpulseMs.toFixed(3)),
    massTransferRatio: Number(massTransferRatio.toFixed(3)),
    damageDelta: Number(clampedDelta.toFixed(4)),
    nextDamage: Number(nextDamage.toFixed(4)),
    glassDamageDelta: Number(glassDamageDelta.toFixed(3)),
    driverHealthLoss,
    shouldStallEngine,
    stallDurationSec,
    severity,
    explodedNow,
  };
}

export type RepeatableJobId =
  | 'delivery_loop'
  | 'taxi_fare'
  | 'freight_haul'
  | 'dongshi_heist'
  | 'thsr_intercept'
  | 'alishan_convoy';

export interface RepeatableJobTemplate {
  id: RepeatableJobId;
  title: string;
  pickupLabel: string;
  pickupX: number;
  pickupZ: number;
  dropoffLabel: string;
  dropoffX: number;
  dropoffZ: number;
  pickupTimeSec: number;
  dropoffTimeSec: number;
  rewardCash: number;
  vehicleHint: string;
}

export const REPEATABLE_JOB_LOCATIONS: Array<{
  name: string;
  x: number;
  z: number;
}> = [
  { name: '布袋觀光魚市南門', x: -68, z: 16 },
  { name: '7-ELEVEN 布袋港門市', x: 148, z: 16 },
  { name: '高跟鞋教堂海景公園', x: -790, z: -240 },
  { name: '布袋嘉應廟廣場', x: 560, z: -195 },
  { name: '台17線洲南鹽場路口', x: 1056, z: -720 },
  { name: '布袋商港旅客中心', x: -1480, z: 320 },
  { name: '好美里 3D 彩繪村口', x: -1520, z: 4380 },
  { name: '台南北門井仔腳鹽田', x: -1720, z: 13040 },
];

export function generateRepeatableJob(
  id: RepeatableJobId,
  seedIdx: number
): RepeatableJobTemplate {
  const n = REPEATABLE_JOB_LOCATIONS.length;
  const pickA = REPEATABLE_JOB_LOCATIONS[Math.abs(seedIdx) % n];
  const pickB = REPEATABLE_JOB_LOCATIONS[(Math.abs(seedIdx) + 3) % n];
  const dist = Math.hypot(pickB.x - pickA.x, pickB.z - pickA.z);
  const baseReward = Math.round(dist * 0.65);

  if (id === 'delivery_loop') {
    return {
      id,
      title: '外送快遞 · 蚵仔煎急件',
      pickupLabel: pickA.name,
      pickupX: pickA.x,
      pickupZ: pickA.z,
      dropoffLabel: pickB.name,
      dropoffX: pickB.x,
      dropoffZ: pickB.z,
      pickupTimeSec: 65,
      dropoffTimeSec: Math.max(65, Math.round(dist * 0.14) + 38),
      rewardCash: Math.max(550, Math.min(2400, baseReward + 320)),
      vehicleHint: '建議駕駛輕型機車穿街送餐',
    };
  }
  if (id === 'taxi_fare') {
    return {
      id,
      title: '計程車載客 · 沿海接駁',
      pickupLabel: pickA.name,
      pickupX: pickA.x,
      pickupZ: pickA.z,
      dropoffLabel: pickB.name,
      dropoffX: pickB.x,
      dropoffZ: pickB.z,
      pickupTimeSec: 70,
      dropoffTimeSec: Math.max(70, Math.round(dist * 0.13) + 42),
      rewardCash: Math.max(680, Math.min(2800, baseReward + 420)),
      vehicleHint: '需駕駛四輪汽車載送乘客',
    };
  }
  return {
    id,
    title: '貨運運輸 · 漁港冷凍鮮貨',
    pickupLabel: '布袋商港貨櫃碼頭',
    pickupX: -1480,
    pickupZ: 320,
    dropoffLabel: pickB.name,
    dropoffX: pickB.x,
    dropoffZ: pickB.z,
    pickupTimeSec: 75,
    dropoffTimeSec: Math.max(80, Math.round(dist * 0.16) + 50),
    rewardCash: Math.max(920, Math.min(3400, baseReward + 680)),
    vehicleHint: '建議駕駛貨卡／休旅穩定運貨',
  };
}

export interface MissionTaskConfig {
  kind: 'waypoint' | 'cargo_load' | 'cargo_unload' | 'honk_signal' | 'photo_evidence' | 'decrypt_signal';
  prompt: string;
  holdKeyLabel: string;
  durationSec: number;
  triggerPoliceAmbush?: boolean;
}

export function resolveMissionTaskConfig(
  missionId: string | null,
  stage: 'pickup' | 'dropoff' | 'main' = 'main'
): MissionTaskConfig {
  switch (missionId) {
    case 'oyster_express':
      return {
        kind: 'cargo_unload',
        prompt: '停妥車輛並長按 [E] 將鮮蚵籃卸貨點交餐廳主廚',
        holdKeyLabel: '長按 E 卸貨點交',
        durationSec: 2.2,
      };
    case 'salt_smuggler':
      return {
        kind: 'decrypt_signal',
        prompt: '停妥並長按 [E] 關閉海巡雷達信標並封存鹽包',
        holdKeyLabel: '長按 E 干擾信標',
        durationSec: 2.6,
        triggerPoliceAmbush: true,
      };
    case 'high_heel_stunt':
      return {
        kind: 'honk_signal',
        prompt: '抵達高跟鞋廣場後按 [H] 鳴笛兩聲完成炫技打卡',
        holdKeyLabel: '按 H 鳴笛打卡',
        durationSec: 0.2,
      };
    case 'haomeili_express':
      return {
        kind: 'photo_evidence',
        prompt: '按 [E] 拍攝好美里 3D 彩繪送達憑證完成交貨',
        holdKeyLabel: '按 E 拍照驗收',
        durationSec: 0.2,
      };
    case 'campus_courier':
      return {
        kind: 'cargo_unload',
        prompt: '長按 [E] 將校慶冰飲補給箱搬進布袋國中帳篷',
        holdKeyLabel: '長按 E 搬運補給',
        durationSec: 2.0,
      };
    case 'beimen_salt_run':
      return {
        kind: 'cargo_load',
        prompt: '停妥並長按 [E] 裝載井仔腳精品日曬鹽包',
        holdKeyLabel: '長按 E 裝載鹽包',
        durationSec: 2.2,
      };
    case 'puppet_delivery':
      return {
        kind: 'honk_signal',
        prompt: '抵達廟埕戲台旁按 [H] 鳴笛通知劇團開棚接手',
        holdKeyLabel: '按 H 鳴笛通知',
        durationSec: 0.2,
      };
    case 'sea_patrol':
      return {
        kind: 'photo_evidence',
        prompt: '靠近可疑海域後按 [E] 拍攝走私快艇蒐證回報',
        holdKeyLabel: '按 E 海域蒐證',
        durationSec: 0.2,
      };
    case 'delivery_loop':
      if (stage === 'pickup') {
        return {
          kind: 'cargo_load',
          prompt: '停靠攤位並長按 [E] 核對外送單裝入保溫箱',
          holdKeyLabel: '長按 E 取餐裝箱',
          durationSec: 1.8,
        };
      }
      return {
        kind: 'honk_signal',
        prompt: '停靠送達點按 [H] 鳴笛通知顧客簽收外送',
        holdKeyLabel: '按 H 鳴笛交餐',
        durationSec: 0.2,
      };
    case 'taxi_fare':
      if (stage === 'pickup') {
        return {
          kind: 'honk_signal',
          prompt: '停妥載客點並按 [H] 鳴笛示意乘客上車',
          holdKeyLabel: '按 H 鳴笛迎客',
          durationSec: 0.2,
        };
      }
      return {
        kind: 'cargo_unload',
        prompt: '停穩車輛後長按 [E] 結算跳表車資送客下車',
        holdKeyLabel: '長按 E 結算下車',
        durationSec: 1.6,
      };
    case 'freight_haul':
      if (stage === 'pickup') {
        return {
          kind: 'cargo_load',
          prompt: '停進裝卸區並長按 [E] 操作尾門裝載冷凍貨櫃',
          holdKeyLabel: '長按 E 吊掛裝櫃',
          durationSec: 2.4,
        };
      }
      return {
        kind: 'cargo_unload',
        prompt: '停妥後長按 [E] 卸下冷凍鮮貨完成雙聯簽收',
        holdKeyLabel: '長按 E 卸櫃簽收',
        durationSec: 2.2,
      };
    case 'dongshi_heist':
      return stage === 'dropoff'
        ? {
            kind: 'cargo_unload',
            prompt: '進入太保秘倉後停車長按 [E] 拆封海巡加密金庫並分贓 ($8,500)',
            holdKeyLabel: '長按 E 拆封金庫',
            durationSec: 2.6,
            triggerPoliceAmbush: true,
          }
        : {
            kind: 'decrypt_signal',
            prompt: '抵達東石碼頭暗樁或縣168線接應點，長按 [E] 駭入海巡押運鎖並裝載金庫',
            holdKeyLabel: '長按 E 駭入載貨',
            durationSec: 2.4,
            triggerPoliceAmbush: true,
          };
    case 'thsr_intercept':
      return stage === 'dropoff'
        ? {
            kind: 'honk_signal',
            prompt: '衝抵嘉義中央噴水圓環夜市側線，按 [H] 鳴笛兩聲完成交接 ($7,800)',
            holdKeyLabel: '按 H 鳴笛交接',
            durationSec: 0.25,
          }
        : {
            kind: 'cargo_load',
            prompt: '停靠高鐵嘉義站特快車道旁，長按 [E] 搶收晶片箱並突圍警網',
            holdKeyLabel: '長按 E 搶收晶片箱',
            durationSec: 2.1,
            triggerPoliceAmbush: true,
          };
    case 'alishan_convoy':
      return stage === 'dropoff'
        ? {
            kind: 'photo_evidence',
            prompt: '全速攻頂至阿里山 860m 神木觀景台，按 [E] 拍下衛星接應信號完成傳奇劫案 ($12,500)',
            holdKeyLabel: '按 E 發送衛星訊號',
            durationSec: 0.25,
          }
        : {
            kind: 'decrypt_signal',
            prompt: '於觸口山門或奮起湖中繼站長按 [E] 干擾山區軍警通訊車後繼續上山',
            holdKeyLabel: '長按 E 干擾軍警頻道',
            durationSec: 2.4,
            triggerPoliceAmbush: true,
          };
    default:
      return {
        kind: 'waypoint',
        prompt: '進入光環目標區域',
        holdKeyLabel: '前往目標點',
        durationSec: 0.1,
      };
  }
}

export interface MissionHoldEvalInput {
  kind: MissionTaskConfig['kind'];
  inZone: boolean;
  speedMs: number;
  holdingAction: boolean;
  currentProgress: number;
  durationSec: number;
  dt: number;
}

export interface MissionHoldEvalResult {
  progress: number;
  completed: boolean;
  speedTooHigh: boolean;
}

export function evaluateMissionHoldTask(input: MissionHoldEvalInput): MissionHoldEvalResult {
  const cur = Math.max(0, Math.min(1, input.currentProgress));
  if (!input.inZone) {
    return {
      progress: Math.max(0, cur - Math.max(0, input.dt) * 0.55),
      completed: false,
      speedTooHigh: false,
    };
  }
  const speedTooHigh = Math.abs(input.speedMs) > 6.5;
  if (input.kind === 'waypoint') {
    return { progress: 1, completed: true, speedTooHigh: false };
  }
  if (!input.holdingAction || speedTooHigh) {
    return {
      progress: cur,
      completed: false,
      speedTooHigh,
    };
  }
  const step = Math.max(0, input.dt) / Math.max(0.35, input.durationSec);
  const next = Math.min(1, cur + step);
  return {
    progress: next,
    completed: next >= 0.999,
    speedTooHigh: false,
  };
}

export interface MissionCutsceneShotPreset {
  camOffsetX: number;
  camOffsetY: number;
  camOffsetZ: number;
  lookHeight: number;
  fov: number;
  endDriftX: number;
  endDriftY: number;
  endDriftZ: number;
}

export interface MissionCutscenePreset {
  badge: string;
  title: string;
  speaker: string;
  subtitle: string;
  accentColor: string;
  durationSec: number;
  targetX: number;
  targetZ: number;
  shots: MissionCutsceneShotPreset[];
}

export function buildMissionCutscenePreset(
  kind: 'mission_start' | 'mission_stage' | 'mission_complete' | 'story_chapter',
  opts: {
    title: string;
    targetX: number;
    targetZ: number;
    speaker?: string;
    subtitle?: string;
    accentColor?: string;
    badge?: string;
  }
): MissionCutscenePreset {
  if (kind === 'story_chapter') {
    return {
      badge: opts.badge ?? 'STORY CHAPTER · 劇情過場',
      title: opts.title,
      speaker: opts.speaker ?? '阿海 · 小嵐',
      subtitle: opts.subtitle ?? '港口暗潮再次推進，準備前往下一個布袋據點。',
      accentColor: opts.accentColor ?? '#fb7185',
      durationSec: 4.8,
      targetX: opts.targetX,
      targetZ: opts.targetZ,
      shots: [
        { camOffsetX: 11, camOffsetY: 5.5, camOffsetZ: 12, lookHeight: 1.8, fov: 50, endDriftX: -5, endDriftY: 1.0, endDriftZ: -3 },
        { camOffsetX: -9, camOffsetY: 3.4, camOffsetZ: -9, lookHeight: 1.6, fov: 46, endDriftX: 4, endDriftY: 0.6, endDriftZ: 5 },
      ],
    };
  }
  if (kind === 'mission_complete') {
    return {
      badge: opts.badge ?? 'MISSION PASSED · 差事達成',
      title: opts.title,
      speaker: opts.speaker ?? '委託人回報',
      subtitle: opts.subtitle ?? '貨物已點收完畢，賞金直接匯入你的海港帳戶！',
      accentColor: opts.accentColor ?? '#34d399',
      durationSec: 3.6,
      targetX: opts.targetX,
      targetZ: opts.targetZ,
      shots: [
        { camOffsetX: 8, camOffsetY: 4.2, camOffsetZ: 9, lookHeight: 1.5, fov: 48, endDriftX: -7, endDriftY: 1.2, endDriftZ: 2 },
        { camOffsetX: -7, camOffsetY: 6.8, camOffsetZ: -6, lookHeight: 1.2, fov: 54, endDriftX: 3, endDriftY: 1.8, endDriftZ: 4 },
      ],
    };
  }
  if (kind === 'mission_stage') {
    return {
      badge: opts.badge ?? 'CARGO SECURED · 階段交接',
      title: opts.title,
      speaker: opts.speaker ?? '現場接應',
      subtitle: opts.subtitle ?? '貨物與乘客已就位，立刻出發前往下一站交差！',
      accentColor: opts.accentColor ?? '#38bdf8',
      durationSec: 3.2,
      targetX: opts.targetX,
      targetZ: opts.targetZ,
      shots: [
        { camOffsetX: 7.5, camOffsetY: 3.2, camOffsetZ: 8, lookHeight: 1.4, fov: 46, endDriftX: -4, endDriftY: 0.9, endDriftZ: -2 },
      ],
    };
  }
  return {
    badge: opts.badge ?? 'MISSION BRIEFING · 任務簡報',
    title: opts.title,
    speaker: opts.speaker ?? '派單總台 · 漁市情報',
    subtitle: opts.subtitle ?? '鎖定路線與目標據點，抵達後依指示完成現場作業！',
    accentColor: opts.accentColor ?? '#fbbf24',
    durationSec: 4.0,
    targetX: opts.targetX,
    targetZ: opts.targetZ,
    shots: [
      { camOffsetX: 9.5, camOffsetY: 4.4, camOffsetZ: 10.5, lookHeight: 1.6, fov: 50, endDriftX: -4, endDriftY: 0.8, endDriftZ: -4 },
      { camOffsetX: -8, camOffsetY: 6.2, camOffsetZ: -8, lookHeight: 1.8, fov: 56, endDriftX: 5, endDriftY: -0.6, endDriftZ: 5 },
    ],
  };
}

export interface DiverseTrafficSpawnSpec {
  archetypeId: string;
  kind: VehicleKind;
  name: string;
  colorHex: number;
  cruiseSpeedMs: number;
  variant?: TaiwanStreetCarVariant;
}

/**
 * 依加權比例與路段（台61快速道路／一般市區街道）挑選多樣化路面交通車輛規格：
 * 包含經典國產房車／掀背車、台式小黃計程車、外送／通勤機車、都會 SUV、漁業／冷凍貨卡與西濱 GT 轎跑。
 */
export function selectDiverseTrafficSpawnSpec(
  index: number,
  isHighway61: boolean
): DiverseTrafficSpawnSpec {
  const seed = Math.abs(Math.floor(index));
  // 週期權重池（約 38% 國產房車、62% 其它多樣化車種）
  const slot = (seed * 7 + Math.floor(seed / 3) * 5) % 100;
  if (slot < 38) {
    const v =
      TAIWAN_STREET_CAR_VARIANTS[
        (seed * 3 + Math.floor(seed / 4)) % TAIWAN_STREET_CAR_VARIANTS.length
      ];
    const colorHex = v.defaultColors[seed % v.defaultColors.length];
    const baseSpd = v.vehicleKind === 'sports' ? 16.4 : v.bodyStyle === 'hatchback' ? 13.4 : 14.2;
    return {
      archetypeId: `${v.id}_${v.bodyStyle}`,
      kind: v.vehicleKind,
      name: v.name,
      colorHex,
      cruiseSpeedMs: isHighway61 ? Math.max(24.5, baseSpd + 9.5) : baseSpd + ((seed % 3) - 1) * 0.7,
      variant: v,
    };
  }

  const eligible = TRAFFIC_VEHICLE_ARCHETYPES.filter((a) => !isHighway61 || a.allowHighway61);
  let totalWeight = 0;
  for (let i = 0; i < eligible.length; i++) totalWeight += eligible[i].weight;

  let roll = ((seed * 19 + 11) % Math.max(1, totalWeight));
  let chosen = eligible[0];
  for (let i = 0; i < eligible.length; i++) {
    if (roll < eligible[i].weight) {
      chosen = eligible[i];
      break;
    }
    roll -= eligible[i].weight;
  }

  let variant: TaiwanStreetCarVariant | undefined = chosen.variant;
  let displayName = chosen.name;
  if (chosen.customEdition === 'taiwan_taxi') {
    const taxiV = TAIWAN_STREET_TAXI_VARIANTS[seed % TAIWAN_STREET_TAXI_VARIANTS.length];
    variant = taxiV;
    displayName = taxiV.name;
  } else if (chosen.customEdition === 'delivery_scooter' || chosen.customEdition === 'harbor_freight') {
    variant = {
      id: 'toyota_altis',
      year: 2023,
      name: chosen.name,
      vehicleKind: chosen.kind,
      bodyStyle: 'sedan',
      defaultColors: chosen.colors,
      customEdition: chosen.customEdition,
    };
  }

  const colorHex = chosen.colors[seed % chosen.colors.length];
  const cruiseSpeedMs = isHighway61
    ? Math.max(23.5, chosen.cruiseSpeedMs + 8.5)
    : chosen.cruiseSpeedMs + ((seed % 3) - 1) * 0.65;

  return {
    archetypeId: chosen.archetypeId,
    kind: chosen.kind,
    name: displayName,
    colorHex,
    cruiseSpeedMs,
    variant,
  };
}

export interface TrafficSpawnOccupiedVehicle {
  x: number;
  z: number;
  laneCoord: number;
  axis: 'x' | 'z';
}

/**
 * 尋找安全且不與同車道既有車輛／玩家重疊的路面補車座標
 */
export function findSafeTrafficRespawnAlongCoord(params: {
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  routeMin: number;
  routeMax: number;
  playerAlong: number;
  vehicleId: number;
  occupied: readonly TrafficSpawnOccupiedVehicle[];
  minSpacingMeters?: number;
  minPlayerClearanceMeters?: number;
}): number | null {
  const minSpacing = params.minSpacingMeters ?? 22;
  const minPlayerClearance = params.minPlayerClearanceMeters ?? 95;
  const spanLen = params.routeMax - params.routeMin;
  if (spanLen < 40) return null;

  const stagger = (Math.abs(params.vehicleId) % 7) * 24;
  const offsets = [
    params.dir > 0 ? -(180 + stagger) : 180 + stagger,
    params.dir > 0 ? 220 + stagger : -(220 + stagger),
    params.dir > 0 ? -(310 + stagger * 0.5) : 310 + stagger * 0.5,
    params.dir > 0 ? 340 + stagger * 0.5 : -(340 + stagger * 0.5),
    150 + stagger,
    -(150 + stagger),
  ];

  for (let oi = 0; oi < offsets.length; oi++) {
    const rawPos = params.playerAlong + offsets[oi];
    const cand = Math.max(params.routeMin, Math.min(params.routeMax, rawPos));
    if (Math.abs(cand - params.playerAlong) < minPlayerClearance && spanLen > minPlayerClearance * 2.1) {
      continue;
    }

    let blocked = false;
    for (let i = 0; i < params.occupied.length; i++) {
      const o = params.occupied[i];
      const alongO = params.axis === 'z' ? o.z : o.x;
      const latO = params.axis === 'z' ? o.x : o.z;
      if (Math.abs(latO - params.laneCoord) < 3.4 && Math.abs(alongO - cand) < minSpacing) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      return cand;
    }
  }
  return null;
}

export interface TrafficObstacleProbe {
  x: number;
  z: number;
  radius: number;
  speedMs: number;
  isStaticObstacle: boolean;
  isPedestrian?: boolean;
}

export interface TrafficVehicleAiInput {
  x: number;
  z: number;
  speed: number;
  cruiseSpeed: number;
  radius: number;
  aiAxis: 'x' | 'z';
  aiDir: 1 | -1;
  aiBaseRoute: number;
  aiLaneCoord: number;
  currentLaneOffset: number;
  lanes: 2 | 4;
  isScooter: boolean;
  signalSpeedLimit: number;
  obstacles: readonly TrafficObstacleProbe[];
  dt: number;
}

export interface TrafficVehicleAiResult {
  targetSpeed: number;
  nextSpeed: number;
  targetLaneOffset: number;
  nextLaneOffset: number;
  yawDelta: number;
  steerAngle: number;
  braking: boolean;
  avoidingObstacle: boolean;
}

/**
 * 路面交通避障與跟車駕駛 AI：
 * 1. 前瞻偵測同向慢車、路邊靜止障礙物、玩家停泊車輛與穿越行人，平滑調整車速與保持安全車距。
 * 2. 遇靜止障礙物阻塞車道時，主動評估相鄰車道（4 線道）或安全路幅閃避空間（2 線道／機車）進行側向變道繞行，通過後自動回正。
 */
export function evaluateTrafficVehicleAi(input: TrafficVehicleAiInput): TrafficVehicleAiResult {
  const dt = Math.max(0.001, Math.min(0.1, input.dt));
  const dirX = input.aiAxis === 'x' ? input.aiDir : 0;
  const dirZ = input.aiAxis === 'z' ? input.aiDir : 0;
  // 右手側向法向量（與 shouldTrafficYieldToPlayer 一致）
  const rightX = -dirZ;
  const rightZ = dirX;

  const nominalX = input.aiAxis === 'z' ? input.aiLaneCoord : input.x;
  const nominalZ = input.aiAxis === 'z' ? input.z : input.aiLaneCoord;

  const lookahead = Math.max(20, 18 + input.speed * 0.72);
  let targetSpeed = Math.min(input.cruiseSpeed, input.signalSpeedLimit);

  let closestBlockingForward = Infinity;
  let closestBlockingObstacle: TrafficObstacleProbe | null = null;
  let obstacleNearZeroOffset = false;

  const selfLatHalfW = input.isScooter ? 0.52 : Math.min(1.08, Math.max(0.55, input.radius * 0.44));

  for (let i = 0; i < input.obstacles.length; i++) {
    const obs = input.obstacles[i];
    const dx = obs.x - nominalX;
    const dz = obs.z - nominalZ;
    const forward = dx * dirX + dz * dirZ;
    if (forward <= 0.25 || forward > lookahead) continue;

    const lat = dx * rightX + dz * rightZ;
    const obsLatHalfW = obs.isPedestrian
      ? 0.55
      : Math.min(1.08, Math.max(0.5, obs.radius * 0.44));
    const clearanceNeed = selfLatHalfW + obsLatHalfW + 0.55;

    if (forward < 16 && Math.abs(lat) < clearanceNeed) {
      obstacleNearZeroOffset = true;
    }

    if (Math.abs(lat - input.currentLaneOffset) < clearanceNeed) {
      if (forward < closestBlockingForward) {
        closestBlockingForward = forward;
        closestBlockingObstacle = obs;
      }
    }
  }

  let targetLaneOffset = obstacleNearZeroOffset ? input.currentLaneOffset : 0;
  let avoidingObstacle = Math.abs(input.currentLaneOffset) > 0.25;

  if (closestBlockingObstacle) {
    const gap = closestBlockingForward - (input.radius + closestBlockingObstacle.radius);
    const isSlowOrStopped =
      closestBlockingObstacle.isStaticObstacle || closestBlockingObstacle.speedMs < 2.6;
    const canAttemptBypass =
      isSlowOrStopped &&
      !closestBlockingObstacle.isPedestrian &&
      input.signalSpeedLimit > 4.0 &&
      gap > 2.2;

    let foundBypass = false;
    if (canAttemptBypass) {
      const distFromCenter = Math.abs(input.aiLaneCoord - input.aiBaseRoute);
      let candidates: number[];
      if (input.lanes === 4) {
        // 4 線道（具中央分隔島）：內側車道向右切入外側車道 (+3.4m)，外側車道向左切入內側車道 (-3.4m)
        candidates = distFromCenter < 5.0 ? [3.4] : [-3.4];
      } else if (input.isScooter) {
        // 2 線道機車靈活靠右或稍微左繞
        candidates = [1.85, -1.95];
      } else {
        // 2 線道汽車謹慎評估左側對向無車時稍微繞行或右側路肩禮讓
        candidates = [-2.2, 1.65];
      }

      for (let ci = 0; ci < candidates.length; ci++) {
        const candOffset = candidates[ci];
        let candBlocked = false;
        for (let oi = 0; oi < input.obstacles.length; oi++) {
          const obs = input.obstacles[oi];
          const dx = obs.x - nominalX;
          const dz = obs.z - nominalZ;
          const fwd = dx * dirX + dz * dirZ;
          if (fwd < -3.5 || fwd > lookahead + 6) continue;
          const lat = dx * rightX + dz * rightZ;
          const obsLatHalfW = obs.isPedestrian
            ? 0.55
            : Math.min(1.08, Math.max(0.5, obs.radius * 0.44));
          if (Math.abs(lat - candOffset) < selfLatHalfW + obsLatHalfW + 0.45) {
            candBlocked = true;
            break;
          }
        }
        if (!candBlocked) {
          targetLaneOffset = candOffset;
          avoidingObstacle = true;
          foundBypass = true;
          targetSpeed = Math.min(targetSpeed, input.cruiseSpeed * 0.78);
          break;
        }
      }
    }

    if (!foundBypass) {
      if (gap <= 3.0) {
        targetSpeed = 0;
      } else if (gap < 11.5) {
        const scale = Math.max(0, (gap - 3.0) / 8.5);
        const matchSpeed = closestBlockingObstacle.isPedestrian
          ? 0
          : Math.max(0, closestBlockingObstacle.speedMs * 0.88);
        targetSpeed = Math.min(targetSpeed, Math.max(matchSpeed * scale, input.cruiseSpeed * scale * 0.65));
      }
    }
  }

  // 平滑更新車速與側向閃避偏移
  const accelRate = targetSpeed > input.speed ? 6.2 : 11.5;
  const diffSpd = targetSpeed - input.speed;
  const maxStepSpd = accelRate * dt;
  const nextSpeed =
    Math.abs(diffSpd) <= maxStepSpd
      ? targetSpeed
      : input.speed + Math.sign(diffSpd) * maxStepSpd;

  const latRate = 3.2;
  const diffLat = targetLaneOffset - input.currentLaneOffset;
  const maxStepLat = latRate * dt;
  const nextLaneOffset =
    Math.abs(diffLat) <= maxStepLat
      ? targetLaneOffset
      : input.currentLaneOffset + Math.sign(diffLat) * maxStepLat;

  const latVel = (nextLaneOffset - input.currentLaneOffset) / dt;
  const yawDelta =
    nextSpeed > 0.6
      ? Math.max(-0.26, Math.min(0.26, Math.atan2(-latVel, Math.max(5.5, nextSpeed))))
      : 0;
  const steerAngle = Math.max(-0.42, Math.min(0.42, -diffLat * 0.16));
  const braking = targetSpeed < input.speed - 0.9 || nextSpeed < 0.8;

  return {
    targetSpeed,
    nextSpeed,
    targetLaneOffset,
    nextLaneOffset,
    yawDelta,
    steerAngle,
    braking,
    avoidingObstacle,
  };
}

export interface VehicleHalfExtents {
  halfW: number;
  halfL: number;
}

export const VEHICLE_HALF_EXTENTS: Record<VehicleKind, VehicleHalfExtents> = {
  sedan: { halfW: 0.92, halfL: 2.32 },
  police: { halfW: 0.92, halfL: 2.36 },
  sports: { halfW: 0.93, halfL: 2.28 },
  suv: { halfW: 0.93, halfL: 2.34 },
  pickup: { halfW: 0.93, halfL: 2.63 },
  scooter: { halfW: 0.35, halfL: 0.93 },
  boat: { halfW: 1.06, halfL: 2.74 },
};

export function getVehicleHalfExtents(kind: VehicleKind): VehicleHalfExtents {
  return VEHICLE_HALF_EXTENTS[kind] ?? VEHICLE_HALF_EXTENTS.sedan;
}

export interface ObbOverlapResult {
  hit: boolean;
  nx: number;
  nz: number;
  overlap: number;
}

/**
 * 2D 旋轉矩形（OBB）分離軸定理精確碰撞檢測：
 * 僅在兩車車體外殼真正接觸時才回傳 hit=true，並給出將車輛 A 推出 B 的最小平移法向量 (nx, nz) 與穿透深度。
 */
export function checkVehicleObbOverlap(
  ax: number,
  az: number,
  ayaw: number,
  ahw: number,
  ahl: number,
  bx: number,
  bz: number,
  byaw: number,
  bhw: number,
  bhl: number,
  out: ObbOverlapResult = { hit: false, nx: 0, nz: 0, overlap: 0 }
): ObbOverlapResult {
  out.hit = false;
  out.nx = 0;
  out.nz = 0;
  out.overlap = 0;

  const dx = ax - bx;
  const dz = az - bz;
  const maxReach = Math.hypot(ahw, ahl) + Math.hypot(bhw, bhl);
  if (dx * dx + dz * dz > maxReach * maxReach) {
    return out;
  }

  // 車頭朝向 (+sin(yaw), +cos(yaw)), 車體右側 (+cos(yaw), -sin(yaw))
  const afx = Math.sin(ayaw);
  const afz = Math.cos(ayaw);
  const arx = afz;
  const arz = -afx;

  const bfx = Math.sin(byaw);
  const bfz = Math.cos(byaw);
  const brx = bfz;
  const brz = -bfx;

  let minOverlap = Infinity;
  let bestNx = 0;
  let bestNz = 0;

  // 檢查 4 個分離軸：A 右軸、A 前軸、B 右軸、B 前軸
  for (let pass = 0; pass < 4; pass++) {
    const axisX = pass === 0 ? arx : pass === 1 ? afx : pass === 2 ? brx : bfx;
    const axisZ = pass === 0 ? arz : pass === 1 ? afz : pass === 2 ? brz : bfz;

    const distOnAxis = dx * axisX + dz * axisZ;
    const projA =
      Math.abs(arx * axisX + arz * axisZ) * ahw + Math.abs(afx * axisX + afz * axisZ) * ahl;
    const projB =
      Math.abs(brx * axisX + brz * axisZ) * bhw + Math.abs(bfx * axisX + bfz * axisZ) * bhl;

    const overlap = projA + projB - Math.abs(distOnAxis);
    if (overlap <= 0) {
      return out;
    }
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = distOnAxis >= 0 ? 1 : -1;
      bestNx = axisX * sign;
      bestNz = axisZ * sign;
    }
  }

  out.hit = true;
  out.nx = bestNx;
  out.nz = bestNz;
  out.overlap = minOverlap;
  return out;
}

/**
 * 車輛 2D 旋轉矩形（OBB）與建築物／牆體軸對齊矩形（AABB）精確碰撞檢測
 */
export function checkVehicleObbVsAabb(
  cx: number,
  cz: number,
  yaw: number,
  halfW: number,
  halfL: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): boolean {
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  // OBB 在世界 X 與 Z 軸的投影半徑（前 2 個 SAT 軸）
  const extentX = Math.abs(cosY) * halfW + Math.abs(sinY) * halfL;
  const extentZ = Math.abs(sinY) * halfW + Math.abs(cosY) * halfL;
  if (cx + extentX <= minX || cx - extentX >= maxX || cz + extentZ <= minZ || cz - extentZ >= maxZ) {
    return false;
  }

  // 後 2 個 SAT 軸：車輛局部右軸與前軸
  const bx = (minX + maxX) * 0.5;
  const bz = (minZ + maxZ) * 0.5;
  const bhw = (maxX - minX) * 0.5;
  const bhl = (maxZ - minZ) * 0.5;
  const dx = cx - bx;
  const dz = cz - bz;

  // 車體右軸 (cosY, -sinY)
  const projBoxRight = Math.abs(cosY) * bhw + Math.abs(sinY) * bhl;
  if (Math.abs(dx * cosY - dz * sinY) >= halfW + projBoxRight) {
    return false;
  }
  // 車體前軸 (sinY, cosY)
  const projBoxFwd = Math.abs(sinY) * bhw + Math.abs(cosY) * bhl;
  if (Math.abs(dx * sinY + dz * cosY) >= halfL + projBoxFwd) {
    return false;
  }
  return true;
}



