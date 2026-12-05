use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    net::SocketAddr,
    path::PathBuf,
    sync::Arc,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tokio::sync::{mpsc, RwLock};
use tower_http::{
    cors::{Any, CorsLayer},
    services::{ServeDir, ServeFile},
};
use tracing::{error, info};
use uuid::Uuid;

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

fn sanitize_room(raw: &str) -> String {
    raw.trim()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .take(20)
        .collect::<String>()
        .to_lowercase()
}

fn sanitize_name(raw: &str, fallback_id: &str) -> String {
    let cleaned: String = raw
        .chars()
        .filter(|c| !matches!(c, '\r' | '\n' | '\t' | '<' | '>'))
        .collect::<String>()
        .trim()
        .chars()
        .take(16)
        .collect();
    if cleaned.is_empty() {
        format!("玩家-{}", &fallback_id[fallback_id.len().saturating_sub(4)..])
    } else {
        cleaned
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MpPlayerState {
    pub id: String,
    pub room: String,
    pub name: String,
    pub protagonist: String,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub yaw: f64,
    pub speed: f64,
    pub in_vehicle: bool,
    pub vehicle_kind: Option<String>,
    pub vehicle_color: u32,
    pub vehicle_name: String,
    pub anim_state: String,
    pub district: String,
    pub flashlight_on: bool,
    pub updated_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MpChatEntry {
    pub id: String,
    pub sender_id: String,
    pub sender_name: String,
    pub text: String,
    pub timestamp: u64,
}

#[derive(Default)]
struct MpRoom {
    players: HashMap<String, MpPlayerState>,
    chat: Vec<MpChatEntry>,
    clients: HashMap<String, mpsc::UnboundedSender<String>>,
}

#[derive(Clone)]
struct AppState {
    rooms: Arc<RwLock<HashMap<String, MpRoom>>>,
    http: reqwest::Client,
    gemini_api_key: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ClientMsg {
    #[serde(rename = "type")]
    msg_type: String,
    room: Option<String>,
    name: Option<String>,
    text: Option<String>,
    state: Option<serde_json::Value>,
}

#[derive(Debug, Serialize)]
struct RoomSummary {
    room: String,
    players: usize,
}

async fn list_mp_rooms(State(state): State<AppState>) -> impl IntoResponse {
    let rooms = state.rooms.read().await;
    let list: Vec<RoomSummary> = rooms
        .iter()
        .filter(|(_, r)| !r.players.is_empty())
        .map(|(k, r)| RoomSummary {
            room: k.clone(),
            players: r.players.len(),
        })
        .collect();
    Json(serde_json::json!({ "rooms": list }))
}

async fn gemini_proxy(
    state: &AppState,
    prompt: &str,
) -> Result<serde_json::Value, (StatusCode, String)> {
    let key = state
        .gemini_api_key
        .as_deref()
        .ok_or((StatusCode::SERVICE_UNAVAILABLE, "GEMINI_API_KEY not configured".into()))?;

    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={}",
        key
    );
    let body = serde_json::json!({
        "contents": [{ "parts": [{ "text": prompt }] }]
    });

    let res = state
        .http
        .post(&url)
        .json(&body)
        .send()
        .await
        .map_err(|e| (StatusCode::BAD_GATEWAY, e.to_string()))?;

    let json_val: serde_json::Value = res
        .json()
        .await
        .map_err(|e| (StatusCode::BAD_GATEWAY, e.to_string()))?;

    let text = json_val["candidates"][0]["content"]["parts"][0]["text"]
        .as_str()
        .unwrap_or("")
        .to_string();

    Ok(serde_json::json!({ "text": text, "raw": json_val }))
}

#[derive(Deserialize)]
struct PromptPayload {
    query: Option<String>,
    prompt: Option<String>,
    district: Option<String>,
}

async fn maps_grounding(
    State(state): State<AppState>,
    Json(payload): Json<PromptPayload>,
) -> impl IntoResponse {
    let q = payload.query.or(payload.prompt).unwrap_or_else(|| "嘉義布袋鎮景點".into());
    match gemini_proxy(&state, &format!("請用繁體中文簡要介紹嘉義布袋／台南北門海岸地點：{}", q)).await {
        Ok(v) => (StatusCode::OK, Json(v)).into_response(),
        Err((code, msg)) => (code, Json(serde_json::json!({ "error": msg }))).into_response(),
    }
}

async fn search_grounding(
    State(state): State<AppState>,
    Json(payload): Json<PromptPayload>,
) -> impl IntoResponse {
    let q = payload.query.or(payload.prompt).unwrap_or_default();
    match gemini_proxy(&state, &q).await {
        Ok(v) => (StatusCode::OK, Json(v)).into_response(),
        Err((code, msg)) => (code, Json(serde_json::json!({ "error": msg }))).into_response(),
    }
}

async fn partner_briefing(
    State(state): State<AppState>,
    Json(payload): Json<PromptPayload>,
) -> impl IntoResponse {
    let district = payload.district.unwrap_or_else(|| "布袋觀光魚市".into());
    let prompt = format!("你是《布袋風雲》遊戲中的搭檔小嵐，請用 2 句台味十足的繁體中文簡報「{}」目前的街頭情勢。", district);
    match gemini_proxy(&state, &prompt).await {
        Ok(v) => (StatusCode::OK, Json(v)).into_response(),
        Err((code, msg)) => (code, Json(serde_json::json!({ "error": msg }))).into_response(),
    }
}

async fn mp_ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<AppState>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_mp_socket(socket, state))
}

async fn handle_mp_socket(socket: WebSocket, state: AppState) {
    let client_id = Uuid::new_v4().to_string();
    let (mut ws_sender, mut ws_receiver) = socket.split();
    let (tx, mut rx) = mpsc::unbounded_channel::<String>();

    let send_task = tokio::spawn(async move {
        while let Some(msg) = rx.recv().await {
            if ws_sender.send(Message::Text(msg)).await.is_err() {
                break;
            }
        }
    });

    let mut current_room: Option<String> = None;

    while let Some(Ok(Message::Text(raw))) = ws_receiver.next().await {
        let Ok(msg) = serde_json::from_str::<ClientMsg>(&raw) else {
            continue;
        };

        if msg.msg_type == "mp:create" || msg.msg_type == "mp:join" {
            let room_code = msg
                .room
                .as_deref()
                .map(sanitize_room)
                .filter(|r| !r.is_empty())
                .unwrap_or_else(|| "budai-01".to_string());
            let player_name = sanitize_name(msg.name.as_deref().unwrap_or(""), &client_id);

            if let Some(prev) = current_room.take() {
                let mut rooms = state.rooms.write().await;
                if let Some(r) = rooms.get_mut(&prev) {
                    r.players.remove(&client_id);
                    r.clients.remove(&client_id);
                    let leave_msg = serde_json::json!({ "type": "mp:player_left", "id": client_id }).to_string();
                    for (_, c) in r.clients.iter() {
                        let _ = c.send(leave_msg.clone());
                    }
                }
            }

            let initial_state = MpPlayerState {
                id: client_id.clone(),
                room: room_code.clone(),
                name: player_name,
                protagonist: "ahhai".into(),
                x: 0.0,
                y: 0.0,
                z: 0.0,
                yaw: 0.0,
                speed: 0.0,
                in_vehicle: false,
                vehicle_kind: None,
                vehicle_color: 0x2563eb,
                vehicle_name: "".into(),
                anim_state: "idle".into(),
                district: "布袋觀光魚市".into(),
                flashlight_on: false,
                updated_at: now_ms(),
            };

            let mut rooms = state.rooms.write().await;
            let room = rooms.entry(room_code.clone()).or_default();
            room.players.insert(client_id.clone(), initial_state.clone());
            room.clients.insert(client_id.clone(), tx.clone());

            let others: Vec<&MpPlayerState> = room
                .players
                .iter()
                .filter(|(id, _)| *id != &client_id)
                .map(|(_, p)| p)
                .collect();

            let joined_ack = serde_json::json!({
                "type": "mp:joined",
                "selfId": client_id,
                "room": room_code,
                "players": others,
                "chat": room.chat.iter().rev().take(24).cloned().collect::<Vec<_>>().into_iter().rev().collect::<Vec<_>>(),
            })
            .to_string();
            let _ = tx.send(joined_ack);

            let broadcast_join = serde_json::json!({
                "type": "mp:player_joined",
                "player": initial_state
            })
            .to_string();
            for (id, c) in room.clients.iter() {
                if id != &client_id {
                    let _ = c.send(broadcast_join.clone());
                }
            }
            current_room = Some(room_code);
        } else if msg.msg_type == "mp:state" {
            if let (Some(room_code), Some(s)) = (&current_room, msg.state) {
                let mut rooms = state.rooms.write().await;
                if let Some(room) = rooms.get_mut(room_code) {
                    if let Some(p) = room.players.get_mut(&client_id) {
                        if let Some(v) = s.get("x").and_then(|v| v.as_f64()) { p.x = v.clamp(-20000.0, 20000.0); }
                        if let Some(v) = s.get("y").and_then(|v| v.as_f64()) { p.y = v.clamp(-500.0, 2000.0); }
                        if let Some(v) = s.get("z").and_then(|v| v.as_f64()) { p.z = v.clamp(-20000.0, 20000.0); }
                        if let Some(v) = s.get("yaw").and_then(|v| v.as_f64()) { p.yaw = v; }
                        if let Some(v) = s.get("speed").and_then(|v| v.as_f64()) { p.speed = v.clamp(-100.0, 250.0); }
                        if let Some(v) = s.get("inVehicle").and_then(|v| v.as_bool()) { p.in_vehicle = v; }
                        if let Some(v) = s.get("district").and_then(|v| v.as_str()) { p.district = v.chars().take(32).collect(); }
                        p.updated_at = now_ms();
                    }
                }
            }
        } else if msg.msg_type == "mp:chat" {
            if let (Some(room_code), Some(text)) = (&current_room, msg.text) {
                let clean: String = text.trim().chars().take(120).collect();
                if !clean.is_empty() {
                    let mut rooms = state.rooms.write().await;
                    if let Some(room) = rooms.get_mut(room_code) {
                        let sender_name = room
                            .players
                            .get(&client_id)
                            .map(|p| p.name.clone())
                            .unwrap_or_else(|| "玩家".into());
                        let entry = MpChatEntry {
                            id: Uuid::new_v4().to_string(),
                            sender_id: client_id.clone(),
                            sender_name,
                            text: clean,
                            timestamp: now_ms(),
                        };
                        room.chat.push(entry.clone());
                        if room.chat.len() > 40 {
                            room.chat.remove(0);
                        }
                        let payload = serde_json::json!({ "type": "mp:chat", "entry": entry }).to_string();
                        for (_, c) in room.clients.iter() {
                            let _ = c.send(payload.clone());
                        }
                    }
                }
            }
        }
    }

    if let Some(room_code) = current_room {
        let mut rooms = state.rooms.write().await;
        if let Some(room) = rooms.get_mut(&room_code) {
            room.players.remove(&client_id);
            room.clients.remove(&client_id);
            let leave_msg = serde_json::json!({ "type": "mp:player_left", "id": client_id }).to_string();
            for (_, c) in room.clients.iter() {
                let _ = c.send(leave_msg.clone());
            }
        }
    }
    send_task.abort();
}

#[tokio::main]
async fn main() {
    let _ = dotenvy::dotenv();
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "budai_server=info,tower_http=info".into()),
        )
        .init();

    let state = AppState {
        rooms: Arc::new(RwLock::new(HashMap::new())),
        http: reqwest::Client::new(),
        gemini_api_key: std::env::var("GEMINI_API_KEY").ok(),
    };

    // 16Hz authoritative multiplayer room state relay loop
    let relay_state = state.clone();
    tokio::spawn(async move {
        let mut ticker = tokio::time::interval(Duration::from_millis(62));
        loop {
            ticker.tick().await;
            let rooms = relay_state.rooms.read().await;
            for (_, room) in rooms.iter() {
                if room.players.len() < 2 {
                    continue;
                }
                for (self_id, client) in room.clients.iter() {
                    let others: Vec<&MpPlayerState> = room
                        .players
                        .iter()
                        .filter(|(id, _)| *id != self_id)
                        .map(|(_, p)| p)
                        .collect();
                    let msg = serde_json::json!({ "type": "mp:state_batch", "players": others }).to_string();
                    let _ = client.send(msg);
                }
            }
        }
    });

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let dist_dir = PathBuf::from("dist");
    let index_file = dist_dir.join("index.html");

    let app = Router::new()
        .route("/api/mp/rooms", get(list_mp_rooms))
        .route("/api/maps-grounding", post(maps_grounding))
        .route("/api/search-grounding", post(search_grounding))
        .route("/api/partner-briefing", post(partner_briefing))
        .route("/mp", get(mp_ws_handler))
        .fallback_service(ServeDir::new(dist_dir).not_found_service(ServeFile::new(index_file)))
        .layer(cors)
        .with_state(state);

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(3000);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    info!("布袋風雲 Rust 後端伺服器已啟動：http://{}", addr);

    match tokio::net::TcpListener::bind(addr).await {
        Ok(listener) => {
            if let Err(e) = axum::serve(listener, app).await {
                error!("Server error: {}", e);
            }
        }
        Err(e) => error!("Bind error: {}", e),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn room_sanitization_works() {
        assert_eq!(sanitize_room(" Budai-01!@# "), "budai-01");
    }
}
