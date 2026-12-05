import * as THREE from 'three';
import type { TimeOfDay, WeatherState } from '../types/game';

// ---------------------------------------------------------------------------
// 1. 連續日夜循環：以「遊戲小時」(0–24) 對多組關鍵色盤做平滑插值
//    不在每幀重建 PMREM 環境貼圖，只插值顏色／強度（貼圖由 engine 節流更新）
// ---------------------------------------------------------------------------

/** 24 真實分鐘完成一個完整的 24 小時日夜循環（1 分鐘 = 1 遊戲小時） */
export const GAME_DAY_MINUTES = 24;
export const DAY_HOURS_PER_SEC = 24 / (GAME_DAY_MINUTES * 60);

export function formatTimePhaseLabel(hourRaw: number): string {
  const h = ((hourRaw % 24) + 24) % 24;
  if (h < 5.0 || h >= 20.5) return '港灣霓虹夜色';
  if (h < 6.5) return '海港黎明破曉';
  if (h < 9.5) return '晨曦海風上午';
  if (h < 15.5) return '嘉義海風正午';
  if (h < 17.5) return '暖金海岸午後';
  if (h < 19.2) return '布袋黃金夕陽';
  return '暮色華燈初上';
}

export interface SkyFrame {
  sunPos: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunElevation: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  domeTint: THREE.Color;
  skyZenith: THREE.Color;
  skyHorizon: THREE.Color;
  skyGround: THREE.Color;
  starIntensity: number;
  exposureScale: number;
  waterBase: THREE.Color;
  waterSun: THREE.Color;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  lampEmissive: number;
  signEmissive: number;
  facadeEmissive: number;
  bloom: number;
}

interface PaletteDef {
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fog: number;
  fogDensity: number;
  skyZenith: number;
  skyHorizon: number;
  skyGround: number;
  star: number;
  exposure: number;
  waterBase: number;
  waterSun: number;
  waterDeep: number;
  waterShallow: number;
  lamp: number;
  sign: number;
  facade: number;
  bloom: number;
}

// 關鍵時間點（小時）。最後一筆 24 必須等於第一筆 0，讓循環首尾相接。
const KEYS_DEF: Array<{ hour: number; p: PaletteDef }> = [
  {
    hour: 0,
    p: {
      sunColor: 0x7c9ad8, sunIntensity: 0.85, sunPos: [-80, 90, -50],
      hemiSky: 0x263b68, hemiGround: 0x0f172a, hemiIntensity: 0.65,
      fog: 0x0b1529, fogDensity: 0.00102,
      skyZenith: 0x040918, skyHorizon: 0x16294b, skyGround: 0x080e1a, star: 1.0, exposure: 0.96,
      waterBase: 0x062438, waterSun: 0x88b4f0, waterDeep: 0x041626, waterShallow: 0x0a3b52,
      lamp: 3.1, sign: 1.45, facade: 0.92, bloom: 0.44,
    },
  },
  {
    hour: 5,
    p: {
      sunColor: 0x7c9ad8, sunIntensity: 0.85, sunPos: [-80, 90, -50],
      hemiSky: 0x263b68, hemiGround: 0x0f172a, hemiIntensity: 0.65,
      fog: 0x0b1529, fogDensity: 0.00102,
      skyZenith: 0x050b1d, skyHorizon: 0x1b3158, skyGround: 0x0a111f, star: 0.9, exposure: 0.96,
      waterBase: 0x062438, waterSun: 0x88b4f0, waterDeep: 0x041626, waterShallow: 0x0a3b52,
      lamp: 3.1, sign: 1.45, facade: 0.92, bloom: 0.44,
    },
  },
  {
    hour: 5.8, // 黎明破曉前（路燈尚亮）
    p: {
      sunColor: 0xffb37a, sunIntensity: 1.25, sunPos: [155, 22, -40],
      hemiSky: 0x7691b8, hemiGround: 0x262220, hemiIntensity: 0.72,
      fog: 0x9b7970, fogDensity: 0.00095,
      skyZenith: 0x1c3159, skyHorizon: 0xd98f72, skyGround: 0x222026, star: 0.25, exposure: 1.02,
      waterBase: 0x09384e, waterSun: 0xffc490, waterDeep: 0x052034, waterShallow: 0x146572,
      lamp: 2.1, sign: 0.88, facade: 0.36, bloom: 0.34,
    },
  },
  {
    hour: 6.8, // 晨光天亮（路燈自動熄滅）
    p: {
      sunColor: 0xffcf9a, sunIntensity: 1.82, sunPos: [145, 45, -40],
      hemiSky: 0xaad0ed, hemiGround: 0x413a32, hemiIntensity: 0.82,
      fog: 0xcca894, fogDensity: 0.0008,
      skyZenith: 0x2b629e, skyHorizon: 0xe8bc9b, skyGround: 0x2e353d, star: 0.0, exposure: 1.05,
      waterBase: 0x0c4f69, waterSun: 0xffd7ab, waterDeep: 0x072f46, waterShallow: 0x198591,
      lamp: 0, sign: 0.25, facade: 0.05, bloom: 0.22,
    },
  },
  {
    hour: 8.5, // 上午（日間關閉路燈）
    p: {
      sunColor: 0xfff1d6, sunIntensity: 2.1, sunPos: [110, 90, -30],
      hemiSky: 0x9bd2f8, hemiGround: 0x4a5248, hemiIntensity: 0.85,
      fog: 0x9fd3ef, fogDensity: 0.0006,
      skyZenith: 0x1e66ab, skyHorizon: 0xbfe2f7, skyGround: 0x354346, star: 0.0, exposure: 1.05,
      waterBase: 0x0a5e8a, waterSun: 0xfff8e6, waterDeep: 0x083e63, waterShallow: 0x16a3a8,
      lamp: 0, sign: 0.12, facade: 0.02, bloom: 0.15,
    },
  },
  {
    hour: 12.5, // 正午（海風晴空，白天路燈關閉）
    p: {
      sunColor: 0xfff6e5, sunIntensity: 2.15, sunPos: [70, 125, 60],
      hemiSky: 0x9bd2f8, hemiGround: 0x4a5248, hemiIntensity: 0.85,
      fog: 0x99cef0, fogDensity: 0.00056,
      skyZenith: 0x185fa6, skyHorizon: 0xcbe8fa, skyGround: 0x344348, star: 0.0, exposure: 1.04,
      waterBase: 0x0a5e8a, waterSun: 0xfff8e6, waterDeep: 0x083e63, waterShallow: 0x16a3a8,
      lamp: 0, sign: 0.08, facade: 0, bloom: 0.14,
    },
  },
  {
    hour: 16, // 午後（白天路燈關閉）
    p: {
      sunColor: 0xffe3b8, sunIntensity: 1.9, sunPos: [-40, 110, 70],
      hemiSky: 0x9ccbe9, hemiGround: 0x4a4a3e, hemiIntensity: 0.82,
      fog: 0x9ecbe6, fogDensity: 0.00062,
      skyZenith: 0x205d9b, skyHorizon: 0xcfe0eb, skyGround: 0x383e3b, star: 0.0, exposure: 1.06,
      waterBase: 0x0a5e8a, waterSun: 0xffe2b0, waterDeep: 0x083e63, waterShallow: 0x16a3a8,
      lamp: 0, sign: 0.12, facade: 0.02, bloom: 0.15,
    },
  },
  {
    hour: 17.5, // 傍晚入暮前（尚未點燈）
    p: {
      sunColor: 0xffc78a, sunIntensity: 1.85, sunPos: [-110, 62, 76],
      hemiSky: 0x90b6da, hemiGround: 0x423830, hemiIntensity: 0.8,
      fog: 0xbd9478, fogDensity: 0.00074,
      skyZenith: 0x244675, skyHorizon: 0xe6ab80, skyGround: 0x2e2928, star: 0.0, exposure: 1.08,
      waterBase: 0x0b4c68, waterSun: 0xffd29a, waterDeep: 0x072f46, waterShallow: 0x148290,
      lamp: 0, sign: 0.22, facade: 0.05, bloom: 0.18,
    },
  },
  {
    hour: 18, // 黃金夕陽（入夜點燈啟動）
    p: {
      sunColor: 0xffb56b, sunIntensity: 2.08, sunPos: [-140, 48, 80],
      hemiSky: 0x88b0d8, hemiGround: 0x3a322c, hemiIntensity: 0.78,
      fog: 0xc98468, fogDensity: 0.00082,
      skyZenith: 0x1e3557, skyHorizon: 0xf0ab76, skyGround: 0x24262c, star: 0.08, exposure: 1.11,
      waterBase: 0x0b435c, waterSun: 0xffcb8c, waterDeep: 0x072b42, waterShallow: 0x137d8c,
      lamp: 1.48, sign: 0.68, facade: 0.38, bloom: 0.27,
    },
  },
  {
    hour: 19.4, // 黃昏轉夜
    p: {
      sunColor: 0xd98a7a, sunIntensity: 1.1, sunPos: [-140, 30, 60],
      hemiSky: 0x6f86b0, hemiGround: 0x2f2a2a, hemiIntensity: 0.62,
      fog: 0x7d6478, fogDensity: 0.00095,
      skyZenith: 0x111d3a, skyHorizon: 0x7c586d, skyGround: 0x171824, star: 0.65, exposure: 1.0,
      waterBase: 0x0a3350, waterSun: 0xe89a8a, waterDeep: 0x061a2e, waterShallow: 0x135870,
      lamp: 2.45, sign: 1.15, facade: 0.68, bloom: 0.36,
    },
  },
  {
    hour: 20.6, // 港灣霓虹夜
    p: {
      sunColor: 0x7c9ad8, sunIntensity: 0.85, sunPos: [-80, 90, -50],
      hemiSky: 0x263b68, hemiGround: 0x0f172a, hemiIntensity: 0.65,
      fog: 0x0b1529, fogDensity: 0.00102,
      skyZenith: 0x040918, skyHorizon: 0x16294b, skyGround: 0x080e1a, star: 1.0, exposure: 0.96,
      waterBase: 0x062438, waterSun: 0x88b4f0, waterDeep: 0x041626, waterShallow: 0x0a3b52,
      lamp: 3.1, sign: 1.45, facade: 0.92, bloom: 0.44,
    },
  },
  {
    hour: 24,
    p: {
      sunColor: 0x7c9ad8, sunIntensity: 0.85, sunPos: [-80, 90, -50],
      hemiSky: 0x263b68, hemiGround: 0x0f172a, hemiIntensity: 0.65,
      fog: 0x0b1529, fogDensity: 0.00102,
      skyZenith: 0x040918, skyHorizon: 0x16294b, skyGround: 0x080e1a, star: 1.0, exposure: 0.96,
      waterBase: 0x062438, waterSun: 0x88b4f0, waterDeep: 0x041626, waterShallow: 0x0a3b52,
      lamp: 3.1, sign: 1.45, facade: 0.92, bloom: 0.44,
    },
  },
];

interface KeyColors {
  hour: number;
  sunPos: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fog: THREE.Color;
  fogDensity: number;
  skyZenith: THREE.Color;
  skyHorizon: THREE.Color;
  skyGround: THREE.Color;
  star: number;
  exposure: number;
  waterBase: THREE.Color;
  waterSun: THREE.Color;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  lamp: number;
  sign: number;
  facade: number;
  bloom: number;
}

const KEYS: KeyColors[] = KEYS_DEF.map(({ hour, p }) => ({
  hour,
  sunPos: new THREE.Vector3(...p.sunPos),
  sunColor: new THREE.Color(p.sunColor),
  sunIntensity: p.sunIntensity,
  hemiSky: new THREE.Color(p.hemiSky),
  hemiGround: new THREE.Color(p.hemiGround),
  hemiIntensity: p.hemiIntensity,
  fog: new THREE.Color(p.fog),
  fogDensity: p.fogDensity,
  skyZenith: new THREE.Color(p.skyZenith),
  skyHorizon: new THREE.Color(p.skyHorizon),
  skyGround: new THREE.Color(p.skyGround),
  star: p.star,
  exposure: p.exposure,
  waterBase: new THREE.Color(p.waterBase),
  waterSun: new THREE.Color(p.waterSun),
  waterDeep: new THREE.Color(p.waterDeep),
  waterShallow: new THREE.Color(p.waterShallow),
  lamp: p.lamp,
  sign: p.sign,
  facade: p.facade,
  bloom: p.bloom,
}));

const GREY = new THREE.Color(0x6b737c);
const STORM_SKY = new THREE.Color(0x6e85a3);
const STORM_FOG = new THREE.Color(0x7c90a8);
const HAZE_FOG = new THREE.Color(0x9a9384);
const HAZE_SKY = new THREE.Color(0xaba393);
const WHITE = new THREE.Color(0xffffff);
const DARK_WATER = new THREE.Color(0x0a1a24);
const _daySunVec = new THREE.Vector3();
const _moonSunVec = new THREE.Vector3(-80, 92, -48);
const _atmoMixColor = new THREE.Color();

export function createSkyFrame(): SkyFrame {
  return {
    sunPos: new THREE.Vector3(),
    sunColor: new THREE.Color(),
    sunIntensity: 1,
    sunElevation: 0.4,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 1,
    fogColor: new THREE.Color(),
    fogDensity: 0.0008,
    domeTint: new THREE.Color(1, 1, 1),
    skyZenith: new THREE.Color(0x1e3557),
    skyHorizon: new THREE.Color(0xf0ab76),
    skyGround: new THREE.Color(0x24262c),
    starIntensity: 0,
    exposureScale: 1.0,
    waterBase: new THREE.Color(),
    waterSun: new THREE.Color(),
    waterDeep: new THREE.Color(),
    waterShallow: new THREE.Color(),
    lampEmissive: 1,
    signEmissive: 0.5,
    facadeEmissive: 0.1,
    bloom: 0.2,
  };
}

export interface WeatherLevels {
  cloud: number; // 0–1 雲量
  rain: number; // 0–1 降雨強度
  storm: number; // 0–1 雷陣雨（閃電與強風）
  haze: number; // 0–1 霧霾濃度
  wetness: number; // 0–1 路面濕滑反光強度
}

/** 依遊戲小時與天氣強度，把目前天空狀態寫入 out（不配置新物件）。 */
export function sampleSky(
  out: SkyFrame,
  hourRaw: number,
  w: WeatherLevels,
  flash: number
): void {
  const hour = ((hourRaw % 24) + 24) % 24;

  // 找到所在區段
  let i = 0;
  while (i < KEYS.length - 2 && hour >= KEYS[i + 1].hour) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const span = Math.max(1e-6, b.hour - a.hour);
  const t = THREE.MathUtils.clamp((hour - a.hour) / span, 0, 1);
  const e = t * t * (3 - 2 * t); // smoothstep 讓過渡更自然

  // 連續太陽軌道角（06:00 東升 → 12:00 天頂 → 18:00 西落 → 00:00 子夜）
  const sunAngle = ((hour - 6) / 24) * Math.PI * 2;
  const sinElev = Math.sin(sunAngle);
  out.sunElevation = sinElev;
  const dayArcBlend = THREE.MathUtils.smoothstep(sinElev, -0.22, 0.12);
  _daySunVec.set(
    Math.cos(sunAngle) * 168,
    Math.max(14, sinElev * 136),
    42 + Math.sin(sunAngle * 0.5 + 0.5) * 44
  );
  _moonSunVec.set(
    -Math.cos(sunAngle) * 95,
    92 + Math.cos(sunAngle) * 18,
    -48
  );
  out.sunPos.lerpVectors(_moonSunVec, _daySunVec, dayArcBlend);

  out.sunColor.lerpColors(a.sunColor, b.sunColor, e);
  const baseSun = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, e);
  out.hemiSky.lerpColors(a.hemiSky, b.hemiSky, e);
  out.hemiGround.lerpColors(a.hemiGround, b.hemiGround, e);
  const baseHemi = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, e);
  out.fogColor.lerpColors(a.fog, b.fog, e);
  const baseFog = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, e);
  out.skyZenith.lerpColors(a.skyZenith, b.skyZenith, e);
  out.skyHorizon.lerpColors(a.skyHorizon, b.skyHorizon, e);
  out.skyGround.lerpColors(a.skyGround, b.skyGround, e);
  const baseStar = THREE.MathUtils.lerp(a.star, b.star, e);
  out.exposureScale = THREE.MathUtils.lerp(a.exposure, b.exposure, e);
  out.waterBase.lerpColors(a.waterBase, b.waterBase, e);
  out.waterSun.lerpColors(a.waterSun, b.waterSun, e);
  out.waterDeep.lerpColors(a.waterDeep, b.waterDeep, e);
  out.waterShallow.lerpColors(a.waterShallow, b.waterShallow, e);
  const baseBloom = THREE.MathUtils.lerp(a.bloom, b.bloom, e);
  out.lampEmissive = THREE.MathUtils.lerp(a.lamp, b.lamp, e);
  out.signEmissive = THREE.MathUtils.lerp(a.sign, b.sign, e);
  out.facadeEmissive = THREE.MathUtils.lerp(a.facade, b.facade, e);

  // ---- 動態天氣修正（晴朗 / 多雲時陰 / 雷陣雨 / 霧霾） ----
  // 確保下雨與雷陣雨保持清晰能見度與路標對比，不再因霧霾疊加或過度壓暗而遮蔽視線
  const { cloud: c, rain: r, storm: s, haze: h } = w;
  const rainFactor = Math.max(r, s);
  const desat = Math.min(0.62, 0.24 * c + 0.26 * r + 0.30 * s + 0.32 * h);
  const pureHaze = Math.max(0, h * (1 - 0.55 * rainFactor));

  out.sunIntensity = Math.max(0.42, baseSun * (1 - 0.22 * c - 0.20 * r - 0.24 * s - 0.28 * h));
  out.hemiIntensity =
    Math.max(
      Math.min(baseHemi * 0.94, 0.62),
      baseHemi * (1 - 0.02 * c + 0.14 * r + 0.08 * s - 0.06 * h)
    ) +
    flash * 0.95;
  out.exposureScale = Math.min(1.24, out.exposureScale * (1 + 0.09 * r + 0.05 * s + 0.02 * c));
  out.fogDensity = baseFog * (1 + 0.22 * c + 0.26 * r + 0.30 * s + 3.0 * pureHaze);
  out.bloom = baseBloom * (1 - 0.28 * rainFactor - 0.16 * h);
  out.starIntensity = Math.max(0, baseStar * (1 - Math.min(1, 0.85 * c + r + s + 0.65 * h)));
  if (rainFactor > 0.25) {
    // 降雨期間自動啟用路燈與車燈照明，強化濕潤路面反光與辨識度
    out.lampEmissive = Math.max(out.lampEmissive, Math.min(2.2, (rainFactor - 0.22) * 2.1));
    out.signEmissive = Math.max(out.signEmissive, Math.min(1.0, 0.35 + rainFactor * 0.55));
    out.facadeEmissive = Math.max(out.facadeEmissive, rainFactor * 0.36);
  }

  _atmoMixColor.copy(GREY).lerp(STORM_SKY, Math.min(1, rainFactor * 0.85));
  out.sunColor.lerp(_atmoMixColor, desat * 0.42);
  out.hemiSky.lerp(_atmoMixColor, desat * 0.36);
  _atmoMixColor.copy(GREY).lerp(STORM_FOG, Math.min(1, rainFactor * 0.9));
  out.fogColor.lerp(_atmoMixColor, Math.min(0.48, desat * 0.56));
  out.skyZenith.lerp(_atmoMixColor, Math.min(0.68, desat * 0.78));
  out.skyHorizon.lerp(_atmoMixColor, Math.min(0.62, desat * 0.72));
  out.skyGround.lerp(GREY, Math.min(0.48, desat * 0.54));
  if (h > 0.01) {
    const hazeBlend = Math.min(0.72, h * (1 - 0.4 * rainFactor) * 0.72);
    out.fogColor.lerp(HAZE_FOG, hazeBlend);
    out.skyHorizon.lerp(HAZE_FOG, hazeBlend * 0.86);
    out.skyZenith.lerp(HAZE_SKY, hazeBlend * 0.7);
    out.hemiSky.lerp(HAZE_SKY, hazeBlend * 0.7);
    out.sunColor.lerp(HAZE_SKY, hazeBlend * 0.62);
  }
  if (flash > 0) {
    out.fogColor.lerp(WHITE, flash * 0.28);
    out.skyZenith.lerp(WHITE, flash * 0.26);
    out.skyHorizon.lerp(WHITE, flash * 0.32);
  }

  out.domeTint.setRGB(
    1 - desat * 0.2 - h * 0.06,
    1 - desat * 0.18 - h * 0.08,
    1 - desat * 0.12 - h * 0.14
  );

  out.waterBase.lerp(DARK_WATER, Math.min(0.42, 0.24 * s + 0.12 * r + 0.08 * h));
  out.waterSun.lerp(GREY, desat * 0.28);
}

/** 遊戲小時 → 環境貼圖所用的三種預設（黎明與黃昏共用 sunset 貼圖）。 */
export function presetForHour(hourRaw: number): TimeOfDay {
  const h = ((hourRaw % 24) + 24) % 24;
  if (h < 5.5 || h >= 20) return 'night';
  if (h >= 8 && h < 16.5) return 'noon';
  return 'sunset';
}

/** 預設名稱 → 代表性遊戲小時（給標題畫面與 T 鍵切換使用）。 */
export function hourForPreset(tod: TimeOfDay): number {
  if (tod === 'noon') return 12.5;
  if (tod === 'night') return 22;
  return 18;
}

// ---------------------------------------------------------------------------
// 2. 天氣狀態機：平滑過渡，隨機停留時間，雷陣雨時出現閃電與濕滑路面
// ---------------------------------------------------------------------------

export const WEATHER_LABEL: Record<WeatherState, string> = {
  clear: '晴朗',
  overcast: '多雲時陰',
  thunderstorm: '雷陣雨',
  haze: '霧霾',
};

const WEATHER_TARGET: Record<WeatherState, WeatherLevels> = {
  clear: { cloud: 0, rain: 0, storm: 0, haze: 0, wetness: 0 },
  overcast: { cloud: 0.85, rain: 0, storm: 0, haze: 0.12, wetness: 0.14 },
  thunderstorm: { cloud: 1, rain: 1, storm: 1, haze: 0.06, wetness: 1 },
  haze: { cloud: 0.35, rain: 0, storm: 0, haze: 1, wetness: 0.04 },
};

const WEATHER_NEXT: Record<WeatherState, Array<[WeatherState, number]>> = {
  clear: [['clear', 0.28], ['overcast', 0.38], ['haze', 0.22], ['thunderstorm', 0.12]],
  overcast: [['clear', 0.3], ['overcast', 0.22], ['thunderstorm', 0.32], ['haze', 0.16]],
  thunderstorm: [['overcast', 0.5], ['clear', 0.25], ['haze', 0.12], ['thunderstorm', 0.13]],
  haze: [['clear', 0.35], ['overcast', 0.38], ['haze', 0.17], ['thunderstorm', 0.1]],
};

const randRange = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

export interface WeatherTransitionSummary {
  current: WeatherState;
  currentLabel: string;
  next: WeatherState | null;
  nextLabel: string | null;
  isTransitioning: boolean;
  stageCountdownSec: number;
}

export class WeatherDirector {
  state: WeatherState = 'clear';
  readonly levels: WeatherLevels = { cloud: 0, rain: 0, storm: 0, haze: 0, wetness: 0 };
  flash = 0;
  private target: WeatherLevels = { ...WEATHER_TARGET.clear };
  private stateTimer = randRange(58, 98); // 真實秒數（更活躍的動態天氣輪替）
  private thunderTimer = 0;
  private transitionQueue: WeatherState[] = [];
  private stageHoldSec = 14;

  /** 查詢目前排隊中的分段天氣過場步驟數 */
  getTransitionQueueLength(): number {
    return this.transitionQueue.length;
  }

  /** 查詢目前動態天氣階段過場狀態與濕滑演化摘要 */
  getTransitionSummary(): WeatherTransitionSummary {
    const queuedNext = this.transitionQueue.length > 0 ? this.transitionQueue[0] : null;
    const settling =
      Math.abs(this.target.cloud - this.levels.cloud) > 0.06 ||
      Math.abs(this.target.rain - this.levels.rain) > 0.06 ||
      Math.abs(this.target.wetness - this.levels.wetness) > 0.06 ||
      Math.abs(this.target.haze - this.levels.haze) > 0.06;
    return {
      current: this.state,
      currentLabel: WEATHER_LABEL[this.state],
      next: queuedNext,
      nextLabel: queuedNext ? WEATHER_LABEL[queuedNext] : null,
      isTransitioning: queuedNext !== null || settling,
      stageCountdownSec: Math.max(0, Math.ceil(this.stateTimer)),
    };
  }

  /** 手動切換天氣（測試與選單用）：立即推進大半過渡強度，其餘平滑補齊，讓視覺與抓地力即時有感。 */
  force(next: WeatherState): void {
    this.transitionQueue.length = 0;
    this.state = next;
    this.target = WEATHER_TARGET[next];
    this.stateTimer = randRange(75, 130);
    // Snap 80% immediately on manual toggle so rain, wet asphalt sheen, and haze appear right away
    this.levels.cloud += (this.target.cloud - this.levels.cloud) * 0.8;
    this.levels.rain += (this.target.rain - this.levels.rain) * 0.8;
    this.levels.storm += (this.target.storm - this.levels.storm) * 0.8;
    this.levels.haze += (this.target.haze - this.levels.haze) * 0.8;
    this.levels.wetness += (this.target.wetness - this.levels.wetness) * 0.8;
    if (next === 'thunderstorm') {
      this.flash = 0.85;
      this.thunderTimer = randRange(5, 11);
    }
  }

  /**
   * 啟動連續動態天氣過場序列（例如：晴朗 → 多雲時陰 → 雷陣雨）
   * 每個階段會依 stageDurationSec 平滑演進並更新路面濕滑度與反射係數
   */
  startTransitionSequence(sequence: WeatherState[], stageDurationSec = 12): WeatherState | null {
    if (sequence.length === 0) return null;
    this.stageHoldSec = Math.max(1.5, stageDurationSec);
    const [first, ...rest] = sequence;
    this.transitionQueue = [...rest];
    if (first === this.state && rest.length > 0) {
      const next = this.transitionQueue.shift()!;
      this.state = next;
      this.target = WEATHER_TARGET[next];
      this.stateTimer = this.stageHoldSec;
      return next;
    }
    this.state = first;
    this.target = WEATHER_TARGET[first];
    this.stateTimer = this.stageHoldSec;
    return first;
  }

  /**
   * 平滑轉換至目標天氣：若從晴朗轉雷陣雨（或反之），自動安插「多雲時陰」過場階段
   */
  transitionTo(next: WeatherState, stageDurationSec = 12): WeatherState | null {
    if (next === this.state && this.transitionQueue.length === 0) return null;
    if (
      (this.state === 'clear' && next === 'thunderstorm') ||
      (this.state === 'thunderstorm' && next === 'clear')
    ) {
      return this.startTransitionSequence(['overcast', next], stageDurationSec);
    }
    return this.startTransitionSequence([next], stageDurationSec);
  }

  /** 回傳天氣是否在這一幀切換（供 UI 提示）。 */
  update(dt: number): WeatherState | null {
    let changed: WeatherState | null = null;

    this.stateTimer -= dt;
    if (this.stateTimer <= 0) {
      if (this.transitionQueue.length > 0) {
        const next = this.transitionQueue.shift()!;
        this.stateTimer = this.transitionQueue.length > 0 ? this.stageHoldSec : randRange(62, 110);
        if (next !== this.state) {
          this.state = next;
          this.target = WEATHER_TARGET[next];
          changed = next;
          if (next === 'thunderstorm') {
            this.thunderTimer = randRange(3.5, 8);
          }
        }
      } else {
        this.stateTimer = randRange(58, 98);
        let next = this.pickNext();
        // 自然天氣演變：晴朗不直接跳暴雨、暴雨不直接跳晴朗，先經多雲過渡累積雲層／逐漸放晴
        if (
          (this.state === 'clear' && next === 'thunderstorm') ||
          (this.state === 'thunderstorm' && next === 'clear')
        ) {
          this.transitionQueue.push(next);
          next = 'overcast';
          this.stageHoldSec = randRange(14, 24);
          this.stateTimer = this.stageHoldSec;
        }
        if (next !== this.state) {
          this.state = next;
          this.target = WEATHER_TARGET[next];
          changed = next;
          if (next === 'thunderstorm') {
            this.thunderTimer = randRange(3.5, 8);
          }
        }
      }
    }

    const cloudRate = this.target.cloud > this.levels.cloud ? 0.95 : 0.72;
    const kc = 1 - Math.exp(-cloudRate * dt);
    const kr = 1 - Math.exp(-0.88 * dt);
    const wetRate = this.target.wetness > this.levels.wetness ? 0.9 : 0.4; // 雨停後路面較慢乾燥
    const kw = 1 - Math.exp(-wetRate * dt);

    this.levels.cloud += (this.target.cloud - this.levels.cloud) * kc;
    this.levels.rain += (this.target.rain - this.levels.rain) * kr;
    this.levels.storm += (this.target.storm - this.levels.storm) * kr;
    this.levels.haze += (this.target.haze - this.levels.haze) * kc;
    this.levels.wetness += (this.target.wetness - this.levels.wetness) * kw;

    if (this.state === 'thunderstorm' && this.levels.storm > 0.35) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.flash = 1;
        this.thunderTimer = randRange(5.5, 14);
      }
    }
    this.flash = Math.max(0, this.flash - dt * 3.5);

    return changed;
  }

  private pickNext(): WeatherState {
    const options = WEATHER_NEXT[this.state];
    const total = options.reduce((sum, [, w]) => sum + w, 0);
    let roll = Math.random() * total;
    for (const [s, w] of options) {
      roll -= w;
      if (roll <= 0) return s;
    }
    return options[0][0];
  }
}

// ---------------------------------------------------------------------------
// 3. 雨幕：單一 LineSegments + drawRange，每幀只更新一個 BufferAttribute
// ---------------------------------------------------------------------------

export class RainSystem {
  readonly object: THREE.LineSegments;
  private readonly count: number;
  private readonly radius: number;
  private readonly innerExclusion: number;
  private readonly height: number;
  private readonly rel: Float32Array; // 相對攝影機的 x,y,z
  private readonly speed: Float32Array;
  private readonly positions: Float32Array;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.LineBasicMaterial;

  constructor(count: number, radius = 34, height = 24) {
    this.count = count;
    this.radius = radius;
    this.innerExclusion = 4.4;
    this.height = height;
    this.rel = new Float32Array(count * 3);
    this.speed = new Float32Array(count);
    this.positions = new Float32Array(count * 6);

    for (let i = 0; i < count; i++) {
      this.spawnOffset(i, Math.random() * height);
      this.speed[i] = randRange(24, 34);
    }

    this.geometry = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(this.positions, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', attr);
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    this.object = new THREE.LineSegments(this.geometry, this.material);
    this.object.frustumCulled = false;
    this.object.renderOrder = 10;
    this.object.visible = false;
  }

  private spawnOffset(index: number, yPos: number): void {
    const j = index * 3;
    const r = this.innerExclusion + Math.sqrt(Math.random()) * (this.radius - this.innerExclusion);
    const theta = Math.random() * Math.PI * 2;
    this.rel[j] = Math.cos(theta) * r;
    this.rel[j + 1] = yPos;
    this.rel[j + 2] = Math.sin(theta) * r;
  }

  /** amount: 0–1；indoor 時傳 0 即可隱藏。 */
  update(dt: number, center: THREE.Vector3, amount: number, windX: number): void {
    if (amount < 0.02) {
      this.object.visible = false;
      return;
    }
    this.object.visible = true;
    // 柔和半透明雨絲，避免過度遮擋前方道路與車輛視野
    this.material.opacity = 0.14 + 0.24 * amount;

    const active = Math.min(this.count, Math.floor(this.count * Math.min(0.76, amount * 0.76)));
    this.geometry.setDrawRange(0, active * 2);

    const streak = 0.95 + 0.65 * amount;
    const cx = center.x;
    const cy = center.y;
    const cz = center.z;
    const rel = this.rel;
    const pos = this.positions;
    const speed = this.speed;
    const H = this.height;

    for (let i = 0; i < active; i++) {
      const j = i * 3;
      rel[j + 1] -= speed[i] * dt;
      if (rel[j + 1] < -2) {
        this.spawnOffset(i, H);
      }
      const x = cx + rel[j];
      const y = cy + rel[j + 1];
      const z = cz + rel[j + 2];
      const p = i * 6;
      pos[p] = x;
      pos[p + 1] = y;
      pos[p + 2] = z;
      pos[p + 3] = x + windX * 0.035;
      pos[p + 4] = y - streak;
      pos[p + 5] = z;
    }

    this.geometry.attributes.position.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
