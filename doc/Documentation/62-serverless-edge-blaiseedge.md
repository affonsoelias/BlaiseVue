# ☁️ 62. Serverless Edge Computing (`bv edge` / BlaiseEdge)

**BlaiseEdge** compiles Object Pascal microservices directly into WebAssembly System Interface (`wasm32-wasi`) binaries (with an automatic native FPC fallback when `ppcrosswasm32` is not installed) and runs them behind a zero-dependency HTTP-to-WASI gateway ([bin/edge-server.js](../../bin/edge-server.js)) or deploys to **Cloudflare Workers** and **Fastly Compute**.

> [!NOTE]
> **Separation of Concerns:** `bv wasm <info|benchmark>` (`core/BVWasm.pas` / `$wasm`) remains strictly dedicated to client-side in-browser numeric/cryptographic acceleration. `bv edge` owns server-side/serverless microservices (`server-edge/` -> `dist/edge/`) and client bridge `core/BVEdge.pas` (`$edge`).

---

## 🛠️ 1. CLI Commands (`bv edge`)

```bash
bv edge init [name] [--provider=cloudflare|fastly|all]
bv edge build [--release|--debug] [--strict-wasm] [--native]
bv edge run [--port 8787]
bv edge deploy [--provider=cloudflare|fastly] [--dry-run]
bv edge status
bv edge remove [-y]
```

### Generated Microservice Structure (`server-edge/`)
1. **`server-edge/uBVEdgeRuntime.pas`**: Pure Object Pascal micro-framework (`uses SysUtils, Classes, StrUtils` only — zero socket or OS-specific units for clean `wasm32-wasi` compatibility) featuring:
   - `TBVEdgeApp`: Route matching (`Get`, `Post`, `Put`, `Delete`, `:id` path parameters) and mORMot-style SOA RPC dispatch (`RegisterRpcService('EchoService', 'Ping', ...)` handling both `POST /api/rpc/<Service>.<Method>` and `POST /api/rpc`).
   - `TBVEdgeRequest` / `TBVEdgeResponse`: Clean JSON parsing (`JsonField`, `GetParam`) and response helpers (`Json`, `Text`, `ErrorJson`).
   - `RunWasiStdio`: Reads the normalized HTTP request JSON envelope from `Input` and writes `{ "status", "headers", "body" }` to `Output`.
2. **`server-edge/server.pas`**: Ready-to-run starter routes (`/api/health`, `/api/edge/info`, `/api/items/:id`, and `EchoService.Ping`).
3. **Edge Provider Templates**: `edge.json`, `wrangler.toml`, `worker.mjs` (Cloudflare Workers fetch wrapper), and `fastly.toml` (Fastly Compute manifest).

---

## ⚡ 2. `wasm32-wasi` Compilation & Native Fallback

When running `bv edge build`:
- If `ppcrosswasm32` (`FindFPCWasm32Cross`) is available (`BLAISE_WASM32_COMPILER`, `blaisevue.json` / `~/.blaisevue/toolchains.json` via `bv path set wasm32`, `PATH`, beside FPC, or in `C:\fpcupdeluxe` / `C:\FPC_Trunk_wasm32` / `C:\FPC_wasm32`), BlaiseVue auto-detects `-Twasip1` (FPC 3.3.1+) or `-Twasi` and compiles **`dist/edge/server.wasm`**.
- If `ppcrosswasm32` is not installed (unless `--strict-wasm` is passed), BlaiseVue compiles `server-edge/server.pas` via standard Free Pascal into **`dist/edge/server-native[.exe]`** so developers can test routes, JSON-RPC handlers, and gateway telemetry immediately.

### Recommended: Installing `ppcrosswasm32` Side-by-Side (While Not Yet in FPC Stable)

Because `wasm32-wasip1` is **not yet part of Free Pascal `stable` (`3.2.2`)** or bundled with BlaiseVue, we recommend installing it in an isolated folder alongside your existing Lazarus installation using **[FPCUPdeluxe](https://github.com/LongDirtyAnimAlf/fpcupdeluxe/releases)**:

1. Open **FPCUPdeluxe**, set a dedicated install path such as **`C:\FPC_Trunk_wasm32`** (or `~/FPC_Trunk_wasm32` on Linux/macOS), and click **`Set install path`**.
2. On the **`Basic`** tab, choose **`FPC version: trunk`** (`3.3.1+`) and click **`Only FPC`** (no need to install a second Lazarus IDE).
3. On the **`Cross`** tab, select **`CPU: wasm32`** + **`OS: wasip1`**, then click **`Install compiler`**.
4. Verify detection and build a strict WASI binary:
   ```bash
   bv path toolchains            # Confirms wasm32 (auto-detected on C:\FPC_Trunk_wasm32 / C:\FPC_wasm32 / C:\fpcupdeluxe)
   # If installed in another directory (or on Linux/macOS):
   bv path set wasm32 <path-to-FPC_Trunk_wasm32> --global
   # (Or set the BLAISE_WASM32_COMPILER environment variable)

   bv doctor                     # Shows [v] FPC wasm32-wasi: ...
   bv edge build --strict-wasm   # Produces dist/edge/server.wasm (X-BlaiseEdge-Runtime: wasm32-wasi)
   ```

Your daily Lazarus `stable` IDE, packages, layouts, `bv mormot`, and `bv desktop` stay completely isolated and unchanged. See also **[02. Installation & Environment Setup](02-installation.md)**.

---

## 🌐 3. Local HTTP-to-WASI Gateway (`bin/edge-server.js`)

Start the gateway with `bv edge run --port 8787`:
- Uses Node's built-in **`node:wasi` (`WASI` `preview1`)** with `WebAssembly.Module` caching keyed by file `mtimeMs` and size (hot-reloading automatically when `server.wasm` changes).
- Falls back automatically to `dist/edge/server-native[.exe]` when only the native fallback binary is present.
- Emits response telemetry headers on every call:
  - `X-Powered-By: BlaiseEdge`
  - `X-BlaiseEdge-Runtime: wasm32-wasi` or `native-pascal`
  - `X-BlaiseEdge-Time-Ms: <duration>`
  - `Access-Control-Allow-Origin: *` (`OPTIONS` returns `204`)

---

## 💻 4. Opt-In Frontend Bridge (`core/BVEdge.pas` / `$edge`)

Frontend `.bv` views can call edge functions cleanly in pure Pascal without adding overhead to non-edge projects:

```pascal
<script uses="BVEdge">
  data:
    edgeStatus: string = 'checking';
    echoText: string = '';

  mounted:
  begin
    EdgeSetBaseUrl('http://localhost:8787');
    EdgeHealth;
  end;

  methods:
    procedure pingEdge;
    begin
      EdgeRpc('EchoService', 'Ping', TJSObject.new);
    end;
</script>
```
Available via `TBVEdge` (`core/BVEdge.pas`), top-level helpers (`EdgeSetBaseUrl`, `EdgeFetch`, `EdgeRpc`, `EdgeHealth`), and reactive `this.$edge`.
