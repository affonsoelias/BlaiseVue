# 40. BlaiseVue Studio Dashboard (`bv studio` & `BlaiseStudio`)

**BlaiseVue Studio** (`bv studio`) is an ultra-modern, visual developer cockpit and live telemetry hub for the BlaiseVue platform.

Operating at `http://localhost:9000`, BlaiseVue Studio provides visual component AST inspection, real-time WebSocket traffic monitoring, one-click execution of tests and builds, and live telemetry integration with Object Pascal applications.

---

## 🎨 Architecture & Live Hub Overview

```text
┌────────────────────────────────────────────────────────────────────────┐
│                   BlaiseVue Studio Cockpit UI                          │
│     Web Dashboard (http://localhost:9000) • Dark/Light Mode            │
│  [Overview] • [ER Modeler] • [Time-Travel] • [Telemetry] • [WS] • ...  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTP REST + WebSocket (/ws)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│              Studio Hub & Dev Server (studio-server.js)                │
│  ER Schema Engine (.blaise-schema.json) • Time-Travel • Telemetry Poll │
└──────────────┬────────────────────┬────────────────────┬───────────────┘
               │                    │                    │
               ▼                    ▼                    ▼
     [ Frontend Client ]    [ mORMot 2 Backend ]   [ CLI Runner ]
       TBVStudioClient        /api/telemetry         bv build / test
       TBVStore / $rpc        /api/ssr/status        bv mormot crud
```

---

## 🚀 Launching BlaiseVue Studio (`bv studio`)

Start Studio from any BlaiseVue project root:

```bash
bv studio
```

Options:
- `--port <number>`: Specify custom port (default: `9000`).
- `--mormot-port <number>`: Specify mORMot 2 backend port for telemetry polling (auto-detected from `server-mormot/.env`, default `8090`).
- `--no-open`: Prevents automatic browser launch.

Example:
```bash
bv studio --port 9050 --no-open
```

Output:
```text
=== BlaiseVue Studio 4.0 Developer Cockpit ===
  Dashboard: http://localhost:9000
  WebSocket: ws://localhost:9000/ws

======================================================
 🛡️  BlaiseVue Studio 4.0 - Developer Cockpit Active
======================================================
  Studio Dashboard: http://localhost:9000
  Live WebSocket:   ws://localhost:9000/ws
  Project Directory: C:\Users\Pichau\Documents\BlaiseVue
======================================================
```

---

## 🌟 Visual Studio Features

### 1. 📊 Cockpit / Project Overview
- **Real-Time Project Stats**: Total `.bv` components analyzed, active SPA routes, lines of Pascal code compiled, and backend mORMot 2 health status.
- **Fast Action Buttons**:
  - `🔨 Run Development Build` (`bv run dev`).
  - `🧪 Run Vitest Test Suite` (`bv test`).
  - `📱 Synchronize Capacitor Android` (`bv mobile sync`).
  - `🖥️ Synchronize Desktop WebUI` (`bv desktop sync`).
  - `📦 Scaffold mORMot 2 CRUD` (`bv mormot crud`).

---

### 2. 🌳 Component Tree & AST Inspector
- **Searchable Component Directory**: Lists every `.bv` file found in `src/components`, `src/views`, `lib/`, and `packages/`.
- **Deep AST Property Inspection**:
  - Declared props with types and default values.
  - Active custom events emitted (`$emit`).
  - Slot names and scoped slot parameters.
  - Pascal unit dependencies imported via `<script uses="...">`.
- **Integrated Source Viewer**: Displays complete `.bv` template and Pascal script code with line numbers and syntax highlighting.

---

### 3. ⚡ Real-Time WebSocket Monitor
- **Bidirectional Packet Capture**:
  - `⬇ IN`: Incoming server push frames and mORMot 2 notifications.
  - `⬆ OUT`: Outgoing client queries and RPC dispatches.
  - `⚡ EVENT`: DevTools and HMR component mount/unmount triggers.
- **Interactive JSON Tree**: Expand and search JSON payloads without external proxies.
- **Mock Message Generator**: Send test packets to connected clients directly from the Studio interface to verify reactive handlers.

---

### 4. 🧪 Vitest & Terminal Runner
- **Live Test Dashboard**: Tracks pass/fail counts, total test files, and execution durations.
- **Live Terminal Window**: Displays ANSI-colored output from `bv run dev` and `bv test` in real-time.

---

### 5. 🌐 Routes & REST API Explorer
- **SPA Frontend Routes**: Dynamically parsed from `src/app.bv`, displaying registered client-side routes, component mappings, auth guards, and direct SSR preview links.
- **mORMot 2 Telemetry & Status**: Inspects active backend health, request throughput, and SSR route count.

---

### 6. 🗄️ Visual Database ER Modeler & One-Click Generator
- **Interactive SVG Entity Diagram**: Drag entity cards across a grid canvas with live curved foreign-key (`N:1 FK`) and master-detail (`1:* Detail`) cardinality connectors.
- **Schema Persistence & Auto-Discovery**: Automatically parses existing `T<Model> = record` definitions from `server-mormot/ServerModels.pas` and saves canvas layouts + custom columns to `.blaise-schema.json`.
- **Live Pascal & SQL DDL Preview**: Inspect generated `ServerModels.pas` records and `CREATE TABLE ... FOREIGN KEY ...` DDL before writing files.
- **One-Click Code Generation**: Generates or updates `ServerModels.pas`, `Crud<Model>.pas`, `ServerApp.pas` endpoints, `src/views/<Model>View.bv`, and `src/app.bv` routes in topological dependency order (`bv mormot crud`).

---

### 7. ⏱️ Reactive Time-Travel State Timeline Inspector
- **Automatic `TBVStore` Streaming**: Every `BlaiseX` slice automatically emits mutation snapshots (`@@INIT`, mutations, `@@UNDO`/`@@REDO`) with cursor positions and JSON state.
- **Diff & Remote Travel**: View JSON diffs between snapshots and click **Viajar** (or **Undo** / **Redo**) in Studio to jump the live running application back or forward over WebSocket (`studio:time-travel`).

---

### 8. 📡 Live JSON-RPC, WebSocket & DB Telemetry
- **Throughput & Latency Metrics**: Tracks client `BVRpc` call counts, average latency (ms), error rate, WebSocket `IN`/`OUT` frames, and database queries.
- **mORMot 2 Native Polling (`GET /api/telemetry`)**: Merges live backend metrics (`dbQueries`, `dbLastQueryUs`, `rpcCalls`, `wsFrames`, `ssrRenders`, `ssrLastUs`) directly into the Telemetry tab.

---

## ⚡ Client Pascal Telemetry API (`BlaiseStudio.pas`)

Frontend applications can connect directly to BlaiseVue Studio for debugging and telemetry:

```pascal
uses
  BlaiseStudio;

// 1. Send diagnostic logs to Studio console
TBVStudioClient.SendLog('info', 'Customer checkout initiated', CheckoutData);

// 2. Broadcast custom telemetry events
TBVStudioClient.SendEvent('user:action', ActionPayload);

// 3. Inspect component reactive state in Studio tree
TBVStudioClient.InspectState('OrderGrid', this['Orders']);

// 4. Trace WebSocket, RPC & DB telemetry
TBVStudioClient.TrackWebSocketFrame('OUT', 'orders:subscribe', SubPayload);
TBVStudioClient.TrackRpcCall('OrderService', 'Create', 8.4, 'ok', 'http', nil);
TBVStudioClient.TrackDbQuery('mORMot-ORM', 'SELECT', 'orders', 0.9, 12);

// 5. Inspect summary & trigger state time-travel
Summary := TBVStudioClient.GetTelemetrySummary;
TBVStudioClient.JumpToSnapshot('orders', 0);
```

---

## 🧪 Automated Testing & Vitest Suite

BlaiseVue Studio is covered by SDK telemetry tests in [`tests/fullstack/studio_telemetry.test.pas`](../../tests/fullstack/studio_telemetry.test.pas):
- Bridge initialization (`window.$studio`).
- Automatic `TBVStore` snapshot emission and remote `JumpToSnapshot` state restoration.
- RPC latency/error, WebSocket frame, and DB query telemetry ring buffers.
- ER schema parsing, Pascal/SQL preview, one-click `bv mormot crud` generation, and mORMot `/api/telemetry` integration.
