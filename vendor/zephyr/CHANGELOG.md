# Changelog

All notable changes to **Zephyr** (`vendor/zephyr`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.1] - 2026-12-25

### Security
- **Offensive Security Suite ([tests/zephyr_security_offensive_test.dels](tests/zephyr_security_offensive_test.dels)):** added live TCP HTTP/1.1 smuggling/DoS, double-encoded traversal, untrusted proxy scheme/host/param spoofing, live SQLite3 + Auto-REST SQLi, JWT/refresh-reuse/lockout/API-key/CSRF forgery, and 1100-IP rate-limiter flood tests across FPC and GCC C99.
- **HTTP/1.1 Smuggling, Untrusted Proxy Header & SQL Ident Hardening:** hardened `ParseContentLengthFromHeaders` (`src/zephyr_http.dels`), `StripInternalRouteParamsHeader` + `Request.Scheme`/`Host` (`src/zephyr_router.dels`, `src/zephyr.dels`), double-encoded `%25` path checks (`src/zephyr_security.dels`), and control-byte stripping in `QuoteSqlIdent` (`src/zephyr_db.dels`).
- **SSRF, Open Redirect, Client Credential Leak & Slowloris Guards:** added `IsSafeOutboundUrl`, `IsPrivateOrInternalIpv4`, `IsSafeRedirectUrl` (`src/zephyr_security.dels`), `SafeRedirect` + header deadline `408 Request Timeout` (`src/zephyr.dels`), `WithHeader` CRLF sanitization, cross-origin redirect `Authorization`/`Cookie` stripping, and `ClientSafeGet` / `ClientSafeRequestRaw` (`src/zephyr_client.dels`), verified in `tests/zephyr_security_offensive_test.dels`.

### Fixed
- **Clean-Checkout CI Test Directory Creation ([tests/zephyr_test.dels](tests/zephyr_test.dels)):** ensured `bin/` is created automatically before opening `bin/zephyr_v070_jobs_test.db` so `zephyr_test.dels` passes on fresh CI checkouts across Linux, macOS, and Windows.
- **C99 ASan/UBSan CI Invocation ([.github/workflows/zephyr-ci.yml](../../.github/workflows/zephyr-ci.yml)):** created `bin/` and `build/` before running tests, switched `delsafec emit c` to `--out-dir=build`, and set `ASAN_OPTIONS=detect_leaks=0` for test harness allocations.

## [1.0.0] - 2026-12-22

### Added
- **Public API Freeze & SemVer `1.x` Compatibility Contract ([API_STABILITY.md](API_STABILITY.md)):** froze all **25** `Zephyr*` public modules with SemVer `1.x` compatibility guarantees across Free Pascal and GCC C99.
- **Deterministic Protocol Fuzzing & Security Audit Suite ([tests/zephyr_fuzz_audit_test.dels](tests/zephyr_fuzz_audit_test.dels), [SECURITY_AUDIT.md](SECURITY_AUDIT.md)):** added 480+ adversarial fuzz checks across HTTP/1.1 framing, `ByteRange`, `Multipart`, W3C `traceparent`, RFC 6455 WebSocket frames & fragmentation state machine, binary `ZRPC v1`, HTTP/2 frames, RESP2 Redis replies, JSON nesting depth DoS, CRLF injection, trusted proxy spoofing, JWT `alg:none` rejection, and HMAC webhook tampering.
- **Migration & Quickstart Guides:** added [Zephyr for Horse Developers](doc/Guides/zephyr-for-horse-developers.md) and [Zephyr for mORMot 2 Developers](doc/Guides/zephyr-for-mormot2-developers.md).

### Security & CI
- **Path Traversal & Null-Byte Hardening ([src/zephyr_security.dels](src/zephyr_security.dels)):** added `ZSecHasNullByte` and `%00` / `%5c` rejection in `IsSafePath` and `IsSafeFilePath`.
- **Cross-Platform CI Matrix ([.github/workflows/zephyr-ci.yml](../../.github/workflows/zephyr-ci.yml)):** upgraded Linux, macOS, and Windows runners to execute `delsafec check`, dual-backend fuzz & unit suites, differential `--diff`, release/FPC demo builds, and benchmark self-tests.
- Bumped package version in [delsafe.json](delsafe.json) to `1.0.0` and marked `v1.0.0` delivered in [ROADMAP.md](ROADMAP.md).

## [0.9.0] - 2026-12-22

### Added
- **Clustering, Discovery, Reverse Proxy & DB Read/Write Splitting (`src/zephyr_cluster.dels`):** added `CircuitBreaker` (`CbClosed`/`CbOpen`/`CbHalfOpen`), `ServiceRegistry` (TTL sweeps, heartbeats, health markers), `LoadBalancer` (`LbRoundRobin`, `LbWeightedRoundRobin`, `LbLeastConn`, `LbIpHash`), health-checked `ProxyForwardRequest`, cluster Redis Pub/Sub envelopes for `ZephyrCache` tag/key invalidation (`ApplyClusterCacheInvalidation`) & `WsHub` room fanout (`ApplyClusterWsFanout`), and `DbClusterRouter` (`SqliteClusterQuery`/`SqliteClusterExec` with Read-Your-Own-Writes pinning and replica circuit-breaker failover).
- **Optional OpenSSL 4.1 TLS 1.2/1.3 & HTTP/2 Frame Codec (`src/zephyr_tls.dels`):** added `NewTlsServerContext`, `GenerateSelfSignedCertPem`, `ServeSingleTlsConnection`, `TlsLoopbackClientExchange`, and RFC 9113 HTTP/2 preface & binary frame codec (`EncodeH2Frame`, `DecodeH2Frame`, `BuildH2SettingsFrame`/`Ack`/`Headers`/`Data`/`Ping`/`GoAway`).
- **Reverse-Proxy First Production Templates (`src/zephyr_deploy.dels` & `deploy/`):** added `ZephyrDeploy` (`RenderCaddyfile`, `RenderNginxConf`, `RenderSystemdUnit`, `RenderWindowsServiceScript`, `RenderDockerfile`, `WriteDeployBundleTemplates`), static production templates in [deploy/](deploy/README.md), and automatic generation inside `bv zephyr deploy`.

### Changed & Verified
- Added tests 53–58 in `tests/zephyr_test.dels` covering service discovery, load-balancer strategies, live health-checked proxy forwarding, cluster cache/WS sync, RW DB splitting with replica circuit breaking, live OpenSSL TLS 1.3 loopback + HTTP/2 frame codec, and production deploy templates.
- Bumped package version in [delsafe.json](delsafe.json) to `0.9.0` and marked `v0.9.0` delivered in [ROADMAP.md](ROADMAP.md).

## [0.8.0] - 2026-12-22

### Added
- **High-Throughput Structured Ring Logger (`src/zephyr_log.dels`):** added `DefaultLogConfig`, `NewZephyrLogger`, `DestroyZephyrLogger`, `LogLevelName`, `FormatLogTimestampUtc`, `FormatLogDateKeyUtc`, `ExtractRequestCorrelationId`, `FormatLogRecord`, `LogWrite`, `LogInfoMsg`, `LogWarnMsg`, `LogErrorMsg`, `LogHttpAccess`, `FlushLogBuffer`, and `SnapshotLogRing` with mutex-guarded non-blocking ring wrap/overwrite, UTC date & size rotation, RFC 1952 `.log.gz` compression (`ZephyrCompress`), and `max_archives` retention pruning.
- **Prometheus Metrics, Health Probes & OTLP Tracing (`src/zephyr_telemetry.dels`):** added `MetricsRegistry` (`NewMetricsRegistry`, `DestroyMetricsRegistry`, `IncHttpInFlight`, `RecordHttpMetric`, `SetDbPoolMetrics`, `SetWsActiveConnections`, `SetJobQueueMetrics`, `RenderPrometheusMetrics`), `HealthProbeState` (`NewHealthProbeState`, `HandleHealthLive`, `HandleHealthReady`), W3C `traceparent` (`ParseTraceparent`, `FormatTraceparent`, `ExtractTraceparentFromRequest`, `StartChildSpan`, `FinishSpan`), and OTLP/HTTP JSON exporter (`BuildOtlpTracesJson`, `ExportOtlpTracesHttp`).
- **Official Benchmark Suite (`benchmarks/`):** added `zephyr_bench_server.dels`, `run_benchmarks.ps1`, `run_benchmarks.sh`, and `benchmarks/README.md` to benchmark GCC C99 (`-O3 -flto -s`) vs Free Pascal across `/plaintext`, `/json`, `/db/items/:id`, `/health/live`, `/metrics`, and `WS /ws/echo`.

### Changed & Verified
- Added tests 49–52 in `tests/zephyr_test.dels` covering ring overwrite, `.gz` rotation/pruning, Prometheus `/metrics`, `/health/live` & `/health/ready`, W3C `traceparent`, OTLP HTTP export, and end-to-end correlation IDs.
- Bumped package version in [delsafe.json](delsafe.json) to `0.8.0` and marked `v0.8.0` delivered in [ROADMAP.md](ROADMAP.md).

## [0.7.0] - 2026-12-22

### Added
- **Lock-Striped Cache & Redis/Valkey RESP2 Client (`src/zephyr_cache.dels`):** added `NewZephyrCache`, `CacheSet`, `CacheGet`, `CacheHas`, `CacheDelete`, `CacheInvalidateTag`, `CachePurgeExpired`, `CacheStats`, and `DestroyZephyrCache` with `Sync.Mutex` stripe locking, LRU eviction, and TTL tracking; plus RESP2 codec & TCP client (`RespEncodeCmd`, `RespDecodeReply`, `RedisConnect`, `RedisAuth`, `RedisPing`, `RedisSetEx`, `RedisGet`, `RedisDel`, `RedisPublish`, `RedisXAdd`, `RedisClose`).
- **Event Bus, Background Job Queue & Cron Scheduler (`src/zephyr_jobs.dels`):** added wildcard `EventBus` (`NewEventBus`, `BusSubscribe`, `BusPublish`, `BusBridgeToRedis` with `dead_letters`); persistent SQLite & in-memory `JobQueue` (`NewJobQueue`, `EnqueueJob`, `EnqueueDelayedJob`, `ProcessNextJob`, `DrainQueueJobs`, `ComputeBackoffSecs`, `ListDeadLetterJobs`, `RequeueDeadLetterJob`); and 5-field UTC `CronRunner` (`CronMatchesUtc`, `NextCronMatchUtc`, `TickCronJobs`).
- **DDD Aggregates, Transactional UnitOfWork & CQRS Bus (`src/zephyr_ddd.dels`):** added `AggregateRoot` (`NewAggregate`, `AggregateRaiseEvent`, `AggregateMarkDeleted`, `AggregatePullEvents`), transactional SQLite `UnitOfWork` (`UowStageSql`, `UowStageCmd`, `UowCollectAggregate`, `UowCommitSqlite`, `UowRollback`) emitting domain events strictly post-commit, and thread-safe `CqrsBus` (`RegisterCommandHandler`, `RegisterQueryHandler`, `DispatchCommand`, `DispatchQuery`).
- **Outbound HTTP/HTTPS Client & Webhook HMAC Verifier (`src/zephyr_client.dels`):** added `ZephyrHttpClient` with OpenSSL `libssl` TLS, retries with exponential backoff, redirect following, chunked transfer decoding, and fluent `.WithTimeout`/`.WithRetries`/`.WithBearer`/`.WithHeader`; plus constant-time webhook signing/verification (`SignWebhookPayloadSha256`, `VerifyWebhookHmacSha256Hex`, `VerifyStripeWebhookSignature`).
- **Mustache Template Engine & Multi-Page PDF 1.4 Generator (`src/zephyr_report.dels`):** added `TemplateContext`/`RenderTemplate` (`{{var}}`, `{{{raw}}}`, `{{#section}}`, `{{^inverted}}`, `{{> partial}}`, `{{@index}}`) and native `PdfDocument` writer (`PdfAddTitle`/`Subtitle`/`KeyValue`/`Paragraph`/`HorizontalRule`/`Table`, multi-page overflow with repeated headers, `PdfRenderString`/`PdfRenderBytes`/`PdfSaveToFile`, and `OkPdf`).

### Added (Docs & CI)
- Updated [ROADMAP.md](ROADMAP.md) tracking `v0.1.0` -> `v0.7.0` as delivered.

## [0.6.0] - 2026-12-16

### Added
- **Audited Cryptography Wrapper (`src/zephyr_crypto.dels`, OpenSSL `libcrypto` FFI):** implemented `ZephyrCrypto` strictly on top of OpenSSL `4.1.1` (`extern c "libcrypto"`), providing `RAND_bytes` CSPRNG (`CryptoRandomBytes`, `CryptoRandomHex`, `CryptoRandomTokenUrlSafe`), `CRYPTO_memcmp` constant-time equality (`CryptoConstantTimeEqual`, `CryptoConstantTimeEqualStr`), `Argon2id` & `PBKDF2-HMAC-SHA256` password hashing (`CryptoArgon2idHash`, `CryptoPbkdf2Hash`, `CryptoVerifyPassword`), `HMAC-SHA256`/`512`, `AES-256-GCM` & `ChaCha20-Poly1305` authenticated encryption (`CryptoAeadEncrypt`/`Decrypt`, `CryptoSealAesGcm`/`OpenAesGcm`, `CryptoSealChaCha20`/`OpenChaCha20`), `Ed25519` signatures, `RSA-2048` (`RS256`), and `ECDSA P-256` (`ES256`) PEM/JWK keygen and verification.
- **Enterprise JWT, Refresh Rotation, External IdP JWKS & OIDC (`src/zephyr_auth.dels`):** added `ZephyrJwtSign*` / `ZephyrJwtVerify*` (`HS256`, `RS256`, `ES256`, `EdDSA`) with strict `alg=none` rejection and `exp`/`nbf` validation; `SessionManager` (`IssueTokenPair`, `RotateRefreshToken` with reuse-detection family revocation, `RevokeRefreshToken`, `RevokeAccessJti`, `RevokeUserSessions`); `JwksCache` (`LoadJwksJson`, `FetchAndCacheJwks` via OpenSSL `libssl` TLS client, `VerifyExternalJwtWithJwks`); and OIDC PKCE `S256` helpers (`OidcGoogleConfig`, `OidcSupabaseConfig`, `OidcAuth0Config`, `OidcKeycloakConfig`, `BuildOidcAuthorizeUrl`, `VerifyOidcCallbackState`, `ExchangeOidcCodeJsonBody`).
- **Scoped API Keys, Secure Cookies, Granular RBAC, Anti-CSRF, Lockout & Audit Chain (`src/zephyr_auth.dels`):** added `ApiKeyStore` (`CreateApiKey`, `AuthenticateApiKey`, `RevokeApiKey`), `BuildSessionCookieHeader` (`HttpOnly`, `SameSite`, `Secure`), `RbacPolicy` / `AuthGroup` / `AuthUser` with wildcard permissions, `MiddlewareRequireJwt`, `MiddlewareRequirePermission`, `MiddlewareRequireRole`, `MiddlewareRequireApiKey`, `AuthorizeSoaCall`, `AuthorizeRestEntityOp`, `FilterAllowedFieldsCsv`, `GenerateCsrfToken` / `MiddlewareCsrfGuard`, `RecordFailedLogin` / `IsAccountLocked` / `ResetAccountLockout`, and HMAC-chained tamper-evident `AppendSecurityAudit` / `VerifySecurityAuditChain`.

## [0.5.0] - 2026-12-16

### Added
- **Interface-Based SOA, Shared Contracts & RPC Dispatcher (`src/zephyr_soa.dels`):** added `SoaRegistry`, `SoaServiceDef`, `SoaMethodDef`, `SoaDtoDef`, `SoaCallbackDef`, `SoaCallContext`, `SoaCallResult`, and contract-validated parameter builders (`SoaParamStr`, `SoaParamStrLen`, `SoaParamInt`, `SoaParamIntRange`, `SoaParamFloat`, `SoaParamBool`, `SoaParamDto`).
- **JSON-RPC 2.0, BlaiseVue `BVRpc` & Service REST Dispatch (`MountSoaRegistry`, `DispatchSoaHttpRequest`):** exposes `POST /api/rpc`, `POST /api/rpc/:service/:method` (matching `core/BVRpc.pas` including `X-BlaiseVue-Pack: 1` minification via `SoaMinifyJson`), and per-service REST endpoints (`WithRestPrefix`), mapping malformed payloads to HTTP `400`, contract/validation failures to HTTP `422` (`-32602`), unknown services/methods to HTTP `404` (`-32601`), and missing auth on `AddAuthMethod` to HTTP `401`.
- **Compact Binary Framing Protocol (`ZRPC v1`):** added `ZrpcEncodeFrame`, `ZrpcDecodeFrame`, `DispatchBinaryRpc`, and HTTP `application/x-zephyr-rpc` (`zrpc-hex:`) wire transport with magic header `"ZRPC"` and FNV-1a32 integrity checksums.
- **Bidirectional WebSocket SOA & Interface Callbacks (`SoaWsHub`, `MountSoaWebSocket`):** supports `rpc_call` -> `rpc_response`, `soa_subscribe`/`soa_unsubscribe`, binary WS RPC (`DispatchSoaWsBinary`), and server-pushed typed callbacks (`SoaEmitCallback`) backed by `ZephyrWs` rooms.
- **Multi-Target Proxy & Contract Codegen:** added `GenerateSharedContractCode`, `GenerateBlaiseVueClientCode` (`TBVRemoteProxy` + `*Async`), `GenerateDelSafeClientCode` (`[derive(JSON)]`), `GenerateDelphiClientCode`, and `GenerateFreePascalClientCode`.
- **Unified OpenAPI 3.1 & Swagger UI (`src/zephyr_open_api.dels`):** added `BuildOpenApi31Json`, `BuildSwaggerUiHtml`, `MountOpenApiDocs`, and `MountSoaOpenApiDocs` serving `GET /openapi.json` / `/api/openapi.json` and interactive Swagger UI at `GET /docs` / `/api/docs`.

## [0.4.0] - 2026-12-15

### Added
- **Dialect-Agnostic Query Builder & DB Core (`src/zephyr_db.dels`):** added `DbValue` / `DbRow` / `DbQueryResult`, JSON row serialization (`RowToJson`, `RowsToJsonArray`), and fluent `QueryBuilder` (`Select`, `CountQuery`, `Insert`, `Update`, `DeleteQuery`, `SetVal`, `InnerJoin`, `LeftJoin`, `WhereEq`/`WhereOp`/`WhereLike`/`WhereNull`/`WhereNotNull`, `OrderBy`, `Limit`, `Offset`) generating `?` placeholders for SQLite3 and `$1..$N` for PostgreSQL.
- **Native SQLite3 Driver & Pool (`src/zephyr_sqlite.dels`):** added `extern c "sqlite3"` bindings (`SqliteLibVersion`, `SqliteOpen`, `SqliteClose`, `SqliteExec`, `SqliteQuery`, `SqliteExecCmd`, `SqliteQueryCmd`), nested savepoint transactions (`SqliteBegin`, `SqliteCommit`, `SqliteRollback`), and mutex-guarded `SqlitePool`.
- **Native PostgreSQL `libpq` Driver & Pool (`src/zephyr_pg.dels`, `src/zephyr_pg_orm.dels`):** added `extern c "libpq"` bindings (`PQconnectdb`, `PQexecParams`, `PgExec`, `PgQuery`, `PgBegin`/`PgCommit`/`PgRollback` savepoints, `PgPool`) plus `AutoMigratePostgres`, `ApplyMigrationsPostgres`, `OrmInsertPostgres`/`FindById`/`FindAll`/`UpdateById`/`DeleteById`, and `AutoRestPostgres`.
- **ORM Schema, Migrations & 1-Line Auto-REST (`src/zephyr_orm.dels`):** added fluent `OrmSchema` (`.Id`, `.Text`, `.UniqueText`, `.Int`, `.Float`, `.Flag`, `.Indexed`, `.WithTimestamps`, `.WithSoftDelete`, `.WithVersioning`), idempotent schema diffing (`AutoMigrateSqlite` via `PRAGMA table_info` + `sqlite_master`), transactional up/down migrations (`ApplyMigrationsSqlite`, `RollbackLastMigrationSqlite`), `OrmBatchInsertSqlite`, optimistic concurrency checks (`409 Conflict`), soft deletes (`deleted_at`), `AutoRestSqlite`, and OpenAPI 3.1 metadata (`AutoRestOpenApiJson`).

## [0.3.0] - 2026-12-15

### Added
- **Multi-Threaded Keep-Alive Worker Pool, Non-Blocking Polling & Graceful Shutdown (`src/zephyr.dels`):** added `ServeConcurrentN`, `ServePool`, `ListenAndServeConcurrent`, `WaitSocketReadable`, `PollSocketsRead`, and `ShutdownController` (`NewShutdownController`, `RequestShutdown`, `IsShuttingDown`, `ActiveConnections`, `TotalServedConcurrent`, `WaitForGracefulDrain`, `DestroyShutdownController`, `StopServer`) powered by DelSafe OS threads (`spawn`), `Channel<T>`, `Sync.AtomicInt32`, `SocketSetNonBlocking`/`SocketPoll`, and `Signal` (`SIGINT`/`SIGTERM` hook).
- **Reverse-Proxy Production Hardening (`src/zephyr_security.dels`, `src/zephyr.dels`):** added `IsIpMatchOrCidr`, `IsTrustedProxyIp`, `ExtractForwardedClientIp`, `ValidateJsonNestingDepth`, `MiddlewareTrustedProxy`, `MiddlewareJsonDepthLimit`, `req.ClientIP()`, `req.Scheme()`, `req.IsHttps()`, and `req.Host()`, plus built-in `cfg.trust_proxy` / `cfg.max_json_depth` enforcement in `DispatchRequest`.
- **Server-Sent Events (`SSE`) (`src/zephyr_http.dels`, `src/zephyr.dels`):** added `SseEvent`, `SseEventMsg`, `FormatSseEvent`, `FormatSseBatch`, `Sse`, `SseEvents`, `ResponseBuilder.Sse` / `.EventStream`, `SseBeginStream`, and `SseSendEvent` with `Cache-Control: no-cache` and `X-Accel-Buffering: no`.
- **Full WebSocket Protocol & Pub/Sub Hub (`src/zephyr_ws.dels`, `src/zephyr.dels`):** added binary frames (`0x2` via `EncodeBinaryFrameHex` / `WsBinary` / `WsBinaryRoute`), 64-bit extended payload lengths, fragmented message reassembly (`WsFragmentState` / `FeedWsFrame`) with control-frame interleaving, automatic Ping/Pong heartbeats (`EncodePingFrameHex` / `0xA` echo), and mutex-synchronized `WsHub` rooms & broadcast helpers (`NewWsHub`, `WsJoinRoom`, `WsLeaveRoom`, `WsLeaveAllRooms`, `WsRoomCount`, `WsRoomMembers`, `WsBroadcastText`, `WsBroadcastBinary`, `WsHeartbeatPingAll`).

## [0.2.0] - 2026-12-15

### Added
- **Segmented Dynamic Router (`src/zephyr_router.dels`):** added `MatchRoutePattern`, `NormalizeRoutePath`, and `JoinRoutePath` supporting static segments, path parameters (`/users/:id`), optional parameters (`/docs/:lang?`), catch-all wildcards (`/files/*filepath`), percent-decoded parameters, specificity scoring (static > param > optional > wildcard), and cross-pattern `405 Method Not Allowed`.
- **Route Groups & Inheritance (`src/zephyr.dels`):** added `RouteGroup`, `srv.Group(prefix)`, `grp.Group(sub_prefix)`, `grp.Use(mw)`, `grp.Mount(child)`, and `srv.Mount(grp)` with full path normalization and middleware inheritance.
- **Composable Middleware Pipeline (`src/zephyr.dels`, `src/zephyr_compress.dels`):** added onion `NextFn` / `MiddlewareFunc` chaining (`srv.Use(mw)`) plus built-ins `MiddlewareLogger`, `MiddlewareRecovery` (`try/except`), `MiddlewareRequestId`, `MiddlewareBodyLimit`, `MiddlewareETag` (SHA-256 `ETag` + `If-None-Match` -> `304 Not Modified`), `MiddlewareCompression` (pure-DelSafe RFC 1952 `gzip` & RFC 1950 `deflate`), and `MiddlewareCors`.
- **Ergonomic Request/Response DX (`src/zephyr.dels`, `src/zephyr_http.dels`):** added `req.Param`, `req.Query`, `req.QueryAll` (backed by `Url`), `req.Cookie`, `req.BearerToken`, `req.IsJson`, `req.Negotiate` (`Accept` quality matching), `req.Multipart` (`multipart/form-data`), `Status(code)` fluent `ResponseBuilder` (`.Header`, `.Cookie`, `.Json`, `.Text`, `.Html`, `.Send`), `Redirect`, `Download`, `StreamFile`, and `ServeFileWithRange` (`206 Partial Content` / `416 Range Not Satisfiable`).
- **In-Memory Test Client (`ZephyrTestClient`):** added `NewTestClient`, `.WithHeader`, `.WithAuth`, `.WithBearer`, `.WithIp`, `.Get`, `.Post`, `.Put`, `.Patch`, `.Del`, and `.RequestWithHeaders` for zero-socket middleware/route/IDOR testing.

### Fixed
- **DelSafe `0.6.0` Compatibility (`src/zephyr_ws.dels`, `src/zephyr_security.dels`):** initialized `w := Default(array[80] of UInt32)` and used `WrappingAdd` in `Sha1DigestBytes`; added `IsSafeFilePath` allowing relative/Windows paths for file streaming without relaxing URL traversal checks (`IsSafePath`).

## [0.1.0] - 2026-11-28

### Added
- Core HTTP/1.1 Keep-Alive server and declarative route registration (`src/zephyr.dels`: `AddGet`, `AddPost`, `AddPut`, `AddDelete`, `AddPatch`, `AddWs`, `SetStaticDir`, `DetectMimeType`, and JSON/HTTP status response helpers).
- Zero-dependency HTTP/1.1 request parser and response serializer (`src/zephyr_http.dels`).
- Security subsystem (`src/zephyr_security.dels`): IP/token `RateLimiter`, path traversal protection, CORS headers, and OWASP security headers.
- Pure DelSafe RFC 6455 WebSocket implementation (`src/zephyr_ws.dels`) including RFC 3174 SHA-1, RFC 4648 Base64, handshake accept-key calculation, and text frame encode/decode.
- Reference server application (`examples/zephyr_demo.dels`) showcasing `[derive(JSON, Equals)]`, `contract require/ensure`, and built-in `--self-test`.
- Dual-backend unit test suite (`tests/zephyr_test.dels` via `delsafec test --target=all` for Free Pascal and GCC C99) and standard `delsafe.json` manifest (`v0.1.0`).
- BlaiseVue CLI workflow integration (`bv zephyr init`, `bv zephyr build`, `bv zephyr run`, `bv zephyr status`).
