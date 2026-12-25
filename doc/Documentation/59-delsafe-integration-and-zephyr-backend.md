# 59. DelSafe Language Integration & Zephyr Native Backend (`--delsafe`, `bv zephyr`)

> [!WARNING]
> **Experimental / Active Testing Notice:** Both the **DelSafe language (`v0.7.x`)** and the **Zephyr native backend (`v1.0.x`)** are currently **experimental and under active testing**. Although Zephyr's initial 25-module API scope is complete (`v1.0.1`), it is **not yet recommended for critical production workloads** — use **Synopse mORMot 2** (`bv mormot`) for stable production Object Pascal backends today.

BlaiseVue integrates **DelSafe** cleanly into both the reactive frontend workflow and native full-stack backend development, while keeping **Object Pascal** and **DelSafe** 100% interoperable in the same project.

---

## 0. Optional Toolchain Setup (DelSafe, MSYS2 / GCC / Clang & Zephyr)

> [!NOTE]
> **Optional for standard Object Pascal apps:** Standard `bv create`, `bv dev`, `bv build`, `bv npm`, `bv mormot`, and `bv desktop` projects work **without** `delsafec`, MSYS2, or Clang. You only need the tools below if you use `--delsafe`, `<script lang="delsafe" target="wasm">`, `.test.dels`, or `bv zephyr`.

| Feature you want to use | Required tools |
| :--- | :--- |
| **`<script lang="delsafe">` (frontend JS via Pas2JS)** | `delsafec` (`DELSAFEC_PATH` or on `PATH`) |
| **Native `.test.dels` tests & Zephyr `--target=c` (default)** | `delsafec` + **GCC** (`gcc`) + `pkg-config` *(does **not** need `fpc`)* |
| **Zephyr `--target=pascal` builds** | `delsafec` + **Free Pascal** (`fpc`) *(does **not** need `gcc`)* |
| **Browser WebAssembly (`<script lang="delsafe" target="wasm">`)** | `delsafec` + **Clang & LLD** (`clang --target=wasm32`, `lld`) |
| **Zephyr DB, Auth/Crypto & HTTPS Client (`SQLite3`, `PostgreSQL`, `OpenSSL`)** | Native C shared libraries (`sqlite3`, `openssl`, `libpq`) — used by **both** `--target=c` and `--target=pascal` via `extern c` FFI |

> [!TIP]
> **GCC vs. Free Pascal in Zephyr:** `bv zephyr` uses **`--target=c` (GCC `-O3 -flto`) by default** for maximum server throughput, and also compiles 100% cleanly via **Free Pascal** with `bv zephyr build --target=pascal` / `bv zephyr run --target=pascal`. Even when choosing `--target=pascal`, Zephyr's database, OpenSSL crypto, and HTTPS client modules still call the audited native C libraries (`sqlite3`, `libpq`, `libcrypto`, `libssl`) — on Windows, **MSYS2 UCRT64** is simply the easiest way to install `gcc` and all of those compatible DLLs in one step.

### Windows (Recommended: MSYS2 UCRT64)
1. Install **[DelSafe (`delsafec`)](https://github.com/affonsoelias/DelSafe)** and ensure `delsafec.exe` is on your `PATH` (or set `DELSAFEC_PATH`).
2. Install **[MSYS2](https://www.msys2.org/)**, open the **MSYS2 UCRT64** terminal, and install the C/Wasm/Zephyr toolchain in one command:
   ```bash
   pacman -S --needed mingw-w64-ucrt-x86_64-gcc mingw-w64-ucrt-x86_64-clang mingw-w64-ucrt-x86_64-lld mingw-w64-ucrt-x86_64-pkgconf mingw-w64-ucrt-x86_64-sqlite3 mingw-w64-ucrt-x86_64-openssl mingw-w64-ucrt-x86_64-postgresql
   ```
3. Add `C:\msys64\ucrt64\bin` to your Windows `PATH` (or leave it in the default MSYS2 path detected by `delsafec --doctor`).

### Linux (Ubuntu / Debian)
```bash
sudo apt-get update
sudo apt-get install -y fpc gcc build-essential clang lld pkg-config libsqlite3-dev libssl-dev libpq-dev
```

### macOS (Homebrew)
```bash
brew install fpc llvm lld pkg-config sqlite openssl@3 libpq
```
*(Clang also ships with Xcode Command Line Tools: `xcode-select --install`; Homebrew `llvm`/`lld` adds `wasm-ld` for `target="wasm"`.)*

Verify both toolchains at any time:
```bash
delsafec --doctor
bv doctor
```

---

## 1. Scaffolding a DelSafe Full-Stack Frontend (`bv create --delsafe`)

Create a new project where all `.bv` components/views use `<script lang="delsafe">` alongside an DelSafe domain module and an Object Pascal formatter consumed together:

```bash
bv create my-app --delsafe
cd my-app
```

Generated structure (clean `src/services/` layout with no extra top-level `shared/` clutter):

```text
my-app/
├── src/
│   ├── app.bv                    # Root component with <script lang="delsafe"> + router
│   ├── views/
│   │   ├── Home.bv               # <script lang="delsafe" uses="pricing, uFormatters">
│   │   └── About.bv              # <script lang="delsafe">
│   └── services/
│       ├── pricing.dels          # Native DelSafe module (calculateTotal)
│       └── uFormatters.pas       # Pure Object Pascal unit (FormatCurrency)
└── tests/
    ├── services/
    │   ├── pricing.test.dels     # Native DelSafe unit test
    │   └── Formatters.test.pas   # Pascal + Vitest unit test
    └── views/
        ├── Home.test.pas         # Verifies $149.70 rendered via DelSafe + Pascal interop
        └── About.test.pas
```

In `Home.bv`, the template computes `computeTotal(unitPrice, qty)` via DelSafe (`pricing.dels`) and formats the result through Object Pascal (`uFormatters.FormatCurrency`):

```html
<template>
  <div class="home-delsafe">
    <h2>{{ headline() }}</h2>
    <p>DelSafe + Object Pascal interop in action:</p>
    <p class="price-total">{{ FormatCurrency(computeTotal(unitPrice, qty)) }}</p>
  </div>
</template>

<script lang="delsafe" uses="pricing, uFormatters">
  data:
    unitPrice: double = 49.90;
    qty: integer = 3;

  methods:
    function headline() return String is
    begin
      return "Welcome to BlaiseVue + DelSafe";
    end headline;

    function computeTotal(p: Float64; q: Int32) return Float64 is
    begin
      return pricing.calculateTotal(p, q);
    end computeTotal;
</script>
```

---

## 2. Writing `<script lang="delsafe">` Components & Services

When transpiling `.bv` files with `<script lang="delsafe">`:
- `bv transpile` / `bv build` compiles `.dels` modules first into `.blaisevue/generated/<module>.pas` + shared runtime `uDelSafeRuntime.pas`.
- Entries in `uses="..."` are resolved automatically:
  - Matching `.dels` modules generate DelSafe `import <module>;` clauses.
  - Matching `.pas` service units in `src/services/` get thin typed wrappers automatically so reactive templates can invoke Object Pascal functions directly alongside DelSafe methods.
- Inside `<script lang="delsafe">`, BlaiseVue supports both semicolon (`a: Int32; b: Int32`) and comma (`a: Int32, b: Int32`) parameter separators as well as `public` / `private` modifiers (`private` helpers stay encapsulated in `implementation`, while `public` / default routines become template-callable).
- **DelSafe `0.7.0` module rules**: Standalone service/library `.dels` modules without `program Main;` must keep the Object Pascal unit structure (`interface` ... `implementation` ... `end <module>.`), whereas application entrypoints (such as `zephyr_server.dels` or `*.test.dels`) can define a flat file directly ending in `program Main; ... end <module>.`.
- **`bv zephyr init` production defaults**: Generated `server-zephyr/zephyr_server.dels` reads `BLAISE_CORS_ORIGIN` via `Env.GetOr("BLAISE_CORS_ORIGIN", "*")` and guards `ItemPayload.FromJSON` inside `try ... except`, passing `bv test security --strict` cleanly out of the box.
- Scalar return types (`Float64`, `Int32`, `Bool`, `String`) in `methods:` are mapped to typed Pascal wrappers (`Double`, `Integer`, `Boolean`, `string`), allowing direct composition in template expressions.

---

## 3. DelSafe Module Search Paths (`src/services/` & JSON Config)

By default, BlaiseVue discovers `.dels` service modules in:
1. `src/services/` (default location for application `.dels` modules)
2. `shared/` (only if created manually by the developer)

You can also configure additional search directories in either `blaisevue.json`:

```json
{
  "paths": {
    "delsafe": ["src/domain", "packages/delsafe-math"]
  }
}
```

Or inside `package.json`:

```json
{
  "blaisevue": {
    "paths": {
      "delsafe": ["extra_dels"]
    }
  }
}
```

Both `bv transpile` / `bv build`, `bv test`, and `bv zephyr` forward `paths.delsafe` directories to `delsafec` via `-I`. The same `"paths"` block also accepts `"pascal": [...]` to inject extra `-Fu<dir>` Object Pascal unit paths into `bv build`, `bv build --release`, `bv dev`, `bv test`, and `uses="..."` wrappers (see [53. Compiler Search Paths & Legacy Migration](53-compiler-search-paths-and-legacy-migration.md)).

---

## 4. DelSafe Generators (`--delsafe`) & Native `.test.dels` Runner

Pass `--delsafe` (or `-a`) to standard CLI generators:

```bash
bv g s Billing --delsafe         # Creates src/services/Billing.dels + tests/services/Billing.test.dels
bv g c MetricCard --delsafe      # Creates src/components/MetricCard.bv (<script lang="delsafe">) + test
bv g v Reports --delsafe         # Creates src/views/Reports.bv (<script lang="delsafe">) + test
bv g t QuickCheck --delsafe      # Creates tests/services/QuickCheck.test.dels
```

`bv g t <Name>` also performs Smart Detection for existing `src/services/<Name>.dels` modules even without `--delsafe`.

### Executing `bv test` with DelSafe Tests
`bv test [filter] [--no-cache|--fresh]` executes both pipelines automatically:
- `tests/**/*.test.pas` → compiled with `pas2js` and executed with Vitest + JSDOM.
- `tests/**/*.test.dels` → compiled with `delsafec --target=c` (cached incrementally in `generated/tests/.cache/`) and executed natively with dependency hash tracking across all DelSafe search paths.

---

## 5. Native High-Performance Zephyr Backend (`bv zephyr`)

**Zephyr** (`vendor/zephyr`) is BlaiseVue's native HTTP/1.1 + WebSocket server written in DelSafe. It lives in its own isolated **`server-zephyr/`** directory and defaults to port **`8091`**, allowing it to coexist side by side with `server-mormot/` (`8090`) and `server-horse/` (`9000`).

### Initialize Together with `bv create` or Independently
```bash
# Scaffold frontend + Zephyr backend in one step:
bv create my-app --backend=zephyr

# Or add Zephyr to an existing project:
bv zephyr init
```

Generated layout inside `server-zephyr/`:

```text
server-zephyr/
├── delsafe.json            # Zephyr build config ("version": "1.0.0", "backend": "c")
├── .env                    # PORT=8091
├── models.dels             # Domain records with [derive(JSON, Equals)] & contracts
├── zephyr_server.dels      # HTTP/WS router, /health/* probes, /metrics, dist/ SPA hosting & ServePool
└── bin/
    └── zephyr_server.exe   # Native compiled binary (+ auto-bundled runtime DLLs on Windows)
```

### Full-Stack Dev Loop (`bv dev` + `bv zephyr run`) & Connecting `.bv` Components
When developing locally with **HMR on port `8080`** alongside **Zephyr on port `8091`**, `bv dev` (`bin/dev-server.js`) automatically detects `server-zephyr/.env` (`PORT=8091`) and proxies `/api/*`, `/health/*`, `/metrics`, `/rpc`, `/openapi.json`, and WebSocket `/ws` upgrades straight to Zephyr (`http://127.0.0.1:8091`). That means your `.bv` components use **identical relative URLs** in both `bv dev` (`:8080`) and production (`bv zephyr run` / `bv zephyr deploy`):

```bash
# Terminal 1 — Start native Zephyr backend (port 8091):
bv zephyr run

# Terminal 2 — Start BlaiseVue frontend HMR dev server (port 8080 -> auto-proxies /api/* & /ws to 8091):
bv dev
```

Inside any `.bv` view or component (Object Pascal or `<script lang="delsafe">`):
```html
<script>
Type
  THealthState = Class
  Public
    statusMsg: String;
    procedure CheckApi;
    procedure SendItem(itemName: String);
  End;

Procedure THealthState.CheckApi;
Begin
  statusMsg := 'Checking...';
  // Works on BOTH http://localhost:8080 (bv dev proxy) AND http://localhost:8091 (bv zephyr run)!
  asm
    fetch('/api/health')
      .then(r => r.json())
      .then(d => { self.statusMsg = d.engine + ' ' + (d.version || '1.0.0') + ' (' + d.status + ')'; })
      .catch(e => { self.statusMsg = 'Offline: ' + e.message; });
  end;
End;

Procedure THealthState.SendItem(itemName: String);
Begin
  asm
    fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: itemName, qty: 1 })
    }).then(r => r.json()).then(d => console.log('Created via Zephyr:', d));
  end;
End;
</script>
```
*(You can override the dev proxy target anytime with `BV_API_PROXY=http://127.0.0.1:9000 bv dev`.)*

### Static SPA Hosting & SPA-Compatible OWASP Security Headers
- When `zephyr_server` starts, it automatically locates `dist/` (`--dist <dir>`, `./dist`, `../dist`, or `../../dist`), serves static assets with MIME detection (`.html`, `.js`, `.css`, `.json`, `.svg`, `.wasm`, images), and falls back to `index.html` for client-side SPA routes (while skipping `/api` and `/api/`).
- Security headers in `vendor/zephyr/src/zephyr_security.dels` include an SPA-compatible `Content-Security-Policy` allowing `script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'`, `style-src 'self' 'unsafe-inline'`, `connect-src 'self' ws: wss:`, and `frame-ancestors 'none'`.
- Launching `bv zephyr run` auto-builds `dist/` first if `dist/index.html` is missing and prints a clickable startup summary (`http://localhost:8091/`, `/api/health`, `/api/items`, `/health/live`, `/health/ready`, `/metrics`, `ws://localhost:8091/ws`).
- Running `bv zephyr deploy --zip` packages `dist/`, the stripped `-O3 -flto` executable, bundled runtime DLLs (`libsqlite3-0.dll`, `libcrypto-*.dll`, `libssl-*.dll`), `start.bat`/`start.sh`, plus `Caddyfile`, `nginx.conf`, `zephyr.service`, `install-windows-service.ps1`, and `Dockerfile` inside `deploy/server-zephyr/` (`deploy-zephyr.zip`).

### Zephyr CLI Reference

| Command | Flags / Options | Action / Output |
|---|---|---|
| `bv zephyr init` | - | Scaffolds isolated backend in `server-zephyr/` (port `8091`, `backend: "c"` by default) |
| `bv zephyr build` | `[--target=c\|pascal] [--release\|--debug]` | Compiles `server-zephyr/bin/zephyr_server[.exe]` (defaults to `c --release`) |
| `bv zephyr run` | `[--port <p>] [--target=c\|pascal] [--debug]` | Auto-builds `dist/` if needed, compiles & launches server (defaults to `c`) |
| `bv zephyr deploy` | `[--zip] [--port <p>] [--out <dir>]` | Builds `dist/` + release binary into `deploy/server-zephyr/` |
| `bv zephyr status` | - | Displays SDK, `delsafec`, binary, and port status |
| `bv zephyr remove` | `[-y\|--yes]` | Safely removes `server-zephyr/`, `bin/server-zephyr/`, and `deploy/server-zephyr/` |

### Dev (`--target=pascal`) vs. Production (`--target=c --release`) & Benchmarks

Although `bv zephyr` defaults to **`--target=c --release`** (`GCC -O3 -flto -s`), you can freely use **`--target=pascal`** during development and **`--target=c --release`** for production deployment:

| Stage / Need | Command | Behavior & Measured Performance |
| :--- | :--- | :--- |
| **Fast Dev Build** | `bv zephyr run --target=pascal` | Faster compile/link turnaround; virtually tied on HTTP/SQLite/PostgreSQL I/O (~5–13% difference in local tests) because both produce native binaries calling the same C libraries (`sqlite3`, `libpq`, `openssl`). |
| **Peak CPU / Prod** | `bv zephyr deploy` *(default `c --release`)* | Enables GCC `-O3 -flto -s` for peak CPU throughput on heavy JSON, gzip compression, and PDF generation. |
| **Parity & Benchmarks** | `delsafec test --diff` · `benchmarks/run_benchmarks.ps1` | Reproduces C99 vs. Free Pascal throughput numbers locally (`--self-test-only` or full load via `bombardier`/`wrk`/Node fallback). See [Zephyr Benchmarks Guide](../../vendor/zephyr/benchmarks/README.md). |

---

## 6. Zephyr Complete Course & Module Guides (`vendor/zephyr/doc/`)

Zephyr ships with its own dedicated documentation hub and **15-module Zero-to-Production course** written in the exact same step-by-step style as the BlaiseVue Course:

- 👉 **[Zephyr Documentation Hub](../../vendor/zephyr/doc/README.md)**
- 🎓 **[Zephyr Complete Course (15 Modules)](../../vendor/zephyr/doc/Course/README.md)** — Covers HTTP/1.1 routing & groups, onion middleware, WebSockets & SSE, worker pools & reverse-proxy hardening, SQLite3 & PostgreSQL (`libpq`) Query Builder, fluent ORM & 1-line Auto-REST, interface-based SOA + JSON-RPC 2.0 / binary `ZRPC` + OpenAPI 3.1 / Swagger UI, audited OpenSSL 4.1 cryptography (`ZephyrCrypto`), enterprise JWT/JWKS/OIDC/RBAC/CSRF/audit chains (`ZephyrAuth`), cache/Redis/jobs/DDD/PDF (`v0.7.0`), ring logs/Prometheus/OTLP (`v0.8.0`), and clustering/TLS 1.3/deploy (`v0.9.0–v1.0.0 LTS`).
- 🐎 **[Zephyr for Horse Developers](../../vendor/zephyr/doc/Guides/zephyr-for-horse-developers.md)** · 🏛️ **[Zephyr for mORMot 2 Developers](../../vendor/zephyr/doc/Guides/zephyr-for-mormot2-developers.md)** — Side-by-side migration guides.
- 🔒 **[API Stability (v1.0.0 LTS)](../../vendor/zephyr/API_STABILITY.md)** · 🛡️ **[Security Audit](../../vendor/zephyr/SECURITY_AUDIT.md)** · 🗺️ **[Zephyr Roadmap](../../vendor/zephyr/ROADMAP.md)** · **[Zephyr Changelog](../../vendor/zephyr/CHANGELOG.md)**
