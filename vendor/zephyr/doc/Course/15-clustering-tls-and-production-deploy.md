# 🌍 Module 15: Clustering, Reverse Proxy, TLS 1.3 & Production LTS Deploy
**Scale horizontally with service discovery, health-checked load balancing, circuit breakers, Redis cluster sync, primary/replica DB splitting, optional TLS 1.3 / HTTP/2, and 1-command production bundles.**

In this final module, you take Zephyr `v1.0.0 LTS` from a single fast binary to a fault-tolerant cluster ready for Linux `systemd`, Windows Server, Docker containers, Caddy, or Nginx + Cloudflare.

---

## 🏙️ 1. The Multi-Kitchen Franchise Analogy

When one server isn't enough:
- **Service Registry (`ServiceRegistry`):** A live directory tracking which kitchen instances are alive via heartbeats (`HeartbeatServiceInstance`) and sweeping dead ones (`SweepExpiredInstances`).
- **Load Balancer & Circuit Breaker (`LoadBalancer` + `CircuitBreaker`):** A smart maître d' routing requests across healthy nodes (`LbRoundRobin`, `LbWeightedRoundRobin`, `LbLeastConn`, `LbIpHash`). If one node starts failing, the circuit breaker trips `CbOpen` cleanly and stops hammering it until cooldown recovery (`CbHalfOpen` -> `CbClosed`).
- **Primary / Replica DB Splitting (`DbClusterRouter`):** Sends `INSERT`/`UPDATE`/`DELETE` + immediate *Read-Your-Own-Writes* reads to **primary**, spreads normal `SELECT` traffic across replicas, and automatically falls back to primary if a replica trips!

```mermaid
flowchart LR
    EDGE["Caddy / Nginx + Cloudflare (TLS 1.2/1.3, HTTP/2/3)"] -->|HTTP Keep-Alive / WS| LB["Zephyr Cluster Node / Proxy"]
    LB --> N1["Zephyr Node 1"]
    LB --> N2["Zephyr Node 2"]
    N1 <-->|"Redis Pub/Sub (Cache + WS Room Sync)"| N2
    N1 -->|"Writes + RYOW"| PRIM["DB Primary (SQLite / PostgreSQL)"]
    N1 -->|"Reads (Circuit-Breaker Protected)"| REP["DB Replicas"]
```

---

## ⚖️ 2. Discovery, Circuit Breakers & HTTP Proxy (`ZephyrCluster`)

```delsafe
var
    reg: ServiceRegistry;
    lb: LoadBalancer;
    resp: Response;
begin
    reg := NewServiceRegistry(30); // 30s heartbeat TTL
    RegisterServiceInstance(mut borrow reg, "api-1", "orders", "10.0.1.11", 8091, 2, "{}", now_epoch);
    RegisterServiceInstance(mut borrow reg, "api-2", "orders", "10.0.1.12", 8091, 1, "{}", now_epoch);

    lb := NewLoadBalancer("orders", LbStrategy.LbLeastConn, 3, 15);
    LbSyncFromRegistry(mut borrow lb, mut borrow reg);

    // Health-probe all backends and forward an incoming HTTP Request safely:
    _ := LbProbeAllBackends(mut borrow lb, "/health/ready", 500, now_epoch);
    resp := ProxyForwardRequest(mut borrow lb, borrow req, 3000, now_epoch);
end
```

- **Cluster Cache & WebSocket Room Sync:** Broadcast cache invalidations (`BroadcastCacheInvalidation` / `ApplyClusterCacheInvalidation`) and WebSocket room broadcasts (`BroadcastWsRoomFanout` / `ApplyClusterWsFanout`) across nodes while automatically suppressing self-node echoes (`self_node_id`).
- **Database R/W Splitting:** Use `NewDbClusterRouter`, `AddDbReplica`, and `SqliteClusterQuery` / `SqliteClusterExec` for automatic read/write routing with circuit-breaker failover.

---

## 🔐 3. Reverse-Proxy First + Optional Standalone TLS 1.3 & HTTP/2 (`ZephyrTls`)

Zephyr recommends a **Reverse-Proxy First** architecture (**Caddy** or **Nginx** + Cloudflare terminating public HTTPS and proxying over loopback HTTP/1.1 Keep-Alive/WebSockets to Zephyr).

When you also need standalone encrypted listeners (internal service meshes or direct TLS edge nodes), `ZephyrTls` wraps audited **OpenSSL 4.1 (`libssl` / `libcrypto`)** directly — zero custom cryptography:

```delsafe
var
    cfg: TlsConfig;
    tctx_r: Result<TlsServerContext, String>;
begin
    cfg := DefaultTlsConfig("certs/fullchain.pem", "certs/privkey.pem");
    cfg.min_version := TlsMinVersion.Tls13;
    tctx_r := NewTlsServerContext(borrow cfg);
    // ServeSingleTlsConnection(...) handles TLS 1.2/1.3 + HTTP/1.1 dispatch & HTTP/2 preface!
end
```

`ZephyrTls` also exports a full RFC 9113 HTTP/2 binary frame codec (`EncodeH2Frame`, `DecodeH2Frame`, `BuildH2SettingsFrame`, `BuildH2HeadersFrame`, `BuildH2DataFrame`, `BuildH2PingFrame`, `BuildH2GoAwayFrame`).

---

## 📦 4. One-Command Production Bundle (`bv zephyr deploy --zip`)

Inside any BlaiseVue + Zephyr project:

```bash
bv zephyr deploy --zip --port 8091
```

Look at everything assembled automatically in `deploy/server-zephyr/`:
- `zephyr_server[.exe]` — stripped native **GCC C99 `-O3 -flto -s`** binary (or FPC with `--target=pascal`) + any required runtime DLLs
- `dist/` — hashed BlaiseVue SPA frontend bundle
- `Caddyfile` & `nginx.conf` — production reverse-proxy configs with TLS 1.2/1.3, WebSocket upgrades, Cloudflare real IP, and `/health/ready` health checks
- `zephyr.service` — hardened Linux `systemd` unit (`ProtectSystem=strict`, `LimitNOFILE=65536`)
- `install-windows-service.ps1` — Windows Service installer (`NSSM` / `sc.exe`)
- `Dockerfile` — minimal multi-stage distroless OCI container (`gcr.io/distroless/cc-debian12`)

---

## 🔒 5. Zephyr `v1.0.0 LTS` Stability & Migration Resources

- **[API Stability Guarantee (25 Frozen Modules, SemVer 1.x)](../../API_STABILITY.md)**
- **[Security Audit & 480+ Protocol Fuzzing Checks](../../SECURITY_AUDIT.md)**
- **Coming from another Pascal framework?**
  - 🐎 **[Zephyr for Horse Developers](../Guides/zephyr-for-horse-developers.md)**
  - 🏛️ **[Zephyr for mORMot 2 Developers](../Guides/zephyr-for-mormot2-developers.md)**

---
**Course Navigation:** [← Module 14](14-observability-logging-metrics-and-tracing.md) | [Course Hub](README.md) | [Zephyr Docs Hub](../README.md)
