# ⚡ Module 04: Real-Time WebSockets & Server-Sent Events (SSE)
**Push instant stock updates, chat messages, and AI tokens to BlaiseVue browsers over SSE and RFC 6455 WebSockets.**

Normal HTTP requests work like **sending letters**: the browser knocks, gets one answer, and waits until it knocks again. Real-time features need a live channel. Zephyr gives you **two** built-in real-time options: **SSE** and **WebSockets**.

---

## 📻 1. Choosing Between SSE and WebSockets

- **Server-Sent Events (`SSE`):** Like a **radio broadcast** (one-way: Server → Browser). Great for progress bars, notifications, stock tickers, and LLM token streaming. Works over plain HTTP!
- **WebSockets (`RFC 6455`):** Like a **telephone call** (two-way full-duplex: Server ↔ Browser). Great for live dashboards, multiplayer collaboration, chat rooms, and BlaiseVue RPC-over-WS (`$ws`).

```mermaid
flowchart LR
    B1["Browser (EventSource / fetch)"] <-->|"One-Way Text Stream (text/event-stream)"| SSE["Zephyr SSE Handler"]
    B2["Browser ($ws / WebSocket)"] <-->|"Two-Way Text & Binary Frames"| WS["Zephyr WebSocket + WsHub Rooms"]
```

---

## 📡 2. Server-Sent Events (`SSE`)

Zephyr formats `text/event-stream` responses with `Cache-Control: no-cache` and `X-Accel-Buffering: no` automatically (so Nginx/Caddy proxies never buffer your live stream):

```delsafe
function HandleLiveProgress(req: Request) return Response is
var
    events: array of SseEvent;
begin
    SetLength(events, 2);
    events[0] := SseEventMsg("step", "{\"pct\":50}", "ev-1");
    events[1] := SseEventMsg("done", "{\"pct\":100}", "ev-2");
    return SseEvents(borrow events);
end HandleLiveProgress;
```

Or fluent syntax via `ResponseBuilder`:
```delsafe
return Status(200).Sse("id: 1\nevent: ping\ndata: ok\n\n");
```

For long-lived live TCP sockets, `SseBeginStream(client_fd, ...)` and `SseSendEvent(client_fd, borrow ev)` push events as work completes!

---

## 🔌 3. RFC 6455 WebSockets (Text, Binary, Fragmentation & Heartbeats)

Zephyr includes a pure-DelSafe **RFC 6455 WebSocket engine** (`src/zephyr_ws.dels`):
- RFC 3174 SHA-1 + Base64 handshake key derivation (`101 Switching Protocols`)
- **Text (`srv.Ws`) and Binary (`srv.WsBinary`) handlers**
- 64-bit extended payload framing (> 65 KB messages)
- Fragmented frame reassembly (`WsFragmentState`, `FeedWsFrame`) even when Ping/Pong frames interleave mid-message
- Automatic **Ping → Pong heartbeats**

```delsafe
function OnChatMessage(msg: String) return String is
begin
    return "{\"echo\":\"" + msg + "\"}";
end OnChatMessage;

function OnBinaryTelemetry(raw: array of UInt8) return array of UInt8 is
begin
    return raw; // Echo raw sensor packet back to client
end OnBinaryTelemetry;
```

Register both on `ZephyrServer`:
```delsafe
srv.Ws("/ws/chat", OnChatMessage);
srv.WsBinary("/ws/telemetry", OnBinaryTelemetry);
```

---

## 🏠 4. Pub/Sub Rooms with `WsHub`

To broadcast messages across many connected clients grouped by topic or tenant (e.g., `"room:lobby"`, `"tenant:acme"`), use the mutex-synchronized **`WsHub`**:

```delsafe
var
    hub: WsHub;
    sent_count: Int32;
begin
    hub := NewWsHub();
    WsJoinRoom(mut borrow hub, client_fd, "orders:acme");
    sent_count := WsBroadcastText(mut borrow hub, "orders:acme", "{\"event\":\"new_order\",\"id\":42}");
    _ := WsHeartbeatPingAll(mut borrow hub, "hb");
    WsLeaveAllRooms(mut borrow hub, client_fd);
    WsDestroyHub(mut borrow hub);
end
```

---

## 🎯 5. Practical Exercise

1. Add an SSE endpoint `/api/events` emitting 3 `SseEventMsg` progress steps.
2. Add a text WebSocket `/ws/echo` and test room joins + counts with `WsJoinRoom` and `WsRoomCount`.
3. Inspect [zephyr_test.dels](../../tests/zephyr_test.dels) Test 19–21 to see fragmented WebSocket frames and Ping/Pong interleaving tested end-to-end.

---
**Course Navigation:** [← Module 03](03-middleware-and-dx.md) | [Course Hub](README.md) | **Next →** [Module 05: Concurrency, Proxy Hardening & Graceful Shutdown](05-concurrency-proxy-and-shutdown.md)
