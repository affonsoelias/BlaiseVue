# 🏎️ Module 05: Worker Pools, Reverse-Proxy Hardening & Graceful Shutdown
**Scale your server across OS CPU threads, run cleanly behind Nginx/Caddy/Cloudflare, and drain in-flight requests safely on exit.**

When your app moves from localhost into production, three questions become essential:
1. Can it handle many users at the exact same moment?
2. Can it trust the real user's IP behind a load balancer without letting attackers spoof headers?
3. When you deploy an update (`Ctrl+C` / `SIGTERM`), does it finish active requests cleanly instead of cutting people off?

---

## 🧵 1. Multi-Threaded Worker Pools (`spawn` & `Channel<T>`)

Zephyr leverages **DelSafe OS threads (`spawn`)**, lock-free atomics (`Sync.AtomicInt32`), and bounded **`Channel<T>`** dispatch queues:

```mermaid
flowchart LR
    A["Accept Loop (WaitSocketReadable)"] -->|"DispatchJob"| CH["Bounded Channel<DispatchJob>"]
    CH --> W1["Worker Thread 1"]
    CH --> W2["Worker Thread 2"]
    CH --> W3["Worker Thread N"]
    W1 & W2 & W3 --> R["Keep-Alive Socket Response"]
```

Configure worker count via `ZephyrConfig` and run with `ServePool`:

```delsafe
var
    cfg: ZephyrConfig;
    srv: ZephyrServer;
    ctrl: ShutdownController;
begin
    cfg := DefaultConfig(8091);
    cfg.worker_threads := 8;
    cfg.shutdown_grace_ms := 5000;
    cfg.idle_timeout_ms := 15000;

    srv := NewServerWithConfig(cfg);
    ctrl := NewShutdownController(); // Installs SIGINT/SIGTERM handlers automatically!
    ListenAndServeConcurrent(mut borrow srv, borrow ctrl);
    DestroyShutdownController(mut borrow ctrl);
end
```

### Non-Blocking Socket Polling
Instead of burning CPU spinning or blocking forever, Zephyr uses OS-portable non-blocking I/O (`std/net.dels` `Poll` / `select` + `SocketSetNonBlockingMode`):
- `WaitSocketReadable(fd, timeout_ms)` checks a single listener/client socket with millisecond precision.
- `PollSocketsRead(borrow fds, timeout_ms)` polls batches of sockets simultaneously (`POLL_READ`).

---

## 🛡️ 2. Reverse-Proxy Hardening (`MiddlewareTrustedProxy`)

In production, Zephyr usually sits behind **Caddy, Nginx, or Cloudflare**. Those proxies connect from an internal IP like `127.0.0.1` or `10.0.1.5` and place the visitor's real IP in `X-Forwarded-For`.

> [!WARNING]
> **Never trust `X-Forwarded-For` blindly!** If a hacker connects directly from `198.51.100.77` and sends `X-Forwarded-For: 127.0.0.1`, naive servers get fooled and bypass rate limits!

Zephyr solves this with **CIDR allowlists** (`zephyr_security.dels`):

```delsafe
cfg.trust_proxy := true;
cfg.trusted_proxies := "127.0.0.1,10.0.0.0/8";
cfg.max_json_depth := 32; // Protects parser from deeply nested {{{...}}} DoS payloads!

srv := NewServerWithConfig(cfg);
srv.Use(MiddlewareTrustedProxy("127.0.0.1,10.0.0.0/8"));
srv.Use(MiddlewareJsonDepthLimit(32));
```

Inside any handler:
- `req.ClientIP()` returns the **real visitor IP** if the TCP peer matched the trusted CIDR list — otherwise it safely ignores forged `X-Forwarded-*` headers and keeps the actual socket peer IP!
- `req.Scheme()` (`"https"` or `"http"`) and `req.IsHttps()` inspect `X-Forwarded-Proto` only from trusted proxies.
- `req.Host()` resolves `X-Forwarded-Host` / `Host` safely.

---

## 🛑 3. Graceful Shutdown & `ShutdownController`

When Kubernetes, `systemd`, or `Ctrl+C` sends `SIGINT` or `SIGTERM`:
1. `Signal.ShutdownRequested()` turns `true`.
2. The accept loop closes the listener and stops accepting new requests.
3. `WaitForGracefulDrain(borrow ctrl, timeout_ms)` waits up to `shutdown_grace_ms` for `ActiveConnections(borrow ctrl)` to hit `0`.
4. Only then does the process exit cleanly — zero dropped transactions!

---

## 🎯 4. Practical Exercise

1. Inspect [zephyr_security.dels](../../src/zephyr_security.dels) to see how `IsIpMatchOrCidr("10.20.30.40", "10.0.0.0/8")` evaluates IPv4 CIDR bitmasks in pure DelSafe.
2. Check how `ValidateJsonNestingDepth` handles `{` characters *inside JSON strings* (`"{\"text\":\"{{{ok}}}\"}"`) without false positives!
3. Build a `ZephyrTestClient` check verifying `MiddlewareTrustedProxy` accepts `X-Forwarded-For` from `127.0.0.1` and rejects it from `203.0.113.5`.

---
**Course Navigation:** [← Module 04](04-realtime-websockets-and-sse.md) | [Course Hub](README.md) | **Next →** [Module 06: Multi-Database Core (`SQLite3` & `PostgreSQL`) & Query Builder](06-database-core-and-query-builder.md)
