# Changelog

All notable changes to **BlaiseVue** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Registry `v1.0` (`registry/index.json`) support in `bin/bv.pas` (`bv repo sync`, `bv lib search/install`, `bv tool search/install`) with transparent `ecosystem.json` fallback, `BLAISEVUE_ECOSYSTEM_DIR` / sibling checkout discovery, and Git subdir fallback installation.
- Canonical LF-normalized directory SHA-256 checksums (`SHA256FileCanonical`, `ComputePackageChecksum`) matching `BlaiseVue-ecosystem/scripts/verify_registry_entry.py` bit-for-bit, plus `bv.lock` lockfile tracking (`<project>/bv.lock` for local `lib/`, `~/.blaisevue/bv.lock` for global packages and tools).
- Integrity audit commands `bv lib audit [--global|-g]` and `bv tool audit` reporting `[OK]`, `[TAMPERED]`, `[UNTRACKED]`, and `[CORE OK]`/`[CORE OUTDATED]` (exiting non-zero on tampering), plus CLI smoke test `13/13`.

## [0.3.1] - 2026-12-31

### Added
- Lifecycle hooks `beforeUnmount:` and `unmounted:` in `.bv` components and router runtime (`bin/bv.pas`, `core/BVCompiler.pas`, `core/BVRouting.pas`), firing in order when switching routes or navigating to 404.
- File-content core package diff and sync (`CheckCorePackageSync`, `FilesContentIdentical`, `DiffDirAgainstSDK`) in `bv lib outdated`, `bv lib update`, and `bv update --libs` (respecting `--dry-run`).
- Node.js `22+ LTS` engine constraint (`>=22.0.0`) across root, `demo-app`, and starter `package.json`, plus `bv doctor` Node version validation.

### Changed
- Marked Zephyr `v1.0.1` as experimental / under active testing across README, stability docs, and roadmap.
- Cleaned up `packages/core/blaise-ui/BVDrawer.bv` (removed duplicate `props:`/`data:` fields, replaced `asm` `$emit` calls with `Emit(...)`) and `packages/core/blaise-themes/BVThemeToggle.bv` (replaced `asm` toggle with `ThemeToggle;`).
- Synchronized monorepo package versions to `0.3.1` (`package.json`, `core/uAppVersion.pas`, `demo-app`, `packages/core/*`, `packages/tools/*`).

### Fixed
- Respected `DryRun` inside `EnsureAndroidGradleCompatibility` so `bv update --dry-run` no longer writes `mobile/android/*` files.
- Restricted `SyncServerLazarusProject` to top-level units in `server/` (`.pas`, `.pp`, `.inc`), ignoring user subdirectories such as `packages/`, `kernel/`, and `workspace/`.
- Added `-Fusrc` immediately after `-Fugenerated` in `app.cfg` templates, `demo-app/app.cfg`, `bv create` (including embedded `bin/templates.res`), and `bv update` so project `src/uAppVersion.pas` is no longer shadowed by `core/uAppVersion.pas`.
- Hardened `bv capacitor remove -y` with `DeleteDirStrict` (Windows `\\?\` long paths, read-only attribute clearing, reparse-point safety, real exit-code verification), skipped legacy demo auto-sync before removal, and pruned `@capacitor/{core,cli,android,ios}` from `package.json` while keeping non-core plugins.
- Decoded `[byte[]]` `.sha256` download responses as UTF-8 before `.ToLowerInvariant()` and added `-UseBasicParsing` in `scripts/install.ps1` (fixing Windows CI / PowerShell 5.1 & 7 installs).
- Dynamically detected OS and CPU architecture Pas2JS folders via `GetPas2JSPlatformFolder` in `bin/bv.pas`, fixing macOS ARM64 (`pas2js-darwin-aarch64-*`) and Linux ARM64 resolution.
- Added `-D_DEFAULT_SOURCE` for Zephyr C99 ASan CI and passed full `DELSAFEC_BIN` in Zephyr benchmarks.

## [0.3.0] - 2026-12-24

### Added
- Node-Free Dynamic Server-Side Rendering (`bv mormot ssr`): `SsrRenderer.pas` (`TBlaiseSsrEngine`), dynamic `:param` / `*wildcard` routing, SEO/OpenGraph meta tags, `<base href="/">` root asset resolution for nested SSR paths, XSS-safe JSON/HTML escaping, `GET /api/ssr/status`, `dist/ssr-manifest.json` emission, `TBlaiseVue.GetSsrData`, and zero-flicker Pas2JS hydration (`tests/core/ssr_hydration.test.pas`).
- BlaiseVue Studio Cockpit & Database Modeler (`bv studio`): visual SVG ER schema designer (`.blaise-schema.json`, `ServerModels.pas` auto-discovery, Pascal/SQL DDL preview, topological one-click `bv mormot crud` generation), BlaiseX reactive time-travel snapshot timeline with remote WebSocket jump restoration, and live RPC / WebSocket / DB / SSR telemetry (`BlaiseStudio.pas`, `BVStore`, `BVRpc`, `BVClient`, `GET /api/telemetry`, `tests/fullstack/studio_telemetry.test.pas`).
- Real-browser headless Chromium/Edge CDP E2E suite (`tests/e2e/browser_e2e.mjs`) wired into `bv test e2e` and multiplatform GitHub Actions CI (`.github/workflows/ci.yml`), covering clean starter boot, live mORMot SSR + Pas2JS hydration, Studio Cockpit ER/Time-Travel interactions, and clean mORMot/Zephyr builds.
- Per-project & SDK Security Auditor (`bv test security [--init] [--strict]`, `bin/security-audit.js`, `bv test --sdk security`, `tests/security/`), plus [64. Security & Production Hardening](doc/Documentation/64-security-and-production-hardening.md) and `npm audit --omit=dev --audit-level=high` in CI.
- Protected mORMot CRUD scaffolding (`bv mormot crud <Entity> ... --protected`) enforcing JWT authentication on generated endpoints.
- External host toolchain path management (`bv path <toolchains|set|unset|get> [--global]` for `fpc`, `lazarus`, `delsafec`, `wasm32`) and recommended side-by-side FPCUPdeluxe `wasm32-wasip1` (`ppcrosswasm32`) installation guides across docs.

### Security
- Frontend & compiler XSS/prototype-pollution hardening (`BVReactivity.pas`, `BVCompiler.pas`): blocked `__proto__`, `constructor`, `prototype`, `eval`, and `Function` in template expressions, blocked dynamic inline `on*` and `srcdoc` attributes via `bv.isBlockedAttr`, eliminated `new Function` in interpolation, and sanitized dangerous URL schemes (`javascript:`, `vbscript:`, `data:text/html`, `data:image/svg+xml`).
- Static file traversal & symlink-escape defenses (`403 Forbidden`) across `bin/dev-server.js` and `mORMot ServerApp.pas` (demo + fullstack template), configurable `BLAISE_CORS_ORIGIN` (`Vary: Origin`), OWASP security headers, and `.dockerignore` secret/DB/deploy exclusions.
- mORMot `AuthService.pas` & `RpcService.pas` hardening: 16-byte random salt (`TAesPrng.Fill(16)`) + 10,000-iteration PBKDF2-HMAC-SHA256 password hashing (`VerifyPassword`), `'user'` role enforcement on self-registration, constant-time HS256 JWT validation, `[SECURITY WARNING]` when `BLAISE_JWT_SECRET` is unset, and `RequireAuth` guards.
- CLI & tooling defenses: Zip Slip archive entry validation (`ExtractZipSmart`/`InstallDirectArchive`), `bv npm` shell-argument validation (`IsSafeNpmArg`) and `node_modules/<pkg>/` confinement (`resolveSafeInside`), `IsSafePackageSegment` in `bv lib remove` / `bv tool install`, loopback Origin/CSRF + `2 MiB` WebSocket/body limits in `bin/studio-server.js` and `bin/edge-server.js`, and opt-in loopback lockdown of `studio:eval` in `BlaiseStudio.pas`.
- Zephyr `v1.0.1` offensive security hardening (`vendor/zephyr/`): HTTP/1.1 request smuggling rejection (`400`), trusted-proxy header isolation, `%25` double-encoding traversal & multipart filename sanitization (`SanitizeUploadFilename`), `IsSafeRedirectUrl` / `SafeRedirect`, SSRF private-IP blocking (`ClientSafe*`), Slowloris header-completion deadline (`408`), `4 MiB` WebSocket frame cap (`Close 1009`), control-byte stripping in `QuoteSqlIdent`, and C99 ASan/UBSan CI checks (`.github/workflows/zephyr-ci.yml`).

### Changed
- Synchronized monorepo package versions to `0.3.0` (`package.json`, `core/uAppVersion.pas`, `demo-app`, `packages/core/*`, `packages/tools/*`).
- Updated DelSafe SFC & Zephyr templates for DelSafe `0.7.0+` (`public`/`private` visibility, `,` and `;` parameter separators, `BLAISE_CORS_ORIGIN`, invalid-JSON `400` handling).

### Fixed
- Auto-detected `-Twasip1` vs `-Twasi` in `bv edge build` (`ppcrosswasm32` FPC `3.3.1+`) without linker crash flags, plus `try..except` protection in `ProbeDelsafecVersion`.
- Fixed `bv npm dts <pkg>` respecting `--eject`, JS reserved-keyword alias exports (`yield`, etc.) in `bv npm build`, and duplicate file output in `bv create --lib`.
- CLI & DelSafe compiler cache invalidation (`GetCompilerCacheSalt` in `bin/bv.pas`) so `bv` or `delsafec` updates automatically invalidate stale `.bvhash` / `generated/*.pas` / `.blaisevue/` caches without `--no-cache`.
- Tree-shaking for `this.method()` (`CallMethod` -> `BVPascalDX`), nested/comment edge cases in `CleanPascalPropsTyped`, `b-validate` exclusion from Template AST expression warnings, and partial SDK summary reporting in `bv test --sdk all`.
- Skipped optional `delsafe*` SDK test files in `CmdTestSdk` when `delsafec` is not installed so pure-Pascal CI suites pass across Linux, macOS, and Windows.
- Silenced expected offline `Error fetching /api/...` JSDOM noise during Vitest runs in `BVPascalDX.ApiFetch` and generated CRUD `.bv` views, and improved actionable CLI diagnostics (`app.cfg`, `package.json`, `pas2js`, `bv reset`).

## [0.2.0] - 2026-12-04

### Added
- True SFC `<style scoped>` CSS isolation in `bin/bv.pas` (`ParseBVFile`, `ScopeHtmlTemplate`, `ScopeCssSelectors`, `GenerateStyleInjection`): separates global `<style>` and `<style scoped>` blocks, injects deterministic `data-v-<hash>` scope attributes on component template elements across `GenerateComponentUnit`, `GenerateAppUnit`, and `GenerateComponentJS` (`compile-sfc`), rewrites CSS selectors with support for pseudo-classes/elements, `@media`, `@keyframes` preservation, and `:deep(...)` / `::v-deep(...)`, deduplicates `<style data-bv-scope="...">` tags in `<head>`, and adds `tests/sfc_compiler/scoped_css.test.pas`.
- Bidirectional npm Integration (`bv npm`, `bv install`, and `--lib --npm`): `bin/uBVNpm.pas` + `bin/bv-npm.js` enabling JS/TS npm consumption (`node_modules/` -> `<script type="importmap">`, CJS-to-ESM browser shims, auto-generated `.d.ts` -> `generated/npm/uNpm_<Pkg>.pas` bindings, and hybrid `"blaisevue"` package auto-discovery) plus publishing Pascal/DelSafe `--lib [--delsafe] --npm` libraries as RTL-isolated ESM (`dist/index.mjs`), CommonJS (`dist/index.cjs`), and TypeScript (`dist/index.d.ts`) packages.
- Hybrid DelSafe + Object Pascal library scaffolding (`bv create <name> --lib --delsafe`) with `.dels` auto-discovery in `lib/*/src` and top-level `src/*.bv` library component transpilation.
- Standardized SemVer 2.0.0 `CHANGELOG.md` files for all official `packages/core/*` and `packages/tools/*` packages, plus automatic `CHANGELOG.md` scaffolding in `bv create --lib` and `bv tool init`.
- Serverless Edge Era / BlaiseEdge (`Phase C`): `bv edge <init|build|run|deploy|status|remove>`, zero-dependency `server-edge/uBVEdgeRuntime.pas` + `server.pas` router & SOA JSON-RPC handler (`wasm32-wasi` cross-compilation via `ppcrosswasm32` with automatic native FPC fallback), `bin/edge-server.js` HTTP-to-WASI gateway (`node:wasi` `preview1` module cache), opt-in client bridge `core/BVEdge.pas` (`TBVEdge` / `$edge`), Cloudflare Workers (`wrangler.toml`, `worker.mjs`) and Fastly Compute (`fastly.toml`) configs, and `bv doctor` `wasm32-wasi` diagnostics.
- Distributed Micro-Frontends & Dynamic Module Federation (`Phase B`): `core/BVFederation.pas` (`TBVFederation` / `$mf`, `RegisterRemoteModule`, `RemoteComponent`, `LoadRemoteModule`, `ReloadRemoteModule`, and declarative `<bv-remote>` component), dynamic `TBVRouter.AddRoute`/`RemoveRoute`/`HasRoute`, shared BlaiseX singleton store binding (`window.__BLAISEX_STORE__`), `bv create --mf-host` and `bv create --mf-remote` scaffolding, Shared-Kernel Proxy IIFE `dist/remoteEntry.js` & `dist/mf-manifest.json` compilation, `bv mf <status|manifest>`, and CORS headers in `bin/dev-server.js`.
- Full PWA Engine & Service Worker Background Sync (`bv pwa init|status|remove`), including `core/BVPwa.pas` (`TBVPwa` / `$pwa`), pure-Pascal PNG icon synthesis (`192x192` and `512x512`), tiered Service Worker caching (`public/sw.js`), automatic `bv_offline_db` delta sync from `TBVDataSet.SaveToIndexedDB`, VAPID Web Push helpers, and release build stamping.
- Automated GitHub Pages deployment workflow (`.github/workflows/pages.yml`) publishing the live `demo-app` showcase and component docs.
- Automatically generate a starter `CHANGELOG.md` (`v0.1.0`) during `bv create`, plus `demo-app/CHANGELOG.md`.
- Added Zephyr backend evolution roadmap (`vendor/zephyr/ROADMAP.md`, `v0.1.0` -> `v1.0.0`) and `vendor/zephyr/CHANGELOG.md`.
- Multiplatform GitHub Actions CI workflow (`.github/workflows/ci.yml`) building `bv` and running CLI smoke + SDK unit test suites across Windows, Linux, and macOS.
- Zero-dependency CLI and native RFC 6455 WebSocket integration smoke suite (`tests/cli/cli_smoke.mjs`).
- Unit test suite for `BVDevTools` (`tests/core/devtools.test.pas`).

### Changed
- Decoupled `BlaiseReports` helper wrappers from `BVPascalDX` and replaced unconditional all-unit imports in `BlaiseVue`, `BVCompiler`, and generated `uApp`/`u<Component>` units with automatic feature detection in `bv` (reducing clean starter release bundle size from `495.9 KB` / `120.5 KB` gzip / `34` modules to `168.5 KB` / `30.9 KB` gzip / `15` modules).
- Removed tracked `node_modules/` directory from the Git repository index.
- Separated framework version (`window.__BV_FRAMEWORK_VERSION__`) from application version (`window.__BV_APP_VERSION__`), adding an `App Version` row to the floating `BVDevTools` overlay and defaulting newly created projects to `0.1.0`.
- Standardized CLI Capacitor recommendations to `bv capacitor` while retaining `bv mobile` as an alias.

- Restructured beginner-friendly documentation in `doc/` (`doc/README.md` landing hub, goal-based quick paths, full `.bv` `<style scoped>` & `props:`/`computed:` reference, and `30-second` npm integration cheat-sheet).

### Fixed
- Fixed `bv create --lib` component templates (`<script uses="<PascalName>">`, matching kebab-case tag names, `Register_u<PascalName>` in generated tests, and shared `EnsureVitestHarness` setup).
- Resolved `fpc`, `ppcrosswasm32`, and `node` full executable paths via `ExeSearch` (`ResolveExecutableInPath`) so `bv edge` runs reliably under POSIX `ExecuteProcess` on Linux and macOS.
- Only passed `-Jm` (source maps) in `bv npm build` when all `-Fu` unit paths share the same drive root as `dist/`, fixing cross-drive Windows compilation errors.
- Skipped optional DelSafe test fixtures in `bv test --sdk` when `delsafec` is not installed so pure-Pascal SDK suites pass in clean CI environments.
- Used `textContent` in the `BVDevTools` event timeline logger for consistent browser and `jsdom` compatibility.
- Fixed horizontal clipping on `BVDataGrid` (`Data` page) and CRUD tables in mobile and Capacitor viewports.
- Automatically injected the active CLI framework version into `BVDevTools`, `BVCompiler`, and clean starter projects created with `bv create <name>`.

## [0.1.1] - 2026-11-28

### Added
- Native zero-dependency RFC 6455 WebSocket servers in `bin/dev-server.js` and `bin/studio-server.js` (no external `npm install ws` required).
- Automatic compile-time and release versioning (`BV_BUILD_VERSION`) across CLI banners, `package.json`, and `studio-server.js`.
- On-demand Vitest installation during `bv test` so `bv create` finishes instantaneously without blocking on `npm install`.
- Smart GitHub Actions `check` gate to skip scheduled `nightly` builds when `main` has no new commits since the last nightly build.

### Fixed
- Fixed mobile Capacitor clipping on `BVInputGroup`, `I18nLabView`, `ProductView`, `CustomerView`, and generated `dist/docs/index.html`.
- Aligned `README.md` with prebuilt releases, zero-npm workflows, and the `v0.1.x` series.

## [0.1.0] - 2026-11-27

### Added
- Automated cross-platform prebuilt binary releases (Windows, Linux, macOS) via GitHub Actions with SHA-256 checksums.
- One-line installers (`scripts/install.ps1` and `scripts/install.sh`) and atomic CLI self-update commands (`bv self-update`, `bv channel`, `bv rollback`, `bv framework`).
- On-demand downloads for `demo-app` (`bv create --demo`) and Synopse mORMot 2 integration.
- Greek (`el`) i18n locale showcase and Zero-ASM demo view refinements.

[Unreleased]: https://github.com/affonsoelias/BlaiseVue/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/affonsoelias/BlaiseVue/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/affonsoelias/BlaiseVue/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/affonsoelias/BlaiseVue/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/affonsoelias/BlaiseVue/releases/tag/v0.1.0
