# Zephyr v1.0.0 Security Audit & Protocol Fuzzing Report

**Status:** Passed on both **Free Pascal** and **GCC C99 (`-O3 -flto`)** with differential parity (`delsafec test --diff`).  
**Automated Regression Harness:** [tests/zephyr_fuzz_audit_test.dels](tests/zephyr_fuzz_audit_test.dels) + [tests/zephyr_security_offensive_test.dels](tests/zephyr_security_offensive_test.dels) + [tests/zephyr_test.dels](tests/zephyr_test.dels).

---

## 1. Security Audit Checklist

| Security Domain | Controls Verified | Outcome |
| :--- | :--- | :--- |
| **Memory & Ownership Safety** | Zero GC, static DelSafe borrow checker (`borrow`/`mut borrow`), bounds-checked slices, no raw user-controlled `malloc`/`free` | **PASS** (`0 errors`) |
| **Path Traversal & Null-Byte Guards** | `IsSafePath` & `IsSafeFilePath` reject `..`, `\`, `%2e%2e`, `%2e.`, `.%2e`, `%5c`, **URL-encoded `%00`**, and **raw NUL bytes** (`ZSecHasNullByte`, hardened during `v1.0.0` audit) | **PASS** (Fixed & verified) |
| **HTTP Header Injection & DoS** | `SanitizeHeaderValue` strips `\r`/`\n`; `MiddlewareBodyLimit` returns `413`; `MiddlewareJsonDepthLimit` (`ValidateJsonNestingDepth`) caps deeply nested JSON | **PASS** |
| **Reverse Proxy Spoofing** | `ExtractForwardedClientIp` ignores `X-Forwarded-For`/`X-Real-IP` unless peer matches configured CIDR `MiddlewareTrustedProxy` | **PASS** |
| **Rate Limiting & Lockout** | Bounded IP bucket table (`max 1024` LRU slot eviction in `RateLimiter`), account lockout cooldown (`RbacPolicy`) | **PASS** |
| **Cryptography Policy** | Audited **OpenSSL 4.1 (`libcrypto`/`libssl`)** FFI only (`RAND_bytes`, `CRYPTO_memcmp`, `Argon2id`, `PBKDF2`, `AES-256-GCM`, `ChaCha20-Poly1305`, `Ed25519`/`RSA-2048`/`ECDSA P-256`, TLS 1.2/1.3) | **PASS** |
| **JWT, CSRF & Webhook Auth** | Explicit `alg=none` rejection, issuer/audience/exp claims, refresh-token reuse revocation, constant-time HMAC/Stripe webhook verification (`tolerance_secs` replay guard) | **PASS** |
| **SQL Injection** | Parameterized prepared queries only (`sqlite3_bind_*` in SQLite3, `PQexecParams` `$1..$N` in PostgreSQL `libpq`, identifier quoting via `QuoteSqlIdent`) | **PASS** |

---

## 2. Deterministic Protocol Fuzzing Matrix

[tests/zephyr_fuzz_audit_test.dels](tests/zephyr_fuzz_audit_test.dels) runs **480+ deterministic adversarial iterations** (`seed = 1592643585`) across all wire parsers:

1. **HTTP/1.1 & Trace Context (`120` mutated inputs):** `FindHeaderEnd`, `ParseContentLengthFromHeaders`, `ParseByteRangeHeader`, `ParseMultipartForm`, `ParseTraceparent` — plus explicit reversed ranges (`bytes=9999-1000`), zero suffix (`bytes=-0`), and truncated multipart boundaries.
2. **RFC 6455 WebSockets (`120` mutated frames):** `DecodeClientFrameFin`, `DecodeClientFrameOpcode`, `DecodeClientFrameRawBytes`, `DecodeClientFrameConsumedBytes`, `DecodeClientFramePayload`, plus `FeedWsFrame` fragmentation state machine rejecting orphan continuation frames and non-final control frames.
3. **Binary Wire Protocols & Redis RESP2 (`120` mutated frames each):**
   - `ZrpcDecodeFrame` (`ZRPC v1` magic + FNV-1a checksum tampering rejection)
   - `DecodeH2Frame` (HTTP/2 9-byte header + truncated payload rejection)
   - `RespDecodeReply` (RESP2 arbitrary input bounds safety)

---

## 3. Findings Fixed During `v1.0.0` & Offensive Security Audits

- **Finding 1 (Path Traversal / Null-Byte Truncation & Double Encoding):** `IsSafePath` and `IsSafeFilePath` in [src/zephyr_security.dels](src/zephyr_security.dels) previously allowed `%00`, raw NUL, `%5c` (in `IsSafeFilePath`), and double-encoded sequences (`%25`).
  - **Remediation:** Added `ZSecHasNullByte` + `%00` / `%5c` / `%25` checks in [src/zephyr_security.dels](src/zephyr_security.dels) and locked regressions in [tests/zephyr_fuzz_audit_test.dels](tests/zephyr_fuzz_audit_test.dels) and [tests/zephyr_security_offensive_test.dels](tests/zephyr_security_offensive_test.dels).
- **Finding 2 (RFC 6455 Fragmented / Oversized Control Frames):** `FeedWsFrame` in [src/zephyr_ws.dels](src/zephyr_ws.dels) previously accepted control frames (`opcode >= 8`, e.g. Ping/Pong/Close) with `fin = false` or payloads exceeding 125 bytes.
  - **Remediation:** Rejected fragmented control frames (`not fin`) and control payloads `> 125` bytes per RFC 6455 §5.4/§5.5 in [src/zephyr_ws.dels](src/zephyr_ws.dels) and locked regressions in [tests/zephyr_fuzz_audit_test.dels](tests/zephyr_fuzz_audit_test.dels) and [tests/zephyr_security_offensive_test.dels](tests/zephyr_security_offensive_test.dels).
- **Finding 3 (HTTP/1.1 Smuggling & Non-Numeric `Content-Length`):** `ParseContentLengthFromHeaders` in [src/zephyr_http.dels](src/zephyr_http.dels) previously read only the first `Content-Length`, used `StrToInt` (throwing on non-numeric tokens), and did not reject `Transfer-Encoding` + `Content-Length` ambiguity or conflicting duplicate `Content-Length` headers.
  - **Remediation:** Hardened `ParseContentLengthFromHeaders` with `ParseStrictNonNegInt32`, `Transfer-Encoding` + `Content-Length` rejection, and conflicting duplicate `Content-Length` rejection, verified over live TCP loopback in [tests/zephyr_security_offensive_test.dels](tests/zephyr_security_offensive_test.dels).
- **Finding 4 (Untrusted Peer Scheme/Host Header Spoofing):** `Request.Scheme()` and `Request.Host()` in [src/zephyr.dels](src/zephyr.dels) previously read raw `X-Forwarded-Proto` / `X-Forwarded-Host` and unstripped `X-Zephyr-Scheme` even from untrusted peers.
  - **Remediation:** Stripped external `X-Zephyr-Scheme:` / `X-Zephyr-Host:` headers in `StripInternalRouteParamsHeader` ([src/zephyr_router.dels](src/zephyr_router.dels)) and restricted forwarded scheme/host resolution exclusively to trusted proxy IPs (`DispatchRequest` / `MiddlewareTrustedProxy`).
- **Finding 5 (SQL Identifier Control-Char Stripping):** Hardened `QuoteSqlIdent` in [src/zephyr_db.dels](src/zephyr_db.dels) to strip ASCII control characters (`< 32`) alongside double-quote escaping, and added live SQLite3 + Auto-REST SQLi verification in [tests/zephyr_security_offensive_test.dels](tests/zephyr_security_offensive_test.dels).
- **Finding 6 (SSRF, Open Redirect, Client CRLF & Cross-Origin Redirect Credential Leakage):**
  - **Remediation:** Added `IsPrivateOrInternalIpv4`, `IsSafeOutboundHost`, `IsSafeOutboundUrl`, and `IsSafeRedirectUrl` in [src/zephyr_security.dels](src/zephyr_security.dels), `SafeRedirect` in [src/zephyr.dels](src/zephyr.dels), CRLF header sanitization in `ZephyrHttpClient.WithHeader`, automatic `Authorization`/`Cookie` stripping across cross-origin redirects (`ZCliDoWithRedirects`), and `ClientSafeRequestRaw` / `ClientSafeGet` in [src/zephyr_client.dels](src/zephyr_client.dels).
- **Finding 7 (Drip-Slowloris Partial-Header Stalling):** `ReadOneHttpRequestFromFd` previously lacked an overall header-completion deadline when bytes trickled slowly under `read_timeout_ms`.
  - **Remediation:** Enforced a header elapsed deadline (`408 Request Timeout`) across incomplete header loops in [src/zephyr.dels](src/zephyr.dels), verified live over TCP in [tests/zephyr_security_offensive_test.dels](tests/zephyr_security_offensive_test.dels).
