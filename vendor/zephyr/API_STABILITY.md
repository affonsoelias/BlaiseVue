# Zephyr Public API Stability & Semantic Versioning Guarantee (`v1.x`)

> [!WARNING]
> **Active Testing Notice:** This `1.x` contract freezes the **API design** across the 25 modules to prevent unnecessary breaking changes while testing continues. It does **not** yet mean Zephyr is production-hardened LTS — **both Zephyr and the DelSafe compiler (`v0.7.x`) remain experimental and under active testing.** Use **Synopse mORMot 2** (`bv mormot`) for critical production backends today.

Starting with **`Zephyr v1.0.0`**, Zephyr (`vendor/zephyr`) adopts strict **Semantic Versioning 2.0.0** compatibility guarantees across all **25 public modules**.

## SemVer `1.x` Contract

| Version Bump | Meaning for Application Code (`server-zephyr/`) & Libraries |
| :--- | :--- |
| **`1.0.x` (PATCH)** | Bug fixes, security patches, performance improvements, and compiler parity fixes. **Zero breaking changes.** |
| **`1.x.0` (MINOR)** | New modules, new functions/methods, optional fields with safe defaults (`DefaultConfig`, `DefaultLogConfig`, `DefaultTlsConfig`, `DefaultDeploySpec`). **100% backwards-compatible** with existing `1.x` callers. |
| **`2.0.0` (MAJOR)** | Only version allowed to remove deprecated symbols or change existing record field layouts / function signatures. Requires a documented deprecation period in `1.x`. |

## Frozen `1.0.0` Public Modules (`src/*.dels`)

1. `Zephyr` ([src/zephyr.dels](src/zephyr.dels)) — `ZephyrServer`, `ZephyrConfig`, `Request`, `Response`, `RouteGroup`, `ShutdownController`, `ZephyrTestClient`, middlewares, `ServeN`/`ServePool`/`ListenAndServe`
2. `ZephyrHttp` ([src/zephyr_http.dels](src/zephyr_http.dels)) — HTTP/1.1 framing, header/cookie parsing, content negotiation, `ParseByteRangeHeader`, `ParseMultipartForm`, SSE formatting
3. `ZephyrRouter` ([src/zephyr_router.dels](src/zephyr_router.dels)) — Segmented routing (`:params`, `:opt?`, `*wildcard`, `405 Method Not Allowed`)
4. `ZephyrCompress` ([src/zephyr_compress.dels](src/zephyr_compress.dels)) — RFC 1952 `GzipCompressBytes` & RFC 1950 `DeflateCompressBytes`
5. `ZephyrSecurity` ([src/zephyr_security.dels](src/zephyr_security.dels)) — `RateLimiter`, `IsSafePath`/`IsSafeFilePath`, `SanitizeHeaderValue`, CIDR `ExtractForwardedClientIp`, `ValidateJsonNestingDepth`
6. `ZephyrWs` ([src/zephyr_ws.dels](src/zephyr_ws.dels)) — RFC 6455 text/binary WebSockets, `WsFragmentState`/`FeedWsFrame`, Ping/Pong/Close, `WsHub`
7. `ZephyrDb` ([src/zephyr_db.dels](src/zephyr_db.dels)) — `QueryBuilder`, `DbValue`, `DbRow`, `DbQueryResult`
8. `ZephyrSqlite` ([src/zephyr_sqlite.dels](src/zephyr_sqlite.dels)) — `SqliteDb`, `SqlitePool`, `SAVEPOINT` transactions
9. `ZephyrPg` ([src/zephyr_pg.dels](src/zephyr_pg.dels)) — PostgreSQL `libpq` (`PgDb`, `PgPool`, `SAVEPOINT` transactions)
10. `ZephyrOrm` ([src/zephyr_orm.dels](src/zephyr_orm.dels)) — `OrmSchema`, `AutoMigrateSqlite`, `AutoRestSqlite`, `SchemaMigration`
11. `ZephyrPgOrm` ([src/zephyr_pg_orm.dels](src/zephyr_pg_orm.dels)) — `AutoMigratePostgres`, `AutoRestPostgres`, migrations
12. `ZephyrSoa` ([src/zephyr_soa.dels](src/zephyr_soa.dels)) — `SoaRegistry`, JSON-RPC 2.0 / `BVRpc`, binary `ZRPC v1`, `SoaWsHub`, client codegen
13. `ZephyrOpenApi` ([src/zephyr_open_api.dels](src/zephyr_open_api.dels)) — OpenAPI 3.1 generator & Swagger UI (`/openapi.json`, `/docs`)
14. `ZephyrCrypto` ([src/zephyr_crypto.dels](src/zephyr_crypto.dels)) — Audited OpenSSL 4.1 (`libcrypto`) FFI (`Argon2id`, `PBKDF2`, `AES-256-GCM`, `ChaCha20-Poly1305`, `Ed25519`, `RSA-2048`, `ECDSA P-256`)
15. `ZephyrAuth` ([src/zephyr_auth.dels](src/zephyr_auth.dels)) — JWT (`HS`/`RS`/`ES`/`EdDSA`), `SessionManager`, `JwksCache`, OIDC PKCE, API keys, `RbacPolicy`, CSRF, lockout, HMAC audit chain
16. `ZephyrCache` ([src/zephyr_cache.dels](src/zephyr_cache.dels)) — Lock-striped LRU+TTL cache & Redis/Valkey RESP2 client
17. `ZephyrJobs` ([src/zephyr_jobs.dels](src/zephyr_jobs.dels)) — Wildcard `EventBus`, persistent SQLite/in-memory `JobQueue`, DLQ & UTC `CronRunner`
18. `ZephyrDdd` ([src/zephyr_ddd.dels](src/zephyr_ddd.dels)) — `AggregateRoot`, transactional `UnitOfWork`, `CqrsBus`
19. `ZephyrClient` ([src/zephyr_client.dels](src/zephyr_client.dels)) — HTTP/1.1 & HTTPS (`libssl`) client + HMAC/Stripe webhook verification
20. `ZephyrReport` ([src/zephyr_report.dels](src/zephyr_report.dels)) — Mustache `RenderTemplate` + multi-page PDF 1.4 `PdfDocument` & `OkPdf`
21. `ZephyrLog` ([src/zephyr_log.dels](src/zephyr_log.dels)) — Non-blocking ring-buffered JSON/text logger with UTC/size rotation & `.log.gz` archiving
22. `ZephyrTelemetry` ([src/zephyr_telemetry.dels](src/zephyr_telemetry.dels)) — Prometheus `/metrics`, `/health/live`, `/health/ready`, W3C `traceparent` & OTLP/HTTP JSON export
23. `ZephyrCluster` ([src/zephyr_cluster.dels](src/zephyr_cluster.dels)) — `CircuitBreaker`, `ServiceRegistry`, `LoadBalancer`, `ProxyForwardRequest`, cluster cache/WS sync, `DbClusterRouter`
24. `ZephyrTls` ([src/zephyr_tls.dels](src/zephyr_tls.dels)) — Optional OpenSSL 4.1 TLS 1.2/1.3 server context & RFC 9113 HTTP/2 binary frame codec
25. `ZephyrDeploy` ([src/zephyr_deploy.dels](src/zephyr_deploy.dels)) — Reverse-proxy (`Caddyfile`, `nginx.conf`), `systemd`, Windows Service & distroless `Dockerfile` generators

## Dual-Backend LTS Verification

Every public API listed above is continuously compiled and tested on both **Free Pascal** and **GCC C99 (`-O3 -flto -s`)** and must pass `delsafec test --diff` with zero behavioral divergence across Windows, Linux, and macOS.
