# 更新日誌 (CHANGELOG)

## [v6.1 版本自動偵測更新面板 · 反饋轉向輔助 · 真實撞擊損壞判定 · 寫實點火聲與電腦優化] - 2026-12-04

### 新增與強化
- **版本異動自動更新面板與「不再顯示」選項** (`src/game/changelogData.ts`, `src/components/UpdateLogModal.tsx`, `src/App.tsx`)：
  - 新增 `detectUpdateLogVersionChange` 與 `generateAutoUpdateLogPanel`：當 `LATEST_UPDATE_LOG_VERSION` 相較於玩家上次隱藏版本有所更新時，自動生成「最近修改項目」摘要面板並可於標題畫面與遊戲中自動顯示，同時提供「暫時關閉」與永久「不再顯示」選項。
- **反饋轉向輔助系統 (Counter-Steer Assist)** (`src/game/gtaSystems.ts`, `src/game/BudaiEngine.ts`)：
  - 新增 `evaluateCounterSteerAssist`，於輪胎側滑嚴重時自動計算補償轉向角、橫擺角速度阻尼與車尾回正力矩，降低失控 Spin 門檻並讓方向盤與前輪視覺同步回饋。
- **真實角度／質量撞擊損壞判定** (`src/game/gtaSystems.ts`, `src/game/BudaiEngine.ts`)：
  - 新增 `computeRealisticCrashDamage` 與車種實際質量表（機車 145kg ～ 貨卡 2380kg），以碰撞法線餘弦（`impactNormalCos`）與動量傳遞精準計算傷損與機械後果，區分淺角度擦牆與正面重撞、車頭／側撞／車尾分區及玻璃碎裂。
- **寫實電門點火與點燃後引擎聲** (`src/game/audio.ts`)：
  - 升級 `playEngineStartup` 實作幫浦預壓、馬達齒輪嚙合、不對稱壓縮拖轉、多缸點火爆發＋Bendix 脫齒聲與快怠速收斂；強化 `updateContinuous` 氣缸點火順序低頻脈衝與進氣機械質感。
- **電腦端 3D 效能再進化** (`src/game/budaiWorld.ts`, `src/game/BudaiEngine.ts`)：
  - 街邊撞擊目標改用 64m 空間雜湊 `knockTargetGrid`（O(1) 查詢）；嘉義三合院／透天住宅盒子納入 `staticBoxEntries` 合批並凍結靜態矩陣；Adaptive SSAO 縮減為 12 核並在高速自動旁路，同時分幀交錯遠景 AI 前瞻與剔除遠距旋轉更新。

---

## [v6.0 全面進化大改版 · 寫實滑行物理 · GLTF 主角超跑 · 彈簧視差介面與電腦效能優化] - 2026-12-04

### 新增與強化
- **寫實放油滑行減速物理** (`src/game/gtaSystems.ts`, `src/game/BudaiEngine.ts`)：
  - 新增 `computeRealisticCoastingSpeed` 與調校無油門巡航引擎牽阻：放開油門時結合速度平方空氣阻力、地面滾動阻力（柏油 / 碎石 / 沙灘）與柔和引擎壓縮阻力（100 km/h 平坦柏油約 `0.7–1.0 m/s²`），呈現接近真車的自然長距滑行，同時保留主動退檔強引擎煞車。
- **主角開局座駕升級為 GLTF 超跑** (`src/game/BudaiEngine.ts`, `src/App.tsx`)：
  - 將魚市木棧道主舞台首發車輛（`vehicles[0]`）指派為 `/public/model/scene.gltf` 模型「Obsidian GT 碳纖特仕版 (V8)」，並同步更新開場第一章過場字幕與預設改裝廠顯示。
- **彈簧物理動態 HUD 與視差轉場** (`src/components/DesktopHud.tsx`, `src/components/MobileHud.tsx`, `src/components/BudaiFullMapModal.tsx`, `src/components/VehicleDashboardGauge.tsx`, `src/components/UpdateLogModal.tsx`, `src/App.tsx`)：
  - 導入 `motion/react`（搭配 `MotionConfig reducedMotion="user"`）為桌面與手機 HUD 加入輕量彈簧物理進出動畫；開啟大地圖時同步呈現雙層視差滑入與半透明淡入，切換手自排變速模式時變速徽章與手排撥片亦具平滑視差展開動畫。
- **電腦端 3D 效能深度優化** (`src/game/BudaiEngine.ts`, `src/game/budaiWorld.ts`)：
  - 對齊 AAA `pixelRatioCap`、降低過度陰影貼圖與 HalfFloat MSAA 取樣、節流整場景材質屬性更新、距離裁切遠處船隻與風電轉子、對遠處行人與 OBB 車體碰撞加入快速曼哈頓邊界剔除、視距外 NPC 車流採 4 幀分桶推進，並凍結世界靜態建築 `InstancedMesh` 的 `matrixAutoUpdate`。
- **更新日誌全面重製** (`src/game/changelogData.ts`, `src/i18n/translations.ts`)：
  - 升級至 `v6.0`，全面統整真實 1:1 比例、路面滾動音效、多採樣轉速聲浪、三國語言切換與本次物理／UI／效能進化內容。

---

## [v4.6 路面車流多樣性 · 避障變道駕駛 AI · UpdateLogModal 技術更新日誌] - 2026-12-04

### 新增與強化
- **路面交通生成優化與車種多樣性** (`src/game/worldLayout.ts`, `src/game/gtaSystems.ts`, `src/game/models.ts`, `src/game/BudaiEngine.ts`)：
  - 擴編路面動態車流至 `96` 輛，新增附發光車頂燈箱的「台式小黃計程車（`taiwan_taxi`）」、外送保溫箱機車（`delivery_scooter`）、冷凍宅配貨卡（`harbor_freight`）、都會休旅 SUV 與西濱 GT 轎跑，配合既有 Altis / Camry / Sentra / Teana / Tiida 5D 打造更貼近真實布袋街景的車陣比例。
  - 強化初期市區／港區權重生成與主動氣泡回收（`findSafeTrafficRespawnAlongCoord`），於玩家周邊道路安全補車並確保車道間距防重疊，且限制台61線高架不生成機車。
- **前瞻避障與變道行駛 AI** (`src/game/gtaSystems.ts`, `src/game/BudaiEngine.ts`)：
  - 實作 `evaluateTrafficVehicleAi`，整合號誌減速、斑馬線行人禮讓、跟車安全距離、雙側相鄰車道偵測與側向閃避轉向（`aiLaneOffset` / `steerAngle`），遇停泊或事故車輛阻擋車道時會打方向盤變道繞行並在通過後回正；遇全線阻塞或紅燈則順暢煞停並點亮煞車尾燈，同時開放綠燈路口左／右轉向。
- **UpdateLogModal 技術更新日誌系統** (`src/components/UpdateLogModal.tsx`, `src/game/changelogData.ts`, `src/components/TitleScreen.tsx`, `src/App.tsx`)：
  - 建立 `UpdateLogModal` 元件展示四大技術專區（車輛動態物理進退檔與引擎煞車、第一人稱駕駛室方向盤與點火震動、路面車流與避障 AI、3A 畫質與效能優化）以及可篩選的完整版本歷程。
  - 遊戲啟動進入主選單自動檢查當前版本是否已檢視（未讀時自動彈出），主選單亦提供「更新日誌」入口與已讀／未讀狀態指示，確認後透過 `localStorage` 持久化記錄使用者已檢視狀態。

---

## [v4.5 進退檔引擎煞車阻力 · 轉速聲浪連動 · 駕駛艙點火震動與雙動態指針] - 2026-12-04

### 新增與強化
- **進退檔引擎煞車物理模擬** (`src/game/gtaSystems.ts`, `src/game/BudaiEngine.ts`)：
  - 新增依檔位壓縮齒比、即時轉速與退檔瞬間離合咬合計算的物理減速力 `engineBrakeDecelMs2` 與換檔車身俯仰 `shiftPitchImpulse`；低檔滑行與手動／自動退檔時具備明顯的引擎制動阻力與重心轉移回饋。
- **點火啟動系統與 RPM 同步聲浪** (`src/game/gtaSystems.ts`, `src/game/audio.ts`, `src/game/BudaiEngine.ts`)：
  - 新增 `evaluateEngineStartupEnvelope` 與 `GameAudio.playEngineStartup`（點火繼電器 → 馬達壓縮拖轉 → 燃燒拉轉怠速），並強化 `updateContinuous` 追蹤即時轉速與降檔引擎煞車回壓共振。
- **第一人稱駕駛艙雙動態指針與點火震動** (`src/game/models.ts`, `src/game/BudaiEngine.ts`)：
  - 所有四輪車、機車與快艇升級高解析儀表盤貼圖，並同時具備即時旋轉的轉速指針（`tachNeedleMesh`）與時速指針（`speedNeedleMesh`），方向盤加入 12 點鐘紅色定位標記且自動隱藏駕駛員模型避免近距視角穿幫。
  - 進入駕駛艙視角發動引擎或高轉、引擎煞車時，鏡頭、方向盤與車體皆會依點火包絡產生立體機械震動與扭矩側傾。

---

## [v4.4 任務過場動畫 · 互動現場任務 · 真實手自排 · 車輛內室與第一人稱 · 車流與優化] - 2026-12-04

### 新增與強化
- **任務電影過場動畫系統** (`src/components/MissionCutsceneOverlay.tsx`, `src/game/gtaSystems.ts`, `src/game/BudaiEngine.ts`)：
  - 接取任務、階段交接、差事完成與主線章節推進時，觸發 2.35:1 寬銀幕多機位緩推運鏡過場（顯示鏡位編號、委託人字幕與進度條），支援按 `Space` / `Enter` 或右上角跳過鈕快速回到操作，播片期間自動暫停任務倒數計時。
- **互動式現場任務作業（取代單純碰點過關）** (`src/game/gtaSystems.ts`, `src/game/BudaiEngine.ts`, `src/components/DesktopHud.tsx`, `src/components/MobileHud.tsx`)：
  - 依任務類型動態指派現場動作：`cargo_load` / `cargo_unload` / `decrypt_signal`（停妥車輛長按 `E` 或手機按住互動鈕完成卸貨、吊掛與信標干擾，附完成進度條與超速防呆提示）、`honk_signal`（按 `H` 鳴笛通知劇團／顧客／乘客）與 `photo_evidence`（按 `E` 現場拍照回傳驗收／蒐證）。
- **真實變速箱進退檔與手排模式** (`src/game/gtaSystems.ts`, `src/game/audio.ts`, `src/components/VehicleDashboardGauge.tsx`, `src/game/BudaiEngine.ts`)：
  - `evaluateVehicleGearAndRpm` 升級為真實多檔位齒比曲線、低轉至高轉扭力輸出（`torqueMult`）、進檔離合器瞬間轉速回落、退檔補油（Rev-Match Blip）與鬆油門引擎煞車（`engineBrakeMult`）。
  - 新增 `G` 鍵（及儀表板觸控按鈕）切換「自排／手排」模式，手排支援 `[` / `]`（或 `,` / `.`）升降檔並搭配 `GameAudio.playGearShift` 實車換檔聲響。
- **全車 3D 內室建模與第一人稱駕駛艙視角** (`src/game/models.ts`, `src/game/BudaiEngine.ts`)：
  - 為所有四輪房車、跑車、休旅車、貨卡、警車與機車／快艇建置駕駛艙內室（中控台遮陽罩、發光儀表盤與即時轉動指針 `tachNeedleMesh`、導航螢幕、排檔座與隨換檔傾斜的排檔桿 `gearShifterMesh`、空調出風口、門板扶手、後照鏡、遮陽板與高透光玻璃）。
  - 攝影機循環（`C` 鍵／手機選單／車內視角鈕）新增 `'cockpit'` 第一人稱駕駛艙視角，自動調整近裁剪面 `camera.near = 0.18` 並僅於車內第一人稱時隱藏主角頭部網格防止視角穿幫。
- **車流倍增、車體寫實細節與效能優化** (`src/game/BudaiEngine.ts`, `src/game/models.ts`)：
  - 路上動態 NPC 車流倍增至 `84` 輛，分級視距動態調節；車輛外觀加裝投射式魚眼頭燈環與金屬煞車碟盤細節。
  - `updateTrafficAndPolice` 內的號誌交叉口判定與 NPC 車距防追撞迴圈導入快速 `Math.abs` AABB 距離剔除，降低倍增車流後的每幀運算負擔。

---

## [v4.3 閑置動畫管理器 · 即時車輛儀表板 · 引擎優化] - 2026-12-04

### 新增與強化
- **閑置動畫管理器（`IdleAnimationManager`）與觀望天空骨架動畫** (`src/game/gtaSystems.ts`, `src/game/models.ts`, `src/game/BudaiEngine.ts`)：
  - 新增 `'idle_gaze_sky'` 骨架動畫（仰望天空、緩慢巡看雲層與手臂自然遮光姿態）。
  - 於 `BudaiEngine` 路人行為樹導入 `IdleAnimationManager`，當路人停下時隨機呼叫查看手機（`idle_check_phone`）、伸懶腰（`idle_stretch`）或觀望天空（`idle_gaze_sky`）。
  - 強制分級優先順序：`一般緊急互動 > 物品撿拾（pickup_trash）／水域待命 > 閑置動畫`，當撿拾動作啟動或進入待命週期時立即透過 `preempt()` 搶佔並卸除手機道具，確保絕不干擾路人撿拾物品邏輯。
- **即時車輛儀表板 UI 與車損視覺綁定** (`src/components/VehicleDashboardGauge.tsx`, `src/components/DesktopHud.tsx`, `src/components/MobileHud.tsx`, `src/types/game.ts`, `src/index.css`)：
  - `HudSnapshot` 新增即時回傳 `engineRpm`、`currentGear`、`throttleInput`、`brakeInput`、`engineStalled`。
  - 實作 `VehicleDashboardGauge`（支援桌面完整儀表盤與手機／平板緊湊模式），即時顯示 SVG 轉速刻度表（0–8000 RPM 與紅線區）、當前檔位（`R` / `1`–`6`）、油門／煞車即時輸入條、氮氣與耐久度。
  - 與 `vehicleDamage` 視覺綁定：中度受損（`>= 0.40`）觸發刻度微幅高頻震動；嚴重損壞（`>= 0.72`）或引擎熄火時觸發劇烈震動與背光／刻度間歇閃爍熄滅，並搭配純 GPU 合成動畫（尊重 `prefers-reduced-motion`）。
- **引擎優化與遊戲內更新日誌介面** (`src/game/BudaiEngine.ts`, `src/game/changelogData.ts`, `src/components/ChangelogModal.tsx`, `src/components/PauseModal.tsx`, `src/components/TitleScreen.tsx`)：
  - 駕駛車輛時提升 HUD 同步率至 `30Hz`（步行維持 `10Hz`），並快取靜態地圖圖釘陣列 `staticWorldBlips` 降低每幀 GC 配置，且以 `React.memo` 減少儀表元件無效重繪。
  - 抽離統一更新日誌資料模組並新增可依分類篩選之 `ChangelogModal`，可於標題畫面與暫停選單隨時開啟查閱。

### 驗證結果
- `npx tsx --test src/game/*.test.ts`：55 / 55 測試通過（含 `IdleAnimationManager` 優先級與 `idle_gaze_sky` 骨架測試）。
- `npm run lint` (`tsc --noEmit`) & 建置驗證：通過。

---

## [Phase 1 Prototype] - 2026-12-03

### 新增（Babylon.js 第一階段遷移原型 — 獨立於 `prototype/babylon/`，未修改 `src/` 主線與 `firestore.rules`）
- **Scoped Babylon.js 建置管線** (`prototype/babylon/vite.config.ts`, `prototype/babylon/index.html`)：
  - 全數採用 `@babylonjs/core/...` subpath tree-shaking 匯入；優先初始化 `WebGPUEngine`，不支援時自動回退至 WebGL 2 `Engine`。
  - 動態匯入 `@babylonjs/inspector`（`F8` 或 DEV 模式 HUD 按鈕開啟），於正式版建置流程強制隔離並驗證產物殘留為 `0 bytes`。
- **道路網、橋樑與號誌重用** (`prototype/babylon/src/worldAdapter.ts`)：
  - 啟用 `scene.useRightHandedSystem = true`，零修改直接引入並重用 `src/game/worldLayout.ts` 的 `ROAD_SPANS`、交叉路口斑馬線、四線道分隔島（`ThinInstance`）、布新跨港大橋、台 61 高架橋與 48 秒週期紅綠燈。
  - 以自訂 `ShaderMaterial` 重寫天空穹頂與海岸/龍宮溪動態波浪水體（替代 Three.js `onBeforeCompile`），以 `32×32` 6 面 `RawCubeTexture` 替代 `PMREMGenerator` + `RoomEnvironment`，並以預配置 `Float32Array` + `ThinInstance` 實作 `BabylonRainSystem`。
- **日夜循環與天氣狀態機** (`prototype/babylon/src/skyAdapter.ts`)：
  - 沿用 `src/game/skyCycle.ts` 的 12 時段色彩關鍵影格與 `WeatherDirector`（晴朗 / 霧霾 / 雷陣雨），剝離 Three.js 依賴。
- **Havok 物理可駕駛車輛與步行切換** (`prototype/babylon/src/havokVehicle.ts`)：
  - 引入 `@babylonjs/havok` 驅動 `1420 kg` 布袋黑金 GT 跑車剛體，實作 4 輪 `PhysicsEngine.raycastToRef` 彈簧阻尼懸吊、濕地抓地力衰減、氮氣加速、手煞車甩尾，並支援按 `F` 下車步行進出室內。
- **可進入室內場景** (`prototype/babylon/src/fishMarketInterior.ts`)：
  - 建置可進入之「布袋觀光魚市」(`(-68, 0, -7)`)，含南北/東西通道門洞碰撞、海產攤位冰台、紅塑膠椅圓桌、招牌 `DynamicTexture`、互動光環與進屋自動補光/拉近鏡頭。
- **遷移審計報告** (`prototype/babylon/MIGRATION_AUDIT.md`)：
  - 產出完整 Three.js → Babylon.js 對照表（標註 `PMREM`、`EffectComposer`、`InstancedMesh`、`ShaderMaterial`/`onBeforeCompile`、`RainSystem` 等非 1:1 項目）、逐模組重寫與重用比例、實際打包下載大小比較與遷移建議。

### 建置與大小實測結果（本機已實測）
- `npm run lint` (`tsc --noEmit`)：通過。
- `npm run build`（Three.js 主線 `dist/`）：JS `2,170.19 kB` raw / `613.90 kB` gzip；HTML+CSS+JS 合計 `2,241.22 kB` raw / `626.10 kB` gzip。
- `npx vite build --config prototype/babylon/vite.config.ts`（Babylon.js 原型 `dist-prototype/`）：
  - `babylon-core`: `2,757.74 kB` raw / `636.11 kB` gz
  - `HavokPhysics.wasm`: `2,094.56 kB` raw / `664.19 kB` gz
  - `babylon-havok` + `index` + HTML: `98.68 kB` raw / `32.23 kB` gz
  - 合計初始下載量：`4,950.99 kB` raw / `1,332.53 kB` gz（`@babylonjs/inspector` 產物驗證為 `0 bytes`）。

### ⚠️ 必須由你本人於實機與審查階段完成的項目（本機無法取代）
1. **實機幀率與載入量測**：
   - 本開發容器無實體 GPU 與瀏覽器視窗，**無法實測 WebGPU 與 WebGL 2 實跑幀時間**。
   - 請於目標桌機（Chrome/Edge WebGPU & WebGL2）與目標手機開啟 `/prototype/babylon/index.html`，執行 HUD「**5秒效能基準**」按鈕與冷/暖啟動量測，記錄實機 `p50`、`p95`、`1% low FPS` 與首幀載入時間，確認無超過 `33 ms` 卡頓後再與現行 Three.js 主線比較。
2. **同場景並排截圖比對**：
   - 請於相同時間（如 18:00 黃昏）、相同天氣（晴朗 / 雷陣雨）與相同座標（布袋觀光魚市門口、中山路、布新跨港大橋）截取 Three.js 與 Babylon.js 畫面並排對照光影、水色、天空與反光表現。
3. **試玩手感驗證**：
   - 實機操作 WASD + Shift 氮氣 + Space 手煞車 + `F` 上下車進出魚市，評估 Havok 4 輪懸吊阻尼、轉向靈敏度、過橋爬坡體感與室內鏡頭切換是否符合預期手感。
4. **實際聽感測試**：
   - 第一階段原型依範圍尚未掛載 `audio.ts` 音訊與混音管線；進入第二階段實作引擎轉速混音、都卜勒警笛、電台過場、語音 ducking 與 LUFS/RMS 統一後，需由你本人於桌機喇叭/耳機與手機實機驗證聽感（包含手機首次互動解鎖）。
5. **美術與音樂素材授權審查**：
   - 原型與現行版本目前主要採用程式化幾何與 `<canvas>` 貼圖；若後續於第二階段或正式版引入任何外部 3D 模型（`.glb`/`.gltf`）、PBR 貼圖、字型、音效或背景音樂，**所有外部美術與音樂素材之商業/開源授權條款及原創性合規，需由你本人確認並保留授權憑證**（不得使用任何既有商業遊戲之商標、角色、地圖或素材）。
