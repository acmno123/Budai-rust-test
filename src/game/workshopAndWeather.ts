import type {
  HornStyle,
  PaintFinish,
  SpoilerStyle,
  VehicleKind,
  WeatherState,
  WheelRimStyle,
} from '../types/game';
import type { DrivingSurfaceKind } from './worldLayout';

/**
 * Pure weather physics, road surface reflection parameters, and Vehicle Modification Workshop
 * catalog/pricing/performance rules for Budai Coast.
 */

export interface WeatherDrivingPhysics {
  /** Tire grip factor (0.55 - 1.0): lowers cornering stability & increases drift slip on wet roads */
  tireGrip: number;
  /** Braking deceleration multiplier */
  brakeFactor: number;
  /** Acceleration traction multiplier */
  accelTraction: number;
  /** Lateral slip damping multiplier (higher = snaps back faster, lower = longer wet drift slide) */
  lateralRecovery: number;
  /** Top speed stability cap multiplier */
  topSpeedFactor: number;
  /** Target road wetness (0 dry matte - 1 soaked puddle sheen) */
  roadWetness: number;
}

export interface RoadSurfaceProfile {
  roughness: number;
  metalness: number;
  envMapIntensity: number;
  clearcoat: number;
  clearcoatRoughness: number;
  normalScale: number;
}

export const WEATHER_PHYSICS: Record<WeatherState, WeatherDrivingPhysics> = {
  clear: {
    tireGrip: 1.0,
    brakeFactor: 1.0,
    accelTraction: 1.0,
    lateralRecovery: 1.0,
    topSpeedFactor: 1.0,
    roadWetness: 0.0,
  },
  overcast: {
    tireGrip: 0.94,
    brakeFactor: 0.95,
    accelTraction: 0.97,
    lateralRecovery: 0.9,
    topSpeedFactor: 0.99,
    roadWetness: 0.14,
  },
  thunderstorm: {
    tireGrip: 0.62,
    brakeFactor: 0.68,
    accelTraction: 0.84,
    lateralRecovery: 0.45,
    topSpeedFactor: 0.92,
    roadWetness: 1.0,
  },
  haze: {
    tireGrip: 0.9,
    brakeFactor: 0.92,
    accelTraction: 0.96,
    lateralRecovery: 0.84,
    topSpeedFactor: 0.97,
    roadWetness: 0.04,
  },
};

export function interpolateRoadSurface(
  wetness: number,
  isSoftwareGl: boolean,
  cloudLevel = 0
): RoadSurfaceProfile {
  const w = Math.max(0, Math.min(1, wetness));
  const c = Math.max(0, Math.min(1, cloudLevel));
  // Dry asphalt: matte (~0.88 roughness, low env reflection)
  // Overcast dampness slightly softens specular spread; thunderstorm puddles become mirror-like
  return {
    roughness: Math.max(0.16, 0.88 - w * 0.69 - c * 0.04),
    metalness: w * 0.18,
    envMapIntensity: 0.28 + w * 1.24 + c * 0.08,
    clearcoat: isSoftwareGl ? w * 0.3 : w * 0.94,
    clearcoatRoughness: Math.max(0.05, 0.28 - w * 0.22),
    normalScale: Math.max(0.22, 0.56 - w * 0.32),
  };
}

export function interpolateWeatherDrivingPhysics(
  weather: WeatherState,
  wetness: number
): WeatherDrivingPhysics {
  const base = WEATHER_PHYSICS[weather];
  const w = Math.max(0, Math.min(1, wetness));
  // Blend live wetness smoothly so roads & grip ramp organically during transitions
  const wetGrip = 1.0 - w * 0.38;
  const tireGrip = Math.min(base.tireGrip, wetGrip) * 0.6 + base.tireGrip * 0.4;
  return {
    tireGrip: Number(tireGrip.toFixed(3)),
    brakeFactor: 1.0 - w * 0.32 - (weather === 'haze' ? 0.08 : 0),
    accelTraction: 1.0 - w * 0.16 - (weather === 'haze' ? 0.04 : 0),
    lateralRecovery: 1.0 - w * 0.55 - (weather === 'haze' ? 0.14 : 0),
    topSpeedFactor: base.topSpeedFactor,
    roadWetness: w,
  };
}

export interface SurfaceFrictionProfile {
  surface: DrivingSurfaceKind;
  label: string;
  baseGripMult: number;
  accelTractionMult: number;
  brakeMult: number;
  rollingDrag: number;
  topSpeedMult: number;
  lateralRecoveryMult: number;
  dustColorHex: number;
}

export function getSurfaceFrictionProfile(
  surface: DrivingSurfaceKind,
  kind: VehicleKind
): SurfaceFrictionProfile {
  if (surface === 'water') {
    return {
      surface: 'water',
      label: '海域航道',
      baseGripMult: 0.82,
      accelTractionMult: 0.88,
      brakeMult: 0.78,
      rollingDrag: 0.8,
      topSpeedMult: 1.0,
      lateralRecoveryMult: 0.7,
      dustColorHex: 0xe0f2fe,
    };
  }
  if (surface === 'gravel') {
    const isOffroadFriendly = kind === 'suv' || kind === 'pickup';
    const isTwoWheel = kind === 'scooter';
    return {
      surface: 'gravel',
      label: '碎石 / 鄉間土路',
      baseGripMult: isOffroadFriendly ? 0.8 : isTwoWheel ? 0.66 : 0.72,
      accelTractionMult: isOffroadFriendly ? 0.9 : isTwoWheel ? 0.78 : 0.82,
      brakeMult: isOffroadFriendly ? 0.85 : 0.76,
      rollingDrag: isOffroadFriendly ? 0.52 : 0.82,
      topSpeedMult: isOffroadFriendly ? 0.92 : 0.84,
      lateralRecoveryMult: isOffroadFriendly ? 0.78 : 0.62,
      dustColorHex: 0xa8a29e,
    };
  }
  if (surface === 'sand') {
    // SUV / pickup retain stronger off-road sand traction than low-slung sports/sedan/scooter
    const isOffroadFriendly = kind === 'suv' || kind === 'pickup';
    const isTwoWheel = kind === 'scooter';
    return {
      surface: 'sand',
      label: '沙地 / 非鋪裝',
      baseGripMult: isOffroadFriendly ? 0.68 : isTwoWheel ? 0.54 : 0.57,
      accelTractionMult: isOffroadFriendly ? 0.84 : isTwoWheel ? 0.7 : 0.73,
      brakeMult: isOffroadFriendly ? 0.78 : 0.68,
      rollingDrag: isOffroadFriendly ? 1.15 : 1.72,
      topSpeedMult: isOffroadFriendly ? 0.85 : 0.74,
      lateralRecoveryMult: isOffroadFriendly ? 0.64 : 0.48,
      dustColorHex: 0xd6b88a,
    };
  }
  return {
    surface: 'asphalt',
    label: '柏油路面',
    baseGripMult: 1.0,
    accelTractionMult: 1.0,
    brakeMult: 1.0,
    rollingDrag: 0.0,
    topSpeedMult: 1.0,
    lateralRecoveryMult: 1.0,
    dustColorHex: 0xe2e8f0,
  };
}

export interface TireFrictionInput {
  weatherPhys: WeatherDrivingPhysics;
  surface: DrivingSurfaceKind;
  vehicleKind: VehicleKind;
  handlingLevel: number;
  currentGrip: number;
  speedMs: number;
  maxSpeedMs: number;
  steerInput: number;
  driftAngleRad: number;
  throttle: boolean;
  brake: boolean;
  handbrake: boolean;
  dt: number;
}

export interface TireFrictionState {
  surface: DrivingSurfaceKind;
  surfaceLabel: string;
  effectiveGrip: number;
  targetGrip: number;
  accelTraction: number;
  brakeFactor: number;
  lateralRecovery: number;
  topSpeedFactor: number;
  rollingDrag: number;
  slipIntensity: number;
  isSlipping: boolean;
  dustColorHex: number;
}

/**
 * 即時輪胎摩擦力模擬系統：
 * 依柏油路 vs 碎石路 vs 沙地、天候濕滑度與改裝操控等級平滑調整抓地力，
 * 並計算輪胎側滑／空轉／鎖死打滑強度 (0..1) 以驅動螢幕震動與過載模糊。
 */
export function evaluateTireFrictionAndSlip(input: TireFrictionInput): TireFrictionState {
  const dt = Math.max(0.001, Math.min(0.1, input.dt));
  const surf = getSurfaceFrictionProfile(input.surface, input.vehicleKind);
  const handlingBonus = 1 + Math.max(0, Math.min(5, input.handlingLevel)) * 0.028;

  const targetGrip = Math.max(
    0.28,
    Math.min(1.05, input.weatherPhys.tireGrip * surf.baseGripMult * handlingBonus)
  );
  // Real-time rapid grip transition when switching between asphalt, gravel, and sand
  const adaptRate = input.surface === 'sand' ? 11.0 : input.surface === 'gravel' ? 9.8 : 8.5;
  const blend = 1 - Math.exp(-adaptRate * dt);
  const effectiveGrip = input.currentGrip + (targetGrip - input.currentGrip) * blend;

  const absSpeed = Math.abs(input.speedMs);
  const absSteer = Math.abs(input.steerInput);
  const absDrift = Math.abs(input.driftAngleRad);
  const maxSpd = Math.max(10, input.maxSpeedMs);

  let slip = 0;
  if (input.surface !== 'water' && absSpeed > 2.0) {
    const speedNorm = Math.min(1, absSpeed / (maxSpd * 0.58));
    // 1. Rear lateral drift slip angle
    if (absSpeed > 3.8) {
      slip = Math.max(slip, Math.min(1, absDrift * (1.95 + (1 - effectiveGrip) * 1.65)));
    }
    // 2. Cornering under low grip (sand or wet/damp road)
    if (absSteer > 0.12 && absSpeed > 5.8) {
      const lowGripFactor = Math.max(0.08, Math.min(1, (0.94 - effectiveGrip) * 2.4));
      slip = Math.max(slip, absSteer * speedNorm * lowGripFactor);
    }
    // 3. Handbrake slide
    if (input.handbrake && absSpeed > 5.0) {
      slip = Math.max(slip, 0.66 * Math.min(1, absSpeed / 15));
    }
    // 4. Acceleration wheelspin on loose sand / soaked asphalt
    if (input.throttle && effectiveGrip < 0.76 && absSpeed < maxSpd * 0.64) {
      slip = Math.max(slip, Math.min(0.72, (0.78 - effectiveGrip) * 1.45 * (0.45 + 0.55 * speedNorm)));
    }
    // 5. Hard braking tire lockup on sand / wet roads
    if (input.brake && absSpeed > 7.0 && effectiveGrip < 0.82) {
      slip = Math.max(slip, Math.min(0.82, (0.84 - effectiveGrip) * 1.38 * speedNorm));
    }
  }

  const clampedSlip = Math.max(0, Math.min(1, slip));

  return {
    surface: input.surface,
    surfaceLabel: surf.label,
    effectiveGrip,
    targetGrip: Number(targetGrip.toFixed(3)),
    accelTraction: input.weatherPhys.accelTraction * surf.accelTractionMult,
    brakeFactor: input.weatherPhys.brakeFactor * surf.brakeMult,
    lateralRecovery: input.weatherPhys.lateralRecovery * surf.lateralRecoveryMult,
    topSpeedFactor: input.weatherPhys.topSpeedFactor * surf.topSpeedMult,
    rollingDrag: surf.rollingDrag,
    slipIntensity: clampedSlip,
    isSlipping: clampedSlip >= 0.15,
    dustColorHex:
      input.surface === 'asphalt' && input.weatherPhys.roadWetness > 0.25
        ? 0xcbd5e1
        : surf.dustColorHex,
  };
}

export interface DriftDriveInput {
  speedMs: number;
  maxSpeedMs: number;
  steerInput: number;
  driftAngleRad: number;
  driftAngularVel?: number;
  tireGrip: number;
  accelTraction: number;
  lateralRecovery: number;
  slipIntensity: number;
  wetSlipFactor: number;
  gripMult: number;
  surface: DrivingSurfaceKind;
  vehicleKind: VehicleKind;
  throttle: boolean;
  brake?: boolean;
  handbrake: boolean;
  counterSteerRecoveryRate?: number;
  dt: number;
}

export interface DriftDriveResult {
  forwardTractionMult: number;
  handbrakeSpeedKeepFactor: number;
  targetDriftAngleRad: number;
  driftDampingRate: number;
  driftYawBoost: number;
  nextDriftAngleRad: number;
  nextDriftAngularVel: number;
  driftSlipSpeedBleedMult: number;
  isActiveDrift: boolean;
}

export interface RealisticBrakeInput {
  speedMs: number;
  accelMs2: number;
  vehicleKind: VehicleKind;
  brake: boolean;
  stalledOrCranking: boolean;
  tireBrakeFactor: number;
  surfaceBrakeMult?: number;
  engineBrakeDecelMs2: number;
  brakePressure: number;
  reverseHoldTimer: number;
  dt: number;
}

export interface RealisticBrakeResult {
  nextSpeedMs: number;
  nextBrakePressure: number;
  nextReverseHoldTimer: number;
  brakeDecelMs2: number;
  isStoppedHold: boolean;
  isReversing: boolean;
}

const PEAK_BRAKE_DECEL_BY_KIND: Record<VehicleKind, number> = {
  sports: 9.8,
  police: 9.2,
  sedan: 8.4,
  suv: 7.7,
  pickup: 6.8,
  scooter: 7.5,
  boat: 5.8,
};

/**
 * 真實漸進式煞車物理：
 * 依車型煞車力道、油壓踏板建壓時間（~0.18s）、路面／雨天輪胎抓地力與引擎煞車減速，
 * 讓高速車輛需真實煞車時間與距離停下；煞停後暫停 0.24 秒再切換倒車檔，不會瞬間彈射倒車。
 */
export function computeRealisticBrakingStep(input: RealisticBrakeInput): RealisticBrakeResult {
  const dt = Math.max(0.001, Math.min(0.1, input.dt));
  const peakDecel = PEAK_BRAKE_DECEL_BY_KIND[input.vehicleKind] ?? 8.4;
  const gripBrakeScale = Math.max(
    0.42,
    Math.min(1.06, input.tireBrakeFactor * (input.surfaceBrakeMult ?? 1))
  );

  if (!input.brake) {
    return {
      nextSpeedMs: input.speedMs,
      nextBrakePressure: Math.max(0, input.brakePressure - dt / 0.14),
      nextReverseHoldTimer: input.speedMs > 0.25 ? 0 : Math.max(0, input.reverseHoldTimer - dt),
      brakeDecelMs2: 0,
      isStoppedHold: false,
      isReversing: false,
    };
  }

  const nextBrakePressure = Math.min(1, Math.max(0, input.brakePressure) + dt / 0.18);
  const pedalFactor = 0.36 + 0.64 * nextBrakePressure;

  if (input.speedMs > 0.25) {
    const engineAssist =
      input.vehicleKind !== 'boat' ? Math.max(0, input.engineBrakeDecelMs2) * 0.62 : 0;
    const brakeDecelMs2 = peakDecel * pedalFactor * gripBrakeScale + engineAssist;
    const rawNextSpeed = input.speedMs - brakeDecelMs2 * dt;
    if (rawNextSpeed <= 0.25) {
      return {
        nextSpeedMs: 0,
        nextBrakePressure,
        nextReverseHoldTimer: 0.24,
        brakeDecelMs2,
        isStoppedHold: true,
        isReversing: false,
      };
    }
    return {
      nextSpeedMs: rawNextSpeed,
      nextBrakePressure,
      nextReverseHoldTimer: 0,
      brakeDecelMs2,
      isStoppedHold: false,
      isReversing: false,
    };
  }

  if (input.reverseHoldTimer > 0) {
    return {
      nextSpeedMs: 0,
      nextBrakePressure,
      nextReverseHoldTimer: Math.max(0, input.reverseHoldTimer - dt),
      brakeDecelMs2: 0,
      isStoppedHold: true,
      isReversing: false,
    };
  }

  if (input.stalledOrCranking) {
    return {
      nextSpeedMs: input.speedMs,
      nextBrakePressure,
      nextReverseHoldTimer: 0,
      brakeDecelMs2: 0,
      isStoppedHold: false,
      isReversing: false,
    };
  }

  const revAccel = input.accelMs2 * 0.46 * gripBrakeScale;
  return {
    nextSpeedMs: Math.max(-14, input.speedMs - revAccel * dt),
    nextBrakePressure,
    nextReverseHoldTimer: 0,
    brakeDecelMs2: revAccel,
    isStoppedHold: false,
    isReversing: true,
  };
}

/**
 * 真實慣性甩尾＋限滑差速推進物理（Inertia Drift & LSD Powerslide）：
 * 結合重心前移（Trail-braking 帶煞入彎甩尾）、輪胎側偏角動量慣性與橫向阻力損耗，
 * 讓入彎起甩、油門維持弧線、反打收尾與沙地／雨天側滑呈現真實車輛動態。
 */
export function evaluateDriftAndDriveDynamics(input: DriftDriveInput): DriftDriveResult {
  if (input.vehicleKind === 'boat') {
    return {
      forwardTractionMult: input.accelTraction,
      handbrakeSpeedKeepFactor: input.handbrake ? Math.exp(-2.4 * input.dt) : 1,
      targetDriftAngleRad: 0,
      driftDampingRate: 8.0,
      driftYawBoost: 1.0,
      nextDriftAngleRad: 0,
      nextDriftAngularVel: 0,
      driftSlipSpeedBleedMult: 1,
      isActiveDrift: false,
    };
  }

  const dt = Math.max(0.001, Math.min(0.1, input.dt));
  const absSpeed = Math.abs(input.speedMs);
  const absSteer = Math.abs(input.steerInput);
  const absDrift = Math.abs(input.driftAngleRad);
  const slip = Math.max(0, Math.min(1, input.slipIntensity));

  // 1. 保留縱向強勁推進力：LSD 限滑差速在可控甩尾時提供飽滿出彎推力
  const baseDriveTraction =
    input.surface === 'sand'
      ? Math.max(0.8, input.accelTraction)
      : input.surface === 'gravel'
        ? Math.max(0.86, input.accelTraction)
        : Math.max(0.92, input.accelTraction);
  const slipBite =
    input.surface === 'sand'
      ? Math.max(0.82, 1 - slip * 0.18)
      : Math.max(0.9, 1 - slip * 0.1);
  const lsdPowerSlideBoost =
    input.throttle && !input.handbrake && absDrift > 0.08
      ? 1 + Math.min(0.24, absDrift * 0.45)
      : 1;
  const forwardTractionMult = baseDriveTraction * slipBite * lsdPowerSlideBoost;

  // 2. 手煞車入彎甩尾保留車速慣性；直線手煞則穩定減速
  const handbrakeDecay =
    input.handbrake && absSteer > 0.1 && absSpeed > 5.5
      ? 0.58
      : 2.05;
  const handbrakeSpeedKeepFactor = input.handbrake ? Math.exp(-handbrakeDecay * dt) : 1;

  // 3. 重心轉移（帶煞入彎 Trail-Braking / 高速大腳油門）＋順暢慣性起甩
  const speedNorm = Math.min(1, absSpeed / 22);
  const highSpeedCornerSlip =
    absSpeed > 14 && absSteer > 0.5
      ? Math.min(1, (absSpeed - 14) / 22) * 0.16
      : 0;
  const trailBrakeOversteer =
    input.brake && absSpeed > 8.5 && absSteer > 0.18 ? 1.24 : 1.0;
  const gripLoss = Math.max(0.14, 1.06 - Math.min(0.96, input.tireGrip * 0.92)) + highSpeedCornerSlip;
  const throttleSlide = input.throttle ? 1.28 : 0.86;
  const handbrakeSwing = input.handbrake ? 1.44 : 1.0;

  let targetDriftAngleRad = 0;
  if (absSpeed > 4.4 && (absSteer > 0.08 || input.handbrake)) {
    const steerDir =
      absSteer > 0.08
        ? input.steerInput
        : Math.sign(input.driftAngleRad || 1) * 0.52;
    targetDriftAngleRad = Math.max(
      -0.84,
      Math.min(
        0.84,
        steerDir *
          gripLoss *
          input.wetSlipFactor *
          speedNorm *
          throttleSlide *
          handbrakeSwing *
          trailBrakeOversteer *
          0.84
      )
    );
  }

  // 4. 第二階慣性側滑角動量模擬：大甩尾具備真實回擺慣性與反打救車阻尼
  const isPowersliding = input.throttle && (absSteer > 0.1 || absDrift > 0.12);
  const csRec = input.counterSteerRecoveryRate ?? 0;
  const driftDampingRate = isPowersliding
    ? 2.1 + input.lateralRecovery * input.gripMult * 3.0 + csRec * 0.45
    : 3.1 + input.lateralRecovery * input.gripMult * 6.8 + csRec;

  const prevAngVel = input.driftAngularVel ?? 0;
  const stiffness = isPowersliding ? 18.0 : 28.0 + csRec * 1.6;
  const omegaDamp = isPowersliding ? 6.2 : 8.4 + csRec * 0.35;
  const torque = (targetDriftAngleRad - input.driftAngleRad) * stiffness - prevAngVel * omegaDamp;
  const nextDriftAngularVel = Math.max(-5.5, Math.min(5.5, prevAngVel + torque * dt));
  const nextDriftAngleRad = Math.max(
    -0.88,
    Math.min(0.88, input.driftAngleRad + nextDriftAngularVel * dt)
  );

  // 橫向側滑角過大時會產生真實輪胎橫向摩擦損耗（寬大甩尾稍微吃掉線速度，微幅側滑保有推進力）
  const sinSlip = Math.sin(Math.min(1.1, Math.abs(nextDriftAngleRad)));
  const slipDrag = input.throttle ? sinSlip * sinSlip * 0.55 : sinSlip * sinSlip * 1.15;
  const driftSlipSpeedBleedMult = Math.exp(-slipDrag * dt);

  const isActiveDrift = absSpeed > 5.0 && (absDrift > 0.1 || (input.handbrake && absSteer > 0.1));
  const driftYawBoost = input.handbrake
    ? 1.56
    : isActiveDrift && input.throttle
      ? 1.18
      : input.brake && absSteer > 0.2 && absSpeed > 8.5
        ? 1.14
        : 1.0;

  return {
    forwardTractionMult,
    handbrakeSpeedKeepFactor,
    targetDriftAngleRad,
    driftDampingRate,
    driftYawBoost,
    nextDriftAngleRad,
    nextDriftAngularVel,
    driftSlipSpeedBleedMult,
    isActiveDrift,
  };
}


// ---------------------------------------------------------------------------
// Vehicle Modification Workshop (車輛改裝工作坊)
// ---------------------------------------------------------------------------

export interface PaintOption {
  id: string;
  name: string;
  hex: number;
  css: string;
  cost: number;
}

export interface RimStyleOption {
  id: WheelRimStyle;
  name: string;
  subtitle: string;
  cost: number;
}

export interface RimColorOption {
  id: string;
  name: string;
  hex: number;
  css: string;
  cost: number;
}

export const WORKSHOP_MAX_UPGRADE_LEVEL = 5;

export const PAINT_OPTIONS: PaintOption[] = [
  { id: 'obsidian', name: '黑曜石極黑', hex: 0x111827, css: '#111827', cost: 250 },
  { id: 'pearl', name: '珍珠鹽田白', hex: 0xf8fafc, css: '#f8fafc', cost: 250 },
  { id: 'crimson', name: '法拉利烈焰紅', hex: 0xdc2626, css: '#dc2626', cost: 300 },
  { id: 'ocean', name: '鹽海湛藍', hex: 0x0284c7, css: '#0284c7', cost: 300 },
  { id: 'sunset', name: '西濱日落橘', hex: 0xea580c, css: '#ea580c', cost: 300 },
  { id: 'emerald', name: '海岸翡翠綠', hex: 0x10b981, css: '#10b981', cost: 300 },
  { id: 'amber_gold', name: '流金沙丘黃', hex: 0xf59e0b, css: '#f59e0b', cost: 350 },
  { id: 'midnight_purple', name: '霓虹午夜紫', hex: 0x7c3aed, css: '#7c3aed', cost: 350 },
  { id: 'titanium', name: '鈦合金霧銀', hex: 0x94a3b8, css: '#94a3b8', cost: 250 },
  { id: 'coral_pink', name: '高跟鞋玫瑰粉', hex: 0xec4899, css: '#ec4899', cost: 350 },
];

export const RIM_STYLE_OPTIONS: RimStyleOption[] = [
  { id: 'classic_5spoke', name: '原廠五輻競技框', subtitle: 'CLASSIC 5-SPOKE', cost: 350 },
  { id: 'mesh_10spoke', name: '十輻雙肋網狀框', subtitle: 'FORGED 10-SPOKE MESH', cost: 500 },
  { id: 'deep_dish', name: '深唇雙片寬體框', subtitle: 'DEEP-DISH STREET', cost: 650 },
  { id: 'aero_turbine', name: '渦輪低風阻扇葉框', subtitle: 'AERO TURBINE PRO', cost: 800 },
];

export const RIM_COLOR_OPTIONS: RimColorOption[] = [
  { id: 'silver', name: '亮銀電鍍', hex: 0xd4d8e0, css: '#d4d8e0', cost: 200 },
  { id: 'matte_black', name: '消光鍛造黑', hex: 0x1e293b, css: '#1e293b', cost: 200 },
  { id: 'bronze_gold', name: '冠軍古銅金', hex: 0xd97706, css: '#d97706', cost: 250 },
  { id: 'ice_blue', name: '極光電鍍藍', hex: 0x38bdf8, css: '#38bdf8', cost: 250 },
  { id: 'race_red', name: '紅唇競速塗裝', hex: 0xef4444, css: '#ef4444', cost: 250 },
];

export const ACCEL_UPGRADE_COSTS = [400, 700, 1050, 1500, 2100];
export const TOPSPEED_UPGRADE_COSTS = [450, 800, 1200, 1750, 2400];
export const HANDLING_UPGRADE_COSTS = [380, 650, 980, 1400, 1950];
export const NITRO_UPGRADE_COSTS = [420, 720, 1100, 1550, 2150];

export interface PaintFinishOption {
  id: PaintFinish;
  name: string;
  subtitle: string;
  cost: number;
}

export const PAINT_FINISH_OPTIONS: PaintFinishOption[] = [
  { id: 'gloss', name: '高透亮面漆', subtitle: 'GLOSS CLEARCOAT', cost: 200 },
  { id: 'metallic', name: '金屬珠光漆', subtitle: 'METALLIC FLAKE', cost: 400 },
  { id: 'matte', name: '極致消光霧漆', subtitle: 'SATIN MATTE', cost: 550 },
];

export interface SpoilerOption {
  id: SpoilerStyle;
  name: string;
  subtitle: string;
  cost: number;
}

export const SPOILER_OPTIONS: SpoilerOption[] = [
  { id: 'none', name: '原廠平整尾廂', subtitle: 'OEM CLEAN', cost: 0 },
  { id: 'lip', name: '碳纖鴨尾擾流板', subtitle: 'CARBON DUCKTAIL LIP', cost: 550 },
  { id: 'gt_wing', name: 'GT 賽道高架大尾翼', subtitle: 'GT CARBON WING', cost: 1150 },
];

export interface NeonOption {
  id: string;
  name: string;
  hex: number | null;
  css: string;
  cost: number;
}

export const NEON_OPTIONS: NeonOption[] = [
  { id: 'off', name: '關閉霓虹', hex: null, css: '#334155', cost: 0 },
  { id: 'cyan', name: '海港電光青', hex: 0x22d3ee, css: '#22d3ee', cost: 450 },
  { id: 'amber', name: '夕陽琥珀橘', hex: 0xf59e0b, css: '#f59e0b', cost: 450 },
  { id: 'rose', name: '霓虹桃紅', hex: 0xf43f5e, css: '#f43f5e', cost: 500 },
  { id: 'emerald', name: '極光翠綠', hex: 0x10b981, css: '#10b981', cost: 500 },
  { id: 'violet', name: '電競紫羅蘭', hex: 0xa855f7, css: '#a855f7', cost: 550 },
  { id: 'white', name: '純白氙氣底燈', hex: 0xf8fafc, css: '#f8fafc', cost: 400 },
];

export interface HornOption {
  id: HornStyle;
  name: string;
  subtitle: string;
  cost: number;
}

export const HORN_OPTIONS: HornOption[] = [
  { id: 'standard', name: '原廠雙音喇叭', subtitle: 'OEM HORN', cost: 0 },
  { id: 'dual_tone', name: '歐系低沉雙頻喇叭', subtitle: 'EURO DUAL TONE', cost: 280 },
  { id: 'sport', name: '超跑高亢競技喇叭', subtitle: 'EXOTIC HIGH PITCH', cost: 420 },
  { id: 'air_horn', name: '重卡氣壓長鳴喇叭', subtitle: 'TRUCK AIR HORN', cost: 600 },
];

export function getBaseSpecsForKind(kind: VehicleKind): {
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  radius: number;
} {
  switch (kind) {
    case 'sports':
      return { maxSpeed: 54, accel: 30, turnSpeed: 2.35, radius: 1.9 };
    case 'police':
      return { maxSpeed: 48, accel: 27, turnSpeed: 2.25, radius: 1.9 };
    case 'suv':
      return { maxSpeed: 45, accel: 24, turnSpeed: 1.98, radius: 2.05 };
    case 'pickup':
      return { maxSpeed: 38, accel: 20, turnSpeed: 1.85, radius: 2.1 };
    case 'scooter':
      return { maxSpeed: 34, accel: 25, turnSpeed: 3.0, radius: 1.0 };
    case 'boat':
      return { maxSpeed: 36, accel: 19, turnSpeed: 1.72, radius: 2.35 };
    case 'sedan':
    default:
      return { maxSpeed: 42, accel: 22, turnSpeed: 2.05, radius: 1.9 };
  }
}

export function getUpgradeCost(
  stat: 'accel' | 'topSpeed' | 'handling' | 'nitro',
  currentLevel: number
): number | null {
  if (currentLevel >= WORKSHOP_MAX_UPGRADE_LEVEL || currentLevel < 0) return null;
  if (stat === 'accel') return ACCEL_UPGRADE_COSTS[currentLevel];
  if (stat === 'topSpeed') return TOPSPEED_UPGRADE_COSTS[currentLevel];
  if (stat === 'handling') return HANDLING_UPGRADE_COSTS[currentLevel];
  return NITRO_UPGRADE_COSTS[currentLevel];
}

export function computeUpgradedSpecs(
  kind: VehicleKind,
  accelLevel: number,
  topSpeedLevel: number,
  handlingLevel = 0,
  nitroLevel = 0
): {
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  radius: number;
  nitroDrainMult: number;
  nitroBoostMult: number;
  nitroRegenMult: number;
} {
  const base = getBaseSpecsForKind(kind);
  const clampedAccel = Math.max(0, Math.min(WORKSHOP_MAX_UPGRADE_LEVEL, accelLevel));
  const clampedSpeed = Math.max(0, Math.min(WORKSHOP_MAX_UPGRADE_LEVEL, topSpeedLevel));
  const clampedHandling = Math.max(0, Math.min(WORKSHOP_MAX_UPGRADE_LEVEL, handlingLevel));
  const clampedNitro = Math.max(0, Math.min(WORKSHOP_MAX_UPGRADE_LEVEL, nitroLevel));
  return {
    ...base,
    accel: Number((base.accel * (1 + clampedAccel * 0.12)).toFixed(2)),
    maxSpeed: Number((base.maxSpeed * (1 + clampedSpeed * 0.1)).toFixed(2)),
    turnSpeed: Number((base.turnSpeed * (1 + clampedAccel * 0.02 + clampedHandling * 0.075)).toFixed(3)),
    nitroDrainMult: Number((1 - clampedNitro * 0.11).toFixed(3)),
    nitroBoostMult: Number((1.38 + clampedNitro * 0.045).toFixed(3)),
    nitroRegenMult: Number((1 + clampedNitro * 0.22).toFixed(3)),
  };
}
