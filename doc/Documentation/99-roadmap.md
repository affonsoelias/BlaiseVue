# 🗺️ BlaiseVue Platform Roadmap

> **The Universal Reactive Framework for Object Pascal.**  
> A clear, at-a-glance overview of what BlaiseVue has already delivered, what is actively evolving, and what is planned next.

---

## 📊 Overview

| Area | Status | Highlights |
| :--- | :---: | :--- |
| **Core Framework & Reactivity** | ✅ Delivered | `.bv` SFCs, Proxy reactivity, Fragments, SPA Router, Scoped Slots, `b-validate`, FLIP transitions, i18n, AST `bv check`, tree-shaking, HMR, `$wasm`, `bv ssg`, `bv test e2e` |
| **State Management & Offline Data** | ✅ Delivered | BlaiseX store (`TBVStore`), slices, FSM (`BVFSM`), middleware, time-travel snapshots, `TBVDataSet` + `b-field`, IndexedDB delta sync, Virtual Scrolling |
| **Progressive Web Apps (PWA)** | ✅ Delivered | `bv pwa`, `core/BVPwa.pas` (`$pwa`), pure-Pascal PNG icons, tiered Service Worker cache, automatic `TBVDataSet` background sync, VAPID push |
| **Micro-Frontends & Module Federation** | ✅ Delivered | `core/BVFederation.pas` (`$mf`, `<bv-remote>`), `bv create --mf-host` / `--mf-remote`, `bv mf`, `remoteEntry.js` + `mf-manifest.json`, federated BlaiseX slices |
| **Serverless Edge (BlaiseEdge / WASI)** | ✅ Delivered | `bv edge`, `uBVEdgeRuntime.pas`, `wasm32-wasi` + native FPC fallback, `bin/edge-server.js` (`node:wasi`), `core/BVEdge.pas` (`$edge`), Cloudflare & Fastly templates |
| **Multiplatform Targets & Backends** | ✅ Delivered | Desktop (WebUI + Lazarus), Mobile (Capacitor), mORMot backend (multi-DB, CRUD, `$auth` JWT/RBAC, Swagger, Docker, RPC), DelSafe + Zephyr foundation |
| **Ecosystem, Packages & Tooling** | ✅ Delivered | Official UI/report/chart packages, `BVPascalDX`, `bv repo` / `bv lib`, `--lib [--delsafe] [--npm]`, `bv tool`, Cockpit `bv enter`, `bv doctor`, `bv self-update` |
| **Bidirectional npm Integration (`bv npm`)** | ✅ Delivered | `bv npm` (`install`, `sync`, `dts`, `build`, `pack`, `publish`) + `bv install`: `.d.ts` -> `.pas` bindings, CJS->ESM shims, hybrid `.pas`/`.dels` discovery, isolated ESM/CJS & `index.d.ts` |
| **Zephyr Native Backend Evolution** | 🚧 In Progress | Evolving the DelSafe server toward dynamic routing, middleware pipelines, ORM/SOA, auth, caching, logging, and clustering |
| **Dynamic Server-Side Rendering (mORMot SSR)** | 🗺️ Planned | On-demand native Pascal HTML rendering (`<3ms`, `<25MB` RAM) with SEO meta tags and zero-flicker Pas2JS hydration |
| **BlaiseVue Studio Cockpit & DB Modeler** | 🗺️ Planned | Visual ER database schema designer, code generation, time-travel state inspector, and live RPC/DB telemetry |

---

## ✅ Delivered

### Core Framework & Reactivity
- **Single-File Components (`.bv`)**: Triple-block `<template>`, `<script>`, and `<style scoped>` compiled via Pas2JS.
- **Fine-Grained Proxy Reactivity (`core/BVReactivity.pas`)**: Automatic dependency tracking with targeted DOM updates and no full virtual DOM diffing overhead.
- **Component Fragments**: Multi-root `.bv` templates with comment anchor boundaries (`<!-- [bv-fragment] -->`) and automatic/explicit attribute fallthrough.
- **SPA Router (`core/BVRouting.pas`)**: Hash and HTML5 History modes, nested `<router-view>` routes, dynamic `:param` matching, `beforeEach`/`afterEach`/`beforeEnter` guards, async routes, and runtime `AddRoute` / `RemoveRoute` / `HasRoute` APIs.
- **Scoped Slots & Directives**: Two-way parent/child template slots (`#name="slotProps"`, `b-slot`, `slot-scope`), `b-if`, `b-for`, `b-model`, `b-bind`, `b-on`.
- **Form Validation (`b-validate`)**: Built-in rules (`required`, `email`, `min`, `max`, `numeric`, `pattern`), `$errors`, `$v`, and `$validate()`.
- **FLIP List Transitions (`<transition-group>`)**: Smooth list reordering animations via First-Last-Invert-Play and `.bv-move`.
- **Built-in Internationalization (`Blaise-i18n`)**: Multi-locale dictionaries with `$t(key, params)` and `$setLocale(code)`.
- **Zero-`with()` Native Templates & AST Checker (`bv check`)**: CSP-safe recursive-descent expression parser (`bv.fastEval`) with LRU caching and compile-time typo suggestions.
- **Automatic Runtime Tree-Shaking**: Feature-aware unit selection (`AppendRequiredCoreUnits`) so clean apps ship only the core runtime units they actually use.
- **HMR, WebAssembly, SSG & E2E**: Live WebSocket component patching (`bv dev`), in-browser Wasm helpers (`$wasm`), static pre-rendering (`bv ssg`), and headless E2E journeys (`bv test e2e`).

### State Management & Offline Data
- **BlaiseX Store (`core/BVStore.pas`)**: Domain slices via `DefineStore`, atomic mutations, async actions, cached getters, `Patch`/`Reset`, and global `window.__BLAISEX_STORE__` binding.
- **Finite State Machines (`core/BVFSM.pas`)**: Declarative states, transition guards (`TBVFSMGuardFunc`), `OnEnter`/`OnExit` hooks, event audit history, and `AttachMachine`.
- **Middleware & Time-Travel Debugging (`core/BVMiddleware.pas`, `core/BVStoreHistory.pas`)**: Interceptors (`TBVLoggerMiddleware`, `TBVAuthGuardMiddleware`, `TBVTelemetryMiddleware`), bounded ring buffer `Undo`/`Redo`/`TimeTravel`, and JSON state import/export.
- **Data-Aware Controls & `TBVDataSet` (`core/BVDataSet.pas`)**: Cursor navigation, state machine (`dsBrowse`, `dsEdit`, `dsInsert`), `b-field` LiveBindings, filtering, and sorting.
- **Offline Persistence & Delta Sync**: `TBVIndexedDBAdapter` storage (with `localStorage` fallback), mutation delta log (`FDelta`), authoritative server ID remapping (`ReconcileDelta`), and conflict policies (`crServerWins`, `crClientWins`, `OnConflict`).
- **Virtual Scrolling (`<bv-virtual-scroll>`)**: DOM row recycling supporting large datasets in `<bv-data-grid>` at 60 FPS.

### Progressive Web Apps (PWA)
- **Single-Command Setup (`bv pwa <init|status|remove>`)**: Generates `manifest.json`, pure-Pascal synthesized PNG icons (`192x192` and `512x512`), and a tiered caching Service Worker (`public/sw.js`).
- **Client PWA Engine (`core/BVPwa.pas` / `$pwa`)**: Install prompt lifecycle, online/offline events, automatic background sync queued by `TBVDataSet.SaveToIndexedDB` (`/api/dataset/apply`), and VAPID Web Push helpers.

### Micro-Frontends & Module Federation
- **Federation Runtime (`core/BVFederation.pas` / `$mf`)**: `RegisterRemoteModule`, `LoadRemoteModule`, `ReloadRemoteModule`, `RemoteComponent`, and declarative `<bv-remote>` elements.
- **Shared-Kernel Proxy Federation**: `bv create --mf-host` and `bv create --mf-remote` scaffolding, standalone IIFE `dist/remoteEntry.js` + `dist/mf-manifest.json` emission, `bv mf <status|manifest>`, CORS support in `bin/dev-server.js`, and shared BlaiseX slices across shell and remotes.

### Serverless Edge (BlaiseEdge / WASI)
- **CLI & Toolchain (`bv edge <init|build|run|deploy|status|remove>`)**: Scaffolds zero-dependency Pascal microservices in `server-edge/`, compiles to `wasm32-wasi` (`dist/edge/server.wasm` via `ppcrosswasm32`) with automatic native FPC fallback, and ships Cloudflare Workers (`wrangler.toml`, `worker.mjs`) and Fastly Compute (`fastly.toml`) deployment templates.
- **Local WASI Gateway & Client Bridge**: Zero-dependency `bin/edge-server.js` HTTP-to-WASI runner (`node:wasi`) and opt-in client bridge `core/BVEdge.pas` (`TBVEdge` / `$edge`), plus `wasm32-wasi` diagnostics in `bv doctor`.

### Multiplatform Targets & Backends
- **Desktop (`bv desktop`)**: Native desktop executables wrapping the BlaiseVue UI via WebUI + Lazarus IDE.
- **Hybrid Mobile (`bv capacitor` / `bv mobile`)**: Capacitor project scaffolding, asset synchronization, self-healing Gradle configuration, and Android APK/AAB builds.
- **Full-Stack mORMot Backend (`bv mormot`)**: Multi-database ORM (SQLite, PostgreSQL, MySQL, Firebird), relational master-detail CRUD generation (`bv mormot crud`), JWT/RBAC authentication (`$auth`), Swagger/OpenAPI docs, end-to-end Pascal SOA/RPC (`bv mormot rpc`), and Alpine Docker micro-containers (`bv mormot docker`).
- **DelSafe & Zephyr Native Backend (`bv zephyr`)**: Optional `<script lang="delsafe">` SFCs, `.test.dels` dual-backend test runner integration, and initial Zephyr HTTP/1.1 + RFC 6455 WebSocket server foundation.

### Ecosystem, Packages & Developer Tooling
- **Official Packages (`packages/core/`)**: Production widgets and utilities across `blaise-ui`, `blaise-ui-mobile`, `blaise-themes`, `blaise-icons`, `blaise-charts`, `blaise-reports` (`TBVReport` PDF/Excel/CSV), and `blaise-studio`.
- **Zero-ASM Pure Object Pascal DX (`BVPascalDX.pas`)**: Clean Pascal wrappers for toasts, dialogs, and HTTP/CRUD helpers without inline JS.
- **Decentralized Package & Tool Ecosystem (`bv repo`, `bv lib`, `bv tool`)**: Multi-registry catalogs, `--lib` package scaffolding for Object Pascal (`.pas`) and hybrid DelSafe (`.dels` via `--lib --delsafe`) with license selector and signed release zips (`bv lib pack`), plus developer tool packages (`blaise-vscode`, `blaise-lazarus`, `blaise-devtools`).
- **Developer CLI & Release Tooling**: Interactive project Cockpit (`bv enter`, `bv rename`), local SDK diagnostics (`bv doctor`), interactive AST component docs (`bv doc`), automated license/SemVer sync (`bv license`, `bv meta`, per-package `CHANGELOG.md`), multi-version manager (`bv framework`), and SHA-256 verified binary updates with rollback (`bv self-update`, `bv channel`, `bv rollback`).

### Bidirectional npm Integration (`bv npm`)
- **Consuming npm Packages (`npm -> Pascal / DelSafe`)**: `bv npm <install|remove|list|sync|dts [--eject]>`, automatic `<script type="importmap">` + browser JS/CSS vendor bundling into `dist/js/vendor/` and `dist/css/vendor/` (plus browser ESM shims for pure CJS packages), typed `generated/npm/uNpm_<Pkg>.pas` wrappers parsed from `.d.ts` (interoperable with Object Pascal and `<script lang="delsafe" uses="...">`), and automatic hybrid `"blaisevue"` package resolution inside `node_modules/` (`-Fu`, DelSafe `-I`, `.bv`, `.css`).
- **Publishing Hybrid Pascal / DelSafe Libraries to npm (`Pascal / DelSafe -> npm`)**: `bv create <name> --lib [--delsafe] --npm` and `bv npm <build|pack|publish>` compiling `.pas` + `.dels` modules into RTL-isolated ESM (`dist/index.mjs`) and CommonJS (`dist/index.cjs`) bundles with source maps, auto-generated `dist/index.d.ts` TypeScript declarations derived from Pascal/DelSafe `interface` blocks, and dual-ecosystem `package.json` exports.
- **Unified Project Bootstrap (`bv install`)**: Single reproducible command restoring `node_modules/` (`dependencies`/`devDependencies`), `lib/` (`blaisevue.libraries`), and synced `generated/npm/` bindings from the project's `package.json`.

---

## 🚧 In Progress

### Zephyr Native Backend Evolution
Evolving the DelSafe-native Zephyr backend (`vendor/zephyr`) from its HTTP/1.1 + WebSocket foundation into a unified backend combining expressive routing ergonomics with enterprise capabilities, compiled natively to both GCC C99 and Free Pascal:
- **Next Active Milestone**: Dynamic segmented router (`/users/:id`, wildcards, route groups), composable middleware pipeline (`Use` / `Next`, Logger, Recovery, Gzip, `ETag`, Body Limit), cookies, `multipart/form-data` uploads, and fluent Request/Response helpers.
- **Subsequent Backend Pillars**: Async multi-threaded I/O (`IOCP`/`epoll`/`kqueue`) + TLS/HTTP2/SSE, compile-time ORM (`[derive(ORM)]`) & multi-DB Auto-REST + migrations, interface-based SOA/RPC + OpenAPI, JWT/OAuth2/RBAC & modern cryptography, caching/queues/DDD/PDF reporting, structured ring-buffered logging + Prometheus/OpenTelemetry, and clustering.
- See [`vendor/zephyr/ROADMAP.md`](../../vendor/zephyr/ROADMAP.md) for the dedicated Zephyr milestone plan.

---

## 🗺️ Planned

### Node-Free Dynamic Server-Side Rendering (mORMot SSR)
- Real-time, on-demand dynamic route rendering (e.g., `/products/:id`, `/orders/:id`, `/blog/:slug`) executed directly inside the native mORMot Pascal binary (`<3ms` response latency, `<25MB` RAM, no Node.js runtime required).
- Complete SEO/OpenGraph HTML emission on first response paired with zero-flicker Pas2JS reactive hydration (`data-bv-hydrated`) on the client.

### BlaiseVue Studio Cockpit & Database Modeler
- Expand `packages/core/blaise-studio` (`bv studio`) into a visual database ER designer (tables, columns, foreign keys) with one-click generation of mORMot ORM records, relational services, and `.bv` CRUD views.
- Reactive time-travel state timeline inspector and live telemetry for JSON-RPC throughput, WebSocket frames, and database queries.

---

For release history and distribution channels, see [`CHANGELOG.md`](../../CHANGELOG.md) and [`VERSIONING.md`](../../VERSIONING.md).
