# 2. Installation & Environment Setup

BlaiseVue is engineered to be as frictionless as possible. The core transpiler (`pas2js`) and full-stack backend libraries (`mORMot 2`) come **pre-bundled** inside the SDK, meaning you only need a minimal set of standard developer tools to get started.

---

## 📋 Prerequisites

Before installing BlaiseVue, ensure the following core tools are installed on your machine:

1. **Git CLI (v2.30+)** *(Required)*:
   - Mandatory for cloning the repository, downloading selective delta updates from GitHub via `bv self-update`, and managing framework branches (`main` vs `develop`) via `bv channel`.
   - Download: [https://git-scm.com](https://git-scm.com) (ensure `git` is added to your system `PATH`).

2. **Lazarus IDE / Free Pascal Compiler (FPC 3.2.2+)** *(Optional for SPA binary installs; Required for mORMot 2, Desktop & `--from-source`)*:
   - The primary compiler and IDE for Object Pascal development.
   - Required to compile native **mORMot 2** backend servers (`server-mormot/`), native desktop applications (`desktop/`), or the BlaiseVue CLI from source (`build.ps1` / `build.sh`). Standard SPAs can use the 1-line binary installer without installing FPC.
   - Download: [https://www.lazarus-ide.org](https://www.lazarus-ide.org) or [https://www.freepascal.org](https://www.freepascal.org).

3. **Node.js (v22+ LTS) & npm** *(Required — Core Integration)*:
   - Required by BlaiseVue's bidirectional **npm integration** (`bv npm install`, `bv npm build`, `bv install`) to install JS/TS and hybrid Pascal/DelSafe packages into `node_modules/` and generate `.d.ts` bindings.
   - Powers the development server with live Hot Module Replacement (HMR) on port `8080` & WebSocket `8081` (`bv dev`).
   - Serves local production previews (`bv preview`) and interactive component documentation (`bv doc --serve`).
   - Runs the automated test suite (`bv test` via Vitest 3).
   - Manages mobile dependencies and synchronization (`bv capacitor init`, `bv capacitor sync`, alias `bv mobile`). *Note on Capacitor support:* Ionic does not publish a separate LTS channel — it supports the current major (**Capacitor 8**, requiring **Node.js 22+**) and critical fixes on the previous major (**Capacitor 7**). Use `--version=` on `bv capacitor init` or `bv capacitor upgrade` if you need to pin a specific release.
   - Download: [https://nodejs.org](https://nodejs.org) (active LTS **`v22 LTS`** or **`v24 LTS`** recommended; both `node` and `npm` must be on your system `PATH`).

4. **Python (v3.8+)** *(Recommended for Developer Tool Packages)*:
   - Recommended for executing cross-platform lifecycle scripts (`install.py`, `remove.py`, `status.py`, `pack.py`) for built-in and user-created development tools (`bv tool`).
   - Powers developer tools like `blaise-vscode`, `blaise-lazarus`, `blaise-devtools`, and third-party tools in `~/.blaisevue/tools/`.
   - Download: [https://www.python.org](https://www.python.org).
   - *Note*: InstantFPC (bundled with Lazarus / Free Pascal) is also supported as a pure Pascal scripting alternative.

5. **Android Studio** *(Recommended for Mobile App Development)*:
   - Required for building native Android packages (`.apk` / `.aab`), configuring Android emulators (AVD), and running `bv capacitor open android`.
   - Bundles the Android SDK, Build-Tools, Platform-Tools (`adb`), and Java JDK.
   - Download: [https://developer.android.com/studio](https://developer.android.com/studio).

6. **Docker CLI** *(Optional for Micro-Containers)*:
   - Used for scaffolding and building lightweight sub-20MB Alpine Linux production micro-containers (`bv mormot docker`).
   - Download: [https://www.docker.com](https://www.docker.com).

### Optional Toolchain Extensions (DelSafe, Browser Wasm, Edge WASI & Zephyr)

Standard Object Pascal BlaiseVue apps (`bv create`, `bv dev`, `bv build`, `bv npm`, `bv mormot`, `bv desktop`) do **not** require MSYS2, Clang, or `delsafec`. Install the extras below only if you use those features:

- **[DelSafe (`delsafec`)](https://github.com/affonsoelias/DelSafe)** *(Optional)*: Required only for `--delsafe` apps, `<script lang="delsafe">`, `.test.dels` tests, browser `.wasm` (`target="wasm"`), and the `bv zephyr` backend.
- **MSYS2 UCRT64 with GCC, Clang & Native C Libs (Windows)** *(Optional — DelSafe C99, Browser Wasm & Zephyr)*:
  - **GCC** (`mingw-w64-ucrt-x86_64-gcc`) compiles `.test.dels` suites and `bv zephyr build` (default `--target=c`).
  - **Clang + LLD** (`mingw-w64-ucrt-x86_64-clang`, `mingw-w64-ucrt-x86_64-lld`) compiles `<script lang="delsafe" target="wasm">` components to browser `.wasm` via `delsafec emit wasm` (`--target=wasm32`).
  - **SQLite3, OpenSSL & PostgreSQL** (`mingw-w64-ucrt-x86_64-pkgconf`, `mingw-w64-ucrt-x86_64-sqlite3`, `mingw-w64-ucrt-x86_64-openssl`, `mingw-w64-ucrt-x86_64-postgresql`) power Zephyr ORM, cryptography, TLS client, and auth modules:
    ```bash
    # Run inside MSYS2 UCRT64 terminal (then add C:\msys64\ucrt64\bin to PATH):
    pacman -S --needed mingw-w64-ucrt-x86_64-gcc mingw-w64-ucrt-x86_64-clang mingw-w64-ucrt-x86_64-lld mingw-w64-ucrt-x86_64-pkgconf mingw-w64-ucrt-x86_64-sqlite3 mingw-w64-ucrt-x86_64-openssl mingw-w64-ucrt-x86_64-postgresql
    ```
  - On **Linux**, install `gcc clang lld pkg-config libsqlite3-dev libssl-dev libpq-dev`; on **macOS**, install `llvm lld pkg-config sqlite openssl@3 libpq` via Homebrew. See [59. DelSafe & Zephyr](59-delsafe-integration-and-zephyr-backend.md) and [30. WebAssembly Acceleration](30-wasm-acceleration.md).
- **FPC `wasm32-wasi` (`ppcrosswasm32`)** *(Optional — BlaiseEdge WASI)*: Only needed when compiling strict `dist/edge/server.wasm` binaries (`bv edge build --strict-wasm`); otherwise `bv edge build` falls back to native FPC automatically. See the recommended side-by-side setup below.

#### Recommended Side-by-Side Setup for FPC WebAssembly / WASI (`ppcrosswasm32` via FPCUPdeluxe)

While **`ppcrosswasm32` (`wasm32-wasip1`)** is **not yet included in Free Pascal `stable` (`3.2.2`)** or bundled out-of-the-box in BlaiseVue's `vendor/` directory, the recommended approach is to install FPC `trunk` (`3.3.1+`) with the `wasm32-wasip1` cross-compiler **in a separate folder alongside your existing Lazarus IDE** using **[FPCUPdeluxe](https://github.com/LongDirtyAnimAlf/fpcupdeluxe/releases)**.

Installing it side by side keeps your daily Lazarus `stable` IDE (`C:\lazarus` or FPCUPdeluxe `stable`), installed `.lpk` packages, window layouts, `bv mormot`, and `bv desktop` completely untouched.

1. Download and open **[FPCUPdeluxe](https://github.com/LongDirtyAnimAlf/fpcupdeluxe/releases)**, set a dedicated install path such as **`C:\FPC_Trunk_wasm32`** (or `~/FPC_Trunk_wasm32` on Linux/macOS), and click **`Set install path`**.
2. Open the **`Basic`** tab, select **`FPC version: trunk`** (`3.3.1+`), and click **`Only FPC`** *(no second Lazarus IDE is needed)*.
3. Open the **`Cross`** tab, select **`CPU: wasm32`** and **`OS: wasip1`**, and click **`Install compiler`**.
4. Verify detection with `bv doctor` or `bv path toolchains`:
   - On Windows, `C:\FPC_Trunk_wasm32`, `C:\FPC_wasm32`, and `C:\fpcupdeluxe` are **auto-detected**.
   - If you chose any other folder (or on Linux/macOS), register it globally with:
     ```bash
     bv path set wasm32 C:\YourCustomPath\FPC_Trunk_wasm32 --global
     # Linux / macOS example:
     bv path set wasm32 ~/FPC_Trunk_wasm32 --global
     ```

*(Keeping multiple external host installations? Use `bv path set <fpc|lazarus|delsafec|wasm32> <path> [--global]` to pin versions per project or globally — see [53. Compiler Search Paths & Legacy Pascal Migration](53-compiler-search-paths-and-legacy-migration.md) and [62. Serverless Edge Computing](62-serverless-edge-blaiseedge.md).)*

> [!NOTE]
> **Pas2JS & mORMot 2 are pre-bundled!**  
> You do **not** need to install `pas2js` or `mORMot 2` separately. Official multi-platform binaries for Windows, Linux, and macOS are already included in `vendor/pas2js/`, and the Synopse mORMot 2 framework is pre-configured in `vendor/mormot2/`.

---

## 🚀 Step 1: Clone the Repository

Clone the BlaiseVue SDK using Git. Choose the channel that best suits your workflow:

### Option A: Official Stable Release Channel (`stable`)
Recommended for end users and production application development:
```bash
git clone https://github.com/affonsoelias/BlaiseVue.git
cd BlaiseVue
```

### Option B: Rolling Pre-Release Channel (`nightly` on `main`)
Recommended for contributors and developers who want the latest `main` improvements:
```bash
git clone -b main https://github.com/affonsoelias/BlaiseVue.git
cd BlaiseVue
```

---

## 🛠️ Step 2: Compile the CLI Locally & Add `bin/` to System PATH

BlaiseVue ships **source-first** without pre-compiled executables in Git. From the cloned repository root, run the native build script for your platform (takes ~2 seconds with Free Pascal 3.2+):

### Windows (PowerShell or Command Prompt)
```powershell
.\build.ps1
# or in Command Prompt:
build.bat
```

### Linux & macOS (Bash / Zsh)
```bash
chmod +x build.sh
./build.sh
```

*(Each build script compiles into a temporary `bv_new` binary first and backs up any existing `bin/bv` to `bin/bv.bak` before replacing it, so a failed build never breaks an already-working CLI.)*

Next, add the `bin/` directory to your system `PATH` so you can execute `bv` from any directory:

### Windows (PowerShell - Add to User PATH)
```powershell
$sdkBin = "C:\path\to\BlaiseVue\bin"
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($userPath -notlike "*$sdkBin*") {
    [Environment]::SetEnvironmentVariable("Path", "$userPath;$sdkBin", "User")
    Write-Host "BlaiseVue added to User PATH successfully!"
}
```

### Linux & macOS (Bash / Zsh)
Add the `bin/` folder to your shell configuration file (`~/.zshrc` for Zsh users such as Manjaro/macOS, or `~/.bashrc` for Bash users):
```bash
export PATH="$HOME/path/to/BlaiseVue/bin:$PATH"
```
Ensure both the `bv` CLI and the bundled `pas2js` transpiler binaries have executable permissions (`+x`, handled automatically by `./build.sh`):
```bash
chmod +x "$HOME/path/to/BlaiseVue/bin/bv"
chmod +x "$HOME/path/to/BlaiseVue/vendor/pas2js/"pas2js-*/bin/{pas2js,compileserver,makestub,webidl2pas} 2>/dev/null || true
```
*(Without executable permissions on `vendor/pas2js/.../bin/pas2js`, compilation fails with `EOSError: Failed to execute ".../bin/pas2js", error code: 127`.)*

Then reload your active shell configuration:
```bash
# If your terminal runs Zsh (default on Manjaro & macOS — check with `echo $SHELL`):
source ~/.zshrc

# If your terminal runs Bash:
source ~/.bashrc
```
> [!TIP]
> **Zsh vs. Bash:** Only `source` the configuration file matching your current terminal shell. Running `source ~/.bashrc` inside a **Zsh** terminal will trigger syntax warnings (`bad option: -P` or `command not found: shopt`) because `.bashrc` uses Bash-specific builtins.

---

## 📦 Step 3: Run the Demo App (`demo-app`) or Create a Clean Project

### Option A — Run the Included Demo Application (`demo-app`)
```bash
cd demo-app
npm install
bv doctor
bv dev
# Optional: run "bv mormot run" in a second terminal for full-stack API/RPC
```

### Option B — Scaffold a Clean Application (`bv create`)
```bash
bv create my-app
cd my-app
bv install    # Restores npm dependencies, blaisevue.libraries & bindings (or run `bv npm install <pkg>` anytime)
bv dev
```

Node.js and **npm** are required in your environment (`node` + `npm` on `PATH`) because BlaiseVue projects use `package.json` and `bv npm` / `bv install` as first-class dependency management alongside `bv test` and `bv capacitor`. (`bv dev` and `bv build` compile via the bundled `bv` + `pas2js` toolchain.)

`bv create my-app` sets up a lean, production-ready workspace:
* Reactive frontend SPA in `src/` (`app.bv`, `views/`, `components/`, `services/uFormatters.pas`).
* 3-tier Vitest testing hierarchy in `tests/` (`components/`, `views/`, `services/`, `setup.js`, `vitest.config.js`).
* Optional modular add-ons whenever you need them: `--demo` (full showcase), `--delsafe` (DelSafe `.dels` + Pascal interop), `--backend=mormot|zephyr` (API backend), `--lib [--npm]` (reusable library package), or `bv capacitor init` / `bv desktop init` (mobile & desktop).

---

## 🩺 Step 4: Verify Environment Health (`bv doctor`)

Inside your newly created project directory (`my-app`), run the built-in diagnostic doctor:

```bash
bv doctor
```

`bv doctor` inspects both your system compiler toolchain and project-level dependencies:
* **Core Framework Tooling**: Git, Free Pascal (FPC), Lazarus IDE, InstantFPC, Pas2JS (Bundled), Synopse mORMot 2 (Bundled).
* **Ecosystem & Testing**: Python 3, Node.js & npm, Vitest test runner.
* **Mobile & Capacitor**: Validates local project dependencies and Android Studio / SDK setup with zero false positives.

**Expected healthy output:**
```text
======================================================================
  BlaiseVue Doctor - Environment Diagnostics
======================================================================
  Operating System:     Windows (x86_64)
  SDK Directory:        C:\Users\Pichau\Documents\BlaiseVue
  Project Directory:    C:\Users\Pichau\Documents\my-app
  Project Name:         my-app (v1.0.0)

[1] Core Framework Tooling:
  [v] Git CLI:              git version 2.50.1 detected in PATH
  [v] Free Pascal (FPC):    v3.2.2 (system PATH)
  [v] InstantFPC:           v1.3 (system PATH)
  [v] Lazarus IDE:          C:\lazarus (C:\lazarus)
  [v] Pas2JS (Bundled):     v3.2.0 verified at vendor\pas2js\...
  [v] Synopse mORMot 2:     Verified at vendor\mormot2
  [v] FPC wasm32-wasi:      C:\FPC_Trunk_wasm32\fpc\bin\x86_64-win64\ppcrosswasm32.exe (FPC_Trunk_wasm32)

[2] Ecosystem & Testing Tools:
  [v] Python 3:             v3.13.12 (system PATH, recommended for tool packages)
  [v] Node.js & npm:        Node v24.12.0 and npm v11.11.0 detected in PATH
  [v] Project Dependencies: Local node_modules & Capacitor verified

======================================================================
  [v] Diagnostics complete: Your project environment is 100% healthy!
======================================================================
```

---

## 🎮 Step 5: Interactive Project Cockpit (`bv enter` - Optional)

Enter the unified project Cockpit shell for rapid interactive workflows with real-time `[TAB]` autocompletion, session history (`↑`/`↓`), and typo correction:

```bash
bv enter
```
This opens the context-aware shell:
```text
  [bv: my-app] >
```
From here, you can take advantage of:
* **`[TAB]` Autocompletion**: Type `mor` + `[TAB]` to complete to `mormot `, or `mobile ` + `[TAB]` to explore subcommands.
* **Session History (`↑`/`↓`)**: Navigate through previously executed commands seamlessly.
* **Smart Typo Guidance**: Misspelled commands automatically suggest the closest valid match (e.g. `mormt run` ➔ `mormot run`).
* **Subcommand Helpers**: Typing parent commands like `mormot`, `mobile`, `g`, `theme` displays an instant syntax and subcommands guide.
* **Fast Scaffolding & Dev**: Run generators (`g c Navbar`, `g v Dashboard`), manage themes (`theme use darkly`), or launch development with single-word commands (`dev`). Type `exit` to return to your normal terminal.

---

## ⚡ Step 6: Launch the Development Server

Start the local development server with instant Hot Module Replacement (HMR):

```bash
bv dev
```
Open **[http://localhost:8080](http://localhost:8080)** in your browser to experience live reactive state, router navigation, and instant component updates!

---

## 📱 Step 7: Explore Full-Stack, Mobile & Desktop

Your newly created project is ready to run across platforms:

### 1. High-Performance Backend Server (Port 8090)
```bash
bv mormot run
```

### 2. Native Mobile on Android Emulator (Capacitor)
```bash
bv capacitor run android --emulator   # (alias: bv mobile run android --emulator)
```

### 3. Native Desktop Application (WebUI)
```bash
bv desktop run
```

---

## 🔄 Step 8: Keeping BlaiseVue Updated (`bv self-update`)

Never manually re-download ZIP files or re-clone the repository to get bug fixes or new features. BlaiseVue includes a built-in Git auto-updater:

### 1. Check for remote updates (without downloading):
```bash
bv self-update --check
```

### 2. Download and apply updates:
```bash
bv self-update
```
The updater automatically:
* Performs a `git fetch` and downloads only the delta of modified files (a few KBs).
* Protects uncommitted local changes, halting safely if your workspace is dirty.
* Automatically recompiles the `bv` binary if `bin/bv.pas` was updated.

### 3. Switch between Channels:
```bash
# Switch to rolling nightly pre-releases (main):
bv channel use nightly

# Switch back to official stable SemVer releases:
bv channel use stable
```

---

## 🔧 Rebuilding the CLI from Source

Run the cross-platform build scripts in the repository root (`./build.ps1`, `build.bat`, or `./build.sh`), or compile manually inside `bin/`:

```bash
cd bin
fpc -MObjFPC -Sh -O2 -obv_new bv.pas
```
