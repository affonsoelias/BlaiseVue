# 🔐 Security & Production Hardening Guide

BlaiseVue and Zephyr ship with defense-in-depth protections built into both the frontend compiler/runtime and the native backend engines. Before deploying an application to production, follow this checklist to ensure safe defaults are enforced.

---

## 1. Frontend & Runtime Protections (`core/`, `bin/`)

- **CSP-Safe Template Engine (`BVCompiler.pas` / `BVReactivity.pas`):**
  - Template expressions run through `bv.fastEval` (zero `with()`, zero `eval()`/`new Function()`).
  - `__proto__`, `constructor`, and `prototype` lookups/writes are blocked across `bv.fastEval`, `bv.getDeepValue`, and `bv.setDeepValue` to prevent Prototype Pollution.
  - Attribute URL bindings (`:href`, `:src`, `:action`, `:formaction`, `b-bind`) automatically neutralize `javascript:`, `vbscript:`, `data:text/html`, and `data:image/svg+xml` schemes to `about:blank`, and dynamic bindings (`:attr` / `b-bind`) drop inline `on*` DOM event handlers (`onclick`, `onerror`, etc.) and `srcdoc` attributes.
  - Text interpolations (`{{ ... }}`) always write inert `textContent`.
- **Static & Local Dev/Edge/Studio Servers:**
  - `bin/dev-server.js` enforces normalized path boundary checks (preventing sibling-prefix bypasses, `%2e%2e`, null bytes, and symlink escapes). Never expose `bv serve` / `dev-server.js` or `bv studio` (`bin/studio-server.js`) on public internet interfaces—they are local development tools only (`studio-server.js` rejects cross-origin browser requests by default, caps WebSocket frames at `2 MiB`, and `BlaiseStudio` blocks WebSocket `studio:eval` unless explicitly opted in on loopback).
  - `bin/edge-server.js` enforces a `2 MiB` body cap (`413 Payload Too Large`) and strips `\r`/`\n` control bytes from outgoing headers.

---

## 2. mORMot 2 Backend Production Checklist (`server-mormot/`)

1. **Always set `BLAISE_JWT_SECRET` in production:**
   - `TAuthService` reads `BLAISE_JWT_SECRET` from the environment and emits `[SECURITY WARNING]` at startup if left unset. Generate a strong random secret (at least 32 random bytes) in production `.env` / container secrets.
2. **Password Hashing:**
   - `AuthService.pas` hashes every password with a cryptographic 16-byte random salt (`TAesPrng.Fill(16)`) and **10,000-iteration PBKDF2-HMAC-SHA256** (`Pbkdf2HmacSha256`) verified in constant time.
3. **Protect Sensitive CRUD & RPC Endpoints:**
   - Public registration (`POST /api/auth/register`) always assigns the `'user'` role regardless of client-supplied `role` fields.
   - Pass `--protected` when scaffolding sensitive models:
     ```bash
     bv mormot crud Invoice total:currency customer:string --protected
     ```
     This automatically scaffolds `AuthService` if needed and enforces `FAuthService.RequireAuth(Ctxt, Result)` (`401 Unauthorized` without a valid Bearer HS256 JWT).
   - If your app uses `TRpcDispatcher`, set `FRpcDispatcher.RequireAuth := True` in production unless all RPC methods are intentionally public.
4. **Static Path Traversal Guard:**
   - Generated `ServerApp.pas` rejects `..`, `\`, `%2e%2e`, `%5c`, `%00`, `%25`, and resolved paths outside `FDistPath` with `403 Forbidden`.
5. **Restrict CORS & Security Response Headers in Production:**
   - `ServerApp.pas` reads `BLAISE_CORS_ORIGIN` from the environment (logging `[SECURITY WARNING]` and falling back to `*` only when unset in local development) and emits `Vary: Origin`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy: strict-origin-when-cross-origin` by default.
   - Always configure `BLAISE_CORS_ORIGIN=https://your-domain.example` alongside `BLAISE_JWT_SECRET` in production `.env` or container runtime secrets.
6. **Container & `.dockerignore` Hygiene:**
   - `bv mormot docker` and `bv zephyr deploy` generate non-root containers (`USER blaise` / `USER 65532:65532`) and `.dockerignore` files excluding `.env`, `.env.*`, `*.pem`, `*.key`, `*.pfx`, `*.p12`, `*.sqlite`, and `*.db` so local secrets never leak into OCI image layers.

---

## 3. Zephyr Native Backend Hardening (`vendor/zephyr/`)

For full protocol & audit details, see [`vendor/zephyr/SECURITY_AUDIT.md`](../../vendor/zephyr/SECURITY_AUDIT.md). Key production controls:

- **HTTP/1.1 Wire Safety:** Rejects `Transfer-Encoding` + `Content-Length` smuggling ambiguity (`400 Bad Request`), conflicting duplicate `Content-Length` headers, malformed non-numeric lengths, oversized headers/bodies (`431`/`413`), and drip-Slowloris stalled headers (`408 Request Timeout`).
- **Reverse Proxy Trust:** Set `cfg.trust_proxy := true` and restrict `cfg.trusted_proxies` to your actual reverse-proxy CIDR (e.g., `"127.0.0.1,10.0.0.0/8"`). `X-Forwarded-For`, `X-Forwarded-Proto` (`req.Scheme()` / `req.IsHttps()`), and `X-Forwarded-Host` (`req.Host()`) are ignored for untrusted peers, and spoofed `X-Zephyr-*` internal headers are stripped unconditionally.
- **SSRF & Open Redirect Protection:**
  - Always validate user-supplied redirect destinations with `SafeRedirect(next_url, "/fallback", 302)` or `IsSafeRedirectUrl(...)` (blocks `//evil.com`, off-site schemes, `\`, and CRLF).
  - Use `ClientSafeGet` / `ClientSafeRequestRaw` / `IsSafeOutboundUrl` whenever fetching user-provided webhook or external URLs (blocks loopback, `169.254.169.254` cloud metadata, RFC 1918 private subnets, and strips `Authorization`/`Cookie` automatically on cross-origin redirects).
- **CSRF, WebSocket & Uploads:** Protect cookie-authenticated state-changing routes with `MiddlewareCsrfGuard` and issue cookies via `BuildSessionCookieHeader(..., true, "Strict")`. WebSocket handlers (`HandleWsSession`, `IsOversizedClientFrame`, and `FeedWsFrame`) enforce a `4 MiB` cap and close oversized frames immediately with RFC 6455 `1009` (`Message Too Big`), and `ParseMultipartForm` sanitizes uploaded `filename` fields (`SanitizeUploadFilename`) to strip directory traversal prefixes (`../`, `..\`) and control bytes.
- **CLI Package, npm & Archive Safety:** `bv lib install` and `bv tool install` reject Zip Slip archive entries; `bv lib remove` / `bv tool install` validate single-segment package names (`IsSafePackageSegment`) to block `../` directory deletion or writes outside `lib/` / `~/.blaisevue/`; and `bv npm` (`uBVNpm.pas` / `bin/bv-npm.js`) blocks CLI shell metacharacters (`IsSafeNpmArg`), HTML `<importmap>` token breakouts (`IsSafeManifestToken`), and package path traversal outside `node_modules/<pkg>/` (`resolveSafeInside`).
- **Database Queries:** Always use bound parameters (`?` on SQLite, `$1..$N` on PostgreSQL) or the typed `QueryBuilder` / `Orm*` APIs; `QuoteSqlIdent` strips ASCII control bytes before quoting identifiers.

---

## 4. Automated Security Verification

### Auditing Your Own BlaiseVue Application (`bv test security`)

Inside any BlaiseVue app created with `bv create`:

```bash
# Scaffold starter XSS / fastEval / URL-sanitization tests and run full project audit
bv test security --init

# Run ongoing security checks (tests/security/* + frontend/backend SAST + npm audit + live HTTP probes)
bv test security

# Fail on production hardening warnings too (e.g. wildcard CORS, unconfigured npm lockfile/audit warnings)
bv test security --strict
```

What `bv test security` checks in your app:
1. **`tests/security/*.test.pas` & `.test.dels`:** Compiles and runs your project's security specs via Pas2JS + Vitest / DelSafe.
2. **Frontend SAST (`src/`):** Flags `.innerHTML`/`.outerHTML`, `eval()`, `new Function()`, hardcoded `javascript:` links, and `allowEval := True`.
3. **Backend SAST (`server-mormot/` & `server-zephyr/`):** Verifies mORMot static path-traversal guards, PBKDF2 `AuthService` strength, `RpcService` `RequireAuth`, Zephyr `SafeRedirect` / `ClientSafe*` SSRF checks, and parameterized SQL usage.
4. **Secrets & Build Artifacts:** Verifies `.env` is ignored by `.gitignore` and no `.env`/`.pem`/`.key`/`.sqlite`/`.db` leaked into `dist/`.
5. **Dependencies & Live Endpoints:** Runs `npm audit --omit=dev --audit-level=high` (when `package-lock.json` exists) and probes built `dist/` or compiled `server-mormot` binaries against traversal and `alg:none` JWT attacks.

### Auditing the BlaiseVue Framework SDK & Zephyr Runtime

Run the built-in adversarial suites before any release:

```bash
# 1. BlaiseVue XSS, Sandbox, URL, Server Path Traversal, CSRF, DoS, Zip Slip & live mORMot attacks
bv test --sdk security --no-cache

# 2. Zephyr fuzzing (480+ protocol iterations) & offensive TCP/SQLi/SSRF/Slowloris suites
cd vendor/zephyr
delsafec test --target=all --no-cache
delsafec test --diff

# 3. Dependency vulnerability check
npm audit --omit=dev --audit-level=high
```
