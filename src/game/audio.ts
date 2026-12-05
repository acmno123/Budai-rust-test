// Procedural Web Audio synthesizer + Zone-Based BGM Scheduler for Budai Coast

import { HornStyle, RadioStationId } from '../types/game';
import {
  BUDAI_SPATIAL_AUDIO_EMITTERS,
  SpatialEmitterDef,
  computeHarborSpatialMix,
} from './gtaSystems';

export type EngineSoundProfileId =
  | 'gltf_gt_v8'
  | 'gltf_apex_v10'
  | 'sports'
  | 'toyota_altis'
  | 'toyota_camry'
  | 'nissan_sentra'
  | 'nissan_teana'
  | 'nissan_tiida'
  | 'suv'
  | 'pickup'
  | 'police'
  | 'scooter'
  | 'boat'
  | 'sedan';

interface EngineSynthSpec {
  wave1: OscillatorType;
  wave2: OscillatorType;
  baseHz: number;
  maxHz: number;
  harmRatio: number;
  gears: number;
  filterBase: number;
  filterGain: number;
  q: number;
  vol: number;
  rumbleVol: number;
}

const ENGINE_PROFILES: Record<EngineSoundProfileId, EngineSynthSpec> = {
  gltf_gt_v8: { wave1: 'sawtooth', wave2: 'triangle', baseHz: 41, maxHz: 154, harmRatio: 1.5, gears: 6, filterBase: 215, filterGain: 1080, q: 1.45, vol: 0.135, rumbleVol: 0.082 },
  gltf_apex_v10: { wave1: 'sawtooth', wave2: 'sawtooth', baseHz: 54, maxHz: 196, harmRatio: 1.5, gears: 7, filterBase: 268, filterGain: 1320, q: 1.55, vol: 0.138, rumbleVol: 0.068 },
  sports: { wave1: 'sawtooth', wave2: 'triangle', baseHz: 48, maxHz: 158, harmRatio: 1.5, gears: 6, filterBase: 240, filterGain: 980, q: 1.25, vol: 0.115, rumbleVol: 0.055 },
  toyota_altis: { wave1: 'triangle', wave2: 'sine', baseHz: 38, maxHz: 102, harmRatio: 2.0, gears: 4, filterBase: 190, filterGain: 480, q: 0.85, vol: 0.09, rumbleVol: 0.032 },
  toyota_camry: { wave1: 'triangle', wave2: 'sawtooth', baseHz: 36, maxHz: 108, harmRatio: 1.5, gears: 5, filterBase: 195, filterGain: 520, q: 0.9, vol: 0.095, rumbleVol: 0.036 },
  nissan_sentra: { wave1: 'triangle', wave2: 'sine', baseHz: 40, maxHz: 106, harmRatio: 2.0, gears: 4, filterBase: 185, filterGain: 500, q: 0.9, vol: 0.09, rumbleVol: 0.032 },
  nissan_teana: { wave1: 'sawtooth', wave2: 'sine', baseHz: 34, maxHz: 104, harmRatio: 1.5, gears: 5, filterBase: 180, filterGain: 540, q: 0.95, vol: 0.1, rumbleVol: 0.04 },
  nissan_tiida: { wave1: 'triangle', wave2: 'triangle', baseHz: 42, maxHz: 112, harmRatio: 2.0, gears: 4, filterBase: 195, filterGain: 480, q: 0.85, vol: 0.088, rumbleVol: 0.03 },
  suv: { wave1: 'sawtooth', wave2: 'triangle', baseHz: 35, maxHz: 100, harmRatio: 1.5, gears: 5, filterBase: 170, filterGain: 560, q: 1.05, vol: 0.105, rumbleVol: 0.045 },
  pickup: { wave1: 'sawtooth', wave2: 'triangle', baseHz: 29, maxHz: 84, harmRatio: 1.333, gears: 5, filterBase: 155, filterGain: 460, q: 1.15, vol: 0.11, rumbleVol: 0.055 },
  police: { wave1: 'sawtooth', wave2: 'triangle', baseHz: 44, maxHz: 138, harmRatio: 1.5, gears: 5, filterBase: 220, filterGain: 820, q: 1.15, vol: 0.11, rumbleVol: 0.048 },
  scooter: { wave1: 'triangle', wave2: 'sine', baseHz: 56, maxHz: 134, harmRatio: 2.0, gears: 1, filterBase: 230, filterGain: 520, q: 0.95, vol: 0.088, rumbleVol: 0.035 },
  boat: { wave1: 'sawtooth', wave2: 'sine', baseHz: 32, maxHz: 88, harmRatio: 1.25, gears: 2, filterBase: 160, filterGain: 420, q: 0.85, vol: 0.1, rumbleVol: 0.05 },
  sedan: { wave1: 'triangle', wave2: 'sine', baseHz: 39, maxHz: 106, harmRatio: 1.5, gears: 4, filterBase: 185, filterGain: 510, q: 0.9, vol: 0.092, rumbleVol: 0.035 },
};

export function getEngineGearCount(profileId: EngineSoundProfileId): number {
  return ENGINE_PROFILES[profileId]?.gears ?? 4;
}

export interface SurfaceAudioMix {
  tarmacGain: number;
  tarmacHz: number;
  rumbleGain: number;
  rumbleHz: number;
  gritGain: number;
  gritHz: number;
  waterGain: number;
  waterHz: number;
}

/**
 * Computes road texture ambient gains & filter frequencies so asphalt yields crisp
 * high-frequency tire sizzle/roll while off-road gravel/sand cross-fades into
 * low-frequency chassis rumble and gritty pebble/sand texture.
 */
export function computeSurfaceAudioMix(
  surface: string | undefined,
  speedRatio: number,
  isBoat = false
): SurfaceAudioMix {
  const r = Math.max(0, Math.min(1.25, speedRatio));
  if (r <= 0.04) {
    return {
      tarmacGain: 0,
      tarmacHz: 1050,
      rumbleGain: 0,
      rumbleHz: 110,
      gritGain: 0,
      gritHz: 480,
      waterGain: 0,
      waterHz: 380,
    };
  }

  const speedCurve = Math.pow(Math.min(1.2, r), 0.85);
  const surf = isBoat || surface === 'water' ? 'water' : surface === 'sand' ? 'sand' : surface === 'gravel' ? 'gravel' : 'asphalt';

  if (surf === 'water') {
    return {
      tarmacGain: 0,
      tarmacHz: 1050,
      rumbleGain: speedCurve * 0.012,
      rumbleHz: 95 + r * 70,
      gritGain: 0,
      gritHz: 420,
      waterGain: speedCurve * 0.042,
      waterHz: 380 + r * 440,
    };
  }

  if (surf === 'gravel') {
    return {
      tarmacGain: speedCurve * 0.005,
      tarmacHz: 1120 + r * 900,
      rumbleGain: speedCurve * 0.046,
      rumbleHz: 112 + r * 92,
      gritGain: speedCurve * 0.042,
      gritHz: 580 + r * 460,
      waterGain: 0,
      waterHz: 380,
    };
  }

  if (surf === 'sand') {
    return {
      tarmacGain: speedCurve * 0.003,
      tarmacHz: 980 + r * 760,
      rumbleGain: speedCurve * 0.056,
      rumbleHz: 86 + r * 82,
      gritGain: speedCurve * 0.031,
      gritHz: 410 + r * 280,
      waterGain: 0,
      waterHz: 380,
    };
  }

  // Smooth tarmac / asphalt: high-frequency tire contact sizzle + very subtle cabin roll
  return {
    tarmacGain: speedCurve * 0.034,
    tarmacHz: 1180 + r * 1450,
    rumbleGain: speedCurve * 0.008,
    rumbleHz: 135 + r * 90,
    gritGain: 0,
    gritHz: 520,
    waterGain: 0,
    waterHz: 380,
  };
}

export interface MultiSampleEngineState {
  lowRate: number;
  midRate: number;
  highRate: number;
  lowWeight: number;
  midWeight: number;
  highWeight: number;
  limiterGate: number;
  limiterPitchBump: number;
  limiterFilterBoostHz: number;
  gearLoadFactor: number;
}

/**
 * Computes pitch-shifting playback rates and cross-fade weights across three engine sample bands
 * (low crank/thump, mid intake/exhaust bark, high upper-RPM scream) plus a distinct ~16 Hz
 * cyclic rev-limiter ignition-cut oscillation when revLimiterActive is true.
 */
export function computeMultiSampleEngineState(params: {
  rpm: number;
  currentGear: number;
  gears: number;
  speedRatio: number;
  baseHz: number;
  maxHz: number;
  throttleActive: boolean;
  revLimiterActive: boolean;
  stalled: boolean;
  nowSec: number;
}): MultiSampleEngineState {
  const rpm = Math.max(0.04, Math.min(1.4, params.rpm));
  const gears = Math.max(1, params.gears);
  const effectiveGear = Math.max(0, Math.min(gears, params.currentGear));
  // Higher gear adds load depth; 1st/2nd gear spins brighter and sharper
  const gearRatioNorm = gears > 1 ? Math.max(0, (effectiveGear - 1) / (gears - 1)) : 0;
  const gearLoadFactor = params.stalled ? 0.65 : 1.0 - gearRatioNorm * 0.14 + (params.throttleActive ? 0.06 : 0);

  // Cyclic ~16.2 Hz ignition/fuel-cut pulse when bouncing on the rev limiter
  let limiterGate = 1.0;
  let limiterPitchBump = 0;
  let limiterFilterBoostHz = 0;
  if (params.revLimiterActive && !params.stalled) {
    const phase = (params.nowSec * 16.2) % 1;
    const isCut = phase > 0.52;
    limiterGate = isCut ? 0.24 : 1.18;
    limiterPitchBump = isCut ? -0.11 : 0.14;
    limiterFilterBoostHz = isCut ? -160 : 540;
  }

  const targetHz = Math.max(
    24,
    params.baseHz + rpm * (params.maxHz - params.baseHz) * gearLoadFactor + limiterPitchBump * 36
  );

  // Sample buffers are synthesized at fundamental frequencies 55 Hz (low), 92 Hz (mid), 138 Hz (high)
  const clampRate = (v: number) => Math.max(0.42, Math.min(2.85, v));
  const lowRate = clampRate(targetHz / 55);
  const midRate = clampRate(targetHz / 92);
  const highRate = clampRate(targetHz / 138);

  // Smooth triangular crossfade weights across RPM bands
  const rpmNorm = Math.max(0, Math.min(1.15, (rpm - 0.08) / 0.92));
  const lowWeight = Math.max(0.08, 1 - Math.min(1, rpmNorm * 1.45));
  const midWeight = Math.max(0.12, 1 - Math.abs(rpmNorm - 0.48) * 1.75);
  const highWeight = Math.max(0, Math.min(1, (rpmNorm - 0.42) * 1.72)) * (params.throttleActive || params.revLimiterActive ? 1.12 : 0.78);

  return {
    lowRate,
    midRate,
    highRate,
    lowWeight,
    midWeight,
    highWeight,
    limiterGate,
    limiterPitchBump,
    limiterFilterBoostHz,
    gearLoadFactor,
  };
}

function createLoopingHarmonicBuffer(
  ctx: AudioContext,
  fundamentalHz: number,
  harmonics: number[],
  durationSec = 1.0
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  // Quantize frame count to an exact integer number of cycles for click-free looping
  const cycles = Math.max(1, Math.round(fundamentalHz * durationSec));
  const frameCount = Math.max(128, Math.round((cycles / fundamentalHz) * sampleRate));
  const exactFundamental = (cycles * sampleRate) / frameCount;
  const buf = ctx.createBuffer(1, frameCount, sampleRate);
  const data = buf.getChannelData(0);

  let peak = 0;
  for (let i = 0; i < frameCount; i++) {
    const t = i / sampleRate;
    let sum = 0;
    for (let h = 0; h < harmonics.length; h++) {
      const amp = harmonics[h];
      if (amp !== 0) {
        sum += amp * Math.sin(2 * Math.PI * exactFundamental * (h + 1) * t);
      }
    }
    data[i] = sum;
    const abs = Math.abs(sum);
    if (abs > peak) peak = abs;
  }
  const norm = peak > 0 ? 0.88 / peak : 1;
  for (let i = 0; i < frameCount; i++) {
    data[i] *= norm;
  }
  return buf;
}

export type BgmZone = 'harbor' | 'scenic' | 'temple' | 'campus' | 'highway' | 'town' | 'pursuit';

interface BgmThemeSpec {
  label: string;
  tempoMs: number;
  chords: number[][];
  arp: number[];
  wave: OscillatorType;
  bassWave: OscillatorType;
}

const BGM_THEMES: Record<BgmZone, BgmThemeSpec> = {
  harbor: {
    label: '布袋漁港海風 Chill-Hop',
    tempoMs: 420,
    chords: [
      [130.81, 164.81, 196.0],
      [110.0, 130.81, 164.81],
      [174.61, 220.0, 261.63],
      [146.83, 174.61, 220.0],
    ],
    arp: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 261.63],
    wave: 'triangle',
    bassWave: 'sine',
  },
  scenic: {
    label: '高跟鞋 & 好美濕地夕陽海韻',
    tempoMs: 480,
    chords: [
      [146.83, 174.61, 220.0],
      [196.0, 246.94, 293.66],
      [130.81, 164.81, 196.0],
      [164.81, 196.0, 246.94],
    ],
    arp: [392.0, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0, 329.63],
    wave: 'sine',
    bassWave: 'triangle',
  },
  temple: {
    label: '嘉應廟 · 建德宮 民俗絲竹韻',
    tempoMs: 460,
    chords: [
      [146.83, 220.0, 293.66],
      [130.81, 196.0, 261.63],
      [164.81, 246.94, 329.63],
      [146.83, 220.0, 261.63],
    ],
    // Traditional Taiwanese Pentatonic D-E-G-A-B-D
    arp: [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 440.0, 392.0],
    wave: 'sine',
    bassWave: 'sine',
  },
  campus: {
    label: '布袋校園 · 青春鐘聲輕奏',
    tempoMs: 390,
    chords: [
      [174.61, 220.0, 261.63],
      [196.0, 246.94, 293.66],
      [164.81, 196.0, 246.94],
      [130.81, 164.81, 220.0],
    ],
    arp: [523.25, 440.0, 392.0, 440.0, 523.25, 587.33, 523.25, 440.0],
    wave: 'sine',
    bassWave: 'triangle',
  },
  highway: {
    label: '台61西濱狂飆 Synthwave',
    tempoMs: 240,
    chords: [
      [110.0, 164.81, 220.0],
      [98.0, 146.83, 196.0],
      [87.31, 130.81, 174.61],
      [98.0, 146.83, 196.0],
    ],
    arp: [220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 220.0, 329.63],
    wave: 'sawtooth',
    bassWave: 'sawtooth',
  },
  town: {
    label: '布袋小鎮夜市 Groove',
    tempoMs: 340,
    chords: [
      [130.81, 196.0, 246.94],
      [146.83, 220.0, 261.63],
      [110.0, 164.81, 220.0],
      [196.0, 246.94, 293.66],
    ],
    arp: [329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 261.63, 392.0],
    wave: 'triangle',
    bassWave: 'triangle',
  },
  pursuit: {
    label: '警匪追逐！布袋夜間警戒',
    tempoMs: 195,
    chords: [
      [110.0, 155.56, 220.0],
      [116.54, 164.81, 233.08],
      [98.0, 146.83, 196.0],
      [103.83, 155.56, 207.65],
    ],
    arp: [440.0, 466.16, 440.0, 392.0, 440.0, 523.25, 466.16, 440.0],
    wave: 'sawtooth',
    bassWave: 'sawtooth',
  },
};

export const RADIO_STATION_LABELS: Record<RadioStationId, string> = {
  auto: '自動區域音軌',
  chill: 'FM 98.7 夕陽海岸 Chill',
  synthwave: 'FM 102.5 西濱 Vice Synthwave',
  folk: 'AM 88.3 嘉南廟口五聲調',
  hiphop: 'FM 106.9 鹽海夜景 Hip-Hop',
  off: '電台關閉',
};

export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineIntakeOsc: OscillatorNode | null = null;
  private engineIntakeGain: GainNode | null = null;
  private engineBassOsc: OscillatorNode | null = null;
  private engineBassGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineWarmth: BiquadFilterNode | null = null;
  private engineSampleLowSource: AudioBufferSourceNode | null = null;
  private engineSampleLowGain: GainNode | null = null;
  private engineSampleMidSource: AudioBufferSourceNode | null = null;
  private engineSampleMidGain: GainNode | null = null;
  private engineSampleHighSource: AudioBufferSourceNode | null = null;
  private engineSampleHighGain: GainNode | null = null;
  private exhaustSource: AudioBufferSourceNode | null = null;
  private exhaustFilter: BiquadFilterNode | null = null;
  private exhaustGain: GainNode | null = null;
  private roadTarmacSource: AudioBufferSourceNode | null = null;
  private roadTarmacFilter: BiquadFilterNode | null = null;
  private roadTarmacGain: GainNode | null = null;
  private roadRumbleSource: AudioBufferSourceNode | null = null;
  private roadRumbleFilter: BiquadFilterNode | null = null;
  private roadRumbleGain: GainNode | null = null;
  private roadGritSource: AudioBufferSourceNode | null = null;
  private roadGritFilter: BiquadFilterNode | null = null;
  private roadGritGain: GainNode | null = null;
  private roadWaterSource: AudioBufferSourceNode | null = null;
  private roadWaterFilter: BiquadFilterNode | null = null;
  private roadWaterGain: GainNode | null = null;
  private activeProfileId: EngineSoundProfileId | null = null;
  private smoothedRpmDrive = 0;
  private ignitionNoiseBuffer: AudioBuffer | null = null;
  private lastIgnitionCatchTime = -10;

  private nitroSource: AudioBufferSourceNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;
  private nitroWhineOsc: OscillatorNode | null = null;
  private nitroWhineGain: GainNode | null = null;

  private driftSource: AudioBufferSourceNode | null = null;
  private driftGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;

  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenLfo: OscillatorNode | null = null;

  // 空間化環境音管理員（海浪聲、停泊漁船引擎聲、魚市場人聲 + 左右聲道平衡與雨聲）
  private readonly spatialManager = new SpatialAudioManager();

  // Zone BGM & GTA Radio Bus
  private bgmBus: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmZone: BgmZone = 'harbor';
  private bgmEnabled = true;
  private radioStation: RadioStationId = 'auto';
  private bgmStep = 0;
  private bgmNextNoteTime = 0;

  private muted = false;
  private initialized = false;
  private lastSpeechMs = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled && this.radioStation !== 'off';
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (!enabled) {
      this.radioStation = 'off';
    } else if (this.radioStation === 'off') {
      this.radioStation = 'auto';
    }
    if (this.bgmBus && this.ctx) {
      this.bgmBus.gain.setTargetAtTime(this.isBgmEnabled() ? 0.34 : 0, this.ctx.currentTime, 0.12);
    }
  }

  public toggleBgm(): boolean {
    this.setBgmEnabled(!this.isBgmEnabled());
    return this.isBgmEnabled();
  }

  public getRadioStation(): RadioStationId {
    return this.radioStation;
  }

  public setRadioStation(station: RadioStationId): void {
    this.radioStation = station;
    this.bgmEnabled = station !== 'off';
    if (this.bgmBus && this.ctx) {
      this.bgmBus.gain.setTargetAtTime(this.isBgmEnabled() ? 0.34 : 0, this.ctx.currentTime, 0.1);
    }
  }

  public cycleRadioStation(): RadioStationId {
    const order: RadioStationId[] = ['auto', 'chill', 'synthwave', 'folk', 'hiphop', 'off'];
    const next = order[(order.indexOf(this.radioStation) + 1) % order.length];
    this.setRadioStation(next);
    return next;
  }

  public getRadioLabel(): string {
    return RADIO_STATION_LABELS[this.radioStation];
  }

  public getBgmLabel(): string {
    if (this.radioStation === 'off' || !this.bgmEnabled) return '電台已關閉';
    if (this.radioStation !== 'auto') return RADIO_STATION_LABELS[this.radioStation];
    return BGM_THEMES[this.bgmZone].label;
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.42;
      master.connect(ctx.destination);
      this.masterGain = master;

      // BGM Soft Low-Pass Bus
      const bgmFilter = ctx.createBiquadFilter();
      bgmFilter.type = 'lowpass';
      bgmFilter.frequency.value = 1800;
      bgmFilter.Q.value = 0.8;

      const bgmBus = ctx.createGain();
      bgmBus.gain.value = this.bgmEnabled ? 0.34 : 0;
      bgmFilter.connect(bgmBus);
      bgmBus.connect(master);
      this.bgmFilter = bgmFilter;
      this.bgmBus = bgmBus;
      this.bgmNextNoteTime = ctx.currentTime + 0.1;

      // Continuous multi-layer warm vehicle engine synth (sub crank + body + harmonic + exhaust breath)
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 190;
      filter.Q.value = 0.95;

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowshelf';
      warmth.frequency.value = 115;
      warmth.gain.value = 6.0;

      const engGain = ctx.createGain();
      engGain.gain.value = 0;

      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.value = 42;

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 84;

      const bassOsc = ctx.createOscillator();
      bassOsc.type = 'sine';
      bassOsc.frequency.value = 42;

      const bassGain = ctx.createGain();
      bassGain.gain.value = 0.45;

      const intakeOsc = ctx.createOscillator();
      intakeOsc.type = 'sawtooth';
      intakeOsc.frequency.value = 126;
      const intakeGain = ctx.createGain();
      intakeGain.gain.value = 0.14;

      osc1.connect(filter);
      osc2.connect(filter);
      intakeOsc.connect(intakeGain);
      intakeGain.connect(filter);
      bassOsc.connect(bassGain);
      bassGain.connect(warmth);
      filter.connect(warmth);
      warmth.connect(engGain);
      engGain.connect(master);

      // Multi-sampled harmonic cylinder loops (low / mid / high RPM bands) routed through engine filter
      const lowBuf = createLoopingHarmonicBuffer(ctx, 55, [0.95, 0.68, 0.35, 0.16, 0.08], 0.8);
      const midBuf = createLoopingHarmonicBuffer(ctx, 92, [0.72, 0.86, 0.56, 0.34, 0.22, 0.12], 0.8);
      const highBuf = createLoopingHarmonicBuffer(ctx, 138, [0.48, 0.78, 0.82, 0.54, 0.38, 0.24, 0.14], 0.8);

      const sLow = ctx.createBufferSource();
      sLow.buffer = lowBuf;
      sLow.loop = true;
      const gLow = ctx.createGain();
      gLow.gain.value = 0;
      sLow.connect(gLow);
      gLow.connect(filter);
      sLow.start();

      const sMid = ctx.createBufferSource();
      sMid.buffer = midBuf;
      sMid.loop = true;
      const gMid = ctx.createGain();
      gMid.gain.value = 0;
      sMid.connect(gMid);
      gMid.connect(filter);
      sMid.start();

      const sHigh = ctx.createBufferSource();
      sHigh.buffer = highBuf;
      sHigh.loop = true;
      const gHigh = ctx.createGain();
      gHigh.gain.value = 0;
      sHigh.connect(gHigh);
      gHigh.connect(filter);
      sHigh.start();

      osc1.start();
      osc2.start();
      intakeOsc.start();
      bassOsc.start();

      this.engineOsc = osc1;
      this.engineSubOsc = osc2;
      this.engineIntakeOsc = intakeOsc;
      this.engineIntakeGain = intakeGain;
      this.engineBassOsc = bassOsc;
      this.engineBassGain = bassGain;
      this.engineSampleLowSource = sLow;
      this.engineSampleLowGain = gLow;
      this.engineSampleMidSource = sMid;
      this.engineSampleMidGain = gMid;
      this.engineSampleHighSource = sHigh;
      this.engineSampleHighGain = gHigh;
      this.engineFilter = filter;
      this.engineWarmth = warmth;
      this.engineGain = engGain;

      // Shared warm pink-tinted noise buffer for exhaust breath, road surfaces, tire drift & nitro
      const bufferSize = ctx.sampleRate * 1.5;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        output[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.45));
      }

      this.ignitionNoiseBuffer = noiseBuffer;
      const exSrc = ctx.createBufferSource();
      exSrc.buffer = noiseBuffer;
      exSrc.loop = true;
      const exLp = ctx.createBiquadFilter();
      exLp.type = 'bandpass';
      exLp.frequency.value = 180;
      exLp.Q.value = 0.8;
      const exGain = ctx.createGain();
      exGain.gain.value = 0;
      exSrc.connect(exLp);
      exLp.connect(exGain);
      exGain.connect(master);
      exSrc.start();
      this.exhaustSource = exSrc;
      this.exhaustFilter = exLp;
      this.exhaustGain = exGain;

      // 4-channel road-surface ambient cross-fade layers:
      // 1) High-frequency asphalt tire roll/sizzle
      const tarmacSrc = ctx.createBufferSource();
      tarmacSrc.buffer = noiseBuffer;
      tarmacSrc.loop = true;
      const tarmacFilter = ctx.createBiquadFilter();
      tarmacFilter.type = 'bandpass';
      tarmacFilter.frequency.value = 1350;
      tarmacFilter.Q.value = 0.75;
      const tarmacGain = ctx.createGain();
      tarmacGain.gain.value = 0;
      tarmacSrc.connect(tarmacFilter);
      tarmacFilter.connect(tarmacGain);
      tarmacGain.connect(master);
      tarmacSrc.start();
      this.roadTarmacSource = tarmacSrc;
      this.roadTarmacFilter = tarmacFilter;
      this.roadTarmacGain = tarmacGain;

      // 2) Low-frequency off-road chassis/suspension rumble
      const rumbleSrc = ctx.createBufferSource();
      rumbleSrc.buffer = noiseBuffer;
      rumbleSrc.loop = true;
      const rumbleFilter = ctx.createBiquadFilter();
      rumbleFilter.type = 'lowpass';
      rumbleFilter.frequency.value = 115;
      rumbleFilter.Q.value = 1.25;
      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0;
      rumbleSrc.connect(rumbleFilter);
      rumbleFilter.connect(rumbleGain);
      rumbleGain.connect(master);
      rumbleSrc.start();
      this.roadRumbleSource = rumbleSrc;
      this.roadRumbleFilter = rumbleFilter;
      this.roadRumbleGain = rumbleGain;

      // 3) Gravel pebble / coastal sand granular texture
      const gritSrc = ctx.createBufferSource();
      gritSrc.buffer = noiseBuffer;
      gritSrc.loop = true;
      const gritFilter = ctx.createBiquadFilter();
      gritFilter.type = 'bandpass';
      gritFilter.frequency.value = 540;
      gritFilter.Q.value = 1.4;
      const gritGain = ctx.createGain();
      gritGain.gain.value = 0;
      gritSrc.connect(gritFilter);
      gritFilter.connect(gritGain);
      gritGain.connect(master);
      gritSrc.start();
      this.roadGritSource = gritSrc;
      this.roadGritFilter = gritFilter;
      this.roadGritGain = gritGain;

      // 4) Shallow water splash / vessel wake
      const waterSrc = ctx.createBufferSource();
      waterSrc.buffer = noiseBuffer;
      waterSrc.loop = true;
      const waterFilter = ctx.createBiquadFilter();
      waterFilter.type = 'bandpass';
      waterFilter.frequency.value = 460;
      waterFilter.Q.value = 0.85;
      const waterGain = ctx.createGain();
      waterGain.gain.value = 0;
      waterSrc.connect(waterFilter);
      waterFilter.connect(waterGain);
      waterGain.connect(master);
      waterSrc.start();
      this.roadWaterSource = waterSrc;
      this.roadWaterFilter = waterFilter;
      this.roadWaterGain = waterGain;

      const driftSrc = ctx.createBufferSource();
      driftSrc.buffer = noiseBuffer;
      driftSrc.loop = true;

      const driftBand = ctx.createBiquadFilter();
      driftBand.type = 'bandpass';
      driftBand.frequency.value = 1050;
      driftBand.Q.value = 2.6;

      const dGain = ctx.createGain();
      dGain.gain.value = 0;

      driftSrc.connect(driftBand);
      driftBand.connect(dGain);
      dGain.connect(master);
      driftSrc.start();

      this.driftSource = driftSrc;
      this.driftFilter = driftBand;
      this.driftGain = dGain;

      // Nitro jet burst + turbine whine synth
      const nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = noiseBuffer;
      nitroSrc.loop = true;

      const nitroBp = ctx.createBiquadFilter();
      nitroBp.type = 'bandpass';
      nitroBp.frequency.value = 980;
      nitroBp.Q.value = 1.1;

      const nGain = ctx.createGain();
      nGain.gain.value = 0;

      nitroSrc.connect(nitroBp);
      nitroBp.connect(nGain);
      nGain.connect(master);
      nitroSrc.start();

      const nwOsc = ctx.createOscillator();
      nwOsc.type = 'sine';
      nwOsc.frequency.value = 520;
      const nwGain = ctx.createGain();
      nwGain.gain.value = 0;
      nwOsc.connect(nwGain);
      nwGain.connect(master);
      nwOsc.start();

      this.nitroSource = nitroSrc;
      this.nitroFilter = nitroBp;
      this.nitroGain = nGain;
      this.nitroWhineOsc = nwOsc;
      this.nitroWhineGain = nwGain;

      // Police siren LFO synth
      const sOsc = ctx.createOscillator();
      sOsc.type = 'triangle';
      sOsc.frequency.value = 740;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 1.6;

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 220;

      const sGain = ctx.createGain();
      sGain.gain.value = 0;

      lfo.connect(lfoDepth);
      lfoDepth.connect(sOsc.frequency);
      sOsc.connect(sGain);
      sGain.connect(master);

      sOsc.start();
      lfo.start();

      this.sirenOsc = sOsc;
      this.sirenLfo = lfo;
      this.sirenGain = sGain;

      this.spatialManager.attach(ctx, master, noiseBuffer);

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  public updateBgm(zone: BgmZone, wantedLevel: number, isPlaying: boolean): void {
    let resolvedZone: BgmZone = wantedLevel >= 1 && isPlaying ? 'pursuit' : zone;
    if (this.radioStation === 'chill') resolvedZone = 'scenic';
    else if (this.radioStation === 'synthwave') resolvedZone = 'highway';
    else if (this.radioStation === 'folk') resolvedZone = 'temple';
    else if (this.radioStation === 'hiphop') resolvedZone = 'town';

    if (resolvedZone !== this.bgmZone) {
      this.bgmZone = resolvedZone;
    }

    if (
      !this.initialized ||
      !this.ctx ||
      !this.bgmFilter ||
      !this.bgmBus ||
      this.muted ||
      !this.isBgmEnabled() ||
      !isPlaying
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    if (this.bgmNextNoteTime < now - 0.5) {
      this.bgmNextNoteTime = now + 0.05;
    }

    const theme = BGM_THEMES[this.bgmZone];
    const stepSec = theme.tempoMs / 1000;
    this.bgmFilter.frequency.setTargetAtTime(
      this.bgmZone === 'highway' || this.bgmZone === 'pursuit' ? 2400 : 1450,
      now,
      0.2
    );

    while (this.bgmNextNoteTime < now + 0.16) {
      this.scheduleBgmStep(this.bgmNextNoteTime, theme, stepSec);
      this.bgmNextNoteTime += stepSec;
      this.bgmStep = (this.bgmStep + 1) % 32;
    }
  }

  private scheduleBgmStep(atTime: number, theme: BgmThemeSpec, stepSec: number): void {
    if (!this.ctx || !this.bgmFilter) return;

    const barIdx = Math.floor(this.bgmStep / 8) % theme.chords.length;
    const chord = theme.chords[barIdx];
    const beatInBar = this.bgmStep % 8;

    // Bass / Chord pulse on beat 0 & 4
    if (beatInBar === 0 || (this.bgmZone === 'highway' && beatInBar % 2 === 0)) {
      const bassOsc = this.ctx.createOscillator();
      const bassGain = this.ctx.createGain();
      bassOsc.type = theme.bassWave;
      bassOsc.frequency.setValueAtTime(chord[0] * 0.5, atTime);
      const dur = this.bgmZone === 'highway' ? stepSec * 1.4 : stepSec * 3.4;
      bassGain.gain.setValueAtTime(0.001, atTime);
      bassGain.gain.linearRampToValueAtTime(0.11, atTime + 0.025);
      bassGain.gain.exponentialRampToValueAtTime(0.001, atTime + dur);
      bassOsc.connect(bassGain);
      bassGain.connect(this.bgmFilter);
      bassOsc.start(atTime);
      bassOsc.stop(atTime + dur + 0.02);
    }

    // Warm pad chord on beat 0 of each bar
    if (beatInBar === 0) {
      chord.forEach((freq) => {
        if (!this.ctx || !this.bgmFilter) return;
        const padOsc = this.ctx.createOscillator();
        const padGain = this.ctx.createGain();
        padOsc.type = 'sine';
        padOsc.frequency.setValueAtTime(freq, atTime);
        const padDur = stepSec * 7.5;
        padGain.gain.setValueAtTime(0.001, atTime);
        padGain.gain.linearRampToValueAtTime(0.038, atTime + 0.14);
        padGain.gain.exponentialRampToValueAtTime(0.001, atTime + padDur);
        padOsc.connect(padGain);
        padGain.connect(this.bgmFilter);
        padOsc.start(atTime);
        padOsc.stop(atTime + padDur + 0.03);
      });
    }

    // Melodic arpeggio note
    if (beatInBar % 2 === 0 || this.bgmZone === 'highway' || this.bgmZone === 'pursuit') {
      const arpFreq = theme.arp[this.bgmStep % theme.arp.length];
      const leadOsc = this.ctx.createOscillator();
      const leadGain = this.ctx.createGain();
      leadOsc.type = theme.wave;
      leadOsc.frequency.setValueAtTime(arpFreq, atTime);
      const leadDur = stepSec * 1.25;
      leadGain.gain.setValueAtTime(0.001, atTime);
      leadGain.gain.linearRampToValueAtTime(0.055, atTime + 0.02);
      leadGain.gain.exponentialRampToValueAtTime(0.001, atTime + leadDur);
      leadOsc.connect(leadGain);
      leadGain.connect(this.bgmFilter);
      leadOsc.start(atTime);
      leadOsc.stop(atTime + leadDur + 0.02);
    }
  }

  public updateContinuous(
    inVehicle: boolean,
    speedRatio: number,
    profileOrScooter: boolean | EngineSoundProfileId,
    driftAmount: number,
    wantedLevel: number,
    isPlaying: boolean,
    throttleActive = false,
    nitroActive = false,
    syncState?: {
      gearRpm?: number;
      currentGear?: number;
      engineStalled?: boolean;
      damage?: number;
      engineBrakeLoad?: number;
      startupRpm?: number;
      startupCranking?: boolean;
      isShifting?: boolean;
      revLimiterActive?: boolean;
      surface?: string;
    }
  ): void {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!isPlaying) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.engineSampleLowGain?.gain.setTargetAtTime(0, now, 0.06);
      this.engineSampleMidGain?.gain.setTargetAtTime(0, now, 0.06);
      this.engineSampleHighGain?.gain.setTargetAtTime(0, now, 0.06);
      this.exhaustGain?.gain.setTargetAtTime(0, now, 0.08);
      this.roadTarmacGain?.gain.setTargetAtTime(0, now, 0.08);
      this.roadRumbleGain?.gain.setTargetAtTime(0, now, 0.08);
      this.roadGritGain?.gain.setTargetAtTime(0, now, 0.08);
      this.roadWaterGain?.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain?.gain.setTargetAtTime(0, now, 0.08);
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.08);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.08);
      this.nitroWhineGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const profileId: EngineSoundProfileId =
      typeof profileOrScooter === 'boolean'
        ? profileOrScooter
          ? 'scooter'
          : 'sedan'
        : profileOrScooter;
    const spec = ENGINE_PROFILES[profileId] ?? ENGINE_PROFILES.sedan;

    if (inVehicle && this.engineOsc && this.engineSubOsc && this.engineFilter && this.engineGain) {
      if (this.activeProfileId !== profileId) {
        this.activeProfileId = profileId;
        this.engineOsc.type = spec.wave1;
        this.engineSubOsc.type = spec.wave2;
        this.engineFilter.Q.setTargetAtTime(spec.q, now, 0.06);
      }

      const clamped = Math.max(0, Math.min(1.45, speedRatio));
      const stalled = Boolean(syncState?.engineStalled);
      const dmg = Math.max(0, Math.min(1, syncState?.damage ?? 0));
      const engineBrakeLoad = !stalled ? Math.max(0, Math.min(1.4, syncState?.engineBrakeLoad ?? 0)) : 0;
      const startupCranking = !stalled && Boolean(syncState?.startupCranking);
      const startupRpm = syncState?.startupRpm;
      const isShifting = !stalled && Boolean(syncState?.isShifting);
      const revLimiterActive = !stalled && Boolean(syncState?.revLimiterActive);
      const resolvedGear = syncState?.currentGear ?? Math.max(1, Math.min(spec.gears, Math.ceil(clamped * spec.gears)));

      let gearRpm = clamped * 0.92;
      if (startupRpm !== undefined) {
        gearRpm = Math.max(0.05, Math.min(1.25, startupRpm));
      } else if (syncState?.gearRpm !== undefined) {
        gearRpm = Math.max(0.04, Math.min(1.25, syncState.gearRpm));
      } else if (spec.gears > 1) {
        const gearProgress = clamped * (spec.gears - 0.25);
        const gearIdx = Math.floor(gearProgress);
        const frac = gearProgress - gearIdx;
        const shiftSoftKnee = frac > 0.88 ? 1 - ((frac - 0.88) / 0.12) * 0.32 : frac * 0.92;
        const gearBandFloor = Math.min(0.65, gearIdx * 0.11);
        gearRpm = gearBandFloor + shiftSoftKnee * (0.48 + clamped * 0.28);
      }

      const multiSample = computeMultiSampleEngineState({
        rpm: gearRpm,
        currentGear: resolvedGear,
        gears: spec.gears,
        speedRatio: clamped,
        baseHz: spec.baseHz,
        maxHz: spec.maxHz,
        throttleActive: throttleActive && !isShifting,
        revLimiterActive,
        stalled,
        nowSec: now,
      });

      const throttleLift = !stalled && !startupCranking && throttleActive && !isShifting ? 0.13 : 0;
      const nitroLift = !stalled && !startupCranking && nitroActive ? 0.22 : 0;
      const overrunLift = !throttleActive && engineBrakeLoad > 0.1 ? engineBrakeLoad * 0.075 : 0;
      const limiterBounce = revLimiterActive ? multiSample.limiterPitchBump * 0.65 : 0;
      const targetDrive = stalled
        ? 0.04
        : Math.min(1.45, gearRpm + throttleLift + nitroLift + overrunLift + limiterBounce);

      const smoothRate = stalled
        ? 0.35
        : startupRpm !== undefined
          ? 0.48
          : isShifting
            ? 0.56
            : revLimiterActive
              ? 0.72
              : targetDrive > this.smoothedRpmDrive
                ? 0.42
                : 0.32;
      this.smoothedRpmDrive += (targetDrive - this.smoothedRpmDrive) * smoothRate;

      const isV8 = profileId === 'gltf_gt_v8';
      const isV10 = profileId === 'gltf_apex_v10';
      const isHeavyTruck = profileId === 'pickup' || profileId === 'suv';
      const postIgnitionElapsed = Math.max(0, now - this.lastIgnitionCatchTime);
      const postIgnitionWarmth =
        !stalled && !startupCranking && postIgnitionElapsed < 2.8
          ? Math.max(0, 1 - postIgnitionElapsed / 2.8)
          : 0;

      // Real multi-cylinder firing order pulse & cam lope (V8 rumble, V10 scream, heavy torque, smooth 4-cyl)
      const camCycleHz = (spec.baseHz + this.smoothedRpmDrive * 55) * 0.42;
      const firingFlutter =
        isV8
          ? Math.sin(now * 58) * 1.85 + Math.cos(now * 29) * 1.28 + Math.sin(now * camCycleHz) * 0.85
          : isV10
            ? Math.sin(now * 82) * 1.35 + Math.cos(now * 41) * 0.72
            : isHeavyTruck
              ? Math.sin(now * 44) * 1.7 + Math.cos(now * 22) * 1.15
              : Math.sin(now * 48) * 0.65;
      const postIgnitionLope = postIgnitionWarmth * (Math.sin(now * 34) * 1.35 + Math.cos(now * 17) * 0.9);
      const idlePulse =
        stalled
          ? Math.sin(now * 38) * 3.8
          : startupCranking
            ? Math.sin(now * 31) * 5.6 + Math.cos(now * 15.5) * 2.4
            : revLimiterActive
              ? multiSample.limiterPitchBump * 54
              : engineBrakeLoad > 0.2
                ? Math.sin(now * 44) * (1.2 + engineBrakeLoad * 1.4) + firingFlutter * 0.65
                : clamped < 0.08
                  ? Math.sin(now * 24) * (0.95 + postIgnitionWarmth * 0.85) + firingFlutter * 0.82 + postIgnitionLope
                  : dmg > 0.45
                    ? Math.sin(now * 31) * (dmg * 1.9)
                    : firingFlutter * 0.5 + postIgnitionLope * 0.4;
      const crankHzScale = startupCranking ? 0.60 : stalled ? 0.65 : multiSample.gearLoadFactor;
      const baseHz = Math.max(
        22,
        spec.baseHz * crankHzScale +
          this.smoothedRpmDrive * (spec.maxHz - spec.baseHz) +
          idlePulse
      );
      this.engineOsc.frequency.setTargetAtTime(baseHz, now, 0.018);
      this.engineSubOsc.frequency.setTargetAtTime(baseHz * spec.harmRatio, now, 0.018);
      this.engineIntakeOsc?.frequency.setTargetAtTime(
        baseHz * (isV10 ? 2.5 : spec.harmRatio * 2.0),
        now,
        0.02
      );
      this.engineBassOsc?.frequency.setTargetAtTime(baseHz * 0.5, now, 0.022);
      const dynamicBassGain = stalled
        ? 0.28
        : 0.42 +
          (throttleActive ? 0.24 : 0) +
          postIgnitionWarmth * 0.22 +
          (isV8 || isHeavyTruck ? 0.14 : 0);
      this.engineBassGain?.gain.setTargetAtTime(Math.min(0.86, dynamicBassGain), now, 0.03);

      // Multi-sampled pitch-shifting cylinder bands synchronized to gearRpm + currentGear
      this.engineSampleLowSource?.playbackRate.setTargetAtTime(multiSample.lowRate, now, 0.016);
      this.engineSampleMidSource?.playbackRate.setTargetAtTime(multiSample.midRate, now, 0.016);
      this.engineSampleHighSource?.playbackRate.setTargetAtTime(multiSample.highRate, now, 0.016);
      const sampleScale = stalled ? 0.14 : isShifting ? 0.42 : 0.76 + postIgnitionWarmth * 0.12;
      this.engineSampleLowGain?.gain.setTargetAtTime(multiSample.lowWeight * sampleScale, now, 0.02);
      this.engineSampleMidGain?.gain.setTargetAtTime(multiSample.midWeight * sampleScale, now, 0.02);
      this.engineSampleHighGain?.gain.setTargetAtTime(multiSample.highWeight * sampleScale, now, 0.02);

      const intakeLevel =
        stalled || startupCranking
          ? 0.02
          : (throttleActive ? 0.22 : 0.065) +
            postIgnitionWarmth * 0.08 +
            Math.max(0, this.smoothedRpmDrive - 0.32) * (isV10 ? 0.25 : 0.19);
      this.engineIntakeGain?.gain.setTargetAtTime(
        Math.min(0.38, (isShifting ? intakeLevel * 0.45 : intakeLevel) * multiSample.limiterGate),
        now,
        0.022
      );

      const cutoff = Math.max(
        110,
        (stalled ? spec.filterBase * 0.6 : spec.filterBase) +
          this.smoothedRpmDrive * (spec.filterGain * 1.18) +
          postIgnitionWarmth * 165 +
          (!stalled && throttleActive && !isShifting ? (isV10 ? 480 : 370) : 0) +
          (!stalled && nitroActive ? 480 : 0) +
          engineBrakeLoad * 220 +
          multiSample.limiterFilterBoostHz
      );
      this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.02);
      this.engineFilter.Q.setTargetAtTime(
        spec.q + engineBrakeLoad * 1.35 + (throttleActive ? 0.5 : 0) + (revLimiterActive ? 0.75 : 0),
        now,
        0.038
      );
      this.engineWarmth?.gain.setTargetAtTime(
        throttleActive && !stalled
          ? isV8
            ? 9.8
            : 8.5
          : postIgnitionWarmth > 0.1
            ? 8.4
            : engineBrakeLoad > 0.2
              ? 7.4
              : 5.8,
        now,
        0.06
      );

      const shiftClutchDip = isShifting ? 0.65 : revLimiterActive ? multiSample.limiterGate : 1.0;
      const targetVol = stalled
        ? spec.vol * 0.28
        : spec.vol *
          shiftClutchDip *
          (0.66 +
            this.smoothedRpmDrive * 0.48 +
            postIgnitionWarmth * 0.22 +
            clamped * 0.2 +
            (throttleActive ? 0.34 : 0) +
            (nitroActive ? 0.18 : 0) +
            engineBrakeLoad * 0.2);
      this.engineGain.gain.setTargetAtTime(Math.min(0.31, targetVol), now, 0.018);

      if (this.exhaustGain && this.exhaustFilter) {
        const strokeBreath = 0.9 + 0.1 * Math.sin(now * Math.max(18, baseHz * 0.42));
        const overrunBurble =
          engineBrakeLoad > 0.18 || revLimiterActive
            ? Math.max(engineBrakeLoad, revLimiterActive ? 1.05 : 0) *
              (revLimiterActive
                ? multiSample.limiterGate * 0.78
                : 0.52 + 0.26 * Math.sin(now * 34) + 0.14 * Math.cos(now * 57))
            : 0;
        const exVol = stalled
          ? 0.008
          : spec.rumbleVol *
            strokeBreath *
            (0.36 +
              this.smoothedRpmDrive * 0.62 +
              postIgnitionWarmth * 0.35 +
              clamped * 0.34 +
              (throttleActive && !isShifting ? 0.5 : 0) +
              overrunBurble);
        this.exhaustGain.gain.setTargetAtTime(Math.min(0.185, exVol), now, 0.022);
        this.exhaustFilter.frequency.setTargetAtTime(
          (isV8 ? 128 : isV10 ? 205 : 145) +
            this.smoothedRpmDrive * 485 +
            postIgnitionWarmth * 95 +
            engineBrakeLoad * 145 +
            (revLimiterActive ? Math.max(0, multiSample.limiterFilterBoostHz) * 0.65 : 0),
          now,
          0.028
        );
      }

      // Dynamic cross-fade across surface texture noise buses (tarmac / off-road rumble / grit / water)
      const surfaceMix = computeSurfaceAudioMix(
        syncState?.surface,
        clamped,
        profileId === 'boat'
      );
      this.roadTarmacGain?.gain.setTargetAtTime(surfaceMix.tarmacGain, now, 0.065);
      this.roadTarmacFilter?.frequency.setTargetAtTime(surfaceMix.tarmacHz, now, 0.07);
      this.roadRumbleGain?.gain.setTargetAtTime(surfaceMix.rumbleGain, now, 0.065);
      this.roadRumbleFilter?.frequency.setTargetAtTime(surfaceMix.rumbleHz, now, 0.07);
      this.roadGritGain?.gain.setTargetAtTime(surfaceMix.gritGain, now, 0.065);
      this.roadGritFilter?.frequency.setTargetAtTime(surfaceMix.gritHz, now, 0.07);
      this.roadWaterGain?.gain.setTargetAtTime(surfaceMix.waterGain, now, 0.065);
      this.roadWaterFilter?.frequency.setTargetAtTime(surfaceMix.waterHz, now, 0.07);

      if (this.nitroGain && this.nitroFilter && this.nitroWhineOsc && this.nitroWhineGain) {
        const activeBoost = !stalled && nitroActive && throttleActive;
        this.nitroGain.gain.setTargetAtTime(activeBoost ? 0.14 : 0, now, 0.06);
        this.nitroFilter.frequency.setTargetAtTime(activeBoost ? 950 + clamped * 1100 : 700, now, 0.08);
        this.nitroWhineOsc.frequency.setTargetAtTime(activeBoost ? 520 + clamped * 400 : 380, now, 0.08);
        this.nitroWhineGain.gain.setTargetAtTime(activeBoost ? 0.042 : 0, now, 0.06);
      }
    } else {
      this.smoothedRpmDrive = 0;
      this.engineGain?.gain.setTargetAtTime(0, now, 0.07);
      this.engineSampleLowGain?.gain.setTargetAtTime(0, now, 0.06);
      this.engineSampleMidGain?.gain.setTargetAtTime(0, now, 0.06);
      this.engineSampleHighGain?.gain.setTargetAtTime(0, now, 0.06);
      this.exhaustGain?.gain.setTargetAtTime(0, now, 0.07);
      this.roadTarmacGain?.gain.setTargetAtTime(0, now, 0.07);
      this.roadRumbleGain?.gain.setTargetAtTime(0, now, 0.07);
      this.roadGritGain?.gain.setTargetAtTime(0, now, 0.07);
      this.roadWaterGain?.gain.setTargetAtTime(0, now, 0.07);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.06);
      this.nitroWhineGain?.gain.setTargetAtTime(0, now, 0.06);
    }

    if (this.driftGain && this.driftFilter) {
      const screech = inVehicle ? Math.max(0, Math.min(1, driftAmount)) : 0;
      this.driftGain.gain.setTargetAtTime(screech * 0.1, now, 0.05);
      this.driftFilter.frequency.setTargetAtTime(920 + screech * 340, now, 0.06);
    }

    if (this.sirenGain) {
      const sirenVol = wantedLevel > 0 ? Math.min(0.09, 0.03 + wantedLevel * 0.014) : 0;
      this.sirenGain.gain.setTargetAtTime(sirenVol, now, 0.12);
    }
  }

  public setSirenDoppler(
    dopplerRatio: number,
    closestDist: number,
    wantedLevel: number,
    isPlaying: boolean
  ): void {
    if (!this.initialized || !this.ctx || !this.sirenOsc || !this.sirenGain) return;
    const now = this.ctx.currentTime;
    if (!isPlaying || this.muted || wantedLevel <= 0) {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }
    const baseCenterHz = 740 * Math.max(0.75, Math.min(1.3, dopplerRatio));
    this.sirenOsc.frequency.setTargetAtTime(baseCenterHz, now, 0.06);
    const distAtten = closestDist < 999 ? Math.max(0.18, 1 - closestDist / 240) : 0.25;
    const targetGain = Math.min(0.11, (0.032 + wantedLevel * 0.015) * distAtten);
    this.sirenGain.gain.setTargetAtTime(targetGain, now, 0.1);
  }

  public updateAmbientMix(
    levels: { oceanWaves: number; marketChatter: number; rainPatter: number },
    isPlaying: boolean
  ): void {
    if (!this.initialized || !this.ctx) return;
    const active = isPlaying && !this.muted;
    this.spatialManager.applyChannelGains(
      {
        ocean: { gain: levels.oceanWaves, pan: 0 },
        boat: { gain: 0, pan: 0 },
        market: { gain: levels.marketChatter, pan: 0 },
        rainPatter: levels.rainPatter,
      },
      active
    );
  }

  public updateSpatialEnvironment(
    listenerX: number,
    listenerZ: number,
    listenerYaw: number,
    district: string,
    worldHour: number,
    rainAmount: number,
    isPlaying: boolean
  ): void {
    if (!this.initialized || !this.ctx) return;
    const active = isPlaying && !this.muted;
    this.spatialManager.update(
      listenerX,
      listenerZ,
      listenerYaw,
      district,
      worldHour,
      rainAmount,
      active
    );
  }

  /** 真實變速箱進檔／退檔聲浪：進檔伴隨離合器咬合與洩壓聲，退檔伴隨補油轉速拉升聲 */
  public playGearShift(isUpshift: boolean, isSports = false, isScooter = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted || isScooter) return;
    const now = this.ctx.currentTime;

    // 機械排檔咬合頓挫音
    const clunkOsc = this.ctx.createOscillator();
    const clunkGain = this.ctx.createGain();
    clunkOsc.type = 'triangle';
    clunkOsc.frequency.setValueAtTime(isUpshift ? 190 : 145, now);
    clunkOsc.frequency.exponentialRampToValueAtTime(58, now + 0.055);
    clunkGain.gain.setValueAtTime(isSports ? 0.11 : 0.075, now);
    clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    clunkOsc.connect(clunkGain);
    clunkGain.connect(this.masterGain);
    clunkOsc.start(now);
    clunkOsc.stop(now + 0.07);

    if (isUpshift) {
      // 進檔節氣門／渦輪洩壓聲 (Blow-off / Intake Shift Swoosh)
      const len = Math.floor(this.ctx.sampleRate * (isSports ? 0.15 : 0.09));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isSports ? 2100 : 1200, now);
      bp.frequency.exponentialRampToValueAtTime(750, now + (isSports ? 0.14 : 0.08));
      bp.Q.value = isSports ? 2.4 : 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(isSports ? 0.095 : 0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (isSports ? 0.15 : 0.09));
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
    } else {
      // 退檔自動補油 Rev-Match Blip
      const blipOsc = this.ctx.createOscillator();
      const blipFilter = this.ctx.createBiquadFilter();
      const blipGain = this.ctx.createGain();
      blipOsc.type = isSports ? 'sawtooth' : 'triangle';
      blipOsc.frequency.setValueAtTime(isSports ? 82 : 68, now);
      blipOsc.frequency.exponentialRampToValueAtTime(isSports ? 148 : 114, now + 0.075);
      blipOsc.frequency.exponentialRampToValueAtTime(isSports ? 98 : 78, now + 0.17);
      blipFilter.type = 'lowpass';
      blipFilter.frequency.setValueAtTime(isSports ? 880 : 540, now);
      blipGain.gain.setValueAtTime(0.001, now);
      blipGain.gain.linearRampToValueAtTime(isSports ? 0.13 : 0.085, now + 0.035);
      blipGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      blipOsc.connect(blipFilter);
      blipFilter.connect(blipGain);
      blipGain.connect(this.masterGain);
      blipOsc.start(now);
      blipOsc.stop(now + 0.19);
    }
  }

  /** 寫實引擎點火啟動聲學程序：油泵預壓/繼電器卡嗒 → 啟動馬達齒輪嚙合與不對稱氣缸壓縮拖轉 → 多缸點火爆發＋Bendix 脫齒 → 快怠速回穩 */
  public playEngineStartup(profileOrScooter: boolean | EngineSoundProfileId = 'sedan'): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const profileId: EngineSoundProfileId =
      typeof profileOrScooter === 'boolean'
        ? profileOrScooter
          ? 'scooter'
          : 'sedan'
        : profileOrScooter;
    const spec = ENGINE_PROFILES[profileId] ?? ENGINE_PROFILES.sedan;
    const isScooter = profileId === 'scooter';
    const isSports = profileId === 'gltf_gt_v8' || profileId === 'gltf_apex_v10' || profileId === 'sports';

    // 1. 點火繼電器機械卡嗒 + 高壓燃油幫浦預壓蜂鳴
    const relayOsc = this.ctx.createOscillator();
    const relayGain = this.ctx.createGain();
    relayOsc.type = 'square';
    relayOsc.frequency.setValueAtTime(1260, now);
    relayOsc.frequency.exponentialRampToValueAtTime(310, now + 0.028);
    relayGain.gain.setValueAtTime(0.068, now);
    relayGain.gain.exponentialRampToValueAtTime(0.001, now + 0.034);
    relayOsc.connect(relayGain);
    relayGain.connect(this.masterGain);
    relayOsc.start(now);
    relayOsc.stop(now + 0.038);

    if (!isScooter) {
      const pumpOsc = this.ctx.createOscillator();
      const pumpGain = this.ctx.createGain();
      pumpOsc.type = 'sine';
      pumpOsc.frequency.setValueAtTime(1820, now);
      pumpOsc.frequency.linearRampToValueAtTime(2060, now + 0.08);
      pumpGain.gain.setValueAtTime(0.001, now);
      pumpGain.gain.linearRampToValueAtTime(0.015, now + 0.015);
      pumpGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
      pumpOsc.connect(pumpGain);
      pumpGain.connect(this.masterGain);
      pumpOsc.start(now);
      pumpOsc.stop(now + 0.095);
    }

    // 2. 行星減速啟動馬達齒輪嚙合高頻微嗚 (Starter Pinion Whine)
    const cranks = isScooter ? 2 : isSports ? 4 : 3;
    const crankOffsets = isScooter
      ? [0.038, 0.145]
      : isSports
        ? [0.042, 0.155, 0.278, 0.392]
        : [0.042, 0.168, 0.305];
    const crankDurations = isScooter ? [0.10, 0.095] : [0.11, 0.118, 0.105, 0.095];
    const catchAt = now + (isScooter ? 0.24 : isSports ? 0.485 : 0.415);

    const starterWhine = this.ctx.createOscillator();
    const starterWhineGain = this.ctx.createGain();
    starterWhine.type = 'triangle';
    starterWhine.frequency.setValueAtTime(isScooter ? 1120 : 880, now + 0.035);
    starterWhine.frequency.linearRampToValueAtTime(isScooter ? 1280 : 990, catchAt);
    starterWhineGain.gain.setValueAtTime(0.0008, now + 0.035);
    starterWhineGain.gain.linearRampToValueAtTime(isScooter ? 0.022 : 0.028, now + 0.065);
    starterWhineGain.gain.exponentialRampToValueAtTime(0.001, catchAt + 0.035);
    starterWhine.connect(starterWhineGain);
    starterWhineGain.connect(this.masterGain);
    starterWhine.start(now + 0.035);
    starterWhine.stop(catchAt + 0.04);

    // 3. 不對稱氣缸壓縮拖轉脈衝（過上死點重拖壓縮 → 排氣脈動放氣）
    for (let i = 0; i < cranks; i++) {
      const t0 = now + crankOffsets[i];
      const dur = crankDurations[i] ?? 0.11;
      const crankOsc = this.ctx.createOscillator();
      const crankGain = this.ctx.createGain();
      crankOsc.type = 'sawtooth';
      const baseCrankHz = isScooter ? 160 : isSports ? 116 : 104;
      crankOsc.frequency.setValueAtTime(baseCrankHz * 0.85, t0);
      crankOsc.frequency.exponentialRampToValueAtTime(baseCrankHz * 1.38, t0 + dur * 0.48);
      crankOsc.frequency.exponentialRampToValueAtTime(baseCrankHz * 0.72, t0 + dur * 0.94);

      const crankFilter = this.ctx.createBiquadFilter();
      crankFilter.type = 'lowpass';
      crankFilter.frequency.setValueAtTime(isSports ? 520 : 410, t0);

      crankGain.gain.setValueAtTime(0.001, t0);
      crankGain.gain.linearRampToValueAtTime(isScooter ? 0.072 : 0.105, t0 + dur * 0.34);
      crankGain.gain.exponentialRampToValueAtTime(0.012, t0 + dur * 0.95);
      crankOsc.connect(crankFilter);
      crankFilter.connect(crankGain);
      crankGain.connect(this.masterGain);
      crankOsc.start(t0);
      crankOsc.stop(t0 + dur);
    }

    // 4. 多缸壓縮點火爆發 (Combustion Catch Bark + Sub-Bass Chest Thump + 排氣初瞬氣浪)
    this.lastIgnitionCatchTime = catchAt;
    const peakHz = spec.baseHz * (isScooter ? 2.15 : isSports ? 2.75 : 2.35);
    const fastIdleHz = spec.baseHz * (isSports ? 1.48 : 1.32);
    const settleHz = spec.baseHz * 1.08;

    const flareOsc = this.ctx.createOscillator();
    const flareSub = this.ctx.createOscillator();
    const flareFifth = this.ctx.createOscillator();
    const flareFilter = this.ctx.createBiquadFilter();
    const flareGain = this.ctx.createGain();

    flareOsc.type = spec.wave1;
    flareSub.type = spec.wave2;
    flareFifth.type = 'triangle';

    flareOsc.frequency.setValueAtTime(spec.baseHz * 0.74, catchAt);
    flareOsc.frequency.exponentialRampToValueAtTime(peakHz, catchAt + 0.13);
    flareOsc.frequency.exponentialRampToValueAtTime(fastIdleHz, catchAt + 0.36);
    flareOsc.frequency.exponentialRampToValueAtTime(settleHz, catchAt + 0.78);

    flareSub.frequency.setValueAtTime(spec.baseHz * 0.74 * spec.harmRatio, catchAt);
    flareSub.frequency.exponentialRampToValueAtTime(peakHz * spec.harmRatio, catchAt + 0.13);
    flareSub.frequency.exponentialRampToValueAtTime(fastIdleHz * spec.harmRatio, catchAt + 0.36);
    flareSub.frequency.exponentialRampToValueAtTime(settleHz * spec.harmRatio, catchAt + 0.78);

    flareFifth.frequency.setValueAtTime(spec.baseHz * 1.15, catchAt);
    flareFifth.frequency.exponentialRampToValueAtTime(peakHz * 1.5, catchAt + 0.14);
    flareFifth.frequency.exponentialRampToValueAtTime(settleHz * 1.5, catchAt + 0.72);

    const fifthGain = this.ctx.createGain();
    fifthGain.gain.value = isSports ? 0.36 : 0.22;

    flareFilter.type = 'lowpass';
    flareFilter.Q.value = isSports ? 1.85 : 1.25;
    flareFilter.frequency.setValueAtTime(spec.filterBase * 1.5, catchAt);
    flareFilter.frequency.exponentialRampToValueAtTime(spec.filterBase + spec.filterGain * 0.96, catchAt + 0.14);
    flareFilter.frequency.exponentialRampToValueAtTime(spec.filterBase + 160, catchAt + 0.76);

    flareGain.gain.setValueAtTime(0.001, catchAt);
    flareGain.gain.linearRampToValueAtTime(Math.min(0.24, spec.vol * 1.52), catchAt + 0.065);
    flareGain.gain.exponentialRampToValueAtTime(Math.min(0.11, spec.vol * 0.7), catchAt + 0.34);
    flareGain.gain.exponentialRampToValueAtTime(0.001, catchAt + 0.82);

    flareOsc.connect(flareFilter);
    flareSub.connect(flareFilter);
    flareFifth.connect(fifthGain);
    fifthGain.connect(flareFilter);
    flareFilter.connect(flareGain);
    flareGain.connect(this.masterGain);
    flareOsc.start(catchAt);
    flareSub.start(catchAt);
    flareFifth.start(catchAt);
    flareOsc.stop(catchAt + 0.84);
    flareSub.stop(catchAt + 0.84);
    flareFifth.stop(catchAt + 0.84);

    // 點火重低音胸腔震動衝擊
    const punchOsc = this.ctx.createOscillator();
    const punchGain = this.ctx.createGain();
    punchOsc.type = 'sine';
    punchOsc.frequency.setValueAtTime(isSports ? 132 : 106, catchAt);
    punchOsc.frequency.exponentialRampToValueAtTime(42, catchAt + 0.26);
    punchGain.gain.setValueAtTime(0.001, catchAt);
    punchGain.gain.linearRampToValueAtTime(isSports ? 0.21 : 0.14, catchAt + 0.025);
    punchGain.gain.exponentialRampToValueAtTime(0.001, catchAt + 0.28);
    punchOsc.connect(punchGain);
    punchGain.connect(this.masterGain);
    punchOsc.start(catchAt);
    punchOsc.stop(catchAt + 0.30);

    // 點火排氣初始爆氣浪 (Exhaust Bark Puff)
    if (this.ignitionNoiseBuffer) {
      const puffSrc = this.ctx.createBufferSource();
      puffSrc.buffer = this.ignitionNoiseBuffer;
      const puffFilter = this.ctx.createBiquadFilter();
      puffFilter.type = 'bandpass';
      puffFilter.frequency.setValueAtTime(isSports ? 260 : 190, catchAt);
      puffFilter.frequency.exponentialRampToValueAtTime(isSports ? 520 : 340, catchAt + 0.11);
      puffFilter.frequency.exponentialRampToValueAtTime(160, catchAt + 0.36);
      puffFilter.Q.value = 1.1;
      const puffGain = this.ctx.createGain();
      puffGain.gain.setValueAtTime(0.001, catchAt);
      puffGain.gain.linearRampToValueAtTime(isSports ? 0.14 : 0.085, catchAt + 0.045);
      puffGain.gain.exponentialRampToValueAtTime(0.001, catchAt + 0.38);
      puffSrc.connect(puffFilter);
      puffFilter.connect(puffGain);
      puffGain.connect(this.masterGain);
      puffSrc.start(catchAt);
      puffSrc.stop(catchAt + 0.40);
    }

    // 5. Bendix 單向離合器退齒清脆金屬彈回聲
    const bendixAt = catchAt + 0.075;
    const bendixOsc = this.ctx.createOscillator();
    const bendixGain = this.ctx.createGain();
    bendixOsc.type = 'triangle';
    bendixOsc.frequency.setValueAtTime(1580, bendixAt);
    bendixOsc.frequency.exponentialRampToValueAtTime(590, bendixAt + 0.032);
    bendixGain.gain.setValueAtTime(0.032, bendixAt);
    bendixGain.gain.exponentialRampToValueAtTime(0.001, bendixAt + 0.035);
    bendixOsc.connect(bendixGain);
    bendixGain.connect(this.masterGain);
    bendixOsc.start(bendixAt);
    bendixOsc.stop(bendixAt + 0.04);
  }

  public playImpact(strength = 0.6): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const clampedStrength = Math.max(0.15, Math.min(1.4, strength));

    // Deep chassis thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98 + clampedStrength * 36, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.2);

    gain.gain.setValueAtTime(Math.min(0.48, 0.14 + clampedStrength * 0.26), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);

    // Metallic crunch burst for heavy collisions
    if (clampedStrength > 0.38) {
      const len = Math.floor(this.ctx.sampleRate * 0.16);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.1);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620 + clampedStrength * 340, now);
      bp.Q.value = 1.2;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(Math.min(0.28, clampedStrength * 0.22), now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.masterGain);
      src.start(now);
    }
  }

  /** 排氣管回火音爆：高速換檔／收油或氮氣爆燃時觸發雙連響音爆 */
  public playExhaustBackfire(intensity = 0.75, isSports = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const amp = Math.max(0.25, Math.min(1.0, intensity)) * (isSports ? 1.2 : 0.92);
    const pops = isSports || intensity > 0.72 ? 2 : 1;

    for (let p = 0; p < pops; p++) {
      const t0 = now + p * 0.075;
      const popGainScale = p === 0 ? 1.0 : 0.72;

      // 排氣低頻氣浪悶響
      const thumpOsc = this.ctx.createOscillator();
      const thumpGain = this.ctx.createGain();
      thumpOsc.type = 'triangle';
      thumpOsc.frequency.setValueAtTime(isSports ? 168 : 132, t0);
      thumpOsc.frequency.exponentialRampToValueAtTime(34, t0 + 0.09);
      thumpGain.gain.setValueAtTime(0.24 * amp * popGainScale, t0);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.095);
      thumpOsc.connect(thumpGain);
      thumpGain.connect(this.masterGain);
      thumpOsc.start(t0);
      thumpOsc.stop(t0 + 0.1);

      // 高壓排氣啪裂爆音
      const len = Math.floor(this.ctx.sampleRate * 0.11);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.7);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isSports ? 920 : 640, t0);
      bp.frequency.exponentialRampToValueAtTime(240, t0 + 0.1);
      bp.Q.value = 1.65;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32 * amp * popGainScale, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(t0);
    }
  }

  /** 車損金屬擠壓／懸吊扭曲摩擦聲：高速換檔或急煞時依損壞度隨機觸發 */
  public playMetallicCrunch(damageLevel = 0.55): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dmg = Math.max(0.25, Math.min(1.0, damageLevel));

    // 雙音共振模擬受損鈑金與車架扭曲擠壓
    const freqs = [215 + dmg * 45, 540 + dmg * 180];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.58, now + 0.24);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f * 1.4, now);
      bp.Q.value = 3.2;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime((idx === 0 ? 0.16 : 0.11) * dmg, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.28);
    });

    // 金屬摩擦刮擦粒響
    const len = Math.floor(this.ctx.sampleRate * 0.22);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      ch[i] = (Math.random() * 2 - 1) * env * 0.85;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const scrapeBp = this.ctx.createBiquadFilter();
    scrapeBp.type = 'bandpass';
    scrapeBp.frequency.setValueAtTime(1450, now);
    scrapeBp.frequency.exponentialRampToValueAtTime(680, now + 0.21);
    scrapeBp.Q.value = 2.8;
    const scrapeGain = this.ctx.createGain();
    scrapeGain.gain.setValueAtTime(0.22 * dmg, now);
    scrapeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(scrapeBp);
    scrapeBp.connect(scrapeGain);
    scrapeGain.connect(this.masterGain);
    src.start(now);
  }

  /** 引擎受損熄火：頓挫咳嗽後轉速急墜停止 */
  public playEngineStall(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 3 段咳嗽式點火失敗 + 轉速墜落
    [0, 0.13, 0.28].forEach((offset, step) => {
      if (!this.ctx || !this.masterGain) return;
      const t0 = now + offset;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const startHz = 96 - step * 22;
      osc.frequency.setValueAtTime(startHz, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, startHz * 0.45), t0 + 0.12);
      lp.type = 'lowpass';
      lp.frequency.value = 320 - step * 65;
      g.gain.setValueAtTime(0.18 - step * 0.04, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.14);
    });

    // 繼電器咔噠斷電聲
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(760, now + 0.34);
    clickOsc.frequency.exponentialRampToValueAtTime(190, now + 0.38);
    clickGain.gain.setValueAtTime(0.09, now + 0.34);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.39);
    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(now + 0.34);
    clickOsc.stop(now + 0.4);
  }

  public playExplosion(distance = 0): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.18, Math.min(1, 1 - distance / 140));

    // 1. Sub-bass shockwave boom
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(140, now);
    subOsc.frequency.exponentialRampToValueAtTime(22, now + 0.85);
    subGain.gain.setValueAtTime(0.62 * atten, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(now);
    subOsc.stop(now + 0.95);

    // 2. Fireball pressure roar
    const roarLen = Math.floor(this.ctx.sampleRate * 1.25);
    const roarBuf = this.ctx.createBuffer(1, roarLen, this.ctx.sampleRate);
    const roarCh = roarBuf.getChannelData(0);
    for (let i = 0; i < roarLen; i++) {
      roarCh[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / roarLen, 1.35);
    }
    const roarSrc = this.ctx.createBufferSource();
    roarSrc.buffer = roarBuf;
    const roarLp = this.ctx.createBiquadFilter();
    roarLp.type = 'lowpass';
    roarLp.frequency.setValueAtTime(1350, now);
    roarLp.frequency.exponentialRampToValueAtTime(140, now + 1.15);
    const roarGain = this.ctx.createGain();
    roarGain.gain.setValueAtTime(0.55 * atten, now);
    roarGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    roarSrc.connect(roarLp);
    roarLp.connect(roarGain);
    roarGain.connect(this.masterGain);
    roarSrc.start(now);

    // 3. Sharp shrapnel/metal crackle transient
    const crackLen = Math.floor(this.ctx.sampleRate * 0.36);
    const crackBuf = this.ctx.createBuffer(1, crackLen, this.ctx.sampleRate);
    const crackCh = crackBuf.getChannelData(0);
    for (let i = 0; i < crackLen; i++) {
      crackCh[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / crackLen, 2.4);
    }
    const crackSrc = this.ctx.createBufferSource();
    crackSrc.buffer = crackBuf;
    const crackBp = this.ctx.createBiquadFilter();
    crackBp.type = 'bandpass';
    crackBp.frequency.value = 2100;
    crackBp.Q.value = 0.9;
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.32 * atten, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    crackSrc.connect(crackBp);
    crackBp.connect(crackGain);
    crackGain.connect(this.masterGain);
    crackSrc.start(now);
  }

  public playPickup(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.18, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.24);
    });
  }

  public playMissionComplete(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.2, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.48);
    });
  }

  public playHorn(style: HornStyle = 'standard'): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const cfg: Record<HornStyle, { freqs: number[]; dur: number; wave: OscillatorType; gain: number }> = {
      standard: { freqs: [340, 425], dur: 0.22, wave: 'sawtooth', gain: 0.09 },
      dual_tone: { freqs: [265, 335], dur: 0.26, wave: 'sawtooth', gain: 0.1 },
      sport: { freqs: [465, 585], dur: 0.19, wave: 'triangle', gain: 0.1 },
      air_horn: { freqs: [185, 232, 278], dur: 0.42, wave: 'sawtooth', gain: 0.085 },
    };
    const c = cfg[style] ?? cfg.standard;
    c.freqs.forEach((freq) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = c.wave;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(c.gain, now);
      gain.gain.setValueAtTime(c.gain, now + c.dur * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.001, now + c.dur);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + c.dur + 0.02);
    });
  }

  public playIntroStinger(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [130.81, 196.0, 261.63, 329.63, 392.0];
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx < 2 ? 0.08 : 0.06, now + 0.35 + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 2.9);
    });
  }

  public playRadioChirp(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1420, now);
    osc.frequency.setValueAtTime(1780, now + 0.05);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playLockClick(success: boolean): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = success ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(success ? 1380 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(success ? 1860 : 140, now + 0.07);
    gain.gain.setValueAtTime(success ? 0.16 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playLockUnlock(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [987.77, 1318.51].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.18, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.2);
    });
  }

  public playGlassShatter(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.34);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.8);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    // Metallic crunch impact underneath glass
    this.playImpact(0.75);
  }

  public playCarAlarm(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t0 = now + i * 0.24;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(920, t0);
      osc.frequency.setValueAtTime(1180, t0 + 0.09);
      gain.gain.setValueAtTime(0.07, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.19);
    }
  }

  public playWastedStinger(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [196.0, 146.83, 110.0, 73.42];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + idx * 0.18 + 0.55);
      gain.gain.setValueAtTime(0.18, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.65);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.68);
    });
  }

  public playSkyZoomWhoosh(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.35);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.75);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.8);
  }

  public playCameraShutter(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2100, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.045);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playGunshot(distance = 0): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.18, 1 - distance / 75);

    // Sharp supersonic crack burst
    const len = Math.floor(this.ctx.sampleRate * 0.14);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, now);
    bp.Q.value = 0.85;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.38 * atten, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    // Low punchy barrel kick
    const kick = this.ctx.createOscillator();
    const kickGain = this.ctx.createGain();
    kick.type = 'triangle';
    kick.frequency.setValueAtTime(210, now);
    kick.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    kickGain.gain.setValueAtTime(0.26 * atten, now);
    kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    kick.connect(kickGain);
    kickGain.connect(this.masterGain);
    kick.start(now);
    kick.stop(now + 0.11);
  }

  public playBodyHit(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  /**
   * 播放帶嘉義在地語調（驚訝／憤怒）的行人語音台詞，若環境不支援 Web Speech API 則以 WebAudio 語氣音調提示
   */
  public speakPedestrianChiayiLine(
    text: string,
    emotion: 'surprised' | 'angry',
    pitch?: number,
    rate?: number
  ): void {
    if (this.muted || !text.trim()) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastSpeechMs < 1100) return;
    this.lastSpeechMs = nowMs;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
      try {
        const synth = window.speechSynthesis;
        if (synth.speaking || synth.pending) {
          synth.cancel();
        }
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'zh-TW';
        utter.pitch = pitch ?? (emotion === 'surprised' ? 1.16 : 0.94);
        utter.rate = rate ?? (emotion === 'angry' ? 1.14 : 1.18);
        utter.volume = 0.88;
        const voices = synth.getVoices?.() ?? [];
        const twVoice =
          voices.find((v) => /zh[-_]?TW/i.test(v.lang) || /Taiwan|繁體|國語|Mei-Jia|HsiaoChen|Yating/i.test(v.name)) ??
          voices.find((v) => /^zh/i.test(v.lang));
        if (twVoice) {
          utter.voice = twVoice;
        }
        synth.speak(utter);
        return;
      } catch {
        // Fallback to WebAudio vocal inflection below
      }
    }

    if (this.initialized && this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = emotion === 'angry' ? 'sawtooth' : 'triangle';
      const f0 = emotion === 'surprised' ? 310 : 195;
      const f1 = emotion === 'surprised' ? 540 : 145;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 0.16);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }

  public dispose(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.engineIntakeOsc?.stop();
      this.engineBassOsc?.stop();
      this.engineSampleLowSource?.stop();
      this.engineSampleMidSource?.stop();
      this.engineSampleHighSource?.stop();
      this.exhaustSource?.stop();
      this.roadTarmacSource?.stop();
      this.roadRumbleSource?.stop();
      this.roadGritSource?.stop();
      this.roadWaterSource?.stop();
      this.nitroSource?.stop();
      this.nitroWhineOsc?.stop();
      this.driftSource?.stop();
      this.sirenOsc?.stop();
      this.sirenLfo?.stop();
      this.spatialManager.dispose();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.initialized = false;
  }
}

/**
 * 空間化環境音效管理員：
 * 針對布袋魚市場與漁港區之海浪拍岸聲、漁船柴油引擎聲與魚市攤商喊賣人聲，
 * 依玩家位置與攝影機朝向動態調節距離衰減音量與立體聲左右聲道平衡 (StereoPannerNode)。
 */
export class SpatialAudioManager {
  private ctx: AudioContext | null = null;
  private emitters: SpatialEmitterDef[] = [...BUDAI_SPATIAL_AUDIO_EMITTERS];

  private oceanSource: AudioBufferSourceNode | null = null;
  private oceanSwellLfo: OscillatorNode | null = null;
  private oceanGain: GainNode | null = null;
  private oceanPanner: StereoPannerNode | null = null;

  private boatOsc: OscillatorNode | null = null;
  private boatSubOsc: OscillatorNode | null = null;
  private boatChugLfo: OscillatorNode | null = null;
  private boatGain: GainNode | null = null;
  private boatPanner: StereoPannerNode | null = null;

  private marketSource: AudioBufferSourceNode | null = null;
  private marketGain: GainNode | null = null;
  private marketPanner: StereoPannerNode | null = null;

  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  public setEmitters(next: SpatialEmitterDef[]): void {
    this.emitters = [...next];
  }

  public attach(ctx: AudioContext, master: GainNode, noiseBuffer: AudioBuffer): void {
    this.ctx = ctx;

    // 1. 海浪聲（低通粉紅噪音 + 0.18 Hz 浪湧濾波調變 + 立體聲平移）
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = noiseBuffer;
    oceanSrc.loop = true;
    const oceanLp = ctx.createBiquadFilter();
    oceanLp.type = 'lowpass';
    oceanLp.frequency.value = 340;
    const swellLfo = ctx.createOscillator();
    swellLfo.type = 'sine';
    swellLfo.frequency.value = 0.18;
    const swellDepth = ctx.createGain();
    swellDepth.gain.value = 115;
    swellLfo.connect(swellDepth);
    swellDepth.connect(oceanLp.frequency);

    const oceanG = ctx.createGain();
    oceanG.gain.value = 0;
    const oceanPan = ctx.createStereoPanner();
    oceanPan.pan.value = 0;

    oceanSrc.connect(oceanLp);
    oceanLp.connect(oceanG);
    oceanG.connect(oceanPan);
    oceanPan.connect(master);
    oceanSrc.start();
    swellLfo.start();

    this.oceanSource = oceanSrc;
    this.oceanSwellLfo = swellLfo;
    this.oceanGain = oceanG;
    this.oceanPanner = oceanPan;

    // 2. 漁船柴油引擎聲（雙頻低沉震盪 + 3.6 Hz 突突怠速脈衝 + 立體聲平移）
    const boatOsc = ctx.createOscillator();
    boatOsc.type = 'sawtooth';
    boatOsc.frequency.value = 28;
    const boatSub = ctx.createOscillator();
    boatSub.type = 'triangle';
    boatSub.frequency.value = 56;
    const boatLp = ctx.createBiquadFilter();
    boatLp.type = 'lowpass';
    boatLp.frequency.value = 175;
    boatLp.Q.value = 1.1;

    const chugLfo = ctx.createOscillator();
    chugLfo.type = 'sine';
    chugLfo.frequency.value = 3.6;
    const chugDepth = ctx.createGain();
    chugDepth.gain.value = 38;
    chugLfo.connect(chugDepth);
    chugDepth.connect(boatLp.frequency);

    const boatG = ctx.createGain();
    boatG.gain.value = 0;
    const boatPan = ctx.createStereoPanner();
    boatPan.pan.value = 0;

    boatOsc.connect(boatLp);
    boatSub.connect(boatLp);
    boatLp.connect(boatG);
    boatG.connect(boatPan);
    boatPan.connect(master);
    boatOsc.start();
    boatSub.start();
    chugLfo.start();

    this.boatOsc = boatOsc;
    this.boatSubOsc = boatSub;
    this.boatChugLfo = chugLfo;
    this.boatGain = boatG;
    this.boatPanner = boatPan;

    // 3. 布袋魚市場人聲喧鬧（中頻帶通群體聲噪 + 立體聲平移）
    const marketSrc = ctx.createBufferSource();
    marketSrc.buffer = noiseBuffer;
    marketSrc.loop = true;
    const marketBp = ctx.createBiquadFilter();
    marketBp.type = 'bandpass';
    marketBp.frequency.value = 760;
    marketBp.Q.value = 1.25;
    const marketG = ctx.createGain();
    marketG.gain.value = 0;
    const marketPan = ctx.createStereoPanner();
    marketPan.pan.value = 0;

    marketSrc.connect(marketBp);
    marketBp.connect(marketG);
    marketG.connect(marketPan);
    marketPan.connect(master);
    marketSrc.start();

    this.marketSource = marketSrc;
    this.marketGain = marketG;
    this.marketPanner = marketPan;

    // 4. 降雨沙沙聲
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer;
    rainSrc.loop = true;
    const rainBp = ctx.createBiquadFilter();
    rainBp.type = 'bandpass';
    rainBp.frequency.value = 2300;
    rainBp.Q.value = 0.7;
    const rainG = ctx.createGain();
    rainG.gain.value = 0;
    rainSrc.connect(rainBp);
    rainBp.connect(rainG);
    rainG.connect(master);
    rainSrc.start();

    this.rainSource = rainSrc;
    this.rainGain = rainG;
  }

  public update(
    listenerX: number,
    listenerZ: number,
    listenerYaw: number,
    district: string,
    worldHour: number,
    rainAmount: number,
    active: boolean
  ): void {
    const mix = computeHarborSpatialMix(
      listenerX,
      listenerZ,
      listenerYaw,
      district,
      worldHour,
      rainAmount,
      this.emitters
    );
    this.applyChannelGains(mix, active);
  }

  public applyChannelGains(
    mix: {
      ocean: { gain: number; pan: number };
      boat: { gain: number; pan: number };
      market: { gain: number; pan: number };
      rainPatter: number;
    },
    active: boolean
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.oceanGain?.gain.setTargetAtTime(active ? mix.ocean.gain * 0.072 : 0, now, 0.16);
    this.oceanPanner?.pan.setTargetAtTime(active ? mix.ocean.pan : 0, now, 0.12);

    this.boatGain?.gain.setTargetAtTime(active ? mix.boat.gain * 0.042 : 0, now, 0.18);
    this.boatPanner?.pan.setTargetAtTime(active ? mix.boat.pan : 0, now, 0.12);

    this.marketGain?.gain.setTargetAtTime(active ? mix.market.gain * 0.036 : 0, now, 0.18);
    this.marketPanner?.pan.setTargetAtTime(active ? mix.market.pan : 0, now, 0.12);

    this.rainGain?.gain.setTargetAtTime(active ? mix.rainPatter * 0.075 : 0, now, 0.16);
  }

  public dispose(): void {
    try {
      this.oceanSource?.stop();
      this.oceanSwellLfo?.stop();
      this.boatOsc?.stop();
      this.boatSubOsc?.stop();
      this.boatChugLfo?.stop();
      this.marketSource?.stop();
      this.rainSource?.stop();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
