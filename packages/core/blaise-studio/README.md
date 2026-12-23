# 🎨 BlaiseVue Studio (`blaise-studio`)

**Pillar 7 of the BlaiseVue 4.0 Cloud & Mobile Ecosystem** introduces **BlaiseVue Studio** — a developer cockpit and real-time analytics hub.

## 🚀 Quick Start

Launch Studio directly via the CLI in any BlaiseVue project:
```bash
bv studio
```
Or specify a custom port:
```bash
bv studio --port 9000
```

Studio automatically serves the developer dashboard on `http://localhost:9000` and launches your default browser.

## 🌟 Key Features
- **Visual ER Database Modeler & Generator**: Drag-and-drop SVG ER diagram with `FK` / `Detail` relationships, `.blaise-schema.json` persistence, Pascal/SQL preview, and one-click mORMot CRUD + `.bv` generation.
- **Reactive Time-Travel State Inspector**: Live `TBVStore` snapshot timeline with JSON diffs and bidirectional WebSocket jump-to-snapshot restoration.
- **Live RPC, WebSocket & DB Telemetry**: Real-time `BVRpc` throughput/latency, `IN`/`OUT` WS frames, DB queries, and mORMot `/api/telemetry` + `/api/ssr/status` monitoring.
- **Live Component Tree & AST Inspector**: Interactive searchable view of `.bv` components, props, and source code.
- **One-Click Actions**: Run builds, Vitest suites, mobile/desktop syncs, and backend health checks directly from the browser.
