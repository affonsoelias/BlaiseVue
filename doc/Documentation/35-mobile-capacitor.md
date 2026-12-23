# 35. Hybrid Mobile Platform & Capacitor (bv capacitor / bv mobile)

BlaiseVue enables native mobile application compilation and execution on **Android** and **iOS**, leveraging the modern **Capacitor** runtime together with the framework's native Pascal compiler.

The primary command for mobile development is **`bv capacitor`**, with **`bv mobile`** maintained as a transparent, first-class alias for complete backward compatibility.

This architecture enables the exact same Object Pascal business logic and Single File Components (`.bv`) to run on the Web and packaged into native APKs for mobile phones and tablets.

---

## 📱 Mobile Architecture Overview

```text
┌────────────────────────────────────────────────────────┐
│         BlaiseVue Single File Components (.bv)         │
│         100% Object Pascal Logic + Templates           │
└──────────────────────────┬─────────────────────────────┘
                           │ Transpilation (bv build)
┌──────────────────────────▼─────────────────────────────┐
│                 Optimized Web Bundle                   │
│          dist/ (index.html, main.js, css/)             │
└──────────────────────────┬─────────────────────────────┘
                           │ Synchronization (bv capacitor sync)
┌──────────────────────────▼─────────────────────────────┐
│           Capacitor Native Platform (mobile/)          │
│   mobile/android/ (Android Studio) / mobile/ios/ (Xcode)│
└──────────────────────────┬─────────────────────────────┘
                           │ Compilation (bv capacitor build [target] [--release])
┌──────────────────────────▼─────────────────────────────┐
│          Native Installable Packages (mobile/bin/)     │
│   mobile/bin/android/<App>-debug.apk                   │
│   mobile/bin/android/<App>-release.apk                 │
│   mobile/bin/ios/<App>.ipa                             │
└────────────────────────────────────────────────────────┘
```

---

## 📦 Directory Structure (`mobile/`) & Clean vs `--demo` Projects

> [!NOTE]
> **Clean Projects vs `--demo` & Automatic Naming:**
> - **`bv create my-demo --demo`** already includes `mobile/` (and `desktop/` / `server/`) out of the box.
> - **Clean projects (`bv create my-app`)** do **not** create `mobile/` until you run `bv capacitor init`. Running `bv capacitor run android --emulator` or `bv capacitor build android` without `mobile/` will **stop with an error** asking you to run `bv capacitor init` first (it does not auto-create `mobile/`).
> - **Zero arguments needed for `init`:** `[AppName]` and `[com.company.app]` are **optional**. Running plain **`bv capacitor init`** automatically uses `name` from `package.json` (or the current folder name) and sets `appId` to `com.blaisevue.<cleanname>`. Pass custom arguments only when you want a custom store display name or package ID.

When running `bv capacitor init` (or `bv capacitor init MyApp com.mycompany.myapp`), the following segregated multiplatform structure is generated in `mobile/`:

```text
my-project/
├── mobile/
│   ├── capacitor.config.json   # Capacitor configuration with paths to mobile/android and mobile/ios
│   ├── android/                # Native Android Studio project (Gradle Wrapper, app/src, Manifest)
│   ├── ios/                    # Native Xcode project (when added)
│   ├── bin/                    # Platform-segregated ready-to-install packages
│   │   ├── android/            # MyApp-debug.apk and MyApp-release.apk
│   │   └── ios/                # MyApp.ipa
│   └── README.md               # Mobile development instructions and commands
├── src/                        # Shared .bv components and Object Pascal code
└── dist/                       # Compiled production web bundle
```

---

## 📋 Mobile Environment Setup Guide (Android)

To develop and build mobile applications in BlaiseVue, the developer only needs the standard **Android Studio** toolchain.

> [!IMPORTANT]
> **BlaiseVue does NOT use or require Flutter.**  
> The framework has zero dependencies on the Flutter SDK or Dart language. If you have Flutter installed on your system, you can safely uninstall it without affecting BlaiseVue.

### Required Prerequisites:
1. **Node.js (v18+ LTS) & npm**: Used to manage the Capacitor runtime dependencies (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`).
2. **Android Studio**:
   - **Android SDK Platform**: APIs 33, 34, or 35 installed via *SDK Manager*.
   - **Android SDK Build-Tools & Platform-Tools**: Provides the `adb` utility (Android Debug Bridge).
   - **Android Emulator**: Allows running and testing virtual devices without requiring a physical USB cable.
3. **Java JDK (JDK 17 or 21)**: Typically bundled directly with Android Studio (`jbr` / JetBrains Runtime) or installed via OpenJDK.
4. **Recommended Environment Variables (Windows)**:
   - `ANDROID_HOME`: `%LOCALAPPDATA%\Android\Sdk`
   - Added to `PATH`:
     - `%LOCALAPPDATA%\Android\Sdk\platform-tools` (for `adb`)
     - `%LOCALAPPDATA%\Android\Sdk\emulator` (for `emulator`)

---

## 🛠️ CLI Commands (`bv capacitor` / `bv mobile`)

The `bv.exe` CLI provides native, granular support for the entire mobile lifecycle (all commands accept `bv capacitor` or `bv mobile` interchangeably):

```bash
# 1. Initialize mobile project (optional [AppName] [com.yourcompany.app]; defaults to package.json name & com.blaisevue.<name>):
bv capacitor init
bv capacitor init [AppName] [com.yourcompany.app] [--version=<ver>]

# 2. Upgrade Capacitor dependencies and run native migration:
bv capacitor upgrade [--check]

# 3. List installed and active Capacitor runtime versions:
bv capacitor versions

# 4. Interactively remove an installed Capacitor version from user storage:
bv capacitor remove-version [version] [-y]

# 5. Synchronize build directory (dist/) with Android/iOS native assets:
bv capacitor sync [android|ios|all]

# 6. Safely remove mobile platform:
bv capacitor remove [-y]

# 7. DEBUG Build Mode (active symbols and verbose logging):
bv capacitor build android             # Builds Debug APK to mobile/bin/android/<App>-debug.apk
bv capacitor build ios                 # Prepares and synchronizes native iOS project

# 8. RELEASE Build Mode (R8/ProGuard code shrinking and bytecode optimization):
bv capacitor build android --release   # Builds Release APK to mobile/bin/android/<App>-release.apk (local testing)
bv capacitor build android --bundle    # Builds Android App Bundle (.aab) for Google Play Console
bv capacitor build all --release       # Compiles all mobile platforms

# 9. Android Virtual Device (AVD) Emulator Management:
bv capacitor emulator list             # Lists all emulators installed in Android Studio
bv capacitor emulator start [name]      # Boots the specified emulator in the background
bv capacitor emulator kill              # Stops and terminates any lingering emulator/QEMU processes (alias: bv capacitor kill)
bv capacitor emulator run [name]        # Boots emulator, waits for system, and launches the app

# 10. Direct execution on connected device or emulator via ADB:
bv capacitor run android               # Installs and launches on USB-connected phone
bv capacitor run android --emulator    # Automatically boots emulator and launches the app
bv capacitor run android --emulator --fresh # Kills any previous ghost/stuck emulator and boots fresh
bv capacitor run android --emulator --release --fresh # Combines flags: clean emulator boot + Release APK build & launch!

# 11. Open project in native IDE:
bv capacitor open android              # Opens project in Android Studio
bv capacitor open ios                  # Opens project in Xcode (on macOS)
```

### ⚙️ Build Modes & Mobile Platforms

| Command (`bv capacitor` / `bv mobile`) | Platform | Build Mode | Package / Action | Purpose |
|---|---|---|---|---|
| `bv capacitor init [name] [id] [--version=<v>]` | Universal | - | Scaffolds Capacitor with custom or latest version | Version selection (v8 LTS, v7, latest, next) |
| `bv capacitor upgrade [--check]` | Universal | - | Upgrades Capacitor & migrates native Android/iOS structure | One-step migration with Universal Self-Healing |
| `bv capacitor versions` | Universal | - | Displays active and cached Capacitor versions | Inspect installed runtime versions |
| `bv capacitor remove-version [ver]` | Universal | - | Interactively removes cached version | Frees user disk space |
| `bv capacitor build android` | Android | Debug | `mobile/bin/android/<App>-debug.apk` | Rapid testing, development, and Logcat diagnostics |
| `bv capacitor build android --release` | Android | Release (R8/ProGuard) | `mobile/bin/android/<App>-release.apk` | Compact, optimized production build for local testing |
| `bv capacitor build android --bundle` | Android | Release (Bundle) | `mobile/bin/android/<App>-release.aab` | Official Android App Bundle for Google Play Store upload |
| `bv capacitor emulator list` | Android | - | Displays installed AVDs | Inspect configured emulators on host machine |
| `bv capacitor emulator start` | Android | - | Boots AVD in background | Prepares emulator environment for development |
| `bv capacitor emulator kill` | Android | - | Terminates emulator processes | Cleanly kills lingering QEMU and emulator instances |
| `bv capacitor run android` | Android | Debug | ADB Deploy & Launch | Direct installation on USB device |
| `bv capacitor run android --emulator [--release] [--fresh]` | Android | Debug / Release | Boot AVD + ADB Deploy | 100% automated build & launch (combine flags freely) |
| `bv capacitor open android` | Android | - | Android Studio | Native Java/Kotlin editing, emulators, profilers |
| `bv capacitor open ios` | iOS | - | Xcode | Signing and compiling for iPhone/iPad (macOS) |

---

## 🎨 Mobile-Optimized Components & Layouts

To ensure a smooth, ergonomic user experience (UX) on smartphones, the **BlaiseUI** kit includes responsive layout components:

### 1. Responsive Grid System (`<bv-container>`, `<bv-row>`, `<bv-col>`)
Allows layouts to adapt automatically across smartphones, tablets, and desktops:
- Fluid 12-column grid breakpoints (`cols="12" md="6" lg="4"`).
- Adjustable spacing with `gutter="sm|md|lg"`.
- Fully compatible with Bootstrap classes and custom themes.

```html
<bv-container fluid="true">
  <bv-row gutter="md">
    <!-- Full width on mobile (12 cols), half width on tablet/desktop (6 cols) -->
    <bv-col cols="12" md="6">
      <bv-card title="Real-time Metrics">...</bv-card>
    </bv-col>
    <bv-col cols="12" md="6">
      <bv-card title="Quick Actions">...</bv-card>
    </bv-col>
  </bv-row>
</bv-container>
```

### 2. Bottom Navigation Bar (`<bv-bottom-nav>`, `<bv-bottom-nav-item>`)
Pinned to the bottom of the viewport for ergonomic thumb reach on mobile devices:
- Sharp icons and descriptive labels.
- Reactive highlighting of active tab based on current route.
- Automatic responsive visibility via media queries (visible on mobile, hidden on wide desktops).

```html
<bv-bottom-nav class="mobile-bottom-bar">
  <bv-bottom-nav-item href="#/" icon="🏠" label="Home"></bv-bottom-nav-item>
  <bv-bottom-nav-item href="#/pro" icon="⚡" label="Pro"></bv-bottom-nav-item>
  <bv-bottom-nav-item href="#/form" icon="📋" label="Forms"></bv-bottom-nav-item>
  <bv-bottom-nav-item href="#/bootstrap" icon="🎨" label="BlaiseUI"></bv-bottom-nav-item>
</bv-bottom-nav>
```

### 3. Off-Canvas Drawer Menu (`<bv-drawer>`)
Provides a responsive slide-out drawer for secondary navigation:
- Imperative control via template references (`this.$refs.mainDrawer.open()`, `this.$refs.mainDrawer.close()`).
- Closes automatically when clicking the backdrop or selecting internal links.
- Clean rendering outside the standard DOM flow with elevated stacking order (`z-index`).

```html
<bv-drawer b-ref="appDrawer" title="🧭 Application Menu">
  <div class="drawer-nav">
    <a href="#/" class="drawer-link" @click="closeDrawer">🏠 Home</a>
    <a href="#/about" class="drawer-link" @click="closeDrawer">ℹ️ About</a>
    <a href="#/bootstrap" class="drawer-link" @click="closeDrawer">🎨 BlaiseUI Kit</a>
  </div>
</bv-drawer>
```

### 4. Adaptive Modal Dialogs (`<bv-modal>`)
Architected with built-in `<teleport to="body">`:
- Centered layout with safe area margins on compact mobile screens.
- Instant rendering via `b-show="isVisible" style="display: none;"`.
- Strict lifecycle teardown (`bvUnmount`), guaranteeing no orphan backdrops remain in the DOM tree.

---

## 📲 Deploy & Test on Physical Android Device via ADB

Using `adb` (Android Debug Bridge), you can install and validate the application on devices connected via USB or Wi-Fi:

```bash
# 1. Verify connected devices
adb devices

# 2. Install or update APK directly on device
adb install -r mobile/bin/android/BlaiseVue_Demo-debug.apk

# 3. Launch main Activity on smartphone
adb shell am start -n com.blaisevue.demoapp/.MainActivity

# 4. Capture screenshot for layout validation
adb exec-out screencap -p > screen_mobile_test.png
```

---

## 🏆 Advantages of the BlaiseVue Hybrid Mobile Approach

1. **Total Code Reuse**: Over 95% of Object Pascal business logic, state management, and visual components are shared across Web, Android, iOS, and Desktop.
2. **High Performance**: Native Pas2JS transpilation with a lightweight runtime and optional WebAssembly acceleration.
3. **Visual Consistency**: Bootswatch theme palettes and BlaiseUI components behave uniformly across all resolutions. 🚀📱✨

---

## 🧠 Combining `Pas2JS` + `WebAssembly` + `@capacitor/*` (Complete Guide)

Inside a BlaiseVue mobile app, you do **not** need Android NDK, Swift, or Free Pascal mobile cross-compilers to get fast computation and native hardware access. Every APK and IPA runs cleanly in **3 cooperating layers**:

```text
┌──────────────────────────────────────────────────────────────────────┐
│  1. UI & App Logic (.bv / .pas -> Pas2JS JavaScript inside WebView)  │
│     • Reactive state, routing, forms, BlaiseUI components            │
└───────────────┬──────────────────────────────────┬───────────────────┘
                │                                  │
                ▼                                  ▼
┌───────────────────────────────┐  ┌───────────────────────────────────┐
│  2. Heavy Compute Offline     │  │  3. Native Device Features        │
│     (<script lang="delsafe"   │  │     (@capacitor/* npm plugins)    │
│      target="wasm">)          │  │                                   │
│  • Compiled via Clang wasm32  │  │  • Camera, GPS, Filesystem, Push  │
│  • Bundled in dist/wasm/*.wasm│  │  • Biometrics, Share, Bluetooth   │
│  • Runs natively in Android   │  │  • Offline SQLite                 │
│    Chrome WebView & iOS WKWebView│    (@capacitor-community/sqlite)  │
└───────────────────────────────┘  └───────────────────────────────────┘
```

### Step 1: Install Native Device Plugins via `bv npm install`
Use Capacitor's official ecosystem directly from your BlaiseVue project root:

```bash
# Examples of official & community Capacitor plugins:
bv npm install @capacitor/camera
bv npm install @capacitor/geolocation
bv npm install @capacitor/filesystem
bv npm install @capacitor-community/sqlite

# Sync plugins into mobile/android and mobile/ios:
bv capacitor sync all
```

### Step 2: Use Native Hardware + Wasm Together in `.bv` Components
Keep **pure heavy calculations** in a `<script lang="delsafe" target="wasm">` component and keep **UI state + Capacitor hardware calls** in an Object Pascal (`Pas2JS`) view:

1. **Compute module (`src/components/MobileMathWasm.bv`)** — compiled to `.blaisevue/wasm/MobileMathWasm.wasm` → `dist/wasm/MobileMathWasm.wasm` and auto-loaded on mount via `TBVWasm.LoadFromUrl`:

```html
<template>
  <span class="wasm-badge">Wasm Score: <strong>{{ calcScore(seed) }}</strong></span>
</template>

<script lang="delsafe" target="wasm">
  props:
    seed: integer = 42;

  methods:
    // Pure numeric function compiled to native wasm32 (freestanding -nostdlib)
    function calcScore(seed: Int32) return Int32 is
    var
      i, acc: Int32;
    begin
      acc := 0;
      i := 1;
      while i <= 1000 do
        acc := acc + ((seed * i) mod 97);
        i := i + 1;
      end while;
      return acc;
    end calcScore;
</script>
```

2. **Mobile UI + Native Hardware (`src/views/MobileDeviceView.bv`)** — Object Pascal (`Pas2JS`) manages reactive state, calls Capacitor plugins (Camera, GPS, SQLite, Filesystem), and passes values into Wasm:

```html
<template>
  <bv-container fluid="true">
    <bv-card title="Mobile Native + Wasm">
      <p><mobile-math-wasm :seed="sampleValue"></mobile-math-wasm></p>
      <p>GPS Status: {{ gpsText }}</p>
      <bv-button variant="primary" @click="readGps">📍 Read Device GPS</bv-button>
    </bv-card>
  </bv-container>
</template>

<script>
  data:
    sampleValue: integer = 42;
    gpsText: string = 'Waiting...';

  methods:
    procedure readGps;
    begin
      // Calls Capacitor plugin registered on window.Capacitor.Plugins
      asm
        if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Geolocation) {
          var self = this;
          window.Capacitor.Plugins.Geolocation.getCurrentPosition().then(function(pos) {
            self.gpsText = pos.coords.latitude.toFixed(5) + ', ' + pos.coords.longitude.toFixed(5);
          }).catch(function(err) {
            self.gpsText = 'GPS error: ' + err.message;
          });
        } else {
          this.gpsText = 'Geolocation plugin not installed (run: bv npm install @capacitor/geolocation)';
        }
      end;
    end;
</script>
```

> [!TIP]
> **What about "offline local backend" on mobile?**
> Do **not** try to embed a TCP HTTP server inside an APK/IPA. Instead:
> - Persist local relational data with `@capacitor-community/sqlite` (or `@capacitor/preferences` / IndexedDB).
> - Run heavy business rules / sync math in `.wasm` (optionally inside a Web Worker so scrolling never stutters).
> - When online, sync with your **Zephyr** or **mORMot 2** server using `$api`, `$rpc`, or `$ws` (see [45. Offline Dataset & Delta Sync](45-offline-dataset-delta-sync.md)).
> - **Remember:** Remember Android permissions in `mobile/android/app/src/main/AndroidManifest.xml` (e.g., `CAMERA`, `ACCESS_FINE_LOCATION`) and iOS usage descriptions in `Info.plist` when adding hardware plugins, then run `bv capacitor sync`.

See **[30. WebAssembly Acceleration Engine](30-wasm-acceleration.md)** for full details on how `target="wasm"` works across Web, Mobile, Desktop, and Server.

---

## 🛡️ Zero-Config Resilient Mobile Architecture

BlaiseVue 4.4 incorporates a comprehensive **Self-Healing Gradle** and device orchestration system:

### 1. Universal Java Compatibility (Java 17 LTS)
Capacitor generates Gradle configuration targeting Java 21 by default, which can cause compilation errors (`invalid source release: 21`) on machines running Java 17 LTS, or bytecode crashes on Java 25.
BlaiseVue's `EnsureAndroidGradleCompatibility` inspects and automatically harmonizes `build.gradle`, `app/build.gradle`, and `capacitor.build.gradle` to **Java 17 LTS**, ensuring seamless builds on Java 17, 21, and newer JDKs.

### 2. Dual Signing Modes: Local Release vs. Google Play
- **Zero-Config Local Testing (`--release`)**: When compiling or running with `--release`, BlaiseVue injects `signingConfig signingConfigs.debug` as an automatic fallback if no production keystore is configured. This prevents `INSTALL_PARSE_FAILED_NO_CERTIFICATES` when testing production builds on devices or emulators.
- **Production Store Signing (`keystore.properties`)**: When you are ready to publish, create a file `mobile/android/keystore.properties` (using `keystore.properties.example` as a guide):
  ```properties
  storeFile=my-release-key.jks
  storePassword=MyStorePassword
  keyAlias=my-key-alias
  keyPassword=MyKeyPassword
  ```
  BlaiseVue automatically detects `keystore.properties` and signs release APKs and Bundles with your production key. Both `keystore.properties` and `*.jks` / `*.keystore` are protected in `.gitignore`.

### 3. Resilient Emulator Boot & ADB Handshake
When executing `bv capacitor run android --emulator` (or `bv mobile run android --emulator`):
1. BlaiseVue boots the AVD in the background (if offline).
2. Performs active polling on `sys.boot_completed == 1` (up to 90s timeout).
3. Verifies that the Package Manager service (`pm path android`) is online and ready.
4. Executes APK installation with an automatic 3-attempt retry loop to avoid transient stream errors.
5. Launches the app activity (`com.domain.app/.MainActivity`) with verified window focus.
