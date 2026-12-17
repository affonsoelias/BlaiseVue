# 🔐 Module 10: Audited Cryptography with OpenSSL 4.1 (`ZephyrCrypto`)
**Use real, audited OpenSSL `libcrypto` primitives for CSPRNG tokens, `Argon2id` password hashes, `AES-256-GCM` encryption, and `Ed25519` / `RSA` / `ECDSA` signatures.**

In security engineering, one golden rule stands above everything else: **"Never Roll Your Own Crypto."** Even tiny timing bugs or weak random seeds can break custom math. That is why **`ZephyrCrypto`** (`src/zephyr_crypto.dels`) wraps **OpenSSL `4.1.1` (`extern c "libcrypto"`)** directly — zero homemade crypto primitives!

---

## 🎲 1. CSPRNG & Constant-Time Comparison

Never use `Random()` for session tokens or compare secret tokens with `=` (which stops at the first mismatch and leaks timing side channels!). Use hardware-seeded OpenSSL `RAND_bytes` and `CRYPTO_memcmp`:

```delsafe
var
    secret_bytes, token_url: Result<String, String>;
begin
    secret_bytes := CryptoRandomHex(32);         // 256-bit random hex string
    token_url := CryptoRandomTokenUrlSafe(32);   // URL-safe random token

    if CryptoConstantTimeEqualStr(borrow token_a, borrow token_b) then
        PrintLn("Exact match in constant time!");
    end if;
end
```

---

## 🔑 2. Password Hashing (`Argon2id` & `PBKDF2-HMAC-SHA256`)

Never store plain passwords (or plain SHA-256!). **`CryptoArgon2idHash`** calls OpenSSL 4's `EVP_KDF_derive("ARGON2ID")` with a fresh 16-byte `RAND_bytes` salt and encodes standard PHC strings (`$argon2id$v=19$m=...,t=...,p=...$...`):

```delsafe
var
    hash_r: Result<String, String>;
begin
    hash_r := CryptoArgon2idHash("MyStrongPassword!", 2, 65536, 1);
    if hash_r.is_ok and CryptoVerifyPassword("MyStrongPassword!", borrow hash_r.value) then
        PrintLn("Password verified!");
    end if;

    // PBKDF2-HMAC-SHA256 is also supported natively:
    hash_r := CryptoPbkdf2Hash("MyStrongPassword!", 100000);
end
```

`CryptoVerifyPassword` parses the `$argon2id$` or `$pbkdf2-sha256$` parameters automatically and checks in constant time!

---

## 📦 3. Authenticated Encryption (`AES-256-GCM` & `ChaCha20-Poly1305`)

Authenticated Encryption with Associated Data (**AEAD**) guarantees **both secrecy AND tamper-detection**. Notice `aad` binds extra context (such as `"tenant:acme"`): even with the right key, decrypting under a different tenant's AAD fails!

```delsafe
var
    key_r: Result<array of UInt8, String>;
    sealed_r, open_r: Result<String, String>;
begin
    key_r := CryptoRandomBytes(32);
    if key_r.is_ok then
        sealed_r := CryptoSealAesGcm(borrow key_r.value, "api-key-secret-xyz", "tenant:acme");
        // Produces: v1.AES-256-GCM.<b64nonce>.<b64ciphertext_and_tag>

        open_r := CryptoOpenAesGcm(borrow key_r.value, borrow sealed_r.value, "tenant:acme");
        // open_r.is_ok = true, open_r.value = "api-key-secret-xyz"

        // Wrong context AAD fails tag verification cleanly:
        Assert(CryptoOpenAesGcm(borrow key_r.value, borrow sealed_r.value, "tenant:other").is_err);
    end if;
end
```

Prefer **`ChaCha20-Poly1305`**? Just swap `CryptoSealAesGcm`/`CryptoOpenAesGcm` for `CryptoSealChaCha20`/`CryptoOpenChaCha20`!

---

## ✍️ 4. Digital Signatures (`Ed25519`, `RSA-2048` & `ECDSA P-256`) & JWK Export

`ZephyrCrypto` uses ABI-safe OpenSSL `EVP_PKEY` APIs for key generation, signing, verification, PEM export, and RFC 7517 JWK public-key export:

- **Ed25519 (`EdDSA`):** `CryptoEd25519KeyGen()`, `CryptoEd25519Sign(...)`, `CryptoEd25519Verify(...)`
- **RSA-2048 (`RS256`):** `CryptoRsa2048KeyGenPem()`, `CryptoRsaSignSha256(...)`, `CryptoRsaVerifySha256(...)`, `CryptoRsaPublicPemToJwk(...)`, `CryptoRsaVerifyJwkSha256(...)`
- **ECDSA P-256 (`ES256`):** `CryptoEcP256KeyGenPem()`, `CryptoEcP256SignSha256Raw(...)`, `CryptoEcP256VerifySha256Raw(...)`, `CryptoEcP256PublicPemToJwk(...)`, `CryptoEcP256VerifyJwkSha256Raw(...)`

---

## 🎯 5. Practical Exercise

1. Hash a test password with `CryptoArgon2idHash`, assert `CryptoVerifyPassword` passes on the real password and fails on a wrong one.
2. Seal a secret string with `CryptoSealChaCha20` and verify tampering 1 character inside `sealed.value` causes `CryptoOpenChaCha20` to return `Err(...)`.
3. Generate an `Ed25519` keypair with `CryptoEd25519KeyGen()`, sign a message, and verify it passes only with the matching `public_b64u`.

---
**Course Navigation:** [← Module 09](09-codegen-openapi-and-swagger.md) | [Course Hub](README.md) | **Next →** [Module 11: Enterprise JWT, JWKS/OIDC, RBAC, CSRF & Audit Chain](11-enterprise-auth-rbac-and-audit.md)
