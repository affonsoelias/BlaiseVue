# 🏛️ Zephyr for mORMot 2 Developers

If you love **[Synopse mORMot 2](https://github.com/synopse/mORMot2)** for its all-in-one enterprise architecture — ORM, interface-based SOA, JWT/RBAC, OpenSSL cryptography, high-speed logging (`TSynLog`), caching, reporting, and clustering — **Zephyr** brings that same batteries-included philosophy into **DelSafe** with compile-time borrow safety and dual **GCC C99 (`-O3 -flto`) + Free Pascal** execution.

*(And inside **BlaiseVue**, `bv mormot` and `bv zephyr` remain coequal, independent backends — choose either or run both side by side.)*

---

## 🗺️ Enterprise Architecture Mapping (`mORMot 2` -> `Zephyr`)

| Enterprise Pillar | mORMot 2 (`Object Pascal`) | Zephyr `v1.0.0` (`DelSafe` — FPC & C99) | Module |
| :--- | :--- | :--- | :--- |
| **HTTP Server & Thread Pool** | `THttpAsyncServer` / `TRestHttpServer` | `ZephyrServer` + `ServePool` + `ShutdownController` | [zephyr.dels](../../src/zephyr.dels) |
| **SQL & Multi-DB Drivers** | `TSynDBSQLite3`, `TSynDBPostgres`, `TOrmModel` | `QueryBuilder`, `SqlitePool`, `PgPool` (`libpq`), `SAVEPOINT` | [zephyr_sqlite.dels](../../src/zephyr_sqlite.dels) · [zephyr_pg.dels](../../src/zephyr_pg.dels) |
| **ORM, Migrations & Auto-REST** | `TOrm`, `CreateMissingTables`, `TRestServerDB` | `OrmSchema`, `AutoMigrateSqlite`/`Postgres`, `AutoRest*`, optimistic versioning | [zephyr_orm.dels](../../src/zephyr_orm.dels) · [zephyr_pg_orm.dels](../../src/zephyr_pg_orm.dels) |
| **Interface-Based SOA & RPC** | `ServiceDefine`, `IInvokable`, JSON-RPC / WebSockets | `SoaRegistry`, JSON-RPC 2.0, BlaiseVue `BVRpc`, binary `ZRPC v1`, `SoaWsHub` | [zephyr_soa.dels](../../src/zephyr_soa.dels) |
| **OpenAPI & Client Codegen** | Mustache wrappers / client units | Unified `/openapi.json` + Swagger `/docs`, BlaiseVue/Delphi/FPC proxy codegen | [zephyr_open_api.dels](../../src/zephyr_open_api.dels) |
| **Cryptography (`libsodium`/OpenSSL)** | `mormot.crypt.*` | `ZephyrCrypto` strictly via OpenSSL 4.1 `libcrypto` (`Argon2id`, `AES-GCM`, `ChaCha20`, `Ed25519`/`RSA`/`ECDSA`) | [zephyr_crypto.dels](../../src/zephyr_crypto.dels) |
| **JWT, Sessions, RBAC & Audit** | `TRestServerAuthentication*`, `TSecAuth*` | `ZephyrJwt*`, `SessionManager`, `JwksCache`, OIDC PKCE, `RbacPolicy`, CSRF, lockout, HMAC audit chain | [zephyr_auth.dels](../../src/zephyr_auth.dels) |
| **High-Speed Logging** | `TSynLog` (ring/rotation/archive) | `ZephyrLog` (mutex ring buffer, JSON/text, UTC/size rotation, `.log.gz` archiving, `X-Request-Id`) | [zephyr_log.dels](../../src/zephyr_log.dels) |
| **In-Memory Cache & Redis** | `TSynDictionary` / cache / PubSub | `ZephyrCache` (lock-striped LRU+TTL+tags) & Redis/Valkey RESP2 client | [zephyr_cache.dels](../../src/zephyr_cache.dels) |
| **Events, Jobs, DDD & PDF** | SOA queues, `TSynMustache`, `TPdfDocument` | `EventBus`, persistent `JobQueue` + DLQ + `CronRunner`, `AggregateRoot` + `UnitOfWork` + `CqrsBus`, Mustache + PDF 1.4 | [zephyr_jobs.dels](../../src/zephyr_jobs.dels) · [zephyr_ddd.dels](../../src/zephyr_ddd.dels) · [zephyr_report.dels](../../src/zephyr_report.dels) |
| **Observability & Clustering** | Prometheus / OTel / replication | Prometheus `/metrics`, `/health/live`/`ready`, `traceparent` + OTLP, `ServiceRegistry`, `LoadBalancer`, `CircuitBreaker`, `DbClusterRouter` | [zephyr_telemetry.dels](../../src/zephyr_telemetry.dels) · [zephyr_cluster.dels](../../src/zephyr_cluster.dels) |

---

## 🔄 Side-by-Side Translation Patterns

### 1. ORM Schema, Auto-Migration & 1-Line Auto-REST

**mORMot 2 mindset (`TOrm` + `CreateMissingTables` + Auto-REST endpoints):**
```delsafe
var
    schema: OrmSchema;
begin
    schema := NewSchema("products")
        .Id("id")
        .UniqueText("sku")
        .Text("title", false)
        .Float("price", false)
        .WithTimestamps()
        .WithSoftDelete()
        .WithVersioning(); // Optimistic lock -> HTTP 409 Conflict on stale update!

    _ := AutoMigrateSqlite(borrow db, borrow schema);
    AutoRestSqlite(mut borrow srv, borrow schema, borrow db_path, "/api/products");
end
```
And switching to PostgreSQL uses the exact same `OrmSchema` with `AutoMigratePostgres` and `AutoRestPostgres` (`libpq`).

---

### 2. Interface SOA + Dual-Wire RPC (`BVRpc` + Binary `ZRPC`)

Just like mORMot's `ServiceDefine(TMyService, [IOrderService])` with WebSocket duplex callbacks:
- Register typed service operations in `SoaRegistry` with DTO contracts (`SoaParamDto`).
- Expose JSON-RPC 2.0 + BlaiseVue packed `BVRpc` (`POST /rpc`) **and** binary `ZRPC v1` (32-bit FNV-1a checksum) **and** WebSocket callback hubs (`SoaWsHub`) **and** auto-generated Swagger UI at `/docs` (`/openapi.json`).

---

### 3. `TSynLog` Habits -> `ZephyrLog` + `ZephyrTelemetry`

```delsafe
var
    lcfg: LogConfig;
    lg: ZephyrLogger;
begin
    lcfg := DefaultLogConfig("logs", "orders-api");
    lcfg.compress_gz := true;        // RFC 1952 .log.gz archival compression
    lcfg.max_file_bytes := 10485760; // 10 MiB size rotation + UTC date split
    lg := NewZephyrLogger(lcfg);

    LogHttpAccess(mut borrow lg, "POST", "/api/orders", borrow req_id, borrow trace_id, 201, 420, now_epoch);
    _ := FlushLogBuffer(mut borrow lg, now_epoch);
end
```

Pair with `RenderPrometheusMetrics` (`/metrics`), `HandleHealthReady` (`/health/ready` returning `503` while draining), and `ExportOtlpTracesHttp`.

---

### 4. Cluster Cache/WS Sync & Primary/Replica R/W Splitting

```delsafe
var
    router: DbClusterRouter;
    dec: DbRouteDecision;
begin
    router := NewDbClusterRouter("db/primary.sqlite", 3, 15);
    AddDbReplica(mut borrow router, "rep-1", "db/replica1.sqlite", 1);

    // Writes + read-your-own-writes window route to primary; reads round-robin replicas with circuit-breaker failover:
    qr := SqliteClusterQuery(mut borrow router, "SELECT * FROM products WHERE active = 1;", borrow EmptyParams(), ryow_until, now_epoch);
end
```

---

## 🛡️ Memory Safety & Dual-Backend Guarantees vs. Manual Pascal Memory

In mORMot 2, high throughput relies on strict discipline around manual object lifetimes (`try..finally Obj.Free`), pointer ownership, and thread contention. In Zephyr:
- **Zero GC & compile-time borrow checker:** `borrow` vs `mut borrow` prevents use-after-free and iterator aliasing at compile time — without `FastMM` or reference-counting surprises.
- **Same codebase, two compilers:** `bv zephyr run --target=pascal` compiles via **Free Pascal** (`ppcx64`), while `bv zephyr deploy` compiles via **GCC C99 (`-O3 -flto -s`)** — both continuously verified identically via `delsafec test --diff`.
