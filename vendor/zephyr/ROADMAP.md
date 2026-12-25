# Zephyr Backend Roadmap (`v0.1.0` -> `v1.0.1`)

> [!WARNING]
> **Experimental / Active Testing Notice:** Reaching `v1.0.x` completes the planned 25-module feature scope, but **Zephyr and the DelSafe compiler (`v0.7.x`) are still in active testing and are NOT yet recommended for critical production workloads.** For production Object Pascal backends today, use **Synopse mORMot 2** (`bv mormot`).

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

| Enterprise Pillar | Inspiration | Current | Target Milestone |
| :--- | :--- | :--- | :--- |
| Declarative Routing & JSON Helpers | Horse | `:params`, `:opt?`, `*wildcard`, `Group`, `Status().Json` | Delivered in `v0.2.0` |
| Middleware Pipeline & Uploads | Horse | `Use()`/`NextFn`, Gzip/Deflate, ETag/304, `multipart`, `Range`, `ZephyrTestClient` | Delivered in `v0.2.0` |
| High-Concurrency Engine, Reverse-Proxy Hardening & WS/SSE | mORMot 2 | Multi-thread pool (`spawn`+`Channel`), non-blocking `SocketPoll`, `SIGINT`/`SIGTERM` `ShutdownController`, `TrustedProxy`/JSON depth, SSE, binary/fragmented WS + `WsHub` | Delivered in `v0.3.0` *(native TLS 1.2/1.3 & HTTP/2 deferred to `v0.9.0`)* |
| ORM, Query Builder & Multi-DB | mORMot 2 | `OrmSchema`, `QueryBuilder`, `SqlitePool`, `PgPool`, `AutoMigrate`, optimistic locking, soft deletes | Delivered in `v0.4.0` *(`[derive(ORM)]` macro + MySQL/FB/MSSQL in `v0.4.x`/`v0.8.x`)* |
| Auto-REST CRUD & Migrations | mORMot 2 | `AutoRestSqlite`, `AutoRestPostgres`, `ApplyMigrations`/`Rollback`, OpenAPI 3.1 schema | Delivered in `v0.4.0` *(`bv zephyr migrate` CLI wrapper in `v0.4.x`)* |
| Interface SOA / RPC & WS Callbacks | mORMot 2 | `SoaRegistry`, JSON-RPC 2.0 / `BVRpc`, binary `ZRPC v1`, `SoaWsHub`, OpenAPI 3.1 + Swagger UI | Delivered in `v0.5.0` |
| Authentication, RBAC & Modern Crypto | mORMot 2 | JWT (`HS`/`RS`/`ES`/`EdDSA`), `SessionManager`, JWKS/OIDC, `RbacPolicy`, CSRF, lockout, OpenSSL `libcrypto` | Delivered in `v0.6.0` |
| Caching, Event Bus, Jobs, Webhooks & PDF | mORMot 2 | `ZephyrCache` (LRU+TTL+Redis RESP2), `EventBus`, `JobQueue`+DLQ+`CronRunner`, `UnitOfWork`+CQRS, `ZephyrClient` HTTPS+HMAC, Mustache+PDF 1.4 | Delivered in `v0.7.0` |
| High-Speed Logger & Observability | mORMot 2 (`TSynLog`) | `ZephyrLog` (ring buffer, `.gz` rotation), `ZephyrTelemetry` (Prometheus `/metrics`, `/health/live`, `/health/ready`, W3C `traceparent`, OTLP), `benchmarks/` | Delivered in `v0.8.0` |
| Clustering, Reverse-Proxy & Production Packaging | mORMot 2 | `ZephyrCluster` (discovery, LB, circuit breakers, proxy, Redis cluster cache/WS sync, DB R/W split), `ZephyrTls` (OpenSSL TLS 1.2/1.3 + HTTP/2), `ZephyrDeploy` + `deploy/` (`Caddyfile`, `nginx.conf`, `systemd`, WinSvc, distroless `Dockerfile`) | Delivered in `v0.9.0` |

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

### `v0.5.0` — Interface-Based SOA, RPC & Shared Contracts *(Delivered — mORMot SOA Pillar)*
- Declare backend service interfaces, DTO contracts, and callbacks in shared DelSafe contracts (`src/zephyr_soa.dels`: `SoaRegistry`, `SoaServiceDef`, `SoaDtoDef`, `SoaParamStrLen`/`SoaParamIntRange`/`SoaParamDto`).
- Automatic JSON-RPC 2.0 / BlaiseVue `BVRpc` / REST dispatcher (`MountSoaRegistry`: `/api/rpc`, `/api/rpc/:service/:method`, service REST prefixes, `X-BlaiseVue-Pack: 1`) exposing typed service methods over HTTP with `[derive(JSON)]` marshaling and `contract require` / parameter validation -> HTTP `400`/`422` (`-32602`).
- Compact binary framing wire protocol (`ZRPC v1`: `ZrpcEncodeFrame`/`ZrpcDecodeFrame`/`DispatchBinaryRpc` with FNV-1a32 integrity checksum + HTTP `application/x-zephyr-rpc` transport).
- Bidirectional real-time WebSocket SOA & interface callbacks (`SoaWsHub`, `MountSoaWebSocket`, `DispatchSoaWsText`, `DispatchSoaWsBinary`, `SoaEmitCallback` room push).
- Automatic client proxy & shared contract codegen (`GenerateSharedContractCode`, `GenerateBlaiseVueClientCode`, `GenerateDelSafeClientCode`, `GenerateDelphiClientCode`, `GenerateFreePascalClientCode`).
- Auto-generated OpenAPI 3.1 JSON spec (`/openapi.json`, `/api/openapi.json`) and built-in Swagger UI (`/docs`, `/api/docs`) unifying SOA endpoints and Auto-REST schemas (`src/zephyr_open_api.dels`: `BuildOpenApi31Json`, `MountOpenApiDocs`).

### `v0.6.0` — Enterprise Authentication, RBAC & Cryptography *(Delivered — mORMot Auth Pillar)*
- **"Don't Roll Your Own Crypto" Policy (Enforced):** `src/zephyr_crypto.dels` wraps OpenSSL `4.1.1` (`extern c "libcrypto"` + `extern c "libssl"` via `pkg-config` / MSYS2) with zero custom crypto primitives.
- Pluggable authentication middleware & session manager (`src/zephyr_auth.dels`):
  - **JWT** (`HS256`, `RS256`, `ES256`, `EdDSA`) with strict `alg=none` rejection, `exp`/`nbf` checks, short-lived access tokens, and refresh-token rotation with reuse-detection family revocation (`SessionManager`).
  - **External IdP / JWKS Validation** (`RS256`, `ES256`, `EdDSA` via `JwksCache` / `VerifyExternalJwtWithJwks` with OpenSSL `libssl` TLS fetcher for Supabase Auth, Auth0, Keycloak, and Google).
  - **OAuth2 / OpenID Connect (OIDC)** PKCE `S256` & constant-time state integration (`OidcGoogleConfig`, `OidcSupabaseConfig`, `OidcAuth0Config`, `OidcKeycloakConfig`).
  - Scoped **API Keys** (`ApiKeyStore` hashed via SHA-256) and session cookies (`BuildSessionCookieHeader` with `HttpOnly`, `SameSite`, `Secure`).
- mORMot-style **Granular RBAC** (`AuthUser`, `AuthGroup`, `RbacPolicy`) assignable per route (`MiddlewareRequireJwt`/`Permission`/`Role`/`ApiKey`), Auto-REST entity (`AuthorizeRestEntityOp`), SOA service interface (`AuthorizeSoaCall`), and field projection (`FilterAllowedFieldsCsv`).
- Audited cryptography wrapper (`ZephyrCrypto`): password hashing (`Argon2id` via `EVP_KDF_derive` + `PBKDF2-HMAC-SHA256`), authenticated encryption (`AES-256-GCM`, `ChaCha20-Poly1305`), `HMAC-SHA256/512`, `Ed25519`/`RSA-2048`/`ECDSA P-256` signatures, and `RAND_bytes` CSPRNG + `CRYPTO_memcmp` constant-time equality.
- Anti-CSRF protection (`GenerateCsrfToken`, `VerifyCsrfToken`, `MiddlewareCsrfGuard`), account lockout policies (`RecordFailedLogin`, `IsAccountLocked`, `ResetAccountLockout`), and HMAC-chained tamper-evident security audit log (`AppendSecurityAudit`, `VerifySecurityAuditChain`).

### `v0.7.0` — Caching, Messaging, Background Jobs, DDD & Reporting *(Delivered — mORMot Enterprise Pillar)*
- **High-Speed Cache (`src/zephyr_cache.dels`):** lock-striped / thread-safe in-memory LRU + TTL cache (`ZephyrCache`, `CacheSet`/`CacheGet`/`CacheInvalidateTag`/`CachePurgeExpired`/`CacheStats`) + Redis/Valkey RESP2 codec & TCP client (`RespEncodeCmd`, `RespDecodeReply`, `RedisConnect`, `RedisExec`, `RedisGet`/`SetEx`/`Del`/`Publish`/`XAdd`).
- **Event Bus, Background Jobs & Scheduler (`src/zephyr_jobs.dels`):** wildcard in-process `EventBus` with dead-letter tracking (`BusSubscribe`, `BusPublish`, `BusBridgeToRedis`); durable SQLite & in-memory `JobQueue` with priorities, retries, exponential backoff (`ComputeBackoffSecs`), Dead-Letter Queue (`ListDeadLetterJobs`, `RequeueDeadLetterJob`); and 5-field UTC `CronRunner` (`CronMatchesUtc`, `NextCronMatchUtc`, `TickCronJobs`).
- **DDD / CQRS Primitives (`src/zephyr_ddd.dels`):** `AggregateRoot` (`AggregateRaiseEvent`, `AggregateMarkDeleted`, `AggregatePullEvents`), transactional `UnitOfWork` (`UowStageSql`, `UowCollectAggregate`, `UowCommitSqlite` committing DB statements atomically and dispatching domain events strictly post-commit), and `CqrsBus` (`RegisterCommandHandler`, `RegisterQueryHandler`, `DispatchCommand`, `DispatchQuery`).
- **Outbound HTTPS Client & Webhook Verification (`src/zephyr_client.dels`):** HTTP/1.1 & HTTPS client backed by `std/net` + OpenSSL `libssl` TLS (`NewHttpClient`, `.WithTimeout`, `.WithRetries`, `.WithBearer`, `.WithMaxRedirects`, `ClientGet`/`PostJson`/`PutJson`/`PatchJson`/`Delete` with chunked decoding, redirects, and exponential retry backoff) + constant-time HMAC webhook signing/verification (`SignWebhookPayloadSha256`, `VerifyWebhookHmacSha256Hex`, `VerifyStripeWebhookSignature`).
- **Templating & Server-Side PDF Reporting (`src/zephyr_report.dels`):** Mustache HTML template engine (`RenderTemplate` supporting `{{var}}` escaping, `{{{raw}}}`, `{{#section}}`, `{{^inverted}}`, `{{> partial}}`, `{{@index}}`, `{{! comments }}`) + native multi-page PDF 1.4 report generator (`PdfDocument`, `PdfAddTitle`/`Subtitle`/`KeyValue`/`Paragraph`/`HorizontalRule`/`Table` with automatic page breaks and repeated headers, `PdfRenderString`/`PdfRenderBytes`/`PdfSaveToFile`, and `OkPdf`).

### `v0.8.0` — High-Speed Logging, Observability & Benchmarks *(Delivered — mORMot Ops Pillar)*
- **High-Throughput Structured Logger (`src/zephyr_log.dels`, inspired by `TSynLog`):** non-blocking ring-buffered JSON (`LogJson`) and text (`LogText`) logger (`NewZephyrLogger`, `LogWrite`, `LogInfoMsg`/`LogWarnMsg`/`LogErrorMsg`, `LogHttpAccess`, `SnapshotLogRing`), UTC date & byte-size rotation (`FlushLogBuffer`), RFC 1952 `.log.gz` archival compression via `ZephyrCompress`, `max_archives` retention pruning, and `ExtractRequestCorrelationId` (`X-Request-Id` / `X-Correlation-Id`).
- **Metrics, Health Probes & Distributed Tracing (`src/zephyr_telemetry.dels`):** Prometheus text-format `/metrics` registry (`MetricsRegistry`, `RecordHttpMetric` latency histogram buckets + status counters, `IncHttpInFlight`, `SetDbPoolMetrics`, `SetWsActiveConnections`, `SetJobQueueMetrics`, `RenderPrometheusMetrics`), Kubernetes-style probes (`NewHealthProbeState`, `HandleHealthLive`, `HandleHealthReady` returning `503` when draining/unready), W3C `traceparent` parser/serializer (`ParseTraceparent`, `FormatTraceparent`, `ExtractTraceparentFromRequest`, `StartChildSpan`, `FinishSpan`), and OpenTelemetry OTLP/HTTP JSON exporter (`BuildOtlpTracesJson`, `ExportOtlpTracesHttp`).
- **Official Benchmark Suite (`benchmarks/`):** cross-platform `zephyr_bench_server.dels` + `run_benchmarks.ps1` / `run_benchmarks.sh` comparing **Zephyr C99 (`-O3 -flto -s`)** & **Zephyr Free Pascal** against **mORMot 2** and **Horse** across `/plaintext`, `/json`, `/db/items/:id`, `/metrics`, and `WS /ws/echo`.

### `v0.9.0` — Clustering, Microservices & Production Deployment *(Delivered)*
- **Service Discovery, Load Balancer, Reverse Proxy & Circuit Breakers (`src/zephyr_cluster.dels`):** `ServiceRegistry` (heartbeats, TTL expiration sweep, health state), `CircuitBreaker` (`CbClosed`/`CbOpen`/`CbHalfOpen`), health-checked `LoadBalancer` (`LbRoundRobin`, `LbWeightedRoundRobin`, `LbLeastConn`, `LbIpHash`), `LbProbeAllBackends`, and `ProxyForwardRequest` (adding `X-Forwarded-For`/`X-Zephyr-Upstream` and returning `502`/`503` on upstream unavailability).
- **Distributed Cache & WebSocket Cluster Pub/Sub Sync (`src/zephyr_cluster.dels`):** `BroadcastCacheInvalidation` / `ApplyClusterCacheInvalidation` and `BroadcastWsRoomFanout` / `ApplyClusterWsFanout` with node echo suppression (`self_node_id`).
- **Database Read/Write Splitting (`src/zephyr_cluster.dels`):** `DbClusterRouter`, `SelectDbTarget`, `IsWriteSqlStatement`, `SqliteClusterQuery` / `SqliteClusterExec` with Read-Your-Own-Writes window pinning and per-replica `CircuitBreaker` failover to primary.
- **Optional Standalone TLS 1.2 / 1.3 & HTTP/2 Codec (`src/zephyr_tls.dels`):** OpenSSL 4.1 (`libssl`/`libcrypto`) server context (`NewTlsServerContext`, `ServeSingleTlsConnection`, `TlsLoopbackClientExchange`, `GenerateSelfSignedCertPem`) plus RFC 9113 HTTP/2 preface & binary frame encoder/decoder (`SETTINGS`, `HEADERS`, `DATA`, `PING`, `GOAWAY`).
- **Reverse-Proxy First Production Templates & `bv zephyr deploy` (`src/zephyr_deploy.dels`, `deploy/`):** `Caddyfile`, `nginx.conf`, hardened `zephyr.service` (`systemd`), `install-windows-service.ps1`, and distroless `Dockerfile`, generated automatically inside `deploy/server-zephyr/` by `bv zephyr deploy`.

### `v1.0.0` — API Freeze & Ecosystem Milestone *(Delivered — Active Testing)*
- **Public API Freeze & SemVer `1.x` Guarantee ([API_STABILITY.md](API_STABILITY.md)):** froze all **25** `Zephyr*` public modules (`Zephyr`, `ZephyrHttp`, `ZephyrRouter`, `ZephyrCompress`, `ZephyrSecurity`, `ZephyrWs`, `ZephyrDb`, `ZephyrSqlite`, `ZephyrPg`, `ZephyrOrm`, `ZephyrPgOrm`, `ZephyrSoa`, `ZephyrOpenApi`, `ZephyrCrypto`, `ZephyrAuth`, `ZephyrCache`, `ZephyrJobs`, `ZephyrDdd`, `ZephyrClient`, `ZephyrReport`, `ZephyrLog`, `ZephyrTelemetry`, `ZephyrCluster`, `ZephyrTls`, `ZephyrDeploy`) under strict SemVer `1.x` compatibility.
- **Cross-Platform CI E2E Matrix & Protocol Fuzzing / Security Audit ([.github/workflows/zephyr-ci.yml](../../.github/workflows/zephyr-ci.yml), [SECURITY_AUDIT.md](SECURITY_AUDIT.md), [tests/zephyr_fuzz_audit_test.dels](tests/zephyr_fuzz_audit_test.dels)):** upgraded Linux (`ubuntu-latest`), macOS (`macos-latest`), and Windows (`windows-latest`) CI to run `delsafec check`, dual-backend `test --target=all --no-cache`, differential `test --diff`, both `zephyr_demo` builds, benchmark `--self-test-only`, and 480+ deterministic protocol fuzzing & security audit checks (including hardened `%00` / `%5c` null-byte traversal checks in `src/zephyr_security.dels`).
- **Dedicated Migration Guides:** added **[Zephyr for Horse Developers](doc/Guides/zephyr-for-horse-developers.md)** and **[Zephyr for mORMot 2 Developers](doc/Guides/zephyr-for-mormot2-developers.md)**.

### `v1.0.1` — Security Hardening & CI Fixes *(Delivered — Active Testing)*
- Added offensive security tests (`tests/zephyr_security_offensive_test.dels`), HTTP/1.1 smuggling/header-spoofing/double-encoding/SQL-ident hardening, SSRF/open-redirect/Slowloris guards, automatic `bin/` creation in `tests/zephyr_test.dels`, and Linux C99 ASan/UBSan + cross-OS benchmark CI fixes.
