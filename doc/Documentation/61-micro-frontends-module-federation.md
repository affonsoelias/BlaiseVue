# 🧩 61. Micro-Frontends & Dynamic Module Federation (`bv mf`)

BlaiseVue enables independent enterprise teams to build, version, and deploy frontend sub-applications independently and compose them at runtime inside a unified host shell — **sharing a single reactive Pascal kernel (`rtl.js`, `BVReactivity`, `BVStore`, `BVRouting`)** with zero duplicate framework downloads.

> [!NOTE]
> **Tree-Shakeable by Default:** `core/BVFederation.pas` is only linked into `--mf-host`, `--mf-remote`, or applications using `$mf`, `RegisterRemoteModule`, `RemoteComponent`, or `<bv-remote>`. Standard standalone applications retain minimal bundle sizes (~`169.5 KB` raw / ~`31.2 KB` gzip).

---

## 🚀 1. Scaffolding Host & Remote Apps (`bv create`)

### Create a Remote Micro-Frontend (`--mf-remote`)
```bash
bv create billing_mf --mf-remote
cd billing_mf
bv build --release
```
What `--mf-remote` scaffolds:
- **`bv.mf.json`**: Configures `"role": "remote"`, `"name": "billing_mf"`, `"exposes": { "BillingMfDashboard": "billing-mf-dashboard" }`, `"shared"` kernel units, and `"devPort": 8082`.
- **`src/stores/uBillingMfStore.pas`**: Registers an isolated BlaiseX slice (`billing_mf`) onto the shared global store.
- **`src/components/BillingMfDashboard.bv`**: Exposed UI component with `<style scoped>` encapsulation.
- **`src/app.bv`**: Standalone harness so the team can develop and run `bv test` independently.

### Create a Host Container Shell (`--mf-host`)
```bash
bv create portal_shell --mf-host
cd portal_shell
bv build
```
What `--mf-host` scaffolds:
- **`bv.mf.json`**: Configures `"role": "host"` and remote entrypoints (`"remotes": { "billing": "http://localhost:8082/remoteEntry.js" }`).
- **`src/app.bv`**: Registers remote entries in `created:` and binds lazy routes with `GetRouter.AddRoute(...)` + graceful fallback UI.

### Inspecting Federation Status (`bv mf`)
```bash
bv mf status      # Inspects bv.mf.json, dist/remoteEntry.js, and dist/mf-manifest.json
bv mf manifest    # Prints active dist/mf-manifest.json or bv.mf.json
```

---

## 🏗️ 2. Shared-Kernel Proxy IIFE (`dist/remoteEntry.js`)

When `bv build` or `bv build --release` runs inside a project whose `bv.mf.json` has `"role": "remote"`:
1. `BuildFederationRemoteEntry` in [bin/bv.pas](../../bin/bv.pas) generates `generated/remoteEntry.pas` importing `BVComponents`, `BVFederation`, optional `src/stores/*.pas`, and only the exposed component units (never `uApp`).
2. `pas2js` compiles `remoteEntry.pas` into an isolated bundle and wraps it inside a **Shared-Kernel Proxy IIFE** (`dist/remoteEntry.js`) alongside `dist/mf-manifest.json`.
3. At runtime in the browser:
   - Existing shared kernel modules (`System`, `JS`, `Web`, `SysUtils`, `BVReactivity`, `BVComponents`, `BVCompiler`, `BVStore`, `BVFSM`, `BVRouting`, `BlaiseVue`, `BVFederation`, etc.) are resolved via `new Proxy(remotePas, ...)` directly from `global.pas` and `global.rtl`, preventing `rtl.module` duplicate-registration errors (`module "System" is already registered`).
   - `_MFSharedKernelKeepAlive` in [BVFederation.pas](../../core/BVFederation.pas) preserves shared `BVStore` and `TBVStateMachine` symbols in Host builds under Pas2JS Whole-Program Optimization.
   - `<style>` tags injected during remote initialization are automatically stamped with `data-bv-mf-remote="<name>"` for clean teardown via `container.unmountStyles()` on reload.
   - [dev-server.js](../../bin/dev-server.js) includes `Access-Control-Allow-Origin: *` and `OPTIONS` preflight `204` responses for seamless cross-port local development (`Host :8080` + `Remote :8082`).

---

## 💻 3. Runtime API (`core/BVFederation.pas` / `$mf`)

### Dynamic Route Lazy Loading (`RegisterRemoteModule` + `RemoteComponent`)
```pascal
<script uses="BVStore, BVFederation">
  router:
  routes:
    '/': 'home-page';

  created:
  begin
    RegisterRemoteModule('billing', 'https://billing.company.com/remoteEntry.js');
    if GetRouter <> nil then
      GetRouter.AddRoute(
        '/billing',
        RemoteComponent('billing', 'BillingDashboard', 'Billing module temporarily unavailable.')
      );
  end;
</script>
```

### Declarative Mounting (`<bv-remote>`)
Embed any exposed micro-frontend component inline inside a template:
```html
<bv-remote
  module="billing"
  component="BillingDashboard"
  fallback="Could not reach Billing micro-frontend.">
</bv-remote>
```

### Shared BlaiseX Store Slices Across Host & Remotes
In [BVStore.pas](../../core/BVStore.pas), loading a federated module automatically binds to `window.__BLAISEX_STORE__`:
- A remote defines domain slices via `DefineStore('billing', InitialState)` and attaches FSMs via `.AttachMachine(...)`.
- Host views and other micro-frontends read/commit/undo on the exact same slice via `$store` / `GetStore('billing')`.

### Hot Reload & Unregistration
- `TBVFederation.LoadRemoteModule(Name, ForceReload)` deduplicates concurrent loads with an in-flight Promise map.
- `TBVFederation.ReloadRemoteModule(Name)` tears down prior `data-bv-mf-remote` styles and reloads the script with a cache-busting timestamp.
- `TBVFederation.UnregisterRemoteModule(Name)` removes DOM script/style artifacts and clears the remote container entry.
