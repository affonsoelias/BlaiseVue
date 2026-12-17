# 🪪 Module 11: Enterprise JWT, JWKS/OIDC, RBAC, CSRF & Audit Chain
**Protect routes, Auto-REST entities, SOA methods, and field projections using JWTs, external IdPs, scoped API keys, and tamper-evident logs.**

Authentication (*"Who are you?"*) and Authorization (*"What are you allowed to touch?"*) sit at the heart of every serious enterprise backend. **`ZephyrAuth`** (`src/zephyr_auth.dels`) brings full **mORMot-style Enterprise Auth & RBAC** natively to DelSafe on top of `ZephyrCrypto`.

---

## 🎫 1. JWT (`HS256`, `RS256`, `ES256`, `EdDSA`) & Refresh Rotation

### Signing and Verifying Tokens
All four algorithms enforce strict `alg` header checking (**rejecting `alg=none` attacks**) and check `exp`/`nbf` timestamps:

```delsafe
var
    claims_json: String;
    tok_r: Result<String, String>;
    ver_r: Result<JwtClaims, String>;
begin
    claims_json := ZephyrJwtBuildClaimsJson(
        "usr-1", "https://auth.example.com", "my-api",
        "editor", "orders:read,orders:write", "acme", "jti-001",
        now_epoch, now_epoch + 900
    );
    tok_r := ZephyrJwtSignHS256(borrow claims_json, borrow hs256_secret);
    ver_r := ZephyrJwtVerifyHS256(borrow tok_r.value, borrow hs256_secret, now_epoch + 10);
end
```

### Refresh-Token Rotation + Reuse Detection (`SessionManager`)
If an attacker steals a refresh token and replays it **after** the legitimate user already rotated it:
1. `RotateRefreshToken` detects `.used = true` on that token hash.
2. It **immediately revokes the entire token `family_id`** (locking out both attacker and stolen session!).

---

## 🌍 2. Migrating Smoothly with External IdPs (`JWKS` & `OIDC PKCE`)

Already using **Supabase Auth, Auth0, Keycloak, or Google Sign-In**? Validate their tokens directly inside Zephyr using `JwksCache` (backed by OpenSSL `libssl` TLS fetching) and OIDC PKCE `S256` helpers:

```delsafe
var
    jwks: JwksCache;
    oidc: OidcProviderConfig;
    claims_r: Result<JwtClaims, String>;
begin
    oidc := OidcSupabaseConfig("my-proj-ref", "client-id", "client-secret", "https://app.example.com/cb");
    // Build PKCE S256 login URL:
    // url := BuildOidcAuthorizeUrl(borrow oidc, "random-state", "random-nonce", "pkce-verifier");

    jwks := NewJwksCache(borrow oidc.jwks_uri, 3600);
    // Fetches over HTTPS via OpenSSL libssl when empty or TTL-expired (or LoadJwksJson offline):
    claims_r := VerifyExternalJwtWithJwks(mut borrow jwks, borrow incoming_jwt, "https://my-proj-ref.supabase.co/auth/v1", "authenticated", 0);
end
```

Supports `RS256` (RSA), `ES256` (ECDSA P-256), and `EdDSA` (Ed25519) keys transparently!

---

## 🛡️ 3. Granular RBAC, Scoped API Keys & Field Projection

Define groups (`AuthGroup`) with wildcard permissions (`"*"`, `"orders:*"`) and assign users (`AuthUser`):

```delsafe
var
    rbac: RbacPolicy;
    alice: AuthUser;
begin
    rbac := NewRbacPolicy(5, 300); // Lock account for 300s after 5 failed logins!
    PolicyAddGroup(mut borrow rbac, borrow NewAuthGroup("editor", "orders:*,entity:products:read,entity:products:write"));
    alice := NewAuthUser("usr-1", "alice", "acme", "editor", "soa:OrderService:Quote", "id,sku,price");
    PolicyAddUser(mut borrow rbac, borrow alice);
end
```

Enforce across **four** granular layers:
1. **HTTP Routes:** `srv.Use(MiddlewareRequirePermission(borrow rbac, borrow hs_secret, 0, "orders:write"))` or `MiddlewareRequireRole(...)`
2. **SOA Calls:** `AuthorizeSoaCall(borrow rbac, borrow user, "OrderService", "Quote")` → `403 Forbidden` if missing
3. **Auto-REST Entities:** `AuthorizeRestEntityOp(borrow rbac, borrow user, "products", "write")`
4. **Field Projection:** `FilterAllowedFieldsCsv(borrow rbac, borrow bob, "products", "id,sku,cost_secret")` → strips unauthorized columns automatically!

For machine-to-machine scripts, `ApiKeyStore` generates prefixed keys (`zph_live_<prefix>_<random>`), stores only their SHA-256 hashes, enforces scopes (`MiddlewareRequireApiKey`), and supports instant revocation (`RevokeApiKey`).

---

## 🔒 4. Anti-CSRF, Account Lockout & Tamper-Evident Audit Log

- **Anti-CSRF (`MiddlewareCsrfGuard`):** Binds an HMAC-SHA256 `X-CSRF-Token` to the `HttpOnly; SameSite=Strict; Secure` session cookie (`BuildSessionCookieHeader`), blocking unsafe `POST`/`PUT`/`DELETE` requests without a valid token (`403`).
- **Account Lockout:** `RecordFailedLogin` → `IsAccountLocked` → `ResetAccountLockout`.
- **Tamper-Evident Security Audit Chain:** Every `AppendSecurityAudit(...)` hashes `seq | timestamp | actor | action | resource | outcome | prev_hash` using HMAC-SHA256. Modifying **any historical event** causes `VerifySecurityAuditChain(...)` to return `false` immediately!

```mermaid
flowchart LR
    G["GENESIS"] --> E1["Event #1 (HMAC)"]
    E1 -->|"prev_hash"| E2["Event #2 (HMAC)"]
    E2 -->|"prev_hash"| E3["Event #3 (HMAC)"]
```

---

## 🎯 5. Practical Exercise

1. Issue a `TokenPair` with `IssueTokenPair`, rotate it once, replay the old refresh token, and assert both the replay AND the newer token get revoked!
2. Protect a test server with `MiddlewareCsrfGuard` and verify `GET` passes while `POST` returns `403` without `X-CSRF-Token` and `200` with a `GenerateCsrfToken` token.
3. Append 2 audit events, mutate `rbac.audit_events[0].outcome := "HACKED"`, and verify `VerifySecurityAuditChain` flips from `true` to `false`.

---
**Course Navigation:** [← Module 10](10-audited-cryptography.md) | [Course Hub](README.md) | **Next →** [Module 12: Zero-Socket Testing, Parity Diffing & Full-Stack Capstone](12-testing-and-production-capstone.md)
