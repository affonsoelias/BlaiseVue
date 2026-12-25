# ⚡ WebAssembly Acceleration Engine (`BVWasm`)

BlaiseVue provides native support for **WebAssembly (Wasm)**, enabling high-performance computation directly in the browser with near-native binary execution speeds (2x to 10x faster than pure JavaScript).

---

## 🌟 Why WebAssembly in BlaiseVue?

While the standard Pas2JS pipeline generates clean, optimized JavaScript, certain client-side operations benefit immensely from direct binary execution:
- High-frequency mathematical computations and cryptography.
- Complex data sorting, array transformations, and large dataset filtering (100,000+ records).
- Physics simulations, canvas graphics, and image processing.

BlaiseVue bridges Object Pascal to WebAssembly via `core/BVWasm.pas` and provides the reactive `$wasm` helper across all templates and component scopes.

---

## 🚀 The `$wasm` API

The `$wasm` helper is automatically injected into all component contexts and is accessible globally via `window.__BV_CORE__.wasm`.

### 1. `TBVWasm.IsSupported: Boolean`
Checks if the current browser or runtime environment supports WebAssembly:
```pascal
if TBVWasm.IsSupported then
  WriteLn('WebAssembly is ready!');
```

### 2. `TBVWasm.Call(ModuleName, FuncName, Args): JSValue`
Executes an exported Wasm function:
```pascal
var
  Answer: Integer;
begin
  Answer := Integer(TBVWasm.Call('math', 'add', TJSArray.new(15, 27))); // 42
end;
```

In `.bv` templates:
```html
<template>
  <div class="card">
    <h3>Accelerated Fibonacci</h3>
    <p>Fib(15) = {{ $wasm.call('math', 'fib', 15) }}</p>
    <p>Is 97 Prime? {{ $wasm.call('math', 'isPrime', 97) ? 'Yes' : 'No' }}</p>
  </div>
</template>
```

### 3. `TBVWasm.Benchmark(ModuleName, FuncName, Args, Iterations): JSValue`
Runs execution timing comparisons between WebAssembly and equivalent JavaScript:
```pascal
var
  Stats: JSValue;
begin
  Stats := TBVWasm.Benchmark('math', 'fib', 18, 10000);
  {
    Returns:
    {
      module: 'math',
      func: 'fib',
      iterations: 10000,
      wasmDurationMs: 3.8,
      jsDurationMs: 18.2,
      speedup: '4.8x',
      result: 2584
    }
  }
end;
```

### 4. Loading Any External `.wasm` File in Pure Object Pascal (`TBVWasm.LoadFromUrl`)
If you already compiled a `.wasm` binary outside DelSafe (for example from C, Rust, Zig, or FPC `wasm32`) and placed it under `public/wasm/custom.wasm` (or `dist/wasm/custom.wasm`), pure Object Pascal components can load and invoke it directly without DelSafe or Clang:

```pascal
// Inside component `mounted:` (Object Pascal)
TBVWasm.LoadFromUrl('custom', '/wasm/custom.wasm');

// Later inside template or Pascal methods
Answer := Integer(TBVWasm.Call('custom', 'computeHash', TJSArray.new(42)));
```

---

## 🗺️ Execution Architecture Matrix (Web, Mobile, Desktop & Server)

Because BlaiseVue separates **UI reactivity** (`Pas2JS`) from **compute/system layers**, you can pick the simplest tool for each target without rebuilding your UI:

| Architecture | UI & Reactive State | Heavy Client Compute | Native Hardware / OS & Persistence |
| :--- | :--- | :--- | :--- |
| **🌐 Web SPA (`dist/`)** | `Pas2JS` (JavaScript) | `<script lang="delsafe" target="wasm">` (`.wasm` via Clang) | Browser Web APIs (`fetch`, IndexedDB, Web Workers, `$api`, `$ws`) |
| **📱 Mobile (`bv capacitor`)** | `Pas2JS` inside Capacitor WebView (Android & iOS) | `<script lang="delsafe" target="wasm">` (works offline inside APK/IPA!) + optional Web Worker | Official Capacitor plugins installed with `bv npm install @capacitor/*` (Camera, GPS, Biometrics, Filesystem, `@capacitor-community/sqlite`) |
| **🖥️ Desktop (`bv desktop`)** | `Pas2JS` inside WebUI lightweight window | `<script lang="delsafe" target="wasm">` **or** direct Free Pascal RPC | Full native Free Pascal via `this.$desktop.rpc.call(...)` in `desktop/uDesktopBridge.pas` (native OS APIs, files, DLLs, threads) |
| **⚡ Server / Edge** | N/A (API / SSR / Static SPA host) | **Zephyr** (`delsafec --target=c` / FPC), **mORMot 2** / **Horse** (native FPC), or **BlaiseEdge** (`ppcrosswasm32 -Twasi`) | Full native OS, TCP sockets, PostgreSQL, SQLite3, OpenSSL, filesystem (or WASI sandbox in Cloudflare/Fastly) |

---

## 💻 Step-by-Step: Writing a `<script lang="delsafe" target="wasm">` Component

You do **not** need to write C or configure Clang flags manually. Write pure DelSafe compute functions inside a `.bv` component (e.g., `src/components/WasmFib.bv`) and set `target="wasm"`:

```html
<template>
  <div class="calc-card">
    <h3>Wasm Compute Demo</h3>
    <p>Fib(12) from WebAssembly: <strong>{{ fibFast(12) }}</strong></p>
  </div>
</template>

<script lang="delsafe" target="wasm">
  methods:
    // Compiled directly to .wasm via delsafec emit wasm -> Clang wasm32 (-nostdlib)
    function fibFast(x: Int32) return Int32 is
    var
      a, b, tmp, i: Int32;
    begin
      if x <= 1 then return x; end if;
      a := 0;
      b := 1;
      i := 2;
      while i <= x do
        tmp := a + b;
        a := b;
        b := tmp;
        i := i + 1;
      end while;
      return b;
    end fibFast;
</script>
```

> [!NOTE]
> **Keep `target="wasm"` modules pure:** Because `delsafec emit wasm` compiles with `-nostdlib` (`clang --target=wasm32`), methods inside `target="wasm"` should be pure compute functions (`Int32`, `Int64`, `Float64`, `Bool`) without DOM access (`this.*`) or JS `asm` blocks. Any parent Object Pascal `.bv` view handles `data:`, `@click`, `$api`, and Capacitor plugins, and passes inputs to the Wasm module (via template arguments or `TBVWasm.Call('WasmFib', 'fibFast', TJSArray.new(n))`).

What `bv build` / `bv dev` does automatically for `WasmFib.bv`:
1. Extracts the DelSafe compute functions into `.blaisevue/tmp/WasmFib_wasm.dels`.
2. Compiles it with `delsafec emit wasm` → Clang `--target=wasm32` into `.blaisevue/wasm/WasmFib.wasm` + `.wasm.json` manifest (cached by content hash).
3. Injects `TBVWasm.LoadFromUrl('WasmFib', '/wasm/WasmFib.wasm')` into `mounted` and wraps exported functions for template/Pascal calls.
4. Copies all `.wasm` binaries into `dist/wasm/` so **Web**, **Capacitor Mobile**, and **Desktop** all ship the compiled `.wasm` automatically.

> [!TIP]
> **Using Wasm in a Web Worker (Zero UI Freeze):** For very long calculations (sorting 100k+ records, image filtering, offline sync crunching) on Web or Mobile Capacitor, instantiate the `.wasm` bytes inside a standard browser `Worker` via `postMessage` so animations stay at 60 FPS while the main thread continues calling Capacitor plugins or updating the UI.

---

## 🔧 How BlaiseVue Builds `.wasm` Files (Clang vs FPC)

BlaiseVue supports **two independent WebAssembly compilation pipelines**, depending on whether you are accelerating **frontend `.bv` components** in the browser or compiling **serverless/edge Pascal microservices**:

### 1. Browser Components via DelSafe + Clang (`<script lang="delsafe" target="wasm">`)
When a component uses `<script lang="delsafe" target="wasm">`:
1. `bv` extracts the component logic into `.blaisevue/tmp/<Comp>_wasm.dels` and runs:
   ```bash
   delsafec emit wasm <Comp>_wasm.dels -o .blaisevue/wasm/<Comp>.wasm --manifest
   ```
2. `delsafec` emits freestanding C code and compiles it with **Clang + LLD** (`--target=wasm32 -O2|-O3 -nostdlib -Wl,--no-entry -Wl,--export-all`).
3. `bv` reads the generated `.wasm.json` manifest, wires `TBVWasm.LoadFromUrl('<Comp>', '/wasm/<Comp>.wasm')` into the component's `mounted` lifecycle, generates typed Pascal wrapper calls, and copies `.blaisevue/wasm/*.wasm` into `dist/wasm/` during `bv build`.

- **Required only for `target="wasm"` components:** `delsafec` + **Clang (`--target=wasm32`)** and **LLD** (`mingw-w64-ucrt-x86_64-clang` + `mingw-w64-ucrt-x86_64-lld` in MSYS2 UCRT64 on Windows, or `clang` + `lld` on Linux/macOS). Standard Pascal `.bv` apps and `<script lang="delsafe">` (Pas2JS mode) do **not** require Clang.

### 2. Edge / WASI Microservices via FPC (`bv edge build`)
For serverless backends in `server-edge/server.pas` (Object Pascal targeting `wasm32-wasi`):
- `bv edge build` locates **`ppcrosswasm32`** (`BLAISE_WASM32_COMPILER`, `PATH`, beside FPC, or FPCUPdeluxe directories such as `C:\fpcupdeluxe` / `C:\FPC_Trunk_wasm32`) and compiles directly with:
  ```bash
  ppcrosswasm32 -Twasip1 -O2 -o dist/edge/server.wasm server.pas
  ```
- If `ppcrosswasm32` is not installed (and `--strict-wasm` is not passed), `bv edge build` falls back cleanly to standard `fpc` native compilation so you can test routes immediately. See **[62. Serverless Edge Computing](62-serverless-edge-blaiseedge.md)**.

> [!TIP]
> **Recommended Setup While `ppcrosswasm32` Is Not Yet in FPC `stable` or Bundled:** Install **`Only FPC` (`trunk`)** with **`Cross: wasm32` + `wasip1`** via **[FPCUPdeluxe](https://github.com/LongDirtyAnimAlf/fpcupdeluxe/releases)** into a dedicated side-by-side folder (e.g. `C:\FPC_Trunk_wasm32`) so your main Lazarus `stable` (`3.2.2`) remains untouched. Windows auto-detects `C:\FPC_Trunk_wasm32`, `C:\FPC_wasm32`, and `C:\fpcupdeluxe`; for custom folders (or Linux/macOS), run `bv path set wasm32 <path> --global`. See **[02. Installation](02-installation.md)** and **[62. Serverless Edge Computing](62-serverless-edge-blaiseedge.md)**.

---

## 🛠️ CLI Benchmarking (`bv wasm`)

You can inspect and benchmark the WebAssembly subsystem directly from the CLI:

```bash
# Check Wasm target and loaded modules
bv wasm info

# Run automated speedup benchmarks
bv wasm benchmark
```

Output:
```text
=== BlaiseVue WebAssembly Engine ===
Running WebAssembly vs JavaScript benchmark...
  Module: math.fib(18)
  Iterations: 10,000
  Results:
    - JS Duration:   ~18.2 ms
    - Wasm Duration: ~3.8 ms
    - Speedup:       4.8x faster!
```
