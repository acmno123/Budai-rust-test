import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Compass,
  Crosshair,
  GraduationCap,
  Layers,
  Map as MapIcon,
  MapPin,
  Minus,
  Mountain,
  Navigation,
  Plus,
  RotateCcw,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import {
  BUDAI_BUILDING_FOOTPRINTS,
  BUDAI_FISHPONDS,
  BUDAI_GRASSLANDS,
  BUDAI_LANDMARKS,
  BUDAI_PADDY_FIELDS,
  BUDAI_SCHOOL_CAMPUSES,
  BUDAI_SMALL_STREAMS,
  HWY61_CONNECTORS,
  HWY61_INTERCHANGES,
  HWY61_RAMPS,
  HWY61_X,
  ROAD_AVENUES_X,
  ROAD_SPANS,
  ROAD_STREETS_Z,
  WORLD_BOUNDS,
} from '../game/budaiWorld';
import {
  BUDAI_NARROW_ROADS,
  BUDAI_PEDESTRIAN_STREETS,
  CHIAYI_COUNTY_FISHPONDS,
  CHIAYI_COUNTY_GRASSLANDS,
  CHIAYI_COUNTY_LANDMARKS,
  CHIAYI_COUNTY_PADDY_FIELDS,
  CHIAYI_COUNTY_ROADS,
  getChiayiTerrainHeight,
  getFourLaneMedianSegments,
  HWY61_RAMP_OFFSET,
} from '../game/worldLayout';
import { useI18n } from '../i18n/I18nContext';
import { LandmarkDef, MinimapBlip, MissionState, StoryState } from '../types/game';

interface BudaiFullMapModalProps {
  playerX: number;
  playerZ: number;
  playerYaw?: number;
  gpsTarget: { x: number; z: number; name: string } | null;
  blips?: MinimapBlip[];
  mission?: MissionState;
  story?: StoryState;
  onSetGps: (x: number, z: number, name: string) => void;
  onFastTravel: (x: number, z: number, name: string) => void;
  onClearGps: () => void;
  onClose: () => void;
  worldClock?: string;
  weatherLabel?: string;
}

interface NavPoint {
  x: number;
  z: number;
}

const CANVAS_W = 800;
const CANVAS_H = 480;
const WORLD_W = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
const WORLD_H = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
const DEFAULT_CENTER_X = (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) * 0.5;
const DEFAULT_CENTER_Z = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) * 0.5;
const MIN_ZOOM = 1;
const MAX_ZOOM = 48;
const MEDIAN_SEGMENTS = getFourLaneMedianSegments();

function nearestValue(val: number, list: number[]): number {
  let best = list[0];
  let bestD = Math.abs(val - best);
  for (const item of list) {
    const d = Math.abs(val - item);
    if (d < bestD) {
      best = item;
      bestD = d;
    }
  }
  return best;
}

function computeNavigationRoute(
  px: number,
  pz: number,
  tx: number,
  tz: number
): { waypoints: NavPoint[]; distanceMeters: number; instruction: string } {
  const pts: NavPoint[] = [{ x: px, z: pz }];
  const dz = tz - pz;
  const dx = tx - px;
  const straightDist = Math.hypot(dx, dz);

  if (straightDist < 120) {
    pts.push({ x: tx, z: tz });
    return {
      waypoints: pts,
      distanceMeters: Math.round(straightDist),
      instruction: `前方約 ${Math.round(straightDist)}m 抵達目的地`,
    };
  }

  // Long cross-county navigation (eastward to Puzi / Taibao / Chiayi / Alishan)
  if (Math.max(px, tx) > 5500 || Math.min(pz, tz) < -5500) {
    const isAlpine = Math.max(px, tx) > 36000;
    const isMidCounty = Math.max(px, tx) > 15000 && !isAlpine;
    const hub1 = { x: 9245, z: -7600 }; // Puzi Tai82 junction
    const hub2 = { x: 29980, z: -11360 }; // Chiayi Central Fountain
    const hub3 = { x: 44995, z: -7260 }; // Chukou Alishan Gateway

    if (px < 5000 && tx > 6000) {
      pts.push({ x: 1056, z: -4020 });
      pts.push(hub1);
    }
    if (Math.max(px, tx) > 17000 && Math.min(px, tx) < 30000) {
      pts.push(hub2);
    }
    if (isAlpine) {
      if (px < 28000) pts.push(hub2);
      pts.push(hub3);
    }
    pts.push({ x: tx, z: tz });

    let totalLen = 0;
    for (let i = 1; i < pts.length; i++) {
      totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }
    const routeName = isAlpine
      ? '台18線阿里山公路 / 台3線山道'
      : isMidCounty
        ? '台82線快速道路 / 縣168線'
        : '台17線 / 嘉義海線公路';
    return {
      waypoints: pts,
      distanceMeters: Math.round(totalLen),
      instruction: `沿${routeName}前往，全程 ${(totalLen / 1000).toFixed(1)} km`,
    };
  }

  if (Math.abs(dz) > 750) {
    let entryInter = HWY61_INTERCHANGES[0];
    let exitInter = HWY61_INTERCHANGES[0];
    let bestEntryD = Infinity;
    let bestExitD = Infinity;
    const entryRampX = px < HWY61_X ? HWY61_X - HWY61_RAMP_OFFSET : HWY61_X + HWY61_RAMP_OFFSET;
    const exitRampX = tx < HWY61_X ? HWY61_X - HWY61_RAMP_OFFSET : HWY61_X + HWY61_RAMP_OFFSET;
    for (const ic of HWY61_INTERCHANGES) {
      const de = Math.hypot(px - entryRampX, pz - ic.zCross);
      if (de < bestEntryD) {
        bestEntryD = de;
        entryInter = ic;
      }
      const dxit = Math.hypot(tx - exitRampX, tz - ic.zCross);
      if (dxit < bestExitD) {
        bestExitD = dxit;
        exitInter = ic;
      }
    }

    const useHwy61 = entryInter.zCross !== exitInter.zCross && straightDist > 1100;
    const corridorX = useHwy61 ? HWY61_X : 1056;
    const corridorLabel = useHwy61 ? '台61線西濱快速道路' : '台17線四線道';

    if (useHwy61) {
      pts.push({ x: entryRampX, z: entryInter.zCross });
      pts.push({ x: corridorX, z: entryInter.zCross });
      pts.push({ x: corridorX, z: exitInter.zCross });
      pts.push({ x: exitRampX, z: exitInter.zCross });
    } else {
      const entryZ = nearestValue(pz, ROAD_STREETS_Z);
      const exitZ = nearestValue(tz, ROAD_STREETS_Z);
      pts.push({ x: px, z: entryZ });
      pts.push({ x: corridorX, z: entryZ });
      pts.push({ x: corridorX, z: exitZ });
    }
    pts.push({ x: tx, z: tz });

    let totalLen = 0;
    for (let i = 1; i < pts.length; i++) {
      totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }
    const nsDir = dz > 0 ? '南下' : '北上';
    return {
      waypoints: pts,
      distanceMeters: Math.round(totalLen),
      instruction: `沿${corridorLabel}${nsDir}，預估路程 ${(totalLen / 1000).toFixed(2)} km`,
    };
  }

  const roadX = nearestValue(px, ROAD_AVENUES_X);
  const roadZ = nearestValue(tz, ROAD_STREETS_Z);
  if (Math.abs(px - roadX) < 350 && Math.abs(tz - roadZ) < 350) {
    pts.push({ x: roadX, z: pz });
    pts.push({ x: roadX, z: roadZ });
  } else {
    pts.push({ x: tx, z: pz });
  }
  pts.push({ x: tx, z: tz });

  let totalLen = 0;
  for (let i = 1; i < pts.length; i++) {
    totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  }
  const dirLabel =
    Math.abs(dx) > Math.abs(dz)
      ? dx > 0
        ? '向東行駛'
        : '向西行駛'
      : dz > 0
        ? '向南行駛'
        : '向北行駛';
  return {
    waypoints: pts,
    distanceMeters: Math.round(totalLen),
    instruction: `依路口導引${dirLabel}約 ${Math.round(totalLen)}m`,
  };
}

const LABEL_CONFIG: Record<string, { text: string; dx: number; dy: number; align: CanvasTextAlign }> = {
  fish_market: { text: '觀光魚市', dx: 7, dy: -8, align: 'left' },
  high_heel: { text: '高跟鞋教堂', dx: -7, dy: -8, align: 'right' },
  commercial_port: { text: '布袋商港', dx: 0, dy: 12, align: 'center' },
  lighthouse: { text: '防波堤燈塔', dx: 7, dy: 0, align: 'left' },
  zhounan_salt: { text: '洲南鹽場', dx: 8, dy: -6, align: 'left' },
  guogou_temple: { text: '過溝建德宮', dx: 7, dy: 4, align: 'left' },
  xinwen_village: { text: '新塭聚落', dx: 7, dy: 4, align: 'left' },
  guogou_wind: { text: '北岸風電', dx: -7, dy: -4, align: 'right' },
  daliao_village: { text: '大寮振寮', dx: 7, dy: -8, align: 'left' },
  haomeili: { text: '好美里彩繪村', dx: 7, dy: -6, align: 'left' },
  wetland: { text: '好美寮保護區', dx: 7, dy: 6, align: 'left' },
  hwy61: { text: '台61交流道', dx: 8, dy: -8, align: 'left' },
  beimen_nankunshen: { text: '南鯤鯓代天府', dx: 7, dy: 2, align: 'left' },
  beimen_crystal_church: { text: '北門水晶教堂', dx: 7, dy: 0, align: 'left' },
  beimen_jingzijiao_salt: { text: '井仔腳瓦盤鹽田', dx: 7, dy: 0, align: 'left' },
  gun_shop: { text: '戰術軍械行(槍店)', dx: -7, dy: 0, align: 'right' },
};

export const BudaiFullMapModal: React.FC<BudaiFullMapModalProps> = ({
  playerX,
  playerZ,
  playerYaw = 0,
  gpsTarget,
  blips = [],
  mission,
  story,
  onSetGps,
  onFastTravel,
  onClearGps,
  onClose,
  worldClock,
  weatherLabel,
}) => {
  const { t, lang } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [landmarkFilter, setLandmarkFilter] = useState<'county' | 'budai' | 'schools'>('county');
  const [zoom, setZoom] = useState<number>(1.35);
  const [centerWorld, setCenterWorld] = useState<{ x: number; z: number }>(() => ({
    x: playerX > 15000 || playerZ < -6000 ? playerX : DEFAULT_CENTER_X * 0.45,
    z: playerX > 15000 || playerZ < -6000 ? playerZ : -5000,
  }));
  const [beaconPhase, setBeaconPhase] = useState(0);
  const [hoverWorld, setHoverWorld] = useState<{ x: number; z: number; elevM: number } | null>(null);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStateRef = useRef<{
    active: boolean;
    lastClientX: number;
    lastClientY: number;
    totalMovePx: number;
    pinchStartDist: number;
    pinchStartZoom: number;
  }>({
    active: false,
    lastClientX: 0,
    lastClientY: 0,
    totalMovePx: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      setBeaconPhase((p) => (p + 0.28) % (Math.PI * 2));
    }, 80);
    return () => window.clearInterval(id);
  }, []);

  const baseScale = useMemo(() => Math.min(CANVAS_W / WORLD_W, CANVAS_H / WORLD_H), []);
  const pixelsPerMeter = baseScale * zoom;

  const clampCenter = useCallback((cx: number, cz: number, zVal: number) => {
    const halfVisW = CANVAS_W / (2 * baseScale * zVal);
    const halfVisH = CANVAS_H / (2 * baseScale * zVal);
    const minX = WORLD_BOUNDS.minX + Math.min(WORLD_W * 0.35, halfVisW * 0.25);
    const maxX = WORLD_BOUNDS.maxX - Math.min(WORLD_W * 0.35, halfVisW * 0.25);
    const minZ = WORLD_BOUNDS.minZ + Math.min(WORLD_H * 0.35, halfVisH * 0.25);
    const maxZ = WORLD_BOUNDS.maxZ - Math.min(WORLD_H * 0.35, halfVisH * 0.25);
    return {
      x: Math.max(minX, Math.min(maxX, cx)),
      z: Math.max(minZ, Math.min(maxZ, cz)),
    };
  }, [baseScale]);

  const applyZoomAtClientPoint = useCallback(
    (nextZoomRaw: number, clientX?: number, clientY?: number) => {
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoomRaw.toFixed(3))));
      const canvas = canvasRef.current;
      if (canvas && clientX !== undefined && clientY !== undefined) {
        const rect = canvas.getBoundingClientRect();
        const px = ((clientX - rect.left) / rect.width) * CANVAS_W - CANVAS_W / 2;
        const py = ((clientY - rect.top) / rect.height) * CANVAS_H - CANVAS_H / 2;
        const oldPpm = baseScale * zoom;
        const newPpm = baseScale * nextZoom;
        const worldAtCursorX = centerWorld.x + px / oldPpm;
        const worldAtCursorZ = centerWorld.z + py / oldPpm;
        const nextCx = worldAtCursorX - px / newPpm;
        const nextCz = worldAtCursorZ - py / newPpm;
        setCenterWorld(clampCenter(nextCx, nextCz, nextZoom));
      } else {
        setCenterWorld((prev) => clampCenter(prev.x, prev.z, nextZoom));
      }
      setZoom(nextZoom);
    },
    [baseScale, zoom, centerWorld, clampCenter]
  );

  const activeGuidanceTarget = useMemo(() => {
    if (gpsTarget) {
      return { x: gpsTarget.x, z: gpsTarget.z, name: gpsTarget.name, color: '#38bdf8', kind: t('map.nav.gps') };
    }
    if (mission?.active) {
      return {
        x: mission.targetX,
        z: mission.targetZ,
        name: mission.title,
        color: '#facc15',
        kind: t('map.nav.mission'),
      };
    }
    if (story && !story.completed) {
      return {
        x: story.targetX,
        z: story.targetZ,
        name: story.chapterTitle,
        color: '#f43f5e',
        kind: t('map.nav.story'),
      };
    }
    return null;
  }, [gpsTarget, mission, story, t]);

  const navRoute = useMemo(() => {
    if (!activeGuidanceTarget) return null;
    return computeNavigationRoute(playerX, playerZ, activeGuidanceTarget.x, activeGuidanceTarget.z);
  }, [playerX, playerZ, activeGuidanceTarget]);

  const schoolAsLandmarks: Array<LandmarkDef & { badge?: string }> = useMemo(
    () =>
      BUDAI_SCHOOL_CAMPUSES.map((sc) => ({
        id: `school-${sc.id}`,
        name: sc.name,
        subtitle: `${sc.shortName} · ${sc.subtitle}`,
        x: sc.x,
        z: sc.z,
        color: sc.accentColor,
      })),
    []
  );

  const countyAsLandmarks: Array<LandmarkDef & { badge?: string }> = useMemo(
    () =>
      CHIAYI_COUNTY_LANDMARKS.map((lm) => ({
        id: lm.id,
        name: `${lm.township} · ${lm.name}`,
        subtitle: lm.subtitle,
        x: lm.x,
        z: lm.z,
        color: lm.color,
        badge: `${lm.elevationM}m`,
      })),
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;

    const toX = (wx: number) => CANVAS_W * 0.5 + (wx - centerWorld.x) * pixelsPerMeter;
    const toY = (wz: number) => CANVAS_H * 0.5 + (wz - centerWorld.z) * pixelsPerMeter;
    const rectWorld = (x0: number, z0: number, x1: number, z1: number) => {
      const sx = toX(x0);
      const sy = toY(z0);
      const sw = toX(x1) - sx;
      const sh = toY(z1) - sy;
      ctx.fillRect(sx, sy, sw, sh);
    };

    // Taiwan Strait Ocean Backdrop
    ctx.fillStyle = '#072238';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle Tactical Grid (scales dynamically with zoom)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    const gridStep = zoom >= 12 ? 500 : zoom >= 4 ? 2500 : 5000;
    const gxStart = Math.floor((centerWorld.x - CANVAS_W / (2 * pixelsPerMeter)) / gridStep) * gridStep;
    const gxEnd = centerWorld.x + CANVAS_W / (2 * pixelsPerMeter);
    for (let gx = gxStart; gx <= gxEnd; gx += gridStep) {
      const sx = toX(gx);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, CANVAS_H);
      ctx.stroke();
    }
    const gzStart = Math.floor((centerWorld.z - CANVAS_H / (2 * pixelsPerMeter)) / gridStep) * gridStep;
    const gzEnd = centerWorld.z + CANVAS_H / (2 * pixelsPerMeter);
    for (let gz = gzStart; gz <= gzEnd; gz += gridStep) {
      const sy = toY(gz);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(CANVAS_W, sy);
      ctx.stroke();
    }

    // 1:1 Chiayi County Geography Zones (West Plain -> Foothills -> Alishan Ridges)
    ctx.fillStyle = '#1b2e26'; // Jianan Coastal & Rural Plain (x: 2450..24000)
    rectWorld(2450, -28000, 24000, 14500);
    ctx.fillStyle = '#213a2a'; // Eastern Foothills (竹崎 / 觸口 / 梅山 / 大埔 100-230m)
    rectWorld(24000, -28000, 44000, 14500);
    ctx.fillStyle = '#1b3626'; // Alishan Alpine Forest Belt (44000..72000, up to 860m)
    rectWorld(44000, -28000, 72000, 14500);
    ctx.fillStyle = '#163022'; // Alishan High Crest (>56000)
    rectWorld(56000, -24000, 70500, 4000);

    // Dongshi Coast & North Extension
    ctx.fillStyle = '#1e2c3a';
    rectWorld(-2400, -28000, 2450, -4380);

    // North Guogou / Salt Plate
    ctx.fillStyle = '#243042';
    rectWorld(-140, -4380, 2450, -80);
    rectWorld(-140, -20, 2450, 4200);

    // Haomeili Peninsula & South Corridor down to Bazhang Estuary
    rectWorld(-1760, 4200, 2450, 4640);
    ctx.fillStyle = '#1f3028';
    rectWorld(-1180, 4640, 2450, 5360);
    rectWorld(-140, 5360, 2450, 7400);

    // Tainan Beimen Coastal Landmass
    ctx.fillStyle = '#243042';
    rectWorld(-1840, 8300, 2450, 13350);

    // Outer Sandbar (外傘頂洲)
    ctx.fillStyle = '#9c8c69';
    rectWorld(-2380, -2700, -2120, -1500);

    // Zengwen Reservoir (曾文水庫大壩蓄水池)
    ctx.fillStyle = '#0e5278';
    ctx.beginPath();
    ctx.ellipse(toX(45400), toY(11500), Math.max(8, 1950 * pixelsPerMeter), Math.max(8, 2050 * pixelsPerMeter), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // High-Heel Park + Commercial Port Pier
    ctx.fillStyle = '#2b4f3a';
    rectWorld(-940, -340, -140, -80);
    ctx.fillStyle = '#334155';
    rectWorld(-1900, 220, -140, 580);
    rectWorld(-2480, 220, -1840, 250);
    rectWorld(-2480, 490, -1840, 520);

    // Grasslands (Budai + Chiayi County)
    ctx.fillStyle = '#264b2c';
    for (const gr of BUDAI_GRASSLANDS) {
      rectWorld(gr.cx - gr.w / 2, gr.cz - gr.d / 2, gr.cx + gr.w / 2, gr.cz + gr.d / 2);
    }
    for (const gr of CHIAYI_COUNTY_GRASSLANDS) {
      rectWorld(gr.cx - gr.w / 2, gr.cz - gr.d / 2, gr.cx + gr.w / 2, gr.cz + gr.d / 2);
    }

    // Salt Fields & Crystal Church Pool
    ctx.fillStyle = '#38647c';
    rectWorld(480, -740, 920, -400);
    rectWorld(-1800, 12930, -1640, 13070);
    ctx.fillStyle = '#0ea5e9';
    rectWorld(-1706, 12099, -1654, 12141);

    // Paddy Fields (Budai + Chiayi County)
    ctx.fillStyle = '#355c2b';
    for (const [px, pz, pw, pd] of BUDAI_PADDY_FIELDS) {
      rectWorld(px - pw / 2, pz - pd / 2, px + pw / 2, pz + pd / 2);
    }
    for (const [px, pz, pw, pd] of CHIAYI_COUNTY_PADDY_FIELDS) {
      rectWorld(px - pw / 2, pz - pd / 2, px + pw / 2, pz + pd / 2);
    }

    // Aquaculture & Solar Fishponds
    for (const [px, pz, pw, pd, hasSolar] of BUDAI_FISHPONDS) {
      ctx.fillStyle = '#115e59';
      rectWorld(px - pw / 2, pz - pd / 2, px + pw / 2, pz + pd / 2);
      if (hasSolar) {
        ctx.fillStyle = '#1d4ed8';
        rectWorld(px - pw * 0.36, pz - pd * 0.4, px + pw * 0.36, pz - pd * 0.18);
      }
    }
    for (const [px, pz, pw, pd, hasSolar] of CHIAYI_COUNTY_FISHPONDS) {
      ctx.fillStyle = '#115e59';
      rectWorld(px - pw / 2, pz - pd / 2, px + pw / 2, pz + pd / 2);
      if (hasSolar) {
        ctx.fillStyle = '#1d4ed8';
        rectWorld(px - pw * 0.36, pz - pd * 0.4, px + pw * 0.36, pz - pd * 0.18);
      }
    }

    // Small Streams
    ctx.fillStyle = '#0ea5e9';
    for (const st of BUDAI_SMALL_STREAMS) {
      const sx = toX(st.minX);
      const sy = toY(st.minZ);
      ctx.fillRect(
        sx,
        sy,
        Math.max(2, (st.maxX - st.minX) * pixelsPerMeter),
        Math.max(2, (st.maxZ - st.minZ) * pixelsPerMeter)
      );
    }

    // Longgong Creek & Haomeiliao Lagoon
    ctx.fillStyle = '#0c3554';
    rectWorld(-940, -80, 2450, -20);
    rectWorld(-1760, 4640, -1180, 5360);

    const drawLine = (x1: number, z1: number, x2: number, z2: number) => {
      ctx.beginPath();
      ctx.moveTo(toX(x1), toY(z1));
      ctx.lineTo(toX(x2), toY(z2));
      ctx.stroke();
    };

    // 10 Chiayi County Highways & Mountain Roads
    for (const road of CHIAYI_COUNTY_ROADS) {
      ctx.strokeStyle = road.routeCode.includes('82')
        ? '#10b981'
        : road.routeCode.includes('18')
          ? '#f59e0b'
          : road.routeCode.includes('3')
            ? '#38bdf8'
            : '#94a3b8';
      ctx.lineWidth = Math.max(2.0, road.width * pixelsPerMeter);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      road.points.forEach(([rx, rz], idx) => {
        if (idx === 0) ctx.moveTo(toX(rx), toY(rz));
        else ctx.lineTo(toX(rx), toY(rz));
      });
      ctx.stroke();
    }

    // Budai Urban Street Grid (shows crisply when zoomed in >= 3.5x)
    for (const span of ROAD_SPANS) {
      ctx.strokeStyle = span.lanes === 4 ? '#94a3b8' : '#64748b';
      ctx.lineWidth = Math.max(span.lanes === 4 ? 2.2 : 1.1, span.width * pixelsPerMeter);
      if (span.axis === 'ns') {
        drawLine(span.coord, span.min, span.coord, span.max);
      } else {
        drawLine(span.min, span.coord, span.max, span.coord);
      }
    }

    if (zoom >= 5) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(1.0, 2.2 * pixelsPerMeter);
      for (const seg of MEDIAN_SEGMENTS) {
        if (seg.axis === 'ns') {
          drawLine(seg.coord, seg.start, seg.coord, seg.end);
        } else {
          drawLine(seg.start, seg.coord, seg.end, seg.coord);
        }
      }
    }

    // Hwy 61 Viaduct
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = Math.max(2.4, 22 * pixelsPerMeter);
    drawLine(HWY61_X, -4420, HWY61_X, 13200);
    if (zoom >= 4) {
      ctx.lineWidth = Math.max(1.2, 6 * pixelsPerMeter);
      for (const ramp of HWY61_RAMPS) {
        drawLine(ramp.x, ramp.zGround, ramp.x, ramp.zMergeEnd);
      }
      ctx.strokeStyle = '#34d399';
      for (const conn of HWY61_CONNECTORS) {
        if (conn.axis === 'ns') drawLine(conn.coord, conn.min, conn.coord, conn.max);
        else drawLine(conn.min, conn.coord, conn.max, conn.coord);
      }
      ctx.strokeStyle = '#64748b';
      for (const nr of BUDAI_NARROW_ROADS) {
        if (nr.axis === 'ns') drawLine(nr.coord, nr.min, nr.coord, nr.max);
        else drawLine(nr.min, nr.coord, nr.max, nr.coord);
      }
      ctx.strokeStyle = '#d97706';
      for (const ps of BUDAI_PEDESTRIAN_STREETS) {
        if (ps.axis === 'ns') drawLine(ps.coord, ps.min, ps.coord, ps.max);
        else drawLine(ps.min, ps.coord, ps.max, ps.coord);
      }
    }

    // Bridges + 布新橋
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1.8, 12 * pixelsPerMeter);
    [-68, 160, 340, 560, 820, 1056, 2180, 3780].forEach((bx) => drawLine(bx, -82, bx, -18));
    drawLine(1056, 7390, 1056, 8310);
    ctx.strokeStyle = '#ef4444';
    drawLine(-210, -84, -210, -16);

    // Building Footprints when zoomed in
    if (zoom >= 4) {
      for (const fp of BUDAI_BUILDING_FOOTPRINTS) {
        const fx = toX(fp.x - fp.w / 2);
        const fy = toY(fp.z - fp.d / 2);
        const fw = Math.max(1.6, fp.w * pixelsPerMeter);
        const fd = Math.max(1.6, fp.d * pixelsPerMeter);
        if (fx + fw < -10 || fx > CANVAS_W + 10 || fy + fd < -10 || fy > CANVAS_H + 10) continue;
        ctx.fillStyle = fp.color;
        ctx.fillRect(fx, fy, fw, fd);
      }
    }

    // All 11 Schools
    for (const sc of BUDAI_SCHOOL_CAMPUSES) {
      const sx0 = toX(sc.x - sc.w / 2);
      const sy0 = toY(sc.z - sc.d / 2);
      const sw = Math.max(3, sc.w * pixelsPerMeter);
      const sd = Math.max(3, sc.d * pixelsPerMeter);
      ctx.fillStyle = '#365314';
      ctx.fillRect(sx0, sy0, sw, sd);
    }

    // Workshop & Gun Shop quick icons
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(toX(525) - 3.5, toY(120) - 3.5, 7, 7);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(toX(306) - 3.5, toY(118) - 3.5, 7, 7);

    // Live World Entities from blips
    for (const b of blips) {
      if (b.type === 'school' || b.type === 'gps' || b.type === 'story') continue;
      const bx = toX(b.x);
      const by = toY(b.z);
      if (bx < -20 || bx > CANVAS_W + 20 || by < -20 || by > CANVAS_H + 20) continue;
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = b.color;
      ctx.strokeStyle = '#080c14';
      ctx.lineWidth = 1.2;
      if (b.type === 'mission') {
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(1.8, -1.8);
        ctx.lineTo(5, 0);
        ctx.lineTo(1.8, 1.8);
        ctx.lineTo(0, 5);
        ctx.lineTo(-1.8, 1.8);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-1.8, -1.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // County Geographical Labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.fillText('臺灣海峽', toX(-3200), toY(-10000));
    ctx.fillText('曾文水庫', toX(45400), toY(11500));

    ctx.font = 'bold 10px "Noto Sans TC", sans-serif';
    ctx.fillStyle = 'rgba(253, 224, 71, 0.8)';
    ctx.fillText('台82線', toX(13000), toY(-7600) - 9);
    ctx.fillText('台18線阿里山公路', toX(53500), toY(-10900) - 10);
    ctx.fillStyle = 'rgba(110, 231, 183, 0.85)';
    ctx.fillText('台61線', toX(HWY61_X), toY(1800));
    ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.fillText('台3線內山公路', toX(44200), toY(-2000));

    // Chiayi County 16 Townships & Landmarks
    ctx.font = 'bold 10px "Noto Sans TC", sans-serif';
    for (const lm of CHIAYI_COUNTY_LANDMARKS) {
      const lx = toX(lm.x);
      const ly = toY(lm.z);
      if (lx < -40 || lx > CANVAS_W + 40 || ly < -20 || ly > CANVAS_H + 20) continue;
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(lx, ly, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#080c14';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = 'center';
      const label = lm.elevationM > 0 ? `${lm.township} (${lm.elevationM}m)` : lm.township;
      ctx.fillStyle = '#080c14';
      ctx.fillText(label, lx + 1, ly - 10);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, lx, ly - 11);
    }

    // Budai Downtown Landmarks (when zoomed in >= 3.0x)
    if (zoom >= 3.0) {
      ctx.font = 'bold 10px "Noto Sans TC", sans-serif';
      for (const lm of BUDAI_LANDMARKS) {
        const lx = toX(lm.x);
        const ly = toY(lm.z);
        if (lx < -30 || lx > CANVAS_W + 30 || ly < -20 || ly > CANVAS_H + 20) continue;
        ctx.fillStyle = lm.color;
        ctx.beginPath();
        ctx.arc(lx, ly, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#080c14';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        const cfg = LABEL_CONFIG[lm.id];
        if (cfg && zoom >= 5.5) {
          ctx.textAlign = cfg.align;
          ctx.fillStyle = '#080c14';
          ctx.fillText(cfg.text, lx + cfg.dx + 1, ly + cfg.dy + 1);
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(cfg.text, lx + cfg.dx, ly + cfg.dy);
        }
      }
    }

    // Navigation Guidance Route Polyline
    if (activeGuidanceTarget && navRoute && navRoute.waypoints.length >= 2) {
      const routeColor = activeGuidanceTarget.color;
      ctx.save();
      ctx.strokeStyle = 'rgba(8, 12, 20, 0.9)';
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      navRoute.waypoints.forEach((wp, idx) => {
        if (idx === 0) ctx.moveTo(toX(wp.x), toY(wp.z));
        else ctx.lineTo(toX(wp.x), toY(wp.z));
      });
      ctx.stroke();

      ctx.strokeStyle = routeColor;
      ctx.lineWidth = 3.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      navRoute.waypoints.forEach((wp, idx) => {
        if (idx === 0) ctx.moveTo(toX(wp.x), toY(wp.z));
        else ctx.lineTo(toX(wp.x), toY(wp.z));
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Main Story Beacon Dot
    if (story && !story.completed) {
      const sx = toX(story.targetX);
      const sy = toY(story.targetZ);
      const ring = 0.5 + 0.5 * Math.sin(beaconPhase);
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.45 + ring * 0.45})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(sx, sy, 10 + ring * 7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f43f5e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 6.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#080c14';
      ctx.fillText(`主線第${story.chapter}章`, sx + 12, sy + 4);
      ctx.fillStyle = '#fda4af';
      ctx.fillText(`主線第${story.chapter}章`, sx + 11, sy + 3);
      ctx.restore();
    }

    // Custom GPS crosshair
    if (gpsTarget) {
      const gx = toX(gpsTarget.x);
      const gy = toY(gpsTarget.z);
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(gx, gy, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gx - 15, gy);
      ctx.lineTo(gx + 15, gy);
      ctx.moveTo(gx, gy - 15);
      ctx.lineTo(gx, gy + 15);
      ctx.stroke();
      ctx.restore();
    }

    // Player Directional Arrow Marker
    const px = toX(playerX);
    const py = toY(playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerYaw + Math.PI);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#080c14';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.4, 7);
    ctx.lineTo(0, 3.2);
    ctx.lineTo(-6.4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Dynamic 1:1 Scale Bar + Real-World Viewport Span
    const targetMeters = zoom >= 32 ? 200 : zoom >= 12 ? 500 : zoom >= 4 ? 2000 : 10000;
    const barPx = Math.min(200, Math.max(24, targetMeters * pixelsPerMeter));
    const viewSpanWKm = (CANVAS_W / pixelsPerMeter / 1000).toFixed(zoom >= 16 ? 2 : 1);
    const viewSpanHKm = (CANVAS_H / pixelsPerMeter / 1000).toFixed(zoom >= 16 ? 2 : 1);
    const barBoxW = Math.max(230, barPx + 150);
    ctx.fillStyle = 'rgba(8, 12, 20, 0.92)';
    ctx.fillRect(14, CANVAS_H - 44, barBoxW, 30);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, CANVAS_H - 44, barBoxW, 30);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(22, CANVAS_H - 22, barPx, 3);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    const scaleLabel = targetMeters >= 1000 ? `${targetMeters / 1000} km` : `${targetMeters} m`;
    ctx.fillText(
      `${scaleLabel} · ${viewSpanWKm}×${viewSpanHKm} km (1:1 · ${zoom.toFixed(1)}x)`,
      22,
      CANVAS_H - 32
    );
  }, [
    centerWorld,
    zoom,
    pixelsPerMeter,
    playerX,
    playerZ,
    playerYaw,
    blips,
    activeGuidanceTarget,
    navRoute,
    story,
    gpsTarget,
    beaconPhase,
  ]);

  const clientToWorld = (clientX: number, clientY: number): { x: number; z: number; elevM: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * CANVAS_W - CANVAS_W / 2;
    const py = ((clientY - rect.top) / rect.height) * CANVAS_H - CANVAS_H / 2;
    const wx = Math.round(
      Math.max(WORLD_BOUNDS.minX + 40, Math.min(WORLD_BOUNDS.maxX - 40, centerWorld.x + px / pixelsPerMeter))
    );
    const wz = Math.round(
      Math.max(WORLD_BOUNDS.minZ + 40, Math.min(WORLD_BOUNDS.maxZ - 40, centerWorld.z + py / pixelsPerMeter))
    );
    return { x: wx, z: wz, elevM: Math.round(getChiayiTerrainHeight(wx, wz)) };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      dragStateRef.current.pinchStartDist = Math.max(10, dist);
      dragStateRef.current.pinchStartZoom = zoom;
      dragStateRef.current.totalMovePx = 999;
      return;
    }

    dragStateRef.current.active = true;
    dragStateRef.current.lastClientX = e.clientX;
    dragStateRef.current.lastClientY = e.clientY;
    dragStateRef.current.totalMovePx = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    const hovered = clientToWorld(e.clientX, e.clientY);
    if (hovered) setHoverWorld(hovered);

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      const ratio = dist / Math.max(10, dragStateRef.current.pinchStartDist);
      applyZoomAtClientPoint(dragStateRef.current.pinchStartZoom * ratio, midX, midY);
      return;
    }

    if (!dragStateRef.current.active || !canvasRef.current) return;
    const dx = e.clientX - dragStateRef.current.lastClientX;
    const dy = e.clientY - dragStateRef.current.lastClientY;
    dragStateRef.current.lastClientX = e.clientX;
    dragStateRef.current.lastClientY = e.clientY;
    dragStateRef.current.totalMovePx += Math.hypot(dx, dy);

    const rect = canvasRef.current.getBoundingClientRect();
    const canvasDx = (dx / rect.width) * CANVAS_W;
    const canvasDy = (dy / rect.height) * CANVAS_H;

    setCenterWorld((prev) =>
      clampCenter(
        prev.x - canvasDx / pixelsPerMeter,
        prev.z - canvasDy / pixelsPerMeter,
        zoom
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    const wasDragging = dragStateRef.current.totalMovePx > 6;
    if (pointersRef.current.size === 0) {
      dragStateRef.current.active = false;
    }
    if (!wasDragging && pointersRef.current.size === 0) {
      const pos = clientToWorld(e.clientX, e.clientY);
      if (pos) {
        onSetGps(pos.x, pos.z, `${t('map.nav.customPin')} (${pos.x}m, ${pos.z}m)`);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.25 : 1 / 1.25;
    applyZoomAtClientPoint(zoom * factor, e.clientX, e.clientY);
  };

  const handleSelectLandmark = (lm: LandmarkDef) => {
    const targetZoom = landmarkFilter === 'county' ? Math.max(zoom, 4.5) : Math.max(zoom, 12);
    onSetGps(lm.x, lm.z, lm.name);
    setCenterWorld(clampCenter(lm.x, lm.z, targetZoom));
    setZoom(targetZoom);
  };

  const focusStoryBeacon = () => {
    if (!story || story.completed) return;
    const zVal = Math.max(zoom, story.targetX > 4000 ? 4.5 : 10);
    setCenterWorld(clampCenter(story.targetX, story.targetZ, zVal));
    setZoom(zVal);
    onSetGps(story.targetX, story.targetZ, story.chapterTitle);
  };

  const activeList =
    landmarkFilter === 'county'
      ? countyAsLandmarks
      : landmarkFilter === 'schools'
        ? schoolAsLandmarks
        : BUDAI_LANDMARKS.map((lm) => ({ ...lm, badge: undefined as string | undefined }));

  const viewportWidthKm = CANVAS_W / pixelsPerMeter / 1000;
  const viewportHeightKm = CANVAS_H / pixelsPerMeter / 1000;
  const viewportSpanText =
    viewportWidthKm < 1.5
      ? `${Math.round(viewportWidthKm * 1000)} × ${Math.round(viewportHeightKm * 1000)} m`
      : `${viewportWidthKm.toFixed(1)} × ${viewportHeightKm.toFixed(1)} km`;

  const mapSpring = { type: 'spring' as const, stiffness: 360, damping: 30, mass: 0.85 };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050810]/94 p-3 sm:p-4 pointer-events-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 26, scale: 0.965 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={mapSpring}
        className="w-full max-w-6xl bg-[#0a111e] border border-white/14 rounded-2xl p-4 sm:p-5 shadow-2xl flex flex-col lg:flex-row gap-4 max-h-[94vh] overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ ...mapSpring, delay: 0.03 }}
          className="flex-1 flex flex-col items-center min-w-0"
        >
          {/* Header & Map Zoom Toolbar */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div>
              <div className="text-[11px] font-bold tracking-wide text-amber-400">
                {t('map.kicker')}
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <h3 className="text-lg font-black text-white font-display">{t('map.title')}</h3>
                <span className="px-1.5 py-0.5 rounded bg-amber-400/15 border border-amber-400/35 text-[10px] font-mono-num font-bold text-amber-300">
                  {t('map.scale1to1')} · {t('map.spanLabel')} {viewportSpanText}
                </span>
                {worldClock && (
                  <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[11px] font-mono-num text-slate-300">
                    {worldClock}
                  </span>
                )}
                {weatherLabel && (
                  <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[11px] font-mono-num text-slate-300">
                    {weatherLabel}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => applyZoomAtClientPoint(zoom / 1.4)}
                title={t('map.zoomOut')}
                className="h-8 w-8 rounded-lg bg-[#070b13] hover:bg-slate-800 border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-2 py-1 rounded-lg bg-[#070b13] border border-white/12 text-xs font-mono-num font-bold text-amber-300 min-w-[54px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => applyZoomAtClientPoint(zoom * 1.4)}
                title={t('map.zoomIn')}
                className="h-8 w-8 rounded-lg bg-[#070b13] hover:bg-slate-800 border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(14);
                  setCenterWorld(clampCenter(playerX, playerZ, 14));
                }}
                className="h-8 px-2.5 rounded-lg bg-sky-900/60 hover:bg-sky-800 border border-sky-400/45 text-sky-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{t('map.focusPlayer')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(16);
                  setCenterWorld(clampCenter(180, 120, 16));
                }}
                className="h-8 px-2.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>{t('map.focusBudai')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setCenterWorld({ x: DEFAULT_CENTER_X, z: DEFAULT_CENTER_Z });
                }}
                className="h-8 px-2.5 rounded-lg bg-[#070b13] hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('map.focusCounty')}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('map.closeAria')}
                className="h-8 w-8 rounded-lg bg-[#070b13] hover:bg-slate-800 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {activeGuidanceTarget && navRoute && (
            <div className="w-full mb-2 px-3 py-2 rounded-lg bg-[#070b13] border border-sky-400/35 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Navigation className="w-4 h-4 shrink-0" style={{ color: activeGuidanceTarget.color }} />
                <span className="font-bold text-slate-300">{activeGuidanceTarget.kind}:</span>
                <span className="font-black text-white truncate">{activeGuidanceTarget.name}</span>
              </div>
              <div className="text-sky-300 font-bold font-mono-num">
                {lang === 'zh-TW'
                  ? navRoute.instruction
                  : `${(navRoute.distanceMeters / 1000).toFixed(2)} km (${navRoute.distanceMeters} m)`}
              </div>
            </div>
          )}

          {/* Interactive Pan & Zoom Map Canvas */}
          <div className="w-full flex flex-col gap-2">
            <div className="relative rounded-xl overflow-hidden border border-white/15 bg-[#072238]">
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
                className="w-full h-auto block cursor-grab active:cursor-grabbing touch-none"
              />
              {hoverWorld && (
                <div className="pointer-events-none absolute top-2 left-2 px-2 py-1 rounded bg-[#070b13]/92 border border-white/12 text-[10px] font-mono-num text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-amber-400" />
                  <span>
                    X: {hoverWorld.x}m · Z: {hoverWorld.z}m · {t('map.elev')} {hoverWorld.elevM}m
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-300 px-1">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#fde047] inline-block" />{t('map.legend.player')}</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e] inline-block" />{t('map.legend.story')}</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#10b981] inline-block" />{t('map.legend.expwy')}</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#f59e0b] inline-block" />{t('map.legend.alishan')}</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#22c55e] inline-block" />{t('map.legend.workshop')}</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#f97316] inline-block" />{t('map.legend.gunshop')}</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-[#38bdf8] inline-block" />{t('map.legend.water')}</span>
            </div>
          </div>
        </motion.div>

        {/* Right Sidebar */}
        <motion.div
          initial={{ opacity: 0, x: 26 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 16 }}
          transition={{ ...mapSpring, delay: 0.06 }}
          className="w-full lg:w-88 flex flex-col gap-2.5"
        >
          {story && !story.completed && (
            <button
              type="button"
              onClick={focusStoryBeacon}
              className="w-full text-left p-3 rounded-xl bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/45 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-rose-300 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                  <span>{t('map.storyProgress')} {story.chapter}/{story.totalChapters}</span>
                </span>
                <span className="text-[10px] font-bold text-rose-200 underline">{t('map.locateGo')}</span>
              </div>
              <div className="text-xs font-bold text-white mt-1">{story.chapterTitle}</div>
              <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{story.objective}</div>
            </button>
          )}

          {/* Quick POI shortcuts */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCenterWorld(clampCenter(525, 120, 16));
                setZoom(16);
                onSetGps(525, 120, '布袋塗裝修車廠 (改裝廠)');
              }}
              className="px-2 py-2 rounded-lg bg-[#070b13] hover:bg-slate-800 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span>{t('map.quickWorkshop')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCenterWorld(clampCenter(306, 118, 16));
                setZoom(16);
                onSetGps(306, 118, '布袋戰術軍械行 (槍店)');
              }}
              className="px-2 py-2 rounded-lg bg-[#070b13] hover:bg-slate-800 border border-orange-400/40 text-orange-300 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span>{t('map.quickGunshop')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCenterWorld(clampCenter(-45, 22, 16));
                setZoom(16);
                onSetGps(-45, 22, '阿海鮮蚵餐廳 (補血)');
              }}
              className="px-2 py-2 rounded-lg bg-[#070b13] hover:bg-slate-800 border border-amber-400/35 text-amber-300 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Utensils className="w-3.5 h-3.5 shrink-0" />
              <span>{t('map.quickDiner')}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setLandmarkFilter('county')}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                landmarkFilter === 'county'
                  ? 'bg-emerald-900/75 border-emerald-400 text-emerald-100'
                  : 'bg-[#070b13] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" />
              <span>{t('map.tabCounty')}</span>
            </button>
            <button
              type="button"
              onClick={() => setLandmarkFilter('budai')}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                landmarkFilter === 'budai'
                  ? 'bg-sky-900/75 border-sky-400 text-sky-100'
                  : 'bg-[#070b13] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{t('map.tabBudai')} ({BUDAI_LANDMARKS.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setLandmarkFilter('schools')}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                landmarkFilter === 'schools'
                  ? 'bg-amber-600/80 border-amber-300 text-white'
                  : 'bg-[#070b13] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>{t('map.tabSchools')}</span>
            </button>
          </div>

          <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5 text-sky-400" />
            <span>{t('map.listHint')}</span>
          </div>

          <div className="grid grid-cols-1 gap-1.5 max-h-[380px] overflow-y-auto pr-1">
            {activeList.map((lm) => (
              <div
                key={lm.id}
                className="px-2.5 py-2 rounded-lg bg-[#070b13] border border-white/10 hover:border-sky-400/50 transition-colors flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => handleSelectLandmark(lm)}
                  className="flex-1 min-w-0 text-left flex items-center gap-2 cursor-pointer"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: lm.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white truncate">{lm.name}</span>
                      {lm.badge && lm.badge !== '0m' && (
                        <span className="px-1 py-0.2 rounded bg-emerald-500/15 border border-emerald-400/35 text-[9px] font-mono-num text-emerald-300 shrink-0">
                          {lm.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{lm.subtitle}</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onFastTravel(lm.x, lm.z, lm.name);
                    onClose();
                  }}
                  className="shrink-0 px-2 py-1 rounded bg-sky-950/70 hover:bg-sky-800/80 border border-sky-400/40 text-sky-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-3 h-3" />
                  <span>{t('common.teleport')}</span>
                </button>
              </div>
            ))}
          </div>

          {gpsTarget && (
            <button
              type="button"
              onClick={onClearGps}
              className="mt-1 py-2 px-3 rounded-lg bg-rose-950/60 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
            >
              {t('map.clearGps')}: {gpsTarget.name}
            </button>
          )}
        </motion.div>
      </motion.div>
    </motion.div>
  );
};
