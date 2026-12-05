import type { LandmarkDef, SchoolCampusDef, VehicleKind } from '../types/game';

/**
 * Pure real-scale geography, road network, 4-lane median, Hwy 61 bidirectional ramps,
 * road-edge building placement, and multiplayer room state helpers for Budai Coast.
 * 1 world unit = 1 meter.
 */

export const ANCHOR_WORLD_X = -68;
export const ANCHOR_WORLD_Z = -7;
export const ANCHOR_LAT = 23.3775;
export const ANCHOR_LNG = 120.1558;
export const METERS_PER_DEG_LAT = 110750;
export const METERS_PER_DEG_LNG = 102150;

export const WORLD_BOUNDS = {
  minX: -5200,
  maxX: 76000,
  minZ: -30000,
  maxZ: 14500,
};

export function worldToLatLng(wx: number, wz: number): { lat: number; lng: number } {
  return {
    lat: ANCHOR_LAT - (wz - ANCHOR_WORLD_Z) / METERS_PER_DEG_LAT,
    lng: ANCHOR_LNG + (wx - ANCHOR_WORLD_X) / METERS_PER_DEG_LNG,
  };
}

export function latLngToWorld(lat: number, lng: number): { x: number; z: number } {
  const rawX = ANCHOR_WORLD_X + (lng - ANCHOR_LNG) * METERS_PER_DEG_LNG;
  const rawZ = ANCHOR_WORLD_Z - (lat - ANCHOR_LAT) * METERS_PER_DEG_LAT;
  return {
    x: Math.round(Math.max(WORLD_BOUNDS.minX + 40, Math.min(WORLD_BOUNDS.maxX - 40, rawX))),
    z: Math.round(Math.max(WORLD_BOUNDS.minZ + 40, Math.min(WORLD_BOUNDS.maxZ - 40, rawZ))),
  };
}

export const ROAD_WIDTH_2LANE = 12;
export const ROAD_WIDTH_4LANE = 22;
export const MEDIAN_WIDTH = 2.2;
export const MEDIAN_TIRE_HEIGHT = 0.64;
export const HWY61_X = 1608;
export const HWY61_DECK_HALF_W = 15;
export const HWY61_RAMP_WIDTH = 6.6;
export const HWY61_RAMP_OFFSET = 18.3; // |xRamp - HWY61_X| -> inner edge flush at ±15.0m
export const HWY61_DECK_Y = 11.5;

export interface RoadSpan {
  axis: 'ns' | 'ew';
  coord: number; // x for NS, z for EW
  min: number; // zMin for NS, xMin for EW
  max: number; // zMax for NS, xMax for EW
  lanes: 2 | 4;
  width: number;
  hasMedian: boolean;
  name: string;
}

export const ROAD_AVENUES_X = [-1480, -790, -210, -68, 160, 340, 560, 820, 1056, 2180, 3780];
export const ROAD_STREETS_Z = [
  -4220, -4020, -3840, -1800, -720, -240, -105, 16, 156, 320, 480, 960, 2540, 3280, 4380, 4560,
  9920, 10200, 11920, 12160, 13040,
];

export const ROAD_SPANS: RoadSpan[] = [
  // N-S Roads
  { axis: 'ns', coord: -1480, min: 320, max: 520, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '布袋商港聯絡道' },
  { axis: 'ns', coord: -1480, min: 4320, max: 5260, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '好美里海岸道' },
  { axis: 'ns', coord: -1480, min: 9880, max: 13120, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '北門濱海路' },
  { axis: 'ns', coord: -790, min: -280, max: -90, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '高跟鞋海景路' },
  { axis: 'ns', coord: -210, min: -280, max: 490, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '布新跨港路' },
  { axis: 'ns', coord: -68, min: -260, max: -90, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '漁市北岸路' },
  { axis: 'ns', coord: -68, min: -16, max: 490, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '漁市港濱路' },
  { axis: 'ns', coord: 160, min: -260, max: -90, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '龍宮北路' },
  { axis: 'ns', coord: 160, min: -16, max: 4390, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '嘉29海岸公路' },
  { axis: 'ns', coord: 340, min: -245, max: -95, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '布袋新興北街' },
  { axis: 'ns', coord: 340, min: -16, max: 490, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '新興路' },
  { axis: 'ns', coord: 560, min: -740, max: -90, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '太平北路' },
  { axis: 'ns', coord: 560, min: -16, max: 490, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '太平南路' },
  { axis: 'ns', coord: 820, min: -740, max: -90, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '鹽場東路' },
  { axis: 'ns', coord: 820, min: -16, max: 980, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '永安路' },
  // 台17線 4-lane divided arterial (across Guogou, Downtown, Five-King Bridge & Beimen)
  { axis: 'ns', coord: 1056, min: -4300, max: -90, lanes: 4, width: ROAD_WIDTH_4LANE, hasMedian: true, name: '台17線濱海公路北段' },
  { axis: 'ns', coord: 1056, min: -16, max: 7400, lanes: 4, width: ROAD_WIDTH_4LANE, hasMedian: true, name: '台17線濱海公路南段' },
  { axis: 'ns', coord: 1056, min: 8300, max: 13100, lanes: 4, width: ROAD_WIDTH_4LANE, hasMedian: true, name: '台17線北門段' },
  // East country avenues (Daliao & Jingshan)
  { axis: 'ns', coord: 2180, min: -760, max: -90, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '貴林聯絡道' },
  { axis: 'ns', coord: 2180, min: -16, max: 520, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '大寮大道' },
  { axis: 'ns', coord: 3780, min: -760, max: -90, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '景山北路' },
  { axis: 'ns', coord: 3780, min: -16, max: 520, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '景山南路' },

  // E-W Roads
  { axis: 'ew', coord: -4220, min: 980, max: 1650, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '過溝北街' },
  { axis: 'ew', coord: -4020, min: 980, max: 1720, lanes: 4, width: ROAD_WIDTH_4LANE, hasMedian: true, name: '過溝交流道聯絡道' },
  { axis: 'ew', coord: -3840, min: 980, max: 1540, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '過溝南街' },
  { axis: 'ew', coord: -1800, min: 980, max: 1580, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '漁電共生聯絡道' },
  { axis: 'ew', coord: -720, min: 520, max: 3820, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '洲南鹽場 · 景山路' },
  { axis: 'ew', coord: -240, min: -840, max: 1080, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '高跟鞋海景大道' },
  { axis: 'ew', coord: -105, min: -840, max: 1080, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '龍宮北岸街' },
  // 中山路 / 縣道172線 (4-lane divided boulevard from Downtown across Hwy 61 east to Jingshan)
  { axis: 'ew', coord: 16, min: -220, max: 550, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '中山路魚市段' },
  { axis: 'ew', coord: 16, min: 550, max: 3840, lanes: 4, width: ROAD_WIDTH_4LANE, hasMedian: true, name: '中山路 / 縣道172線' },
  // 布袋商港大道 (4-lane divided avenue from Commercial Port into Downtown)
  { axis: 'ew', coord: 156, min: -220, max: 1068, lanes: 4, width: ROAD_WIDTH_4LANE, hasMedian: true, name: '布袋市區商港路' },
  { axis: 'ew', coord: 320, min: -1840, max: 1068, lanes: 4, width: ROAD_WIDTH_4LANE, hasMedian: true, name: '布袋商港大道' },
  { axis: 'ew', coord: 480, min: -1840, max: 2220, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '布袋南外環路' },
  { axis: 'ew', coord: 960, min: 140, max: 1080, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '永安新岑聯絡道' },
  { axis: 'ew', coord: 2540, min: -160, max: 1080, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '新岑漁村路' },
  { axis: 'ew', coord: 3280, min: 140, max: 1080, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '新塭大街' },
  { axis: 'ew', coord: 4380, min: -1680, max: 1720, lanes: 4, width: ROAD_WIDTH_4LANE, hasMedian: true, name: '好美里交流道聯外道' },
  { axis: 'ew', coord: 4560, min: -1620, max: 200, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '好美南街' },
  // Tainan Beimen E-W Roads
  { axis: 'ew', coord: 9920, min: -1540, max: 1720, lanes: 4, width: ROAD_WIDTH_4LANE, hasMedian: true, name: '台17南鯤鯓交流道線' },
  { axis: 'ew', coord: 10200, min: -1540, max: 1080, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '南鯤鯓廟前大道' },
  { axis: 'ew', coord: 11920, min: -1620, max: 1080, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '北門遊客中心路' },
  { axis: 'ew', coord: 12160, min: -1740, max: -1440, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '北門水晶教堂路' },
  { axis: 'ew', coord: 13040, min: -1780, max: 1080, lanes: 2, width: ROAD_WIDTH_2LANE, hasMedian: false, name: '井仔腳瓦盤鹽田大道' },
];

export const NARROW_ROAD_WIDTH = 4.8; // 約兩台機車＋一台轎車寬度的單線巷弄小路

export interface NarrowRoadDef {
  id: string;
  name: string;
  axis: 'ns' | 'ew';
  coord: number;
  min: number;
  max: number;
  width: number;
}

export const BUDAI_NARROW_ROADS: NarrowRoadDef[] = [
  { id: 'alley_jiaying', name: '嘉應廟南側小巷', axis: 'ew', coord: -158, min: 340, max: 560, width: NARROW_ROAD_WIDTH },
  { id: 'alley_harbor', name: '海港二巷', axis: 'ns', coord: 448, min: 156, max: 320, width: NARROW_ROAD_WIDTH },
  { id: 'alley_yongan', name: '永安庄內小路', axis: 'ew', coord: 240, min: 820, max: 1056, width: NARROW_ROAD_WIDTH },
  { id: 'alley_guogou', name: '過溝田邊小路', axis: 'ns', coord: 1460, min: -4020, max: -3840, width: NARROW_ROAD_WIDTH },
  { id: 'alley_haomei', name: '好美漁村小巷', axis: 'ns', coord: -1340, min: 4380, max: 4560, width: NARROW_ROAD_WIDTH },
];

export interface PedestrianStreetDef {
  id: string;
  name: string;
  axis: 'ns' | 'ew';
  coord: number;
  min: number;
  max: number;
  width: number;
}

/** 布袋鎮專屬行人徒步街道（紅磚石板鋪面、車阻柱擋車、街燈座椅與兩側商圈行道樹） */
export const BUDAI_PEDESTRIAN_STREETS: PedestrianStreetDef[] = [
  { id: 'ped_fishmarket', name: '布袋觀光魚市海鮮徒步街', axis: 'ew', coord: -11, min: -128, max: -78, width: 6.8 },
  { id: 'ped_zhongshan', name: '布袋中山文創行人徒步巷', axis: 'ns', coord: 250, min: 30, max: 142, width: 6.2 },
  { id: 'ped_taiping', name: '布袋海風美食行人徒步街', axis: 'ew', coord: 238, min: 356, max: 544, width: 6.2 },
  { id: 'ped_guogou', name: '過溝老街行人徒步區', axis: 'ew', coord: -3930, min: 1085, max: 1310, width: 5.8 },
];

export const BUDAI_PEDESTRIAN_WALK_ROUTES: Array<[number, number, number, number]> =
  BUDAI_PEDESTRIAN_STREETS.flatMap((ps) =>
    ps.axis === 'ew'
      ? ([
          [ps.min + 6, ps.coord - 1.3, ps.max - 6, ps.coord - 1.3],
          [ps.max - 6, ps.coord + 1.3, ps.min + 6, ps.coord + 1.3],
        ] as Array<[number, number, number, number]>)
      : ([
          [ps.coord - 1.3, ps.min + 6, ps.coord - 1.3, ps.max - 6],
          [ps.coord + 1.3, ps.max - 6, ps.coord + 1.3, ps.min + 6],
        ] as Array<[number, number, number, number]>)
  );

export interface Hwy61InterchangeDef {
  id: string;
  name: string;
  zCross: number; // ground cross-road z
}

export interface Hwy61RampDef {
  id: string;
  interchangeId: string;
  name: string;
  side: 'west' | 'east';
  direction: 'north' | 'south';
  x: number;
  width: number;
  zGround: number;
  zDeck: number;
  zMergeEnd: number;
}

export const HWY61_INTERCHANGES: Hwy61InterchangeDef[] = [
  { id: 'guogou', name: '過溝交流道', zCross: -4020 },
  { id: 'salt', name: '布袋一 / 鹽場交流道', zCross: -720 },
  { id: 'downtown', name: '布袋二 / 市區172交流道', zCross: 16 },
  { id: 'haomeili', name: '好美里交流道', zCross: 4380 },
  { id: 'beimen', name: '台南北門交流道', zCross: 9920 },
];

// Each interchange features 4 single-lane (6.6m) ramps:
// West-North, West-South, East-North, East-South
export const HWY61_RAMPS: Hwy61RampDef[] = HWY61_INTERCHANGES.flatMap((ic) => {
  const xW = HWY61_X - HWY61_RAMP_OFFSET;
  const xE = HWY61_X + HWY61_RAMP_OFFSET;
  return [
    {
      id: `${ic.id}_wn`,
      interchangeId: ic.id,
      name: `${ic.name} · 西側往北匝道`,
      side: 'west' as const,
      direction: 'north' as const,
      x: xW,
      width: HWY61_RAMP_WIDTH,
      zGround: ic.zCross - 14,
      zDeck: ic.zCross - 134,
      zMergeEnd: ic.zCross - 214,
    },
    {
      id: `${ic.id}_ws`,
      interchangeId: ic.id,
      name: `${ic.name} · 西側往南匝道`,
      side: 'west' as const,
      direction: 'south' as const,
      x: xW,
      width: HWY61_RAMP_WIDTH,
      zGround: ic.zCross + 14,
      zDeck: ic.zCross + 134,
      zMergeEnd: ic.zCross + 214,
    },
    {
      id: `${ic.id}_en`,
      interchangeId: ic.id,
      name: `${ic.name} · 東側往北匝道`,
      side: 'east' as const,
      direction: 'north' as const,
      x: xE,
      width: HWY61_RAMP_WIDTH,
      zGround: ic.zCross - 14,
      zDeck: ic.zCross - 134,
      zMergeEnd: ic.zCross - 214,
    },
    {
      id: `${ic.id}_es`,
      interchangeId: ic.id,
      name: `${ic.name} · 東側往南匝道`,
      side: 'east' as const,
      direction: 'south' as const,
      x: xE,
      width: HWY61_RAMP_WIDTH,
      zGround: ic.zCross + 14,
      zDeck: ic.zCross + 134,
      zMergeEnd: ic.zCross + 214,
    },
  ];
});

export interface Hwy61ConnectorDef {
  id: string;
  interchangeId: string;
  name: string;
  axis: 'ns' | 'ew';
  coord: number; // x if ns, z if ew
  min: number;
  max: number;
  width: number;
}

// Single-line (6.6m) ground connector roads tying Hwy 61 interchange ramp junctions to intersecting arterials
export const HWY61_CONNECTORS: Hwy61ConnectorDef[] = HWY61_INTERCHANGES.flatMap((ic) => {
  const xW = HWY61_X - HWY61_RAMP_OFFSET;
  const xE = HWY61_X + HWY61_RAMP_OFFSET;
  const list: Hwy61ConnectorDef[] = [
    {
      id: `${ic.id}_conn_w`,
      interchangeId: ic.id,
      name: `${ic.name}西側單線聯絡道`,
      axis: 'ns',
      coord: xW,
      min: ic.zCross - 22,
      max: ic.zCross + 22,
      width: HWY61_RAMP_WIDTH,
    },
    {
      id: `${ic.id}_conn_e`,
      interchangeId: ic.id,
      name: `${ic.name}東側單線聯絡道`,
      axis: 'ns',
      coord: xE,
      min: ic.zCross - 22,
      max: ic.zCross + 22,
      width: HWY61_RAMP_WIDTH,
    },
  ];
  // Extra single-line feeder road bridging interchange East junctions into nearby arterials
  if (ic.id === 'downtown') {
    list.push({
      id: 'downtown_conn_south_feeder',
      interchangeId: ic.id,
      name: '布袋二交流道南向單線聯絡道',
      axis: 'ns',
      coord: xE + 90,
      min: 16,
      max: 486,
      width: HWY61_RAMP_WIDTH,
    });
  } else if (ic.id === 'guogou') {
    list.push({
      id: 'guogou_conn_north_feeder',
      interchangeId: ic.id,
      name: '過溝交流道北街單線聯絡道',
      axis: 'ns',
      coord: xW - 55,
      min: -4226,
      max: -4014,
      width: HWY61_RAMP_WIDTH,
    });
  }
  return list;
});

export interface RoadIntersection {
  x: number;
  z: number;
  w: number;
  d: number;
  nsName: string;
  ewName: string;
  nsLanes: 2 | 4;
  ewLanes: 2 | 4;
  hasArrow: boolean;
  isInterchange?: boolean;
}

export function getRoadIntersections(): RoadIntersection[] {
  const nsRoads = ROAD_SPANS.filter((r) => r.axis === 'ns');
  const ewRoads = ROAD_SPANS.filter((r) => r.axis === 'ew');
  const seen = new Set<string>();
  const out: RoadIntersection[] = [];

  for (const ns of nsRoads) {
    for (const ew of ewRoads) {
      if (ew.coord >= ns.min - 2 && ew.coord <= ns.max + 2 && ns.coord >= ew.min - 2 && ns.coord <= ew.max + 2) {
        const key = `${ns.coord},${ew.coord}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          x: ns.coord,
          z: ew.coord,
          w: ns.width,
          d: ew.width,
          nsName: ns.name,
          ewName: ew.name,
          nsLanes: ns.lanes,
          ewLanes: ew.lanes,
          hasArrow: ns.lanes === 4 || ew.lanes === 4,
        });
      }
    }
  }
  return out;
}

export function getInterchangeSignalJunctions(): RoadIntersection[] {
  const ewRoads = ROAD_SPANS.filter((r) => r.axis === 'ew');
  const out: RoadIntersection[] = [];
  for (const ic of HWY61_INTERCHANGES) {
    const cross = ewRoads.find(
      (r) => Math.abs(r.coord - ic.zCross) < 2 && HWY61_X >= r.min - 2 && HWY61_X <= r.max + 2
    );
    if (!cross) continue;
    for (const side of ['west', 'east'] as const) {
      const x = side === 'west' ? HWY61_X - HWY61_RAMP_OFFSET : HWY61_X + HWY61_RAMP_OFFSET;
      out.push({
        x,
        z: ic.zCross,
        w: HWY61_RAMP_WIDTH,
        d: cross.width,
        nsName: `${ic.name}${side === 'west' ? '西側' : '東側'}匝道`,
        ewName: cross.name,
        nsLanes: 2,
        ewLanes: cross.lanes,
        hasArrow: cross.lanes === 4,
        isInterchange: true,
      });
    }
  }
  return out;
}

export function getAllSignalIntersections(): RoadIntersection[] {
  return [...getRoadIntersections(), ...getInterchangeSignalJunctions()];
}

let _cachedAllSignalIntersections: RoadIntersection[] | null = null;
function getCachedSignalIntersections(): RoadIntersection[] {
  if (!_cachedAllSignalIntersections) {
    _cachedAllSignalIntersections = getAllSignalIntersections();
  }
  return _cachedAllSignalIntersections;
}

/**
 * 判斷路口是否為「主要幹道大路口」：
 * - 任一方向為 4 線道（台17線、中山路/172縣道、商港大道等）
 * - 台61線交流道匝道口
 * - 布袋市區漁市／中心核心十字路口
 * 大路口深夜維持正常紅黃綠三色循環，僅偏僻／小型支線路口進入休眠閃燈模式。
 */
export function isMajorSignalIntersection(
  inter: Pick<RoadIntersection, 'x' | 'z' | 'nsLanes' | 'ewLanes' | 'isInterchange'>
): boolean {
  if (inter.isInterchange) return true;
  if (inter.nsLanes === 4 || inter.ewLanes === 4) return true;
  // 布袋鎮中心核心街區（龍宮／漁市／中山／新興一帶）維持正常運作
  if (inter.x >= -220 && inter.x <= 560 && inter.z >= -110 && inter.z <= 170) return true;
  return false;
}

/**
 * 判斷小路口的幹道方向（休眠時幹道閃紅燈、支線閃黃燈）。
 */
export function getIntersectionTrunkAxis(
  inter: Pick<RoadIntersection, 'x' | 'z' | 'nsLanes' | 'ewLanes'>
): 'ns' | 'ew' {
  if (inter.nsLanes > inter.ewLanes) return 'ns';
  if (inter.ewLanes > inter.nsLanes) return 'ew';
  // 嘉29海岸公路 (x=160)、南鯤鯓/北門濱海路 (x=-1480) 等南北向聯絡要道優先為幹道
  if (Math.abs(inter.x - 160) < 4 || Math.abs(inter.x - -1480) < 4) {
    return 'ns';
  }
  return 'ew';
}

export const TRAFFIC_SIGNAL_GREEN_SEC = 20;
export const TRAFFIC_SIGNAL_YELLOW_SEC = 4;
export const TRAFFIC_SIGNAL_ARROW_SEC = 5;
export const TRAFFIC_SIGNAL_RED_SEC = 24;
export const TRAFFIC_SIGNAL_4LIGHT_GREEN_SEC = 20;
export const TRAFFIC_SIGNAL_4LIGHT_YELLOW_SEC = 3;
export const TRAFFIC_SIGNAL_4LIGHT_ARROW_SEC = 5;
export const TRAFFIC_SIGNAL_4LIGHT_RED_SEC = 20;
export const TRAFFIC_SIGNAL_CYCLE_SEC =
  TRAFFIC_SIGNAL_GREEN_SEC +
  TRAFFIC_SIGNAL_YELLOW_SEC +
  TRAFFIC_SIGNAL_RED_SEC; // 48s cycle for both 3-light (20G+4Y+24R) and 4-light (20G+3Y+5LA+20R)

export type SignalPhaseKind =
  | 'green'
  | 'yellow'
  | 'red_arrow'
  | 'red'
  | 'flashing_yellow'
  | 'flashing_red';
export type SignalTimingMode = 'standard_3' | 'arrow_4_primary' | 'arrow_4_cross';

/** 深夜時段（20:00 至 05:30，與夜色 preset 對齊）偏僻小路口轉為休眠閃燈模式 */
export function isNightTrafficCautionHour(worldHour: number): boolean {
  const h = ((worldHour % 24) + 24) % 24;
  return h >= 20 || h < 5.5;
}

export function getIntersectionAxisSignalMode(
  inter: Pick<RoadIntersection, 'nsLanes' | 'ewLanes'>,
  axis: 'ns' | 'ew'
): SignalTimingMode {
  if (inter.nsLanes === 4) {
    return axis === 'ns' ? 'arrow_4_primary' : 'arrow_4_cross';
  }
  if (inter.ewLanes === 4) {
    return axis === 'ew' ? 'arrow_4_primary' : 'arrow_4_cross';
  }
  return 'standard_3';
}

export interface SignalEvaluation {
  phaseKind: SignalPhaseKind;
  phaseSec: number;
  greenOn: boolean;
  yellowOn: boolean;
  redOn: boolean;
  leftArrowOn: boolean;
  /** Red countdown seconds: 24..1 (or 28..1 / 25..1), null during green/yellow */
  countdownSec: number | null;
  /** Atlas tile index for countdown LED (0=OFF, 1..28=Red seconds) */
  tileIdx: number;
  /** Whether straight-ahead traffic may proceed */
  allowStraight: boolean;
  /** Whether left-turning traffic may proceed */
  allowLeftTurn: boolean;
}

/**
 * Deterministic 48-second traffic signal evaluation:
 * - Night sleep mode (small/remote intersections only):
 *   Alternating 2.0s cycle -> [0.0..0.9s] Trunk flashes RED -> [1.0..1.9s] Branch flashes YELLOW -> repeat
 * - 'standard_3': 20s Green -> 4s Yellow -> 24s Red (cross road offset by 24s)
 * - 'arrow_4_primary': 20s Green -> 3s Yellow -> 5s Red+LeftArrow -> 20s Red
 * - 'arrow_4_cross': 28s Red (during primary 20G+3Y+5LA) -> 17s Green -> 3s Yellow
 */
export function evaluateTrafficSignal(
  interIndex: number,
  axis: 'ns' | 'ew',
  modeOrHasArrow: boolean | SignalTimingMode,
  timeSec: number,
  nightCaution = false
): SignalEvaluation {
  const interList = getCachedSignalIntersections();
  const inter = interList[interIndex];
  const shouldSleep = nightCaution && Boolean(inter) && !isMajorSignalIntersection(inter);

  if (shouldSleep && inter) {
    const safeT = Math.max(0, timeSec);
    const trunkAxis = getIntersectionTrunkAxis(inter);
    const isTrunk = axis === trunkAxis;
    // 2.0 秒交互循環：先幹道亮紅燈（0.0~0.9s），熄滅後換支線亮黃燈（1.0~1.9s），以此類推
    const cycle = ((safeT % 2.0) + 2.0) % 2.0;
    const trunkRedOn = cycle < 0.9;
    const branchYellowOn = cycle >= 1.0 && cycle < 1.9;
    return {
      phaseKind: isTrunk ? 'flashing_red' : 'flashing_yellow',
      phaseSec: cycle,
      greenOn: false,
      yellowOn: isTrunk ? false : branchYellowOn,
      redOn: isTrunk ? trunkRedOn : false,
      leftArrowOn: false,
      countdownSec: null,
      tileIdx: 0,
      allowStraight: true,
      allowLeftTurn: true,
    };
  }
  const mode: SignalTimingMode =
    typeof modeOrHasArrow === 'string'
      ? modeOrHasArrow
      : modeOrHasArrow
        ? 'arrow_4_primary'
        : 'standard_3';
  const interOffset = (interIndex % 4) * 12;

  if (mode === 'arrow_4_primary') {
    const phaseSec =
      (((timeSec + interOffset) % TRAFFIC_SIGNAL_CYCLE_SEC) + TRAFFIC_SIGNAL_CYCLE_SEC) %
      TRAFFIC_SIGNAL_CYCLE_SEC;
    if (phaseSec < TRAFFIC_SIGNAL_4LIGHT_GREEN_SEC) {
      return {
        phaseKind: 'green',
        phaseSec,
        greenOn: true,
        yellowOn: false,
        redOn: false,
        leftArrowOn: false,
        countdownSec: null,
        tileIdx: 0,
        allowStraight: true,
        allowLeftTurn: true,
      };
    }
    const yellowEnd = TRAFFIC_SIGNAL_4LIGHT_GREEN_SEC + TRAFFIC_SIGNAL_4LIGHT_YELLOW_SEC; // 23
    if (phaseSec < yellowEnd) {
      return {
        phaseKind: 'yellow',
        phaseSec,
        greenOn: false,
        yellowOn: true,
        redOn: false,
        leftArrowOn: false,
        countdownSec: null,
        tileIdx: 0,
        allowStraight: false,
        allowLeftTurn: false,
      };
    }
    const arrowEnd = yellowEnd + TRAFFIC_SIGNAL_4LIGHT_ARROW_SEC; // 28
    const redRemaining = Math.max(1, Math.min(28, Math.ceil(TRAFFIC_SIGNAL_CYCLE_SEC - phaseSec)));
    if (phaseSec < arrowEnd) {
      return {
        phaseKind: 'red_arrow',
        phaseSec,
        greenOn: false,
        yellowOn: false,
        redOn: true,
        leftArrowOn: true,
        countdownSec: redRemaining,
        tileIdx: redRemaining,
        allowStraight: false,
        allowLeftTurn: true,
      };
    }
    return {
      phaseKind: 'red',
      phaseSec,
      greenOn: false,
      yellowOn: false,
      redOn: true,
      leftArrowOn: false,
      countdownSec: redRemaining,
      tileIdx: redRemaining,
      allowStraight: false,
      allowLeftTurn: false,
    };
  }

  if (mode === 'arrow_4_cross') {
    const phaseSec =
      (((timeSec + interOffset) % TRAFFIC_SIGNAL_CYCLE_SEC) + TRAFFIC_SIGNAL_CYCLE_SEC) %
      TRAFFIC_SIGNAL_CYCLE_SEC;
    const crossGreenStart =
      TRAFFIC_SIGNAL_4LIGHT_GREEN_SEC +
      TRAFFIC_SIGNAL_4LIGHT_YELLOW_SEC +
      TRAFFIC_SIGNAL_4LIGHT_ARROW_SEC; // 28
    const crossYellowStart = TRAFFIC_SIGNAL_CYCLE_SEC - TRAFFIC_SIGNAL_4LIGHT_YELLOW_SEC; // 45
    if (phaseSec < crossGreenStart) {
      const redRemaining = Math.max(1, Math.min(28, Math.ceil(crossGreenStart - phaseSec)));
      return {
        phaseKind: 'red',
        phaseSec,
        greenOn: false,
        yellowOn: false,
        redOn: true,
        leftArrowOn: false,
        countdownSec: redRemaining,
        tileIdx: redRemaining,
        allowStraight: false,
        allowLeftTurn: false,
      };
    }
    if (phaseSec < crossYellowStart) {
      return {
        phaseKind: 'green',
        phaseSec,
        greenOn: true,
        yellowOn: false,
        redOn: false,
        leftArrowOn: false,
        countdownSec: null,
        tileIdx: 0,
        allowStraight: true,
        allowLeftTurn: true,
      };
    }
    return {
      phaseKind: 'yellow',
      phaseSec,
      greenOn: false,
      yellowOn: true,
      redOn: false,
      leftArrowOn: false,
      countdownSec: null,
      tileIdx: 0,
      allowStraight: false,
      allowLeftTurn: false,
    };
  }

  const axisOffset = axis === 'ew' ? 24 : 0;
  const phaseSec =
    (((timeSec + interOffset + axisOffset) % TRAFFIC_SIGNAL_CYCLE_SEC) + TRAFFIC_SIGNAL_CYCLE_SEC) %
    TRAFFIC_SIGNAL_CYCLE_SEC;

  if (phaseSec < TRAFFIC_SIGNAL_GREEN_SEC) {
    return {
      phaseKind: 'green',
      phaseSec,
      greenOn: true,
      yellowOn: false,
      redOn: false,
      leftArrowOn: false,
      countdownSec: null,
      tileIdx: 0,
      allowStraight: true,
      allowLeftTurn: true,
    };
  }
  if (phaseSec < TRAFFIC_SIGNAL_GREEN_SEC + TRAFFIC_SIGNAL_YELLOW_SEC) {
    return {
      phaseKind: 'yellow',
      phaseSec,
      greenOn: false,
      yellowOn: true,
      redOn: false,
      leftArrowOn: false,
      countdownSec: null,
      tileIdx: 0,
      allowStraight: false,
      allowLeftTurn: false,
    };
  }
  const redRemaining = Math.max(1, Math.min(24, Math.ceil(TRAFFIC_SIGNAL_CYCLE_SEC - phaseSec)));
  return {
    phaseKind: 'red',
    phaseSec,
    greenOn: false,
    yellowOn: false,
    redOn: true,
    leftArrowOn: false,
    countdownSec: redRemaining,
    tileIdx: redRemaining,
    allowStraight: false,
    allowLeftTurn: false,
  };
}

export interface PedestrianSignalEvaluation {
  redOn: boolean;
  greenOn: boolean;
  blinking: boolean;
}

/**
 * Pedestrian signal strictly tracks traffic light phase:
 * - Sleep mode (flashing_red / flashing_yellow) -> Pedestrian Red flashes ON/OFF
 * - Red traffic light -> Pedestrian Red ON
 * - Green traffic light -> Pedestrian Green ON
 * - Yellow traffic light -> Pedestrian Green blinks on/off until Red starts
 */
export function evaluatePedestrianSignal(
  signal: Pick<SignalEvaluation, 'greenOn' | 'yellowOn' | 'redOn'> & {
    phaseKind?: SignalPhaseKind;
  },
  timeSec: number
): PedestrianSignalEvaluation {
  if (signal.phaseKind === 'flashing_yellow' || signal.phaseKind === 'flashing_red') {
    const safeT = Math.max(0, timeSec);
    const blinkOn = (((safeT % 1.0) + 1.0) % 1.0) < 0.6;
    return { redOn: blinkOn, greenOn: false, blinking: true };
  }
  if (signal.redOn) {
    return { redOn: true, greenOn: false, blinking: false };
  }
  if (signal.greenOn) {
    return { redOn: false, greenOn: true, blinking: false };
  }
  if (signal.yellowOn) {
    const blinkOn = Math.floor(Math.max(0, timeSec) * 4) % 2 === 0;
    return { redOn: false, greenOn: blinkOn, blinking: true };
  }
  return { redOn: true, greenOn: false, blinking: false };
}

export interface CrosswalkPedestrianPlacement {
  interIdx: number;
  corner: 'nw' | 'ne' | 'sw' | 'se';
  crosswalk: 'north' | 'south' | 'east' | 'west';
  x: number;
  z: number;
  /** Y-rotation in Three.js (+Z local front): 0=+Z (South), PI=-Z (North), +PI/2=+X (East), -PI/2=-X (West) */
  rotY: number;
  axis: 'ns' | 'ew';
  mode: SignalTimingMode;
}

/**
 * Compute corner pedestrian signal placements facing directly across each zebra crosswalk (斑馬線).
 * - North & South crosswalks run E-W across the N-S road -> synced to 'ew' traffic signal phase.
 * - East & West crosswalks run N-S across the E-W road -> synced to 'ns' traffic signal phase.
 */
export function getIntersectionPedestrianSignals(
  inter: Pick<RoadIntersection, 'x' | 'z' | 'w' | 'd' | 'nsLanes' | 'ewLanes'>,
  interIdx: number
): CrosswalkPedestrianPlacement[] {
  const offX = inter.w / 2 + 1.5;
  const offZ = inter.d / 2 + 1.5;
  const nsMode = getIntersectionAxisSignalMode(inter, 'ns');
  const ewMode = getIntersectionAxisSignalMode(inter, 'ew');

  const nwX = inter.x - offX;
  const neX = inter.x + offX;
  const nZ = inter.z - offZ;
  const sZ = inter.z + offZ;

  return [
    // NW corner: faces East (+X) across North crosswalk, faces South (+Z) across West crosswalk
    { interIdx, corner: 'nw', crosswalk: 'north', x: nwX, z: nZ, rotY: Math.PI / 2, axis: 'ew', mode: ewMode },
    { interIdx, corner: 'nw', crosswalk: 'west', x: nwX, z: nZ, rotY: 0, axis: 'ns', mode: nsMode },
    // NE corner: faces West (-X) across North crosswalk, faces South (+Z) across East crosswalk
    { interIdx, corner: 'ne', crosswalk: 'north', x: neX, z: nZ, rotY: -Math.PI / 2, axis: 'ew', mode: ewMode },
    { interIdx, corner: 'ne', crosswalk: 'east', x: neX, z: nZ, rotY: 0, axis: 'ns', mode: nsMode },
    // SW corner: faces East (+X) across South crosswalk, faces North (-Z) across West crosswalk
    { interIdx, corner: 'sw', crosswalk: 'south', x: nwX, z: sZ, rotY: Math.PI / 2, axis: 'ew', mode: ewMode },
    { interIdx, corner: 'sw', crosswalk: 'west', x: nwX, z: sZ, rotY: Math.PI, axis: 'ns', mode: nsMode },
    // SE corner: faces West (-X) across South crosswalk, faces North (-Z) across East crosswalk
    { interIdx, corner: 'se', crosswalk: 'south', x: neX, z: sZ, rotY: -Math.PI / 2, axis: 'ew', mode: ewMode },
    { interIdx, corner: 'se', crosswalk: 'east', x: neX, z: sZ, rotY: Math.PI, axis: 'ns', mode: nsMode },
  ];
}

export interface MedianSegment {
  axis: 'ns' | 'ew';
  coord: number;
  start: number;
  end: number;
  width: number;
}

/**
 * Computes raised central median strips for all 4-lane roads, cleanly broken around intersections
 * and over bridges / water openings.
 */
export function getFourLaneMedianSegments(): MedianSegment[] {
  const intersections = getRoadIntersections();
  const segments: MedianSegment[] = [];

  for (const span of ROAD_SPANS) {
    if (span.lanes !== 4 || !span.hasMedian) continue;
    const cuts: Array<[number, number]> = [];
    for (const inter of intersections) {
      if (span.axis === 'ns' && Math.abs(inter.x - span.coord) < 0.5) {
        const halfClear = inter.d / 2 + 5.5;
        cuts.push([inter.z - halfClear, inter.z + halfClear]);
      } else if (span.axis === 'ew' && Math.abs(inter.z - span.coord) < 0.5) {
        const halfClear = inter.w / 2 + 5.5;
        cuts.push([inter.x - halfClear, inter.x + halfClear]);
      }
    }
    // Keep Hwy 61 cross-under ground road open at Hwy 61 centerline
    if (span.axis === 'ew' && span.min < HWY61_X && span.max > HWY61_X) {
      cuts.push([HWY61_X - 24, HWY61_X + 24]);
    }
    // Keep Longgong Creek bridge deck open
    if (span.axis === 'ns') {
      cuts.push([-86, -16]);
      cuts.push([7385, 8315]); // Wu-Wang Estuary Bridge
    }

    cuts.sort((a, b) => a[0] - b[0]);
    let cursor = span.min + 6;
    for (const [cLo, cHi] of [...cuts, [span.max - 6, span.max - 6]]) {
      const segEnd = Math.min(cLo, span.max - 6);
      if (segEnd - cursor >= 14) {
        segments.push({
          axis: span.axis,
          coord: span.coord,
          start: cursor,
          end: segEnd,
          width: MEDIAN_WIDTH,
        });
      }
      cursor = Math.max(cursor, cHi);
    }
  }
  return segments;
}

export function isOnFourLaneMedian(x: number, z: number, margin = 0): boolean {
  const halfW = MEDIAN_WIDTH / 2 + margin;
  for (const seg of getFourLaneMedianSegments()) {
    if (seg.axis === 'ns') {
      if (Math.abs(x - seg.coord) <= halfW && z >= seg.start && z <= seg.end) return true;
    } else {
      if (Math.abs(z - seg.coord) <= halfW && x >= seg.start && x <= seg.end) return true;
    }
  }
  return false;
}

export interface NoScooterMarkingPlacement {
  x: number;
  z: number;
  /** Y-rotation matching right-hand traffic direction so vertical '禁行機車' reads upright top-to-bottom */
  rotY: number;
  axis: 'ns' | 'ew';
  roadName: string;
}

/**
 * Compute inner-lane vertical yellow '禁行機車' pavement markings placed right after
 * divided 4-lane intersections (路口後面) facing departing right-hand-drive traffic.
 */
export function getFourLaneNoScooterMarkings(): NoScooterMarkingPlacement[] {
  const intersections = getAllSignalIntersections();
  const fourLaneSpans = ROAD_SPANS.filter((s) => s.lanes === 4 && s.hasMedian);
  const out: NoScooterMarkingPlacement[] = [];
  const innerLaneOffset = 3.6;
  const seen = new Set<string>();

  const isValidSpot = (axis: 'ns' | 'ew', x: number, z: number, spanCoord: number, spanMin: number, spanMax: number): boolean => {
    if (isWaterPure(x, z)) return false;
    const along = axis === 'ns' ? z : x;
    if (along < spanMin + 5.5 || along > spanMax - 5.5) return false;
    for (const other of intersections) {
      if (axis === 'ns') {
        if (Math.abs(spanCoord - other.x) <= other.w / 2 + 1 && Math.abs(z - other.z) <= other.d / 2 + 2.5) {
          return false;
        }
      } else {
        if (Math.abs(spanCoord - other.z) <= other.d / 2 + 1 && Math.abs(x - other.x) <= other.w / 2 + 2.5) {
          return false;
        }
      }
    }
    return true;
  };

  const pushUnique = (item: NoScooterMarkingPlacement) => {
    const key = `${Math.round(item.x * 10)},${Math.round(item.z * 10)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(item);
  };

  for (const inter of intersections) {
    if (inter.nsLanes === 4) {
      const nsSpan = fourLaneSpans.find(
        (s) => s.axis === 'ns' && Math.abs(s.coord - inter.x) < 1 && inter.z >= s.min - 2 && inter.z <= s.max + 2
      );
      if (nsSpan) {
        // Northbound (-Z) departing into North block on East inner lane (+3.6m), rotY = 0
        const nx = inter.x + innerLaneOffset;
        const nz = inter.z - (inter.d / 2 + 6.5);
        if (isValidSpot('ns', nx, nz, nsSpan.coord, nsSpan.min, nsSpan.max)) {
          pushUnique({ x: nx, z: nz, rotY: 0, axis: 'ns', roadName: nsSpan.name });
        }
        // Southbound (+Z) departing into South block on West inner lane (-3.6m), rotY = PI
        const sx = inter.x - innerLaneOffset;
        const sz = inter.z + (inter.d / 2 + 6.5);
        if (isValidSpot('ns', sx, sz, nsSpan.coord, nsSpan.min, nsSpan.max)) {
          pushUnique({ x: sx, z: sz, rotY: Math.PI, axis: 'ns', roadName: nsSpan.name });
        }
      }
    }

    if (inter.ewLanes === 4) {
      const ewSpan = fourLaneSpans.find(
        (s) => s.axis === 'ew' && Math.abs(s.coord - inter.z) < 1 && inter.x >= s.min - 2 && inter.x <= s.max + 2
      );
      if (ewSpan) {
        // Eastbound (+X) departing into East block on South inner lane (+3.6m), rotY = -PI/2
        const ex = inter.x + (inter.w / 2 + 6.5);
        const ez = inter.z + innerLaneOffset;
        if (isValidSpot('ew', ex, ez, ewSpan.coord, ewSpan.min, ewSpan.max)) {
          pushUnique({ x: ex, z: ez, rotY: -Math.PI / 2, axis: 'ew', roadName: ewSpan.name });
        }
        // Westbound (-X) departing into West block on North inner lane (-3.6m), rotY = +PI/2
        const wx = inter.x - (inter.w / 2 + 6.5);
        const wz = inter.z - innerLaneOffset;
        if (isValidSpot('ew', wx, wz, ewSpan.coord, ewSpan.min, ewSpan.max)) {
          pushUnique({ x: wx, z: wz, rotY: Math.PI / 2, axis: 'ew', roadName: ewSpan.name });
        }
      }
    }
  }

  return out;
}

export function computeHwy61DeckOrRampHeight(x: number, z: number, currentY = 0): number | null {
  if (x >= HWY61_X - HWY61_DECK_HALF_W && x <= HWY61_X + HWY61_DECK_HALF_W && z >= -4420 && z <= 13200) {
    if (currentY >= 4.2) return HWY61_DECK_Y;
  }
  const rampHalf = HWY61_RAMP_WIDTH / 2 + 0.6;
  for (const r of HWY61_RAMPS) {
    if (Math.abs(x - r.x) > rampHalf) continue;
    const zDeckLo = Math.min(r.zDeck, r.zMergeEnd);
    const zDeckHi = Math.max(r.zDeck, r.zMergeEnd);
    if (z >= zDeckLo && z <= zDeckHi && currentY >= 4.2) {
      return HWY61_DECK_Y;
    }
    const zSlopeLo = Math.min(r.zGround, r.zDeck);
    const zSlopeHi = Math.max(r.zGround, r.zDeck);
    if (z >= zSlopeLo && z <= zSlopeHi) {
      const t = Math.max(0, Math.min(1, (z - r.zGround) / (r.zDeck - r.zGround)));
      const rampY = t * HWY61_DECK_Y;
      if ((t <= 0.36 && currentY <= 4.0) || Math.abs(currentY - rampY) <= 4.2) {
        return rampY;
      }
    }
  }
  return null;
}

export const BUDAI_SCHOOL_CAMPUSES: SchoolCampusDef[] = [
  {
    id: 'budai_es',
    name: '嘉義縣布袋鎮布袋國民小學',
    shortName: '布袋國小',
    subtitle: 'BUDAI ELEMENTARY SCHOOL',
    kind: 'elementary',
    x: 650,
    z: 78,
    w: 62,
    d: 52,
    hasTrack: true,
    wallColor: 0xfef3c7,
    roofColor: 0xb91c1c,
    accentColor: '#eab308',
  },
  {
    id: 'budai_jhs',
    name: '嘉義縣立布袋國民中學',
    shortName: '布袋國中',
    subtitle: 'BUDAI JUNIOR HIGH SCHOOL',
    kind: 'junior_high',
    x: 670,
    z: 245,
    w: 66,
    d: 54,
    hasTrack: true,
    wallColor: 0xe2e8f0,
    roofColor: 0x1d4ed8,
    accentColor: '#60a5fa',
  },
  {
    id: 'buxin_es',
    name: '嘉義縣布袋鎮布新國民小學',
    shortName: '布新國小',
    subtitle: 'BUXIN ELEMENTARY SCHOOL',
    kind: 'elementary',
    x: 16,
    z: 220,
    w: 56,
    d: 48,
    hasTrack: false,
    wallColor: 0xdbeafe,
    roofColor: 0x0284c7,
    accentColor: '#38bdf8',
  },
  {
    id: 'guogou_es',
    name: '嘉義縣布袋鎮過溝國民小學',
    shortName: '過溝國小',
    subtitle: 'GUOGOU ELEMENTARY SCHOOL',
    kind: 'elementary',
    x: 1320,
    z: -4130,
    w: 58,
    d: 50,
    hasTrack: true,
    wallColor: 0xfde68a,
    roofColor: 0xc2410c,
    accentColor: '#fb923c',
  },
  {
    id: 'guogou_jhs',
    name: '嘉義縣立過溝國民中學',
    shortName: '過溝國中',
    subtitle: 'GUOGOU JUNIOR HIGH SCHOOL',
    kind: 'junior_high',
    x: 1180,
    z: -3910,
    w: 64,
    d: 52,
    hasTrack: true,
    wallColor: 0xf1f5f9,
    roofColor: 0xb91c1c,
    accentColor: '#f87171',
  },
  {
    id: 'xinwen_es',
    name: '嘉義縣布袋鎮新塭國民小學',
    shortName: '新塭國小',
    subtitle: 'XINWEN ELEMENTARY SCHOOL',
    kind: 'elementary',
    x: 310,
    z: 3340,
    w: 58,
    d: 50,
    hasTrack: true,
    wallColor: 0xd1fae5,
    roofColor: 0x0f766e,
    accentColor: '#2dd4bf',
  },
  {
    id: 'yongan_es',
    name: '嘉義縣布袋鎮永安國民小學',
    shortName: '永安國小',
    subtitle: 'YONGAN ELEMENTARY SCHOOL',
    kind: 'elementary',
    x: 745,
    z: 900,
    w: 56,
    d: 48,
    hasTrack: false,
    wallColor: 0xfef9c3,
    roofColor: 0xca8a04,
    accentColor: '#facc15',
  },
  {
    id: 'guilin_es',
    name: '嘉義縣布袋鎮貴林國民小學',
    shortName: '貴林國小',
    subtitle: 'GUILIN ELEMENTARY SCHOOL',
    kind: 'elementary',
    x: 2245,
    z: -525,
    w: 58,
    d: 50,
    hasTrack: true,
    wallColor: 0xecfccb,
    roofColor: 0x4d7c0f,
    accentColor: '#a3e635',
  },
  {
    id: 'jingshan_es',
    name: '嘉義縣布袋鎮景山國民小學',
    shortName: '景山國小',
    subtitle: 'JINGSHAN ELEMENTARY SCHOOL',
    kind: 'elementary',
    x: 3710,
    z: -660,
    w: 58,
    d: 50,
    hasTrack: false,
    wallColor: 0xe0f2fe,
    roofColor: 0x0369a1,
    accentColor: '#38bdf8',
  },
  {
    id: 'xincen_es',
    name: '嘉義縣布袋鎮新岑國民小學',
    shortName: '新岑國小',
    subtitle: 'XINCEN ELEMENTARY SCHOOL',
    kind: 'elementary',
    x: 40,
    z: 2480,
    w: 56,
    d: 48,
    hasTrack: false,
    wallColor: 0xfdf4ff,
    roofColor: 0x7e22ce,
    accentColor: '#c084fc',
  },
  {
    id: 'haomei_es',
    name: '嘉義縣布袋鎮好美國民小學',
    shortName: '好美國小',
    subtitle: 'HAOMEI ELEMENTARY SCHOOL',
    kind: 'elementary',
    x: -1520,
    z: 4445,
    w: 56,
    d: 48,
    hasTrack: false,
    wallColor: 0xfce7f3,
    roofColor: 0xdb2777,
    accentColor: '#f472b6',
  },
];

export const BUDAI_LANDMARKS: LandmarkDef[] = [
  { id: 'fish_market', name: '布袋觀光魚市 (可進入)', subtitle: 'Budai Fish Market Hall', x: -68, z: -7, color: '#06b6d4' },
  { id: 'buxin_bridge', name: '布新跨港大橋', subtitle: 'Buxin Harbor Bridge', x: -210, z: -50, color: '#ef4444' },
  { id: 'yacht_marina', name: '布袋第三漁港 · 遊艇碼頭', subtitle: 'Budai Yacht Marina Piers', x: -360, z: -135, color: '#38bdf8' },
  { id: 'high_heel', name: '高跟鞋教堂 · 海景公園', subtitle: 'High-Heel Church (可進入)', x: -790, z: -165, color: '#38bdf8' },
  { id: 'commercial_port', name: '布袋商港 · 澎湖客輪碼頭', subtitle: 'Commercial Port & Terminal', x: -1490, z: 420, color: '#0ea5e9' },
  { id: 'lighthouse', name: '布袋外港防波堤燈塔', subtitle: 'Outer Breakwater Lighthouse', x: -2420, z: 495, color: '#f43f5e' },
  { id: 'temple', name: '布袋嘉應廟 (可進入)', subtitle: 'Jiaying Mazu Temple', x: 525, z: -195, color: '#f97316' },
  { id: 'police', name: '布袋鎮公所 · 派出所 (可進入)', subtitle: 'Budai Police Station', x: 525, z: -14, color: '#3b82f6' },
  { id: 'school', name: '布袋國小 · 布袋國中 (可進入)', subtitle: 'Budai Schools & Tracks', x: 650, z: 78, color: '#eab308' },
  { id: 'spray', name: '海港塗裝修車廠 (可開入)', subtitle: "Pay 'n' Spray Garage", x: 525, z: 120, color: '#22c55e' },
  { id: 'gun_shop', name: '布袋戰術軍械行 · 槍店 (可購買武器)', subtitle: 'Budai Tactical Armory & Gun Shop', x: 306, z: 118, color: '#f97316' },
  { id: 'cpc_gas', name: '中油布袋加油站 (滿氮氣)', subtitle: 'CPC Gas & Nitro Station', x: 1018, z: 54, color: '#ef4444' },
  { id: 'shop_711', name: '7-11 布袋港店 (可進入)', subtitle: 'Convenience Store', x: 126, z: 42, color: '#10b981' },
  { id: 'oyster_shop', name: '布袋蚵仔包老店 (可進入吃飯補血)', subtitle: 'Oyster Eatery Shophouse', x: 126, z: -10, color: '#f59e0b' },
  { id: 'seafood_grill', name: '布袋港熱炒餐廳 (可進入吃飯補血)', subtitle: 'Harbor Seafood Restaurant', x: -34, z: 36, color: '#f97316' },
  { id: 'harbor_dining', name: '海港活海鮮酒樓 (可進入吃飯補血)', subtitle: 'Harbor Live Seafood Dining', x: -34, z: 122, color: '#f59e0b' },
  { id: 'highheel_bistro', name: '高跟鞋海景景觀餐廳 (可進入吃飯補血)', subtitle: 'High-Heel Ocean Bistro', x: -698, z: -210, color: '#fb7185' },
  { id: 'guogou_restaurant', name: '過溝虱目魚海鮮餐廳 (可進入吃飯補血)', subtitle: 'Guogou Milkfish Diner', x: 1120, z: -4042, color: '#f59e0b' },
  { id: 'daliao_restaurant', name: '大寮庄古早味餐館 (可進入吃飯補血)', subtitle: 'Daliao Country Kitchen', x: 2135, z: -36, color: '#84cc16' },
  { id: 'beimen_restaurant', name: '南鯤鯓古早味海產餐廳 (可進入吃飯補血)', subtitle: 'Beimen Oyster Restaurant', x: -1445, z: 10185, color: '#fb923c' },
  { id: 'zhounan_salt', name: '洲南鹽場 · 文化館 (可進入曬鹽)', subtitle: 'Zhounan Salt Field', x: 700, z: -610, color: '#f8fafc' },
  { id: 'guogou_temple', name: '過溝建德宮 · 過溝國中小', subtitle: 'Guogou Jiande Temple', x: 1260, z: -4055, color: '#fb923c' },
  { id: 'xinwen_village', name: '新塭水產聚落 · 新塭國小', subtitle: 'Xinwen Aquaculture Hub', x: 310, z: 3340, color: '#facc15' },
  { id: 'guogou_wind', name: '北布袋海岸 · 風力發電群', subtitle: 'Northern Dike Wind Farm', x: 900, z: -4320, color: '#a3e635' },
  { id: 'daliao_village', name: '大寮振寮 · 貴林/景山校區', subtitle: 'Daliao Countryside & Schools', x: 2215, z: -18, color: '#84cc16' },
  { id: 'coastal_dike_road', name: '嘉29海堤景觀公路 (新岑國小)', subtitle: 'Coastal Seawall Scenic Road', x: 160, z: 2480, color: '#22d3ee' },
  { id: 'longjiang_port', name: '龍江漁村 · 沿岸堤防', subtitle: 'Longjiang Coastal Village', x: 124, z: 1480, color: '#2dd4bf' },
  { id: 'haomeili', name: '好美里 3D 彩繪村 (好美國小)', subtitle: 'Haomeili Painted Village', x: -1620, z: 4415, color: '#ec4899' },
  { id: 'wetland', name: '好美寮自然保護區 · 蚵架棧道', subtitle: 'Haomeiliao Lagoon & Racks', x: -1480, z: 5120, color: '#14b8a6' },
  { id: 'hwy61', name: '台61線西濱快速公路 (5處雙側交流道)', subtitle: 'Expwy 61 Real-Scale Corridor', x: 1608, z: 16, color: '#34d399' },
  { id: 'beimen_nankunshen', name: '台南北門南鯤鯓代天府 (可進入)', subtitle: 'Nankunshen Daitian Temple', x: -1375, z: 10105, color: '#ea580c' },
  { id: 'beimen_visitor', name: '台南北門遊客中心 (可進入)', subtitle: 'Beimen Visitor Center', x: -1520, z: 11885, color: '#0ea5e9' },
  { id: 'beimen_crystal_church', name: '台南北門水晶教堂', subtitle: 'Beimen Crystal Church', x: -1680, z: 12120, color: '#38bdf8' },
  { id: 'beimen_jingzijiao_salt', name: '北門井仔腳瓦盤鹽田 (可曬鹽賺錢)', subtitle: 'Jingzijiao Tile-Paved Salt Field', x: -1720, z: 13000, color: '#f8fafc' },
];

// [cx, cz, w, d, hasSolar]
export const BUDAI_FISHPONDS: Array<[number, number, number, number, boolean]> = [
  // North Guogou -> Salt Field aquaculture basin (sparse northern countryside)
  [180, -3960, 340, 420, false],
  [180, -3400, 340, 480, true],
  [180, -2600, 340, 520, true],
  [180, -1960, 340, 420, false],
  [180, -1350, 340, 480, true],
  [180, -780, 340, 420, false],
  [650, -3960, 320, 380, false],
  [650, -3400, 320, 480, true],
  [650, -2600, 320, 520, true],
  [650, -1960, 320, 420, true],
  [650, -1350, 300, 460, true],
  [1340, -3200, 340, 520, true],
  [1340, -2400, 340, 460, false],
  [1340, -1350, 340, 520, true],
  [1340, -920, 300, 260, false],
  [1390, -410, 260, 360, true],
  // North-East plains fishponds along Hwy 61 east corridor
  [1920, -3420, 380, 520, true],
  [1920, -2640, 380, 520, false],
  [1920, -1940, 380, 440, true],
  // Mid-East Daliao / Zhenliao solar fishponds (east of 台61)
  [1920, -480, 300, 320, true],
  [1920, 344, 300, 210, true],
  [2650, -420, 420, 340, true],
  [2650, 344, 340, 210, false],
  // South-East plains fishponds east of 台61
  [1920, 1650, 380, 520, true],
  [1920, 2400, 380, 520, false],
  [1920, 3200, 380, 520, true],
  [1920, 4000, 380, 520, true],
  [1920, 5000, 380, 560, false],
  [1920, 5900, 380, 560, true],
  [1920, 6800, 380, 520, false],
  // South Coastal Longjiang -> Xincen -> Xinwen -> Haomeili -> Bazhang Estuary fishponds
  [460, 1280, 320, 380, true],
  [460, 1920, 260, 220, true],
  [760, 1510, 320, 500, true],
  [760, 2240, 320, 460, false],
  [760, 3020, 320, 480, true],
  [400, 3820, 360, 440, true],
  [760, 3820, 320, 480, true],
  [1340, 950, 340, 440, true],
  [1340, 1800, 340, 540, true],
  [1340, 2700, 340, 540, true],
  [1340, 3600, 340, 520, false],
  [-580, 5000, 520, 440, true],
  [240, 5100, 440, 520, true],
  [720, 5100, 400, 520, false],
  [1340, 5100, 340, 520, true],
  [240, 5850, 440, 540, true],
  [720, 5850, 400, 540, true],
  [1340, 5850, 340, 540, false],
  [240, 6650, 440, 560, false],
  [720, 6650, 400, 560, true],
  [1340, 6650, 340, 560, true],
  // Tainan Beimen coastal aquaculture basins
  [20, 9000, 280, 600, true],
  [20, 9580, 280, 360, false],
  [480, 9200, 420, 420, true],
  [1340, 9000, 340, 580, true],
  [480, 10800, 420, 480, true],
  [-480, 10800, 420, 480, true],
  [1340, 10800, 340, 580, false],
  [-480, 11500, 420, 360, false],
  [1340, 11700, 340, 580, true],
  [-620, 12550, 480, 380, true],
  [220, 12550, 540, 480, true],
  [1340, 12600, 340, 540, false],
  [1920, 9000, 380, 580, true],
  [1920, 9900, 380, 580, false],
  [1920, 10800, 380, 580, true],
  [1920, 11700, 380, 580, true],
  [1920, 12600, 380, 560, false],
  // Fishponds inside grassy meadow areas (草原魚塭)
  [1830, -4140, 140, 180, true],   // grass_guogou_east
  [875, -1020, 200, 150, false],   // grass_salt_north
  [3325, -180, 150, 190, true],    // grass_jingshan_south
  [-965, 4220, 190, 170, true],    // grass_haomeili_east
  [465, 11710, 175, 290, true],    // grass_beimen_east
];

// [cx, cz, w, d]
export const BUDAI_PADDY_FIELDS: Array<[number, number, number, number]> = [
  // North-East rural farmlands (sparse plains east of 台61)
  [2520, -4080, 460, 240],
  [3160, -4080, 520, 300],
  [3800, -4080, 520, 300],
  [2520, -3420, 520, 520],
  [3160, -3420, 520, 520],
  [3800, -3420, 520, 520],
  [2520, -2640, 520, 520],
  [3160, -2640, 520, 520],
  [3800, -2640, 520, 520],
  [2520, -1940, 520, 460],
  [3160, -1940, 520, 460],
  [3800, -1940, 520, 460],
  [2520, -1240, 520, 480],
  [3160, -1240, 520, 480],
  [3800, -1240, 520, 480],
  // Mid-East Daliao & Jingshan farmlands
  [3000, -420, 480, 380],
  [3060, 344, 380, 210],
  [3450, 344, 320, 210],
  [2080, 920, 460, 380],
  [2650, 950, 520, 440],
  [3300, 950, 520, 440],
  [3920, 950, 480, 440],
  // South-East rural farmlands down to Bazhang Estuary
  [2650, 1650, 520, 520],
  [3300, 1650, 520, 520],
  [3920, 1650, 480, 520],
  [2650, 2400, 520, 520],
  [3300, 2400, 520, 520],
  [3920, 2400, 480, 520],
  [2650, 3200, 520, 520],
  [3300, 3200, 520, 520],
  [3920, 3200, 480, 520],
  [2650, 4000, 520, 520],
  [3300, 4000, 520, 520],
  [3920, 4000, 480, 520],
  [2650, 5000, 520, 560],
  [3300, 5000, 520, 560],
  [3920, 5000, 480, 560],
  [2650, 5900, 520, 560],
  [3300, 5900, 520, 560],
  [3920, 5900, 480, 560],
  [2650, 6800, 520, 520],
  [3300, 6800, 520, 520],
  [3920, 6800, 480, 520],
  // Tainan Beimen eastern rural farmlands
  [2650, 9000, 520, 580],
  [3300, 9000, 520, 580],
  [3920, 9000, 480, 580],
  [2650, 9900, 520, 580],
  [3300, 9900, 520, 580],
  [3920, 9900, 480, 580],
  [2650, 10800, 520, 580],
  [3300, 10800, 520, 580],
  [3920, 10800, 480, 580],
  [2650, 11700, 520, 580],
  [3300, 11700, 520, 580],
  [3920, 11700, 480, 580],
  [2650, 12600, 520, 560],
  [3300, 12600, 520, 560],
  [3920, 12600, 480, 560],
  // Farmlands inside grassy meadow areas (草原農田)
  [2005, -4140, 145, 180],  // grass_guogou_east
  [1920, -195, 190, 130],   // grass_daliao_nw (dry north side)
  [3510, -180, 155, 190],   // grass_jingshan_south
  [430, 2180, 175, 170],    // grass_xincen_meadow
  [-750, 4220, 180, 170],   // grass_haomeili_east
  [690, 11710, 180, 290],   // grass_beimen_east
  [-920, 10290, 220, 130],  // grass_beimen_west (dry south side)
];

export interface SmallStreamDef {
  id: string;
  name: string;
  axis: 'ew' | 'ns';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const BUDAI_SMALL_STREAMS: SmallStreamDef[] = [
  { id: 'daliao_creek', name: '大寮灌溉小河', axis: 'ew', minX: 1650, maxX: 3960, minZ: 196, maxZ: 214 },
  { id: 'guogou_stream', name: '過溝東排水小溪', axis: 'ew', minX: 1650, maxX: 2560, minZ: -3932, maxZ: -3914 },
  { id: 'xincen_creek', name: '新岑田野小河', axis: 'ew', minX: 190, maxX: 1020, minZ: 1780, maxZ: 1798 },
  { id: 'beimen_creek', name: '北門鹽鄉小河', axis: 'ns', minX: -1292, maxX: -1274, minZ: 10340, maxZ: 12960 },
];

export interface GrasslandDef {
  id: string;
  name: string;
  cx: number;
  cz: number;
  w: number;
  d: number;
}

export const BUDAI_GRASSLANDS: GrasslandDef[] = [
  { id: 'grass_guogou_east', name: '過溝東側草地', cx: 1920, cz: -4140, w: 380, d: 260 },
  { id: 'grass_guogou_north', name: '過溝北畔綠草地', cx: 1290, cz: -4320, w: 320, d: 110 },
  { id: 'grass_salt_north', name: '洲南鹽場北草地', cx: 880, cz: -1020, w: 280, d: 220 },
  { id: 'grass_salt_east', name: '鹽田東側大草原', cx: 1320, cz: -1450, w: 320, d: 440 },
  { id: 'grass_daliao_nw', name: '大寮青草坡', cx: 1920, cz: -160, w: 260, d: 240 },
  { id: 'grass_daliao_north', name: '大寮北野草原', cx: 2920, cz: -410, w: 540, d: 340 },
  { id: 'grass_daliao_south', name: '貴林南側牧草地', cx: 2920, cz: 320, w: 540, d: 240 },
  { id: 'grass_jingshan_south', name: '景山牧草田園', cx: 3420, cz: -180, w: 380, d: 280 },
  { id: 'grass_budai_south_park', name: '布袋南郊綠草地', cx: 520, cz: 720, w: 380, d: 240 },
  { id: 'grass_xincen_meadow', name: '新岑綠野草地', cx: 430, cz: 2180, w: 240, d: 240 },
  { id: 'grass_xincen_east', name: '新岑東野草坡', cx: 740, cz: 2100, w: 300, d: 420 },
  { id: 'grass_xinwen_south', name: '新塭南畔青草地', cx: 640, cz: 3760, w: 460, d: 420 },
  { id: 'grass_haomeili_east', name: '好美寮濕地草坡', cx: -860, cz: 4220, w: 460, d: 240 },
  { id: 'grass_bazhang_north', name: '八掌溪北草原坡', cx: 560, cz: 6350, w: 620, d: 680 },
  { id: 'grass_beimen_north', name: '北門鹽海北草地', cx: -520, cz: 9100, w: 720, d: 540 },
  { id: 'grass_beimen_east', name: '北門濱海牧草地', cx: 580, cz: 11750, w: 460, d: 480 },
  { id: 'grass_beimen_west', name: '北門田園綠地', cx: -920, cz: 10240, w: 320, d: 260 },
  { id: 'grass_jingzijiao_east', name: '井仔腳南綠草坪', cx: -420, cz: 12550, w: 620, d: 460 },
];

export type RoadEdgeHouseKind = 'shophouse' | 'gable' | 'shed' | 'townhouse' | 'sanheyuan' | 'apartment';
export type RoadEdgeDoorSide = 'north' | 'south' | 'east' | 'west';

export interface RoadEdgeBuildingSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  kind: RoadEdgeHouseKind;
  doorSide: RoadEdgeDoorSide;
  roadName: string;
}

export interface OccupiedFootprint {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface BuildingZoneCluster {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  kindBias?: RoadEdgeHouseKind;
}

const SETTLEMENT_CLUSTERS: BuildingZoneCluster[] = [
  // 1. Budai Downtown & Harbor Market
  { minX: -120, maxX: 1120, minZ: -290, maxZ: 510, kindBias: 'shophouse' },
  // 2. Guogou Village
  { minX: 920, maxX: 1520, minZ: -4270, maxZ: -3790, kindBias: 'shophouse' },
  // 3. Longjiang / Xincen / Xinwen Hamlets
  { minX: -20, maxX: 440, minZ: 900, maxZ: 3400, kindBias: 'gable' },
  // 4. Haomeili Village
  { minX: -1680, maxX: -1200, minZ: 4260, maxZ: 4620, kindBias: 'gable' },
  // 5. Daliao / Guilin / Jingshan Village Strips
  { minX: 2050, maxX: 2340, minZ: -640, maxZ: 240, kindBias: 'gable' },
  { minX: 3620, maxX: 3920, minZ: -740, maxZ: 120, kindBias: 'shed' },
  // 6. Tainan Beimen Coastal Settlements (Townhouses + Sanheyuan)
  { minX: -1660, maxX: -1060, minZ: 9820, maxZ: 13120, kindBias: 'townhouse' },
  { minX: 840, maxX: 1180, minZ: 9820, maxZ: 10520, kindBias: 'townhouse' },
];

export function isWaterPure(x: number, z: number): boolean {
  // Bridges & Viaduct stay dry
  if (Math.abs(x - -210) <= 7.2 && z >= -82 && z <= 226) return false;
  for (const bx of [-68, 160, 340, 560, 820, 1056, 2180, 3780]) {
    if (Math.abs(x - bx) <= 12 && z >= -82 && z <= -18) return false;
  }
  if (Math.abs(x - 1056) <= 12 && z >= 7390 && z <= 8310) return false; // Wu-Wang Estuary Bridge
  if (x >= HWY61_X - HWY61_DECK_HALF_W && x <= HWY61_X + HWY61_DECK_HALF_W && z >= -4420 && z <= 13200) return false;

  // Port Apron & Breakwaters
  if (x >= -1900 && x <= -140 && z >= 220 && z <= 580) return false;
  if (x >= -2480 && x <= -1840 && z >= 220 && z <= 250) return false;
  if (x >= -2480 && x <= -1840 && z >= 490 && z <= 520) return false;
  // High-Heel Park Peninsula
  if (x >= -940 && x <= -140 && z >= -340 && z <= -80) return false;

  // Chiayi County highways & major town plazas stay dry (including Puzi River bridges)
  if ((x > 4300 || z < -4380) && isOnChiayiCountyRoad(x, z)) return false;
  for (const lm of CHIAYI_COUNTY_LANDMARKS) {
    if (Math.hypot(x - lm.x, z - lm.z) <= 260) return false;
  }

  // Budai & Beimen Township Domain
  if (x <= 4300 && z >= -4380 && z <= 13350) {
    // Western Coastline
    if (x < -940 && z < 220) return true;
    if (x < -140 && z < -340) return true;
    if (x < -140 && z > -20 && z < 220) return true;
    if (x < -140 && z > 580 && z < 4200) return true;
    if (x < -1760 && z >= 4200 && z <= 5350) return true;
    if (x < -140 && z > 5350 && z < 9800) return true;
    if (x < -1840 && z >= 9800) return true;

    // Bazhang / Jishui Estuary
    if (z > 7400 && z < 8300) return true;

    // Longgong Creek Channel
    if (z >= -80 && z <= -20 && x < 2450) return true;

    // Haomeiliao Lagoon
    if (z >= 4640 && z <= 5360 && x >= -1760 && x <= -1180) return true;

    // Small Rural Streams (keep road bridges dry)
    for (const st of BUDAI_SMALL_STREAMS) {
      if (x >= st.minX && x <= st.maxX && z >= st.minZ && z <= st.maxZ) {
        let onBridge = false;
        for (const span of ROAD_SPANS) {
          const half = span.width / 2 + 1.5;
          if (span.axis === 'ns' && st.axis === 'ew' && Math.abs(x - span.coord) <= half && z >= span.min && z <= span.max) {
            onBridge = true;
            break;
          }
          if (span.axis === 'ew' && st.axis === 'ns' && Math.abs(z - span.coord) <= half && x >= span.min && x <= span.max) {
            onBridge = true;
            break;
          }
        }
        if (!onBridge) return true;
      }
    }
    return false;
  }

  // Outside Budai/Beimen: Taiwan Strait western coast & northern Budai dike estuary
  if (z < -4380) {
    if (x < -2420) return true;
    if (z >= -4680 && x < 1020) return true;
  } else if (z > 13350 && x <= 4300) {
    return true;
  }

  // Puzi River (朴子溪) channel across coastal/central plains (highway bridges exempt above)
  if (z >= -6520 && z <= -6360 && x >= -2420 && x <= 26000) {
    return true;
  }

  // Zengwen Reservoir (曾文水庫) basin in Dapu
  if (x >= 43400 && x <= 47400 && z >= 9500 && z <= 13500) {
    const dx = (x - 45400) / 1850;
    const dz = (z - 11500) / 1900;
    if (dx * dx + dz * dz <= 1.0) return true;
  }

  return false;
}

export interface WaterfrontCheckResult {
  near: boolean;
  seaYaw: number;
}

const WATERFRONT_PROBE_ANGLES = [
  0,
  Math.PI * 0.25,
  Math.PI * 0.5,
  Math.PI * 0.75,
  Math.PI,
  Math.PI * 1.25,
  Math.PI * 1.5,
  Math.PI * 1.75,
];

/**
 * 判斷指定地面座標是否緊鄰布袋漁港水域／海堤／潟湖邊緣，並計算面向水域的朝向角 (yaw)
 */
export function isNearWaterfront(
  x: number,
  z: number,
  radiusMeters = 20
): WaterfrontCheckResult {
  if (isWaterPure(x, z)) {
    return { near: false, seaYaw: 0 };
  }
  const r = Math.max(4, radiusMeters);
  const probes = r > 11 ? [Math.round(r * 0.55), r] : [r];
  let sumX = 0;
  let sumZ = 0;
  let hits = 0;
  for (const dist of probes) {
    const weight = dist <= r * 0.65 ? 1.5 : 1.0;
    for (const ang of WATERFRONT_PROBE_ANGLES) {
      const sx = x + Math.sin(ang) * dist;
      const sz = z + Math.cos(ang) * dist;
      if (isWaterPure(sx, sz)) {
        sumX += Math.sin(ang) * weight;
        sumZ += Math.cos(ang) * weight;
        hits++;
      }
    }
  }
  if (hits === 0) {
    return { near: false, seaYaw: 0 };
  }
  return {
    near: true,
    seaYaw: Math.atan2(sumX, sumZ),
  };
}

/** 緊鄰布袋魚市碼頭、遊艇港岸、高跟鞋海堤與好美寮潟湖的沿岸行人散步路線 */
export const BUDAI_WATERFRONT_WALK_ROUTES: Array<[number, number, number, number]> = [
  // 布袋觀光魚市南岸碼頭堤邊
  [-130, -17.5, -38, -17.5],
  // 第三漁港遊艇碼頭北岸堤道
  [-420, -84, -225, -84],
  // 高跟鞋教堂海景公園西側海堤
  [-930, -305, -930, -110],
  // 布袋商港南側防波堤碼頭邊
  [-1840, 572, -1460, 572],
  // 好美寮潟湖木棧道北岸
  [-1610, 4634, -1260, 4634],
];

export type DrivingSurfaceKind = 'asphalt' | 'gravel' | 'sand' | 'water';

/**
 * Classifies ground surface at (x, z, y) for real-time vehicle tire friction & ambient road-texture audio:
 * - 'asphalt': Paved roadways (ROAD_SPANS, alleys, Hwy 61 deck/ramps/connectors), bridges, port piers, fish market plaza
 * - 'gravel': Unpaved road shoulders, rural homestead front yards, country dirt lanes & eastern inland hills
 * - 'sand': Coastal sandbars, beaches, salt pans, wetland dunes & seaside park grounds
 * - 'water': Open ocean/canal/lagoon/river water outside bridges
 */
export function classifyDrivingSurface(x: number, z: number, y = 0): DrivingSurfaceKind {
  // Hwy 61 elevated deck or ramps
  if (y >= 4.0 && x >= HWY61_X - HWY61_DECK_HALF_W - 22 && x <= HWY61_X + HWY61_DECK_HALF_W + 22) {
    return 'asphalt';
  }
  if (computeHwy61DeckOrRampHeight(x, z, y) !== null) {
    return 'asphalt';
  }
  if (computeChiayiExpresswayHeight(x, z, y) !== null || isOnChiayiExpresswayDeckOrRamp(x, z)) {
    return 'asphalt';
  }

  // Water bodies (bridges remain 'asphalt' if they match road/bridge corridors below)
  // Bridges: Buxin Harbor Bridge, Longgong Creek canal bridges, Wu-Wang Estuary Bridge
  if (Math.abs(x - -210) <= 7.6 && z >= -84 && z <= 228) return 'asphalt';
  for (const bx of [-68, 160, 340, 560, 820, 1056, 2180, 3780]) {
    const halfW = bx === 1056 ? 12.4 : 7.2;
    if (Math.abs(x - bx) <= halfW && z >= -84 && z <= -16) return 'asphalt';
  }
  if (Math.abs(x - 1056) <= 12.4 && z >= 7388 && z <= 8312) return 'asphalt';

  // Outer Sandbar (外傘頂洲) sits offshore west of the main coastline, so classify it as sand before open water
  if (x >= -2400 && x <= -2100 && z >= -2720 && z <= -1480) return 'sand';

  if (isWaterPure(x, z)) {
    return 'water';
  }

  // Paved arterial & street spans
  for (const span of ROAD_SPANS) {
    const half = span.width / 2 + 0.75;
    if (span.axis === 'ns') {
      if (Math.abs(x - span.coord) <= half && z >= span.min - 2 && z <= span.max + 2) {
        return 'asphalt';
      }
    } else {
      if (Math.abs(z - span.coord) <= half && x >= span.min - 2 && x <= span.max + 2) {
        return 'asphalt';
      }
    }
  }

  // Narrow village/harbor paved lanes
  for (const nr of BUDAI_NARROW_ROADS) {
    const half = nr.width / 2 + 0.5;
    if (nr.axis === 'ns') {
      if (Math.abs(x - nr.coord) <= half && z >= nr.min - 1 && z <= nr.max + 1) {
        return 'asphalt';
      }
    } else {
      if (Math.abs(z - nr.coord) <= half && x >= nr.min - 1 && x <= nr.max + 1) {
        return 'asphalt';
      }
    }
  }

  // Budai pedestrian brick promenades (paved walkway)
  for (const ps of BUDAI_PEDESTRIAN_STREETS) {
    const half = ps.width / 2 + 0.4;
    if (ps.axis === 'ns') {
      if (Math.abs(x - ps.coord) <= half && z >= ps.min - 1 && z <= ps.max + 1) {
        return 'asphalt';
      }
    } else {
      if (Math.abs(z - ps.coord) <= half && x >= ps.min - 1 && x <= ps.max + 1) {
        return 'asphalt';
      }
    }
  }

  // Hwy 61 single-lane ground connectors
  for (const conn of HWY61_CONNECTORS) {
    const half = conn.width / 2 + 0.6;
    if (conn.axis === 'ns') {
      if (Math.abs(x - conn.coord) <= half && z >= conn.min - 2 && z <= conn.max + 2) {
        return 'asphalt';
      }
    } else {
      if (Math.abs(z - conn.coord) <= half && x >= conn.min - 2 && x <= conn.max + 2) {
        return 'asphalt';
      }
    }
  }

  // Commercial port concrete/asphalt pier apron & fish market paved forecourt
  if (x >= -1900 && x <= -140 && z >= 220 && z <= 580) return 'asphalt';
  if (x >= -130 && x <= 40 && z >= -18 && z <= 48) return 'asphalt';

  // Chiayi County highways & major town plazas
  if ((x > 4300 || z < -4380) && isOnChiayiCountyRoad(x, z)) return 'asphalt';
  for (const lm of CHIAYI_COUNTY_LANDMARKS) {
    if (Math.hypot(x - lm.x, z - lm.z) <= 85) return 'asphalt';
  }

  // Coastal sand beaches, High-Heel seaside park, salt pans & Haomeiliao wetlands stay sandy
  const isCoastalSandZone =
    (x >= -940 && x <= -140 && z >= -340 && z <= -80) ||
    (x >= 560 && x <= 840 && z >= -720 && z <= -500) ||
    (x >= -1840 && x <= -1050 && z >= 4200 && z <= 5450) ||
    (x >= -1860 && x <= -1560 && z >= 12800 && z <= 13200);
  if (isCoastalSandZone) {
    return 'sand';
  }

  // Unpaved crushed-stone / gravel road shoulders bordering arterial & county highways
  for (const span of ROAD_SPANS) {
    const shoulderHalf = span.width / 2 + 3.2;
    if (span.axis === 'ns') {
      if (Math.abs(x - span.coord) <= shoulderHalf && z >= span.min - 3 && z <= span.max + 3) {
        return 'gravel';
      }
    } else {
      if (Math.abs(z - span.coord) <= shoulderHalf && x >= span.min - 3 && x <= span.max + 3) {
        return 'gravel';
      }
    }
  }

  // Rural inland homesteads, farmlands, grassy meadows, and eastern Chiayi hills/foothills
  if (x > 1650 || y >= 3.0) {
    return 'gravel';
  }
  for (const gr of BUDAI_GRASSLANDS) {
    if (Math.abs(x - gr.cx) <= gr.w * 0.5 && Math.abs(z - gr.cz) <= gr.d * 0.5) {
      return 'gravel';
    }
  }
  for (const [px, pz, pw, pd] of BUDAI_PADDY_FIELDS) {
    if (Math.abs(x - px) <= pw * 0.5 && Math.abs(z - pz) <= pd * 0.5) {
      return 'gravel';
    }
  }

  // Default coastal dunes/mudflats outside paved roads & inland agricultural grounds
  return 'sand';
}

/**
 * Deterministically aligns roadside shophouses and village houses tight against road edges (~0.95m curb setback),
 * facing the street cleanly without overlapping roads, pedestrian streets, intersections, water, campuses, or landmarks.
 */
export const ROAD_EDGE_SCOOTER_SETBACK = 0.95;

export function resolveRoadEdgeBuildingPlacements(
  existingFootprints: OccupiedFootprint[] = [],
  maxHouses = 380
): RoadEdgeBuildingSpec[] {
  const occupied: OccupiedFootprint[] = existingFootprints.map((f) => ({ ...f }));
  const placed: RoadEdgeBuildingSpec[] = [];
  const SIDEWALK_SETBACK = ROAD_EDGE_SCOOTER_SETBACK;

  const isInsideSettlement = (cx: number, cz: number): RoadEdgeHouseKind | null => {
    for (const c of SETTLEMENT_CLUSTERS) {
      if (cx >= c.minX && cx <= c.maxX && cz >= c.minZ && cz <= c.maxZ) {
        return c.kindBias ?? 'gable';
      }
    }
    return null;
  };

  const canPlace = (hx: number, hz: number, hw: number, hd: number): boolean => {
    const x0 = hx - hw / 2 - 0.5;
    const x1 = hx + hw / 2 + 0.5;
    const z0 = hz - hd / 2 - 0.5;
    const z1 = hz + hd / 2 + 0.5;

    if (isWaterPure(hx, hz) || isWaterPure(x0, z0) || isWaterPure(x1, z1) || isWaterPure(x0, z1) || isWaterPure(x1, z0)) {
      return false;
    }
    if (z1 > -88 && z0 < -12 && x0 < 2480) return false;
    if (Math.hypot(hx - -96, hz - 12) < 25) return false;
    if (x1 > HWY61_X - 28 && x0 < HWY61_X + 28) return false;
    for (const conn of HWY61_CONNECTORS) {
      const ch = conn.width / 2 + 1.0;
      if (conn.axis === 'ns') {
        if (x1 > conn.coord - ch && x0 < conn.coord + ch && z1 > conn.min - 2 && z0 < conn.max + 2) return false;
      } else {
        if (z1 > conn.coord - ch && z0 < conn.coord + ch && x1 > conn.min - 2 && x0 < conn.max + 2) return false;
      }
    }

    for (const span of ROAD_SPANS) {
      const roadHalf = span.width / 2 + 0.4;
      if (span.axis === 'ns') {
        if (x1 > span.coord - roadHalf && x0 < span.coord + roadHalf && z1 > span.min - 4 && z0 < span.max + 4) {
          return false;
        }
      } else {
        if (z1 > span.coord - roadHalf && z0 < span.coord + roadHalf && x1 > span.min - 4 && x0 < span.max + 4) {
          return false;
        }
      }
    }
    for (const nr of BUDAI_NARROW_ROADS) {
      const nh = nr.width / 2 + 0.5;
      if (nr.axis === 'ns') {
        if (x1 > nr.coord - nh && x0 < nr.coord + nh && z1 > nr.min - 2 && z0 < nr.max + 2) return false;
      } else {
        if (z1 > nr.coord - nh && z0 < nr.coord + nh && x1 > nr.min - 2 && x0 < nr.max + 2) return false;
      }
    }
    for (const ps of BUDAI_PEDESTRIAN_STREETS) {
      const ph = ps.width / 2 + 0.6;
      if (ps.axis === 'ns') {
        if (x1 > ps.coord - ph && x0 < ps.coord + ph && z1 > ps.min - 2 && z0 < ps.max + 2) return false;
      } else {
        if (z1 > ps.coord - ph && z0 < ps.coord + ph && x1 > ps.min - 2 && x0 < ps.max + 2) return false;
      }
    }
    for (const st of BUDAI_SMALL_STREAMS) {
      if (x1 > st.minX - 4 && x0 < st.maxX + 4 && z1 > st.minZ - 4 && z0 < st.maxZ + 4) return false;
    }

    for (const sc of BUDAI_SCHOOL_CAMPUSES) {
      if (x1 > sc.x - sc.w / 2 - 6 && x0 < sc.x + sc.w / 2 + 6 && z1 > sc.z - sc.d / 2 - 6 && z0 < sc.z + sc.d / 2 + 6) {
        return false;
      }
    }
    for (const lm of BUDAI_LANDMARKS) {
      if (Math.hypot(hx - lm.x, hz - lm.z) < 20) return false;
    }
    for (const [px, pz, pw, pd] of BUDAI_FISHPONDS) {
      if (x1 > px - pw / 2 - 4 && x0 < px + pw / 2 + 4 && z1 > pz - pd / 2 - 4 && z0 < pz + pd / 2 + 4) {
        return false;
      }
    }
    for (const [px, pz, pw, pd] of BUDAI_PADDY_FIELDS) {
      if (x1 > px - pw / 2 - 4 && x0 < px + pw / 2 + 4 && z1 > pz - pd / 2 - 4 && z0 < pz + pd / 2 + 4) {
        return false;
      }
    }
    for (const fp of occupied) {
      if (x1 > fp.x - fp.w / 2 - 0.7 && x0 < fp.x + fp.w / 2 + 0.7 && z1 > fp.z - fp.d / 2 - 0.7 && z0 < fp.z + fp.d / 2 + 0.7) {
        return false;
      }
    }
    return true;
  };

  let idx = 0;
  for (const span of ROAD_SPANS) {
    if (placed.length >= maxHouses) break;
    const isBudaiCoreRoad = span.coord >= -220 && span.coord <= 1060 && span.min <= 520 && span.max >= -300;
    const step = isBudaiCoreRoad ? 13.5 : 15.5;

    for (let pos = span.min + 11; pos <= span.max - 11; pos += step) {
      if (placed.length >= maxHouses) break;
      for (const sideSign of [-1, 1] as const) {
        if (placed.length >= maxHouses) break;
        const approxX = span.axis === 'ns' ? span.coord + sideSign * 14 : pos;
        const approxZ = span.axis === 'ns' ? pos : span.coord + sideSign * 14;
        const bias = isInsideSettlement(approxX, approxZ);
        if (!bias) continue;

        const isBeimen = approxZ > 8300;
        const isDenseUrban = bias === 'shophouse' && !isBeimen;

        let kind: RoadEdgeHouseKind;
        if (isBeimen) {
          kind = idx % 3 === 0 ? 'sanheyuan' : idx % 5 === 4 ? 'gable' : 'townhouse';
        } else if (isDenseUrban) {
          kind = idx % 9 === 0 ? 'shed' : idx % 4 === 1 ? 'apartment' : idx % 5 === 2 ? 'townhouse' : 'shophouse';
        } else {
          kind = idx % 7 === 0 ? 'shed' : idx % 4 === 0 ? 'shophouse' : 'gable';
        }

        const lotFront = kind === 'sanheyuan' ? 16.5 : kind === 'apartment' ? 15.0 : 13.5;
        const lotDepth = kind === 'sanheyuan' ? 13.2 : kind === 'apartment' ? 12.2 : 11.2;
        const offset = span.width / 2 + SIDEWALK_SETBACK + lotDepth / 2;

        const hx = span.axis === 'ns' ? span.coord + sideSign * offset : pos;
        const hz = span.axis === 'ns' ? pos : span.coord + sideSign * offset;
        const hw = span.axis === 'ns' ? lotDepth : lotFront;
        const hd = span.axis === 'ns' ? lotFront : lotDepth;

        if (!canPlace(hx, hz, hw, hd)) continue;

        const doorSide: RoadEdgeDoorSide =
          span.axis === 'ns'
            ? sideSign < 0
              ? 'east'
              : 'west'
            : sideSign < 0
              ? 'south'
              : 'north';

        const h =
          kind === 'apartment'
            ? 12.6 + (idx % 3) * 3.1
            : kind === 'townhouse'
              ? 9.4 + (idx % 2) * 3.1
              : kind === 'sanheyuan'
                ? 4.6
                : kind === 'shophouse'
                  ? idx % 2 === 0
                    ? 9.4
                    : 6.6
                  : kind === 'shed'
                    ? 4.8
                    : idx % 2 === 0
                      ? 6.4
                      : 4.4;

        placed.push({ x: hx, z: hz, w: hw, d: hd, h, kind, doorSide, roadName: span.name });
        occupied.push({ x: hx, z: hz, w: hw, d: hd });
        idx++;
      }
    }
  }

  return placed;
}

export interface DenseNeighborhoodBuildingSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  kind: RoadEdgeHouseKind;
  rotY: number;
  styleIdx: number;
  tierRank: 0 | 1 | 2;
}

const EXPANDED_NEIGHBORHOOD_ZONES: BuildingZoneCluster[] = [
  ...SETTLEMENT_CLUSTERS,
  // Dense Budai Urban Core North + West + East surrounding blocks
  { minX: -120, maxX: 1260, minZ: -380, maxZ: 660, kindBias: 'shophouse' },
  // Zhounan Salt Field & Taiping North perimeter village
  { minX: 460, maxX: 1220, minZ: -920, maxZ: -300, kindBias: 'gable' },
  // Guogou full town grid
  { minX: 840, maxX: 1580, minZ: -4340, maxZ: -3700, kindBias: 'shophouse' },
  // Longjiang -> Yongan -> Xincen -> Xinwen coastal town chain
  { minX: -40, maxX: 1200, minZ: 520, maxZ: 3480, kindBias: 'gable' },
  // Haomeili full neighborhood
  { minX: -1720, maxX: -1120, minZ: 4220, maxZ: 4630, kindBias: 'gable' },
  // Daliao / Guilin / Jingshan surrounding farmhouses & shophouses
  { minX: 1680, maxX: 3960, minZ: -860, maxZ: 580, kindBias: 'gable' },
  // Beimen full town, townhouses & sanheyuan compounds
  { minX: -1800, maxX: -980, minZ: 9820, maxZ: 13220, kindBias: 'townhouse' },
  { minX: 760, maxX: 1280, minZ: 9780, maxZ: 10800, kindBias: 'townhouse' },
];

/**
 * Generates dense 1st, 2nd, and 3rd-row neighborhood houses around roads and town blocks
 * using spatial grid hashing so ~1500+ surrounding buildings (apartments, townhouses, sanheyuan,
 * shophouses) resolve cleanly with zero overlap against roads, water, Hwy 61, schools, or streams.
 */
export function resolveDenseNeighborhoodBuildings(
  existingFootprints: OccupiedFootprint[] = [],
  maxHouses = 1650
): DenseNeighborhoodBuildingSpec[] {
  const CELL = 32;
  const grid = new Map<string, OccupiedFootprint[]>();

  const insertGrid = (fp: OccupiedFootprint) => {
    const gx0 = Math.floor((fp.x - fp.w / 2 - 2) / CELL);
    const gx1 = Math.floor((fp.x + fp.w / 2 + 2) / CELL);
    const gz0 = Math.floor((fp.z - fp.d / 2 - 2) / CELL);
    const gz1 = Math.floor((fp.z + fp.d / 2 + 2) / CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = `${gx},${gz}`;
        let list = grid.get(key);
        if (!list) {
          list = [];
          grid.set(key, list);
        }
        list.push(fp);
      }
    }
  };

  for (const f of existingFootprints) insertGrid(f);

  const hasOverlapInGrid = (hx: number, hz: number, hw: number, hd: number): boolean => {
    const x0 = hx - hw / 2 - 0.75;
    const x1 = hx + hw / 2 + 0.75;
    const z0 = hz - hd / 2 - 0.75;
    const z1 = hz + hd / 2 + 0.75;
    const gx0 = Math.floor(x0 / CELL);
    const gx1 = Math.floor(x1 / CELL);
    const gz0 = Math.floor(z0 / CELL);
    const gz1 = Math.floor(z1 / CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const list = grid.get(`${gx},${gz}`);
        if (!list) continue;
        for (const fp of list) {
          if (x1 > fp.x - fp.w / 2 && x0 < fp.x + fp.w / 2 && z1 > fp.z - fp.d / 2 && z0 < fp.z + fp.d / 2) {
            return true;
          }
        }
      }
    }
    return false;
  };

  const canPlace = (hx: number, hz: number, hw: number, hd: number): boolean => {
    const x0 = hx - hw / 2 - 0.85;
    const x1 = hx + hw / 2 + 0.85;
    const z0 = hz - hd / 2 - 0.85;
    const z1 = hz + hd / 2 + 0.85;

    if (
      isWaterPure(hx, hz) ||
      isWaterPure(x0, z0) ||
      isWaterPure(x1, z1) ||
      isWaterPure(x0, z1) ||
      isWaterPure(x1, z0)
    ) {
      return false;
    }
    // Keep Longgong Creek & starter spawn zone completely open
    if (z1 > -88 && z0 < -12 && x0 < 2480) return false;
    if (Math.hypot(hx - -96, hz - 12) < 25) return false;
    // Keep Hwy 61 corridor & interchange ramps clear
    if (x1 > HWY61_X - 30 && x0 < HWY61_X + 30) return false;
    for (const conn of HWY61_CONNECTORS) {
      const ch = conn.width / 2 + 1.4;
      if (conn.axis === 'ns') {
        if (x1 > conn.coord - ch && x0 < conn.coord + ch && z1 > conn.min - 2 && z0 < conn.max + 2) return false;
      } else {
        if (z1 > conn.coord - ch && z0 < conn.coord + ch && x1 > conn.min - 2 && x0 < conn.max + 2) return false;
      }
    }
    // Keep salt fields open
    if (hx >= 555 && hx <= 845 && hz >= -705 && hz <= -505) return false;
    if (hx >= -1820 && hx <= -1620 && hz >= 12915 && hz <= 13085) return false;
    // Keep streams clear
    for (const st of BUDAI_SMALL_STREAMS) {
      if (x1 > st.minX - 4 && x0 < st.maxX + 4 && z1 > st.minZ - 4 && z0 < st.maxZ + 4) return false;
    }

    for (const span of ROAD_SPANS) {
      const roadHalf = span.width / 2 + 0.75;
      if (span.axis === 'ns') {
        if (x1 > span.coord - roadHalf && x0 < span.coord + roadHalf && z1 > span.min - 4 && z0 < span.max + 4) {
          return false;
        }
      } else {
        if (z1 > span.coord - roadHalf && z0 < span.coord + roadHalf && x1 > span.min - 4 && x0 < span.max + 4) {
          return false;
        }
      }
    }
    for (const nr of BUDAI_NARROW_ROADS) {
      const nh = nr.width / 2 + 0.85;
      if (nr.axis === 'ns') {
        if (x1 > nr.coord - nh && x0 < nr.coord + nh && z1 > nr.min - 2 && z0 < nr.max + 2) return false;
      } else {
        if (z1 > nr.coord - nh && z0 < nr.coord + nh && x1 > nr.min - 2 && x0 < nr.max + 2) return false;
      }
    }
    for (const ps of BUDAI_PEDESTRIAN_STREETS) {
      const ph = ps.width / 2 + 0.8;
      if (ps.axis === 'ns') {
        if (x1 > ps.coord - ph && x0 < ps.coord + ph && z1 > ps.min - 2 && z0 < ps.max + 2) return false;
      } else {
        if (z1 > ps.coord - ph && z0 < ps.coord + ph && x1 > ps.min - 2 && x0 < ps.max + 2) return false;
      }
    }

    for (const sc of BUDAI_SCHOOL_CAMPUSES) {
      if (x1 > sc.x - sc.w / 2 - 6 && x0 < sc.x + sc.w / 2 + 6 && z1 > sc.z - sc.d / 2 - 6 && z0 < sc.z + sc.d / 2 + 6) {
        return false;
      }
    }
    for (const lm of BUDAI_LANDMARKS) {
      if (Math.hypot(hx - lm.x, hz - lm.z) < 21) return false;
    }
    for (const [px, pz, pw, pd] of BUDAI_FISHPONDS) {
      if (x1 > px - pw / 2 - 4 && x0 < px + pw / 2 + 4 && z1 > pz - pd / 2 - 4 && z0 < pz + pd / 2 + 4) {
        return false;
      }
    }
    for (const [px, pz, pw, pd] of BUDAI_PADDY_FIELDS) {
      if (x1 > px - pw / 2 - 4 && x0 < px + pw / 2 + 4 && z1 > pz - pd / 2 - 4 && z0 < pz + pd / 2 + 4) {
        return false;
      }
    }
    if (hasOverlapInGrid(hx, hz, hw, hd)) return false;
    return true;
  };

  const placed: DenseNeighborhoodBuildingSpec[] = [];
  let idx = 0;

  const pickKind = (hz: number, bias: RoadEdgeHouseKind): RoadEdgeHouseKind => {
    if (hz > 8300) {
      // Beimen district: predominantly 透天厝 (townhouse) & traditional 三合院 (sanheyuan)
      if (idx % 5 === 1 || idx % 5 === 3) return 'sanheyuan';
      if (idx % 7 === 0) return 'gable';
      return 'townhouse';
    }
    if (bias === 'apartment') return 'apartment';
    if (bias === 'shophouse') {
      if (idx % 4 === 1) return 'apartment';
      if (idx % 9 === 0) return 'shed';
      if (idx % 5 === 2) return 'townhouse';
      return idx % 6 === 3 ? 'gable' : 'shophouse';
    }
    if (idx % 8 === 0) return 'shed';
    if (idx % 6 === 2) return 'sanheyuan';
    if (idx % 4 === 1) return 'townhouse';
    return idx % 3 === 0 ? 'shophouse' : 'gable';
  };

  const tryAdd = (hx: number, hz: number, hwBase: number, hdBase: number, bias: RoadEdgeHouseKind, rotY: number) => {
    if (placed.length >= maxHouses) return;
    const kind = pickKind(hz, bias);
    const hw = kind === 'sanheyuan' ? 16.8 : kind === 'apartment' ? Math.max(hwBase, 13.6) : hwBase;
    const hd = kind === 'sanheyuan' ? 13.8 : kind === 'apartment' ? Math.max(hdBase, 12.2) : hdBase;

    if (!canPlace(hx, hz, hw, hd)) return;

    const storyRoll = idx % 5;
    const h =
      kind === 'apartment'
        ? 12.6 + (idx % 3) * 3.1
        : kind === 'townhouse'
          ? 9.4 + (idx % 3) * 3.1
          : kind === 'sanheyuan'
            ? 4.6
            : kind === 'shophouse'
              ? storyRoll === 0
                ? 12.4
                : storyRoll <= 2
                  ? 9.4
                  : 6.6
              : kind === 'shed'
                ? 4.6 + (idx % 2) * 1.2
                : 4.4 + (idx % 3) * 1.6;

    placed.push({
      x: hx,
      z: hz,
      w: hw,
      d: hd,
      h,
      kind,
      rotY,
      styleIdx: idx % 8,
      tierRank: idx < 560 ? 0 : idx < 1100 ? 1 : 2,
    });
    insertGrid({ x: hx, z: hz, w: hw, d: hd });
    idx++;
  };

  // Pass 1: Dense multi-row roadside ribbons (Row 1..4 behind roads, tighter in Budai core)
  for (const span of ROAD_SPANS) {
    if (placed.length >= maxHouses) break;
    const isBudaiCoreRoad = span.coord >= -220 && span.coord <= 1060 && span.min <= 520 && span.max >= -300;
    const step = isBudaiCoreRoad ? 12.4 : 14.0;
    for (const row of [0, 1, 2, 3]) {
      const lotFront = 11.0 + (row % 2) * 1.4;
      const lotDepth = 9.6 + (row % 2) * 1.1;
      const offset = span.width / 2 + ROAD_EDGE_SCOOTER_SETBACK + lotDepth / 2 + row * (isBudaiCoreRoad ? 12.8 : 14.8);

      for (let pos = span.min + 10; pos <= span.max - 10; pos += step) {
        if (placed.length >= maxHouses) break;
        for (const sideSign of [-1, 1] as const) {
          if (placed.length >= maxHouses) break;
          const hx = span.axis === 'ns' ? span.coord + sideSign * offset : pos;
          const hz = span.axis === 'ns' ? pos : span.coord + sideSign * offset;
          const hw = span.axis === 'ns' ? lotDepth : lotFront;
          const hd = span.axis === 'ns' ? lotFront : lotDepth;

          let bias: RoadEdgeHouseKind | null = null;
          for (const zc of EXPANDED_NEIGHBORHOOD_ZONES) {
            if (hx >= zc.minX && hx <= zc.maxX && hz >= zc.minZ && hz <= zc.maxZ) {
              bias = zc.kindBias ?? 'gable';
              break;
            }
          }
          if (!bias && row === 0 && (pos / step) % 2 < 1) {
            bias = hz > 8300 ? 'townhouse' : 'gable';
          }
          if (!bias) continue;

          const rotY =
            span.axis === 'ns'
              ? sideSign < 0
                ? Math.PI / 2
                : -Math.PI / 2
              : sideSign < 0
                ? 0
                : Math.PI;
          tryAdd(hx, hz, hw, hd, bias, rotY);
        }
      }
    }
  }

  // Pass 2: Dense inner-block neighborhood grid fill inside Budai downtown, Guogou, Haomeili & Beimen blocks
  const blockFillZones: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; stepX: number; stepZ: number; bias: RoadEdgeHouseKind }> = [
    { minX: -50, maxX: 1030, minZ: 34, maxZ: 465, stepX: 13.6, stepZ: 13.6, bias: 'shophouse' },
    { minX: 16, maxX: 1020, minZ: -225, maxZ: -115, stepX: 14.0, stepZ: 14.0, bias: 'apartment' },
    { minX: 380, maxX: 1030, minZ: 34, maxZ: 460, stepX: 15.0, stepZ: 15.0, bias: 'apartment' },
    { minX: 920, maxX: 1540, minZ: -4240, maxZ: -3800, stepX: 16.5, stepZ: 16.5, bias: 'shophouse' },
    { minX: 540, maxX: 1030, minZ: -700, maxZ: -310, stepX: 17.5, stepZ: 17.5, bias: 'gable' },
    { minX: 80, maxX: 440, minZ: 1020, maxZ: 3240, stepX: 21, stepZ: 21, bias: 'gable' },
    { minX: -1650, maxX: -1220, minZ: 4280, maxZ: 4540, stepX: 17, stepZ: 17, bias: 'gable' },
    { minX: 2040, maxX: 2340, minZ: -640, maxZ: 160, stepX: 20, stepZ: 20, bias: 'gable' },
    { minX: -1680, maxX: -1080, minZ: 9920, maxZ: 13100, stepX: 21, stepZ: 21, bias: 'townhouse' },
    { minX: 820, maxX: 1220, minZ: 9880, maxZ: 10680, stepX: 21, stepZ: 21, bias: 'townhouse' },
  ];
  for (const bz of blockFillZones) {
    if (placed.length >= maxHouses) break;
    for (let x = bz.minX; x <= bz.maxX; x += bz.stepX) {
      if (placed.length >= maxHouses) break;
      for (let z = bz.minZ; z <= bz.maxZ; z += bz.stepZ) {
        if (placed.length >= maxHouses) break;
        const w = 10.2 + (idx % 3) * 1.0;
        const d = 9.6 + ((idx + 1) % 3) * 1.0;
        const rotY = ((idx % 4) * Math.PI) / 2;
        tryAdd(x, z, w, d, bz.bias, rotY);
      }
    }
  }

  return placed;
}

export type TaiwanStreetCarBrand = 'toyota_altis' | 'toyota_camry' | 'nissan_sentra' | 'nissan_teana' | 'nissan_tiida';

export interface TaiwanStreetCarVariant {
  id: TaiwanStreetCarBrand;
  year: number;
  name: string;
  vehicleKind: VehicleKind;
  bodyStyle: 'sedan' | 'hatchback';
  defaultColors: number[];
  customEdition?: 'altis_60th_hybrid' | 'taiwan_taxi' | 'delivery_scooter' | 'harbor_freight';
}

export const PROTAGONIST_ALTIS_VARIANT: TaiwanStreetCarVariant = {
  id: 'toyota_altis',
  year: 2024,
  name: 'Toyota Corolla Altis 60th 特仕版',
  vehicleKind: 'sports',
  bodyStyle: 'sedan',
  defaultColors: [0x1f2226],
  customEdition: 'altis_60th_hybrid',
};

export const TAIWAN_STREET_CAR_VARIANTS: TaiwanStreetCarVariant[] = [
  { id: 'toyota_altis', year: 2006, name: '2006 Toyota Altis 1.8', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0xe2e8f0, 0x94a3b8, 0xf8fafc, 0x1e293b] },
  { id: 'toyota_altis', year: 2014, name: '2014 Toyota Altis 尊爵', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0xf8fafc, 0xcbd5e1, 0x334155, 0xf59e0b] },
  { id: 'toyota_altis', year: 2021, name: '2021 Toyota Altis Hybrid', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0xf1f5f9, 0x0f172a, 0x991b1b, 0x64748b] },
  { id: 'toyota_camry', year: 2008, name: '2008 Toyota Camry 2.4', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0x111827, 0xe2e8f0, 0xd6d3d1] },
  { id: 'toyota_camry', year: 2015, name: '2015 Toyota Camry 2.5', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0xf8fafc, 0x0f172a, 0x475569] },
  { id: 'toyota_camry', year: 2020, name: '2020 Toyota Camry 旗艦版', vehicleKind: 'sports', bodyStyle: 'sedan', defaultColors: [0x090d16, 0xf1f5f9, 0x7f1d1d] },
  { id: 'nissan_sentra', year: 2007, name: '2007 Nissan Sentra M1', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0xcbd5e1, 0x334155, 0xfef3c7] },
  { id: 'nissan_sentra', year: 2015, name: '2015 Nissan Super Sentra', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0xf8fafc, 0x94a3b8, 0x78350f] },
  { id: 'nissan_sentra', year: 2021, name: '2021 Nissan All-New Sentra', vehicleKind: 'sports', bodyStyle: 'sedan', defaultColors: [0xf1f5f9, 0xea580c, 0x1e293b] },
  { id: 'nissan_teana', year: 2006, name: '2006 Nissan Teana 2.3', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0x1e293b, 0xd6d3d1, 0x451a03] },
  { id: 'nissan_teana', year: 2011, name: '2011 Nissan Teana 2.5 XV', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0x0f172a, 0xe2e8f0, 0x581c87] },
  { id: 'nissan_tiida', year: 2009, name: '2009 Nissan Tiida 5D', vehicleKind: 'sedan', bodyStyle: 'hatchback', defaultColors: [0x94a3b8, 0x0284c7, 0xf8fafc, 0xbe123c] },
  { id: 'nissan_tiida', year: 2016, name: '2016 Nissan Big Tiida 5D', vehicleKind: 'sedan', bodyStyle: 'hatchback', defaultColors: [0xe2e8f0, 0xdc2626, 0x38bdf8, 0x1e293b] },
];

export const TAIWAN_STREET_TAXI_VARIANTS: TaiwanStreetCarVariant[] = [
  { id: 'toyota_altis', year: 2021, name: '布袋市區計程車 (Altis 小黃)', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0xfacc15], customEdition: 'taiwan_taxi' },
  { id: 'toyota_camry', year: 2018, name: '嘉南跨區計程車 (Camry 小黃)', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0xeab308], customEdition: 'taiwan_taxi' },
  { id: 'nissan_sentra', year: 2020, name: '高跟鞋接駁計程車 (Sentra 小黃)', vehicleKind: 'sedan', bodyStyle: 'sedan', defaultColors: [0xfacc15], customEdition: 'taiwan_taxi' },
];

export interface TrafficVehicleArchetype {
  archetypeId: string;
  kind: VehicleKind;
  name: string;
  colors: number[];
  cruiseSpeedMs: number;
  weight: number;
  allowHighway61: boolean;
  variant?: TaiwanStreetCarVariant;
  customEdition?: TaiwanStreetCarVariant['customEdition'];
}

export const TRAFFIC_VEHICLE_ARCHETYPES: TrafficVehicleArchetype[] = [
  {
    archetypeId: 'taiwan_taxi',
    kind: 'sedan',
    name: '台式小黃計程車',
    colors: [0xfacc15, 0xeab308],
    cruiseSpeedMs: 14.8,
    weight: 14,
    allowHighway61: true,
    customEdition: 'taiwan_taxi',
  },
  {
    archetypeId: 'commuter_scooter',
    kind: 'scooter',
    name: '台式白牌 125 通勤機車',
    colors: [0xdc2626, 0xf8fafc, 0x0f172a, 0x0284c7, 0x10b981],
    cruiseSpeedMs: 12.2,
    weight: 12,
    allowHighway61: false,
  },
  {
    archetypeId: 'delivery_scooter',
    kind: 'scooter',
    name: '布袋鮮蚵外送機車',
    colors: [0xf97316, 0x10b981, 0xec4899],
    cruiseSpeedMs: 12.8,
    weight: 8,
    allowHighway61: false,
    customEdition: 'delivery_scooter',
  },
  {
    archetypeId: 'urban_suv',
    kind: 'suv',
    name: '都會休旅 Crossover SUV',
    colors: [0xf1f5f9, 0x334155, 0x1e3a8a, 0x15803d, 0x991b1b],
    cruiseSpeedMs: 14.4,
    weight: 14,
    allowHighway61: true,
  },
  {
    archetypeId: 'oyster_pickup',
    kind: 'pickup',
    name: '鮮蚵海港漁業貨卡',
    colors: [0x0369a1, 0xf8fafc, 0x475569, 0x0f766e],
    cruiseSpeedMs: 12.4,
    weight: 7,
    allowHighway61: true,
  },
  {
    archetypeId: 'harbor_freight_pickup',
    kind: 'pickup',
    name: '布袋商港冷凍宅配貨卡',
    colors: [0xf8fafc, 0x1d4ed8, 0xd97706],
    cruiseSpeedMs: 12.0,
    weight: 6,
    allowHighway61: true,
    customEdition: 'harbor_freight',
  },
  {
    archetypeId: 'coastal_sports',
    kind: 'sports',
    name: '西濱海岸 GT 雙門轎跑',
    colors: [0xea580c, 0x0ea5e9, 0xdc2626, 0x111827, 0xfacc15],
    cruiseSpeedMs: 17.6,
    weight: 7,
    allowHighway61: true,
  },
];

export interface MultiplayerSessionState {
  mode: 'singleplayer' | 'multiplayer';
  connected: boolean;
  room: string;
}

export function createInitialMultiplayerState(): MultiplayerSessionState {
  return {
    mode: 'singleplayer',
    connected: false,
    room: '',
  };
}

export function sanitizeRoomCode(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20).toLowerCase();
  return cleaned || `budai-${Math.random().toString(36).slice(2, 6)}`;
}

export function transitionToRoomConnected(roomInput: string): MultiplayerSessionState {
  return {
    mode: 'multiplayer',
    connected: true,
    room: sanitizeRoomCode(roomInput),
  };
}

export function transitionBackToSingleplayer(): MultiplayerSessionState {
  return {
    mode: 'singleplayer',
    connected: false,
    room: '',
  };
}

/** 稀疏鄉村路段電線桿附掛路燈燈臂長度（約等於一台台式機車車長 ~1.85m） */
export const UTILITY_POLE_LAMP_ARM_LENGTH_M = 1.85;

/**
 * 判斷指定世界座標是否屬於聚落密度極低、房屋稀少的空曠鄉村路段
 * （用於決定路燈改支撐於電線桿上，而非單獨增設成排獨立燈桿）
 */
export function isSparseRuralStreetZone(x: number, z: number): boolean {
  for (const c of SETTLEMENT_CLUSTERS) {
    if (x >= c.minX - 35 && x <= c.maxX + 35 && z >= c.minZ - 35 && z <= c.maxZ + 35) {
      return false;
    }
  }
  return true;
}

export interface SparseRuralHomesteadSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  totalW: number;
  totalD: number;
  houseX: number;
  houseZ: number;
  houseW: number;
  houseD: number;
  houseH: number;
  yardX: number;
  yardZ: number;
  yardW: number;
  yardD: number;
  gateX: number;
  gateZ: number;
  gateWidth: number;
  doorSide: RoadEdgeDoorSide;
  rotY: number;
  styleIdx: number;
  roadName: string;
}

/**
 * 在原本空曠、房屋稀少的台灣鄉下路段配置少量（約 14–18 戶）獨立農村平房／鄉村宅院，
 * 每戶皆含屋前水泥磚砌前院（院子）與臨路雙開大鐵門（鐵門路口），
 * 並嚴格避開既有聚落、道路、橋梁、水道、魚塭、農田、草原與學校。
 */
export function resolveSparseRuralHomesteads(
  existingFootprints: OccupiedFootprint[] = [],
  maxHomesteads = 20
): SparseRuralHomesteadSpec[] {
  const occupied: OccupiedFootprint[] = existingFootprints.map((f) => ({ ...f }));
  const placed: SparseRuralHomesteadSpec[] = [];

  interface RuralCandidate {
    roadAxis: 'ns' | 'ew';
    roadCoord: number;
    roadWidth: number;
    roadName: string;
    pos: number;
    sideSign: -1 | 1;
    name: string;
  }

  const candidates: RuralCandidate[] = [
    // 東側大寮 / 景山曠野農路 — 2~3 層台灣鄉間透天厝 + 前院 + 鐵柵欄門口
    { roadAxis: 'ew', roadCoord: -720, roadWidth: 12, roadName: '洲南鹽場 · 景山路', pos: 1860, sideSign: 1, name: '布袋東郊雙層透天厝' },
    { roadAxis: 'ew', roadCoord: -720, roadWidth: 12, roadName: '洲南鹽場 · 景山路', pos: 2560, sideSign: -1, name: '振寮鐵柵欄庭院透天' },
    { roadAxis: 'ew', roadCoord: -720, roadWidth: 12, roadName: '洲南鹽場 · 景山路', pos: 3180, sideSign: 1, name: '景山北坡鄉村透天宅' },
    { roadAxis: 'ew', roadCoord: 16, roadWidth: 22, roadName: '中山路 / 縣道172線', pos: 2580, sideSign: 1, name: '大寮東段雙層透天厝' },
    { roadAxis: 'ew', roadCoord: 16, roadWidth: 22, roadName: '中山路 / 縣道172線', pos: 3020, sideSign: -1, name: '縣道172旁獨棟透天庭院' },
    { roadAxis: 'ew', roadCoord: 16, roadWidth: 22, roadName: '中山路 / 縣道172線', pos: 3420, sideSign: 1, name: '景山路口三層透天民宅' },
    { roadAxis: 'ew', roadCoord: 480, roadWidth: 12, roadName: '布袋南外環路', pos: 1320, sideSign: 1, name: '南外環田邊鐵門透天' },
    { roadAxis: 'ew', roadCoord: 480, roadWidth: 12, roadName: '布袋南外環路', pos: 1860, sideSign: -1, name: '大寮南畔紅磚透天宅' },
    // 過溝—鹽田開闊台17線北段
    { roadAxis: 'ns', roadCoord: 1056, roadWidth: 22, roadName: '台17線濱海公路北段', pos: -3350, sideSign: 1, name: '過溝南郊水產透天院落' },
    { roadAxis: 'ns', roadCoord: 1056, roadWidth: 22, roadName: '台17線濱海公路北段', pos: -2620, sideSign: 1, name: '海風鹽田守望透天厝' },
    { roadAxis: 'ew', roadCoord: -1800, roadWidth: 12, roadName: '漁電共生聯絡道', pos: 1280, sideSign: -1, name: '漁電平原獨棟透天宅' },
    { roadAxis: 'ns', roadCoord: 1056, roadWidth: 22, roadName: '台17線濱海公路北段', pos: -1280, sideSign: 1, name: '洲南鹽路旁台式透天厝' },
    // 龍江—新岑—新塭—好美里開闊公路
    { roadAxis: 'ns', roadCoord: 1056, roadWidth: 22, roadName: '台17線濱海公路南段', pos: 1420, sideSign: 1, name: '永安魚塭路邊透天住宅' },
    { roadAxis: 'ew', roadCoord: 2540, roadWidth: 12, roadName: '新岑漁村路', pos: 640, sideSign: -1, name: '新岑平原院落鐵門透天' },
    { roadAxis: 'ns', roadCoord: 1056, roadWidth: 22, roadName: '台17線濱海公路南段', pos: 3720, sideSign: 1, name: '新塭東側養殖人家透天' },
    { roadAxis: 'ew', roadCoord: 4380, roadWidth: 22, roadName: '好美里交流道聯外道', pos: 520, sideSign: -1, name: '好美東郊鄉下透天厝' },
    { roadAxis: 'ns', roadCoord: 1056, roadWidth: 22, roadName: '台17線濱海公路南段', pos: 5650, sideSign: 1, name: '八掌溪北岸庭院透天宅' },
    // 台南北門空曠鄉間路段
    { roadAxis: 'ns', roadCoord: 1056, roadWidth: 22, roadName: '台17線北門段', pos: 8920, sideSign: 1, name: '北門北郊鐵柵門透天厝' },
    { roadAxis: 'ns', roadCoord: 1056, roadWidth: 22, roadName: '台17線北門段', pos: 11260, sideSign: 1, name: '鹽鄉台17旁二樓半透天' },
    { roadAxis: 'ew', roadCoord: 13040, roadWidth: 12, roadName: '井仔腳瓦盤鹽田大道', pos: -420, sideSign: -1, name: '井仔腳東側海風透天厝' },
  ];

  const isClear = (cx: number, cz: number, tw: number, td: number): boolean => {
    const x0 = cx - tw / 2 - 1.2;
    const x1 = cx + tw / 2 + 1.2;
    const z0 = cz - td / 2 - 1.2;
    const z1 = cz + td / 2 + 1.2;

    if (!isSparseRuralStreetZone(cx, cz)) return false;
    if (isWaterPure(cx, cz) || isWaterPure(x0, z0) || isWaterPure(x1, z1) || isWaterPure(x0, z1) || isWaterPure(x1, z0)) {
      return false;
    }
    if (z1 > -88 && z0 < -12 && x0 < 2480) return false;
    if (x1 > HWY61_X - 30 && x0 < HWY61_X + 30) return false;

    for (const conn of HWY61_CONNECTORS) {
      const ch = conn.width / 2 + 2;
      if (conn.axis === 'ns') {
        if (x1 > conn.coord - ch && x0 < conn.coord + ch && z1 > conn.min - 3 && z0 < conn.max + 3) return false;
      } else {
        if (z1 > conn.coord - ch && z0 < conn.coord + ch && x1 > conn.min - 3 && x0 < conn.max + 3) return false;
      }
    }
    for (const span of ROAD_SPANS) {
      const roadHalf = span.width / 2 + 0.9;
      if (span.axis === 'ns') {
        if (x1 > span.coord - roadHalf && x0 < span.coord + roadHalf && z1 > span.min - 4 && z0 < span.max + 4) return false;
      } else {
        if (z1 > span.coord - roadHalf && z0 < span.coord + roadHalf && x1 > span.min - 4 && x0 < span.max + 4) return false;
      }
    }
    for (const nr of BUDAI_NARROW_ROADS) {
      const nh = nr.width / 2 + 1.2;
      if (nr.axis === 'ns') {
        if (x1 > nr.coord - nh && x0 < nr.coord + nh && z1 > nr.min - 2 && z0 < nr.max + 2) return false;
      } else {
        if (z1 > nr.coord - nh && z0 < nr.coord + nh && x1 > nr.min - 2 && x0 < nr.max + 2) return false;
      }
    }
    for (const st of BUDAI_SMALL_STREAMS) {
      if (x1 > st.minX - 5 && x0 < st.maxX + 5 && z1 > st.minZ - 5 && z0 < st.maxZ + 5) return false;
    }
    for (const sc of BUDAI_SCHOOL_CAMPUSES) {
      if (x1 > sc.x - sc.w / 2 - 12 && x0 < sc.x + sc.w / 2 + 12 && z1 > sc.z - sc.d / 2 - 12 && z0 < sc.z + sc.d / 2 + 12) return false;
    }
    for (const lm of BUDAI_LANDMARKS) {
      if (Math.hypot(cx - lm.x, cz - lm.z) < 34) return false;
    }
    for (const [px, pz, pw, pd] of BUDAI_FISHPONDS) {
      if (x1 > px - pw / 2 - 5 && x0 < px + pw / 2 + 5 && z1 > pz - pd / 2 - 5 && z0 < pz + pd / 2 + 5) return false;
    }
    for (const [px, pz, pw, pd] of BUDAI_PADDY_FIELDS) {
      if (x1 > px - pw / 2 - 4 && x0 < px + pw / 2 + 4 && z1 > pz - pd / 2 - 4 && z0 < pz + pd / 2 + 4) return false;
    }
    for (const gr of BUDAI_GRASSLANDS) {
      if (x1 > gr.cx - gr.w / 2 - 2 && x0 < gr.cx + gr.w / 2 + 2 && z1 > gr.cz - gr.d / 2 - 2 && z0 < gr.cz + gr.d / 2 + 2) return false;
    }
    for (const fp of occupied) {
      if (x1 > fp.x - fp.w / 2 - 2 && x0 < fp.x + fp.w / 2 + 2 && z1 > fp.z - fp.d / 2 - 2 && z0 < fp.z + fp.d / 2 + 2) return false;
    }
    for (const prev of placed) {
      if (Math.hypot(cx - prev.x, cz - prev.z) < 160) return false;
    }
    return true;
  };

  candidates.forEach((cand, idx) => {
    if (placed.length >= maxHomesteads) return;

    const frontMargin = 1.15; // 鐵柵欄圍牆與門柱緊貼路緣約 1.15m
    const yardFront = 16.0 + (idx % 3) * 1.4; // width parallel to road
    const yardDepth = 8.6 + (idx % 2) * 1.0; // courtyard depth from gate to house front
    const houseFront = 11.8 + (idx % 2) * 1.4;
    const houseDepth = 8.6 + (idx % 2) * 0.8;
    const totalDepth = yardDepth + houseDepth;
    const totalFront = yardFront;

    const centerDistFromRoadCenter = cand.roadWidth / 2 + frontMargin + totalDepth / 2;
    const gateDistFromRoadCenter = cand.roadWidth / 2 + frontMargin;
    const yardCenterDist = gateDistFromRoadCenter + yardDepth / 2;
    const houseCenterDist = gateDistFromRoadCenter + yardDepth + houseDepth / 2;

    const cx = cand.roadAxis === 'ns' ? cand.roadCoord + cand.sideSign * centerDistFromRoadCenter : cand.pos;
    const cz = cand.roadAxis === 'ns' ? cand.pos : cand.roadCoord + cand.sideSign * centerDistFromRoadCenter;
    const totalW = cand.roadAxis === 'ns' ? totalDepth : totalFront;
    const totalD = cand.roadAxis === 'ns' ? totalFront : totalDepth;

    if (!isClear(cx, cz, totalW, totalD)) return;

    const yardX = cand.roadAxis === 'ns' ? cand.roadCoord + cand.sideSign * yardCenterDist : cand.pos;
    const yardZ = cand.roadAxis === 'ns' ? cand.pos : cand.roadCoord + cand.sideSign * yardCenterDist;
    const yardW = cand.roadAxis === 'ns' ? yardDepth : yardFront;
    const yardD = cand.roadAxis === 'ns' ? yardFront : yardDepth;

    const houseX = cand.roadAxis === 'ns' ? cand.roadCoord + cand.sideSign * houseCenterDist : cand.pos;
    const houseZ = cand.roadAxis === 'ns' ? cand.pos : cand.roadCoord + cand.sideSign * houseCenterDist;
    const houseW = cand.roadAxis === 'ns' ? houseDepth : houseFront;
    const houseD = cand.roadAxis === 'ns' ? houseFront : houseDepth;

    const gateX = cand.roadAxis === 'ns' ? cand.roadCoord + cand.sideSign * gateDistFromRoadCenter : cand.pos;
    const gateZ = cand.roadAxis === 'ns' ? cand.pos : cand.roadCoord + cand.sideSign * gateDistFromRoadCenter;

    const doorSide: RoadEdgeDoorSide =
      cand.roadAxis === 'ns'
        ? cand.sideSign < 0
          ? 'east'
          : 'west'
        : cand.sideSign < 0
          ? 'south'
          : 'north';

    // Local +Z faces outward to the road when rotY=0 (front yard/gate at +Z side)
    const rotY =
      cand.roadAxis === 'ns'
        ? cand.sideSign < 0
          ? Math.PI / 2
          : -Math.PI / 2
        : cand.sideSign < 0
          ? 0
          : Math.PI;

    const spec: SparseRuralHomesteadSpec = {
      id: `rural_homestead_${placed.length}`,
      name: cand.name,
      x: cx,
      z: cz,
      totalW,
      totalD,
      houseX,
      houseZ,
      houseW,
      houseD,
      houseH: 6.4 + (idx % 3) * 3.1,
      yardX,
      yardZ,
      yardW,
      yardD,
      gateX,
      gateZ,
      gateWidth: 4.8,
      doorSide,
      rotY,
      styleIdx: idx % 6,
      roadName: cand.roadName,
    };

    placed.push(spec);
    occupied.push({ x: cx, z: cz, w: totalW, d: totalD });
  });

  return placed;
}

// ============================================================================
// 嘉義縣 1:1 全縣大尺度開放世界（山海平原：東石、朴子、太保高鐵、故宮南院、
// 新港、義竹、鹿草、水上北回歸線、嘉義市、民雄、大林、竹崎、觸口、梅山、大埔曾文、阿里山）
// 1 world unit = 1 meter，共用布袋漁市錨點 (-68, -7) = (23.3775°N, 120.1558°E)
// ============================================================================

export const COUNTY_STREETLAMP_HEIGHT_M = 7.5; // 五台標準轎車疊高 (~7.5m)
export const COUNTY_POLE_LAMP_ARM_M = UTILITY_POLE_LAMP_ARM_LENGTH_M; // 約一台機車長 (~1.85m)

export interface ChiayiCountyLandmarkDef extends LandmarkDef {
  township: string;
  elevationM: number;
  kind: 'harbor' | 'temple' | 'civic' | 'station' | 'museum' | 'nature' | 'reservoir' | 'alpine';
}

export const CHIAYI_COUNTY_LANDMARKS: ChiayiCountyLandmarkDef[] = [
  { id: 'dongshi_wharf', township: '東石鄉', name: '東石漁人碼頭・彩霞海堤', subtitle: 'Dongshi Fisherman Wharf', x: -2090, z: -8310, color: '#0ea5e9', elevationM: 0, kind: 'harbor' },
  { id: 'puzi_temple', township: '朴子市', name: '朴子配天宮・海通路商圈', subtitle: 'Puzi Peitian Mazu Temple', x: 9245, z: -9695, color: '#f97316', elevationM: 0, kind: 'temple' },
  { id: 'yizhu_town', township: '義竹鄉', name: '義竹翁岳生故居・玉米田大道', subtitle: 'Yizhu Countryside Hub', x: 8835, z: 4590, color: '#84cc16', elevationM: 0, kind: 'civic' },
  { id: 'lucao_town', township: '鹿草鄉', name: '鹿草圓山宮・農田縱橫區', subtitle: 'Lucao Yuanshan Temple', x: 15170, z: -3940, color: '#22c55e', elevationM: 0, kind: 'temple' },
  { id: 'npm_southern', township: '太保市', name: '國立故宮博物院南部院區', subtitle: 'Southern Branch of NPM', x: 14660, z: -9025, color: '#eab308', elevationM: 0, kind: 'museum' },
  { id: 'taibao_civic', township: '太保市', name: '嘉義縣政府・太保太子大道特區', subtitle: 'Chiayi County Hall & Taibao', x: 15540, z: -9620, color: '#38bdf8', elevationM: 0, kind: 'civic' },
  { id: 'thsr_chiayi', township: '太保市', name: '高鐵嘉義站・太保特區', subtitle: 'THSR Chiayi Station', x: 17010, z: -9080, color: '#f59e0b', elevationM: 0, kind: 'station' },
  { id: 'xingang_temple', township: '新港鄉', name: '新港奉天宮・板頭交趾陶村', subtitle: 'Xingang Fengtian Temple', x: 19560, z: -19770, color: '#ef4444', elevationM: 0, kind: 'temple' },
  { id: 'shuishang_tropic', township: '水上鄉', name: '水上北回歸線太陽館', subtitle: 'Tropic of Cancer Solar Park', x: 26410, z: -5600, color: '#fb923c', elevationM: 6, kind: 'museum' },
  { id: 'chiayi_fountain', township: '嘉義市', name: '嘉義中央噴水圓環・文化路夜市', subtitle: 'Chiayi Central Fountain', x: 29980, z: -11360, color: '#38bdf8', elevationM: 18, kind: 'civic' },
  { id: 'minxiong_ccu', township: '民雄鄉', name: '民雄中正大學・旺萊山鳳梨園', subtitle: 'Minxiong & CCU Campus', x: 30200, z: -19660, color: '#a3e635', elevationM: 18, kind: 'civic' },
  { id: 'dalin_sugar', township: '大林鎮', name: '大林糖廠・米蘭小鎮驛站', subtitle: 'Dalin Sugar Mill & Town', x: 30290, z: -24760, color: '#facc15', elevationM: 18, kind: 'civic' },
  { id: 'zhuqi_park', township: '竹崎鄉', name: '竹崎親水公園・天空走廊', subtitle: 'Zhuqi Waterfront & Skywalk', x: 40295, z: -16120, color: '#14b8a6', elevationM: 112, kind: 'nature' },
  { id: 'chukou_gateway', township: '番路鄉', name: '觸口牛埔仔草原・阿里山山門', subtitle: 'Chukou Alishan Foothills', x: 44995, z: -7260, color: '#10b981', elevationM: 175, kind: 'nature' },
  { id: 'meishan_ladder', township: '梅山鄉', name: '梅山太平雲梯・三十六彎山道', subtitle: 'Meishan Taiping Suspension Bridge', x: 45300, z: -20110, color: '#38bdf8', elevationM: 225, kind: 'alpine' },
  { id: 'dapu_reservoir', township: '大埔鄉', name: '大埔曾文水庫・湖濱觀景壩', subtitle: 'Zengwen Reservoir Overlook', x: 44890, z: 8795, color: '#06b6d4', elevationM: 175, kind: 'reservoir' },
  { id: 'liujiao_suanzhou', township: '六腳鄉', name: '六腳蒜頭糖廠・蔗埕文化園區', subtitle: 'Liujiao Suantou Sugar Mill', x: 13800, z: -12980, color: '#facc15', elevationM: 0, kind: 'civic' },
  { id: 'xikou_oldstreet', township: '溪口鄉', name: '溪口老街・開元殿・北極殿', subtitle: 'Xikou Old Street & Temples', x: 24695, z: -24870, color: '#fb923c', elevationM: 12, kind: 'temple' },
  { id: 'zhongpu_granary', township: '中埔鄉', name: '中埔穀倉農創園區・台18山腳線', subtitle: 'Zhongpu Granary & Foothills', x: 37400, z: -5260, color: '#84cc16', elevationM: 65, kind: 'nature' },
  { id: 'alishan_park', township: '阿里山鄉', name: '阿里山國家森林遊樂區・神木站', subtitle: 'Alishan Forest & Sacred Trees', x: 66040, z: -14735, color: '#34d399', elevationM: 2170, kind: 'alpine' },
  { id: 'dongshi_aogu', township: '東石鄉', name: '東石鰲鼓濕地森林園區・觀海樓', subtitle: 'Aogu Wetland Forest Park', x: -865, z: -13790, color: '#14b8a6', elevationM: 0, kind: 'nature' },
  { id: 'minxiong_haunted', township: '民雄鄉', name: '民雄劉家古厝・文化藝術園區', subtitle: 'Minxiong Historic Mansion', x: 26410, z: -19460, color: '#a855f7', elevationM: 18, kind: 'civic' },
  { id: 'shuishang_airport', township: '水上鄉', name: '嘉義水上航空站・機場跑道旁', subtitle: 'Chiayi Airport Corridor', x: 24140, z: -9330, color: '#38bdf8', elevationM: 12, kind: 'station' },
  { id: 'meishan_36bends', township: '梅山鄉', name: '梅山三十六彎・望風亭山道', subtitle: 'Meishan 36 Hairpin Bends', x: 44490, z: -20400, color: '#0ea5e9', elevationM: 320, kind: 'alpine' },
  { id: 'zhuqi_fenqihu', township: '竹崎鄉', name: '奮起湖老街・阿里山森鐵車庫', subtitle: 'Fenqihu Old Street & Railway', x: 55010, z: -14085, color: '#f59e0b', elevationM: 1400, kind: 'alpine' },
];

export interface ChiayiCountyRoadDef {
  id: string;
  name: string;
  routeCode: string;
  width: number;
  points: Array<[number, number]>;
}

export const CHIAYI_COUNTY_ROADS: ChiayiCountyRoadDef[] = [
  {
    id: 'county_tai17_north',
    name: '台17線西濱公路（過溝—東石漁人碼頭—鰲鼓濕地）',
    routeCode: '台17線',
    width: 18,
    points: [
      [1056, -4020],
      [1056, -5400],
      [-550, -6850],
      [-2090, -8310],
      [-1550, -13500],
    ],
  },
  {
    id: 'county_168',
    name: '縣道168線（東石—朴子—故宮南院—太保高鐵—水上—嘉義市）',
    routeCode: '縣168',
    width: 18,
    points: [
      [-2090, -8310],
      [3500, -9000],
      [9245, -9695],
      [14660, -9025],
      [17010, -9080],
      [21800, -7600],
      [26410, -5600],
      [29980, -11360],
    ],
  },
  {
    id: 'county_163',
    name: '縣道163線（布袋景山—義竹—鹿草—水上—嘉義市）',
    routeCode: '縣163',
    width: 16,
    points: [
      [3780, 16],
      [6200, 2300],
      [8835, 4590],
      [12100, 200],
      [15170, -3940],
      [21000, -4900],
      [26410, -5600],
    ],
  },
  {
    id: 'county_tai82',
    name: '台82線東西向快速道路（東石—朴子—太保—水上走廊）',
    routeCode: '台82線',
    width: 22,
    points: [
      [-1800, -7600],
      [9245, -7600],
      [17010, -7600],
      [26410, -6500],
      [33800, -6500],
    ],
  },
  {
    id: 'county_tai19',
    name: '台19線中央公路（六腳—朴子—義竹—鹽水）',
    routeCode: '台19線',
    width: 16,
    points: [
      [9245, -21500],
      [9245, -9695],
      [9040, -2500],
      [8835, 4590],
      [8835, 11800],
    ],
  },
  {
    id: 'county_157_159',
    name: '縣道157 / 159（朴子—新港奉天宮—民雄 / 嘉義市）',
    routeCode: '縣159',
    width: 15,
    points: [
      [9245, -9695],
      [14200, -14800],
      [19560, -19770],
      [25200, -19700],
      [30200, -19660],
    ],
  },
  {
    id: 'county_159_city',
    name: '縣道159甲線（新港—北港路—嘉義噴水圓環）',
    routeCode: '縣159甲',
    width: 16,
    points: [
      [19560, -19770],
      [24600, -15600],
      [29980, -11360],
    ],
  },
  {
    id: 'county_tai1',
    name: '台1線省道（大林糖廠—民雄中正—嘉義市—水上太陽館）',
    routeCode: '台1線',
    width: 20,
    points: [
      [30290, -26400],
      [30290, -24760],
      [30200, -19660],
      [29980, -11360],
      [26410, -5600],
      [25200, 1800],
    ],
  },
  {
    id: 'county_tai3',
    name: '台3線內山公路（梅山太平—竹崎—中埔觸口—大埔曾文水庫）',
    routeCode: '台3線',
    width: 16,
    points: [
      [45300, -23800],
      [45300, -20110],
      [40295, -16120],
      [42800, -11800],
      [44995, -7260],
      [45200, 800],
      [44890, 8795],
    ],
  },
  {
    id: 'county_tai18_alishan',
    name: '台18線阿里山公路（嘉義噴水圓環—觸口山門—阿里山森林園區）',
    routeCode: '台18線',
    width: 17,
    points: [
      [29980, -11360],
      [37500, -9300],
      [44995, -7260],
      [51200, -9600],
      [56800, -12400],
      [61500, -13800],
      [66040, -14735],
    ],
  },
  // Local 1:1 Town Grids & Inter-town Ramp Connectors (indices >= 10)
  {
    id: 'town_dongshi_main',
    name: '東石鄉彩霞大道・海埔海產街',
    routeCode: '東石街廓',
    width: 15,
    points: [
      [-2360, -8310],
      [-1720, -8310],
    ],
  },
  {
    id: 'town_dongshi_xiantian',
    name: '東石鄉先天路・住宅大道',
    routeCode: '東石先天路',
    width: 13,
    points: [
      [-2320, -8580],
      [-1780, -8580],
    ],
  },
  {
    id: 'town_dongshi_cross',
    name: '東石鄉漁港東街',
    routeCode: '東石漁港街',
    width: 13,
    points: [
      [-1860, -8660],
      [-1860, -7980],
    ],
  },
  {
    id: 'town_dongshi_wharf_west',
    name: '東石鄉漁人碼頭西街',
    routeCode: '東石西街',
    width: 13,
    points: [
      [-2280, -8660],
      [-2280, -8020],
    ],
  },
  {
    id: 'town_puzi_haitong',
    name: '朴子市海通路・山通路商圈軸線',
    routeCode: '朴子海通路',
    width: 16,
    points: [
      [8840, -9695],
      [9640, -9695],
    ],
  },
  {
    id: 'town_puzi_kaiyuan',
    name: '朴子市開元路・水道頭文創街',
    routeCode: '朴子開元路',
    width: 14,
    points: [
      [8880, -9410],
      [9600, -9410],
    ],
  },
  {
    id: 'town_puzi_guangfu',
    name: '朴子市光復路・中正老街',
    routeCode: '朴子光復路',
    width: 14,
    points: [
      [8880, -9960],
      [9600, -9960],
    ],
  },
  {
    id: 'town_puzi_culture',
    name: '朴子市文化南路',
    routeCode: '朴子文化路',
    width: 14,
    points: [
      [9000, -10040],
      [9000, -9320],
    ],
  },
  {
    id: 'town_puzi_east',
    name: '朴子市大同東路・交流道聯絡道',
    routeCode: '朴子大道',
    width: 15,
    points: [
      [9490, -10040],
      [9490, -8620],
    ],
  },
  {
    id: 'town_taibao_xianghe',
    name: '太保市祥和一路・嘉義縣政府大道',
    routeCode: '太保祥和路',
    width: 18,
    points: [
      [14460, -9620],
      [17240, -9620],
    ],
  },
  {
    id: 'town_taibao_taizi',
    name: '太保市太子大道・故宮高鐵軸線',
    routeCode: '太保太子大道',
    width: 18,
    points: [
      [14460, -9060],
      [17320, -9060],
    ],
  },
  {
    id: 'town_taibao_npm_ns',
    name: '太保市故宮北路',
    routeCode: '故宮北路',
    width: 15,
    points: [
      [14660, -9740],
      [14660, -8760],
    ],
  },
  {
    id: 'town_taibao_civic_ns',
    name: '太保市縣府中路',
    routeCode: '縣府中路',
    width: 16,
    points: [
      [15540, -9740],
      [15540, -8760],
    ],
  },
  {
    id: 'town_taibao_thsr_ns',
    name: '太保市高鐵大道聯絡線',
    routeCode: '高鐵大道',
    width: 17,
    points: [
      [17010, -9740],
      [17010, -8600],
    ],
  },
  {
    id: 'town_xingang_zhongshan',
    name: '新港鄉中山路・奉天宮香客大道',
    routeCode: '新港中山路',
    width: 16,
    points: [
      [19200, -19770],
      [19940, -19770],
    ],
  },
  {
    id: 'town_xingang_xinmin',
    name: '新港鄉新民路',
    routeCode: '新港新民路',
    width: 14,
    points: [
      [19240, -19500],
      [19880, -19500],
    ],
  },
  {
    id: 'town_xingang_dengyun',
    name: '新港鄉登雲路・古蹟街',
    routeCode: '新港登雲路',
    width: 14,
    points: [
      [19240, -20040],
      [19880, -20040],
    ],
  },
  {
    id: 'town_xingang_ns_west',
    name: '新港鄉宮前街',
    routeCode: '新港宮前街',
    width: 14,
    points: [
      [19320, -20120],
      [19320, -19420],
    ],
  },
  {
    id: 'town_xingang_ns_east',
    name: '新港鄉大興路',
    routeCode: '新港大興路',
    width: 14,
    points: [
      [19780, -20120],
      [19780, -19420],
    ],
  },
  {
    id: 'county_157_liujiao_xikou',
    name: '縣道157線（朴子—六腳蒜頭糖廠—新港—溪口—大林）',
    routeCode: '縣157',
    width: 16,
    points: [
      [9245, -9695],
      [13800, -12980],
      [19560, -19770],
      [24695, -24870],
      [30290, -24760],
    ],
  },
  {
    id: 'county_18_zhongpu',
    name: '台18線阿里山公路（水上—中埔穀倉—觸口—阿里山）',
    routeCode: '台18線',
    width: 18,
    points: [
      [26410, -5600],
      [37400, -5260],
      [44995, -7260],
      [66040, -14735],
    ],
  },
  {
    id: 'county_162a_fenqihu',
    name: '梅山三十六彎—竹崎奮起湖—阿里山高山聯絡道',
    routeCode: '縣162甲',
    width: 14,
    points: [
      [44490, -20400],
      [45300, -20110],
      [40295, -16120],
      [55010, -14085],
      [66040, -14735],
    ],
  },
];

function distPointToSegmentXZ(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-4) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + t * vx;
  const cz = az + t * vz;
  return Math.hypot(px - cx, pz - cz);
}

export function isOnChiayiCountyRoad(x: number, z: number): boolean {
  // Quick AABB rejection for Budai downtown inner grid (handled by ROAD_SPANS)
  for (const road of CHIAYI_COUNTY_ROADS) {
    const half = road.width / 2 + 1.2;
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const minX = Math.min(ax, bx) - half;
      const maxX = Math.max(ax, bx) + half;
      const minZ = Math.min(az, bz) - half;
      const maxZ = Math.max(az, bz) + half;
      if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
      if (distPointToSegmentXZ(x, z, ax, az, bx, bz) <= half) {
        return true;
      }
    }
  }
  return false;
}

/**
 * 嘉義縣 1:1 地勢高度函式（公尺）：
 * - 西側沿海與嘉南平原（X <= 24000：布袋、東石、朴子、太保、義竹、鹿草、新港）維持 0m 海平面基準
 * - X = 24000 往東經過嘉義市（~18m）、水上/民雄/大林（~6..18m），進入竹崎（~112m）、觸口（~175m）、梅山（~225m）、曾文水庫（~175m），並沿阿里山脈攀升至阿里山園區（~860m）
 */
export function getChiayiTerrainHeight(x: number, z: number): number {
  if (x <= 24000) return 0;

  // Smoothstep eastern elevation ramp
  const foothillT = Math.max(0, Math.min(1, (x - 24000) / (46000 - 24000)));
  const foothillSmooth = foothillT * foothillT * (3 - 2 * foothillT);
  let y = foothillSmooth * 185;

  if (x > 44000) {
    const alpineT = Math.max(0, Math.min(1, (x - 44000) / (67000 - 44000)));
    const alpineSmooth = alpineT * alpineT * (3 - 2 * alpineT);
    y += alpineSmooth * 1995;
  }

  // Gentle organic ridge modulation outside towns & lakes
  if (x > 33000) {
    const ridgeWeight = Math.min(1, (x - 33000) / 14000);
    y += ridgeWeight * (Math.sin(x * 0.00042) * Math.cos(z * 0.00048) * 18 + Math.sin((x + z) * 0.00025) * 12);
  }

  // Smooth plateau blend around county landmarks so plazas/roads sit level
  for (const lm of CHIAYI_COUNTY_LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < 260) {
      const w = d <= 90 ? 1 : 1 - (d - 90) / 170;
      const ws = w * w * (3 - 2 * w);
      y = y * (1 - ws) + lm.elevationM * ws;
    }
  }

  // Flatten Zengwen Reservoir basin surface slightly above lake water line for banks
  if (x >= 43000 && x <= 48000 && z >= 9000 && z <= 14000) {
    const dx = (x - 45400) / 2250;
    const dz = (z - 11500) / 2350;
    const r = Math.hypot(dx, dz);
    if (r < 1.15) {
      const lakeBlend = r <= 0.85 ? 1 : (1.15 - r) / 0.3;
      y = y * (1 - lakeBlend) + 152 * lakeBlend;
    }
  }

  return Math.max(0, Number(y.toFixed(2)));
}

export const CHIAYI_COUNTY_GRASSLANDS: GrasslandDef[] = [
  { id: 'chiayi_grass_dongshi', name: '東石海風牧草園', cx: -1150, cz: -7900, w: 620, d: 460 },
  { id: 'chiayi_grass_puzi', name: '朴子溪南大草原', cx: 6400, cz: -8400, w: 740, d: 520 },
  { id: 'chiayi_grass_taibao', name: '太保高鐵東側綠地', cx: 18900, cz: -10200, w: 720, d: 540 },
  { id: 'chiayi_grass_lucao', name: '鹿草開闊農牧草原', cx: 13800, cz: -2800, w: 760, d: 560 },
  { id: 'chiayi_grass_yizhu', name: '義竹南野綠草原', cx: 10200, cz: 3900, w: 700, d: 520 },
  { id: 'chiayi_grass_xingang', name: '新港田園草坡', cx: 18400, cz: -18200, w: 680, d: 480 },
  { id: 'chiayi_grass_minxiong', name: '民雄鳳梨山丘草地', cx: 31800, cz: -17800, w: 720, d: 520 },
  { id: 'chiayi_grass_chukou', name: '觸口牛埔仔大草原', cx: 44100, cz: -7950, w: 780, d: 560 },
];

// [cx, cz, w, d, hasSolar]
export const CHIAYI_COUNTY_FISHPONDS: Array<[number, number, number, number, boolean]> = [
  [-1310, -8040, 220, 210, true],   // inside chiayi_grass_dongshi
  [-980, -7760, 200, 190, false],
  [520, -6400, 420, 460, true],
  [2100, -7200, 440, 480, true],
  [6220, -8560, 240, 220, true],    // inside chiayi_grass_puzi
  [10020, 3760, 220, 210, false],   // inside chiayi_grass_yizhu
];

// [cx, cz, w, d]
export const CHIAYI_COUNTY_PADDY_FIELDS: Array<[number, number, number, number]> = [
  [-990, -8050, 220, 200],          // on dongshi meadow edge
  [6590, -8240, 280, 240],          // inside puzi grassland
  [18720, -10060, 320, 260],        // inside taibao grassland
  [19100, -10360, 280, 220],
  [13620, -2640, 320, 260],         // inside lucao grassland
  [14010, -2960, 290, 240],
  [10390, 4040, 280, 230],          // inside yizhu grassland
  [18400, -18200, 340, 260],        // inside xingang grassland
  [31800, -17800, 340, 260],        // inside minxiong grassland
  [13400, -11800, 460, 420],
  [21400, -14200, 480, 440],
  [26200, -21400, 480, 440],
];

export const CHIAYI_RURAL_HOMESTEADS: SparseRuralHomesteadSpec[] = (() => {
  const specs: Array<{
    name: string;
    roadName: string;
    roadPts: Array<[number, number]>;
    segIdx: number;
    t: number;
    sideSign: 1 | -1;
    roadWidth: number;
  }> = [
    { name: '東石海堤鐵門農舍透天', roadName: '台17線西濱公路', roadPts: CHIAYI_COUNTY_ROADS[0].points, segIdx: 2, t: 0.55, sideSign: 1, roadWidth: 18 },
    { name: '朴子溪南前院透天宅', roadName: '縣道168線', roadPts: CHIAYI_COUNTY_ROADS[1].points, segIdx: 1, t: 0.52, sideSign: -1, roadWidth: 18 },
    { name: '太保田野鐵門三層透天', roadName: '縣道168線', roadPts: CHIAYI_COUNTY_ROADS[1].points, segIdx: 4, t: 0.55, sideSign: 1, roadWidth: 18 },
    { name: '義竹玉米田院落透天厝', roadName: '縣道163線', roadPts: CHIAYI_COUNTY_ROADS[2].points, segIdx: 0, t: 0.62, sideSign: -1, roadWidth: 16 },
    { name: '鹿草鄉間鐵門庭院宅', roadName: '縣道163線', roadPts: CHIAYI_COUNTY_ROADS[2].points, segIdx: 2, t: 0.48, sideSign: 1, roadWidth: 16 },
    { name: '台19線六腳紅磚透天宅', roadName: '台19線', roadPts: CHIAYI_COUNTY_ROADS[4].points, segIdx: 0, t: 0.58, sideSign: 1, roadWidth: 16 },
    { name: '新港田邊鐵門前院透天', roadName: '縣道157 / 159', roadPts: CHIAYI_COUNTY_ROADS[5].points, segIdx: 0, t: 0.5, sideSign: -1, roadWidth: 15 },
    { name: '民雄鳳梨坡鄉村透天厝', roadName: '縣道157 / 159', roadPts: CHIAYI_COUNTY_ROADS[5].points, segIdx: 2, t: 0.6, sideSign: 1, roadWidth: 15 },
    { name: '大林糖路獨棟庭院透天', roadName: '台1線省道', roadPts: CHIAYI_COUNTY_ROADS[7].points, segIdx: 1, t: 0.5, sideSign: -1, roadWidth: 20 },
    { name: '水上北回農田鐵門透天', roadName: '台1線省道', roadPts: CHIAYI_COUNTY_ROADS[7].points, segIdx: 3, t: 0.55, sideSign: 1, roadWidth: 20 },
    { name: '竹崎山坡竹林院落透天', roadName: '台3線內山公路', roadPts: CHIAYI_COUNTY_ROADS[8].points, segIdx: 1, t: 0.45, sideSign: 1, roadWidth: 16 },
    { name: '中埔觸口前院大鐵門宅', roadName: '台18線阿里山公路', roadPts: CHIAYI_COUNTY_ROADS[9].points, segIdx: 1, t: 0.5, sideSign: -1, roadWidth: 17 },
  ];

  return specs.map((item, idx) => {
    const [ax, az] = item.roadPts[item.segIdx];
    const [bx, bz] = item.roadPts[item.segIdx + 1];
    const rx = ax + (bx - ax) * item.t;
    const rz = az + (bz - az) * item.t;
    const segLen = Math.max(1, Math.hypot(bx - ax, bz - az));
    const tx = (bx - ax) / segLen;
    const tz = (bz - az) / segLen;
    // Outward normal away from road centerline
    const nx = -tz * item.sideSign;
    const nz = tx * item.sideSign;

    const frontMargin = 1.25;
    const yardFront = 16.5;
    const yardDepth = 8.8;
    const houseFront = 12.2;
    const houseDepth = 8.8;
    const totalDepth = yardDepth + houseDepth;

    const gateDist = item.roadWidth / 2 + frontMargin;
    const yardDist = gateDist + yardDepth / 2;
    const houseDist = gateDist + yardDepth + houseDepth / 2;
    const centerDist = gateDist + totalDepth / 2;

    const gateX = rx + nx * gateDist;
    const gateZ = rz + nz * gateDist;
    const yardX = rx + nx * yardDist;
    const yardZ = rz + nz * yardDist;
    const houseX = rx + nx * houseDist;
    const houseZ = rz + nz * houseDist;
    const cx = rx + nx * centerDist;
    const cz = rz + nz * centerDist;

    // Local +Z faces outward toward the road (-nx, -nz)
    const rotY = Math.atan2(-nx, -nz);
    const axisDominantNS = Math.abs(nx) >= Math.abs(nz);

    return {
      id: `chiayi_rural_homestead_${idx}`,
      name: item.name,
      x: cx,
      z: cz,
      totalW: axisDominantNS ? totalDepth : yardFront,
      totalD: axisDominantNS ? yardFront : totalDepth,
      houseX,
      houseZ,
      houseW: axisDominantNS ? houseDepth : houseFront,
      houseD: axisDominantNS ? houseFront : houseDepth,
      houseH: 6.4 + (idx % 3) * 3.1,
      yardX,
      yardZ,
      yardW: axisDominantNS ? yardDepth : yardFront,
      yardD: axisDominantNS ? yardFront : yardDepth,
      gateX,
      gateZ,
      gateWidth: 4.8,
      doorSide: Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 'west' : 'east') : (nz > 0 ? 'north' : 'south'),
      rotY,
      styleIdx: idx % 6,
      roadName: item.roadName,
    };
  });
})();

export interface UtilityPoleStreetlightSpec {
  x: number;
  z: number;
  y: number;
  rotY: number;
  poleHeight: number;
  armLength: number;
  roadName: string;
}

/**
 * 在嘉義縣跨鄉鎮空曠鄉間公路兩側電線桿附掛路燈（高度約五台轎車 = 7.50m，燈臂長度約一台機車 = 1.85m）
 */
export function getChiayiUtilityPoleStreetlights(spacingM = 280): UtilityPoleStreetlightSpec[] {
  const out: UtilityPoleStreetlightSpec[] = [];
  for (const road of CHIAYI_COUNTY_ROADS) {
    let sideToggle = 1;
    for (let i = 0; i < road.points.length - 1; i++) {
      const [ax, az] = road.points[i];
      const [bx, bz] = road.points[i + 1];
      const dist = Math.hypot(bx - ax, bz - az);
      if (dist < 80) continue;
      const tx = (bx - ax) / dist;
      const tz = (bz - az) / dist;
      for (let d = 90; d <= dist - 90; d += spacingM) {
        const px = ax + tx * d;
        const pz = az + tz * d;
        if (isWaterPure(px, pz)) continue;
        // Skip downtown Budai dense grid where city streetlamps handle lighting
        if (px >= -950 && px <= 1700 && pz >= -750 && pz <= 600) continue;
        sideToggle = -sideToggle;
        const nx = -tz * sideToggle;
        const nz = tx * sideToggle;
        const curbOffset = road.width / 2 + 1.4;
        const lx = px + nx * curbOffset;
        const lz = pz + nz * curbOffset;
        if (isWaterPure(lx, lz)) continue;
        // Arm points inward across road (-nx, -nz)
        const rotY = Math.atan2(-nx, -nz);
        out.push({
          x: lx,
          z: lz,
          y: getChiayiTerrainHeight(lx, lz),
          rotY,
          poleHeight: COUNTY_STREETLAMP_HEIGHT_M,
          armLength: COUNTY_POLE_LAMP_ARM_M,
          roadName: road.name,
        });
      }
    }
  }
  return out;
}

// ============================================================================
// 嘉義縣立體高速公路網（國道一號中山高、台82線東西向快速道路高架、台61北延東石線）
// 與雙向交流道聯絡匝道、太保／朴子／新港／東石 1:1 城鎮聚落與跨鄉鎮沿線房屋・超商・百貨
// ============================================================================

export interface ChiayiExpresswayDef {
  id: string;
  name: string;
  routeCode: string;
  width: number;
  heightAboveTerrain: number;
  points: Array<[number, number]>;
}

export interface ChiayiExpresswayRampDef {
  id: string;
  name: string;
  width: number;
  /** Ground-level merge coordinate (height = terrain) */
  ax: number;
  az: number;
  /** Expressway viaduct merge coordinate (height = terrain + mergeHeightAboveTerrain) */
  bx: number;
  bz: number;
  mergeHeightAboveTerrain: number;
}

export const CHIAYI_EXPRESSWAYS: ChiayiExpresswayDef[] = [
  {
    id: 'exp_nat1_chiayi',
    name: '國道一號中山高速公路（大林—民雄—嘉義北港路—太保系統—水上段）',
    routeCode: '國道1號',
    width: 24,
    heightAboveTerrain: 10.2,
    points: [
      [22600, -26400],
      [22600, -19700],
      [22600, -16800],
      [22600, -7600],
      [22600, 3800],
    ],
  },
  {
    id: 'exp_tai82_viaduct',
    name: '台82線東西向快速公路高架（東石—朴子—太保高鐵—嘉義系統—水上）',
    routeCode: '台82線高架',
    width: 22,
    heightAboveTerrain: 9.4,
    points: [
      [-1200, -7600],
      [9245, -7600],
      [17010, -7600],
      [22600, -7600],
      [26410, -6500],
      [32200, -6500],
    ],
  },
  {
    id: 'exp_tai61_dongshi',
    name: '台61線西濱快速公路北延東石聯絡高架段',
    routeCode: '台61北延',
    width: 20,
    heightAboveTerrain: 8.8,
    points: [
      [1056, -4420],
      [-200, -6200],
      [-1200, -7600],
    ],
  },
];

export const CHIAYI_EXPRESSWAY_RAMPS: ChiayiExpresswayRampDef[] = [
  {
    id: 'ramp_dongshi_tai82',
    name: '東石漁人碼頭・台82 / 台61 雙向交流道匝道',
    width: 12,
    ax: -1750,
    az: -8100,
    bx: -1200,
    bz: -7600,
    mergeHeightAboveTerrain: 9.1,
  },
  {
    id: 'ramp_tai61_guogou',
    name: '過溝台17線・台61北延東石高架入口匝道',
    width: 12,
    ax: 1056,
    az: -4040,
    bx: 1056,
    bz: -4420,
    mergeHeightAboveTerrain: 8.8,
  },
  {
    id: 'ramp_puzi_north',
    name: '朴子海通路・台82線北側交流道匝道',
    width: 12,
    ax: 9245,
    az: -8620,
    bx: 9245,
    bz: -7600,
    mergeHeightAboveTerrain: 9.4,
  },
  {
    id: 'ramp_puzi_south',
    name: '朴子義竹台19線・台82線南側交流道匝道',
    width: 12,
    ax: 9080,
    az: -6580,
    bx: 9245,
    bz: -7600,
    mergeHeightAboveTerrain: 9.4,
  },
  {
    id: 'ramp_taibao_thsr',
    name: '高鐵嘉義站太保特區・台82線交流道匝道',
    width: 12,
    ax: 17010,
    az: -8640,
    bx: 17010,
    bz: -7600,
    mergeHeightAboveTerrain: 9.4,
  },
  {
    id: 'ramp_chiayi_sys_168',
    name: '嘉義系統交流道（縣168太保往國道1號／台82互通匝道）',
    width: 12,
    ax: 21800,
    az: -7600,
    bx: 22600,
    bz: -7600,
    mergeHeightAboveTerrain: 9.8,
  },
  {
    id: 'ramp_nat1_beigang',
    name: '國道1號嘉義交流道（縣159甲北港路百貨商圈匝道）',
    width: 12,
    ax: 23780,
    az: -16250,
    bx: 22600,
    bz: -16800,
    mergeHeightAboveTerrain: 10.2,
  },
  {
    id: 'ramp_nat1_minxiong',
    name: '國道1號民雄／新港交流道匝道',
    width: 12,
    ax: 23950,
    az: -19700,
    bx: 22600,
    bz: -19700,
    mergeHeightAboveTerrain: 10.2,
  },
  {
    id: 'ramp_nat1_dalin',
    name: '國道1號大林交流道匝道',
    width: 12,
    ax: 24100,
    az: -24760,
    bx: 22600,
    bz: -24760,
    mergeHeightAboveTerrain: 10.2,
  },
  {
    id: 'ramp_tai82_shuishang',
    name: '台82線水上交流道（台1線／太陽館聯絡匝道）',
    width: 12,
    ax: 26410,
    az: -5660,
    bx: 26410,
    bz: -6500,
    mergeHeightAboveTerrain: 9.4,
  },
];

export function computeChiayiExpresswayHeight(x: number, z: number, currentY = 0): number | null {
  if (x < -2100 || x > 33500 || z < -27000 || z > 4400) return null;

  for (const r of CHIAYI_EXPRESSWAY_RAMPS) {
    const half = r.width * 0.5 + 1.2;
    const minX = Math.min(r.ax, r.bx) - half;
    const maxX = Math.max(r.ax, r.bx) + half;
    const minZ = Math.min(r.az, r.bz) - half;
    const maxZ = Math.max(r.az, r.bz) + half;
    if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
    const vx = r.bx - r.ax;
    const vz = r.bz - r.az;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 1) continue;
    const t = Math.max(0, Math.min(1, ((x - r.ax) * vx + (z - r.az) * vz) / lenSq));
    const cx = r.ax + t * vx;
    const cz = r.az + t * vz;
    if (Math.hypot(x - cx, z - cz) <= half) {
      const terrainH = getChiayiTerrainHeight(x, z);
      const rampY = terrainH + t * r.mergeHeightAboveTerrain;
      if (currentY >= terrainH - 1.2 && currentY <= rampY + 3.4) {
        return Number(rampY.toFixed(3));
      }
    }
  }

  for (const exp of CHIAYI_EXPRESSWAYS) {
    const half = exp.width * 0.5 + 1.2;
    const pts = exp.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const minX = Math.min(ax, bx) - half;
      const maxX = Math.max(ax, bx) + half;
      const minZ = Math.min(az, bz) - half;
      const maxZ = Math.max(az, bz) + half;
      if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
      if (distPointToSegmentXZ(x, z, ax, az, bx, bz) <= half) {
        const deckY = getChiayiTerrainHeight(x, z) + exp.heightAboveTerrain;
        if (currentY >= deckY - 3.6) {
          return Number(deckY.toFixed(3));
        }
      }
    }
  }
  return null;
}

export function isOnChiayiExpresswayDeckOrRamp(x: number, z: number): boolean {
  if (x < -2100 || x > 33500 || z < -27000 || z > 4400) return false;
  for (const r of CHIAYI_EXPRESSWAY_RAMPS) {
    const half = r.width * 0.5 + 1.2;
    if (distPointToSegmentXZ(x, z, r.ax, r.az, r.bx, r.bz) <= half) return true;
  }
  for (const exp of CHIAYI_EXPRESSWAYS) {
    const half = exp.width * 0.5 + 1.2;
    for (let i = 0; i < exp.points.length - 1; i++) {
      const [ax, az] = exp.points[i];
      const [bx, bz] = exp.points[i + 1];
      if (distPointToSegmentXZ(x, z, ax, az, bx, bz) <= half) return true;
    }
  }
  return false;
}

export type ChiayiStructureCategory =
  | 'townhouse'
  | 'shophouse'
  | 'apartment'
  | 'gable'
  | 'store'
  | 'mall'
  | 'restaurant'
  | 'civic';

export interface ChiayiEnterableStructureSpec {
  id: string;
  name: string;
  township: string;
  category: ChiayiStructureCategory;
  x: number;
  z: number;
  baseY: number;
  w: number;
  d: number;
  h: number;
  doorSide: 'north' | 'south' | 'east' | 'west';
  styleIdx: number;
  signTitle?: string;
  signSubtitle?: string;
  signAccent?: string;
}

function isAreaClearOfRoadsAndWater(
  cx: number,
  cz: number,
  halfSpan: number
): boolean {
  if (isWaterPure(cx, cz)) return false;
  // Keep clear of Puzi River water channel
  if (cz >= -6560 && cz <= -6320) return false;
  // Keep clear of Budai / Beimen central core grids (already populated densely)
  if (cx >= -1050 && cx <= 2550 && cz >= -800 && cz <= 13450) return false;
  // Keep clear of main landmark plaza pads (radius ~54m)
  for (const lm of CHIAYI_COUNTY_LANDMARKS) {
    if (Math.hypot(cx - lm.x, cz - lm.z) < 58 + halfSpan) return false;
  }
  // Keep clear of county roads
  for (const road of CHIAYI_COUNTY_ROADS) {
    const clearDist = road.width * 0.5 + halfSpan + 1.8;
    for (let i = 0; i < road.points.length - 1; i++) {
      const [ax, az] = road.points[i];
      const [bx, bz] = road.points[i + 1];
      if (distPointToSegmentXZ(cx, cz, ax, az, bx, bz) < clearDist) return false;
    }
  }
  // Keep clear of elevated expressway piers & ramps
  for (const r of CHIAYI_EXPRESSWAY_RAMPS) {
    if (distPointToSegmentXZ(cx, cz, r.ax, r.az, r.bx, r.bz) < r.width * 0.5 + halfSpan + 2.5) {
      return false;
    }
  }
  for (const exp of CHIAYI_EXPRESSWAYS) {
    for (let i = 0; i < exp.points.length - 1; i++) {
      const [ax, az] = exp.points[i];
      const [bx, bz] = exp.points[i + 1];
      if (distPointToSegmentXZ(cx, cz, ax, az, bx, bz) < exp.width * 0.5 + halfSpan + 2.5) {
        return false;
      }
    }
  }
  return true;
}

/**
 * 嘉義四大海線／平原重鎮（太保市、朴子市、新港鄉、東石鄉）1:1 寫實街區建築，
 * 以及跨鄉鎮省縣道沿線透天民宅、7-ELEVEN／全家超商、在地餐廳與大型百貨商場清單。
 * 全部透過路網／河川／廣場碰撞過濾，並 100% 開放室內大門與互動功能。
 */
export const CHIAYI_TOWN_AND_CORRIDOR_STRUCTURES: ChiayiEnterableStructureSpec[] = (() => {
  const placed: ChiayiEnterableStructureSpec[] = [];
  const footprints: Array<{ x: number; z: number; w: number; d: number }> = [];

  const tryAdd = (spec: Omit<ChiayiEnterableStructureSpec, 'baseY'>) => {
    const halfSpan = Math.max(spec.w, spec.d) * 0.52;
    if (!isAreaClearOfRoadsAndWater(spec.x, spec.z, halfSpan)) return;
    for (const fp of footprints) {
      if (
        Math.abs(spec.x - fp.x) < (spec.w + fp.w) * 0.5 + 2.5 &&
        Math.abs(spec.z - fp.z) < (spec.d + fp.d) * 0.5 + 2.5
      ) {
        return;
      }
    }
    placed.push({
      ...spec,
      baseY: getChiayiTerrainHeight(spec.x, spec.z),
    });
    footprints.push({ x: spec.x, z: spec.z, w: spec.w, d: spec.d });
  };

  const addRoadsideRow = (
    prefix: string,
    township: string,
    roadPts: Array<[number, number]>,
    roadWidth: number,
    steps: number[],
    categories: ChiayiStructureCategory[],
    names: string[],
    sideToggleStart = 1
  ) => {
    for (let si = 0; si < steps.length; si++) {
      const t = steps[si];
      const [ax, az] = roadPts[0];
      const [bx, bz] = roadPts[roadPts.length - 1];
      const segLen = Math.hypot(bx - ax, bz - az);
      if (segLen < 20) continue;
      const tx = (bx - ax) / segLen;
      const tz = (bz - az) / segLen;
      const side = si % 2 === 0 ? sideToggleStart : (-sideToggleStart as 1 | -1);
      const nx = -tz * side;
      const nz = tx * side;
      const cat = categories[si % categories.length];
      const isMall = cat === 'mall';
      const isStore = cat === 'store';
      const isRest = cat === 'restaurant';
      const isCivic = cat === 'civic';
      const w = isMall ? 24 : isStore || isRest ? 14 : isCivic ? 18 : 11;
      const d = isMall ? 20 : isStore || isRest ? 12 : isCivic ? 15 : 10;
      const h = isMall ? 13.5 : cat === 'apartment' ? 12.2 : isCivic ? 11.0 : cat === 'gable' ? 6.2 : 9.6;
      const setback = roadWidth * 0.5 + Math.max(w, d) * 0.5 + 5.5;
      const px = ax + tx * segLen * t + nx * setback;
      const pz = az + tz * segLen * t + nz * setback;
      const doorSide: 'north' | 'south' | 'east' | 'west' =
        Math.abs(nx) >= Math.abs(nz)
          ? nx > 0
            ? 'west'
            : 'east'
          : nz > 0
            ? 'north'
            : 'south';
      const titleName = names[si % names.length];
      tryAdd({
        id: `${prefix}_${si}`,
        name: titleName,
        township,
        category: cat,
        x: Math.round(px),
        z: Math.round(pz),
        w,
        d,
        h,
        doorSide,
        styleIdx: si,
        signTitle: isMall
          ? titleName
          : isStore
            ? si % 2 === 0
              ? '7-ELEVEN 24H'
              : '全家 FamilyMart'
            : isRest
              ? titleName
              : undefined,
        signSubtitle: isMall
          ? `${township} · 百貨購物廣場`
          : isStore
            ? `${township} · 超商補給站`
            : isRest
              ? `${township} · 在地人氣料理`
              : undefined,
        signAccent: isMall ? '#a855f7' : isStore ? (si % 2 === 0 ? '#f97316' : '#0ea5e9') : '#f59e0b',
      });
    }
  };

  // 1. 東石鄉 (Dongshi) 1:1 漁港與街區聚落 (~20 enterable buildings)
  addRoadsideRow(
    'dongshi_main',
    '東石鄉',
    [[-2360, -8310], [-1720, -8310]],
    15,
    [0.08, 0.16, 0.24, 0.34, 0.66, 0.75, 0.84, 0.93],
    ['store', 'restaurant', 'shophouse', 'mall', 'restaurant', 'shophouse', 'townhouse', 'store'],
    [
      '7-ELEVEN 東石漁港門市',
      '東石海龍園鮮蚵海鮮餐廳',
      '東石先天街漁貨店鋪透天',
      '東石海港生活百貨廣場',
      '東石阿春烤蚵海鮮館',
      '東石海風騎樓透天厝',
      '東石濱海精裝透天宅',
      '全家東石漁人碼頭店',
    ]
  );
  addRoadsideRow(
    'dongshi_xt',
    '東石鄉',
    [[-2320, -8580], [-1780, -8580]],
    13,
    [0.12, 0.24, 0.36, 0.48, 0.62, 0.74, 0.86, 0.94],
    ['townhouse', 'gable', 'shophouse', 'apartment', 'townhouse', 'gable', 'townhouse', 'shophouse'],
    [
      '東石先天路連棟透天厝',
      '東石紅磚古早平房民宅',
      '東石先天街五金雜貨店鋪',
      '東石港灣海景集合公寓',
      '東石西海海景透天住宅',
      '東石漁村防風雙坡民宅',
      '東石三代同堂樓房透天',
      '東石烤鮮蚵伴手禮店鋪',
    ],
    -1
  );
  addRoadsideRow(
    'dongshi_ns',
    '東石鄉',
    [[-1860, -8660], [-1860, -7980]],
    13,
    [0.15, 0.35, 0.65, 0.85],
    ['townhouse', 'shophouse', 'restaurant', 'civic'],
    [
      '東石漁港東街透天住宅',
      '東石漁具批發透天店鋪',
      '東石海產粥熱炒館',
      '東石鄉海巡與漁會服務站',
    ]
  );

  // 2. 朴子市 (Puzi) 1:1 配天宮老街與海通路百貨商圈 (~24 enterable buildings)
  addRoadsideRow(
    'puzi_ht',
    '朴子市',
    [[8840, -9695], [9640, -9695]],
    16,
    [0.08, 0.16, 0.25, 0.34, 0.66, 0.75, 0.84, 0.93],
    ['mall', 'store', 'shophouse', 'restaurant', 'shophouse', 'store', 'apartment', 'townhouse'],
    [
      '朴子海通路時尚生活百貨',
      '7-ELEVEN 朴子海通門市',
      '朴子配天宮媽祖騎樓老街',
      '朴子百年鴨肉飯美食館',
      '朴子山通路茶行服飾店鋪',
      '全家朴子配天宮店',
      '朴子市中心景觀大樓',
      '朴子精裝透天名宅',
    ]
  );
  addRoadsideRow(
    'puzi_ky',
    '朴子市',
    [[8880, -9410], [9600, -9410]],
    14,
    [0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.92],
    ['gable', 'shophouse', 'townhouse', 'civic', 'gable', 'restaurant', 'townhouse', 'shophouse'],
    [
      '朴子水道頭文創木屋舍',
      '朴子開元路布莊透天店鋪',
      '朴子刺繡文化館旁透天厝',
      '朴子藝術公園文化服務館',
      '朴子日式宿舍風格平房',
      '朴子麻糬棟古早甜品館',
      '朴子開元巷弄三層透天',
      '朴子西醫診所透天店面',
    ],
    -1
  );
  addRoadsideRow(
    'puzi_gf',
    '朴子市',
    [[8880, -9960], [9600, -9960]],
    14,
    [0.12, 0.26, 0.42, 0.58, 0.74, 0.88],
    ['townhouse', 'shophouse', 'store', 'apartment', 'townhouse', 'shophouse'],
    [
      '朴子光復路連棟透天厝',
      '朴子傳統餅鋪透天店面',
      '7-ELEVEN 朴子文化門市',
      '朴子文教區電梯公寓',
      '朴子中正路三層透天住宅',
      '朴子水果茶飲精品店鋪',
    ]
  );

  // 3. 太保市 (Taibao) 1:1 嘉義縣政府＋故宮南院＋高鐵太保特區＋百貨 (~24 enterable buildings)
  addRoadsideRow(
    'taibao_xh',
    '太保市',
    [[14460, -9620], [17240, -9620]],
    18,
    [0.08, 0.16, 0.24, 0.32, 0.48, 0.58, 0.68, 0.78, 0.86, 0.94],
    ['civic', 'townhouse', 'store', 'apartment', 'mall', 'shophouse', 'restaurant', 'townhouse', 'store', 'apartment'],
    [
      '嘉義縣政府太保行政副樓',
      '太保縣府特區高級透天別墅',
      '7-ELEVEN 太保祥和門市',
      '太保縣政新苑景觀華廈',
      '太保縣府祥和生活百貨廣場',
      '太保太子路咖啡茶飲店鋪',
      '太保祥和路嘉義風味私房菜',
      '太保重劃區歐式透天豪宅',
      '全家太保縣府旗艦店',
      '太保高鐵特區國際公寓',
    ]
  );
  addRoadsideRow(
    'taibao_tz',
    '太保市',
    [[14460, -9060], [17320, -9060]],
    18,
    [0.14, 0.24, 0.36, 0.48, 0.6, 0.72, 0.82, 0.96],
    ['restaurant', 'shophouse', 'townhouse', 'civic', 'store', 'mall', 'restaurant', 'apartment'],
    [
      '故宮南院文創茶樓餐廳',
      '太保太子大道藝品選物店',
      '太保長庚大道別墅透天厝',
      '太保棒球場文教中心',
      '7-ELEVEN 高鐵太保特區店',
      '高鐵嘉義站華泰名品百貨城',
      '太保高鐵商旅牛排餐酒館',
      '高鐵太保站前精品寓所',
    ],
    -1
  );
  addRoadsideRow(
    'taibao_thsr_ns',
    '太保市',
    [[17010, -9740], [17010, -8600]],
    17,
    [0.18, 0.36, 0.78, 0.92],
    ['townhouse', 'shophouse', 'store', 'mall'],
    [
      '太保高鐵東路連棟透天',
      '高鐵租車中心商辦透天',
      '全家高鐵嘉義站前店',
      '太保高鐵購物中心二館',
    ]
  );

  // 4. 新港鄉 (Xingang) 1:1 奉天宮香客老街＋文創百貨＋板頭社區 (~20 enterable buildings)
  addRoadsideRow(
    'xingang_zs',
    '新港鄉',
    [[19200, -19770], [19940, -19770]],
    16,
    [0.08, 0.17, 0.26, 0.35, 0.65, 0.74, 0.83, 0.92],
    ['restaurant', 'shophouse', 'store', 'mall', 'restaurant', 'shophouse', 'store', 'townhouse'],
    [
      '新港奉天宮生炒鴨肉羹老店',
      '新港百年新港飴伴手禮店',
      '7-ELEVEN 新港奉天門市',
      '新港文創生活百貨商場',
      '新港麻油粉圓冰品美食館',
      '新港中山路香燭工藝老街',
      '全家新港中山旗艦店',
      '新港宮前精裝透天住宅',
    ]
  );
  addRoadsideRow(
    'xingang_xm',
    '新港鄉',
    [[19240, -19500], [19880, -19500]],
    14,
    [0.12, 0.28, 0.44, 0.6, 0.76, 0.9],
    ['townhouse', 'gable', 'apartment', 'shophouse', 'townhouse', 'gable'],
    [
      '新港新民路三層透天厝',
      '新港板頭交趾陶藝術紅磚房',
      '新港香藝文教集合大樓',
      '新港農會特產展售店鋪',
      '新港福德路透天住宅',
      '新港傳統雙坡屋頂老厝',
    ],
    -1
  );
  addRoadsideRow(
    'xingang_dy',
    '新港鄉',
    [[19240, -20040], [19880, -20040]],
    14,
    [0.12, 0.28, 0.44, 0.6, 0.76, 0.9],
    ['gable', 'townhouse', 'shophouse', 'civic', 'townhouse', 'restaurant'],
    [
      '新港登雲路雙坡民宅',
      '新港文昌書香透天厝',
      '新港古蹟旁茶葉精品店',
      '新港客廳社區文化館',
      '新港北隅獨棟透天住宅',
      '新港臭豆腐蚵仔麵線店',
    ]
  );

  // 5. 跨鄉鎮幹道沿線聚落／超商／百貨（縣168、縣157/159、縣159甲、縣163、台17、台19、台1）
  interface CorridorStop {
    id: string;
    township: string;
    name: string;
    category: ChiayiStructureCategory;
    pts: Array<[number, number]>;
    seg: number;
    t: number;
    roadWidth: number;
    side: 1 | -1;
  }

  const corridorStops: CorridorStop[] = [
    // 縣168（東石—朴子—太保—水上—嘉義市）
    { id: 'c168_1', township: '東石鄉', name: '7-ELEVEN 港墘門市', category: 'store', pts: CHIAYI_COUNTY_ROADS[1].points, seg: 0, t: 0.48, roadWidth: 18, side: 1 },
    { id: 'c168_2', township: '東石鄉', name: '港墘社區三層透天厝', category: 'townhouse', pts: CHIAYI_COUNTY_ROADS[1].points, seg: 0, t: 0.56, roadWidth: 18, side: -1 },
    { id: 'c168_3', township: '朴子市', name: '朴子雙溪口小吃餐館', category: 'restaurant', pts: CHIAYI_COUNTY_ROADS[1].points, seg: 1, t: 0.35, roadWidth: 18, side: 1 },
    { id: 'c168_4', township: '朴子市', name: '朴子牛挑灣生活百貨商場', category: 'mall', pts: CHIAYI_COUNTY_ROADS[1].points, seg: 1, t: 0.72, roadWidth: 18, side: -1 },
    { id: 'c168_5', township: '太保市', name: '全家太保崙頂超商', category: 'store', pts: CHIAYI_COUNTY_ROADS[1].points, seg: 2, t: 0.38, roadWidth: 18, side: 1 },
    { id: 'c168_6', township: '太保市', name: '太保大道連棟透天街屋', category: 'shophouse', pts: CHIAYI_COUNTY_ROADS[1].points, seg: 2, t: 0.65, roadWidth: 18, side: -1 },
    { id: 'c168_7', township: '太保市', name: '太保水虞厝交流道透天聚落', category: 'townhouse', pts: CHIAYI_COUNTY_ROADS[1].points, seg: 4, t: 0.38, roadWidth: 18, side: 1 },
    { id: 'c168_8', township: '太保市', name: '太保嘉義縣界遠東購物百貨', category: 'mall', pts: CHIAYI_COUNTY_ROADS[1].points, seg: 4, t: 0.7, roadWidth: 18, side: -1 },
    { id: 'c168_9', township: '水上鄉', name: '7-ELEVEN 水上柳鄉門市', category: 'store', pts: CHIAYI_COUNTY_ROADS[1].points, seg: 5, t: 0.45, roadWidth: 18, side: 1 },
    { id: 'c168_10', township: '水上鄉', name: '嘉義世賢路旁精品商辦百貨', category: 'mall', pts: CHIAYI_COUNTY_ROADS[1].points, seg: 6, t: 0.5, roadWidth: 18, side: -1 },
    // 縣163（布袋—義竹—鹿草—水上）
    { id: 'c163_1', township: '義竹鄉', name: '7-ELEVEN 義竹龍蛟門市', category: 'store', pts: CHIAYI_COUNTY_ROADS[2].points, seg: 0, t: 0.42, roadWidth: 16, side: 1 },
    { id: 'c163_2', township: '義竹鄉', name: '義竹翁清江旁透天民宅', category: 'townhouse', pts: CHIAYI_COUNTY_ROADS[2].points, seg: 1, t: 0.55, roadWidth: 16, side: -1 },
    { id: 'c163_3', township: '鹿草鄉', name: '鹿草後寮農特產百貨館', category: 'mall', pts: CHIAYI_COUNTY_ROADS[2].points, seg: 2, t: 0.52, roadWidth: 16, side: 1 },
    { id: 'c163_4', township: '鹿草鄉', name: '全家鹿草圓山超商', category: 'store', pts: CHIAYI_COUNTY_ROADS[2].points, seg: 4, t: 0.42, roadWidth: 16, side: -1 },
    { id: 'c163_5', township: '水上鄉', name: '水上南靖糖廠風味餐廳', category: 'restaurant', pts: CHIAYI_COUNTY_ROADS[2].points, seg: 5, t: 0.48, roadWidth: 16, side: 1 },
    // 台19線（六腳—朴子—義竹）
    { id: 'c19_1', township: '六腳鄉', name: '7-ELEVEN 六腳蒜頭門市', category: 'store', pts: CHIAYI_COUNTY_ROADS[4].points, seg: 0, t: 0.42, roadWidth: 16, side: -1 },
    { id: 'c19_2', township: '六腳鄉', name: '六腳蔗埕旁三層透天宅', category: 'townhouse', pts: CHIAYI_COUNTY_ROADS[4].points, seg: 0, t: 0.72, roadWidth: 16, side: 1 },
    { id: 'c19_3', township: '朴子市', name: '朴子台19線重劃區透天厝', category: 'shophouse', pts: CHIAYI_COUNTY_ROADS[4].points, seg: 1, t: 0.46, roadWidth: 16, side: -1 },
    { id: 'c19_4', township: '義竹鄉', name: '全家義竹興中超商', category: 'store', pts: CHIAYI_COUNTY_ROADS[4].points, seg: 2, t: 0.5, roadWidth: 16, side: 1 },
    // 縣157/159（朴子—新港—民雄）
    { id: 'c157_1', township: '六腳鄉', name: '六腳蘇厝灣內透天住宅', category: 'townhouse', pts: CHIAYI_COUNTY_ROADS[5].points, seg: 0, t: 0.35, roadWidth: 15, side: 1 },
    { id: 'c157_2', township: '新港鄉', name: '7-ELEVEN 蒜頭南港門市', category: 'store', pts: CHIAYI_COUNTY_ROADS[5].points, seg: 0, t: 0.68, roadWidth: 15, side: -1 },
    { id: 'c157_3', township: '新港鄉', name: '新港月眉潭雙坡老厝', category: 'gable', pts: CHIAYI_COUNTY_ROADS[5].points, seg: 1, t: 0.42, roadWidth: 15, side: 1 },
    { id: 'c157_4', township: '新港鄉', name: '新港交流道大型購物百貨', category: 'mall', pts: CHIAYI_COUNTY_ROADS[5].points, seg: 2, t: 0.38, roadWidth: 15, side: -1 },
    { id: 'c157_5', township: '民雄鄉', name: '全家民雄鴨母坔店', category: 'store', pts: CHIAYI_COUNTY_ROADS[5].points, seg: 3, t: 0.45, roadWidth: 15, side: 1 },
    // 縣159甲（新港—北港路—嘉義市）
    { id: 'c159a_1', township: '太保市', name: '太保埤麻腳麻油餐館', category: 'restaurant', pts: CHIAYI_COUNTY_ROADS[6].points, seg: 0, t: 0.38, roadWidth: 16, side: 1 },
    { id: 'c159a_2', township: '嘉義市', name: '北港路嘉樂福百貨廣場', category: 'mall', pts: CHIAYI_COUNTY_ROADS[6].points, seg: 0, t: 0.72, roadWidth: 16, side: -1 },
    { id: 'c159a_3', township: '嘉義市', name: '7-ELEVEN 嘉義北港路旗艦店', category: 'store', pts: CHIAYI_COUNTY_ROADS[6].points, seg: 1, t: 0.42, roadWidth: 16, side: 1 },
    { id: 'c159a_4', township: '嘉義市', name: '嘉義世賢北港路透天商辦', category: 'shophouse', pts: CHIAYI_COUNTY_ROADS[6].points, seg: 1, t: 0.68, roadWidth: 16, side: -1 },
    // 台17線（布袋過溝—東石）
    { id: 'ct17_1', township: '東石鄉', name: '布袋過溝建德宮旁超商', category: 'store', pts: CHIAYI_COUNTY_ROADS[0].points, seg: 1, t: 0.38, roadWidth: 18, side: 1 },
    { id: 'ct17_2', township: '東石鄉', name: '台17線掌潭海產熱炒館', category: 'restaurant', pts: CHIAYI_COUNTY_ROADS[0].points, seg: 2, t: 0.42, roadWidth: 18, side: -1 },
    { id: 'ct17_3', township: '東石鄉', name: '東石網寮漁村透天宅', category: 'townhouse', pts: CHIAYI_COUNTY_ROADS[0].points, seg: 3, t: 0.35, roadWidth: 18, side: 1 },
    // 台1線（大林—民雄—嘉義市—水上）
    { id: 'ct1_1', township: '民雄鄉', name: '民雄台1線鵝肉街餐廳', category: 'restaurant', pts: CHIAYI_COUNTY_ROADS[7].points, seg: 2, t: 0.36, roadWidth: 20, side: 1 },
    { id: 'ct1_2', township: '嘉義市', name: '嘉義市耐斯松屋風格百貨', category: 'mall', pts: CHIAYI_COUNTY_ROADS[7].points, seg: 2, t: 0.68, roadWidth: 20, side: -1 },
    { id: 'ct1_3', township: '水上鄉', name: '7-ELEVEN 水上台1線大門市', category: 'store', pts: CHIAYI_COUNTY_ROADS[7].points, seg: 3, t: 0.44, roadWidth: 20, side: 1 },
    { id: 'ct1_4', township: '水上鄉', name: '水上北回歸線生活購物中心', category: 'mall', pts: CHIAYI_COUNTY_ROADS[7].points, seg: 3, t: 0.72, roadWidth: 20, side: -1 },
  ];

  corridorStops.forEach((cs, idx) => {
    const [ax, az] = cs.pts[cs.seg];
    const [bx, bz] = cs.pts[cs.seg + 1];
    const segLen = Math.max(1, Math.hypot(bx - ax, bz - az));
    const tx = (bx - ax) / segLen;
    const tz = (bz - az) / segLen;
    const nx = -tz * cs.side;
    const nz = tx * cs.side;
    const isMall = cs.category === 'mall';
    const isStore = cs.category === 'store';
    const isRest = cs.category === 'restaurant';
    const w = isMall ? 24 : isStore || isRest ? 14 : 12;
    const d = isMall ? 20 : isStore || isRest ? 12 : 10;
    const h = isMall ? 13.5 : cs.category === 'gable' ? 6.2 : 9.8;
    const setback = cs.roadWidth * 0.5 + Math.max(w, d) * 0.5 + 6.5;
    const px = ax + tx * segLen * cs.t + nx * setback;
    const pz = az + tz * segLen * cs.t + nz * setback;
    const doorSide: 'north' | 'south' | 'east' | 'west' =
      Math.abs(nx) >= Math.abs(nz)
        ? nx > 0
          ? 'west'
          : 'east'
        : nz > 0
          ? 'north'
          : 'south';
    tryAdd({
      id: cs.id,
      name: cs.name,
      township: cs.township,
      category: cs.category,
      x: Math.round(px),
      z: Math.round(pz),
      w,
      d,
      h,
      doorSide,
      styleIdx: idx,
      signTitle: isMall
        ? cs.name
        : isStore
          ? cs.name.includes('全家')
            ? '全家 FamilyMart'
            : '7-ELEVEN 24H'
          : isRest
            ? cs.name
            : undefined,
      signSubtitle: isMall
        ? `${cs.township} · 百貨購物商場`
        : isStore
          ? `${cs.township} · 道路便利超商`
          : isRest
            ? `${cs.township} · 路邊熱食名店`
            : undefined,
      signAccent: isMall ? '#a855f7' : isStore ? (cs.name.includes('全家') ? '#0ea5e9' : '#f97316') : '#f59e0b',
    });
  });

  return placed;
})();

