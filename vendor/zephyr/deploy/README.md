# Zephyr Production Deployment Templates (`v0.9.0`)

Zephyr follows a **Reverse-Proxy First** production architecture:

1. **Recommended Default (Caddy / Nginx + Cloudflare):**
   - Place **[Caddyfile](Caddyfile)** or **[nginx.conf](nginx.conf)** in front of one or more Zephyr nodes (`127.0.0.1:8091`, etc.).
   - Caddy/Nginx handles internet-facing **TLS 1.2 / 1.3**, **HTTP/2 & HTTP/3**, **Let's Encrypt**, and **Cloudflare `CF-Connecting-IP`** restoration, while Zephyr stays ultra-fast over loopback HTTP/1.1 Keep-Alive + WebSocket upgrade.
   - Configure `MiddlewareTrustedProxy(...)` in Zephyr so `req.ClientIp()` extracts the real client IP safely.

2. **Optional Standalone TLS 1.2 / 1.3 + HTTP/2 (`ZephyrTls`):**
   - For internal zero-trust service meshes or standalone edge deployments without Caddy/Nginx, import `ZephyrTls` (`src/zephyr_tls.dels`), backed strictly by audited **OpenSSL 4.1 (`libssl` / `libcrypto`)**.

3. **Host Service & Container Targets:**
   - **Linux `systemd`:** **[zephyr.service](zephyr.service)** (non-root `zephyr` user, `ProtectSystem=strict`, `LimitNOFILE=65536`, `SIGTERM` graceful drain).
   - **Windows Service:** **[install-windows-service.ps1](install-windows-service.ps1)** (supports NSSM or built-in `sc.exe`).
   - **Container / OCI:** **[Dockerfile](Dockerfile)** (`gcr.io/distroless/cc-debian12`, non-root `65532:65532`).
   - **BlaiseVue CLI:** `bv zephyr deploy --zip` automatically generates `Caddyfile`, `nginx.conf`, `zephyr.service`, `install-windows-service.ps1`, and `Dockerfile` inside `deploy/server-zephyr/` alongside your stripped native binary and `dist/`.
