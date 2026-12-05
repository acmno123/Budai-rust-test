export type ChangelogCategory = 'all' | 'ai' | 'dashboard' | 'engine' | 'world';

export interface ChangelogEntry {
  version: string;
  date: string;
  category: Exclude<ChangelogCategory, 'all'>;
  items: string[];
}

export interface UpdateLogTechnicalSection {
  id: 'physics' | 'cockpit' | 'traffic' | 'graphics';
  badge: string;
  title: string;
  accentClass: string;
  points: string[];
}

export const LATEST_UPDATE_LOG_VERSION = 'v6.3';
export const UPDATE_LOG_SEEN_STORAGE_KEY = 'budai_coast_update_log_seen_version';

export interface UpdateLogMetric {
  label: string;
  value: string;
  accent: string;
}

export const UPDATE_LOG_METRICS: UpdateLogMetric[] = [
  { label: '四大城鎮與幹線', value: '太保/朴子/新港/東石 · 高架直達', accent: 'text-emerald-300' },
  { label: '超跑輪胎與內裝', value: 'GLTF 四輪旋轉 · 完整 3D 駕駛艙', accent: 'text-sky-300' },
  { label: '漸進煞車與慣性甩尾', value: '真實煞距 · Trail-Brake 甩尾角動量', accent: 'text-amber-300' },
  { label: '全境房屋室內可使用', value: '超過 85% 民宅/超商/百貨可進入互動', accent: 'text-violet-300' },
];

export const LATEST_UPDATE_LOG_HIGHLIGHTS: UpdateLogTechnicalSection[] = [
  {
    id: 'physics',
    badge: 'PROGRESSIVE HYDRAULIC BRAKE · 2ND-ORDER INERTIA DRIFT',
    title: '寫實漸進煞車距離與二階角動量慣性甩尾物理',
    accentClass: 'text-amber-400',
    points: [
      '真實煞車煞停距離（computeRealisticBrakingStep）：廢除「一踩煞車瞬間靜止」的僵硬減速，導入 0.18 秒油壓建壓曲線、ABS 路面／暴雨抓地力折減與各車種制動力上限（跑車 9.8 m/s²、貨卡 6.8 m/s²），高速煞停約需真實 2.6–4.5 秒，並加入歸零 0.24 秒防誤觸倒車鎖定。',
      '二階角動量甩尾物理（evaluateDriftAndDriveDynamics）：將側滑姿態從單純角度內插升級為具備偏擺角速度（driftAngularVel）與慣性擺盪（oversteer / counter-steer 阻尼）的動力模型，支援入彎重煞 Trail-Braking 誘導甩尾、手煞車重心拋甩與順暢出彎收角。',
    ],
  },
  {
    id: 'cockpit',
    badge: 'GLTF 4-WHEEL SPIN · COMPLETE 3D INTERIOR COCKPIT',
    title: 'GLTF 超跑四輪獨立旋轉轉向修復與完整 3D 駕駛艙內裝',
    accentClass: 'text-sky-400',
    points: [
      'GLTF 輪圈與碟盤同步旋轉修復（createGltfSupercarVisual）：將 scene.gltf 內的四顆輪胎節點連同同心煞車碟盤一併抽出掛載至 wheelGroup 旋轉軸心，加入胎壁紋路與五爪輪圈對比，並將前輪卡鉗轉接至 steerPivot，車輪滾動與前輪打角清楚分明、不再卡鉗穿模或靜止不動。',
      '1:1 超跑全立體 3D 駕駛艙：為 GLTF 超跑從零打造完整內裝結構——雙色麂皮筒型賽車椅、A 柱與車頂蓬、防眩車內後視鏡、金屬油門煞車踏板、中控冷氣出風口、排檔桿、帶 12 點紅標的 3 輻平底賽車方向盤與隨轉速即時擺動之雙指針儀表，並精準對齊第一人稱視角。',
    ],
  },
  {
    id: 'traffic',
    badge: '1:1 CHIA-YI TOWNS · CORRIDOR MALLS · EXPRESSWAY VIADUCTS',
    title: '太保／朴子／新港／東石 1:1 擴建與高架快速公路直通網路',
    accentClass: 'text-emerald-400',
    points: [
      '太保市、朴子市、新港鄉、東石鄉 1:1 地標與街道聚落：實裝嘉義縣政府雙翼官署廣場、故宮南院至美橋與墨韻水池、高鐵嘉義站海鷗翼玻璃帷幕、朴子配天宮與新港奉天宮雙簷媽祖廟宇及東石彩霞雙塔漁人碼頭，周邊布滿騎樓店屋與住宅街區。',
      '跨鄉鎮幹線商圈＋三條高架高速公路直通：縣168、縣163、縣157、台17 與台1線沿途全面增設透天民宅、24H 7-ELEVEN／全家超商、在地小吃餐廳與大型百貨購物商場；並開通「國道一號中山高嘉義段」「台82線東西向快速道路（高鐵太保↔嘉義系統）」「台61線北延東石高架」與 10 座雙向斜坡交流道匝道！',
    ],
  },
  {
    id: 'graphics',
    badge: 'ENTERABLE INTERIORS EVERYWHERE · AUTO UPDATE LOG',
    title: '全境絕大多數房屋與商場開放可進入室內互動',
    accentClass: 'text-violet-400',
    points: [
      '布袋、北門及嘉義全縣房屋室內大解放：街邊透天厝、三合院、鄉野獨棟前院、四大鄉鎮商圈與跨鎮幹道沿線超商、餐廳、官署大廳及百貨商場，高達 83%–100% 均設有實體大門、室內家具燈光與可用「E 鍵」互動（屋內歇息補血、超商滿血滿氮氣、百貨精品護甲＋40、廟宇祈福減星）。',
      '更新日誌自動化整合（UpdateLogModal v6.3）：版本升級自動彙整本次物理、GLTF 車款、城鎮道路與室內系統升級重點並提供一鍵不再顯示記錄。',
    ],
  },
];

export interface MinimalStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function resolveBrowserStorage(): MinimalStorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getDismissedUpdateLogVersion(
  storage: MinimalStorageLike | null = resolveBrowserStorage()
): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(UPDATE_LOG_SEEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function hasSeenUpdateLog(
  version: string = LATEST_UPDATE_LOG_VERSION,
  storage: MinimalStorageLike | null = resolveBrowserStorage()
): boolean {
  return getDismissedUpdateLogVersion(storage) === version;
}

export function markUpdateLogSeen(
  version: string = LATEST_UPDATE_LOG_VERSION,
  storage: MinimalStorageLike | null = resolveBrowserStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(UPDATE_LOG_SEEN_STORAGE_KEY, version);
    return true;
  } catch {
    return false;
  }
}

export function clearUpdateLogSeen(
  storage: MinimalStorageLike | null = resolveBrowserStorage()
): void {
  if (!storage || !storage.removeItem) return;
  try {
    storage.removeItem(UPDATE_LOG_SEEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export interface UpdateLogVersionChangeInfo {
  changed: boolean;
  previousVersion: string | null;
  currentVersion: string;
  shouldShow: boolean;
}

export function detectUpdateLogVersionChange(
  currentVersion: string = LATEST_UPDATE_LOG_VERSION,
  storage: MinimalStorageLike | null = resolveBrowserStorage()
): UpdateLogVersionChangeInfo {
  const previousVersion = getDismissedUpdateLogVersion(storage);
  const changed = previousVersion !== currentVersion;
  return {
    changed,
    previousVersion,
    currentVersion,
    shouldShow: changed,
  };
}

export interface AutoGeneratedUpdateLogPanel {
  version: string;
  previousVersion: string | null;
  versionChanged: boolean;
  shouldAutoShow: boolean;
  releaseDate: string;
  releaseTitle: string;
  recentChanges: string[];
  metrics: UpdateLogMetric[];
  highlights: UpdateLogTechnicalSection[];
}

export function generateAutoUpdateLogPanel(
  currentVersion: string = LATEST_UPDATE_LOG_VERSION,
  storage: MinimalStorageLike | null = resolveBrowserStorage(),
  entries: ChangelogEntry[] = CHANGELOG_ENTRIES
): AutoGeneratedUpdateLogPanel {
  const detection = detectUpdateLogVersionChange(currentVersion, storage);
  const matchedEntry =
    entries.find(
      (entry) =>
        entry.version === currentVersion || entry.version.startsWith(`${currentVersion} `)
    ) ?? entries[0];

  const recentChanges = matchedEntry ? [...matchedEntry.items] : [];
  if (recentChanges.length < 3 && entries.length > 1) {
    const fallbackEntry = entries.find((e) => e !== matchedEntry);
    if (fallbackEntry) {
      for (const item of fallbackEntry.items) {
        if (recentChanges.length >= 4) break;
        recentChanges.push(item);
      }
    }
  }

  return {
    version: currentVersion,
    previousVersion: detection.previousVersion,
    versionChanged: detection.changed,
    shouldAutoShow: detection.shouldShow,
    releaseDate: matchedEntry?.date ?? '2026-12-04',
    releaseTitle: matchedEntry?.version ?? currentVersion,
    recentChanges,
    metrics: UPDATE_LOG_METRICS,
    highlights: LATEST_UPDATE_LOG_HIGHLIGHTS,
  };
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: 'v6.3 嘉義四鎮 1:1 擴建與高架直通 · GLTF 輪胎內裝完整實裝 · 漸進煞車與真實甩尾 · 全境室內開放',
    date: '2026-12-04',
    category: 'world',
    items: [
      '太保市、朴子市、新港鄉、東石鄉 1:1 城鎮與地標重塑：新增嘉義縣政府雙翼建築群、故宮南院至美橋景觀水池、高鐵嘉義站海鷗翼玻璃站體、配天宮／奉天宮媽祖廟宇及東石彩霞雙塔漁人碼頭，並建立多條當地道路與高密度街屋聚落。',
      '跨鄉鎮幹線商城擴充＆國1／台82／台61高架直通：通往各鄉鎮的省縣道沿線全面新增民宅、7-ELEVEN／全家超商、餐廳與大型百貨購物商場；並建成「國道一號」「台82線東西向快速道路」「台61北延東石高架」及 10 座可實際上下切換的高速交流道匝道。',
      'GLTF 超跑四輪滾動轉向修復與完整 3D 內裝：修復 model 超跑輪胎靜止與碟盤卡死問題，為四顆輪胎補齊胎紋旋轉與前輪隨動卡鉗；並從零建構賽車雙座、中控台、車門護板、A 柱後視鏡、金屬踏板、可轉動賽車方向盤與雙指針儀表駕駛艙。',
      '真實漸進煞車距離與二階角動量甩尾（computeRealisticBrakingStep）：實作油壓建壓曲線、路面濕滑抓地力折減與各車種煞距差異，踩煞車需真實滑行距離才能停下，並結合重煞入彎 Trail-Braking 與角動量甩尾動力學。',
      '全地圖房屋室內大開放：將布袋、北門、鄉村前院及嘉義四大鎮／幹道沿線超商、百貨、餐廳、官署與透天厝絕大多數開放實體門框與「E 鍵」室內休息／購物／補甲互動。',
    ],
  },
  {
    version: 'v6.2 雨天能見度與甩尾推進革命 · 反饋轉向狀態條 · 戰術級 HUD 重構 · 道路積水與角色細節',
    date: '2026-12-04',
    category: 'engine',
    items: [
      '雨天與暴雨能見度大幅修復：重調雷陣雨大氣霧濃倍率與環境補光、RainSystem 加入攝影機前方 4.4m 鏡頭淨空區，減輕畫面雨幕與打滑暗角，並於雨天自動點亮車頭遠光燈與街道照明，下雨時道路與號誌依然清晰可見。',
      '打滑與甩尾前衝牽引力升級（evaluateDriftAndDriveDynamics）：解耦側滑與前進驅動力，避免低速打滑時減速過重停滯；濕滑柏油與沙地打滑會順暢展開可控甩尾姿態，踩油門甩尾觸發 LSD 推進加成並放寬轉向中的手煞車留速。',
      '螢幕底部中央「駕駛輔助狀態條（DrivingAssistBar）」：當反饋轉向（Counter-Steer）介入修車尾時，以淡藍色發光雙向進度條即時顯示補償方向、幅度與目前甩尾角度。',
      '桌機與手機遊戲 UI 全面進化：重構左上角色遙測卡與右上 40px 觸控按鈕列、收斂快捷功能為雙欄戰術格點選單、統一懸賞與現金條，並於雷達小地圖下方直接顯示 HP／AP 數值與護甲條。',
      '道路材質與人物外觀精修：強化路面濕滑積水反光著色器與質感紋理，補全角色頭顱髮層、衣領與衣褲立體層次。',
    ],
  },
  {
    version: 'v6.1 版本自動偵測日誌 · 反饋轉向輔助 · 真實撞擊車損 · 寫實點火引擎聲與電腦加速',
    date: '2026-12-04',
    category: 'engine',
    items: [
      '版本變更自動生成更新面板與「不再顯示」：遊戲偵測到 LATEST_UPDATE_LOG_VERSION 與玩家先前確認版本不符時，自動生成包含最近修改項目的更新日誌面板並彈出提示，並區分「暫時關閉」與永久「不再顯示」。',
      '反饋轉向（Counter-Steer）輔助系統：輪胎出現顯著橫向打滑時自動計算補償反打轉向角、方向盤視覺反饋、車身橫擺阻尼與車尾回正力矩，在保留手煞車甩尾樂趣的同時提供更貼近賽車物理的操作容錯。',
      '真實角度／質量撞擊損壞判定：以碰撞法線角度（impactNormalCos）、相對閉合速度與車種實車質量比（機車／跑車／房車／休旅／貨卡）計算實際衝量，區分車頭／車側／車尾損壞、擦牆減損、擋風玻璃裂痕爆碎與撞擊 G 力傷害。',
      '更寫實的點火啟動與點燃後引擎聲學：重塑電門啟動五階段（汽油幫浦預壓 → 馬達齒輪嚙合 → 不規則壓縮拖轉 → 多缸點火爆發＋Bendix 脫齒 → 快怠速回穩），並強化點火後持續運轉的氣缸點火順序脈動與進氣機械聲紋。',
      '電腦版 3D 渲染與 CPU 空間優化：街邊撞擊物導入 64m 空間雜湊網格（O(1) 查詢）、鄉村住宅建築改採靜態批次合批與矩陣凍結、Adaptive SSAO 調優並在高速行駛智慧旁路、遠距 AI 前瞻分幀與遠景動畫剔除。',
    ],
  },
  {
    version: 'v6.0 全面進化大改版 · 寫實滑行物理 · GLTF 主角超跑 · 彈簧視差 HUD 與電腦效能優化',
    date: '2026-12-04',
    category: 'engine',
    items: [
      '寫實放油滑行減速物理：放開油門不再像急踩煞車瞬間停止，而是依車速平方空氣阻力、柏油／碎石／沙灘滾動阻力與柔和引擎壓縮阻尼呈現接近實車的平順滑降（100 km/h 柏油約 0.7–1.0 m/s²），同時保留主動退檔的強烈引擎煞車手感。',
      '主角旗艦載具換乘 /public/model 3D 超跑：開場魚市木棧道與第一章過場正式改由「Obsidian GT 碳纖特仕版 (V8)」領銜登場，原有街道車款繼續保留於鄰近停車位供自由切換駕駛。',
      '路面聲學層與多採樣轉速聲浪：偵測 asphalt / gravel / sand 路面即時交叉淡入高頻胎噪與低頻碎石砂礫共鳴；引擎音效支援依 RPM 與檔位動態變調及高轉斷油（revLimiterActive）振盪節奏。',
      'DesktopHud 與 MobileHud 彈簧物理＋視差介面重塑：卡片、抽屜、提示與戰術地圖全面升級彈簧物理動態進出、雙層視差滑入與半透明淡入效果，切換手自排變速模式亦有流暢滑動回饋，並完整支援繁中／英文／日文與 1:1 人車房比例校準。',
      '電腦版 3D 效能深度優化：調優像素比、陰影解析度與 HalfFloat MSAA 取樣，節流天空材質批次更新、裁切遠距船隻／風機與行人運算、將視距外 NPC 車流改為 4 幀分桶更新，並凍結靜態世界 InstancedMesh 矩陣大幅提升桌面 FPS 穩定度。',
    ],
  },
  {
    version: 'v5.0 嘉義縣 1:1 全境版圖 · GLTF 雙超跑 · 檔位極速打滑與動態空間音場',
    date: '2026-12-04',
    category: 'world',
    items: [
      '1:1 嘉義縣 16 鄉鎮擴編：世界橫跨 77.2km × 42.5km（東石漁人碼頭、朴子、太保高鐵、嘉義噴水圓環、曾文水庫至海拔 860m 阿里山），配備 10 條縣省道與完整戰術地圖導航。',
      '台灣鄉野與電線桿路燈細節：郊外空曠處配置帶前院與鐵門的台灣鄉村獨棟住宅、草地魚塭與農田，偏遠公路邊立起 5 台車高（7.5m）電線桿與 1 台機車長（1.85m）懸臂路燈。',
      '雙 GLTF 超跑實裝與專屬引擎聲：由 /public/model/scene.gltf 匯入「Obsidian GT (V8)」與「Apex RS (V10)」兩台街頭超跑，重塑多諧波 V8/V10 引擎與高轉斷油聲浪。',
      '進退檔檔位極速、打滑與撞擊震動：手自排依齒比限制每一檔最高車速並啟動斷油保護，雨天與沙地車尾真實外甩打滑；當 vehicleDamage > 0.5 時 App 碰撞震動視覺管理器自動觸發畫面邊緣隨機紅光閃爍與震顫。',
      '動態天氣過場、真實海洋波浪與空間音場：實作晴轉多雲轉暴雨平滑轉場、濕路面鏡面反射變化、海洋 uStormLevel 湧浪水體以及布袋魚市／港口海浪／漁船／夜市雙聲道空間化音效。',
      'GTA6 級 24 章主線與三大縣境任務：新增第 19–24 章跨縣主線劇情與東石金庫、高鐵攔截、阿里山押運等多階段可重複差事，並全面翻新更新日誌與駕駛儀表 UI。',
    ],
  },
  {
    version: 'v4.6 路面車流多樣性 · 避障變道駕駛 AI · 技術更新日誌視窗',
    date: '2026-12-04',
    category: 'ai',
    items: [
      '多元台式交通車流生成：路面動態車流擴編至 96 輛，新增附車頂燈箱的「台式小黃計程車」、載箱外送機車、冷凍宅配貨卡、都會休旅 SUV 與西濱 GT 跑車，並以市區／港區權重分配與防重疊安全補車機制維持街道繁華真實感',
      '前瞻避障與變道行駛 AI：NPC 車輛能偵測前方靜止障礙、路邊停靠車輛、玩家阻擋與穿越行人；遇阻礙時自動評估 4 線道相鄰車道或 2 線道安全路幅進行轉向變道繞行，煞車時同步點亮尾燈並於路口支援綠燈左／右轉',
      '新增 UpdateLogModal 技術更新日誌視窗：遊戲啟動進入主選單自動檢查未讀版本並彈出展示車輛物理、第一人稱駕駛室、車流 AI 與畫質優化技術細節，支援一鍵標記已檢視與本機記憶狀態持久化',
    ],
  },
  {
    version: 'v4.5 進退檔引擎煞車物理 · 轉速聲浪連動 · 駕駛艙點火震動與雙動態指針',
    date: '2026-12-04',
    category: 'engine',
    items: [
      '引擎煞車物理阻力模擬：鬆油門滑行、踩煞車降檔與低檔高轉區間動態施加齒比壓縮阻力（engineBrakeDecelMs2）與換檔車身重心俯仰頓挫（shiftPitchImpulse），退檔瞬間具備顯著拖曳減速與補油拉轉手感',
      '引擎點火與轉速即時聲浪：上車與熄火重啟加入繼電器卡嗒聲→馬達壓縮拖轉→燃燒拉轉點火音效，行駛與降檔引擎煞車期間引擎基頻、諧波與排氣回壓共振皆緊密跟隨即時 RPM 數值變化',
      '第一人稱駕駛艙強化：所有四輪車、機車與快艇儀表組升級高解析雙表盤並實作轉速針與時速針（speedNeedleMesh）雙動態旋轉，三幅運動方向盤加上 12 點鐘定位標記並優化表盤視線；引擎啟動時第一人稱鏡頭、車體與方向盤同步觸發點火震動',
    ],
  },
  {
    version: 'v4.4 過場動畫任務 · 真實手自排變速 · 第一人稱駕駛艙 · 寫實車流與畫質優化',
    date: '2026-12-04',
    category: 'engine',
    items: [
      '任務電影過場動畫：接取任務、多站階段交接、差事達成與主線章節推進自動播放 2.35:1 寬銀幕多機位運鏡過場並附對白字幕與跳過鈕（Space/Enter），且播片期間自動暫停任務倒數計時',
      '互動式現場任務機制：告別單純碰點過關！支線與外送／計程車／貨運差事改為現場長按 E 卸貨點交／裝櫃／干擾海巡信標（含進度條與粒子特效）、按 H 鳴笛交貨迎客或按 E 現場拍照蒐證',
      '真實變速箱進退檔物理：實作多檔位齒比、動力扭力曲線（torqueMult）、進檔離合器瞬間降轉銜接、退檔補油拉轉與引擎煞車（engineBrakeMult）、實體升降檔音效，並支援 G 鍵切換手排與 [ / ]（或 , / .）鍵手動進退檔',
      '全車精細 3D 內室與第一人稱駕駛艙視角：所有四輪車、機車與快艇新增儀表組（含隨轉速旋轉指針）、中控導航螢幕、空調出風口、排檔桿擺動、門板與後照鏡細節，按 C 或手機選單即可切換第一人稱駕駛艙視角',
      '車流加倍與寫實畫質效能優化：路上動態車流從 44 輛倍增至 84 輛，外觀升級投射式魚眼頭燈與煞車碟盤細節；交通分離與號誌檢查導入快速 AABB 空間剔除優化幀率表現',
    ],
  },
  {
    version: 'v4.3 閑置行為樹 · 戰損儀表板 · 引擎優化',
    date: '2026-12-04',
    category: 'dashboard',
    items: [
      '閑置動畫管理器（IdleAnimationManager）：路人停下時隨機觸發「查看手機」、「伸懶腰」或「觀望天空」骨架動畫（新增 idle_gaze_sky 仰望天空姿態），並嚴格保證物品撿拾（pickup_trash）與一般互動具備最高搶佔優先級',
      '即時車輛儀表板 UI（VehicleDashboardGauge）：完整顯示類比＋數位引擎轉速（RPM）、當前檔位（R / 1–6 檔）、即時油門／煞車輸入條與氮氣條',
      '車損視覺連動：依 vehicleDamage 動態反應——中度受損時刻度與表盤微幅震動，嚴重損壞或引擎熄火時刻度劇烈震動、背光閃爍甚至斷電熄滅並顯示故障警告',
      '引擎同步與效能優化：駕駛中提升 HUD 更新頻率至 30Hz 讓轉速針與踏板回饋更流暢，並快取靜態地圖圖釘陣列與零 GC 狀態切換以降低駕駛幀時間開銷',
      '遊戲內更新日誌面板：於標題畫面與暫停選單皆可隨時查閱完整版本更新紀錄與分類篩選',
    ],
  },
  {
    version: 'v4.2 3A 海岸引擎 · 夜間閃黃燈 · 引擎回火與熄火音效',
    date: '2026-12-03',
    category: 'engine',
    items: [
      '深夜（22:00–05:00）全區路口紅綠燈自動切換為真實「閃光黃燈（flashing_yellow）」警戒模式，行人號誌熄滅',
      '3A 引擎渲染升級：BudaiCoastalShader 新增 CAS 對比自適應銳化、Ultra 品質開啟 4x 硬體 MSAA、最高 4096 陰影貼圖與海岸冷色補光',
      'AI 路人擴充「觀察四周、看手機、伸懶腰」細微環境互動動作並搭配手持手機道具，與海岸撿拾邏輯平滑相容',
      '車輛引擎轉速（RPM）與排氣管回火（Backfire）聲光同步，高速換檔或急煞依車輛損壞程度隨機觸發金屬擠壓與引擎熄火音效',
    ],
  },
  {
    version: 'v4.1 真實警匪與號誌大改版',
    date: '黃燈倒數號誌 · 高架路牌 · 破窗槍戰 · 全圖導航',
    category: 'world',
    items: [
      '紅綠燈黃燈倒數計時器：紅燈顯示 20 秒循環倒數、綠/黃燈自動關閉，左轉箭頭燈顯示獨立箭頭秒數後切回 20 秒紅燈',
      '高空懸臂深綠路牌：所有路口號誌旁與幹道皆動態掛載高於貨車淨空的單柱懸臂深綠色路牌，交流道增設單線聯絡道與號誌',
      '聚落與海岸生態擴充：北門區實景三合院與透天厝、密集區多層公寓、草地與小河流旱橋、立體層次海岸樹木',
      '海上快艇與多元挑戰：開放漁港/遊艇碼頭/商港/好美寮/北門 6 艘可駕駛快艇、海上浮標寶箱打撈與台61/台17測速門柱',
      '警員下車拔槍追擊與破窗物理：碰撞車輛不再扣人物血量，唯有警員子彈射穿車窗（玻璃先裂後碎噴飛）或命中人物才會扣血與噴血特效',
      '全圖實景與導航路線：小地圖與大地圖完整呈現河流、草地、快艇、打撈點、警力與測速門，並於戰術圖畫出導航指引路線',
      '夜色動態路燈光影：夜晚街道與魚市路燈真正點亮路面並開啟車頭遠光燈，強化電腦版 3A Bloom 與高解析陰影',
    ],
  },
  {
    version: 'v4.0 旗艦大更新',
    date: '真實 1:1 比例 · 台式街景全面進化',
    category: 'world',
    items: [
      '真實 1:1 布袋↔北門海岸比例：全區橫跨約 7.0km × 18.0km（過溝→布袋漁市/商港→好美里→南鯤鯓→井仔腳）',
      '台式雙面紅綠燈號誌：所有號誌燈箱正反雙面同步亮燈，南北/東西雙向行車都能看清燈號',
      '經典國產街車陣容：新增多世代 Toyota Altis / Camry 與 Nissan Sentra / Teana / Tiida 5D 掀背車',
      '四線道中央分隔島與路緣街屋：台17線、中山路/縣道172、商港大道升級四線道分隔島；建物貼齊人行道緣',
      '台61線雙側雙向單線交流道：西側與東側皆設北上/南下獨立 6.6m 單線匝道，合計 20 條實景匝道',
      '單人優先與自建房間連線：啟動預設離線單人 60FPS 流暢遊玩，點開連線介面可自行創建或加入房間',
    ],
  },
  {
    version: 'v3.12',
    date: '天色切換不再跳變',
    category: 'engine',
    items: ['從黃昏到夜晚等時段切換時，環境反射會先淡出再淡入，不再瞬間跳變'],
  },
  {
    version: 'v3.11',
    date: '步行與駕駛操作分離',
    category: 'dashboard',
    items: [
      '手機與平板：油門、煞車只在車內出現；步行時改為衝刺與跳躍按鈕',
      '操作鍵改用漸層與發光樣式，視覺更接近主機遊戲的 HUD',
    ],
  },
  {
    version: 'v3.10',
    date: '手機・平板介面精簡',
    category: 'dashboard',
    items: [
      '手機與平板的時間與天氣標籤平常隱藏，天氣變化時顯示 6 秒，或打開選單時顯示',
      '任務與導航合併成一行，進行中的任務會直接顯示剩餘時間，不再重複顯示兩行',
    ],
  },
  {
    version: 'v3.9',
    date: '小地圖任務標記・桌機介面整理',
    category: 'dashboard',
    items: [
      '小地圖上進行中的任務標記會放大顯示，超出範圍時釘在雷達邊緣並加上光環',
      '桌機版右下的車輛儀表只在開車或靠近車輛時顯示；鮮蚵包裹與海鹽數量只在有數量時顯示',
      '桌機版移除左上角的 FPS 文字，操作鍵說明預設收起（需要時可展開）',
      '桌機版右上角的快捷按鈕預設收起，點「快捷」即可展開（M、Esc、Tab 等快捷鍵仍然有效）',
    ],
  },
  {
    version: 'v3.8',
    date: '紅綠燈循環・時段漸變・天氣切換',
    category: 'ai',
    items: [
      '紅綠燈會依綠 12 秒、黃 3 秒、全紅 2 秒循環，路口兩個方向交替放行',
      '切換時段（T 鍵與選單）改為約數秒的平滑過渡，不再瞬間跳變；跨過午夜也會走最短路徑',
      '新增天氣切換：鍵盤 Y 鍵或手機選單「切換天氣」可立即測試陣雨與暴雨',
    ],
  },
  {
    version: 'v3.6',
    date: '天氣・日夜循環・HUD 重做',
    category: 'engine',
    items: [
      '連續日夜循環與晴朗、多雲、陣雨、暴雨雷電天氣狀態機',
      '劇情台詞隨天氣動態替換，並新增「布袋戲偶急送登台」支線任務',
    ],
  },
  {
    version: 'v3.5',
    date: '多人連線 · 100% 60FPS · GTA6 機制',
    category: 'world',
    items: [
      '真實線上多人連線 (/mp)：同房飆車、名牌同步與即時聊天',
      '高空俯衝切換主角 (V)、5 頻道車載電台 (R) 與工具輪 (Tab/Q)',
    ],
  },
];
