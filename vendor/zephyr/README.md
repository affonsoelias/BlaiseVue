<p align="center">
  <a href="https://github.com/affonsoelias/BlaiseVue/tree/main/vendor/zephyr">
    <img src="doc/brand/banner.png" alt="Zephyr: Native HTTP/1.1 & WebSocket Engine for BlaiseVue" width="100%">
  </a>
</p>

# Zephyr — Native HTTP/1.1 & WebSocket Engine for BlaiseVue (DelSafe)

> [!WARNING]
> **Experimental / Active Testing Notice:** Although Zephyr has reached **`v1.0.x`** in feature scope across its 25 public modules, **both Zephyr and the DelSafe compiler (`v0.7.x`) are still in active testing and are NOT yet recommended for critical production workloads.** For production-ready Object Pascal backends today, use **Synopse mORMot 2** (`bv mormot`).

Zephyr is a security-first, zero-GC backend engine written natively in **DelSafe** (`vendor/zephyr/`) for BlaiseVue full-stack applications.

## Project Structure (Standard DelSafe Layout)
```text
vendor/zephyr/
├── delsafe.json              # DelSafe project manifest (backend, entry, paths.delsafe -> ["src"])
├── .gitignore
├── README.md
├── doc/
│   ├── README.md             # Zephyr Documentation Hub
│   ├── brand/                # Official wind-quill icons & README banner
│   ├── Guides/               # Migration guides (Zephyr for Horse / mORMot 2 Developers)
│   └── Course/               # Complete 12-Module Zero-to-Production Zephyr Course
├── API_STABILITY.md          # Frozen v1.x SemVer compatibility contract (25 public modules)
├── SECURITY_AUDIT.md         # v1.0.0 protocol fuzzing & security audit report
├── ROADMAP.md                # Evolution plan (v0.1.0 -> v1.0.0: Horse DX + mORMot 2 power)
├── CHANGELOG.md              # Release history for Zephyr
├── src/
│   ├── zephyr.dels           # Core server, worker pool, graceful shutdown, router/groups & HTTP/WS loop
│   ├── zephyr_http.dels      # HTTP/1.1 parser, multipart/query/negotiation, range downloads & SSE
│   ├── zephyr_router.dels    # Segmented dynamic router (:params, :opt?, *wildcard, 405 Method Not Allowed)
│   ├── zephyr_compress.dels  # Pure DelSafe RFC 1952 gzip & RFC 1950 deflate compression
│   ├── zephyr_security.dels  # RateLimiter, CIDR TrustedProxy, JSON depth guard, traversal guard & OWASP headers
│   ├── zephyr_ws.dels        # RFC 6455 text & binary WebSockets, fragmentation, Ping/Pong & WsHub rooms
│   ├── zephyr_db.dels        # Dialect-agnostic QueryBuilder (? / $1..$N) & DB value/row primitives
│   ├── zephyr_sqlite.dels    # Native SQLite3 driver (extern c "sqlite3"), SAVEPOINTs & SqlitePool
│   ├── zephyr_pg.dels        # Native PostgreSQL driver (extern c "libpq"), SAVEPOINTs & PgPool
│   ├── zephyr_orm.dels       # Fluent OrmSchema, schema diffing, migrations, optimistic locking & AutoRestSqlite
│   ├── zephyr_pg_orm.dels    # PostgreSQL parity for AutoMigratePostgres, migrations, CRUD & AutoRestPostgres
│   ├── zephyr_soa.dels       # Interface-based SOA, JSON-RPC 2.0/BVRpc, binary ZRPC, WS callbacks & client codegen
│   ├── zephyr_open_api.dels  # Unified OpenAPI 3.1 spec (/openapi.json) & built-in Swagger UI (/docs)
│   ├── zephyr_crypto.dels    # Audited OpenSSL 4.1 (libcrypto) FFI: Argon2id, AEAD GCM/ChaCha20, Ed25519/RSA/ECDSA
│   ├── zephyr_auth.dels      # Enterprise JWT (HS/RS/ES/EdDSA), JWKS/OIDC, API keys, RBAC, CSRF, lockout & audit chain
│   ├── zephyr_cache.dels     # Lock-striped LRU+TTL cache with tag invalidation & Redis/Valkey RESP2 client
│   ├── zephyr_jobs.dels      # Wildcard EventBus, persistent SQLite JobQueue, backoff, DLQ & 5-field UTC CronRunner
│   ├── zephyr_ddd.dels       # DDD AggregateRoot, transactional SQLite UnitOfWork & CQRS Command/Query Bus
│   ├── zephyr_client.dels    # Outbound HTTP/1.1 & HTTPS (libssl) client, retries/redirects & HMAC webhook verifier
│   ├── zephyr_report.dels    # Mustache/HTML template engine & native multi-page PDF 1.4 report generator + OkPdf
│   ├── zephyr_log.dels       # Ring-buffered JSON/text logger, size/date rotation, .gz archival & correlation IDs
│   ├── zephyr_telemetry.dels # Prometheus /metrics histograms/gauges, /health/live, /health/ready, traceparent & OTLP
│   ├── zephyr_cluster.dels   # ServiceRegistry, LoadBalancer, CircuitBreaker, proxy forwarding, cluster sync & DB RW split
│   ├── zephyr_tls.dels       # Optional OpenSSL 4.1 TLS 1.2/1.3 context, self-signed helper & HTTP/2 binary frame codec
│   └── zephyr_deploy.dels    # Caddyfile, nginx.conf, systemd unit, Windows Service & Dockerfile template generators
├── deploy/
│   ├── Caddyfile             # Reverse-proxy first TLS/HTTP2/HTTP3 + Cloudflare + /health/ready config
│   ├── nginx.conf            # Nginx SSL + WebSocket upstream reverse-proxy config
│   ├── zephyr.service        # Hardened Linux systemd unit
│   ├── install-windows-service.ps1 # Windows Service helper (NSSM / sc.exe)
│   ├── Dockerfile            # Multi-stage distroless production OCI image
│   └── README.md             # Reverse-proxy first & container deployment guide
├── benchmarks/
│   ├── zephyr_bench_server.dels # Dual-backend benchmark server (plaintext, JSON, SQLite, WS echo, /metrics)
│   ├── run_benchmarks.ps1    # Windows benchmark runner (bombardier / wrk / Node fallback)
│   ├── run_benchmarks.sh     # Linux/macOS benchmark runner
│   └── README.md             # Reproducible comparison guide (Zephyr C99 vs FPC vs mORMot 2 vs Horse)
├── tests/
│   ├── zephyr_test.dels      # Dual-backend unit test suite (delsafec test --target=all)
│   └── zephyr_fuzz_audit_test.dels # Deterministic HTTP/WS/ZRPC/H2/Auth fuzz & security audit suite
└── examples/
    └── zephyr_demo.dels     # Reference API + WebSocket server (--self-test / --port / --max-conns)
```

## Quick Commands (Inside `vendor/zephyr/`)
- **Run unit test suite on both backends (FPC & GCC C99):**
  ```bash
  delsafec test --target=all
  ```
- **Build production demo server (GCC C99 `-O3 -flto -s`):**
  ```bash
  delsafec build --release
  ```
- **Build development demo server (Free Pascal):**
  ```bash
  delsafec build --target=pascal
  ```
- **BlaiseVue project CLI integration:**
  ```bash
  bv zephyr init
  bv zephyr build [--target=c|pascal] [--release]
  bv zephyr run [--port 8090]
  bv zephyr status
  ```

## Documentation
- **[📚 Zephyr Documentation Hub](doc/README.md)** — Central entry point for learning Zephyr and finding module guides.
- **[🎓 Zephyr Complete Course (Zero to Production)](doc/Course/README.md)** — 15 beginner-friendly, hands-on modules covering routing, WebSockets, SQLite3/PostgreSQL ORM, SOA/RPC + Swagger UI, OpenSSL crypto & RBAC, caching/jobs/PDF, Prometheus/OTLP observability, clustering, TLS 1.3, and production deploy.
- **[🐎 Zephyr for Horse Developers](doc/Guides/zephyr-for-horse-developers.md)** · **[🏛️ Zephyr for mORMot 2 Developers](doc/Guides/zephyr-for-mormot2-developers.md)** — Migration & Rosetta Stone quickstart guides.
- **[🔒 API_STABILITY.md](API_STABILITY.md)** · **[🛡️ SECURITY_AUDIT.md](SECURITY_AUDIT.md)** — SemVer `1.x` compatibility contract and protocol fuzzing audit.
- **[ROADMAP.md](ROADMAP.md)** — Detailed milestone plan from `v0.1.0` to `v1.0.1` (feature scope delivered; active testing).
- **[CHANGELOG.md](CHANGELOG.md)** — Version history and release notes for Zephyr.
