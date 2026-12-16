# Zephyr Backend Roadmap (`v0.1.0` -> `v1.0.0`)

> **Simple & Expressive like Horse. Enterprise-Complete & Fast like mORMot 2.**  
> Written natively in **DelSafe** with zero-GC safety, compile-time ownership/contracts, and dual native compilation to **GCC C99** and **Free Pascal**.

---

## Vision & Design Principles

Zephyr exists to bridge two worlds in the Pascal & DelSafe ecosystem:

1. **Horse-Style Ergonomics (Zero Boilerplate):**
   - Start an API in ~5 lines (`NewServer(8091)`, `srv.Get("/users/:id", ...)`, `srv.Use(...)`, `srv.Group("/api/v1", ...)`).
   - Clean `Request`/`Response` builders, middleware pipelines, and instant `bv zephyr init` / `bv zephyr run` developer workflow.
2. **mORMot 2 Enterprise Power (Batteries Included):**
   - Native ORM, Multi-Database drivers, Interface-based SOA/RPC, bidirectional WebSocket callbacks, RBAC + JWT + modern cryptography, high-speed rotating/compressed logging, in-memory & distributed caching, DDD/CQRS/Unit-of-Work, background jobs, server-side PDF/reporting, and clustering.
3. **DelSafe-Native Safety & Dual Backend:**
   - Memory safety via static ownership (`take`, `borrow`, `mut borrow`), design-by-contract (`require`/`ensure`), metaprogramming (`[derive(JSON, ORM, Equals)]`), and native binaries compiled via both **C99 (`-O3 -flto`)** and **Free Pascal**.

```delsafe
// Target developer experience: Horse simplicity + mORMot power
srv := NewServer(8091);
srv.Use(Logger(), Compression(), Cors());
srv.AutoRest(Order);                  // 1-line ORM CRUD + pagination + OpenAPI
srv.AddService(IOrderService);        // Shared Pascal/DelSafe SOA contract
srv.ListenAndServe();
```

---

## Capability Parity Matrix (Horse + mORMot 2 -> Zephyr)

| Enterprise Pillar | Inspiration | Current (`v0.4.0`) | Target Milestone |
| :--- | :--- | :--- | :--- |
| Declarative Routing & JSON Helpers | Horse | `:params`, `:opt?`, `*wildcard`, `Group`, `Status().Json` | Delivered in `v0.2.0` |
| Middleware Pipeline & Uploads | Horse | `Use()`/`NextFn`, Gzip/Deflate, ETag/304, `multipart`, `Range`, `ZephyrTestClient` | Delivered in `v0.2.0` |
| High-Concurrency Engine, Reverse-Proxy Hardening & WS/SSE | mORMot 2 | Multi-thread pool (`spawn`+`Channel`), non-blocking `SocketPoll`, `SIGINT`/`SIGTERM` `ShutdownController`, `TrustedProxy`/JSON depth, SSE, binary/fragmented WS + `WsHub` | Delivered in `v0.3.0` *(native TLS 1.2/1.3 & HTTP/2 deferred to `v0.9.0`)* |
| ORM, Query Builder & Multi-DB | mORMot 2 | `OrmSchema`, `QueryBuilder`, `SqlitePool`, `PgPool`, `AutoMigrate`, optimistic locking, soft deletes | Delivered in `v0.4.0` *(`[derive(ORM)]` macro + MySQL/FB/MSSQL in `v0.4.x`/`v0.8.x`)* |
| Auto-REST CRUD & Migrations | mORMot 2 | `AutoRestSqlite`, `AutoRestPostgres`, `ApplyMigrations`/`Rollback`, OpenAPI 3.1 schema | Delivered in `v0.4.0` *(`bv zephyr migrate` CLI wrapper in `v0.4.x`)* |
| Interface SOA / RPC & WS Callbacks | mORMot 2 | Raw WS echo handlers | `v0.5.0` (Shared contracts, JSON/Binary RPC, OpenAPI 3.1) |
| Authentication, RBAC & Modern Crypto | mORMot 2 | `auth_token` field + IP/token rate limit | `v0.6.0` (JWT/OAuth2/OIDC, JWKS, RBAC, `libsodium`/`OpenSSL` FFI) |
| Caching, Event Bus, Jobs, Webhooks & PDF | mORMot 2 | Stateless handlers | `v0.7.0` (LRU/Redis, queues, Cron, CQRS, `ZephyrClient` HTTPS & HMAC webhooks, Mustache/PDF) |
| High-Speed Logger & Observability | mORMot 2 (`TSynLog`) | Console status output | `v0.8.0` (Rotating/compressed logs, Prometheus, OTel, benchmarks) |
| Clustering, Reverse-Proxy & Production Packaging | mORMot 2 | Local binary via `bv zephyr deploy` hook | `v0.9.0` (Caddy/Nginx/Cloudflare templates, optional TLS/HTTP/2, discovery, systemd/WinSvc/Docker) |

---

## Milestones

### `v0.1.0` — Native Foundation (Delivered)
- HTTP/1.1 Keep-Alive foundation and zero-dependency HTTP parser/serializer (`src/zephyr_http.dels`).
- Declarative route table (`AddGet`, `AddPost`, `AddPut`, `AddDelete`, `AddPatch`, `AddWs`) and static SPA hosting with MIME type detection (`src/zephyr.dels`).
- Pure DelSafe RFC 6455 WebSocket implementation with RFC 3174 SHA-1 and RFC 4648 Base64 (`src/zephyr_ws.dels`).
- Security baseline: IP & token `RateLimiter`, path traversal guard, CORS, and OWASP security headers (`src/zephyr_security.dels`).
- Native `[derive(JSON, Equals)]` payload serialization and `contract require/ensure` validation (`examples/zephyr_demo.dels`).
- Dual-backend test suite (`tests/zephyr_test.dels` via `delsafec test --target=all`) and BlaiseVue CLI integration (`bv zephyr init/build/run/status`).

### `v0.2.0` — Horse-Style DX, Dynamic Routing & Middleware Pipeline (Delivered)
- Segmented router (`src/zephyr_router.dels`) supporting path parameters (`/users/:id`), optional segments (`/docs/:lang?`), catch-all wildcards (`/files/*filepath`), and specificity ranking.
- Route groups (`srv.Group("/api/v1")`, `grp.Mount`, `srv.Mount`) with scoped prefixing and middleware inheritance.
- Composable middleware pipeline (`srv.Use(mw)` + `NextFn`):
  - Built-in middlewares: `MiddlewareLogger`, `MiddlewareRecovery`, `MiddlewareCompression` (pure-DelSafe `gzip`/`deflate`), `MiddlewareETag` (`304 Not Modified`), `MiddlewareRequestId`, `MiddlewareBodyLimit`, and `MiddlewareCors`.
- Ergonomic Request/Response helpers: `Param`/`Query`/`Header` extractors, cookies (`Cookie`/`SetCookie`), `Redirect`, `Download`, `StreamFile`, HTTP `Range` (`206`/`416`), and `multipart/form-data` parsing.
- Content negotiation (`Accept` JSON/HTML/text via `Negotiate`) and fluent `ResponseBuilder` (`Status(201).Header(...).Json(...)`).
- **In-Memory Test Client (`ZephyrTestClient`):** executes routes, middleware chains, compression/ETag assertions, and multi-tenant/IDOR authorization tests directly in memory without opening TCP sockets.

### `v0.3.0` — Multi-Threaded Concurrency, Non-Blocking Multiplexing, Reverse-Proxy Hardening & WebSockets (Delivered)
- Multi-connection Keep-Alive & WebSocket worker pool (`ServeConcurrentN`, `ServePool`, `ListenAndServeConcurrent`) backed by DelSafe OS threads (`spawn`), `Channel<Int32>`, `Channel<DispatchJob>`, and `Sync.AtomicInt32`.
- Non-blocking socket multiplexing (`SocketSetNonBlocking`, `SocketPoll`, `SocketPollMany`, `WaitSocketReadable`, `PollSocketsRead` using `select` on Windows and `poll` on POSIX) powering the non-blocking accept loop.
- Graceful shutdown (`SIGINT`/`SIGTERM` via `Signal.InstallShutdownHook()` + `ShutdownController`, `RequestShutdown`, `WaitForGracefulDrain`) draining active in-flight connections cleanly.
- **Reverse-Proxy First Production Hardening:** configurable socket read/write/idle timeouts, header/body/JSON-nesting depth guard (`ValidateJsonNestingDepth`, `MiddlewareJsonDepthLimit`), and `TrustedProxy` middleware/config (`IsIpMatchOrCidr`, `X-Forwarded-For`, `X-Real-IP`, `X-Forwarded-Proto`) for Caddy, Nginx, and Cloudflare *(optional standalone native TLS 1.2/1.3 & HTTP/2 deferred to `v0.9.0`)*.
- Server-Sent Events (`SSE`) helpers (`Sse`, `SseEvents`, `ResponseBuilder.Sse`, `SseBeginStream`, `SseSendEvent`).
- Full WebSocket protocol upgrade (`src/zephyr_ws.dels`): binary frames (`0x2` via `EncodeBinaryFrameHex` / `WsBinary`), 64-bit extended lengths, fragmented frame reassembly (`WsFragmentState`), automatic Ping/Pong heartbeats, and `Sync.Mutex`-guarded pub/sub rooms & broadcast (`WsHub`).

### `v0.4.0` — ORM, Query Builder, Multi-Database (`SQLite3` + `PostgreSQL`) & Auto-REST (Delivered)
- ORM schema modeling (`src/zephyr_orm.dels`: `OrmSchema` with `.Id`, `.UniqueText`, `.Indexed`, `.WithTimestamps`, `.WithSoftDelete`, `.WithVersioning`) with optimistic concurrency versioning (`409 Conflict`), soft deletes (`deleted_at`), and automatic UTC ISO-8601 timestamps (`created_at`/`updated_at`).
- Native connection pools (`SqlitePool`, `PgPool`) and parameterized prepared statements (SQL-injection proof):
  - **Core `v0.4.0` drivers:** **SQLite3** (`src/zephyr_sqlite.dels`, `extern c "sqlite3"`) and **PostgreSQL** (`src/zephyr_pg.dels` + `src/zephyr_pg_orm.dels`, `extern c "libpq"` using `PQexecParams` `$1..$N` prepared statements).
  - **Follow-up pluggable drivers (`v0.4.x` / `v0.8.x`):** **MySQL / MariaDB**, **Firebird**, **MSSQL / ODBC**, and compiler-level `[derive(ORM)]`.
- Fluent Query Builder (`src/zephyr_db.dels`: `Select`, `CountQuery`, `Insert`, `Update`, `DeleteQuery`, `InnerJoin`, `LeftJoin`, `WhereEq`/`WhereOp`/`WhereLike`/`WhereNull`, `OrderBy`, `Limit`, `Offset`).
- Transactions (`SqliteBegin`/`Commit`/`Rollback`, `PgBegin`/`Commit`/`Rollback`) with nested `SAVEPOINT` support and transactional bulk/batch inserts (`OrmBatchInsertSqlite`).
- Idempotent schema diffing (`AutoMigrateSqlite`, `AutoMigratePostgres`) and versioned up/down migrations (`ApplyMigrationsSqlite`, `ApplyMigrationsPostgres`, `RollbackLastMigrationSqlite`; `bv zephyr migrate` CLI wrapper deferred to `v0.4.x`).
- 1-line mORMot-style Auto-REST resource exposure (`AutoRestSqlite`, `AutoRestPostgres`) with filtering, sorting, pagination, field projection, optimistic lock checks, soft deletes, and OpenAPI 3.1 schema generation (`AutoRestOpenApiJson`).

### `v0.5.0` — Interface-Based SOA, RPC & Shared Contracts *(mORMot SOA Pillar)*
- Declare backend service interfaces in shared DelSafe/Object Pascal contracts compiled once for both server (`vendor/zephyr`) and BlaiseVue frontend (`common/contracts`).
- Automatic JSON-RPC / REST dispatcher exposing typed service methods over HTTP with automatic parameter/return JSON marshaling (`[derive(JSON)]`) and `contract require/ensure` validation -> HTTP `400`/`422`.
- Optional compact binary framing protocol for ultra-low-latency internal service-to-service RPC.
- Bidirectional real-time WebSocket interface callbacks (server pushes typed events directly to subscribed BlaiseVue clients, mirroring mORMot WebSocket SOA).
- Automatic client proxy codegen for BlaiseVue (`BVRpc`/`BVClient`), DelSafe, Delphi, and Free Pascal.
- Auto-generated OpenAPI 3.1 JSON spec (`/openapi.json`) and built-in Swagger UI (`/docs`).

### `v0.6.0` — Enterprise Authentication, RBAC & Cryptography *(mORMot Auth Pillar)*
- **"Don't Roll Your Own Crypto" Policy:** `ZephyrCrypto` MUST NEVER implement cryptographic algorithms, constant-time primitives, or CSPRNGs from scratch — instead, it MUST wrap battle-tested, independently audited C libraries (`libsodium` and/or `OpenSSL`) via DelSafe native C FFI (`extern c` + `--sys-lib` / `pkg-config`).
- Pluggable authentication middleware & session manager:
  - **JWT** (`HS256`, `RS256`, `EdDSA`) with short-lived access tokens and refresh-token rotation/revocation.
  - **External IdP / JWKS Validation** (`RS256`, `ES256`, `EdDSA` with cached JWKS endpoints for Supabase Auth, Auth0, Keycloak, and Google) to enable seamless incremental migration from BaaS auth to Zephyr APIs.
  - **OAuth2 / OpenID Connect (OIDC)** social & corporate SSO integration.
  - Scoped **API Keys** and session cookies (`HttpOnly`, `SameSite`, `Secure`).
- mORMot-style **Granular RBAC** (`AuthUser`, `AuthGroup`, role/permission guards) assignable per route, Auto-REST entity, SOA service interface, or field projection.
- Audited cryptography wrapper (`ZephyrCrypto` binding `libsodium` / `OpenSSL`): password hashing (`Argon2id` / `PBKDF2`), authenticated encryption (`AES-256-GCM` / `ChaCha20-Poly1305`), `HMAC-SHA256/512`, `Ed25519` signatures, and constant-time CSPRNG tokens.
- Anti-CSRF protection, account lockout policies, and tamper-evident security audit log events.

### `v0.7.0` — Caching, Messaging, Background Jobs, DDD & Reporting *(mORMot Enterprise Pillar)*
- **High-Speed Cache (`ZephyrCache`):** lock-striped / thread-safe in-memory LRU + TTL cache with tag invalidation and pluggable Redis / Valkey adapter.
- **Event Bus & Messaging:** in-process typed Pub/Sub (`EventBus`) + Redis Streams / RabbitMQ bridge for decoupled microservices.
- **Background Jobs & Scheduler:** persistent async job queues with retries, exponential backoff, Dead-Letter Queues (DLQ), and declarative Cron jobs.
- **DDD / CQRS Primitives:** Aggregate Root helpers, Domain Events, Repository & Unit-of-Work abstractions, and Command/Query bus.
- **Outbound HTTPS Client (`ZephyrClient`) & Webhook Verification:** native HTTPS client (backed by `libcurl` / `OpenSSL` via DelSafe C FFI) with timeouts, retries/backoff, and constant-time HMAC webhook signature verification helpers (for payment gateways like Pix/Mercado Pago/Stripe, WhatsApp, and email APIs).
- **Templating & Server-Side Reporting:** Mustache/HTML template engine for server-rendered views/emails + native PDF/report generator compatible with BlaiseVue reporting workflows.

### `v0.8.0` — High-Speed Logging, Observability & Benchmarks *(mORMot Ops Pillar)*
- **High-Throughput Structured Logger (`ZephyrLog`, inspired by `TSynLog`):** non-blocking ring-buffered JSON/text logging, size/date rotation, `.gz`/`.zst` archival compression, and automatic request correlation IDs.
- **Metrics & Health Probes:** Prometheus `/metrics` endpoint (latency histograms, throughput, pool utilization, active WS connections), `/health/live`, and `/health/ready`.
- **Distributed Tracing:** W3C `traceparent` propagation + OpenTelemetry OTLP exporter.
- **Official Benchmark Suite:** reproducible `wrk`/`bombardier` benchmarks comparing Zephyr (C99 & FPC), mORMot 2, and Horse across plaintext, JSON, ORM Postgres/SQLite queries, and WebSocket fan-out.

### `v0.9.0` — Clustering, Microservices & Production Deployment
- Built-in lightweight service discovery, health-checked reverse proxy, and HTTP load balancer helpers.
- Distributed cache invalidation and WebSocket pub/sub synchronization across cluster nodes.
- Database read/write splitting (primary/replica routing) and connection circuit breakers.
- **Reverse-Proxy First Production Templates & Optional Standalone TLS / HTTP/2:** official deployment configs for Caddy/Nginx + Cloudflare (recommended default) plus optional native TLS 1.2 / 1.3 (`https://` and `wss://`) + ALPN + HTTP/2 backed by audited C TLS libraries (`OpenSSL` / `BoringSSL` / `mbedTLS` via DelSafe C FFI `--sys-lib`, never custom TLS).
- Seamless `bv zephyr deploy` targets: single static stripped binary (`C99 -O3 -flto` / FPC), Linux `systemd` service unit, Windows Service wrapper, and minimal distroless Docker/OCI images.

### `v1.0.0` — Production LTS & Ecosystem Stability
- Public API freeze under Semantic Versioning (`1.x` compatibility guarantee).
- Full cross-platform CI E2E test matrix (Windows, Linux, macOS; both C99 and Free Pascal backends) + HTTP/WebSocket protocol fuzzing and security audit.
- Dedicated migration & quickstart guides: **"Zephyr for Horse Developers"** and **"Zephyr for mORMot 2 Developers"**.
