# 📚 Zephyr Documentation Hub

Welcome to the **Zephyr** (`vendor/zephyr`) documentation! Zephyr is a security-first, zero-GC, high-throughput native HTTP/1.1, WebSocket, ORM, SOA/RPC, and Enterprise Auth/Crypto backend engine written in **DelSafe** for **BlaiseVue** full-stack applications — compiling cleanly to both **GCC C99** and **Free Pascal**.

| If you are... | Start here | What you will find |
| :--- | :--- | :--- |
| **New to Zephyr or Backend Dev** | 👉 **[Zephyr Complete Course (Zero to Production)](Course/README.md)** | 15 step-by-step modules with everyday analogies, diagrams, runnable DelSafe code, and hands-on exercises (`v0.1.0` -> `v1.0.0 LTS`). |
| **Coming from Horse or mORMot 2** | 🐎 **[Zephyr for Horse](Guides/zephyr-for-horse-developers.md)** · 🏛️ **[Zephyr for mORMot 2](Guides/zephyr-for-mormot2-developers.md)** | Side-by-side Rosetta Stone migration guides and architectural patterns. |
| **Production Security & API Contract** | 🔒 **[API Stability (v1.x)](../API_STABILITY.md)** · 🛡️ **[Security Audit](../SECURITY_AUDIT.md)** | SemVer `1.x` compatibility freeze across 25 modules and protocol fuzzing audit. |
| **Planning architecture or checking milestones** | 🗺️ **[Zephyr Roadmap](../ROADMAP.md)** | Evolution plan from `v0.1.0` to `v1.0.0` (LTS delivered). |
| **Checking API additions & releases** | 📝 **[Zephyr Changelog](../CHANGELOG.md)** | Release-by-release record of modules, APIs, and fixes. |
| **Using BlaiseVue frontend + `bv zephyr` CLI** | 🛡️ **[BlaiseVue DelSafe & Zephyr Guide](../../../doc/Documentation/59-delsafe-integration-and-zephyr-backend.md)** | How `.bv` `<script lang="delsafe">`, `server-zephyr/`, and `bv zephyr` integrate with the frontend. |

---

## 🧠 60-Second Mental Model

Zephyr blends the **ergonomic routing DX of Horse** (`srv.Get`, `srv.Group`, `srv.Use`, `Status(200).Json(...)`) with the **enterprise full-stack pillars of mORMot 2**:

```mermaid
flowchart LR
    BV["BlaiseVue Frontend (.bv + BVRpc)"] -->|HTTP Keep-Alive / WS / ZRPC| HTTP["Zephyr Core (HTTP/1.1, Router, Security, WS Hub)"]
    HTTP -->|"Auto-REST & QueryBuilder"| DB["SQLite3 & PostgreSQL (libpq)"]
    HTTP -->|"SOA / JSON-RPC 2.0 / ZRPC"| SOA["Shared Contracts & OpenAPI 3.1 (/docs)"]
    HTTP -->|"JWT, JWKS, OIDC, RBAC, CSRF"| AUTH["ZephyrAuth + OpenSSL 4.1 (libcrypto/libssl)"]
```

- **Memory safety without garbage collection:** DelSafe enforces ownership (`borrow`, `mut borrow`) at compile time before emitting C99 or Free Pascal.
- **Dual-backend parity:** Every Zephyr module passes both **Free Pascal** and **GCC C99** with identical runtime output (`delsafec test --diff`).
- **Audited C libraries for heavy lifting:** Native `sqlite3`, PostgreSQL `libpq`, and OpenSSL `4.1.1` (`libcrypto` + `libssl`) — never custom cryptography.

---

## ⚡ Quick Jumps by Topic

- **First server & routing (`:id`, groups, middleware):** [Course 01](Course/01-introduction-and-setup.md) · [02. Routing](Course/02-http-server-and-routing.md) · [03. Middleware](Course/03-middleware-and-dx.md)
- **WebSockets, SSE, worker pools & graceful shutdown:** [04. Real-Time WS & SSE](Course/04-realtime-websockets-and-sse.md) · [05. Concurrency & Proxy Hardening](Course/05-concurrency-proxy-and-shutdown.md)
- **SQLite3, PostgreSQL (`libpq`), ORM & 1-line Auto-REST:** [06. Multi-DB & QueryBuilder](Course/06-database-core-and-query-builder.md) · [07. ORM, Migrations & Auto-REST](Course/07-orm-migrations-and-autorest.md)
- **SOA Contracts, JSON-RPC 2.0, Binary `ZRPC`, Swagger UI:** [08. SOA & RPC](Course/08-soa-contracts-and-rpc.md) · [09. Codegen & OpenAPI 3.1](Course/09-codegen-openapi-and-swagger.md)
- **OpenSSL Crypto, JWT, JWKS, OIDC, RBAC & Audit Logs:** [10. Audited Cryptography](Course/10-audited-cryptography.md) · [11. Enterprise Auth & RBAC](Course/11-enterprise-auth-rbac-and-audit.md)
- **Zero-socket testing & deployment:** [12. Testing & Full-Stack Capstone](Course/12-testing-and-production-capstone.md)
- **Cache, Background Jobs, DDD/CQRS, Webhooks & PDF Reports:** [13. Caching, Jobs, DDD & Reporting](Course/13-caching-jobs-ddd-and-reporting.md)
- **Ring-Buffered `.gz` Logging, Prometheus `/metrics`, Health Probes & OTLP Tracing:** [14. Observability & Benchmarks](Course/14-observability-logging-metrics-and-tracing.md)
- **Clustering, Reverse Proxy, TLS 1.3 / HTTP/2 & `bv zephyr deploy`:** [15. Clustering, TLS & Production Deploy](Course/15-clustering-tls-and-production-deploy.md)

---

## 🌐 Back to BlaiseVue

- **[BlaiseVue Documentation Hub](../../../doc/README.md)**
- **[BlaiseVue Complete Course (29 Modules)](../../../doc/Course/README.md)**
- **[59. DelSafe Integration & Zephyr Native Backend](../../../doc/Documentation/59-delsafe-integration-and-zephyr-backend.md)**
