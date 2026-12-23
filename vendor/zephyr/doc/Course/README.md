# 🎓 Zephyr Complete Course: From Zero to Enterprise Backend
**Build Memory-Safe, High-Throughput Native Backends in DelSafe for BlaiseVue Web, Mobile, and Desktop Apps.**

Welcome to the official **Zephyr** training course! Just like the **[BlaiseVue Complete Course](../../../../doc/Course/README.md)** teaches frontend development from scratch in Object Pascal, this curriculum teaches backend engineering step-by-step in **DelSafe** — with simple explanations, everyday analogies, diagrams, and runnable examples.

You do not need deep C systems experience or complex cloud boilerplate. We build your backend mastery progressively from a single `"Hello, Zephyr!"` route all the way to **PostgreSQL/SQLite Auto-REST**, **SOA/RPC + Swagger UI**, **OpenSSL 4 cryptography**, and **Enterprise RBAC**. 🛡️⚡🚀

---

## 🧭 What is Zephyr? (For Beginners)

If BlaiseVue is the **dining room** where your users see buttons, forms, charts, and animations, **Zephyr** is the **kitchen and vault** behind the doors:
1. It listens for requests from browsers, mobile apps, or desktop executables (`HTTP/1.1` and `WebSockets`).
2. It checks security rules, validates inputs, verifies who is logged in, and enforces permissions (`RBAC`, `JWT`, `CSRF`).
3. It saves and queries real data safely in **SQLite3** or **PostgreSQL**.
4. It compiles into a **tiny native machine-code executable** (via **GCC C99** or **Free Pascal**) with **zero garbage collector pauses** and **compile-time memory safety** powered by **DelSafe**.

---

## 🗺️ The Learning Roadmap (15 Practical Modules)

The course is organized into **5 progressive tracks** covering the complete **`Zephyr v1.0.0 LTS`** platform (`v0.1.0` – `v1.0.0`):

### 🏛️ Track 1: Core HTTP, Routing & Middleware (`v0.1.0` – `v0.2.0`)
| Module | Title | Core Competencies |
| :--- | :--- | :--- |
| **01** | [Introduction, DelSafe & First Server](01-introduction-and-setup.md) | Backend mental model, DelSafe `borrow`/`mut borrow`, project layout (`vendor/zephyr` vs `server-zephyr`), `bv zephyr`, and your first server. |
| **02** | [HTTP/1.1 Server, Routing & Groups](02-http-server-and-routing.md) | `ZephyrServer`, `Request`/`Response`, fluent `Status(...)`, segmented router (`:id`, `:lang?`, `*path`), specificity, `405`, and `RouteGroup`. |
| **03** | [Middleware Pipelines, Compression & Files](03-middleware-and-dx.md) | Onion middleware (`srv.Use`, `NextFn`), Logger/Recovery/CORS/ETag/Gzip, `req.Query`/`Multipart`/`Negotiate`, and `206` Range downloads. |

### ⚡ Track 2: Real-Time, Worker Pools & Production Hardening (`v0.3.0`)
| Module | Title | Core Competencies |
| :--- | :--- | :--- |
| **04** | [WebSockets & Server-Sent Events (SSE)](04-realtime-websockets-and-sse.md) | Streaming SSE events, RFC 6455 text & binary WebSockets (`srv.Ws`, `srv.WsBinary`), fragmentation, Ping/Pong heartbeats, and `WsHub` rooms. |
| **05** | [Concurrency, Proxy Hardening & Graceful Shutdown](05-concurrency-proxy-and-shutdown.md) | OS-thread pools (`ServePool`, `spawn`), non-blocking socket polling, `MiddlewareTrustedProxy` CIDR checks, JSON depth limits, and `ShutdownController`. |

### 🗄️ Track 3: Multi-Database, ORM, SOA/RPC & OpenAPI (`v0.4.0` – `v0.5.0`)
| Module | Title | Core Competencies |
| :--- | :--- | :--- |
| **06** | [Multi-Database Core (`SQLite3` & `PostgreSQL`) & Query Builder](06-database-core-and-query-builder.md) | Dialect-agnostic `QueryBuilder` (`?` vs `$1..$N`), native `sqlite3` & `libpq` FFI drivers, `SqlitePool`/`PgPool`, and nested `SAVEPOINT` transactions. |
| **07** | [Fluent ORM, Migrations & 1-Line Auto-REST](07-orm-migrations-and-autorest.md) | `OrmSchema` (`WithTimestamps`, `WithSoftDelete`, `WithVersioning`), idempotent `AutoMigrate*`, up/down `SchemaMigration`, `409 Conflict`, and `AutoRest*`. |
| **08** | [Interface-Based SOA, Shared Contracts & Dual Wire RPC](08-soa-contracts-and-rpc.md) | `SoaRegistry`, parameter contracts (`422`), JSON-RPC 2.0 + BlaiseVue `BVRpc` (`X-BlaiseVue-Pack`), compact binary `ZRPC v1`, and `SoaWsHub` callbacks. |
| **09** | [Client Proxy Codegen, OpenAPI 3.1 & Swagger UI](09-codegen-openapi-and-swagger.md) | Generating BlaiseVue (`TBVRemoteProxy`), DelSafe, Delphi & FPC clients; unifying SOA + Auto-REST into `/openapi.json` and `/docs`. |

### 🔐 Track 4: Audited Crypto, Enterprise Auth & Capstone (`v0.6.0`)
| Module | Title | Core Competencies |
| :--- | :--- | :--- |
| **10** | [Audited Cryptography with OpenSSL 4.1 (`ZephyrCrypto`)](10-audited-cryptography.md) | *"Don't Roll Your Own Crypto"*, `RAND_bytes`, `CRYPTO_memcmp`, `Argon2id` & `PBKDF2`, `HMAC`, `AES-256-GCM`, `ChaCha20-Poly1305`, `Ed25519`/`RSA`/`ECDSA`. |
| **11** | [Enterprise JWT, JWKS/OIDC, RBAC, CSRF & Audit Chain](11-enterprise-auth-rbac-and-audit.md) | `HS256`/`RS256`/`ES256`/`EdDSA`, refresh rotation & reuse revocation, `JwksCache` (`libssl`), OIDC PKCE, API Keys, granular RBAC, CSRF, lockout & HMAC audit chain. |
| **12** | [Zero-Socket Testing, Parity Diffing & Full-Stack Capstone](12-testing-and-production-capstone.md) | `ZephyrTestClient`, `delsafec test --target=all` & `--diff`, `--release` builds (`-O3`), benchmarks (`C99` vs. `FPC`), and a complete BlaiseVue + Zephyr Capstone project. |

### 🛰️ Track 5: Enterprise Scale, Observability, Clustering & LTS (`v0.7.0` – `v1.0.0 LTS`)
| Module | Title | Core Competencies |
| :--- | :--- | :--- |
| **13** | [Caching, Background Jobs, DDD/CQRS, Webhooks & PDF Reports](13-caching-jobs-ddd-and-reporting.md) | `ZephyrCache` (LRU+TTL+Tags) & Redis RESP2, wildcard `EventBus`, persistent `JobQueue` + DLQ + `CronRunner`, `AggregateRoot` + `UnitOfWork` + `CqrsBus`, `ZephyrClient` + HMAC webhooks, Mustache & `PdfDocument` (`OkPdf`). |
| **14** | [High-Speed Logging, Observability & Benchmarks](14-observability-logging-metrics-and-tracing.md) | `ZephyrLog` ring buffer + `.log.gz` rotation, correlation IDs, Prometheus `/metrics` histograms & gauges, `/health/live` & `/health/ready`, W3C `traceparent` + OTLP/HTTP export, and official benchmarks. |
| **15** | [Clustering, Reverse Proxy, TLS 1.3 & Production LTS Deploy](15-clustering-tls-and-production-deploy.md) | `ServiceRegistry`, `CircuitBreaker`, `LoadBalancer`, `ProxyForwardRequest`, cluster cache/WS sync, `DbClusterRouter` R/W split, OpenSSL TLS 1.3 + HTTP/2 codec, `bv zephyr deploy` templates & migration guides. |

---

## 💡 How to Study This Course

1. **Test as you read:** Inside `vendor/zephyr/`, you can verify all working APIs at any time with:
   ```bash
   delsafec test --target=all
   ```
2. **Try both backends:** DelSafe compiles the exact same Zephyr code via both **Free Pascal** (`--backend=pascal`) and **GCC C99** (`--backend=c`). Use `delsafec test --diff` to confirm identical output!
3. **Use BlaiseVue side by side:** Whenever you build an endpoint in Modules 07–11, check **[BlaiseVue Course Modules 15–18](../../../../doc/Course/15-mormot-init.md)** and **[Guide 59](../../../../doc/Documentation/59-delsafe-integration-and-zephyr-backend.md)** to see how your frontend calls it!

Ready to build your first native backend?  
👉 **[Start Module 01: Introduction, DelSafe & First Server](01-introduction-and-setup.md)** 🚀
