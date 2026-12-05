export type PlatformMode = 'desktop' | 'tablet' | 'mobile';

export type TimeOfDay = 'sunset' | 'noon' | 'night';

export type WeatherState = 'clear' | 'overcast' | 'thunderstorm' | 'haze';

export type WheelRimStyle = 'classic_5spoke' | 'mesh_10spoke' | 'deep_dish' | 'aero_turbine';

export type SpoilerStyle = 'none' | 'lip' | 'gt_wing';

export type PaintFinish = 'gloss' | 'metallic' | 'matte';

export type HornStyle = 'standard' | 'dual_tone' | 'air_horn' | 'sport';

export interface VehicleWorkshopState {
  vehicleId: number | null;
  vehicleName: string;
  vehicleKind: VehicleKind | null;
  paintHex: number;
  paintFinish: PaintFinish;
  rimStyle: WheelRimStyle;
  rimColorHex: number;
  spoilerStyle: SpoilerStyle;
  neonColorHex: number | null;
  hornStyle: HornStyle;
  accelLevel: number;
  topSpeedLevel: number;
  handlingLevel: number;
  nitroLevel: number;
  maxUpgradeLevel: number;
  baseAccel: number;
  baseMaxSpeedKmh: number;
  effectiveAccel: number;
  effectiveMaxSpeedKmh: number;
  effectiveTurnSpeed: number;
}

export type GamePhase = 'title' | 'intro' | 'playing' | 'paused' | 'wasted';

export type CameraMode = 'chase' | 'cockpit' | 'hood' | 'cinematic';

export type TransmissionMode = 'auto' | 'manual';

export type VehicleKind = 'sports' | 'sedan' | 'suv' | 'pickup' | 'police' | 'scooter' | 'boat';

export type ProtagonistId = 'ahhai' | 'xiaolan';

export type RadioStationId = 'auto' | 'chill' | 'synthwave' | 'folk' | 'hiphop' | 'off';

export type PlayerToolId = 'unarmed' | 'flashlight' | 'camera' | 'lockpick_kit' | 'oyster_meal';

export type WastedReason = 'wasted' | 'busted';

export interface RemotePlayerHud {
  id: string;
  name: string;
  protagonist: ProtagonistId;
  x: number;
  z: number;
  district: string;
  inVehicle: boolean;
  vehicleName?: string;
}

export interface MpChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface LandmarkDef {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  color: string;
}

export interface SchoolCampusDef {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  kind: 'junior_high' | 'elementary';
  x: number;
  z: number;
  w: number;
  d: number;
  hasTrack: boolean;
  wallColor: number;
  roofColor: number;
  accentColor: string;
}

export interface MinimapBlip {
  x: number;
  z: number;
  /** 放大顯示（例如目前進行中的任務） */
  emphasis?: boolean;
  type: 'mission' | 'police' | 'officer' | 'package' | 'spray' | 'gas' | 'gunshop' | 'gps' | 'story' | 'school' | 'salt' | 'player' | 'boat' | 'salvage' | 'speedtrap';
  color: string;
  label?: string;
}

export interface GtaFeatureFlags {
  /** 1. 交通車流 AI、路口轉彎與玩家讓行 */
  trafficAi: boolean;
  /** 2. 行人斑馬線停等、逃跑與雨夜撐傘行為 */
  pedestrianLife: boolean;
  /** 3. 通緝等級、警車追逐、路障與直升機 */
  wantedPolice: boolean;
  /** 4. 可重複任務（外送、計程車載客、貨運） */
  missions: boolean;
  /** 5. 分級車輛手感、濕地打滑、傾側與車損 */
  vehicleHandling: boolean;
  /** 6. 引擎轉速、警笛都卜勒與區域環境空間音訊 */
  spatialAudio: boolean;
  /** 7. 夜間光暈、濕路面反射與雨天水花/鏡頭雨痕 */
  visualAtmosphere: boolean;
}

export interface FrameTimeSample {
  sampleIndex: number;
  frameMs: number;
  updateMs: number;
  renderMs: number;
  fps: number;
}

export interface PerfMetricsSnapshot {
  avgFps: number;
  low1PercentFps: number;
  p95FrameMs: number;
  updateMs: number;
  renderMs: number;
  trafficMs: number;
  pedsMs: number;
  streamerMs: number;
  particlesMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  frameHistory: FrameTimeSample[];
}

export interface MissionState {
  active: boolean;
  id:
    | 'oyster_express'
    | 'salt_smuggler'
    | 'high_heel_stunt'
    | 'haomeili_express'
    | 'campus_courier'
    | 'beimen_salt_run'
    | 'puppet_delivery'
    | 'sea_patrol'
    | 'dongshi_heist'
    | 'thsr_intercept'
    | 'alishan_convoy'
    | 'delivery_loop'
    | 'taxi_fare'
    | 'freight_haul'
    | null;
  title: string;
  objective: string;
  timeLeft: number;
  targetX: number;
  targetZ: number;
  progress: number;
  total: number;
  /** 可重複任務階段：接取或送達 */
  missionStage?: 'pickup' | 'dropoff';
}

export type MissionTaskKind =
  | 'waypoint'
  | 'cargo_load'
  | 'cargo_unload'
  | 'honk_signal'
  | 'photo_evidence'
  | 'decrypt_signal';

export interface MissionTaskHudState {
  active: boolean;
  kind: MissionTaskKind;
  prompt: string;
  progress: number;
  inZone: boolean;
  holdKeyLabel: string;
}

export interface MissionCutsceneState {
  active: boolean;
  badge: string;
  title: string;
  speaker: string;
  subtitle: string;
  accentColor: string;
  shotIndex: number;
  totalShots: number;
  progress: number;
}

export interface StoryDialogue {
  speaker: string;
  role: string;
  accentColor: string;
  line: string;
  /** 依天氣替換的台詞；沒有對應天氣時退回 line */
  weatherLines?: Partial<Record<WeatherState, string>>;
}

export interface StoryState {
  chapter: number;
  totalChapters: number;
  chapterTitle: string;
  objective: string;
  targetX: number;
  targetZ: number;
  completed: boolean;
  activeDialogue: StoryDialogue | null;
}

export interface IntroState {
  shotIndex: number;
  progress: number;
  captionTitle: string;
  captionSubtitle: string;
}

export interface LockpickState {
  active: boolean;
  vehicleId: number | null;
  vehicleName: string;
  difficulty: number;
  currentPin: number;
  pinsUnlocked: boolean[];
  cursorPos: number;
  targetCenter: number;
  targetWidth: number;
  tension: number;
  lastFeedback: 'none' | 'hit' | 'miss';
}

export type AaaQualityPreset = 'standard' | 'high' | 'ultra';

export type AaaPrefabCategory = 'harbor' | 'coastal' | 'neon' | 'vessel' | 'aviation';

export interface AaaPrefabCatalogItem {
  id: string;
  name: string;
  subtitle: string;
  category: AaaPrefabCategory;
  showcaseX: number;
  showcaseZ: number;
}

export interface LoadedCustomModelSummary {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  triangleCount: number;
  animationCount: number;
  activeClipName: string | null;
}

export interface AaaStreamingStats {
  preset: AaaQualityPreset;
  activeChunks: number;
  totalChunks: number;
  mountedProps: number;
  lodHighCount: number;
  lodMidCount: number;
  customModelsCount: number;
  gpuGeometries: number;
  gpuTextures: number;
  gpuTriangles: number;
  shadowDynamicCount: number;
  shadowBakedCount: number;
  ssaoTier: 'high' | 'medium' | 'low' | 'off';
  ssaoEnabled: boolean;
  compressedCodec: 'astc' | 'etc2' | 's3tc' | 'none';
  compressedTexturesCount: number;
  vramSavedMb: number;
}

export type WeaponId = 'none' | 'pistol' | 'shotgun' | 'smg';

export interface WeaponInventoryState {
  activeWeapon: WeaponId;
  ownedWeapons: WeaponId[];
  ammo: {
    pistol: number;
    shotgun: number;
    smg: number;
  };
}

export interface EngineLoadingState {
  ready: boolean;
  progress: number;
  stage: string;
}

export type PoliceSearchMode = 'idle' | 'pursuing' | 'searching' | 'evading';

export interface PoliceAlertState {
  mode: PoliceSearchMode;
  threat: number;
  inSight: boolean;
  activeUnits: number;
  cooldownRatio: number;
  lastKnownX: number;
  lastKnownZ: number;
}

export type DrivingSurfaceKind = 'asphalt' | 'gravel' | 'sand' | 'water';

export interface HudSnapshot {
  loading: EngineLoadingState;
  phase: GamePhase;
  wastedReason: WastedReason;
  platform: PlatformMode;
  timeOfDay: TimeOfDay;
  worldHour: number;
  autoTimeCycle: boolean;
  timeCycleSpeed: number;
  timePhaseLabel: string;
  weather: WeatherState;
  weatherLabel: string;
  weatherNextLabel?: string | null;
  weatherTransitioning?: boolean;
  roadWetness: number;
  tireGrip: number;
  surfaceType: DrivingSurfaceKind;
  tireSlipIntensity: number;
  counterSteerActive: boolean;
  counterSteerIntensity: number;
  counterSteerCompensation: number;
  driftAngleDeg: number;
  renderScale: number;
  cameraMode: CameraMode;
  protagonist: ProtagonistId;
  protagonistName: string;
  skyZoomActive: boolean;
  bloomEnabled: boolean;
  activeTool: PlayerToolId;
  weapons: WeaponInventoryState;
  flashlightOn: boolean;
  radioStation: RadioStationId;
  radioLabel: string;
  cash: number;
  health: number;
  armor: number;
  hitFlash: number;
  wantedLevel: number;
  wantedCooldown: number;
  policeAlert: PoliceAlertState;
  inVehicle: boolean;
  vehicleName: string;
  vehicleKind: VehicleKind | null;
  vehicleDamage: number;
  speedKmh: number;
  engineRpm: number;
  currentGear: number;
  gearMaxSpeedKmh?: number;
  revLimiterActive?: boolean;
  transmissionMode: TransmissionMode;
  isShifting: boolean;
  throttleInput: boolean;
  brakeInput: boolean;
  engineStalled: boolean;
  nitro: number;
  district: string;
  bgmLabel: string;
  bgmEnabled: boolean;
  nearVehiclePrompt: string | null;
  nearActionPrompt: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  camYaw: number;
  packagesFound: number;
  packagesTotal: number;
  salvageFound: number;
  salvageTotal: number;
  speedTrapsCleared: number;
  saltBags: number;
  saltDryingActive: boolean;
  saltDryingProgress: number;
  saltDryingSecondsLeft: number;
  mission: MissionState;
  missionTask: MissionTaskHudState | null;
  missionCutscene: MissionCutsceneState | null;
  story: StoryState;
  intro: IntroState;
  lockpick: LockpickState;
  workshop: VehicleWorkshopState;
  gpsTarget: { x: number; z: number; name: string } | null;
  blips: MinimapBlip[];
  toastMessage: string | null;
  isMuted: boolean;
  fps: number;
  gtaFlags: GtaFeatureFlags;
  perfMetrics: PerfMetricsSnapshot;
  rainScreenIntensity: number;
  mpConnected: boolean;
  mpConnecting: boolean;
  mpClientId: string;
  mpRoom: string;
  mpPlayerName: string;
  mpPlayers: RemotePlayerHud[];
  mpChat: MpChatMessage[];
  hasLocalSave: boolean;
  lastSavedAt: number | null;
  saveSlots: SaveSlotSummary[];
  cloudUser: CloudUserSummary | null;
  cloudSyncing: boolean;
  aaaStats: AaaStreamingStats;
  aaaShowcaseCatalog: AaaPrefabCatalogItem[];
  customModels: LoadedCustomModelSummary[];
}

export interface MobileInputState {
  steerX: number;
  moveY: number;
  throttle: boolean;
  brake: boolean;
  handbrake: boolean;
  nitro: boolean;
  jump: boolean;
  fire?: boolean;
}

export type SaveSlotId = 'autosave' | 'slot_1' | 'slot_2';

export interface SavedVehicleState {
  id: number;
  colorHex: number;
  paintFinish?: PaintFinish;
  rimStyle: WheelRimStyle;
  rimColorHex: number;
  spoilerStyle?: SpoilerStyle;
  neonColorHex?: number | null;
  hornStyle?: HornStyle;
  accelLevel: number;
  topSpeedLevel: number;
  handlingLevel?: number;
  nitroLevel?: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  glassHp: number;
  unlocked: boolean;
}

export interface BudaiSavePayload {
  version: 1;
  platform: PlatformMode;
  bloomEnabled: boolean;
  timeOfDay: TimeOfDay;
  worldHour: number;
  weather: WeatherState;
  activeProtagonist: ProtagonistId;
  ahhaiPos: { x: number; y: number; z: number; yaw: number };
  xiaolanPos: { x: number; y: number; z: number; yaw: number };
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  cash: number;
  health: number;
  armor: number;
  nitro: number;
  saltBags: number;
  storyChapterIndex: number;
  storyCompleted: boolean;
  activeTool: PlayerToolId;
  flashlightOn: boolean;
  radioStation: RadioStationId;
  lastDrivenVehicleId: number | null;
  inVehicle: boolean;
  gpsTarget: { x: number; z: number; name: string } | null;
  collectedPackages: number[];
  collectedSalvages: number[];
  clearedSpeedTraps: number[];
  vehicles: SavedVehicleState[];
}

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  slotLabel: string;
  protagonist: ProtagonistId;
  district: string;
  storyChapter: number;
  cash: number;
  packagesFound: number;
  salvageFound: number;
  savedAtMs: number;
  source: 'local' | 'cloud' | 'synced';
  payload: BudaiSavePayload;
}

export interface CloudUserSummary {
  uid: string;
  displayName: string;
  emailVerified: boolean;
}

