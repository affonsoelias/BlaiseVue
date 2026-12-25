<p align="center">
  <a href="../../README.md">
    <img src="../brand/banner.png" alt="BlaiseVue: The Object Pascal Reactive Framework" width="100%">
  </a>
</p>

# 🛡️ BlaiseVue Documentation
**The Universal Reactive Framework for Object Pascal.**  
Build modern Web (SPA/SSG), Native Mobile (Android/iOS), Ultra-light Desktop, and High-Throughput Full-Stack microservices from a single Pascal codebase.

> [!NOTE]
> ### 🚀 Project Status: Public Pre-Release (`v0.2.x`)
>
> BlaiseVue is currently in active public pre-release (**`v0.2.0`** / **`v0.2.x`** series). The platform is **fully functional, battle-tested, and ready for developers to clone, compile locally (`build.ps1` / `build.bat` / `build.sh`), run `demo-app`, test, build prototypes, and evaluate full-stack architectures**.
>
> BlaiseVue continues evolving within **`v0.2.x`** with **no scheduled release date yet for `v1.0.0`**.
>
> We warmly invite developers and the Pascal community to clone the repository, build applications, share feedback, and join us in shaping the future of Object Pascal on the modern Web!

---

## 🌟 The BlaiseVue Enterprise Universal Architecture

BlaiseVue delivers full-stack mORMot 2 and DelSafe/Zephyr integration, native mobile and desktop suites, an interactive developer cockpit, zero-ASM pure Object Pascal DX, compile-time template verification, and offline-first dataset synchronization:

- **⚡ Compiler Template Type-Checking & Zero-`with()` Native Templates**: Recursive-descent AST evaluator (`bv.fastEval`) with LRU caching, strict CSP compliance, and compile-time AST verification with Levenshtein typo suggestions (`bv check`).
- **💾 Offline-First `TBVDataSet` & Delta Sync**: High-capacity IndexedDB persistence with transactional delta tracking (`FDelta`), server ID reconciliation, and automated reconnect triggers for mORMot 2 (`ApplyUpdates`).
- **🔗 Relational Master-Detail CRUD & Multi-Database ORM**: Automated relational model generation (`bv mormot crud`) with foreign keys, nested views, and pluggable database support (`--db sqlite|postgres|mysql|firebird` or `.env`).
- **🏎️ High-Performance Virtual Scrolling**: DOM virtualization engine (`<bv-virtual-scroll>`) rendering 100,000+ records at a constant 60 FPS in `<bv-data-grid>`.
- **📦 Standalone Library Scaffolding & Packaging**: Dedicated library generator (`bv create --lib`) with interactive license selection (MIT, Apache, LGPL), isolated HMR playground, autonomous test suite, and release packager (`bv lib pack`).
- **🛡️ Project Metadata, Licensing Suite & Clean Slate Reset**: Automated licensing (`bv license`), SemVer bumping (`bv meta bump`), Pascal unit sync (`src/uAppVersion.pas`), and clean slate project reset (`bv reset`) with double-layered safety guards.
- **🛡️ End-to-End Type-Safe Pascal RPC with mORMot 2**: Shared service interfaces (`ICustomerService`), automated client proxy generation (`bv mormot rpc`), dual HTTP/WebSocket transport, JSON-RPC 2.0, and 100% compile-time API validation in pure Object Pascal.
- **📊 LiveBindings & Reactive `TBVDataSet`**: Delphi/Lazarus data-aware semantics in modern reactive Web applications. In-memory cursor navigation (`First`, `Next`, `Prior`, `Last`), transactional buffering (`Append`, `Edit`, `Post`, `Delete`), strongly typed fields (`AsString`, `AsInteger`, `AsFloat`, `AsBoolean`), and two-way `b-field` directive.
- **📱 Full PWA Engine & Background Sync (`bv pwa`)**: Zero-dependency Pascal PNG icon synthesis (`192x192`, `512x512`), `manifest.json`, tiered Service Worker caching, VAPID Web Push, and automatic IndexedDB delta background sync (`TBVPwa` / `$pwa`).
- **🧩 Micro-Frontends & Dynamic Module Federation (`bv mf`)**: Isolated remote bundles (`--mf-host`, `--mf-remote`, `dist/remoteEntry.js`) sharing the live Pascal reactive kernel and BlaiseX store slices at runtime (`TBVFederation` / `$mf` / `<bv-remote>`).
- **☁️ Serverless Edge Computing (`bv edge` / BlaiseEdge)**: Compiles pure Pascal edge routers & JSON-RPC handlers to `wasm32-wasi` (or native FPC fallback) with zero-dependency `node:wasi` HTTP gateway (`bin/edge-server.js`) and Cloudflare/Fastly deployment configs (`TBVEdge` / `$edge`).
- **🚀 Tree-Shakeable Core Runtime (`AppendRequiredCoreUnits`)**: Optional modules (`BVPwa`, `BVFederation`, `BVEdge`, `BVDataSet`, `BVWasm`, etc.) are automatically imported only when referenced, keeping clean `--release` starter bundles at ~`169.5 KB` raw (~`31.2 KB` gzip).
- **📱 Universal Hybrid Mobile Suite (Capacitor & `@blaise-ui-mobile`)**: 22+ adaptive Ionic components with Cupertino (iOS) and Material Design (Android) aesthetics, touch gestures, and safe-area notch handling.
- **🖥️ Ultra-Lightweight Native Desktop (`bv desktop`)**: Standalone native desktop applications (<10 MB, 40 MB RAM) running across Windows, Linux, and macOS without Electron overhead.
- **⚡ WebAssembly Acceleration Engine (`BVWasm` / `$wasm`)**: Near-native binary execution for compute-intensive routines in the browser.
- **🎨 Master Component Catalog (60+ Production Widgets)**: Official packages for UI (`@blaise-ui`), Bootswatch themes (`@blaise-themes`), 2,000+ vector icons (`@blaise-icons`), reactive Chart.js (`@blaise-charts`), and vector PDF/Excel reports (`@blaise-reports`).
- **🚀 Full-Stack Backends (`bv mormot`, `bv zephyr`, External Tools)**: Isolated multi-backend scaffolding (`server-mormot/` on port `8090`, DelSafe-native `server-zephyr/` on port `8091`, and pluggable `server-horse/` via `blaise-horse`), with standalone production packagers (`deploy/`).
- **🔷 First-Class DelSafe Integration (`--delsafe`)**: Author SFCs with `<script lang="delsafe" uses="...">`, mix `.dels` modules and Object Pascal `.pas` units seamlessly in `src/services/`, generate DelSafe modules/components via `bv g <type> --delsafe`, and run native `.test.dels` suites inside `bv test`.

---

## 📚 Complete Documentation Index

> 💡 **New to Pascal or Web Development?** Check out our practical step-by-step **[Complete Course: From Zero to Ninja](../Course/README.md)** (29 beginner-friendly modules with runnable code, analogies, and exercises).

> 🧭 **Quick Path by Goal (Where Should I Start?)**
> - **First BlaiseVue app:** [02. Installation](02-installation.md) → [04. `.bv` Format](04-bv-format.md) → [08. Components](08-components.md)
> - **Styling without CSS conflicts (`<style scoped>` vs `<style>`):** [04. `.bv` Format](04-bv-format.md#css-styling-global-vs-scoped-styles) & [08. Components](08-components.md)
> - **Reusable library / publishing to npm:** [48. Library Packager](48-library-distribution-packager.md) → [63. Bidirectional npm Integration](63-npm-integration.md)
> - **Using DelSafe (`.dels`) + Pascal together:** [59. DelSafe Integration & Zephyr](59-delsafe-integration-and-zephyr-backend.md) → [Zephyr 12-Module Course](../../vendor/zephyr/doc/Course/README.md)
> - **Running automated tests (`bv test`):** [19. Automated Unit & Integration Testing](19-unit-testing.md)


### 🏁 1. Getting Started & Core Fundamentals
1. [01. Architecture and Mission](01-introduction.md) — The philosophy and vision behind BlaiseVue.
2. [02. Installation & SDK Setup](02-installation.md) — System requirements, FPC setup, and pre-bundled Pas2JS compiler.
3. [03. BlaiseCLI Technical Manual (bv.exe)](03-cli.md) — Complete command-line interface reference for scaffolding, building, and running apps.
4. [04. Single File Component (.bv) Format](04-bv-format.md) — Structure of `<template>`, `<script>`, and `<style>` sections in `.bv` files.
5. [05. Reactivity Engine & State Management](05-reactivity.md) — Practical guide to state mutation, reactive arrays, computed caching, and dependency tracking proxies.
6. [06. Data Binding & Directives](06-data-binding.md) — Two-way binding (`b-model`), conditionals (`v-if`), loops (`b-for`), and expressions.
7. [07. Methods & Event Handling](07-methods-events.md) — Declarative event listeners (`@click`, `@input`), modifiers, and Pascal methods.
8. [08. Component Basics & SFC](08-components.md) — Creating, declaring, and composing reusable reactive components.
10. [10. Standard Project Structure](10-project-structure.md) — Organization of files across `src/`, `lib/`, `generated/`, and `dist/`.

### 🧭 2. Routing, Navigation & Global State
9. [09. Advanced SPA Router](09-router.md) — HTML5 History API, nested routes with `<router-view>`, dynamic parameters, and guards.
11. [11. Props, Refs, and Custom Events ($emit)](11-props-refs-emit.md) — Parent-child communication, template refs (`$refs`), and custom event dispatching.
13. [13. Advanced Slots & Scoped Slots](13-advanced-slots.md) — Content distribution, named slots, and scoped data passing.
15. [15. Global State Management ($store)](15-global-store.md) — Centralized reactive store pattern across pages and components.
55. [55. BlaiseX State Store 2.0 & Deterministic FSMs (TBVStore / BVFSM)](55-blaisex-state-machines.md) — Modular domain slices, middleware pipelines, Finite State Machines, and time-travel debugging.
16. [16. Dependency Injection (Provide / Inject)](16-provide-inject.md) — Cross-hierarchy state sharing without prop-drilling.
17. [17. Component Lifecycle Hooks](17-lifecycle-pro.md) — `created`, `mounted`, `updated`, and `unmounted` hooks.

### 📋 3. Forms, Validation & Reactive DataSets
25. [25. Form Validation Engine (b-validate)](25-form-validation.md) — Typed rules, reactive error banners, dirty state tracking, and programmatic `$validate()`.
26. [26. List Transitions (<transition-group>)](26-transition-group.md) — Smooth FLIP animations for entering, leaving, and reordering list items.
27. [27. Integrated Internationalization (Blaise-i18n)](27-i18n.md) — Multi-locale dictionaries, token interpolation, and runtime `$setLocale`.
42. [42. LiveBindings & Reactive TBVDataSet](42-livebindings-dataset.md) — Delphi/Lazarus-style in-memory dataset, cursor navigation, CRUD buffers, delta tracking, and `<bv-datagrid :dataset="...">`.
45. [45. Offline-First TBVDataSet & IndexedDB Delta Sync](45-offline-dataset-delta-sync.md) — Persistent client-side storage, negative client ID reconciliation (`ApplyUpdates`), and conflict resolution policies.
47. [47. Enterprise UI Performance: Virtual Scrolling](47-virtual-scrolling.md) — DOM node virtualization and recycling engine for 50,000+ records at constant 60 FPS with `<bv-virtual-scroll>` and `<bv-data-grid>`.

### 📦 4. Official Component Packages & UI Kits
24. [24. BlaiseUI (Official Component Kit)](24-blaise-ui.md) — Overview of the native 25+ widget kit (buttons, modals, cards, tabs, drawers).
28. [28. Themes & Bootswatch Integration ($theme)](28-themes.md) — 9 Bootswatch themes, dark mode toggle, and dynamic stylesheet switching.
29. [29. Blaise Icons & Bootstrap Icons (bv-icon)](29-icons.md) — 2,000+ vector icons with size and color customization.
38. [38. Mobile UI Kit (blaise-ui-mobile)](38-mobile-ionic.md) — Ionic Web Components with strongly typed Object Pascal controllers.
39. [39. Reactive Chart.js Suite (blaise-charts)](39-blaise-charts.md) — High-performance canvas charts (Bar, Line, Pie, Radar, Bubble) with typed datasets.
41. [41. Package Components Catalog & Manual](41-package-components-catalog.md) — Comprehensive reference manual covering props, events, slots, and copy-pasteable snippets for all 53+ components.
48. [48. External Library Scaffolding & Release Packager](48-library-distribution-packager.md) — Scaffolding dedicated standalone component libraries with interactive licensing (`bv create --lib`) and automated release distribution (`bv lib pack`) with SHA-256 integrity verification.
49. [49. Project Metadata, Licensing Suite & Clean Slate Reset](49-project-metadata-licensing-reset.md) — Automated license generation (`bv license`), SemVer & metadata sync (`bv meta`), synchronized Pascal unit (`src/uAppVersion.pas`), and clean slate reset (`bv reset`) with framework safety guards.
50. [50. Package Ecosystem & Registries](50-package-ecosystem-and-registries.md) — Multi-tier package manager architecture, registry sources (`bv repo`), 4-layer resolution (`lib/`, global cache, core, remote), SemVer versioning (`@version`), updates (`bv lib outdated` / `bv lib update`), and community ecosystem distribution.
51. [51. BlaiseReports: Native Vector PDF, Excel & Print Engine](51-blaise-reports.md) — Declarative enterprise reporting and multi-format document export engine in pure Object Pascal with `TBVReport` and print optimization.
52. [52. Global Mixins and Global Plugins in BlaiseVue](52-mixins-and-plugins.md) — Extending framework functionality, global option injection, and cross-cutting plugin architecture.

### ⚙️ 5. Full-Stack Backend Architecture & Cloud
37. [37. Full-Stack Pascal with mORMot 2 & Alternative Backends](37-mormot2-backend.md) — Enterprise SOA (`server-mormot/`), node-free mORMot SSR (`bv mormot ssr`), Zephyr DelSafe backend (`server-zephyr/`), Horse (`server-horse/`), and frontend-only architecture.
43. [43. End-to-End Type-Safe Pascal RPC with mORMot 2](43-typesafe-rpc-mormot.md) — Shared Pascal service contracts, automated proxy scaffolding (`bv mormot rpc`), and compile-time API validation.
46. [46. Multi-Database ORM & Relational Master-Detail CRUD](46-relational-master-detail-crud.md) — Pluggable database engines (SQLite, Postgres, MySQL, Firebird), foreign key mapping, and parent-child dual-grid CRUD scaffolding (`bv mormot crud`).
59. [59. DelSafe Integration & Zephyr Native Backend](59-delsafe-integration-and-zephyr-backend.md) — `<script lang="delsafe">` SFCs, DelSafe + Object Pascal interop in `src/services/`, native `.test.dels` testing, and `bv zephyr` server (`server-zephyr/`).
- **Zephyr Dedicated Documentation & Course (`vendor/zephyr/doc/`):** [Zephyr Docs Hub](../../vendor/zephyr/doc/README.md) · [Zephyr Complete Course (15 Modules)](../../vendor/zephyr/doc/Course/README.md) · [Zephyr for Horse Developers](../../vendor/zephyr/doc/Guides/zephyr-for-horse-developers.md) · [Zephyr for mORMot 2 Developers](../../vendor/zephyr/doc/Guides/zephyr-for-mormot2-developers.md) · [Zephyr Roadmap (v1.0.0 LTS)](../../vendor/zephyr/ROADMAP.md)

### 📱 6. Universal Multiplatform (PWA, Mobile, Desktop, Federation & Edge)
35. [35. Hybrid Mobile Platform & Capacitor (bv capacitor / bv mobile)](35-mobile-capacitor.md) — Native Android APK builds, emulator management, and responsive 12-column mobile layout.
36. [36. Multiplatform Desktop & Lazarus IDE (bv desktop)](36-desktop-webui.md) — Ultra-lightweight native desktop apps (<10 MB) via WebUI with dual Debug and Release GUI modes.
60. [60. Full PWA Engine & Service Worker Background Sync (bv pwa)](60-pwa-and-offline-sync.md) — Manifest generation, pure-Pascal PNG icons, tiered Service Worker caching, and `TBVDataSet` background delta sync.
61. [61. Micro-Frontends & Dynamic Module Federation (bv mf)](61-micro-frontends-module-federation.md) — Shared-Kernel `remoteEntry.js` bundles, `--mf-host` / `--mf-remote` scaffolding, `<bv-remote>`, and federated BlaiseX slices.
62. [62. Serverless Edge Computing (bv edge / BlaiseEdge)](62-serverless-edge-blaiseedge.md) — Compiling Pascal endpoints to `wasm32-wasi` (with native fallback), `node:wasi` HTTP gateway, and Cloudflare/Fastly deployment.
63. [63. Bidirectional npm Integration (`bv npm` & `bv install`)](63-npm-integration.md) — Consuming npm JS/TS packages with typed bindings + `<script type="importmap">`, hybrid `.pas`/`.dels` npm discovery, and compiling RTL-isolated `dist/index.mjs`, `.cjs` & `.d.ts` packages for npm.
64. [64. Security & Production Hardening Guide](64-security-and-production-hardening.md) — Template sandbox, URL sanitization, PBKDF2 `AuthService`, `bv mormot crud --protected`, Zephyr SSRF/Open-Redirect/Slowloris guards, and pre-release security audits.

### 🛠️ 7. Tooling, Optimization & Developer Experience
12. [12. Debugging & Error Handling](12-debugging.md) — Source maps, runtime error boundaries, and console inspection.
14. [14. CSS Transitions & Animations](14-css-transitions.md) — Declarative `<transition>` wrapper with enter/leave classes.
18. [18. External Libraries & Setup Scripts (/lib)](18-external-libraries.md) — Installing and managing community packages via `bv lib`.
19. [19. Automated Unit & Integration Testing (3-Tier App + SDK + DelSafe)](19-unit-testing.md) — Writing and executing automated tests in Pascal (`*.test.pas` via JSDOM/Vitest) and native DelSafe (`*.test.dels`), plus `bv test --sdk` for core SDK suites.
20. [20. Consolidating Extra Libraries](20-extra-libraries.md) — Architecture for package imports and stylesheet bundling.
21. [21. Teleport & Suspense](21-teleport-suspense.md) — DOM target relocation and asynchronous loading wrappers.
22. [22. Static Hoisting & Compiler Optimization](22-static-hoisting.md) — Compile-time static analysis and diff pruning for peak rendering performance.
23. [23. Hot Module Replacement (HMR) & DevTools](23-hmr-devtools.md) — Instant live reloading preserving component state, and browser DevTools extension.
30. [30. WebAssembly Acceleration Engine (BVWasm)](30-wasm-acceleration.md) — Hybrid Pascal/Wasm execution pipeline with automated benchmarking.
31. [31. Automatic Documentation Generator & Playground (bv doc)](31-doc-generator.md) — Interactive AST-based component catalog and Storybook-like explorer.
32. [32. SSG & Static Pre-rendering with Reactive Hydration](32-ssg-and-hydration.md) — Instant First Contentful Paint and SEO pre-rendering.
33. [33. Headless End-to-End Test Suite (bv test e2e)](33-e2e-testing.md) — Automated browser-based end-to-end integration tests.
34. [34. VS Code Extension & Professional DX (.vsix)](34-vscode-extension.md) — Official IDE extension with syntax highlighting, IntelliSense, and snippets.
40. [40. BlaiseVue Studio Dashboard (bv studio)](40-blaise-studio.md) — Web-based developer cockpit, visual ER database modeler & generator, time-travel state inspector, and live RPC/WS/DB telemetry.
44. [44. Native Fast Templates & Compiler AST Verifier](44-native-templates-ast-checker.md) — Zero-with template evaluation, 100% CSP compliance, and compile-time AST typo checking.
53. [53. Compiler Search Paths & Legacy Pascal Migration (bv path)](53-compiler-search-paths-and-legacy-migration.md) — Linking official Pas2JS built-in packages (chartjs, fcl-base, jspdf) and importing legacy Lazarus/Delphi business logic without rewriting.
54. [54. Lazarus IDE Integration & Design-Time Package (blaisevue_ide.lpk)](54-lazarus-ide-package.md) — Official Lazarus design-time package with tri-syntax highlighting (`.bv`), File -> New wizards, Tools menu, and `bv lazarus init`.
56. [56. Multi-Version SDK & Compiler Management (bv versions, bv framework, bv pas2js)](56-multi-version-sdk-management.md) — Local FPC-compiled BlaiseVue framework versions (`.blaisevue-version`), upstream release discovery (GitHub, GitLab, npm), immutable baseline protection, and interactive cleanup wizard (`bv versions clean`).
57. [57. Developer Tools & Dynamic CLI Extension (bv tool)](57-developer-tools-ecosystem.md) — Pluggable tooling engine, Cargo/Git-style dynamic CLI dispatch (bv <tool>), tool.json manifest specification, lifecycle hooks, and SHA-256 release packaging (bv tool pack).
58. [58. Framework & Project Diagnostics (bv doctor)](58-framework-diagnostics-and-doctor.md) — Automated host environment verification, contextual project SDK alignment, immutable factory fallbacks, and actionable dependency notices.

### 📖 8. Technical References, Changelogs & Roadmaps
- [API Technical Reference](api-reference.md) — Complete technical specification of global helpers, classes, and directives.
- [Technical Roadmap](99-roadmap.md) — Detailed milestone history and ongoing `v0.2.x` pre-release roadmap.
- [Framework Changelog](../../CHANGELOG.md) — Root release history (`packages/core/*` and `packages/tools/*` also carry per-package `CHANGELOG.md` files).
- [Versioning Policy](../../VERSIONING.md) — SemVer 2.0.0 rules and `stable`/`nightly` CLI release channels.

---

## 🛠️ CLI Quick Reference (`bv.exe`)

The BlaiseVue CLI is a single, zero-dependency native executable compiled locally with Free Pascal (`build.ps1` / `build.bat` / `build.sh`).

```bash
  BlaiseVue CLI v0.2.x (Universal Pascal Full-Stack Platform)
  ============================================================
  Usage: bv <command> [options]

  # === Scaffolding & Generators ===
  bv create <name> [--demo] [--delsafe] [--mf-host|--mf-remote] [--backend=<mormot|zephyr|<tool>>] Scaffolds clean project (+ MF / backends)
  bv create <name> --lib [--delsafe] [--npm] [--license <type>] Scaffolds standalone component/npm library
  bv g c <Name> [--delsafe] [--no-test] Scaffolds component (.bv) & test in tests/components/ (alias: bv new c)
  bv g v <Name> [--delsafe] [--no-test] Scaffolds route view (.bv) & test in tests/views/ (alias: bv new v)
  bv g s <Name> [--delsafe] [--no-test] Scaffolds Pascal (.pas) or DelSafe (.dels) service in src/services/
  bv g t <Name> [--delsafe]             Scaffolds unit test (.test.pas or .test.dels) (alias: bv new t)
  bv remove <c|v|s|t> <Name> Safely deletes a component, view, service, or test
  bv list <c|v|s|t|lib>      Lists project components, views, services, tests, or installed libs
  bv rename <c|v|s|p>        Smart rename for services, components, views, or project name

  # === Workspace & Project Cockpit ===
  bv files [path] [--all]    Displays structured project files tree with architecture roles
  bv clear                   Clears terminal screen & refreshes header
  bv enter                   Enters interactive project Cockpit shell with [TAB] autocomplete & history
  bv use <project-name>      Jumps into registered project Cockpit shell from anywhere
  bv project add             Registers current project into global registry
  bv project list            Lists registered projects (* active)
  bv project current         Shows active project details
  bv project remove <name>   Unregisters a project from global registry

  # === Development & Frontend Build ===
  bv dev                     Builds project in dev mode & starts dev server with HMR on http://localhost:8080
  bv build                   Compiles frontend in development/debug mode (Lazarus & watchers)
  bv build --release         Builds optimized production bundle with hashes in dist/
  bv preview                 Local HTTP preview of production build (port 5000)
  bv ssg                     Pre-renders all routes into static HTML (SSG)
  bv pwa <init|status|remove> Scaffolds PWA manifest, PNG icons & Service Worker
  bv mf <status|manifest>    Inspects Module Federation manifest & remoteEntry.js
  bv wasm <info|benchmark>   WebAssembly acceleration and performance benchmarks
  bv check [file]            Validates component templates against script declarations (AST Type-Checker)
  bv clean                   Cleans generated build files (generated/ and dist/)

  # === Serverless Edge (BlaiseEdge / WASI) ===
  bv edge init [name]        Scaffolds wasm32-wasi microservice & Wrangler/Fastly configs
  bv edge build [--release]  Compiles server.wasm (or native fallback)
  bv edge run [--port <p>]   Starts local BlaiseEdge gateway (default port 8787)
  bv edge deploy [--dry-run] Publishes to Cloudflare Workers or Fastly Compute
  bv edge status             Inspects wasm32-wasi toolchain and edge bundle status

  # === Native DelSafe Backend (Zephyr) ===
  bv zephyr <init|build|run|deploy|status|remove> Manages DelSafe-native HTTP/WS backend (port 8091)

  # === Backend & Full-Stack (mORMot 2) ===
  bv mormot init             Scaffolds mORMot 2 backend server in server/
  bv mormot versions         Lists active, bundled and cached user mORMot versions
  bv mormot upgrade [--tag]  Interactively selects and downloads mORMot release
  bv mormot use <version>    Switches active mORMot version (.mormot-version)
  bv mormot remove-version   Interactively removes a cached user version
  bv mormot run [--release] [--fresh] [--port <p>] Starts native backend server (--fresh kills lingering instances)
  bv mormot build [--release] Compiles native server binary with Free Pascal (-O2 debug / -O3 release)
  bv mormot kill [--port <p>] Terminates lingering server.exe instances & verifies port release
  bv mormot status           Queries running mORMot 2 health endpoint (/api/status)
  bv mormot deploy [--zip]   Assembles standalone production bundle in deploy/
  bv mormot crud <Model>     Scaffolds full-stack ORM model, REST API & reactive DataGrid
  bv mormot auth             Scaffolds JWT authentication, AuthService, LoginView & route guards
  bv mormot docs | swagger   Generates interactive OpenAPI 3.0 & Swagger UI explorer (/api/docs)
  bv mormot docker [--build] Scaffolds sub-20MB Alpine micro-container & docker-compose.yml
  bv mormot rpc              Scaffolds type-safe Pascal RPC client proxies from SOA interfaces
  bv mormot remove [-y]      Safely deletes server/ directory and mORMot binaries

  # === Mobile (Android & iOS via Capacitor) ===
  bv capacitor init [name] [id] [--version=<v>] Scaffolds Capacitor & mobile/ native project
  bv capacitor upgrade [--check] Migrates Capacitor dependencies & updates Gradle
  bv capacitor versions      Lists installed and active Capacitor runtime versions
  bv capacitor remove-version Interactively removes an installed Capacitor version
  bv capacitor sync          Syncs dist/ with native mobile assets
  bv capacitor remove [-y]   Safely deletes mobile/ and capacitor.config.json
  bv capacitor build android Builds native Android Debug APK in mobile/bin/android/
  bv capacitor build android --release Builds optimized Release APK (R8/ProGuard)
  bv capacitor build android --bundle Builds Google Play Android App Bundle (.aab)
  bv capacitor emulator list Lists installed Android Virtual Devices (AVD)
  bv capacitor emulator start Boots Android emulator in background
  bv capacitor emulator kill Terminates lingering emulator & QEMU processes (alias: bv capacitor kill)
  bv capacitor run android   Installs and launches APK on connected USB device
  bv capacitor run android --emulator [--release] [--fresh] Boots emulator, compiles & launches app (flags can be combined)
  bv capacitor open android  Opens project in Android Studio
  # Note: bv mobile is fully supported as an identical alias for all bv capacitor commands.

  # === Desktop (Free Pascal, Lazarus IDE & WebUI) ===
  bv lazarus init            Scaffolds & syncs root Lazarus project (.lpi, .lpr) for IDE development
  bv lazarus sync            Synchronizes all .bv components and Pascal units in Lazarus project tree
  bv desktop init [name]     Scaffolds Lazarus (.lpi, .lpr) & WebUI project
  bv desktop sync            Syncs dist/ with desktop/assets/
  bv desktop remove [-y]     Safely deletes desktop/ native project
  bv desktop build [target]  Compiles Debug native binary (live console logging)
  bv desktop build [target] --release Compiles Release native binary (pure GUI - NO console)
  bv desktop run [target]    Launches desktop app in Debug mode (with console)
  bv desktop run [target] --release Launches desktop app in Release mode (clean GUI)

  # === Testing & Docs ===
  bv test [filter] [--no-cache] [--file <name>] Compiles and runs unit tests (.test.pas via Vitest + .test.dels)
  bv test --sdk [suite] [--file <name>] [--no-cache] Runs SDK framework regression suites at repo root
  bv test e2e                Runs headless browser End-to-End integration test suite
  bv doc [--serve]           Generates interactive component documentation & playground
  bv studio                  Launches BlaiseVue Studio developer dashboard (port 9000)

  # === Package & Theme Management ===
  bv repo <list|add|remove|default|sync|search> Manages package repositories & ecosystem sources
  bv lib install [<repo>:]<pkg[@ver]|url> [--global|-g] Installs package in project /lib or user cache
  bv lib remove <name> [--global|-g] Removes package from lib/ or global cache
  bv lib update [[<repo>:]name] [--global|-g] Updates package(s) to latest version
  bv lib outdated [--global|-g] Checks for available updates in installed packages
  bv lib list [--global|-g]  Lists installed libraries
  bv lib search [[<repo>:]term] Searches packages in registered repositories
  bv lib pack [dir]          Assembles & verifies release artifact (.zip with SHA-256)
  bv install                 Restores npm dependencies, blaisevue.libraries (lib/) & typed bindings
  bv npm <install|remove|sync|list|dts|build|pack|publish> Bidirectional npm JS/TS <-> Pascal/DelSafe engine
  bv theme [list]            Displays active and available themes in @blaise-themes
  bv theme add <name>        Adds a theme to package.json for optimized bundling
  bv theme remove <name>     Removes a theme from package.json
  bv theme use <name>        Sets active default theme in package.json & index.html
  bv theme reset             Resets theme filters (bundles all themes in compatibility mode)
  bv tool list               Lists all installed tools (built-in, co-official & user third-party)
  bv tool search [term]      Searches tools in registered ecosystem repositories
  bv tool info <name>        Displays detailed information, versions and scripts of a tool
  bv tool install [<repo>:]<name[@ver]> Installs tool from ecosystem into user tools (~/.blaisevue/tools)
  bv tool install <url|zip>  Installs tool from local archive or download URL
  bv tool outdated           Checks for available updates across all installed tools
  bv tool run <name> [args]  Runs an installed developer tool CLI or script
  bv tool update [<name>]    Updates user tools to latest versions found in ecosystem
  bv tool remove <name>      Removes a tool from user tools directory (~/.blaisevue/tools)
  bv tool pack [dir]         Packages a tool into a distributable archive (.zip with SHA-256)
  bv tool init <name>        Creates a new tool project scaffold with tool.json and lifecycle scripts

  # === Project Configuration & Search Paths ===
  bv license [list|show|set] Manages project license (MIT, Apache, LGPL, GPL, BSD, etc.)
  bv meta [show|get|set|bump|sync] Manages project metadata and syncs SemVer across monorepo
  bv path [list]             Lists all active unit search paths (-Fu) in app.cfg
  bv path add <dir|pas2js:p> Adds a folder or official Pas2JS package to app.cfg
  bv path remove <target>    Removes a search path or Pas2JS package from app.cfg
  bv path available          Lists all built-in Pas2JS packages available to link
  bv reset [--bare] [--force] Resets project to a clean slate (protected against demo-app)

  # === Compiler (Pas2JS) ===
  bv pas2js versions         Lists active, factory baseline and installed compiler versions
  bv pas2js upgrade          Interactively selects and downloads Pas2JS distribution
  bv pas2js use <version>    Switches active compiler for project (.pas2js-version)
  bv pas2js remove-version   Interactively removes a cached compiler version

  # === Multi-Version SDK Management ===
  bv versions                Consolidated dashboard of active dependencies & SDK caches
  bv versions clean          Interactive cross-module disk cleanup wizard (or bv versions remove)

  # === Framework Diagnostics & Maintenance ===
  bv doctor                  Diagnoses environment tools (Git, Lazarus, FPC, Pas2JS, Node)
  bv self-update [--check] [--force] Syncs & recompiles BlaiseVue directly from GitHub via Git
  bv channel [use <name>]    Inspects or switches release channel (stable/nightly on main)
  bv rollback                Restores previous CLI binary from backup (bv.bak)
  bv update [--dry-run]      Surgically syncs project infrastructure with latest framework features
```