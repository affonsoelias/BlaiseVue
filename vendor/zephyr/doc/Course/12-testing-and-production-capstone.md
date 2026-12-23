# 🏆 Module 12: Zero-Socket Testing, Parity Diffing & Full-Stack Capstone
**Test routes, middlewares, ORMs, SOA, and RBAC in milliseconds without opening TCP ports, verify C99/FPC parity, and connect BlaiseVue.**

Professional backend teams never deploy on guesswork. In this final module, you will master Zephyr's zero-socket testing engine, run cross-compiler parity verification, and connect everything together with a **BlaiseVue full-stack project**.

---

## 🧪 1. Zero-Socket In-Memory Testing (`ZephyrTestClient`)

Why spend seconds waiting on OS TCP ports and timers in unit tests when you can exercise your **exact middleware pipeline, router, JSON guards, ORM, SOA, and RBAC** in memory in **under 1 millisecond per test**?

```delsafe
var
    srv: ZephyrServer;
    cli: ZephyrTestClient;
    res: Response;
begin
    srv := NewServer(18500);
    srv.Use(MiddlewareRequirePermission(borrow rbac, borrow hs_secret, 0, "orders:write"));
    srv.Post("/api/orders", HandleCreateOrder);

    cli := NewTestClient(borrow srv);

    // 1. Unauthenticated -> 401
    Assert(cli.Post("/api/orders", "{}").status = 401);

    // 2. Authenticated with Bearer JWT -> 200 (chaining directly supported!)
    res := cli.WithBearer(alice_jwt).WithIp("10.0.0.5").Post("/api/orders", "{\"sku\":\"NVME-1\"}");
    Assert(res.status = 200);
end
```

Notice `ZephyrTestClient` supports `.WithBearer(...)`, `.WithAuth(...)`, `.WithHeader(...)`, `.WithIp(...)`, `.Get(...)`, `.Post(...)`, `.Put(...)`, `.Patch(...)`, `.Del(...)`, and `.RequestWithHeaders(...)`.

---

## ⚖️ 2. Dual-Backend Testing & Differential Parity (`--diff`)

In `vendor/zephyr/` (or any DelSafe project with `tests/`):

```bash
# Run unit tests compiled with BOTH Free Pascal AND GCC C99:
delsafec test --target=all

# Run Differential Testing (confirms FPC stdout & exit code == GCC C99 stdout & exit code):
delsafec test --diff
```

And from the BlaiseVue root repository, `bv test --sdk fullstack` runs **all 8 Vitest/Pas2JS frontend fullstack suites PLUS Zephyr's dual-backend suite** in one command!

---

## 🚀 3. Building & Deploying for Production (`bv zephyr`) — FPC vs. C99

Both `bv zephyr` and `vendor/zephyr/delsafe.json` default to **`--target=c`** (`--release` GCC `-O3 -flto`), while **`--target=pascal`** (Free Pascal) is always available for faster local compiles:

```bash
# Fast local development (Free Pascal backend, optional) OR default C99:
bv zephyr run --port 8091 --target=pascal
bv zephyr run --port 8091                   # default: --target=c

# Release native C99 executable (-O3 -flto -s) + dist/ bundle in deploy/server-zephyr/:
bv zephyr deploy --zip --port 8091
```

| Stage | Recommended Backend | Performance & Build Behavior |
| :--- | :--- | :--- |
| **Local Dev** | `--target=pascal` *(or default `c --debug`)* | Faster compile/link turnaround; nearly identical speed (~5–13% diff) on HTTP/SQLite/PostgreSQL I/O since both use native binaries and the same C DLLs. |
| **Production** | `--target=c` *(with `--release` `-O3 -flto -s`)* | Best choice for heavy CPU loops, gzip compression, and large JSON/PDF workloads thanks to GCC LTO/vectorization. |

Look at what your `deploy/server-zephyr/` artifact contains:
- One tiny stripped native binary (`zephyr_server.exe` / `zephyr_server`)
- Any auto-bundled runtime DLLs (`libsqlite3-0.dll`, `libcrypto-4-x64.dll`, `libssl-4-x64.dll`, `libpq.dll`)
- Your compiled `dist/` BlaiseVue frontend static bundle

### Running the Official Benchmark Comparison (`C99` vs. `Free Pascal`)
Inside `vendor/zephyr/`:
```powershell
# Compile both binaries and verify parity self-tests:
.\benchmarks\run_benchmarks.ps1 -SelfTestOnly

# Run full throughput benchmark (uses bombardier/wrk if on PATH, else Node fallback):
.\benchmarks\run_benchmarks.ps1 -Threads 4 -Connections 64 -Duration 10s
```
*(On Linux/macOS, run `./benchmarks/run_benchmarks.sh`. Full methodology and measured baseline tables are in [benchmarks/README.md](../../benchmarks/README.md).)*

---

## 🏗️ 4. Capstone Enterprise Exercise: Inventory & Order Hub

Combine **all 12 Modules** to build a complete **Full-Stack Inventory & Order Hub** in `server-zephyr/`:

1. **Database & Auto-REST (Modules 06–07):**
   - Model a `products` table using `NewSchema("products").Id("id").UniqueText("sku").Text("title", false).Float("price", false).WithTimestamps().WithSoftDelete().WithVersioning()`.
   - Mount `AutoRestSqlite` (or `AutoRestPostgres`) under `/api/products`.
2. **Typed SOA Service + Binary ZRPC + Swagger UI (Modules 08–09):**
   - Create `OrderService` with `Quote` validated by `SoaParamDto("order", "OrderInput", true)` and `ValidatedTotal` (`contract require`).
   - Mount `MountSoaRegistry`, `MountSoaWebSocket(..., "/ws/soa", ...)`, and `MountOpenApiDocs` so `http://localhost:8091/docs` documents **both** your Auto-REST table and SOA RPC methods!
   - Generate BlaiseVue frontend client proxies using `GenerateBlaiseVueClientCode`.
3. **Enterprise Security (Modules 10–11):**
   - Hash user passwords with `CryptoArgon2idHash`.
   - Protect `POST`/`PUT`/`DELETE` routes with `MiddlewareRequirePermission` + `MiddlewareCsrfGuard`.
   - Record sensitive admin changes via `AppendSecurityAudit` and verify with `VerifySecurityAuditChain`.
4. **Hardening & Verification (Modules 05 & 12):**
   - Enable `MiddlewareTrustedProxy`, `MiddlewareCompression`, `ServePool`, and `ShutdownController`.
   - Write an end-to-end `ZephyrTestClient` suite verifying `401`, `403`, `409`, `422`, `200`, and `/openapi.json`, and run `delsafec test --target=all` + `delsafec test --diff`!

---

## 🌟 Where to Go Next?

- **Continue to Track 5 (`v0.7.0 – v1.0.0 LTS`):** [Next → Module 13: Caching, Background Jobs, DDD/CQRS, Webhooks & PDF Reports](13-caching-jobs-ddd-and-reporting.md)
- **[Zephyr Documentation Hub](../README.md)** · **[Horse Guide](../Guides/zephyr-for-horse-developers.md)** · **[mORMot 2 Guide](../Guides/zephyr-for-mormot2-developers.md)**
- **[BlaiseVue Complete Course](../../../../doc/Course/README.md)** — Connect `.bv` components and `BVRpc` proxies to your Zephyr backend!

**Course Navigation:** [← Module 11](11-enterprise-auth-rbac-and-audit.md) | [Course Hub](README.md) | **Next →** [Module 13: Caching, Jobs, DDD & Reporting](13-caching-jobs-ddd-and-reporting.md)
