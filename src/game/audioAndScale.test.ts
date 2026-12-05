import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMultiSampleEngineState,
  computeSurfaceAudioMix,
  getEngineGearCount,
} from './audio';
import {
  HUMAN_BASE_HEIGHT_M,
  MAX_HUMAN_STAND_SCALE,
  MIN_CAR_ROOF_HEIGHT_M,
} from './models';
import {
  LANGUAGE_OPTIONS,
  TRANSLATIONS,
  TranslationKey,
} from '../i18n/translations';
import {
  computeRealisticCoastingSpeed,
  computeRealisticCrashDamage,
  evaluateCounterSteerAssist,
  evaluateVehicleGearAndRpm,
  getVehicleMassKg,
} from './gtaSystems';
import {
  CHANGELOG_ENTRIES,
  LATEST_UPDATE_LOG_HIGHLIGHTS,
  LATEST_UPDATE_LOG_VERSION,
  MinimalStorageLike,
  UPDATE_LOG_METRICS,
  detectUpdateLogVersionChange,
  generateAutoUpdateLogPanel,
  markUpdateLogSeen,
} from './changelogData';
import { createSkyFrame, sampleSky } from './skyCycle';
import {
  computeRealisticBrakingStep,
  evaluateDriftAndDriveDynamics,
} from './workshopAndWeather';

describe('Road surface ambient audio cross-fade', () => {
  it('mutes all road surface channels when nearly stationary', () => {
    const idle = computeSurfaceAudioMix('asphalt', 0.01, false);
    assert.equal(idle.tarmacGain, 0);
    assert.equal(idle.rumbleGain, 0);
    assert.equal(idle.gritGain, 0);
    assert.equal(idle.waterGain, 0);
  });

  it('prioritizes high-frequency tarmac rolling on asphalt', () => {
    const mix = computeSurfaceAudioMix('asphalt', 0.75, false);
    assert.ok(mix.tarmacGain > mix.rumbleGain * 2.5, 'asphalt should favor high-frequency tarmac roll');
    assert.ok(mix.tarmacHz > 1800, 'asphalt tarmac filter frequency scales above 1.8 kHz');
    assert.equal(mix.gritGain, 0);
    assert.equal(mix.waterGain, 0);
  });

  it('cross-fades to low-frequency rumble and grit on gravel and sand surfaces', () => {
    const gravel = computeSurfaceAudioMix('gravel', 0.75, false);
    const sand = computeSurfaceAudioMix('sand', 0.75, false);
    const asphalt = computeSurfaceAudioMix('asphalt', 0.75, false);

    assert.ok(gravel.rumbleGain > gravel.tarmacGain * 4, 'gravel should cross-fade into low rumble');
    assert.ok(gravel.gritGain > 0.02, 'gravel should activate granular grit layer');
    assert.ok(sand.rumbleGain > asphalt.rumbleGain * 4, 'sand should produce stronger low-frequency rumble than asphalt');
    assert.ok(sand.rumbleHz < gravel.rumbleHz, 'sand rumble center frequency should sit lower than gravel');
  });

  it('routes water/boat speed into water wake layer', () => {
    const boat = computeSurfaceAudioMix('water', 0.8, true);
    assert.equal(boat.tarmacGain, 0);
    assert.equal(boat.gritGain, 0);
    assert.ok(boat.waterGain > boat.rumbleGain, 'boat on water emphasizes water wake audio');
  });
});

describe('Multi-sampled engine RPM, gear shifting & rev-limiter cutoff', () => {
  it('shifts playback rates upward with RPM and scales load across gears', () => {
    const lowRpm = computeMultiSampleEngineState({
      rpm: 0.16,
      currentGear: 1,
      gears: 6,
      speedRatio: 0.15,
      baseHz: 48,
      maxHz: 158,
      throttleActive: true,
      revLimiterActive: false,
      stalled: false,
      nowSec: 1.0,
    });
    const highRpm = computeMultiSampleEngineState({
      rpm: 0.88,
      currentGear: 1,
      gears: 6,
      speedRatio: 0.35,
      baseHz: 48,
      maxHz: 158,
      throttleActive: true,
      revLimiterActive: false,
      stalled: false,
      nowSec: 1.0,
    });
    const topGearSameRpm = computeMultiSampleEngineState({
      rpm: 0.88,
      currentGear: 6,
      gears: 6,
      speedRatio: 0.92,
      baseHz: 48,
      maxHz: 158,
      throttleActive: true,
      revLimiterActive: false,
      stalled: false,
      nowSec: 1.0,
    });

    assert.ok(lowRpm.lowWeight > lowRpm.highWeight, 'low RPM favors low cylinder sample');
    assert.ok(highRpm.highWeight > lowRpm.highWeight, 'high RPM crossfades into upper-RPM sample');
    assert.ok(highRpm.midRate > lowRpm.midRate, 'playback rate scales smoothly with RPM');
    assert.ok(topGearSameRpm.gearLoadFactor < highRpm.gearLoadFactor, 'higher gear adds deeper load factor');
    assert.equal(highRpm.limiterGate, 1.0);
    assert.equal(getEngineGearCount('gltf_apex_v10'), 7);
  });

  it('produces cyclic ignition-cut oscillation when revLimiterActive is true', () => {
    const samples: number[] = [];
    for (let i = 0; i < 12; i++) {
      const state = computeMultiSampleEngineState({
        rpm: 1.0,
        currentGear: 2,
        gears: 6,
        speedRatio: 0.42,
        baseHz: 48,
        maxHz: 158,
        throttleActive: true,
        revLimiterActive: true,
        stalled: false,
        nowSec: 10 + i * 0.008,
      });
      samples.push(state.limiterGate);
    }

    const minGate = Math.min(...samples);
    const maxGate = Math.max(...samples);
    assert.ok(minGate < 0.35, 'rev limiter must include fuel/ignition cut trough');
    assert.ok(maxGate > 1.1, 'rev limiter must include rebound pulse peak');
  });
});

describe('1:1 real-world vehicle & character scale invariants', () => {
  it('ensures standing humans never exceed the lowest 1:1 passenger car roof height', () => {
    const maxStandingHumanHeight = HUMAN_BASE_HEIGHT_M * MAX_HUMAN_STAND_SCALE;
    assert.ok(
      maxStandingHumanHeight < MIN_CAR_ROOF_HEIGHT_M,
      `Expected standing human (${maxStandingHumanHeight.toFixed(3)}m) < lowest car roof (${MIN_CAR_ROOF_HEIGHT_M}m)`
    );
    assert.ok(MIN_CAR_ROOF_HEIGHT_M >= 1.3, 'Real sports/passenger car roof should be >= 1.3m');
  });
});

describe('Multi-language i18n dictionary consistency', () => {
  it('keeps identical non-empty keys across zh-TW, en, and ja', () => {
    const baseKeys = Object.keys(TRANSLATIONS['zh-TW']) as TranslationKey[];
    assert.ok(baseKeys.length > 150, 'Expected comprehensive translation coverage');
    assert.equal(LANGUAGE_OPTIONS.length, 3);

    for (const lang of ['zh-TW', 'en', 'ja'] as const) {
      const dict = TRANSLATIONS[lang];
      const langKeys = Object.keys(dict);
      assert.equal(langKeys.length, baseKeys.length, `${lang} key count must match zh-TW`);
      for (const k of baseKeys) {
        assert.equal(typeof dict[k], 'string', `Missing key ${k} in ${lang}`);
        assert.ok(dict[k].trim().length > 0, `Empty translation for ${k} in ${lang}`);
      }
    }
  });
});

describe('Realistic off-throttle coasting deceleration physics', () => {
  it('coasts smoothly from 100 km/h on dry asphalt (~0.5–1.3 m/s² total deceleration)', () => {
    const startSpeedMs = 26.32; // 100 km/h in BudaiEngine (26.32 * 3.8 = 100)
    const rpmState = evaluateVehicleGearAndRpm({
      speedMs: startSpeedMs,
      maxSpeedMs: 65,
      gears: 6,
      prevGear: 5,
      prevThrottle: false,
      throttle: false,
      brake: false,
      handbrake: false,
      nitroActive: false,
      stalled: false,
      isBoat: false,
    });

    const nextAfter1Sec = computeRealisticCoastingSpeed({
      speedMs: startSpeedMs,
      dt: 1.0,
      kind: 'sports',
      engineBrakeDecelMs2: rpmState.engineBrakeDecelMs2,
      rollingDrag: 0,
    });

    const totalDecel1Sec = startSpeedMs - nextAfter1Sec;
    assert.ok(
      totalDecel1Sec >= 0.45 && totalDecel1Sec <= 1.35,
      `Expected realistic coast deceleration ~0.45–1.35 m/s², got ${totalDecel1Sec.toFixed(3)} m/s²`
    );
  });

  it('slows down faster on loose sand/gravel than asphalt and snaps tiny speeds to 0', () => {
    const asphaltNext = computeRealisticCoastingSpeed({
      speedMs: 20,
      dt: 1.0,
      kind: 'sedan',
      engineBrakeDecelMs2: 0.45,
      rollingDrag: 0,
    });
    const sandNext = computeRealisticCoastingSpeed({
      speedMs: 20,
      dt: 1.0,
      kind: 'sedan',
      engineBrakeDecelMs2: 0.45,
      rollingDrag: 0.52,
    });
    assert.ok(sandNext < asphaltNext - 0.8, 'sand rolling resistance should decelerate vehicle noticeably faster');
    assert.equal(
      computeRealisticCoastingSpeed({
        speedMs: 0.05,
        dt: 0.016,
        kind: 'sedan',
        engineBrakeDecelMs2: 0.2,
        rollingDrag: 0,
      }),
      0
    );
  });
});

describe('v6.3 auto update log detection & permanent dismissal', () => {
  it('publishes v6.3 metrics, 4 technical pillars, and leading release notes', () => {
    assert.equal(LATEST_UPDATE_LOG_VERSION, 'v6.3');
    assert.equal(UPDATE_LOG_METRICS.length, 4);
    assert.equal(LATEST_UPDATE_LOG_HIGHLIGHTS.length, 4);
    assert.ok(CHANGELOG_ENTRIES[0].version.startsWith('v6.3'));
    assert.ok(CHANGELOG_ENTRIES[0].items.length >= 5);
  });

  it('auto-generates recent changes when version changes and hides after dont-show-again', () => {
    const store = new Map<string, string>();
    const memoryStorage: MinimalStorageLike = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
      removeItem: (k) => {
        store.delete(k);
      },
    };

    const firstLaunch = generateAutoUpdateLogPanel(LATEST_UPDATE_LOG_VERSION, memoryStorage);
    assert.equal(firstLaunch.versionChanged, true);
    assert.equal(firstLaunch.shouldAutoShow, true);
    assert.ok(firstLaunch.recentChanges.length >= 5);

    assert.equal(markUpdateLogSeen(LATEST_UPDATE_LOG_VERSION, memoryStorage), true);
    const afterDontShow = detectUpdateLogVersionChange(LATEST_UPDATE_LOG_VERSION, memoryStorage);
    assert.equal(afterDontShow.changed, false);
    assert.equal(afterDontShow.shouldShow, false);

    const nextRelease = detectUpdateLogVersionChange('v6.4', memoryStorage);
    assert.equal(nextRelease.changed, true);
    assert.equal(nextRelease.previousVersion, 'v6.3');
    assert.equal(nextRelease.shouldShow, true);
  });
});

describe('Counter-steer assist system', () => {
  it('remains inactive at low speed, tiny slip, or in boats', () => {
    const lowSpeed = evaluateCounterSteerAssist({
      driftAngleRad: 0.25,
      steerInput: 1,
      speedMs: 3.5,
      tireGrip: 0.7,
      handbrake: false,
      kind: 'sports',
    });
    assert.equal(lowSpeed.active, false);
    assert.equal(lowSpeed.compensationSteer, 0);

    const boat = evaluateCounterSteerAssist({
      driftAngleRad: 0.35,
      steerInput: 1,
      speedMs: 22,
      tireGrip: 0.6,
      handbrake: false,
      kind: 'boat',
    });
    assert.equal(boat.active, false);
  });

  it('computes compensating opposite steer, yaw authority cap, and rear recovery under severe drift', () => {
    const spinRecovery = evaluateCounterSteerAssist({
      driftAngleRad: 0.32,
      steerInput: 0.85,
      speedMs: 24,
      tireGrip: 0.58,
      handlingLevel: 2,
      handbrake: false,
      kind: 'sports',
    });
    assert.equal(spinRecovery.active, true);
    assert.ok(spinRecovery.compensationSteer < 0, 'positive drift must counter-steer negative');
    assert.ok(spinRecovery.targetFrontWheelAngleRad < 0);
    assert.ok(spinRecovery.yawTurnAuthority < 0.8, 'should tame oversteer when steering into spin');
    assert.ok(spinRecovery.driftRecoveryRate > 0.5);

    const handbrakeDrift = evaluateCounterSteerAssist({
      driftAngleRad: 0.32,
      steerInput: 0.85,
      speedMs: 24,
      tireGrip: 0.58,
      handlingLevel: 2,
      handbrake: true,
      kind: 'sports',
    });
    assert.ok(
      handbrakeDrift.intensity < spinRecovery.intensity,
      'handbrake softens counter-steer intervention to preserve intentional drifts'
    );
  });
});

describe('Realistic crash damage judgment', () => {
  it('reduces damage sharply on shallow glancing wall scrapes compared to head-on hits', () => {
    const headOn = computeRealisticCrashDamage({
      currentDamage: 0,
      vehicleKind: 'sedan',
      closingSpeedNormalMs: 24,
      tangentialSpeedMs: 0,
      impactNormalCos: 1.0,
      targetKind: 'wall',
      impactZone: 'front',
    });
    const glancing = computeRealisticCrashDamage({
      currentDamage: 0,
      vehicleKind: 'sedan',
      closingSpeedNormalMs: 4.5,
      tangentialSpeedMs: 23.5,
      impactNormalCos: 0.19,
      targetKind: 'wall',
      impactZone: 'side',
    });

    assert.ok(headOn.damageDelta > glancing.damageDelta * 3, 'head-on wall crash must far exceed shallow scrape');
    assert.equal(headOn.shouldStallEngine, true);
    assert.equal(glancing.shouldStallEngine, false);
    assert.equal(glancing.driverHealthLoss, 0);
  });

  it('applies real mass asymmetry between light scooters and heavy pickups and ignores tiny taps', () => {
    assert.ok(getVehicleMassKg('pickup') > getVehicleMassKg('sedan'));
    assert.ok(getVehicleMassKg('sedan') > getVehicleMassKg('scooter'));

    const scooterHitByPickup = computeRealisticCrashDamage({
      currentDamage: 0,
      vehicleKind: 'scooter',
      closingSpeedNormalMs: 18,
      impactNormalCos: 0.95,
      targetKind: 'vehicle',
      otherMassKg: getVehicleMassKg('pickup'),
      impactZone: 'side',
    });
    const pickupHittingScooter = computeRealisticCrashDamage({
      currentDamage: 0,
      vehicleKind: 'pickup',
      closingSpeedNormalMs: 18,
      impactNormalCos: 0.95,
      targetKind: 'vehicle',
      otherMassKg: getVehicleMassKg('scooter'),
      impactZone: 'front',
    });

    assert.ok(
      scooterHitByPickup.damageDelta > pickupHittingScooter.damageDelta * 5,
      'scooter should absorb dramatically higher impulse than heavy pickup'
    );

    const tinyTap = computeRealisticCrashDamage({
      currentDamage: 0.2,
      vehicleKind: 'sedan',
      closingSpeedNormalMs: 2.1,
      impactNormalCos: 1,
      targetKind: 'vehicle',
      otherMassKg: 1400,
    });
    assert.equal(tinyTap.damageDelta, 0);
    assert.equal(tinyTap.severity, 'scrape');
  });
});

describe('v6.2 rain visibility & wet/slip drift drive dynamics', () => {
  it('keeps storm fog readable while retaining strong haze density and turns lamps on in daytime rain', () => {
    const clearNoon = createSkyFrame();
    const stormNoon = createSkyFrame();
    const hazeNoon = createSkyFrame();

    sampleSky(clearNoon, 12.5, { cloud: 0, rain: 0, storm: 0, haze: 0, wetness: 0 }, 0);
    sampleSky(stormNoon, 12.5, { cloud: 1, rain: 1, storm: 1, haze: 0.06, wetness: 1 }, 0);
    sampleSky(hazeNoon, 12.5, { cloud: 0.35, rain: 0, storm: 0, haze: 1, wetness: 0.04 }, 0);

    assert.ok(
      stormNoon.fogDensity < clearNoon.fogDensity * 2.5,
      `Storm fog density (${stormNoon.fogDensity}) should remain clearly visible vs clear (${clearNoon.fogDensity})`
    );
    assert.ok(stormNoon.hemiIntensity >= 0.62, 'Rainy storm sky should retain diffuse fill light');
    assert.ok(stormNoon.lampEmissive > 0.8, 'Daytime thunderstorm should turn streetlamps/headlights on');
    assert.equal(clearNoon.lampEmissive, 0);
    assert.ok(hazeNoon.fogDensity > clearNoon.fogDensity * 3.0);
  });

  it('maintains strong forward acceleration traction and initiates smooth drifts while slipping', () => {
    const straightWetLaunch = evaluateDriftAndDriveDynamics({
      speedMs: 6.5,
      maxSpeedMs: 58,
      steerInput: 0,
      driftAngleRad: 0,
      tireGrip: 0.62,
      accelTraction: 0.84,
      lateralRecovery: 0.72,
      slipIntensity: 0.68,
      wetSlipFactor: 1.35,
      gripMult: 0.62,
      surface: 'asphalt',
      vehicleKind: 'sports',
      throttle: true,
      handbrake: false,
      dt: 0.016,
    });
    assert.ok(
      straightWetLaunch.forwardTractionMult >= 0.85,
      `Expected brisk wet launch traction >= 0.85, got ${straightWetLaunch.forwardTractionMult}`
    );

    const wetCornerSlide = evaluateDriftAndDriveDynamics({
      speedMs: 22,
      maxSpeedMs: 58,
      steerInput: 1.0,
      driftAngleRad: 0.36,
      tireGrip: 0.62,
      accelTraction: 0.84,
      lateralRecovery: 0.72,
      slipIntensity: 0.72,
      wetSlipFactor: 1.35,
      gripMult: 0.62,
      surface: 'asphalt',
      vehicleKind: 'sports',
      throttle: true,
      handbrake: false,
      dt: 0.016,
    });
    assert.ok(
      wetCornerSlide.forwardTractionMult >= 0.96,
      `Active throttle drift should engage LSD forward bite >= 0.96, got ${wetCornerSlide.forwardTractionMult}`
    );
    assert.ok(
      Math.abs(wetCornerSlide.targetDriftAngleRad) >= 0.3,
      `Expected pronounced controllable drift angle, got ${wetCornerSlide.targetDriftAngleRad}`
    );

    const sandDrift = evaluateDriftAndDriveDynamics({
      speedMs: 18,
      maxSpeedMs: 50,
      steerInput: -1.0,
      driftAngleRad: -0.32,
      tireGrip: 0.56,
      accelTraction: 0.74,
      lateralRecovery: 0.52,
      slipIntensity: 0.75,
      wetSlipFactor: 1.25,
      gripMult: 0.56,
      surface: 'sand',
      vehicleKind: 'sedan',
      throttle: true,
      handbrake: true,
      dt: 0.016,
    });
    assert.ok(sandDrift.targetDriftAngleRad < -0.35, 'Steer + handbrake on sand must whip tail smoothly');
    assert.ok(
      sandDrift.handbrakeSpeedKeepFactor > 0.985,
      `Turning handbrake must preserve drift momentum (> 0.985 per 16ms frame), got ${sandDrift.handbrakeSpeedKeepFactor}`
    );
  });
});

describe('v6.3 progressive hydraulic braking & inertia drift dynamics', () => {
  it('takes realistic multi-second distance to stop from highway speed and holds briefly before reverse', () => {
    let speed = 28; // ~106 km/h
    let pressure = 0;
    let holdTimer = 0;
    let elapsed = 0;
    const dt = 1 / 60;

    while (speed > 0.05 && elapsed < 10) {
      const step = computeRealisticBrakingStep({
        speedMs: speed,
        accelMs2: 14,
        vehicleKind: 'sedan',
        brake: true,
        stalledOrCranking: false,
        tireBrakeFactor: 0.98,
        surfaceBrakeMult: 1.0,
        engineBrakeDecelMs2: 0.5,
        brakePressure: pressure,
        reverseHoldTimer: holdTimer,
        dt,
      });
      speed = step.nextSpeedMs;
      pressure = step.nextBrakePressure;
      holdTimer = step.nextReverseHoldTimer;
      elapsed += dt;
    }

    assert.ok(elapsed >= 2.4 && elapsed <= 4.6, `Expected realistic dry stopping time 2.4-4.6s, got ${elapsed.toFixed(2)}s`);

    // Wet pickup must take noticeably longer to stop than dry sedan
    let wetPickupSpeed = 28;
    let wetP = 0;
    let wetHold = 0;
    let wetElapsed = 0;
    while (wetPickupSpeed > 0.05 && wetElapsed < 12) {
      const step = computeRealisticBrakingStep({
        speedMs: wetPickupSpeed,
        accelMs2: 12,
        vehicleKind: 'pickup',
        brake: true,
        stalledOrCranking: false,
        tireBrakeFactor: 0.56,
        surfaceBrakeMult: 0.85,
        engineBrakeDecelMs2: 0.4,
        brakePressure: wetP,
        reverseHoldTimer: wetHold,
        dt,
      });
      wetPickupSpeed = step.nextSpeedMs;
      wetP = step.nextBrakePressure;
      wetHold = step.nextReverseHoldTimer;
      wetElapsed += dt;
    }
    assert.ok(wetElapsed > elapsed + 0.8, `Wet pickup (${wetElapsed.toFixed(2)}s) should stop slower than dry sedan (${elapsed.toFixed(2)}s)`);

    // Verify reverse lockout hold at 0 m/s for first frame before engaging reverse
    const atStop = computeRealisticBrakingStep({
      speedMs: 0,
      accelMs2: 16,
      vehicleKind: 'sports',
      brake: true,
      stalledOrCranking: false,
      tireBrakeFactor: 0.98,
      surfaceBrakeMult: 1.0,
      engineBrakeDecelMs2: 0.5,
      brakePressure: 1,
      reverseHoldTimer: 0.24,
      dt: 0.05,
    });
    assert.equal(atStop.isStoppedHold, true);
    assert.equal(atStop.isReversing, false);
    assert.equal(atStop.nextSpeedMs, 0);
  });

  it('amplifies trail-braking drift initiation and evolves 2nd-order angular drift momentum', () => {
    const trailBrakeSlide = evaluateDriftAndDriveDynamics({
      speedMs: 25,
      maxSpeedMs: 62,
      steerInput: 1.0,
      driftAngleRad: 0.08,
      driftAngularVel: 0.2,
      tireGrip: 0.88,
      accelTraction: 0.9,
      lateralRecovery: 0.72,
      slipIntensity: 0.6,
      wetSlipFactor: 1.15,
      gripMult: 0.88,
      surface: 'asphalt',
      vehicleKind: 'sports',
      throttle: false,
      brake: true,
      handbrake: false,
      dt: 0.016,
    });
    assert.ok(trailBrakeSlide.nextDriftAngularVel > 0.2, 'Trail braking while turning must build yaw drift angular velocity');
    assert.ok(trailBrakeSlide.nextDriftAngleRad > 0.08, 'Drift angle should smoothly swing outward');
  });
});



