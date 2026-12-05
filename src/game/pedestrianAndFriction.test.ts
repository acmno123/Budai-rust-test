import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CHIAYI_HORN_ANGRY_LINES,
  CHIAYI_HORN_SURPRISED_LINES,
  ENGINE_STARTUP_DURATION_SEC,
  FrameProfiler,
  IdleAnimationManager,
  PEDESTRIAN_INTERACTION_CLEANUP_DIST_M,
  SEVERE_CRASH_EXPLOSION_SPEED_MS,
  buildMissionCutscenePreset,
  checkVehicleObbOverlap,
  checkVehicleObbVsAabb,
  computeCrashDamageAndExplosion,
  evaluateEngineStartupEnvelope,
  evaluateMissionHoldTask,
  evaluatePedestrianHornOrProximityReaction,
  evaluatePedestrianIdleBehavior,
  evaluatePedestrianWaterfrontCycle,
  evaluateShiftOrBrakeDamageAudio,
  evaluateTrafficVehicleAi,
  evaluateVehicleGearAndRpm,
  findSafeTrafficRespawnAlongCoord,
  getHornReactionRangeMeters,
  getVehicleHalfExtents,
  pickChiayiHornReactionLine,
  resolveMissionTaskConfig,
  selectDiverseTrafficSpawnSpec,
  shouldCleanupPedestrianInteraction,
} from './gtaSystems';
import {
  LATEST_UPDATE_LOG_HIGHLIGHTS,
  LATEST_UPDATE_LOG_VERSION,
  MinimalStorageLike,
  clearUpdateLogSeen,
  hasSeenUpdateLog,
  markUpdateLogSeen,
} from './changelogData';
import {
  BUDAI_WATERFRONT_WALK_ROUTES,
  classifyDrivingSurface,
  isNearWaterfront,
} from './worldLayout';
import { HumanVisual, applyHumanPose } from './models';
import {
  WEATHER_PHYSICS,
  evaluateTireFrictionAndSlip,
  getSurfaceFrictionProfile,
} from './workshopAndWeather';
import {
  DAY_HOURS_PER_SEC,
  GAME_DAY_MINUTES,
  createSkyFrame,
  formatTimePhaseLabel,
  sampleSky,
} from './skyCycle';

test('horn triggers close lateral dodge + dialogue and mid-range wave + dialogue', () => {
  const airRange = getHornReactionRangeMeters('air_horn', true);
  const stdRange = getHornReactionRangeMeters('standard', true);
  assert.ok(airRange > stdRange, 'heavy air horn should reach further than standard horn');

  const closeHorn = evaluatePedestrianHornOrProximityReaction({
    pedX: -88,
    pedZ: 14,
    pedIndex: 2,
    isStudent: false,
    playerX: -92,
    playerZ: 16,
    playerYaw: 0,
    playerSpeedMs: 5,
    inVehicle: true,
    playerArmed: false,
    hornTriggered: true,
    hornRangeMeters: stdRange,
    reactionCooldown: 0,
  });
  assert.equal(closeHorn.reaction, 'dodge');
  assert.ok(closeHorn.dodgeDistance > 1.5);
  assert.ok(closeHorn.dialogueText && closeHorn.dialogueText.length > 0);
  assert.ok(Math.abs(Math.hypot(closeHorn.dodgeDirX, closeHorn.dodgeDirZ) - 1) < 0.01);

  const farHorn = evaluatePedestrianHornOrProximityReaction({
    pedX: -72,
    pedZ: 16,
    pedIndex: 1,
    isStudent: true,
    playerX: -92,
    playerZ: 16,
    playerYaw: 0,
    playerSpeedMs: 0,
    inVehicle: true,
    playerArmed: false,
    hornTriggered: true,
    hornRangeMeters: stdRange,
    reactionCooldown: 0,
  });
  assert.equal(farHorn.reaction, 'wave');
  assert.ok(farHorn.dialogueText && farHorn.dialogueText.length > 0);
  assert.equal(farHorn.facePlayer, true);
});

test('proximity triggers vehicle sidestep dodge, armed flee, and unarmed dialogue', () => {
  const nearCar = evaluatePedestrianHornOrProximityReaction({
    pedX: -89,
    pedZ: 16,
    pedIndex: 0,
    isStudent: false,
    playerX: -92,
    playerZ: 16,
    playerYaw: 0,
    playerSpeedMs: 12,
    inVehicle: true,
    playerArmed: false,
    hornTriggered: false,
    hornRangeMeters: 26,
    reactionCooldown: 0,
  });
  assert.equal(nearCar.reaction, 'dodge');
  assert.ok(nearCar.dodgeDistance > 1.5);

  const armedFoot = evaluatePedestrianHornOrProximityReaction({
    pedX: -90,
    pedZ: 16,
    pedIndex: 3,
    isStudent: false,
    playerX: -92,
    playerZ: 16,
    playerYaw: 0,
    playerSpeedMs: 2,
    inVehicle: false,
    playerArmed: true,
    hornTriggered: false,
    hornRangeMeters: 26,
    reactionCooldown: 0,
  });
  assert.equal(armedFoot.reaction, 'flee');

  const unarmedStudent = evaluatePedestrianHornOrProximityReaction({
    pedX: -90,
    pedZ: 16,
    pedIndex: 0,
    isStudent: true,
    playerX: -92,
    playerZ: 16,
    playerYaw: 0,
    playerSpeedMs: 1,
    inVehicle: false,
    playerArmed: false,
    hornTriggered: false,
    hornRangeMeters: 26,
    reactionCooldown: 0,
  });
  assert.equal(unarmedStudent.reaction, 'chat');
  assert.equal(unarmedStudent.facePlayer, true);
  assert.ok(unarmedStudent.dialogueText && unarmedStudent.dialogueText.length > 0);
});

test('pedestrian interaction cleanup triggers when beyond distance threshold, hidden, or expired', () => {
  const tooFar = shouldCleanupPedestrianInteraction(
    PEDESTRIAN_INTERACTION_CLEANUP_DIST_M + 1,
    2.5,
    1.5,
    true
  );
  assert.equal(tooFar.disposeAll, true);
  assert.equal(tooFar.removeSpeech, true);
  assert.equal(tooFar.resetDodge, true);

  const hidden = shouldCleanupPedestrianInteraction(10, 2.0, 1.0, false);
  assert.equal(hidden.disposeAll, true);
  assert.equal(hidden.removeSpeech, true);

  const active = shouldCleanupPedestrianInteraction(12, 2.0, 1.0, true);
  assert.equal(active.disposeAll, false);
  assert.equal(active.removeSpeech, false);
  assert.equal(active.resetDodge, false);

  const speechExpired = shouldCleanupPedestrianInteraction(12, 0, 0.8, true);
  assert.equal(speechExpired.disposeAll, false);
  assert.equal(speechExpired.removeSpeech, true);
  assert.equal(speechExpired.resetDodge, false);
});

test('surface classification distinguishes paved roads, sandbars/off-road sand, and water', () => {
  // Starter paved road near Budai Fish Market
  assert.equal(classifyDrivingSurface(-96, 12, 0), 'asphalt');
  // Hwy 61 elevated deck
  assert.equal(classifyDrivingSurface(1608, 12, 8.2), 'asphalt');
  // Outer sandbar & off-road park/salt flat
  assert.equal(classifyDrivingSurface(-2250, -2100, 0), 'sand');
  assert.equal(classifyDrivingSurface(-740, -200, 0), 'sand');
  // Open harbor ocean
  assert.equal(classifyDrivingSurface(-1400, -100, 0), 'water');
});

test('tire friction adapts between asphalt and sand and detects tire slip', () => {
  const clearPhys = WEATHER_PHYSICS.clear;
  const suvSand = getSurfaceFrictionProfile('sand', 'suv');
  const sportsSand = getSurfaceFrictionProfile('sand', 'sports');
  assert.ok(
    suvSand.baseGripMult > sportsSand.baseGripMult,
    'SUV should keep higher sand traction than sports car'
  );

  // Transition asphalt -> sand rapidly lowers grip and creates wheelspin/corner slip
  let grip = 1.0;
  let sandState = evaluateTireFrictionAndSlip({
    weatherPhys: clearPhys,
    surface: 'sand',
    vehicleKind: 'sports',
    handlingLevel: 0,
    currentGrip: grip,
    speedMs: 14,
    maxSpeedMs: 54,
    steerInput: 0.85,
    driftAngleRad: 0.28,
    throttle: true,
    brake: false,
    handbrake: false,
    dt: 0.08,
  });
  assert.ok(sandState.effectiveGrip < 1.0, 'grip must begin dropping immediately on sand');
  assert.equal(sandState.isSlipping, true);
  assert.ok(sandState.slipIntensity >= 0.35, 'high speed cornering + drift on sand should produce noticeable slip');

  for (let i = 0; i < 15; i += 1) {
    sandState = evaluateTireFrictionAndSlip({
      weatherPhys: clearPhys,
      surface: 'sand',
      vehicleKind: 'sports',
      handlingLevel: 0,
      currentGrip: sandState.effectiveGrip,
      speedMs: 14,
      maxSpeedMs: 54,
      steerInput: 0.5,
      driftAngleRad: 0.2,
      throttle: true,
      brake: false,
      handbrake: false,
      dt: 0.08,
    });
  }
  assert.ok(sandState.effectiveGrip < 0.62, 'sustained sand driving should settle near sand grip target');

  // Returning to dry asphalt recovers grip smoothly back toward 1.0
  let asphaltState = sandState;
  for (let i = 0; i < 20; i += 1) {
    asphaltState = evaluateTireFrictionAndSlip({
      weatherPhys: clearPhys,
      surface: 'asphalt',
      vehicleKind: 'sports',
      handlingLevel: 0,
      currentGrip: asphaltState.effectiveGrip,
      speedMs: 22,
      maxSpeedMs: 54,
      steerInput: 0,
      driftAngleRad: 0,
      throttle: false,
      brake: false,
      handbrake: false,
      dt: 0.08,
    });
  }
  assert.ok(asphaltState.effectiveGrip > 0.96, 'returning to clear asphalt should restore grip');
  assert.equal(asphaltState.isSlipping, false);
});

test('waterfront detection, cyclic gaze_sea / pickup_trash actions, and distance cleanup', () => {
  // Waterfront route endpoints along Fish Market quay / Marina / Lagoon must be dry and near water
  for (const [x1, z1, x2, z2] of BUDAI_WATERFRONT_WALK_ROUTES) {
    const mid = isNearWaterfront((x1 + x2) * 0.5, (z1 + z2) * 0.5, 22);
    assert.equal(mid.near, true, `Expected waterfront route (${x1},${z1})->(${x2},${z2}) to border water`);
  }

  // Inland town block should not be detected as waterfront
  const inland = isNearWaterfront(520, 120, 20);
  assert.equal(inland.near, false);

  // Cycling waterfront actions produces both gaze_sea and pickup_trash with props
  const seenActivities = new Set<string>();
  for (let c = 0; c < 10; c++) {
    const wf = evaluatePedestrianWaterfrontCycle(true, 1, c, false, false);
    seenActivities.add(wf.activity);
    if (wf.activity === 'pickup_trash') {
      assert.equal(wf.needsTrashProp, true);
    } else if (wf.activity === 'gaze_sea') {
      assert.equal(wf.needsTrashProp, false);
    }
    assert.equal(wf.faceWater, true);
    assert.ok(wf.durationSec >= 2.5);
  }
  assert.ok(seenActivities.has('gaze_sea'));
  assert.ok(seenActivities.has('pickup_trash'));

  // Active interaction blocks waterfront cycling
  const blocked = evaluatePedestrianWaterfrontCycle(true, 1, 1, true, false);
  assert.equal(blocked.activity, 'none');

  // Distance cleanup clears waterfront activity and props too
  const farCleanup = shouldCleanupPedestrianInteraction(
    PEDESTRIAN_INTERACTION_CLEANUP_DIST_M + 2,
    0,
    0,
    true,
    PEDESTRIAN_INTERACTION_CLEANUP_DIST_M,
    3.5,
    true
  );
  assert.equal(farCleanup.disposeAll, true);
  assert.equal(farCleanup.cleanWaterfront, true);
  assert.equal(farCleanup.removeWaterfrontProp, true);
});

test('Chiayi horn reaction speech selects surprised and angry local lines', () => {
  const surprised = pickChiayiHornReactionLine(2, 'standard', 4, 'surprised');
  assert.equal(surprised.emotion, 'surprised');
  assert.ok(CHIAYI_HORN_SURPRISED_LINES.includes(surprised.line));
  assert.ok(surprised.pitch > 1.0);

  const angry = pickChiayiHornReactionLine(5, 'air_horn', 14, 'angry');
  assert.equal(angry.emotion, 'angry');
  assert.ok(CHIAYI_HORN_ANGRY_LINES.includes(angry.line));
  assert.ok(angry.pitch < 1.05);
});

test('vehicles resist easy explosions on moderate crashes and reserve instant blowup for extreme speed', () => {
  assert.ok(SEVERE_CRASH_EXPLOSION_SPEED_MS >= 50);
  const moderateCrash = computeCrashDamageAndExplosion(0, 26, 0.36);
  assert.equal(moderateCrash.explodedNow, false);
  assert.ok(moderateCrash.nextDamage < 0.25);

  const repeatedModerate = computeCrashDamageAndExplosion(moderateCrash.nextDamage, 26, 0.36);
  assert.equal(repeatedModerate.explodedNow, false);
  assert.ok(repeatedModerate.nextDamage < 0.45);
});

test('applyHumanPose supports gaze_sea, pickup_trash, and smooth dt-based damping', () => {
  const mkGroup = () => new THREE.Group();
  const mockHuman: HumanVisual = {
    root: mkGroup(),
    contactShadow: null,
    shadowCasters: [],
    pelvis: mkGroup(),
    torso: mkGroup(),
    head: mkGroup(),
    leftLeg: mkGroup(),
    rightLeg: mkGroup(),
    leftKnee: mkGroup(),
    rightKnee: mkGroup(),
    leftArm: mkGroup(),
    rightArm: mkGroup(),
    leftElbow: mkGroup(),
    rightElbow: mkGroup(),
  };

  applyHumanPose(mockHuman, 'idle', 0, 0, 0);
  const idlePelvisY = mockHuman.pelvis.position.y;
  // Blend over one small step into pickup_trash bend
  applyHumanPose(mockHuman, 'pickup_trash', Math.PI / 1.55, 0, 0.032);
  assert.ok(mockHuman.pelvis.position.y < idlePelvisY, 'damped crouch should smoothly lower pelvis');
  assert.ok(mockHuman.torso.rotation.x > 0.1, 'torso should hinge forward toward litter pickup');

  applyHumanPose(mockHuman, 'gaze_sea', 1.2, 0, 0);
  assert.ok(mockHuman.rightArm.rotation.x < -0.5, 'gaze_sea should raise hand or gaze pose naturally');
});

test('pedestrian idle behavior tree triggers look_around, check_phone, stretch and respects waterfront pickup exclusion', () => {
  const look = evaluatePedestrianIdleBehavior({
    isIdle: true,
    inGeneralInteraction: false,
    waterfrontActivity: 'none',
    hasWaterfrontProp: false,
    isRaining: false,
    isStudent: false,
    pedIndex: 1,
    roll: 0.15,
  });
  assert.equal(look.activity, 'idle_look_around');
  assert.equal(look.needsPhoneProp, false);
  assert.ok(look.durationSec >= 3.0);

  const phone = evaluatePedestrianIdleBehavior({
    isIdle: true,
    inGeneralInteraction: false,
    waterfrontActivity: 'none',
    hasWaterfrontProp: false,
    isRaining: false,
    isStudent: false,
    pedIndex: 2,
    roll: 0.55,
  });
  assert.equal(phone.activity, 'idle_check_phone');
  assert.equal(phone.needsPhoneProp, true);

  const stretch = evaluatePedestrianIdleBehavior({
    isIdle: true,
    inGeneralInteraction: false,
    waterfrontActivity: 'none',
    hasWaterfrontProp: false,
    isRaining: false,
    isStudent: false,
    pedIndex: 3,
    roll: 0.9,
  });
  assert.equal(stretch.activity, 'idle_stretch');
  assert.equal(stretch.needsPhoneProp, false);

  // Waterfront pickup_trash / trash prop or interaction blocks idle actions cleanly
  const blockedByTrash = evaluatePedestrianIdleBehavior({
    isIdle: true,
    inGeneralInteraction: false,
    waterfrontActivity: 'pickup_trash',
    hasWaterfrontProp: true,
    isRaining: false,
    isStudent: false,
    pedIndex: 1,
    roll: 0.5,
  });
  assert.equal(blockedByTrash.activity, 'none');

  // Phone prop cleanup activates when idle timer expires without holding waterfront bag
  const cleanupPhone = shouldCleanupPedestrianInteraction(8, 0, 0, true, 48, 0, false, 0, false);
  assert.equal(cleanupPhone.cleanIdle, true);
  assert.equal(cleanupPhone.removePhoneProp, true);

  // Verify idle skeletal poses animate cleanly and transition into waterfront pickup_trash
  const mkGroup = () => new THREE.Group();
  const rig: HumanVisual = {
    root: mkGroup(),
    contactShadow: null,
    shadowCasters: [],
    pelvis: mkGroup(),
    torso: mkGroup(),
    head: mkGroup(),
    leftLeg: mkGroup(),
    rightLeg: mkGroup(),
    leftKnee: mkGroup(),
    rightKnee: mkGroup(),
    leftArm: mkGroup(),
    rightArm: mkGroup(),
    leftElbow: mkGroup(),
    rightElbow: mkGroup(),
  };
  applyHumanPose(rig, 'idle_check_phone', 1.0, 0, 0);
  assert.ok(rig.head.rotation.x > 0.25, 'check_phone should tilt head downward');
  assert.ok(rig.rightArm.rotation.x < -0.5, 'check_phone should raise forearm toward chest');

  applyHumanPose(rig, 'idle_stretch', 1.4, 0, 0);
  assert.ok(rig.leftArm.rotation.x < -1.5 && rig.rightArm.rotation.x < -1.5, 'stretch raises both arms');

  applyHumanPose(rig, 'idle_look_around', 0.9, 0, 0);
  assert.ok(Math.abs(rig.head.rotation.y) > 0.1, 'look_around scans head horizontally');

  applyHumanPose(rig, 'idle_gaze_sky', 1.1, 0, 0);
  assert.ok(rig.head.rotation.x < -0.35, 'gaze_sky should pitch head upward toward the sky');

  // Blend smoothly from idle stretch into waterfront pickup_trash
  applyHumanPose(rig, 'pickup_trash', Math.PI / 1.5, 0, 0.032);
  assert.ok(rig.torso.rotation.x > 0, 'transition into pickup_trash hinges torso smoothly');
});

test('IdleAnimationManager selects phone/stretch/gaze_sky when stopped and yields strictly to item pickup', () => {
  const manager = new IdleAnimationManager();

  const phone = manager.chooseIdleActivity({
    isIdle: true,
    inGeneralInteraction: false,
    waterfrontActivity: 'none',
    hasWaterfrontProp: false,
    hasPendingItemPickup: false,
    isRaining: false,
    isStudent: false,
    pedIndex: 1,
    roll: 0.1,
  });
  assert.equal(phone.activity, 'idle_check_phone');
  assert.equal(phone.needsPhoneProp, true);

  const stretch = manager.chooseIdleActivity({
    isIdle: true,
    inGeneralInteraction: false,
    waterfrontActivity: 'none',
    hasWaterfrontProp: false,
    hasPendingItemPickup: false,
    isRaining: false,
    isStudent: false,
    pedIndex: 2,
    roll: 0.5,
  });
  assert.equal(stretch.activity, 'idle_stretch');
  assert.equal(stretch.needsPhoneProp, false);

  const sky = manager.chooseIdleActivity({
    isIdle: true,
    inGeneralInteraction: false,
    waterfrontActivity: 'none',
    hasWaterfrontProp: false,
    hasPendingItemPickup: false,
    isRaining: false,
    isStudent: false,
    pedIndex: 3,
    roll: 0.85,
  });
  assert.equal(sky.activity, 'idle_gaze_sky');
  assert.equal(sky.needsPhoneProp, false);

  // Item pickup (active or pending) strictly blocks idle animation
  const blockedPending = manager.chooseIdleActivity({
    isIdle: true,
    inGeneralInteraction: false,
    waterfrontActivity: 'none',
    hasWaterfrontProp: false,
    hasPendingItemPickup: true,
    isRaining: false,
    isStudent: false,
    pedIndex: 1,
    roll: 0.1,
  });
  assert.equal(blockedPending.activity, 'none');

  const blockedActivePickup = manager.chooseIdleActivity({
    isIdle: true,
    inGeneralInteraction: false,
    waterfrontActivity: 'pickup_trash',
    hasWaterfrontProp: true,
    hasPendingItemPickup: false,
    isRaining: false,
    isStudent: false,
    pedIndex: 1,
    roll: 0.5,
  });
  assert.equal(blockedActivePickup.activity, 'none');

  // Preempt cleanly cancels ongoing idle phone state when item pickup begins
  const pedState = {
    idleActivity: 'idle_check_phone' as const,
    idleTimer: 3.2,
    idlePauseTimer: 2.5,
    hasPhoneProp: true,
  };
  const preempted = manager.preempt(pedState);
  assert.equal(preempted, true);
  assert.equal(pedState.idleActivity, 'none');
  assert.equal(pedState.idleTimer, 0);
  assert.equal(pedState.hasPhoneProp, false);
});

test('vehicle RPM syncs gear shifts, triggers exhaust backfire, and triggers damage crunch/stall on shift or hard brake', () => {
  const upshiftBackfire = evaluateVehicleGearAndRpm({
    speedMs: 24,
    maxSpeedMs: 42,
    gears: 6,
    prevGear: 2,
    prevThrottle: true,
    throttle: true,
    brake: false,
    handbrake: false,
    nitroActive: true,
    stalled: false,
    isBoat: false,
  });
  assert.ok(upshiftBackfire.gear >= 3);
  assert.equal(upshiftBackfire.upshifted, true);
  assert.equal(upshiftBackfire.isHighSpeedShift, true);
  assert.equal(upshiftBackfire.backfireTriggered, true);
  assert.ok(upshiftBackfire.backfireIntensity >= 0.4);

  const liftOffBackfire = evaluateVehicleGearAndRpm({
    speedMs: 31,
    maxSpeedMs: 48,
    gears: 6,
    prevGear: 4,
    prevThrottle: true,
    throttle: false,
    brake: false,
    handbrake: false,
    nitroActive: false,
    stalled: false,
    isBoat: false,
  });
  assert.ok(liftOffBackfire.rpm >= 0.56);
  assert.equal(liftOffBackfire.backfireTriggered, true);

  // Undamaged car does not trigger metallic crunch or engine stall
  const healthyCar = evaluateShiftOrBrakeDamageAudio({
    isHighSpeedShift: true,
    isHardBrake: true,
    damage: 0.08,
    speedRatio: 0.72,
    kind: 'sports',
    randomRollCrunch: 0.01,
    randomRollStall: 0.01,
  });
  assert.equal(healthyCar.triggerMetallicCrunch, false);
  assert.equal(healthyCar.triggerEngineStall, false);

  // Heavily damaged car triggers metallic crunch and engine stall when rolls succeed
  const damagedCar = evaluateShiftOrBrakeDamageAudio({
    isHighSpeedShift: true,
    isHardBrake: true,
    damage: 0.78,
    speedRatio: 0.68,
    kind: 'sedan',
    randomRollCrunch: 0.05,
    randomRollStall: 0.05,
  });
  assert.equal(damagedCar.triggerMetallicCrunch, true);
  assert.ok(damagedCar.crunchStrength > 0.6);
  assert.equal(damagedCar.triggerEngineStall, true);
  assert.ok(damagedCar.stallDurationSec >= 1.5);
});

test('multi-gear transmission models upshift RPM drop, downshift rev-match/engine brake, and manual mode', () => {
  const upshift = evaluateVehicleGearAndRpm({
    speedMs: 18,
    maxSpeedMs: 48,
    gears: 6,
    prevGear: 2,
    prevThrottle: true,
    throttle: true,
    brake: false,
    handbrake: false,
    nitroActive: false,
    stalled: false,
    isBoat: false,
  });
  assert.equal(upshift.upshifted, true);
  assert.equal(upshift.shiftType, 'upshift');
  assert.ok(upshift.rpm < 0.78, 'upshift should drop RPM cleanly into next gear powerband');
  assert.ok(upshift.torqueMult < 0.5, 'clutch shift cut briefly reduces torque during upshift');

  const downshift = evaluateVehicleGearAndRpm({
    speedMs: 14,
    maxSpeedMs: 48,
    gears: 6,
    prevGear: 4,
    prevThrottle: false,
    throttle: false,
    brake: true,
    handbrake: false,
    nitroActive: false,
    stalled: false,
    isBoat: false,
  });
  assert.equal(downshift.downshifted, true);
  assert.equal(downshift.shiftType, 'downshift');
  assert.ok(downshift.rpm > 0.5, 'downshift rev-match blips RPM upward');
  assert.ok(downshift.engineBrakeMult >= 1.0, 'coasting in lower gear provides engine braking');

  const manualHold = evaluateVehicleGearAndRpm({
    speedMs: 5,
    maxSpeedMs: 48,
    gears: 6,
    prevGear: 4,
    prevThrottle: true,
    throttle: true,
    brake: false,
    handbrake: false,
    nitroActive: false,
    stalled: false,
    isBoat: false,
    transmissionMode: 'manual',
    manualGear: 4,
  });
  assert.equal(manualHold.gear, 4, 'manual transmission holds requested gear');
  assert.ok(manualHold.torqueMult < 0.7, 'lugging at low speed in high manual gear reduces torque');
});

test('interactive mission tasks require hold/action completion and build multi-shot cutscene presets', () => {
  const freightPickup = resolveMissionTaskConfig('freight_haul', 'pickup');
  assert.equal(freightPickup.kind, 'cargo_load');
  assert.ok(freightPickup.durationSec >= 1.5);

  const smugglerCfg = resolveMissionTaskConfig('salt_smuggler', 'main');
  assert.equal(smugglerCfg.kind, 'decrypt_signal');
  assert.equal(smugglerCfg.triggerPoliceAmbush, true);

  const movingEval = evaluateMissionHoldTask({
    kind: 'cargo_load',
    inZone: true,
    speedMs: 14,
    holdingAction: true,
    currentProgress: 0.2,
    durationSec: 2.0,
    dt: 0.5,
  });
  assert.equal(movingEval.speedTooHigh, true);
  assert.equal(movingEval.completed, false);
  assert.equal(movingEval.progress, 0.2);

  const parkedEval = evaluateMissionHoldTask({
    kind: 'cargo_load',
    inZone: true,
    speedMs: 0.5,
    holdingAction: true,
    currentProgress: 0.8,
    durationSec: 2.0,
    dt: 0.5,
  });
  assert.equal(parkedEval.speedTooHigh, false);
  assert.equal(parkedEval.completed, true);

  const cutscene = buildMissionCutscenePreset('mission_start', {
    title: '測試差事',
    targetX: -120,
    targetZ: 45,
  });
  assert.ok(cutscene.shots.length >= 2);
  assert.ok(cutscene.durationSec >= 3.0);
});

test('engine braking applies stronger deceleration in lower gears and downshifts, and startup envelope drives crank-flare-idle vibration', () => {
  const lowGearCoast = evaluateVehicleGearAndRpm({
    speedMs: 14,
    maxSpeedMs: 48,
    gears: 6,
    prevGear: 2,
    prevThrottle: false,
    throttle: false,
    brake: false,
    handbrake: false,
    nitroActive: false,
    stalled: false,
    isBoat: false,
    transmissionMode: 'manual',
    manualGear: 2,
  });
  const highGearCoast = evaluateVehicleGearAndRpm({
    speedMs: 14,
    maxSpeedMs: 48,
    gears: 6,
    prevGear: 5,
    prevThrottle: false,
    throttle: false,
    brake: false,
    handbrake: false,
    nitroActive: false,
    stalled: false,
    isBoat: false,
    transmissionMode: 'manual',
    manualGear: 5,
  });
  assert.ok(
    lowGearCoast.engineBrakeDecelMs2 > highGearCoast.engineBrakeDecelMs2,
    'lower gear compression must produce stronger engine braking resistance than higher gear'
  );

  const activeDownshiftBrake = evaluateVehicleGearAndRpm({
    speedMs: 18,
    maxSpeedMs: 48,
    gears: 6,
    prevGear: 4,
    prevThrottle: false,
    throttle: false,
    brake: false,
    handbrake: false,
    nitroActive: false,
    stalled: false,
    isBoat: false,
    transmissionMode: 'manual',
    manualGear: 3,
  });
  assert.equal(activeDownshiftBrake.downshifted, true);
  assert.ok(activeDownshiftBrake.engineBrakeDecelMs2 > 4.0);
  assert.ok(activeDownshiftBrake.shiftPitchImpulse > 0.01);

  const crank = evaluateEngineStartupEnvelope(0.18, ENGINE_STARTUP_DURATION_SEC);
  assert.equal(crank.active, true);
  assert.equal(crank.phase, 'crank');
  assert.equal(crank.cranking, true);
  assert.ok(crank.vibrationIntensity >= 0.6);

  const flare = evaluateEngineStartupEnvelope(ENGINE_STARTUP_DURATION_SEC * 0.56, ENGINE_STARTUP_DURATION_SEC);
  assert.equal(flare.active, true);
  assert.equal(flare.phase, 'flare');
  assert.ok(flare.rpm >= 0.5);
  assert.ok(flare.vibrationIntensity >= 0.65);

  const idle = evaluateEngineStartupEnvelope(ENGINE_STARTUP_DURATION_SEC + 0.1, ENGINE_STARTUP_DURATION_SEC);
  assert.equal(idle.active, false);
  assert.equal(idle.phase, 'idle');
  assert.equal(idle.vibrationIntensity, 0);
});

test('diverse traffic spawn selector mixes sedans, taxis, scooters, SUVs, pickups, and sports cars while keeping scooters off Hwy 61', () => {
  const urbanKinds = new Set<string>();
  const urbanArchetypes = new Set<string>();
  for (let i = 0; i < 96; i++) {
    const spec = selectDiverseTrafficSpawnSpec(i, false);
    urbanKinds.add(spec.kind);
    urbanArchetypes.add(spec.archetypeId);
  }
  assert.deepEqual(
    urbanKinds,
    new Set(['sedan', 'scooter', 'suv', 'pickup', 'sports']),
    'urban traffic should contain all 5 road vehicle categories'
  );
  assert.ok(urbanArchetypes.has('taiwan_taxi'), 'urban traffic should include Taiwan yellow taxis');
  assert.ok(urbanArchetypes.has('delivery_scooter'), 'urban traffic should include delivery scooters');
  assert.ok(urbanArchetypes.has('harbor_freight_pickup'), 'urban traffic should include harbor freight pickups');

  for (let i = 0; i < 48; i++) {
    const hwySpec = selectDiverseTrafficSpawnSpec(i, true);
    assert.notEqual(hwySpec.kind, 'scooter', 'Highway 61 expressway must not spawn scooters');
    assert.ok(hwySpec.cruiseSpeedMs >= 22, 'Highway 61 vehicles should cruise at expressway speeds');
  }
});

test('safe traffic respawn placement avoids overlapping occupied vehicles and maintains player clearance', () => {
  const occupied = [
    { x: 1052.4, z: -180, laneCoord: 1052.4, axis: 'z' as const },
    { x: 1052.4, z: 210, laneCoord: 1052.4, axis: 'z' as const },
  ];
  const slot = findSafeTrafficRespawnAlongCoord({
    axis: 'z',
    dir: 1,
    laneCoord: 1052.4,
    routeMin: -1200,
    routeMax: 1200,
    playerAlong: 0,
    vehicleId: 14,
    occupied,
  });
  assert.ok(slot !== null, 'should find an open respawn slot');
  assert.ok(Math.abs(slot!) >= 95, 'respawn slot must stay clear of player proximity');
  for (const occ of occupied) {
    assert.ok(Math.abs(slot! - occ.z) >= 22, 'respawn slot must stay >=22m away from occupied cars');
  }
});

test('traffic obstacle-avoidance AI swerves around stationary lane obstructions, returns to lane when clear, and brakes when boxed in or yielding to pedestrians', () => {
  // 4-lane road inner lane (1052.4 around baseRoute 1056): obstacle blocking right ahead -> swerve +3.4m to outer lane
  const bypassRes = evaluateTrafficVehicleAi({
    x: 1052.4,
    z: 0,
    speed: 14,
    cruiseSpeed: 15,
    radius: 2.3,
    aiAxis: 'z',
    aiDir: 1,
    aiBaseRoute: 1056,
    aiLaneCoord: 1052.4,
    currentLaneOffset: 0,
    lanes: 4,
    isScooter: false,
    signalSpeedLimit: 15,
    obstacles: [
      { x: 1052.4, z: 14, radius: 2.3, speedMs: 0, isStaticObstacle: true },
    ],
    dt: 0.05,
  });
  assert.equal(bypassRes.avoidingObstacle, true);
  assert.ok(bypassRes.targetLaneOffset > 2.5, 'inner-lane car should swerve toward open outer lane');
  assert.ok(bypassRes.nextLaneOffset > 0, 'lateral offset should smoothly advance toward bypass lane');

  // If adjacent lane is also blocked, do not swerve blindly — decelerate smoothly and illuminate brake lights
  const boxedInRes = evaluateTrafficVehicleAi({
    x: 1052.4,
    z: 0,
    speed: 12,
    cruiseSpeed: 15,
    radius: 2.3,
    aiAxis: 'z',
    aiDir: 1,
    aiBaseRoute: 1056,
    aiLaneCoord: 1052.4,
    currentLaneOffset: 0,
    lanes: 4,
    isScooter: false,
    signalSpeedLimit: 15,
    obstacles: [
      { x: 1052.4, z: 7, radius: 2.3, speedMs: 0, isStaticObstacle: true },
      { x: 1049.0, z: 8, radius: 2.3, speedMs: 0, isStaticObstacle: true },
    ],
    dt: 0.05,
  });
  assert.equal(boxedInRes.targetLaneOffset, 0);
  assert.ok(boxedInRes.targetSpeed < 4, 'boxed-in traffic should slow/stop cleanly');
  assert.equal(boxedInRes.braking, true);

  // Pedestrian crossing ahead: stop completely without swerving at pedestrians
  const pedRes = evaluateTrafficVehicleAi({
    x: -68 - 3.2,
    z: 0,
    speed: 10,
    cruiseSpeed: 14,
    radius: 2.2,
    aiAxis: 'z',
    aiDir: 1,
    aiBaseRoute: -68,
    aiLaneCoord: -68 - 3.2,
    currentLaneOffset: 0,
    lanes: 2,
    isScooter: false,
    signalSpeedLimit: 14,
    obstacles: [
      { x: -68 - 3.2, z: 4.5, radius: 0.65, speedMs: 1.2, isStaticObstacle: false, isPedestrian: true },
    ],
    dt: 0.05,
  });
  assert.equal(pedRes.targetSpeed, 0);
  assert.equal(pedRes.braking, true);
});

test('UpdateLogModal seen-state storage helpers persist viewed version and cover required technical pillars', () => {
  const mem = new Map<string, string>();
  const mockStorage: MinimalStorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };

  assert.equal(hasSeenUpdateLog(LATEST_UPDATE_LOG_VERSION, mockStorage), false);
  assert.equal(markUpdateLogSeen(LATEST_UPDATE_LOG_VERSION, mockStorage), true);
  assert.equal(hasSeenUpdateLog(LATEST_UPDATE_LOG_VERSION, mockStorage), true);
  assert.equal(hasSeenUpdateLog('v99.0', mockStorage), false, 'future versions should appear unread again');

  clearUpdateLogSeen(mockStorage);
  assert.equal(hasSeenUpdateLog(LATEST_UPDATE_LOG_VERSION, mockStorage), false);

  const sectionIds = new Set(LATEST_UPDATE_LOG_HIGHLIGHTS.map((s) => s.id));
  assert.deepEqual(sectionIds, new Set(['physics', 'cockpit', 'traffic', 'graphics']));
});

test('OBB collision only triggers when real vehicle bodies touch and computes MTV separation', () => {
  const sedanExt = getVehicleHalfExtents('sedan');
  assert.ok(sedanExt.halfW < 1.1 && sedanExt.halfL > 2.0);

  // Two parallel sedans 2.2m apart side-by-side: spherical radius (2.45+2.45=4.9m) would false-trigger,
  // but OBB width is ~1.92m so 2.2m apart does NOT touch!
  const sideBySide = checkVehicleObbOverlap(0, 0, 0, sedanExt.halfW, sedanExt.halfL, 2.2, 0, 0, sedanExt.halfW, sedanExt.halfL);
  assert.equal(sideBySide.hit, false);

  // Actual body overlap (1.6m side-by-side) triggers hit with lateral MTV normal
  const touchingSide = checkVehicleObbOverlap(0, 0, 0, sedanExt.halfW, sedanExt.halfL, 1.6, 0, 0, sedanExt.halfW, sedanExt.halfL);
  assert.equal(touchingSide.hit, true);
  assert.ok(touchingSide.overlap > 0.2 && touchingSide.overlap < 0.6);
  assert.ok(Math.abs(touchingSide.nx) > 0.9);

  // Vehicle OBB vs building AABB near wall corner without touching vs touching bumper
  const clearCorner = checkVehicleObbVsAabb(0, 0, 0, sedanExt.halfW, sedanExt.halfL, 1.2, 2.8, 0.25, 0.25);
  assert.equal(clearCorner, false);
  const bumperTouch = checkVehicleObbVsAabb(0, 0, 0, sedanExt.halfW, sedanExt.halfL, 0.5, 2.3, 0.5, 0.5);
  assert.equal(bumperTouch, true);
});

test('realistic gear shifting smoothly blends clutch RPM during upshift and downshift', () => {
  const upshiftStart = evaluateVehicleGearAndRpm({
    speedMs: 14.5,
    maxSpeedMs: 56,
    gears: 6,
    prevGear: 1,
    prevThrottle: true,
    throttle: true,
    brake: false,
    handbrake: false,
    nitroActive: false,
    stalled: false,
    transmissionMode: 'auto',
    shiftTimer: 0,
    prevRpm: 0.92,
  });
  assert.equal(upshiftStart.gear, 2);
  assert.equal(upshiftStart.upshifted, true);
  assert.equal(upshiftStart.isShifting, true);
  assert.ok(upshiftStart.rpm > 0.35 && upshiftStart.rpm < 0.82);

  const clutchBlend = evaluateVehicleGearAndRpm({
    speedMs: 14.8,
    maxSpeedMs: 56,
    gears: 6,
    prevGear: 2,
    prevThrottle: true,
    throttle: true,
    brake: false,
    handbrake: false,
    nitroActive: false,
    stalled: false,
    transmissionMode: 'auto',
    shiftTimer: 0.12,
    prevRpm: 0.86,
  });
  assert.equal(clutchBlend.gear, 2);
  assert.equal(clutchBlend.isShifting, true);
  assert.ok(clutchBlend.rpm > 0.55 && clutchBlend.rpm < 0.86);
});

test('24-minute time-of-day cycle smoothly shifts skybox and lighting across 24 game hours', () => {
  assert.equal(GAME_DAY_MINUTES, 24);
  assert.ok(Math.abs(24 * 60 * DAY_HOURS_PER_SEC - 24) < 1e-9);
  assert.equal(formatTimePhaseLabel(12.5), '嘉義海風正午');
  assert.equal(formatTimePhaseLabel(18.0), '布袋黃金夕陽');
  assert.equal(formatTimePhaseLabel(23.0), '港灣霓虹夜色');

  const frame = createSkyFrame();
  const clearLevels = { cloud: 0, rain: 0, storm: 0, haze: 0, wetness: 0 };

  sampleSky(frame, 12.5, clearLevels, 0);
  const noonSun = frame.sunIntensity;
  const noonStars = frame.starIntensity;
  const noonZenithB = frame.skyZenith.b;
  assert.ok(noonSun > 1.8 && noonStars === 0);

  sampleSky(frame, 0.5, clearLevels, 0);
  const nightSun = frame.sunIntensity;
  const nightStars = frame.starIntensity;
  const nightZenithB = frame.skyZenith.b;
  assert.ok(nightSun < noonSun);
  assert.ok(nightStars > 0.8);
  assert.ok(nightZenithB < noonZenithB);

  // Continuous interpolation check across full 24h cycle (no NaNs or sudden zero drops)
  for (let h = 0; h <= 24; h += 0.25) {
    sampleSky(frame, h, clearLevels, 0);
    assert.ok(Number.isFinite(frame.sunIntensity) && frame.sunIntensity > 0);
    assert.ok(Number.isFinite(frame.hemiIntensity) && frame.hemiIntensity > 0);
    assert.ok(Number.isFinite(frame.exposureScale) && frame.exposureScale > 0.5);
    assert.ok(Number.isFinite(frame.skyZenith.r) && Number.isFinite(frame.skyHorizon.g));
  }
});

test('FrameProfiler records chronological frameHistory including performance dips', () => {
  const profiler = new FrameProfiler();
  for (let i = 0; i < 75; i++) {
    const isSpike = i === 70;
    const fMs = isSpike ? 38.4 : 12.2 + (i % 3);
    const uMs = isSpike ? 14.5 : 3.4;
    const rMs = isSpike ? 23.9 : 8.8;
    profiler.recordFrame(fMs, uMs, rMs, 1.1, 0.9, 0.4, 0.2);
  }
  const snap = profiler.computeSnapshot(120, 48000, 310, 64);
  assert.equal(snap.frameHistory.length, 60);
  assert.equal(snap.frameHistory[0].sampleIndex, 16);
  assert.equal(snap.frameHistory[59].sampleIndex, 75);
  const spikeSample = snap.frameHistory.find((s) => s.sampleIndex === 71);
  assert.ok(spikeSample);
  assert.equal(spikeSample.frameMs, 38.4);
  assert.equal(spikeSample.updateMs, 14.5);
  assert.equal(spikeSample.renderMs, 23.9);
  assert.ok(snap.p95FrameMs >= 14.0);
});



