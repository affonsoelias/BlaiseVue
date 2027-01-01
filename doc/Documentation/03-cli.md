# 🛡️ BlaiseCLI Technical Manual (bv.exe)

The `bv.exe` is the native command-line orchestrator of BlaiseVue, responsible for transpiling SFC components, managing libraries, running tests, scaffolding projects, and serving development builds with Hot Module Replacement (HMR).

---

### 🏷️ Version Inspection (`bv --version` / `bv -v`)

Outputs the dynamic framework version derived from the Single Source of Truth (`package.json`):

```bash
bv --version
# Output: BlaiseVue CLI v0.1.0 (Universal Pascal Full-Stack Platform)

bv -v
```

---

## 1. 🏗️ Scaffolding & Generators (`bv create`, `bv g`, `bv new`, `bv remove`, `bv list`, `bv rename`)

### 1. Dedicated Project & Library Scaffolding (`bv create`)

```bash
bv create my-app
bv create my-app --demo
bv create my-app --delsafe
bv create my-app --backend=mormot
bv create my-app --backend=zephyr
bv create my-app --backend=horse   # Any installed external backend tool
```

- **`--demo`**: Includes the full enterprise component/chart/dataset/mobile showcase.
- **`--delsafe`**: Generates an DelSafe-first frontend where all `.bv` files use `<script lang="delsafe">`, paired with `src/services/pricing.dels` and `src/services/uFormatters.pas` demonstrating DelSafe + Object Pascal interoperability.
- **`--backend=<name>`**: Initializes a built-in backend (`mormot` in `server-mormot/`, `zephyr` in `server-zephyr/`) or dynamically discovers installed external backend tools in `~/.blaisevue/tools/` (such as `horse` in `server-horse/`).

### 1b. Scaffold Dedicated Library: `bv create <name> --lib [--delsafe] [--npm] [--license <type>]`
Creates an isolated library repository with component templates, standalone CSS, autonomous test suite, and interactive development sandbox:
```bash
bv create my-ui-kit --lib
bv create my-hybrid-kit --lib --delsafe
bv create my-npm-pkg --lib --npm --license mit
bv create my-full-pkg --lib --delsafe --npm --license mit
```
- Prompts for license selection interactively: **MIT**, **Apache-2.0**, **LGPL-3.0**, **Commercial**, or **None**.
- In CI pipelines, specify `--license <type>` non-interactively (e.g. `bv create my-ui-kit --lib --license mit`).
- **`--delsafe`**: Adds a companion `.dels` domain module (`src/<name>_core.dels`), DelSafe unit test (`tests/<name>.test.dels`), and `<script lang="delsafe">` component wiring alongside `src/<Name>.pas`.
- **`--npm`**: Configures `package.json` exports (`main`, `module`, `types`, `exports`) for dual JS/TS npm + BlaiseVue distribution via `bv npm build` and `bv npm pack`.
- Scaffolds `src/`, `styles/`, `demo/`, `tests/`, `vitest.config.js`, `tests/setup.js`, `rtl.js`, `package.json`, `LICENSE`, `CHANGELOG.md`, and `README.md`.

### 1c. Bidirectional npm Integration & Project Bootstrap (`bv npm`, `bv install`)
```bash
bv install                  # Restores npm dependencies, blaisevue.libraries (lib/) & bindings
bv npm install <pkg>        # Installs npm package & generates generated/npm/uNpm_<Pkg>.pas
bv npm sync                 # Syncs node_modules/ assets, hybrid paths & .d.ts bindings
bv npm build                # Compiles .pas/.dels library to RTL-isolated ESM/CJS & index.d.ts
bv npm pack                 # Builds, tests & creates npm tarball inside dist/
```
See [63. Bidirectional npm Integration](63-npm-integration.md) for the complete reference.

### 2. Assemble Release Artifact: `bv lib pack [dir] [--skip-tests]`
Prepares a production release package in `dist/<name>-<version>.zip` with SHA-256 verification:
```bash
bv lib pack
# Alias:
bv lib dist
```
- **Pre-flight Tests**: Runs `bv test` before packaging to guarantee zero regressions (bypass with `--skip-tests`).
- **Production Filtering**: Packages only `src/`, `styles/`, `package.json`, `README.md`, `LICENSE`, and `setup.pas`.
- **Integrity Hash**: Computes SHA-256 checksum and writes `dist/<name>-<version>.zip.sha256`.

---

### 2. Native Resource Scaffolding (`templates.res`)

The BlaiseVue CLI's internal architecture is designed to eliminate hardcoded template strings:

1. **Templates Directory**: All initial project files reside in [`templates/`](../../templates/):
   - `index.html` — Base HTML entry point.
   - `app.bv` — Root component layout.
   - `Home.bv` & `Counter.bv` — Starter page and component.
   - `app.cfg` — Preconfigured Pas2JS transpiler configuration.
   - `bootstrap.css` — Base styles.
2. **Resource Embedding (`{$R templates.res}`)**:
   - Templates are compiled into a binary resource file (`templates.res`) via `windres` / FPC.
   - Embedded directly into the `bv.exe` executable at compile-time.
3. **Standalone Binary & 3-Tier App Scaffolding**:
   - Running `bv create <ProjectName>` extracts the templates cleanly using `TResourceStream` and scaffolds the clean project directory tree.
   - Automatically establishes the **3-Tier App Testing Architecture** (`tests/components/`, `tests/views/`, `tests/services/`), initial domain services in `src/services/`, and sets up `vitest.config.js` with deep recursive glob discovery. Framework-level SDK regression tests live at the SDK root (`tests/`) and run via `bv test --sdk`.

---

### 3. Component, View, Service & Test Generators (`bv g` / `bv new`)

BlaiseVue features intelligent code generators that accelerate development and automatically create corresponding test suites. Pass **`--delsafe`** (or `-a`) to scaffold DelSafe `.dels`/`.test.dels` files or `<script lang="delsafe">` `.bv` components:

### 1. Create Component: `bv g c <Name> [--delsafe] [--no-test]`
Creates the visual Single File Component (`.bv`) and its companion test file:
```bash
bv g c ProductCard
bv g c MetricCard --delsafe
```
- Creates: `src/components/ProductCard.bv` (or `<script lang="delsafe">` when `--delsafe` is passed)
- Automatically generates: `tests/components/ProductCard.test.pas`
- Pass `--no-test` (or `-nt`) to create only the `.bv` component.

### 2. Create View / Page: `bv g v <Name> [--delsafe] [--no-test]`
Creates an application page view and its mount verification test:
```bash
bv g v OrderHistory
bv g v Reports --delsafe
```
- Creates: `src/views/OrderHistory.bv` (or `<script lang="delsafe">` when `--delsafe` is passed)
- Automatically generates: `tests/views/OrderHistory.test.pas`
- Supports `--no-test` to skip test generation.

### 3. Create Service Unit: `bv g s <Name> [--delsafe] [--no-test]`
Creates a pure Object Pascal unit or DelSafe module in `src/services/` along with its unit test:
```bash
bv g s PaymentProcessor            # Creates src/services/uPaymentProcessor.pas + PaymentProcessor.test.pas
bv g s Billing --delsafe            # Creates src/services/Billing.dels + tests/services/Billing.test.dels
```
- Creates: `src/services/u<Name>.pas` (or `src/services/<Name>.dels` with `--delsafe`)
- Automatically generates: `tests/services/<Name>.test.pas` (or `<Name>.test.dels` with `--delsafe`)
- Pass `--no-test` (or `-nt`) to create only the service file without a test file.

### 4. Create Dedicated Test File (Smart Hierarchy Resolution): `bv g t <Name> [--delsafe]`
Creates test suites on demand with automatic directory resolution:
```bash
bv g t SimpleBadge
bv g t QuickCheck --delsafe
```
- **If `SimpleBadge.bv` is a component:** created in `tests/components/SimpleBadge.test.pas` mounting `'simple-badge'`.
- **If it is a view:** created in `tests/views/SimpleBadge.test.pas` mounting `'simple-badge-page'`.
- **If `uSimpleBadge.pas` exists in `src/services/`:** created in `tests/services/SimpleBadge.test.pas`.
- **If `SimpleBadge.dels` exists in `src/services/` (or `--delsafe` is passed):** created as `.test.dels` in `tests/services/`.
- **Otherwise:** created in `tests/services/SimpleBadge.test.pas` (or `.test.dels` with `--delsafe`).

### 5. List Elements: `bv list <c|v|s|store|fsm|t|lib>`
Lists registered files across the project:
- `bv list c`: Lists components in `src/components/`.
- `bv list v`: Lists views in `src/views/`.
- `bv list s`: Lists pure Pascal service units in `src/services/`.
- `bv list store`: Lists all BlaiseX store slices in `src/stores/`.
- `bv list fsm`: Lists all finite state machines in `src/machines/`.
- `bv list t`: Lists all test suites recursively across the 4 tiers of `ttests/`.
- `bv list lib`: Lists installed libraries in `lib/`.

### 6. Remove Elements: `bv remove <component|view|service|store|fsm|test> <Name>`
Safely purges the source file, generated Pascal units in `generated/`, and associated test files across subfolders:
```bash
bv remove component ProductCard     # or: bv remove c ProductCard
bv remove view OrderHistory         # or: bv remove v OrderHistory
bv remove service PaymentProcessor  # or: bv remove s PaymentProcessor
bv remove store Cart                # or: bv remove store Cart
bv remove fsm OrderFlow             # or: bv remove fsm OrderFlow
bv remove test SimpleBadge          # or: bv remove t SimpleBadge
```

### 9. Rename Elements: `bv rename <component|view|service|store|fsm|project> <OldName> [NewName]`
Intelligently refactors components, views, services, stores, state machines, or the entire project, updating source files, internal Pascal declarations, unit names, test suites, router configurations, and global registry entries:

```bash
# Rename a pure Pascal service and its unit tests:
bv rename service ShippingCalculator LogisticsEngine
# Shorthand:
bv rename s ShippingCalculator LogisticsEngine

# Rename a component and update HTML tag across tests:
bv rename component ProductCard ItemCard
# Shorthand:
bv rename c ProductCard ItemCard

# Rename a view and update app.bv router definition:
bv rename view OrderHistory MyOrders
# Shorthand:
bv rename v OrderHistory MyOrders

# Rename a BlaiseX store slice and associated tests:
bv rename store Cart ShoppingCart

# Rename a Finite State Machine and associated tests:
bv rename fsm OrderFlow CheckoutFlow

# Rename the entire project across package.json, src/app.bv, uAppVersion.pas, index.html, and registry:
bv rename project my-new-erp
# Shorthand:
bv rename p my-new-erp
```
* **Services**: Renames `src/services/u<Old>.pas` to `src/services/u<New>.pas`, updates `unit u<New>;`, refactors `T<New> = class`, method signatures, and updates `ttests/services/<New>.test.pas`.
* **Components**: Renames `src/components/<Old>.bv` to `src/components/<New>.bv`, updates associated test and tags (`<old-card>` -> `<new-card>`).
* **Views**: Renames `src/views/<Old>.bv` to `src/views/<New>.bv`, updates associated test and automatically updates route tags in `src/app.bv`.
* **Stores**: Renames `src/stores/u<Old>Store.pas` to `src/stores/u<New>Store.pas`, refactors `unit u<New>Store;`, updates `Init<New>Store` and `DefineStore('<new>', ...)`, and renames `ttests/stores/<New>Store.test.pas`.
* **FSMs**: Renames `src/machines/u<Old>Machine.pas` to `src/machines/u<New>Machine.pas`, refactors `unit u<New>Machine;`, updates `Create<New>Machine` and `TBVStateMachine.Create('<New>')`, and renames `ttests/machines/<New>Machine.test.pas`.
* **Projects**: Updates `package.json`, `src/uAppVersion.pas`, `src/app.bv` (`appTitle`), `public/index.html` (`<title>`), and the global project registry.

---

## 2. 🚀 Workspace & Project Cockpit (`bv enter`, `bv use`, `bv project`, `bv files`, `bv clear`)

BlaiseVue provides an interactive cockpit environment and global project registry for fast, error-free multi-project development without risk of modifying or deleting files in the wrong directory.

### 1. Enter Project Cockpit: `bv enter`
Opens the interactive cockpit shell locked to the current directory.
> [!IMPORTANT]
> **Safety Rule**: `bv enter` only executes if you are already inside a valid BlaiseVue project (`app.cfg`, `package.json`, `src/`). It refuses to run in arbitrary or non-project directories.

```bash
cd C:\Projects\my-erp
bv enter
```
**Output:**
```text
========================================================================
  [BlaiseVue Interactive Cockpit]
  Active Project: my-erp (C:\Projects\my-erp)
  Commands: new, remove, list, test, dev, build, project add, exit
========================================================================

[bv: my-erp] >
```

### 2. Register Current Project: `project add`
Inside the cockpit (or via `bv project add`), register the current project into the global registry (`~/.blaisevue/projects.json`):
```text
[bv: my-erp] > project add

  [SUCCESS] Project "my-erp" successfully registered in BlaiseVue registry!
  Path:    C:\Projects\my-erp
  Version: v1.0.0

  You can now enter this project from anywhere using:
    bv use my-erp
```

### 3. Jump to Registered Project from Anywhere: `bv use <project-name>`
From any terminal directory on the machine, jump directly into a registered project:
```bash
C:\Users\Developer> bv use my-erp
```
The CLI validates the project's existence on disk, switches directory, and opens the cockpit locked to `my-erp`:
```text
[bv: my-erp] > 
```

### 4. Project Registry Management (`bv project` / `project`)
Commands available both from the terminal and inside the interactive cockpit:
* **`project list` (or `bv project list`)**: Lists all registered projects with an active marker `(*)`:
  ```text
  Registered BlaiseVue Projects:
  ----------------------------------------------------------------------------
  * my-erp            v1.0.0    C:\Projects\my-erp
    customer-portal   v0.1.0    D:\Work\customer-portal
  ----------------------------------------------------------------------------
  Total: 2 project(s) registered (* active)
  ```
* **`project current` (or `bv project current`)**: Displays active project name, version, path, and disk health status.
* **`project remove <name>` (or `bv project remove <name>`)**: Unregisters a project from the registry (keeps project files completely intact).
* **`use <other-name>`**: Inside the cockpit, switch to another registered project on the fly without exiting the shell!

### 5. Project File Explorer: `bv files` (or `files`)
Inspect the structured tree of your BlaiseVue project with architectural role annotations and noise filtering:
```bash
bv files
# Or inside Cockpit:
[bv: my-app] > files
```
- **Architectural Role Annotations**: Automatically labels files by domain role (`[Root SFC App]`, `[Component]`, `[Route View]`, `[Domain Service]`, `[Test Suite]`, `[Lazarus Project Info]`, `[Docker Container]`, etc.).
- **Automatic Noise Filtering**: Prunes distracting build artifacts and vendor directories (`node_modules`, `.git`, `dist`, `generated`, `backup`, `units`, `.gradle`, etc.) to keep the output focused and fast.
- **Target Folder & Depth**: Pass any target folder (`bv files src` or `files tests`) or `--all` to view deep unpruned trees.
- **Universal Multiplatform**: Uses clean ASCII formatting (`+-- `, `\-- `, `|   `) immune to character encoding issues on Windows (CP1252/CP850), Linux, and macOS.

### 6. Terminal Clearing: `bv clear` (or `clear`)
Native cross-platform terminal screen clearer:
```bash
bv clear
# Or inside Cockpit:
[bv: my-app] > clear
```
- Within the Cockpit, it completely clears the console buffer and re-prints the clean Cockpit header banner.
- Implemented natively for Windows Console API (`cmd /c cls`) and POSIX ANSI VT100 sequence (`\033[2J\033[H\033[3J`) on Linux & macOS.

### 7. Hierarchical Project Root Resolution & Safety Guard
All platform scaffolding commands (`bv capacitor init`, `bv desktop init`, `bv mormot init`, `bv edge init`, `bv pwa init`) and generators (`bv g c`, `bv g v`, `bv g s`, `bv g t`, etc.) feature intelligent upward directory traversal:
- **Run from Anywhere Inside Project**: Execute commands at root or inside any nested directory (`src/`, `src/components/`, `ttests/services/`); the CLI traverses upwards to discover the project root (`app.cfg`, `package.json`, `src/app.bv`) and places generated files in the canonical root-relative paths (preventing duplicate nested paths like `src/src/...`).
- **Safety Guard**: If executed outside a BlaiseVue project (e.g. in arbitrary system folders or the Desktop), the CLI refuses to execute and creates zero files or directories.

### 8. Running Commands Inside the Cockpit
Within the interactive cockpit (`[bv: <project>] > `), run commands directly without repeating `bv`:
* `new s <Name> [--no-test]` — Scaffolds pure Pascal domain service and unit test.
* `new c <Name> [--no-test]` — Scaffolds `.bv` component and test.
* `new v <Name> [--no-test]` — Scaffolds `.bv` view and test.
* `remove <c|v|s|t> <Name>` — Safely deletes element and associated tests.
* `rename <c|v|s|p> <Old> [New]` — Intelligently refactors components, views, services, or project.
* `list <c|v|s|t|lib>` — Lists components, views, services, or tests.
* `files [path] [--all]` — Displays structured project files tree with architectural roles.
* `clear` — Clears terminal screen and refreshes clean Cockpit header.
* `test` — Runs full test suite (Pas2JS + Vitest).
* `dev` — Builds in debug mode & starts dev server with instant HMR.
* `build [--release]` — Compiles frontend distribution (debug or `--release` with hashes).
* `preview` — Starts local HTTP preview server for `dist/`.
* `check [file]` — Validates SFC templates with AST type-checker.
* `clean` — Purges `generated/` and `dist/`.
* `update` / `upgrade` — Surgically syncs project infrastructure and Lazarus IDE files (`.lpi` / `.lpr`) with latest framework features.
* `doctor` — Diagnoses development environment (Git, Lazarus, FPC, Pas2JS, Node.js).
* `self-update` — Synchronizes and recompiles BlaiseVue engine directly from GitHub.
* `pwa [init|status|remove]` — Manages PWA `manifest.json`, icons & `sw.js`.
* `mf [status|manifest]` — Inspects Module Federation `bv.mf.json` and `remoteEntry.js`.
* `edge [init|build|run|deploy|status|remove]` — Manages BlaiseEdge `wasm32-wasi` microservices.
* `channel [use <name>]` — Inspects or switches release channel (`stable` / `nightly` on `main`).
* `path [list|add|remove|available]` — Manages compiler search paths (-Fu) and official Pas2JS packages.
* `exit` / `quit` — Exits the cockpit and returns to regular shell.

> [!TIP]
> **Resilient Cockpit Shell (`Ctrl+C` Handling)**:  
> Inside the interactive cockpit (`[bv: my-app] >`), pressing `Ctrl + C` halts the currently running server or command (such as `dev` or `mormot run`) and immediately returns control to the `[bv: my-app] >` prompt without terminating your cockpit session. To quit the cockpit shell, use `exit` or `quit`.

### 9. Real-Time Autocompletion, History & Typo Self-Correction

The BlaiseVue Cockpit provides a developer-grade interactive shell with zero external dependencies (powered directly by the native Free Pascal executable across Windows, Linux, and macOS):

- **Real-Time `[TAB]` Autocompletion**:
  - Pressing `[TAB]` completes matching top-level commands inline (e.g. typing `mor` and pressing `[TAB]` automatically completes to `mormot `).
  - If multiple candidates match (e.g. `m` + `[TAB]`), it prints an aligned multi-column matrix of choices (`meta`, `mobile`, `mormot`), re-prints the prompt, and preserves what you have already typed.
  - Supports contextual subcommands after whitespace (e.g. `mormot r` + `[TAB]` completes to `mormot run `).

- **Session Command History (`↑` and `↓` Arrow Keys)**:
  - Automatically records commands entered during the session. Press `↑` to recall previous commands and `↓` to move forward in history.

- **Incomplete Command Guidance (`[HINT]`)**:
  - If you type a parent command without parameters (such as `mormot`, `mobile`, `desktop`, `g`, `theme`, `lib`, `path`) and press `[Enter]`, the Cockpit automatically prints a dedicated syntax and subcommands guide instead of an error:
  ```text
  [bv: my-app] > mormot

    [HINT] Available subcommands for 'mormot':
     run [--release] [--fresh]   Starts native mORMot 2 backend server (Port 8090)
     build [--release]          Compiles native server binary with Free Pascal
     crud <Model>               Scaffolds full-stack ORM model, REST API & DataGrid
     auth                       Scaffolds JWT authentication, login & route guards
     docs | swagger             Interactive OpenAPI 3.0 & Swagger UI explorer
     docker [--build]           Scaffolds sub-20MB Alpine micro-container
     rpc                        Scaffolds type-safe Pascal RPC client proxies
     status                     Queries running mORMot 2 health endpoint
     kill                       Terminates lingering server instances
     init                       Scaffolds mORMot 2 server structure in server/
     deploy [--zip]             Assembles standalone production bundle in deploy/
  ```

- **Fuzzy Typo Self-Correction (`Did you mean...?`)**:
  - Uses Levenshtein distance to detect mistyped commands and subcommands:
  ```text
  [bv: my-app] > mormt run

    [?] Unrecognized command: 'mormt'
     Did you mean: 'mormot'?
     Try: mormot run

  [bv: my-app] > mormot buid

    [?] Unrecognized subcommand: 'buid' for 'mormot'
     Did you mean: 'mormot build'?
  ```

---

## 3. ⚡ Development & Frontend Build (`bv dev`, `bv build`, `bv preview`, `bv ssg`, `bv wasm`, `bv check`, `bv clean`)

### 1. Core Development, Build & Live HMR Server

### 1. `bv dev` (Development Build & Server with Instant HMR)
Compiles Single File Components (`.bv`) in development mode and boots the integrated development server with live Hot Module Replacement:
- **Build & Serve**: Compiles all reactive templates (`BVDevTools` active) and launches the HMR development server on `http://localhost:8080`.
- **WebSocket Server**: Active at `ws://localhost:8081` to stream instant component updates.
- **File Watcher**: Monitors `src/` and `lib/` directories. On file save, re-transpiles only the affected `.bv` file and updates the browser in real time.
- **Cache Busting (`v=123...`)**: Injects timestamps into script and link tags in `index.html` to prevent stale browser caches.

### 2. `bv build` (Development / Lazarus Compilation)
Compiles Single File Components (`.bv`) in development/debug mode without launching the HTTP server:
- Ideal for Lazarus IDE (`Ctrl+F9`), watchers, linters, and CI verification.
- Injects diagnostic `BVDevTools` symbols and generates `dist/js/main.js`.

### 3. `bv build --release` (Optimized Production Build)
Generates the production-ready distribution in `dist/` (`-dPRODUCTION`):
- **Purge Artifacts**: Removes development scaffolding, `BVDevTools`, and debug hooks.
- **Tree-Shaking & Optimization**: Links only the required runtime units from Pas2JS RTL.
- **Static Assets & Hashing**: Bundles and hashes scripts (`main.<hash>.js`) for long-term caching.

### 4. `bv preview` (Production Preview Server)
Starts a local static HTTP server on `http://localhost:5000` to inspect the production build in `dist/`.

---

### 5. Static Site Generation & WebAssembly Acceleration
### 2. `bv wasm <info|benchmark>` (WebAssembly Acceleration)
Manages WebAssembly modules in the project and executes performance benchmarks comparing Pascal compiled directly to JavaScript versus Pascal executing natively inside WebAssembly (Wasm).

### 3. `bv run ssg` (Static Site Generation & Pre-rendering)
Pre-renders all registered application routes into static, SEO-friendly HTML files with zero-flicker reactive client-side hydration.

### `bv clean`
Performs a complete purge of the build workspace:
1. Purges the `generated/` directory.
2. Purges compiled scripts in `dist/js/` and styles in `dist/css/`.
3. Resets `dist/index.html` back to the template state.

---

## 4. 🐘 Backends (`bv mormot`, `bv zephyr`, External Tools)

Each backend uses an isolated project subdirectory so multiple backends can coexist cleanly in the same workspace:
- **mORMot 2**: `server-mormot/` (default port `8090`; legacy `server/` folders continue to work automatically)
- **Zephyr (DelSafe)**: `server-zephyr/` (default port `8091`)
- **Horse (via `blaise-horse` tool)**: `server-horse/` (default port `9000`)

### Synopse mORMot 2 (`bv mormot`)
Manages high-throughput native Pascal backend microservices and zero-configuration production deployment:
- **`bv mormot init`**: Scaffolds the Lazarus project structure (`.lpi`, `.lpr`, `ServerApp.pas`, `ServerModels.pas`) inside `server-mormot/`.
- **`bv mormot versions`**: Lists the active version in the current project, the immutable factory baseline (`vendor/mormot2`), and all cached user distributions in `~/.blaisevue/versions/mormot/` along with disk usage.
- **`bv mormot upgrade [--tag=<v>]`**: Queries the official Synopse repository and presents an interactive version picker (or downloads the specified git tag) into user storage (`~/.blaisevue/versions/mormot/<tag>`), keeping the factory bundled baseline 100% intact.
- **`bv mormot use <tag|bundled>`**: Configures the current project to bind to a specific user version or reverts to the factory baseline (`server-mormot/mormot.path`).
- **`bv mormot remove-version [tag] [-y]`**: Lists cached user versions and interactively prompts for selection to safely delete and reclaim disk space (protected factory baseline cannot be deleted).
- **`bv mormot build [--release]`**: Compiles the native backend executable with Free Pascal (`server-mormot/bin/server.exe`).
  - E.g.: `bv mormot build` (Debug mode with diagnostic symbols)
  - E.g.: `bv mormot build --release` (Maximum optimization `-O3`, stripped symbols, ~1.6 MB)
- **`bv mormot run [--release] [--port <port>]`**: Launches the native mORMot 2 server (defaults to port 8090, or reads `PORT` from `.env`) with static SPA hosting and REST API. Features **Intelligent Port Fallback**: if port 8090 is in use or locked by a Windows socket, it automatically detects it and binds to the next available port.
  - Pass `--release` to automatically compile the frontend in production mode (`bv build --release`) and start the native server in optimized release mode (`-O3 -Xs`).
- **`bv mormot kill`**: Forcibly terminates any running background `server.exe` instances and releases locked ports.
- **`bv mormot status [--port <port>]`**: Queries the running server health endpoint (`/api/status`). Fast 2-second timeout prevents terminal hangs.
- **`bv mormot deploy [--zip] [--port <port>]`**: Packages the complete standalone production bundle into `deploy/server-mormot/`:
  - Compiles frontend in production mode (`bv build --release`).
  - Compiles backend in release mode (`bv mormot build --release`).
  - Assembles `deploy/server-mormot/` with `server.exe`, `dist/`, `start.bat`, `start.sh`, and `README.txt`.
  - Optionally compresses everything into `deploy.zip` when `--zip` is passed.
  - **Zero Server Prerequisites**: No Node.js, npm, Free Pascal, or Lazarus required on the target server!

| mORMot Command | Subcommand / Flag | Action / Output |
|---|---|---|
| `bv mormot init` | - | Scaffolds native backend in `server-mormot/` |
| `bv mormot versions` | - | Lists active, bundled and cached user versions with disk usage |
| `bv mormot upgrade` | `[--tag=<v>]` | Interactively chooses and downloads mORMot 2 release to `~/.blaisevue/versions/` |
| `bv mormot use` | `<tag\|bundled>` | Switches active mORMot 2 version for current project |
| `bv mormot remove-version` | `[tag] [-y]` | Interactively selects and deletes a cached user version |
| `bv mormot build` | - | Compiles Debug server (`server-mormot/bin/server.exe`) |
| `bv mormot build` | `--release` | Compiles optimized Release server |
| `bv mormot run` | `[--release] [--fresh] [--port <p>]` | Starts server (debug/release) with port conflict fallback or `--fresh` auto-kill |
| `bv mormot kill` | `[--port <p>]` | Two-stage termination of `server.exe` and port release verification |
| `bv mormot status` | `[--port <p>]` | Queries `/api/status` health check (with 2s timeout) |
| `bv mormot deploy` | `[--port <p>]` | Creates standalone `deploy/server-mormot/` folder |
| `bv mormot deploy` | `--zip` | Creates standalone `deploy.zip` archive |
| `bv mormot remove` | `[-y\|--yes]` | Safely deletes `server-mormot/` directory and mORMot binaries |

See detailed documentation in **[37. Full-Stack Pascal with mORMot 2](37-mormot2-backend.md)**.

### Zephyr Native DelSafe Backend (`bv zephyr`)
Manages the native DelSafe HTTP/1.1 + WebSocket server (`vendor/zephyr`) in an isolated **`server-zephyr/`** directory on port **`8091`**:
- **`bv zephyr init`**: Creates `server-zephyr/zephyr_server.dels`, `server-zephyr/models.dels`, `server-zephyr/delsafe.json`, and `server-zephyr/.env` (`PORT=8091`).
- **`bv zephyr build [--target=c|pascal] [--release|--debug]`**: Compiles `server-zephyr/bin/zephyr_server[.exe]` via `delsafec`.
- **`bv zephyr run [--port <p>]`**: Auto-builds `dist/` if missing, compiles & launches Zephyr serving the static SPA (`../dist`), REST (`/api/health`, `/api/items`), and WebSocket (`/ws`), printing clickable URLs on startup.
- **`bv zephyr deploy [--zip] [--port <p>] [--out <dir>]`**: Packages `dist/` and the release binary into `deploy/server-zephyr/` (plus `deploy-zephyr.zip` when `--zip` is passed).
- **`bv zephyr status`**: Displays Zephyr SDK, `delsafec`, entry file, binary, and port info.
- **`bv zephyr remove [-y]`**: Removes `server-zephyr/`, `bin/server-zephyr/`, and `deploy/server-zephyr/`.

See detailed documentation in **[59. DelSafe Language Integration & Zephyr Native Backend](59-delsafe-integration-and-zephyr-backend.md)**.

### Alternative Backend: Horse Framework (via `blaise-horse` tool)
For projects preferring a lightweight microframework (Express.js-style in Pascal), BlaiseVue supports the co-official tool **`blaise-horse`**:
- Install from ecosystem: `bv tool install blaise-horse`.
- Isolated directory: `server-horse/` (preventing collision with `server-mormot/` and `server-zephyr/`).
- Dynamic CLI resolution: Once installed, `bv horse <cmd>` (or `bv tool run blaise-horse <cmd>`) is dynamically dispatched to the tool, or initialized at project creation via `bv create my-app --backend=horse`.
- Multi-version management: Supports `bv horse versions`, `bv horse upgrade`, `bv horse use <version>`, and `bv horse remove-version`.
- Clean removal: `bv horse remove -y` or `bv tool remove blaise-horse`.

---

## 5. 📱 Hybrid Mobile Platform (`bv capacitor` / `bv mobile` - Android & iOS via Capacitor)

Manages the complete mobile development lifecycle using Capacitor within a unified `mobile/` architecture:
- **`bv capacitor init [name] [id] [--version=<ver>]`**: Scaffolds the mobile directory structure inside `mobile/` (supports `--version=8` for v8 LTS, `--version=7`, `--version=latest`, or `--version=next`) (`mobile/android/`, `mobile/ios/`, `mobile/bin/android/`, `mobile/bin/ios/`, `mobile/README.md`) and configures `capacitor.config.json`. Both `[name]` and `[id]` are **optional** — if omitted, the CLI automatically uses `package.json`'s `name` (or folder name) and generates `com.blaisevue.<name>`. (Required once in clean `bv create` projects; `--demo` projects already include `mobile/`.)
- **`bv capacitor upgrade [--check] [--target=<ver>]`**: Upgrades Capacitor packages and runs native platform migration (`npx cap migrate`) with Universal Self-Healing for Android Gradle. If run without arguments, presents an interactive menu to choose target version. Use `--check` to audit available updates without modifying files.
- **`bv capacitor versions`**: Lists the active Capacitor version in the project (`package.json`) and any cached user SDK versions in `~/.blaisevue/versions/capacitor/`.
- **`bv capacitor remove-version [ver] [-y]`**: Interactively selects and removes a cached Capacitor version from `~/.blaisevue/versions/capacitor/` to free disk space.
- **`bv capacitor sync [android|ios|all]`**: Synchronizes the production build (`dist/`) with the selected native mobile platforms.
- **`bv capacitor remove [-y]`**: Safely removes the `mobile/` directory, `capacitor.config.json`, and mobile binaries.
- **`bv capacitor build [target] [--release]`**: Compiles ready-to-install native packages (`.apk` / `.aab` / `.ipa`).
  - E.g.: `bv capacitor build android` (Generates `mobile/bin/android/<App>-debug.apk` via Gradle `assembleDebug`)
  - E.g.: `bv capacitor build android --release` (Generates `mobile/bin/android/<App>-release.apk` optimized with R8/ProGuard)
  - E.g.: `bv capacitor build android --bundle` (Generates Google Play Android App Bundle `mobile/bin/android/<App>-release.aab` via Gradle `bundleRelease`)
  - E.g.: `bv capacitor build ios` (Prepares and synchronizes native Xcode project)
  - E.g.: `bv capacitor build all --release` (Compiles all mobile target platforms in release mode)
- **`bv capacitor emulator <list|start [name]|run [name]|kill>`**: Manages and launches Android Virtual Devices (AVD) directly from the command line.
  - E.g.: `bv capacitor emulator list` (Lists all installed AVDs from Android Studio)
  - E.g.: `bv capacitor emulator start` (Starts the emulator process in the background with `-no-snapshot-load`)
  - E.g.: `bv capacitor emulator kill` (Cleanly terminates all emulator and QEMU instances)
- **`bv capacitor run [target] [--emulator [name]] [--release] [--fresh] [--no-build]`**: Compiles, syncs, installs and launches the application on a connected device or emulator via ADB (`adb install -r` + `am start`).
  - **Combinable Flags**: You can combine flags in any order, e.g. `bv capacitor run android --emulator --release --fresh`.
    - `--emulator` (`-e`): Boots and deploys to the Android Virtual Device emulator instead of physical USB device.
    - `--release` (`-r`): Builds optimized Release APK (R8/ProGuard) before running.
    - `--fresh`: Kills any lingering/ghost emulator or QEMU processes and boots clean with `-no-snapshot-load`.
    - `--no-build`: Runs the existing APK without recompiling frontend or Gradle.
  - **Requires `bv capacitor init` on Clean Projects**: Clean `bv create my-app` projects do **not** include `mobile/` upfront (`--demo` projects do). Unlike `bv desktop run`, `bv capacitor run` and `bv capacitor build` do **not** auto-create `mobile/` — run `bv capacitor init` once first.
- **`bv capacitor open [target]`**: Opens the native IDE (`open android` for Android Studio, `open ios` for Xcode on macOS).
- **`bv mobile <...>`**: Fully supported as a transparent backward-compatible alias for all `bv capacitor` commands.

> [!NOTE]
> **BlaiseVue does NOT require Flutter.** The mobile toolchain only requires Node.js/npm, Android Studio (Android SDK, Build-Tools, and Platform-Tools `adb`), and Java JDK 17/21.

| Mobile Command (`bv capacitor` / `bv mobile`) | Platform | Build Mode | Output / Action |
|---|---|---|---|
| `bv capacitor init [name] [id] [--version=<v>]` | Universal | - | Scaffolds Capacitor with custom or latest version |
| `bv capacitor upgrade [--check]` | Universal | - | Upgrades Capacitor & migrates native Android/iOS structure |
| `bv capacitor versions` | Universal | - | Displays active project and cached Capacitor SDK versions |
| `bv capacitor remove-version [ver]` | Universal | - | Interactively deletes a cached user Capacitor version |
| `bv capacitor build android` | Android | Debug | `mobile/bin/android/<App>-debug.apk` |
| `bv capacitor build android --release` | Android | Release | `mobile/bin/android/<App>-release.apk` |
| `bv capacitor build android --bundle` | Android | Release (Bundle) | `mobile/bin/android/<App>-release.aab` |
| `bv capacitor emulator list` | Android | - | Lists installed AVD emulators |
| `bv capacitor emulator start` | Android | - | Boots emulator in background |
| `bv capacitor emulator kill` | Android | - | Terminates lingering emulator & QEMU processes |
| `bv capacitor run android` | Android | Debug | Installs & launches on USB-connected device |
| `bv capacitor run android --emulator [--release] [--fresh]` | Android | Debug / Release | Boots emulator, compiles & launches app (combine flags like `--release --fresh`) |
| `bv capacitor open android` | Android | - | Opens project in Android Studio |
| `bv capacitor open ios` | iOS | - | Opens project in Xcode (macOS) |

---

## 6. 🖥️ Multiplatform Desktop & Lazarus IDE (`bv desktop` / `bv lazarus` - WebUI & IDE Integration)

Manages native desktop applications with Free Pascal and WebUI, and synchronizes Lazarus IDE project integration:
- **`bv lazarus init`**: Scaffolds and synchronizes the root Lazarus project (`<project_name>.lpi` and `<project_name>.lpr`) for opening the reactive project directly inside Lazarus IDE with full component indexing and F9 live dev server execution.
- **`bv lazarus sync`**: Re-indexes all `.bv` components and Pascal units in the project tree inside `<project_name>.lpi`.
- **`bv desktop init [name]`**: Scaffolds the Lazarus project structure (`.lpi`, `.lpr`, `webui.pas`, `uDesktopBridge.pas`, `assets/`, `bin/`, `units/`, `README.md`) inside `desktop/`, and automatically ensures root Lazarus project files exist if missing. `[name]` is **optional** (defaults to the project folder name). Required before `bv desktop build` on clean projects (`--demo` projects already include `desktop/`).
- **`bv desktop sync`**: Synchronizes the production web build (`dist/`) into desktop application assets (`desktop/assets/`).
- **`bv desktop remove [-y]`**: Safely removes the `desktop/` directory and desktop binaries.
- **`bv desktop build [target] [--release]`**: Compiles native binaries for a specific platform (`windows`, `linux`, `macos`, or `all`). Defaults to the host OS if not specified (requires `desktop/` via `bv desktop init` or `--demo`).
  - E.g.: `bv desktop build windows` (Debug mode on Windows with active logging console)
  - E.g.: `bv desktop build linux --release` (Release mode for Linux in `desktop/bin/linux/`)
  - E.g.: `bv desktop build all --release` (Cross-compiles for all platforms in Release mode)
- **`bv desktop run [target] [--release]`**: Synchronizes assets, compiles, and launches the native desktop application. If no `.lpr` exists in `desktop/` yet, `bv desktop run` **automatically initializes `desktop/`** for you using the project folder name.
  - E.g.: `bv desktop run windows` (Launches on Windows with console window for live diagnostics)
  - E.g.: `bv desktop run windows --release` (Launches in pure GUI mode without console window for end users)

| Desktop Target / Mode | CLI Command | Lazarus IDE Mode | Window Behavior | Output Directory |
|---|---|---|---|---|
| **Debug (Windows)** | `bv desktop run windows` | `Debug` | GUI Window + Diagnostics Console | `desktop/bin/windows/` |
| **Release (Windows)** | `bv desktop run windows --release` | `Release` | GUI Window Only (No Console) | `desktop/bin/windows/` |
| **Debug (Linux)** | `bv desktop build linux` | `Debug` | Native ELF Binary with Logs | `desktop/bin/linux/` |
| **Release (Linux)** | `bv desktop build linux --release` | `Release` | Optimized Native ELF Binary | `desktop/bin/linux/` |
| **All Platforms** | `bv desktop build all --release` | - | Segregated Binaries for Win, Linux, Mac | `desktop/bin/<platform>/` |

See detailed documentation in **[36. Multiplatform Desktop & Lazarus IDE](36-desktop-webui.md)**.

---

## 7. 🧪 Testing & Docs (`bv test`, `bv test e2e`, `bv doc`, `bv studio`)

### 1. Unit & Integration Tests (`bv test`)
The `bv test` command compiles and executes both Object Pascal tests (`*.test.pas` via Pas2JS + Vitest) and native DelSafe tests (`*.test.dels` via `delsafec`):
```bash
bv test [filter] [--file <name>] [--no-cache|--fresh]
bv test --sdk [suite] [--file <name>] [--no-cache]    # Runs SDK-level suites (core, state, sfc, fullstack, platforms, security, zephyr, demo, all)
```
1. **Pre-flight Cleaning & Test Harness:** Cleans stale artifacts in `generated/tests/` while preserving incremental hash caches, and ensures `vitest.config.js`, `tests/setup.js`, and `rtl.js` exist in app or `--lib` workspaces.
2. **Recursive Discovery:** Finds `*.test.pas` and `*.test.dels` across `tests/components/`, `tests/views/`, and `tests/services/` (or SDK `tests/` when running `--sdk`).
3. **Component Transpilation:** Transpiles all `.bv` Single File Components (including `<style scoped>` selector isolation, `<script lang="delsafe">`, and `.dels` services) into `generated/`.
4. **Dual Test Execution:** Compiles `.test.pas` files to `generated/tests/*.test.js` for **Vitest** / JSDOM, and compiles `.test.dels` files via `delsafec --target=c` into `generated/tests/.cache/` for native execution (use `--file <name>` to run a single test file or `--no-cache` to bypass incremental caches).

For continuous test-driven development:
```bash
bv test --watch
```

### 2. End-to-End & Security Tests (`bv test e2e`, `bv test security`)
Runs headless browser End-to-End integration test suite across application views and workflows:
```bash
bv test e2e
```

Audits any BlaiseVue application's frontend `.bv`/`.pas`, backend (`server-mormot/` or `server-zephyr/`), static `dist/`, secrets hygiene, npm dependencies, and live built endpoints:
```bash
bv test security           # Runs tests/security/*.test.* (if present) + SAST, dependency & live server probes
bv test security --init    # Scaffolds tests/security/app_security.test.pas baseline + runs full audit
bv test security --strict  # Also treats security warnings (e.g., wildcard CORS) as failing CI checks
```

### 3. Component Documentation & Playground (`bv doc [--serve]`)
Parses the AST of all `.bv` components across the project, extracting props, slots, events, and Pascal docstrings, and generates an interactive component documentation website at `dist/docs/index.html`:
```bash
bv doc          # Generates documentation in dist/docs/
bv doc --serve  # Generates and starts dedicated HTTP preview server
```

### 4. BlaiseVue Studio Dashboard (`bv studio`)
Launches the visual developer cockpit and live telemetry hub on `http://localhost:9000`:
```bash
bv studio
```
See detailed documentation in **[40. BlaiseVue Studio Dashboard](40-blaise-studio.md)**.
---

## 8. 📦 Package, Theme & Tool Management (`bv repo`, `bv lib`, `bv theme`, `bv tool`)

BlaiseVue features a modern, multi-tier package and tool manager designed for zero-conflict SDK updates, SemVer version pinning, global offline caching, and decentralized repositories:

### 1. Package Repositories (`bv repo`)
Manages upstream catalog sources and multi-package ecosystem repositories configured in `~/.blaisevue/repos.json`:

```bash
# List all registered repositories (* denotes default active catalog):
bv repo list

# Register an external community or private repository:
bv repo add community https://github.com/my-org/my-blaise-packages

# Set default primary repository for package resolution:
bv repo default community

# Remove a registered repository:
bv repo remove community

# Synchronize and cache ecosystem catalog metadata locally:
bv repo sync

# Search packages across all registered repositories:
bv repo search chart
```

### 2. Package Installation & Resolution (`bv lib install`)
Installs packages using a 4-tier resolution strategy:
1. **Local Project (`/lib/<pkg>`)**: Reuses project-installed libraries if the requested version matches.
2. **User Global Cache (`~/.blaisevue/packages/<pkg>`)**: Instant offline installation in milliseconds when cached.
3. **Core Framework (`packages/core/<pkg>`)**: Shielded built-in libraries (`blaise-ui`, `blaise-themes`, `blaise-icons`, `blaise-charts`, `blaise-reports`, `blaise-studio`).
4. **Remote Ecosystem (GitHub Releases)**: Automatically downloads versioned `.zip` release assets, updates global cache, and installs into the project.

```bash
# Install latest version of an ecosystem package into project /lib:
bv lib install test

# Install a specific pinned version:
bv lib install test@1.0.0

# Install from a specific repository (<repo>:<package>[@version]):
bv lib install official:test@1.1.0
bv lib install myrepo:my-widget

# Install directly into user global cache (~/.blaisevue/packages/):
bv lib install test --global # (or alias: -g)

# Install official core packages (supports short aliases, full names, or @blaise-* namespaces):
bv lib install themes    # (or: blaise-themes, @blaise-themes) -> lib/themes/
bv lib install ui        # (or: blaise-ui, @blaise-ui)         -> lib/blaise-ui/
bv lib install icons     # (or: blaise-icons, @blaise-icons)   -> lib/icons/
bv lib install charts    # (or: blaise-charts, @blaise-charts) -> lib/blaise-charts/
bv lib install reports   # (or: blaise-reports, @blaise-reports) -> lib/blaise-reports/
bv lib install mobile    # (or: blaise-ui-mobile, @blaise-ui-mobile) -> lib/blaise-ui-mobile/
bv lib install studio    # (or: blaise-studio, @blaise-studio) -> lib/blaise-studio/

# Install from arbitrary URL or local .zip archive:
bv lib install https://example.com/vendor-package.zip
```

### 3. Inspection & Updates (`bv lib outdated` & `bv lib update`)
Inspects SemVer discrepancies and upgrades packages seamlessly:

```bash
# Inspect outdated packages comparing local versions against remote ecosystem:
bv lib outdated

# Inspect user global cache for outdated packages:
bv lib outdated --global

# Upgrade all installed packages to latest versions:
bv lib update

# Upgrade a specific package:
bv lib update test

# Verify installed packages against bv.lock / registry/index.json SHA-256 digests:
bv lib audit
bv lib audit --global
```
`bv lib audit` recomputes canonical LF-normalized directory SHA-256 checksums across installed packages (reporting `[CORE OK]` / `[CORE OUTDATED]` for official core packages in `lib/`), flags `[TAMPERED]` or `[UNTRACKED]` entries, and exits non-zero if any tampering is detected.

### 4. Removal & Listing (`bv lib remove` & `bv lib list`)
```bash
# List installed libraries in current project /lib:
bv lib list

# List packages in user global cache:
bv lib list --global

# Safely remove a package from project /lib (runs setup.pas cleanup if present):
bv lib remove test

# Remove a package from user global cache:
bv lib remove test --global
```

- **Enterprise Theme Manager & Build-Time Optimizer (`bv theme`)**:
  - `bv theme [list]`: Displays active project themes configured in `package.json`, the current default theme, and all catalog themes provided by `@blaise-themes`.
  - `bv theme add <name>`: Registers a theme into the `"themes"` array in `package.json`. When building (`bv build`), only configured themes are bundled, reducing CSS payload by ~90% (from ~2.0 MB down to ~220 KB per theme).
  - `bv theme remove <name>`: Removes a theme from the `"themes"` whitelist in `package.json`.
  - `bv theme use <name>`: Sets the default active theme in `package.json` (`"theme": "<name>"`) and synchronizes `<link id="bv-theme" rel="stylesheet" href="lib/themes/<name>.min.css">` in `public/index.html`.
  - `bv theme reset`: Resets theme filtering in `package.json` to compatibility mode, causing `bv build` to bundle all available themes.
  - *Safety Guard*: Requires `@blaise-themes` (installed via `bv lib install @blaise-themes`). If missing, provides immediate installation guidance.
- **Auto-Autoload**: Any `.bv` files within `lib/` (or subdirectories) are automatically registered as global components.
- **Auto-Asset Injection**: Non-theme `.css` and `.js` files found in `lib/` are automatically injected into `dist/index.html`.
- **Interactive Library Setup (`bv s <name>`)**: Triggers an interactive installation and configuration menu for modular libraries following the **[setup.pas standard](18-external-libraries.md)**.

---

### 4. `bv tool <list|search|info|install|run|outdated|update|remove|pack|init>` (Developer Tool Manager)
Manages built-in framework developer tools (`packages/tools/`), co-official ecosystem tools, and third-party user extensions (`~/.blaisevue/tools/`):

#### Tool Classification & Origin
- **`[Built-in]`**: Native tools pre-bundled in `packages/tools/` (`blaise-vscode`, `blaise-lazarus`, `blaise-devtools`). These are protected core framework tools and cannot be accidentally uninstalled.
- **`[Co-Official]`**: Official ecosystem tools curated by the BlaiseVue team with official prefix (`blaise-*`). Hosted on the ecosystem registry and installed cleanly into the user global directory (`~/.blaisevue/tools/`), keeping the base framework download lightweight.
- **`[Third-Party]`**: Community-developed developer tools installed in `~/.blaisevue/tools/` from ecosystem registries, local archives, or remote URLs.

#### Subcommands
- **`bv tool list`**: Displays a formatted table of all installed tools across both built-in and user directories, showing name, category, version, classification, and runtime status.
- **`bv tool search [term]`**: Searches synchronized ecosystem catalogs (`*-registry.json` from Registry `v1.0` `registry/index.json`, with transparent `*-ecosystem.json` fallback) for available tools matching a keyword or category.
- **`bv tool info <name>`**: Displays a comprehensive technical card for a tool (installed version, latest ecosystem version, classification, repository, directory path, author, homepage, and configured lifecycle scripts).
- **`bv tool install [<repo>:]<name[@version]>`**: Resolves the tool in registered ecosystem repositories supporting exact and flexible SemVer ranges (`^1.0.0`, `~1.2.0`, `latest`, `*`), verifies integrity via canonical SHA-256, extracts it into `~/.blaisevue/tools/<name>/`, records it in `~/.blaisevue/bv.lock`, and executes its `install` script. For built-in tools, it runs the official IDE setup hook.
- **`bv tool install <url|archive.zip>`**: Directly installs a tool package from a local `.zip` file or download URL into `~/.blaisevue/tools/<name>/`.
- **`bv tool audit`**: Verifies all user tools in `~/.blaisevue/tools/` against canonical LF-normalized SHA-256 checksums in `~/.blaisevue/bv.lock` / `registry/index.json`, exiting non-zero if any tool is `[TAMPERED]`.
- **`bv tool run <name> [args...]`** (or `bv tool exec`): Directly invokes an installed developer tool CLI, binary, or entry script (`bin` / `exec` / `main` in `tool.json`, native `.exe`, `run.py`, `run.pas`, or `cli.js`), seamlessly forwarding arguments.
- **`bv tool outdated`**: Inspects all installed tools against registered ecosystem catalogs, reporting which tools have newer versions available.
- **`bv tool update [<name>]`**: Updates a specific user tool (or all user tools in `~/.blaisevue/tools/`) to the latest version found in the ecosystem.
- **`bv tool remove <name>`**: Executes the tool's uninstallation script (`remove.py`/`remove.pas`) and cleanly removes the directory from `~/.blaisevue/tools/`.
- **`bv tool pack [dir]`**: Compiles and packages a tool directory into a distributable release archive (`dist/<name>-<version>.zip`) with an accompanying `.sha256` checksum file.
- **`bv tool init <name> [--local]`**: Scaffolds a new tool project with `tool.json`, `README.md`, entry executable (`run.py`), and lifecycle hooks (`status.py`, `install.py`, `update.py`, `remove.py`) ready for development.

#### 🚀 Direct Execution via Dynamic Tool Resolution (Cargo/Git Pattern)
In addition to `bv tool run <name> [args]`, BlaiseVue dynamically resolves installed developer tools when their name or alias is typed directly as a top-level command:
```bash
# If blaise-horse is installed in ~/.blaisevue/tools/:
bv horse init              # Dynamically resolves and invokes blaise-horse
bv horse run

# Or invoke by full tool name:
bv blaise-horse status
```
This guarantees that the core framework CLI (`bv.pas`) remains 100% clean and unpolluted by external tools, while developers enjoy short, ergonomic commands. If a tool is not installed, the command is treated as unknown.

#### Folder Structure of a Tool Package
Both libraries and tools can include documentation (`doc/`) and runnable examples (`examples/`):
```
my-tool/
├── tool.json          # Manifest with name, version, category, bin, and scripts
├── README.md          # Tool documentation and usage guide
├── run.py             # Main CLI entry script (invoked via "bv tool run my-tool")
├── doc/               # Extended architecture and technical manuals
├── examples/          # Sample configurations, scripts, and demo code
├── status.py          # Status reporting hook
├── install.py         # Installation hook
├── update.py          # Update hook
└── remove.py          # Cleanup hook
```

See detailed documentation in **[57. Developer Tools & Dynamic CLI Extension (bv tool)](57-developer-tools-ecosystem.md)**.

---

## 9. ⚙️ Project Configuration & Search Paths (`bv license`, `bv meta`, `bv path`, `bv reset`)

### 1. Compiler Search Paths & Legacy Pascal Migration (`bv path`)
Manages Pas2JS compiler search paths (`-Fu`) in `app.cfg`, linking official built-in Pas2JS packages and mapping legacy Lazarus/Delphi codebases:
- **`bv path [list]`**: Displays all active search paths grouped by category (Core Framework, Official Pas2JS Packages, and Custom/Legacy Search Paths).
- **`bv path add <dir | pas2js:<package>>`**: Appends a new search path (`-Fu`) to `app.cfg` with automatic path normalization and duplicate prevention.
  - E.g.: `bv path add pas2js:chartjs` (Links official Chart.js bindings)
  - E.g.: `bv path add ../legacy/business_logic` (Imports legacy Lazarus/Delphi units)
- **`bv path remove <target>`**: Safely removes a search path from `app.cfg`.
- **`bv path available`**: Discovers and catalogs all 30+ pre-bundled Pas2JS packages (`vendor/pas2js/.../packages`) with real-time `[active]` status markers.
- **`bv path toolchains`**: Lists resolved paths, active overrides, and environment variables for external host toolchains `fpc`, `lazarus`, `delsafec`, and `wasm32` (works inside or outside a project). *(Pas2JS and mORMot 2 are bundled and managed via `bv pas2js` and `bv mormot`.)*
- **`bv path set <tool> <path> [--global|-g]`**: Configures a custom compiler/IDE installation path (validates the target executable or root folder) in project `blaisevue.json` or globally in `~/.blaisevue/toolchains.json`.
- **`bv path unset <tool> [--global|-g]`**: Removes a configured toolchain override so BlaiseVue returns to auto-detection.
- **`bv path get <tool>`**: Prints the resolved effective path of a single toolchain (script-friendly).
- **Declarative JSON paths**: Projects can also declare extra directories via `"paths": { "pascal": [...], "delsafe": [...] }` in `blaisevue.json` or under `"blaisevue"` in `package.json`, injected automatically across `bv build`, `bv build --release`, `bv dev`, `bv test`, and displayed in `bv path`.

| Path Command | Arguments | Action / Output |
|---|---|---|
| `bv path` | `[list]` | Lists active compiler search paths in `app.cfg` and toolchain overrides |
| `bv path add` | `<dir | pas2js:p>` | Appends `-Fu<path>` with duplicate check & relative paths |
| `bv path remove` | `<target>` | Deletes matching search path from `app.cfg` |
| `bv path available`| - | Catalogs 30+ official Pas2JS packages with `[active]` tags |
| `bv path toolchains`| - | Shows resolved paths & sources for `fpc`, `lazarus`, `delsafec`, `wasm32` |
| `bv path set` | `<tool> <path> [--global]` | Saves validated custom toolchain path in `blaisevue.json` or `~/.blaisevue/toolchains.json` |
| `bv path unset` | `<tool> [--global]` | Removes a custom toolchain override |
| `bv path get` | `<tool>` | Prints the resolved effective path for a toolchain |

See detailed documentation in **[53. Compiler Search Paths & Legacy Pascal Migration (bv path)](53-compiler-search-paths-and-legacy-migration.md)**.

---

### 2. Project Licensing (`bv license`)
Manages project licenses across standards: MIT, Apache-2.0, LGPL-3.0, GPL-3.0, BSD-3-Clause, Commercial, or None.
```bash
bv license list            # Lists available license templates
bv license show            # Displays active license in LICENSE file
bv license set mit         # Applies MIT license with current author and year
```

### 3. Project Metadata & SemVer Synchronization (`bv meta`)
Inspects or updates project versioning across monorepo and synchronizes `src/uAppVersion.pas`:
```bash
bv meta show               # Displays name, version, author, and description
bv meta bump patch         # Bumps patch version (e.g. 1.0.0 -> 1.0.1)
bv meta bump minor         # Bumps minor version (e.g. 1.0.0 -> 1.1.0)
bv meta bump major         # Bumps major version (e.g. 1.0.0 -> 2.0.0)
bv meta sync               # Synchronizes SemVer into src/uAppVersion.pas
```

### 4. Project Clean Slate Reset (`bv reset`)
Resets a project to a pristine clean state, sanitizing mobile configurations, removing stale artifacts, and safeguarding against template bleed:
```bash
bv reset                   # Interactive clean slate reset
bv reset --bare            # Resets to ultra-minimal starter
bv reset --force           # Resets non-interactively without prompt
```

---

## 10. ⚡ Pas2JS Compiler Multi-Version Manager (`bv pas2js` / `bv compiler`)

BlaiseVue projects compile Pascal Single-File Components (`.bv`) into high-performance JavaScript via the native **Pas2JS** compiler. BlaiseVue includes an immutable factory baseline in `vendor/pas2js` (protected from deletion), and allows developers to download, manage, and switch between multiple compiler versions:

- **`bv pas2js versions`** (alias: `bv compiler versions`):
  Lists the active compiler for the current project (from `.pas2js-version` or system default), the immutable bundled baseline (`vendor/pas2js`), and all user-installed compilers in `~/.blaisevue/versions/pas2js/` with disk sizes and executable paths.
- **`bv pas2js upgrade [--version=<ver>]`**:
  Dynamically queries the official Free Pascal GitLab repository (`https://gitlab.com/freepascal.org/fpc/pas2js.git`) and presents an interactive menu to download and build compiler distributions into `~/.blaisevue/versions/pas2js/<version>/`:
  - Official stable releases (e.g., `3.2.0`, `3.0.1`, `2.2.0`).
  - Active development builds (`3.4.0` from GitLab `main`).
  - Custom Git tags or commit hashes.
- **`bv pas2js use <version|bundled>`**:
  Binds the current project to a specific compiler version by creating or updating `.pas2js-version` in the project root. Pass `bundled` to revert to the factory-protected baseline.
- **`bv pas2js remove-version [ver] [-y]`**:
  Interactively selects and safely deletes a cached compiler version from `~/.blaisevue/versions/pas2js/` to free disk space. The bundled factory baseline in `vendor/pas2js` is protected and cannot be deleted.

| Pas2JS Command | Flags / Arguments | Description / Action |
|---|---|---|
| `bv pas2js versions` | - | Displays active compiler, binary paths, system RTL units and disk usage |
| `bv pas2js upgrade` | `[--version=<ver>]` | Interactively selects and installs a Pas2JS compiler distribution |
| `bv pas2js use` | `<version\|bundled>` | Switches active Pas2JS compiler for the current project (`.pas2js-version`) |
| `bv pas2js remove-version` | `[version] [-y]` | Interactively selects and deletes a cached compiler version |

See detailed documentation in **[56. Multi-Version SDK & Compiler Management](56-multi-version-sdk-management.md)**.

---

## 11. 🌐 Centralized SDK & Multi-Version Dashboard (`bv versions`, `bv framework`)

BlaiseVue features unified, cross-module SDK version management across the BlaiseVue framework itself, Capacitor, mORMot 2, Pas2JS, and Horse:

- **`bv versions`** (or `bv sdk`):
  Prints a consolidated bird's-eye dashboard summarizing active project dependencies, protected baselines, and all user-cached SDK distributions in `~/.blaisevue/versions/` with disk footprint and absolute paths.
- **`bv versions clean`** (or `bv versions remove` / `bv versions prune`):
  Launches an interactive cross-module disk cleanup wizard. Scans and lists all cached user versions across modules with numbers `[1-N]` and `[A]` (Purge All), prompting for safe confirmation to reclaim disk space. Protected baselines (`active channel`, `vendor/pas2js`, `vendor/mormot2`) are never deleted.
- **`bv framework versions`** (alias: `bv fw versions`):
  Lists the active project framework version (from `.blaisevue-version` or global `channel`), host SDK location, and all locally compiled framework versions in `~/.blaisevue/versions/blaisevue/`.
- **`bv framework upgrade [--version=<ver>]`**:
  Queries GitHub tags via `git ls-remote --tags --refs`, performs a lean sparse checkout (reusing `vendor/pas2js` and `vendor/mormot2` from the host SDK), and compiles `bin/bv.pas` locally with Free Pascal.
- **`bv framework use <ver|channel>`**:
  Pins a project to a cached BlaiseVue version via `.blaisevue-version` (with transparent auto-delegation), or pass `channel` to follow your active global Git branch again.
- **`bv framework remove-version [ver] [-y]`**:
  Safely removes a cached BlaiseVue version from `~/.blaisevue/versions/blaisevue/`.

| Versions & Framework Command | Flags / Arguments | Description / Action |
|---|---|---|
| `bv versions` | - | Displays active project dependencies, baselines & cached user SDKs |
| `bv versions clean` | - | Interactive cross-module cleanup wizard to delete user-installed SDKs |
| `bv framework versions` | - | Lists active channel and cached BlaiseVue framework distributions |
| `bv framework upgrade` | `[--version=<ver>]` | Clones GitHub tag sparsely and compiles BlaiseVue CLI locally via FPC |
| `bv framework use` | `<ver\|channel>` | Pins BlaiseVue version in `.blaisevue-version` or tracks global channel |
| `bv framework remove-version` | `[ver] [-y]` | Removes a cached BlaiseVue distribution from user storage |

See detailed documentation in **[56. Multi-Version SDK & Compiler Management](56-multi-version-sdk-management.md)**.

---

## 12. 🧹 Framework Diagnostics & Maintenance (`bv doctor`, `bv self-update`, `bv channel`, `bv update`)

### `bv update` (alias: `bv upgrade`)
Surgically and non-destructively updates an existing BlaiseVue project with the latest framework runtime improvements, signal handlers, port conflict mitigation, `.env` support, runtime scripts, RTL assets, and **Lazarus IDE project files (`.lpi` / `.lpr` and `server/server.lpi`)**.

```bash
# Preview what would be updated without touching any files
bv update --dry-run

# Run the live update
bv update

# Available options
bv update --server     # Update only backend infrastructure (server.lpr, server.lpi, binary)
bv update --frontend   # Update only frontend & Lazarus IDE infrastructure (package.json, rtl.js, .lpi/.lpr)
bv update --force      # Force rebuild and re-patching even if up to date
bv update --no-backup  # Skip creating automatic backup snapshot
```

> [!IMPORTANT]
> **Zero-Risk Non-Destructive Guarantee**:  
> `bv update` **NEVER** deletes, overwrites, or modifies custom user directories or files (such as `server/kernel/`, `server/packages/`, `server/models/`, `server/controllers/`, `src/`, etc.). It only updates framework glue files (`server/server.lpr`, `server/server.lpi`, `<project>.lpi`, `<project>.lpr`, `package.json` scripts, `dist/js/rtl.js`).  
> Furthermore, an automatic snapshot is preserved in `.bv_backup/update_<timestamp>/` prior to modifying any file.

---

### `bv doctor`
Diagnoses your system environment and active project workspace, verifying that essential tools, bundled assets, and project-pinned SDK versions are correctly configured and accessible.

```bash
bv doctor
```

**What it verifies:**
1. **Core Framework Tooling**: Git CLI, Free Pascal (FPC), InstantFPC, Lazarus IDE, Pas2JS (bundled baseline), and Synopse mORMot 2 (bundled baseline).
2. **Ecosystem & Testing**: Python 3 (tool packaging), Node.js & npm (HMR & Vitest), Docker CLI (micro-containers), and active developer tools.
3. **Mobile & Cross-Platform**: Java Runtime (JDK 17/21 LTS), Android SDK (`ANDROID_HOME`), ADB, Android Emulator & AVDs, and Capacitor CLI.
4. **Active Project Alignment (when executed inside a BlaiseVue project)**:
   - **Pas2JS Compiler**: Audits `.pas2js-version`. If a pinned version is not installed in `~/.blaisevue/versions/pas2js/`, alerts the developer and indicates that the safe factory fallback baseline (`vendor/pas2js`) is active.
   - **mORMot 2 Framework**: Audits `server/mormot.path` / `.mormot-version`. If a custom version is missing from `~/.blaisevue/versions/mormot/`, falls back gracefully to `vendor/mormot2`.
   - **Capacitor Mobile**: Checks whether `@capacitor/core` declared in `package.json` is physically installed in `node_modules/@capacitor/core`.
   - **Horse Backend**: Checks if `server-horse/` is configured and verifies that the `blaise-horse` tool is installed.
   - **Project Dependency Notice**: Generates an actionable summary banner listing exact commands (e.g. `bv pas2js upgrade --version=<v>`, `npm install`) to align all project dependencies.

---

### `bv self-update` (alias: `bv upgrade-cli`)
Syncs and recompiles your active global channel (`stable` or `nightly` on `main`) directly from GitHub via Git or binary release downloads.

```bash
# Synchronize and update framework on current channel:
bv self-update

# Check for remote updates without downloading:
bv self-update --check

# Switch to rolling nightly channel:
bv self-update --channel=nightly

# Switch back to official stable release channel:
bv self-update --channel=stable
```

**How it works under the hood:**
* Executes `git fetch origin`.
* Compares and lists modified files on GitHub with `git diff --name-only`.
* Performs `git pull`, transferring only the delta of changed files (a few KBs).
* If CLI source code (`bin/bv.pas`) was updated or branch was switched, automatically recompiles the binary:
  * **On Windows**: Recompiles `bin/bv.exe` (safely replacing the running binary).
  * **On Linux / macOS**: Recompiles `bin/bv` and applies executable permissions `chmod +x bin/bv`.

---

### `bv channel` (Global Release Channel Manager)
Inspects your global framework configuration and switches between official releases (`stable`) and rolling pre-releases (`nightly`, tracking `main`; legacy `main`/`develop` aliases remain supported).

```bash
# Display active channel, current commit, and repository status:
bv channel

# Switch to rolling nightly channel (latest main improvements):
bv channel use nightly

# Switch back to official stable release channel:
bv channel use stable
```

---

### PWA, Module Federation & Serverless Edge Commands

#### `bv pwa <init|status|remove>`
Scaffolds and manages Progressive Web App support (`public/manifest.json`, synthesized PNG icons `192x192` & `512x512`, `public/sw.js` with Background Sync for `TBVDataSet`), and stamps `dist/sw.js` automatically during `bv build` / `bv build --release`. See [Chapter 60](60-pwa-and-offline-sync.md).

#### `bv create <app> --mf-host | --mf-remote` & `bv mf <status|manifest>`
Scaffolds Federated Host shells (`--mf-host`) or standalone Remote micro-frontends (`--mf-remote` with `bv.mf.json`, federated BlaiseX store slices, and `dist/remoteEntry.js` Shared-Kernel Proxy compilation during builds). See [Chapter 61](61-micro-frontends-module-federation.md).

#### `bv edge <init|build|run|deploy|status|remove>`
Scaffolds, compiles (`wasm32-wasi` via `ppcrosswasm32` or automatic native FPC fallback), runs locally behind `bin/edge-server.js` (`node:wasi`, default port `8787`), and prepares Cloudflare Workers / Fastly Compute deployments for BlaiseEdge microservices. See [Chapter 62](62-serverless-edge-blaiseedge.md).

#### Automatic Runtime Tree-Shaking (`AppendRequiredCoreUnits`)
During SFC compilation, `bv build` scans component and app scripts and links optional core units (`BVPwa`, `BVFederation`, `BVEdge`, `BVDataSet`, `BVRpc`, `BVStore`, `BVFSM`, `BVWasm`, `BVMobile`, `BVDesktop`, `BVClient`, `BVAuth`, `BlaiseIonic`, `BVPascalDX`, etc.) **only when referenced**, keeping clean `--release` starter apps at ~`169.5 KB` raw (~`31.2 KB` gzip).

---

### `bv rollback` (alias: `bv revert-cli`)
Restores the previous working CLI binary from the automated backup (`bv.bak` / `bv.bak.exe`). 

```bash
bv rollback
```

**Zero-Downtime Atomic Compilation Guarantee:**
* **Isolated Temporary Build (`bv_new`)**: Whenever `bv self-update` or `bv channel use` recompiles the engine, Free Pascal outputs to a temporary staged binary (`bv_new` / `bv_new.exe`). The active binary is **never touched** during compilation.
* **Failure Safety**: If a compilation error occurs (e.g., broken syntax or platform-specific discrepancy), the existing binary remains 100% intact, the partial build is discarded, and the CLI remains operational.
* **Persistent Backup**: Upon successful compilation, the prior working binary is preserved at `bin/bv.bak` (`bin/bv.bak.exe` on Windows) before atomic promotion.
* **Self-Healing Wrapper**: On Linux/macOS, the global entry point automatically restores from `bv.bak` or recompiles if the primary binary is ever deleted.

---

## ⚡ CLI Performance Benchmark

Written 100% in **Native Object Pascal (FreePascal)**, the `bv.exe` CLI transpiles and orchestrates SFC components up to **50x faster** than Node.js-based alternatives, delivering instant feedback on enterprise codebases. 🛡️✨🏆
