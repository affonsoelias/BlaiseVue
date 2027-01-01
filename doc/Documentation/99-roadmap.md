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
| **Zephyr Native Backend (`v1.0.1` — Experimental / Active Testing)** | ✅ Delivered *(Active Testing)* | Full DelSafe server (`vendor/zephyr/`): dynamic router, middlewares, WS/SSE, SQLite3/PostgreSQL ORM & Auto-REST, SOA/ZRPC/OpenAPI, OpenSSL 4 crypto/JWT/RBAC, cache/jobs/DDD/PDF, ring logger, Prometheus/OTLP, clustering/proxy/TLS, SemVer `1.x` API freeze & fuzz audit *(still experimental alongside DelSafe `0.x`; use `bv mormot` for production)* |
| **Dynamic Server-Side Rendering (mORMot SSR)** | ✅ Delivered | On-demand native Pascal HTML rendering (`SsrRenderer.pas`, `bv mormot ssr`), dynamic `:param` / `*wildcard` routes, SEO/OpenGraph tags, `GET /api/ssr/status`, and zero-flicker Pas2JS hydration (`data-bv-ssr` / `$ssr`) |
| **BlaiseVue Studio Cockpit & DB Modeler** | ✅ Delivered | Visual SVG ER database designer (`.blaise-schema.json`), Pascal/SQL DDL preview, one-click ORM/CRUD/`.bv` codegen, BlaiseX time-travel timeline inspector, and live JSON-RPC / WS / DB / SSR telemetry |
| **Stabilization, Bug-Hunting & Security Audit (`v0.3.0` Gate)** | ✅ Delivered | Hardening for `v0.3.0`: CLI cache salt, `.bv` transpiler edge-case audit, Chromium CDP E2E & CI, **BlaiseVue + Zephyr Security Audit & Suites** (`bv test security`), `bv path toolchains`, and unified `0.3.0` monorepo alignment |
| **Native Mobile Plugins (`bv capacitor plugin`)** | 💡 Future Horizon | Idiomatic Kotlin (Android) & Swift (iOS) Capacitor plugin scaffolding with typed Object Pascal wrappers (after stabilization) |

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
- **DelSafe & Zephyr Native Backend (`bv zephyr`, `v1.0.1` — Experimental / Active Testing)**: Optional `<script lang="delsafe">` SFCs, `.test.dels` dual-backend test runner integration, and full enterprise Zephyr HTTP/1.1, HTTP/2, TLS 1.3, RFC 6455 WebSocket, Multi-DB ORM/Auto-REST, SOA/ZRPC, OpenSSL Auth/RBAC, Observability, Clustering, and production deploy targets (`Caddyfile`, `nginx.conf`, `systemd`, Windows Service, distroless Docker). *(Under active testing alongside DelSafe `0.x`; `bv mormot` remains the recommended production backend.)*

### Ecosystem, Packages & Developer Tooling
- **Official Packages (`packages/core/`)**: Production widgets and utilities across `blaise-ui`, `blaise-ui-mobile`, `blaise-themes`, `blaise-icons`, `blaise-charts`, `blaise-reports` (`TBVReport` PDF/Excel/CSV), and `blaise-studio`.
- **Zero-ASM Pure Object Pascal DX (`BVPascalDX.pas`)**: Clean Pascal wrappers for toasts, dialogs, and HTTP/CRUD helpers without inline JS.
- **Decentralized Package & Tool Ecosystem (`bv repo`, `bv lib`, `bv tool`)**: Multi-registry catalogs, `--lib` package scaffolding for Object Pascal (`.pas`) and hybrid DelSafe (`.dels` via `--lib --delsafe`) with license selector and signed release zips (`bv lib pack`), plus developer tool packages (`blaise-vscode`, `blaise-lazarus`, `blaise-devtools`).
- **Developer CLI & Release Tooling**: Interactive project Cockpit (`bv enter`, `bv rename`), local SDK diagnostics (`bv doctor`), interactive AST component docs (`bv doc`), automated license/SemVer sync (`bv license`, `bv meta`, per-package `CHANGELOG.md`), multi-version manager (`bv framework`), and SHA-256 verified binary updates with rollback (`bv self-update`, `bv channel`, `bv rollback`).

### Node-Free Dynamic Server-Side Rendering (mORMot SSR)
- **Native Route Engine (`SsrRenderer.pas` / `TBlaiseSsrEngine`)**: On-demand dynamic HTML rendering (`/products/:id`, `/customers/:id`, `/orders/:id`, `/blog/:slug`, `*wildcard`) directly inside the native mORMot 2 binary with zero Node.js runtime, XSS-safe HTML/JSON escaping (`SsrHtmlEncode`, `SsrJsonEscape`, `SsrSafeJsonForScript`), and microsecond telemetry (`X-BlaiseVue-SSR`, `X-BlaiseVue-SSR-Time-Us`, `GET /api/ssr/status`).
- **CLI Manifest & Reactive Hydration**: `bv build` and `bv mormot ssr` emit `dist/ssr-manifest.json` from `src/app.bv`; the server injects SEO/OpenGraph `<meta>` tags, `<link rel="canonical">`, `data-bv-ssr="true"`, and `window.__BV_SSR_DATA__`, and `TBlaiseVue` engages zero-flicker client hydration (`data-bv-hydrated="true"`, `TBlaiseVue.GetSsrData`, reactive `App.Data.FData['$ssr']`).

### Bidirectional npm Integration (`bv npm`)
- **Consuming npm Packages (`npm -> Pascal / DelSafe`)**: `bv npm <install|remove|list|sync|dts [--eject]>`, automatic `<script type="importmap">` + browser JS/CSS vendor bundling into `dist/js/vendor/` and `dist/css/vendor/` (plus browser ESM shims for pure CJS packages), typed `generated/npm/uNpm_<Pkg>.pas` wrappers parsed from `.d.ts` (interoperable with Object Pascal and `<script lang="delsafe" uses="...">`), and automatic hybrid `"blaisevue"` package resolution inside `node_modules/` (`-Fu`, DelSafe `-I`, `.bv`, `.css`).
- **Publishing Hybrid Pascal / DelSafe Libraries to npm (`Pascal / DelSafe -> npm`)**: `bv create <name> --lib [--delsafe] --npm` and `bv npm <build|pack|publish>` compiling `.pas` + `.dels` modules into RTL-isolated ESM (`dist/index.mjs`) and CommonJS (`dist/index.cjs`) bundles with source maps, auto-generated `dist/index.d.ts` TypeScript declarations derived from Pascal/DelSafe `interface` blocks, and dual-ecosystem `package.json` exports.
- **Unified Project Bootstrap (`bv install`)**: Single reproducible command restoring `node_modules/` (`dependencies`/`devDependencies`), `lib/` (`blaisevue.libraries`), and synced `generated/npm/` bindings from the project's `package.json`.

### BlaiseVue Studio Cockpit & Database Modeler
- **Visual ER Database Modeler (`bv studio`)**: Interactive SVG ER canvas in `bin/studio/` & `bin/studio-server.js` auto-discovering `ServerModels.pas`, persisting `.blaise-schema.json`, previewing Pascal records & SQL DDL, and running topological one-click generation of `Crud*.pas`, `ServerModels.pas`, and `<Model>View.bv` views (`bv mormot crud`).
- **Time-Travel State & Live Full-Stack Telemetry**: Instrumented `BlaiseStudio.pas` (`packages/core/blaise-studio/` & `core/`), `BVStore`, `BVRpc`, `BVClient`, and mORMot `GET /api/telemetry` to stream `TBVStore` mutation snapshots with remote `JumpToSnapshot`, JSON diffs, JSON-RPC latency/throughput, WebSocket frames, and DB/SSR timings.

---

## 🗺️ Planned — Stabilization, Security Audit & Release Plan (`v0.3.0` Gate)

With all major architectural pillars delivered, the active priority shifts from adding new features to **stability, edge-case bug hunting, adversarial security verification, real-world E2E testing, and developer experience polish** before cutting the `v0.3.0` release.

### Completed Hardening Milestones (Local on `main`)
- **CLI & Transpiler Cache Hardening (`bin/bv.pas`):** CLI/DelSafe build-aware cache salting (`GetCompilerCacheSalt`), `CleanPascalPropsTyped` nested/comment guards, `BVPascalDX` tree-shaking fixes, and partial SDK test summaries (`bv test --sdk all`).
- **Real-Browser Chromium CDP E2E & Multiplatform CI (`bv test e2e`):** Headless Chromium end-to-end checks for starter boot, live mORMot SSR + Pas2JS hydration, Studio Cockpit ER Modeler / Time-Travel, and cross-OS GitHub Actions runs.
- **DX Polish & Log Hygiene:** Silenced offline JSDOM fetch noise in tests, added actionable CLI fix hints, and completed fresh-user onboarding verification.

### Security Hardening & Adversarial Testing (`v0.3.0` Gate)
- **Security Phase 1 — BlaiseVue Framework Security Audit & Automated Suite (`tests/security/`, ✅ Completed Locally):**
  - Hardened static path traversal checks in `bin/dev-server.js` and `mORMot ServerApp.pas` (demo + fullstack template), preventing sibling-directory prefix bypasses (`dist-secret`), backslash/`..`, null-byte, symlink escape, and URL-encoded attacks (`403 Forbidden`).
  - Hardened `BVReactivity.pas` + `BVCompiler.pas` template expression sandbox (`bv.fastEval`, `getDeepValue`, `setDeepValue` blocking `__proto__`, `constructor`, `prototype`, `eval`, `Function`), eliminated `new Function` in interpolation, and sanitized dangerous URL schemes (`javascript:`, `vbscript:`, `data:text/html`, `data:image/svg+xml`).
  - Eliminated public registration privilege escalation in `AuthService.pas` (demo + `bv mormot auth` generator) by enforcing `'user'` role on self-registration, validating JWT `alg: HS256`, and constant-time signature checks.
  - Locked down `BlaiseStudio.pas` WebSocket `studio:eval` to explicit loopback opt-in, enforced `2 MiB` body limit (`413`) + header sanitization in `bin/edge-server.js`, and added loopback Origin/CSRF + CRUD identifier guards in `bin/studio-server.js`.
  - Integrated `tests/security/` (`bv test --sdk security`, `bv test --sdk all`, and `.github/workflows/ci.yml`).
- **Security Phase 2 — Zephyr Offensive Security Expansion (`vendor/zephyr/`, ✅ Completed Locally):**
  - Hardened `ParseContentLengthFromHeaders` against HTTP/1.1 request smuggling (`Transfer-Encoding` + `Content-Length`, conflicting duplicates, non-numeric lengths -> `400`).
  - Stripped external `X-Zephyr-Scheme:` / `X-Zephyr-Host:` headers and isolated `X-Forwarded-Proto` / `X-Forwarded-Host` strictly to trusted proxy IPs.
  - Expanded `IsSafePath` / `IsSafeFilePath` (`%25` double-encoding), stripped control bytes in `QuoteSqlIdent`, and verified live TCP smuggling, SQLi, JWT/refresh-reuse, CSRF, and 1100-IP flood tests (`FPC 3/3 | C99 3/3`, `3/3 identical`).
- **Security Phase 2B — Deep Security Hardening & Bug-Hunting (`v0.3.0` Pre-Release Gate, ✅ Completed Locally):**
  - **Zephyr SSRF & Open Redirect Protection:** Added `IsSafeRedirectUrl` / `SafeRedirect` (blocking `//evil.com`, off-site schemes, CRLF, `\`) and SSRF guards (`IsSafeOutboundUrl`, `IsPrivateOrInternalIpv4`, `IsSafeOutboundHost`, `ClientSafeGet`, `ClientSafeRequestRaw`), plus `WithHeader` CRLF sanitization and automatic cross-origin redirect `Authorization`/`Cookie` stripping in `ZephyrClient`.
  - **Zephyr Slowloris & Sanitizer Checks:** Added header-completion deadline (`408 Request Timeout`) inside `ReadOneHttpRequestFromFd`, live TCP Slowloris timeout/recovery tests, and GCC C99 `-fsanitize=address,undefined` CI verification in `.github/workflows/zephyr-ci.yml`.
  - **mORMot `AuthService.pas` & `RpcService.pas` Hardening (`demo-app` + `bv mormot auth`):** Replaced static single-round SHA-256 salt with cryptographic 16-byte random salt (`TAesPrng.Fill(16)`) + 10,000-iteration PBKDF2-HMAC-SHA256 (`VerifyPassword`), added `[SECURITY WARNING]` banner when `BLAISE_JWT_SECRET` is unset, `TAuthService.RequireAuth`, and `TRpcDispatcher.RequireAuth` + JSON error escaping.
  - **mORMot Protected CRUD Scaffolding, Zip Slip, JSON & CI Audit:** Added `bv mormot crud ... --protected` JWT enforcement, Zip Slip archive entry validation (`ExtractZipSmart`/`InstallDirectArchive`), CRUD newline/tab JSON escaping, `bv test security [--init] [--strict]` per-app security auditor (`bin/security-audit.js`), [64-security-and-production-hardening.md](64-security-and-production-hardening.md), and `npm audit --omit=dev --audit-level=high` in `.github/workflows/ci.yml`.
- **Security Phase 3 — `v0.3.0` Release Alignment & GitHub Push (✅ Aligned Locally):**
  - Synchronized monorepo versions (`0.3.0`) across root `package.json`, `core/uAppVersion.pas`, `demo-app`, `packages/core/*`, `packages/tools/*`, build script fallbacks, and `bin/studio-server.js`.
  - Finalized `CHANGELOG.md`, `README.md`, and verified full local security + E2E + SDK + CLI smoke suites under `v0.3.0` (ready for `git push` and `v0.3.0` tag when publishing).

---

## 💡 Future Horizon (Post-Hardening)

### Native-Idiomatic Mobile Plugins (`bv capacitor plugin`)
- Respect each platform's native language (**Kotlin** on Android, **Swift** on iOS) by scaffolding typed Capacitor plugin bridges (`bv capacitor plugin <Name>`) alongside Object Pascal wrappers, keeping WebAssembly (`target="wasm"`) or optional DelSafe C99 NDK libraries reserved strictly for CPU-heavy cross-platform workloads.

### Declarative `.bv` Components & DelSafe Architecture Boundary
- **Keep the current architectural boundary (no DOM/core `extern` bindings in `delsafec`):** **Object Pascal (Pas2JS)** owns DOM manipulation, imperative UI, JS/npm interop, and core runtime libraries (`BVStore`, `BVDataSet`, `BlaiseThree`, `BlaiseReports`, etc.), while **DelSafe** owns pure domain logic, memory-safe computation, WebAssembly (`target="wasm"`), and the native **Zephyr** backend — avoiding duplicate cross-compiler binding maintenance.
- **Invest in declarative `.bv` component APIs:** Prefer reactive `:props` and `@events` (e.g., `<bv-chart :data="...">`, `<bv-three-canvas :sceneObjects="...">`) so both Object Pascal and `<script lang="delsafe">` components can drive rich UI, visualization, and 3D widgets cleanly through reactive state without touching Pas2JS internals.

---

## 🎯 Current Platform Milestone Summary

All foundational core milestones (`mORMot 2` + `mORMot SSR`, `Zephyr` experimental/active-testing backend, bidirectional `npm`, multiplatform targets, **BlaiseVue Studio Cockpit & DB Modeler**, and the `v0.3.0` / `v0.3.1` stabilization & security releases) are **✅ Delivered**. Active focus is now on **Ecosystem Registry `v1.0`** (`bv.lock`, `bv lib|tool audit`), **ESM subpath `importmap` + `peerDependencies`**, co-official ecosystem packages (such as `blaise-three`), and **declarative `.bv` component DX**.

---

For release history and distribution channels, see [`CHANGELOG.md`](../../CHANGELOG.md) and [`VERSIONING.md`](../../VERSIONING.md).
