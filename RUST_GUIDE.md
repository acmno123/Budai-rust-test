# 布袋風雲 (Budai GTA) Rust 混合架構說明

本專案已保留原本的 3D Three.js + React 前端 (`src/`)，並將後端與核心物理升級為 **Rust Workspace**：

1. **`rust-server/` (`budai-server`)**：以 **Axum + Tokio + WebSocket** 完整取代原本的 `server.ts`（Express/Node.js）：
   - `/mp` WebSocket 權威多人連線房間伺服器（16Hz 狀態廣播、即時聊天室）
   - `/api/mp/rooms` 房間列表 API
   - `/api/maps-grounding`、`/api/search-grounding`、`/api/partner-briefing`（使用 `GEMINI_API_KEY`）
   - 靜態託管 `dist/` 遊戲畫面

2. **`rust-core/` (`budai-core`)**：以 **Rust + `wasm-bindgen`** 實作零 GC 車輛引擎煞車物理 (`VehiclePhysicsState`) 與 96 輛車流避障演算法 (`compute_avoidance_steer`)，可用 `wasm-pack build --target web` 編譯後在 `src/game/` 引入。

## 啟動方式
```bash
# 1. 建置前端畫面至 dist/
npm install && npm run build

# 2. 啟動 Rust Axum 遊戲伺服器 (預設 Port 3000)
cargo run --release -p budai-server
```
