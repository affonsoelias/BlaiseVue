# 📱 60. Full PWA Engine & Service Worker Background Sync (`bv pwa`)

BlaiseVue provides an opt-in, zero-overhead **Progressive Web App (PWA)** engine that turns any `.bv` application into an installable offline-capable Desktop & Mobile app with tiered Service Worker caching, Web Push notifications, and automatic `TBVDataSet` background synchronization.

> [!NOTE]
> **Zero-Overhead Tree-Shaking:** `core/BVPwa.pas` is **not** linked into standard projects unless explicitly referenced (`$pwa`, `TBVPwa`, `PwaRegister`, `PwaSync`, etc.) or enabled with `bv pwa init`. Standard `--release` bundles remain ~`169.5 KB` raw / ~`31.2 KB` gzip.

---

## 🛠️ 1. CLI Workflow (`bv pwa`)

Initialize PWA support inside your BlaiseVue project root with a single command:

```bash
bv pwa init "My Enterprise App" --theme-color=#0F172A --bg-color=#0F172A
```

### What `bv pwa init` Generates
1. **`public/icons/icon-192.png` & `public/icons/icon-512.png`**: Valid RGBA PNG icons (with rounded maskable geometry) synthesized directly in pure Object Pascal via FPC `zstream` — **zero external image tools required**.
2. **`public/manifest.json`**: Uses portable relative URLs (`"start_url": "./"`, `"scope": "./"`, `"display": "standalone"`) so apps work identically at `/` and under subpath hosts (such as GitHub Pages `/MyRepo/`).
3. **`public/sw.js`**: Pre-configured Service Worker implementing tiered caching, background dataset delta flushing, and Web Push notification listeners.
4. **`public/index.html` Metadata**: Idempotently links `<link rel="manifest" href="manifest.json">`, `<meta name="theme-color">`, and `apple-touch-icon`.

### Inspecting & Removing PWA Assets
```bash
bv pwa status       # Verifies manifest.json, sw.js, PNG icons, index.html link, and dist/sw.js
bv pwa remove -y    # Cleanly deletes public/manifest.json, public/sw.js, icons/ & <head> tags
```

---

## ⚡ 2. Build & Production Cache Stamping

During `bv build` and `bv build --release`, the compiler detects `public/manifest.json` / `public/sw.js` (`ProcessPwaBuildAssets` in [bv.pas](../../bin/bv.pas)):
- Stamps `__BV_PWA_CACHE_VERSION__` in `dist/sw.js` with the Unix build tag (`bv build`) or content hash (`bv build --release`).
- Populates `__BV_PWA_PRECACHE__` with relative bundle assets (`./`, `./index.html`, `./manifest.json`, `./js/rtl.js`, and `./js/main.<hash>.js`).
- Injects an automatic non-blocking `navigator.serviceWorker.register("./sw.js")` snippet into `dist/index.html`.

### Tiered Caching Architecture (`sw.js`)
| Traffic Type | Strategy | Behavior |
| :--- | :--- | :--- |
| **HTML / Navigation** | Network-First + Fallback | Serves fresh routes online; falls back to cached `./index.html` offline |
| **`/api/*` JSON GET** | Network-First + Runtime Cache | Updates cache on success; serves last cached response offline |
| **Static Bundle & Assets** | Cache-First + Background Fill | Serves hashed JS/CSS/icons/fonts immediately from Cache Storage |

---

## 💻 3. Pascal Runtime API (`core/BVPwa.pas` / `$pwa`)

Import `BVPwa` (or use `$pwa` / `TBVPwa` / `PwaRegister` in `.bv` scripts so `AppendRequiredCoreUnits` links it automatically):

```pascal
<script uses="BVPwa">
  data:
    canInstallApp: boolean = false;
    hasNewVersion: boolean = false;
    lastSyncMsg: string = '';

  mounted:
  begin
    TBVPwa.Register('./sw.js', procedure(reg: JSValue)
    begin
      this.hasNewVersion := True;
    end);

    TBVPwa.OnInstallPrompt(procedure(e: JSValue)
    begin
      this.canInstallApp := True;
    end);

    TBVPwa.OnSync(procedure(ev: JSValue)
    begin
      asm
        console.log('[PWA] Dataset synced in background:', ev);
      end;
      this.lastSyncMsg := 'Offline changes synchronized';
    end);
  end;

  methods:
    procedure installNow;
    begin
      TBVPwa.PromptInstall(procedure(choice: JSValue)
      begin
        this.canInstallApp := False;
      end);
    end;

    procedure updateNow;
    begin
      TBVPwa.ApplyUpdate;
    end;
</script>
```

### Main Methods (`TBVPwa` / `window.$pwa`)
- **`TBVPwa.Register(SwPath, OnUpdate)`**: Registers `./sw.js` and notifies when an updated waiting worker is ready.
- **`TBVPwa.ApplyUpdate`**: Posts `{ type: 'SKIP_WAITING' }` to the waiting worker and reloads on `controllerchange`.
- **`TBVPwa.CanInstall` / `PromptInstall(OnResult)` / `IsStandalone`**: Handles `beforeinstallprompt` install UX.
- **`TBVPwa.IsSupported` / `IsOnline` / `SetOnlineHandler(OnChange)`**: Reactive online/offline detection.
- **`TBVPwa.SubscribePush(VapidPublicKey, OnSuccess, OnError)` & `ShowNotification`**: VAPID Web Push subscription and local notifications.
- **`TBVPwa.ClearCaches(OnDone)`**: Clears Cache Storage entries cleanly.

---

## 🔄 4. Automatic Background Sync with `TBVDataSet`

When `BVPwa` is loaded and a dataset persists offline mutations via [TBVDataSet.SaveToIndexedDB](../../core/BVDataSet.pas):
1. Records and pending deltas (`FDelta`) are saved in IndexedDB database `'bv_offline_db'`, object store `'datasets'`.
2. If `FDelta.length > 0`, `BVDataSet` automatically notifies `window.__BV_CORE__.pwa.requestBackgroundSync('bv-dataset-sync', FAutoSyncEndpoint || '/api/dataset/apply', storeKey)`.
3. The Service Worker persists the target endpoint metadata (`BV_PWA_SET_SYNC_CONFIG`), waits for the browser `'sync'` event (`event.tag === 'bv-dataset-sync'`), replays pending deltas via `POST`, clears `delta` in IndexedDB on `2xx`, and broadcasts `{ type: 'BV_DATASET_SYNCED', key, syncedCount, response }` to all open tabs.
