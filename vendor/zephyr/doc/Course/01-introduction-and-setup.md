# 📝 Module 01: Introduction, DelSafe & Your First Zephyr Server
**Understand what a native backend does, why DelSafe keeps it fast and memory-safe, and launch your first Zephyr API.**

If you have built pages in BlaiseVue (`*.bv`), you already know Pascal syntax and how a browser displays data. In this module, we cross to the server side: **how your backend receives requests, validates data, and replies in microseconds**.

---

## 🍽️ 1. The Kitchen Analogy (Why Do We Need a Backend?)

Imagine a restaurant:
- **BlaiseVue (Frontend):** The menu, tables, and dining room that customers see and click on.
- **Database (`SQLite` / `PostgreSQL`):** The pantry and cold storage room where ingredients live permanently.
- **Zephyr (Backend):** The kitchen and head chef in between. Customers **never** walk directly into the storage room — the chef checks their order, enforces safety rules, prepares the dish, and sends out the response!

```mermaid
flowchart LR
    U["Browser / Mobile App (BlaiseVue)"] -->|"HTTP Request (GET /api/items)"| Z["Zephyr Server (Port 8091)"]
    Z -->|"Validates & Queries"| D["Database (SQLite3 / PostgreSQL)"]
    D -->|"Rows"| Z
    Z -->|"JSON Response (HTTP 200)"| U
```

---

## 🛡️ 2. Why Zephyr Uses DelSafe

Traditional C/C++ servers are fast but easy to crash with use-after-free or buffer-overflow bugs. Garbage-collected runtimes are safer, but pause unpredictably under heavy load.

**DelSafe** gives you Pascal readability **plus** compile-time ownership checks **plus** two native backends:
- **Zero garbage collector:** No stop-the-world pauses.
- **`borrow` vs `mut borrow`:** Functions declare whether they only read data (`borrow req: Request`) or modify it (`mut borrow srv: ZephyrServer`). The compiler refuses dangling references before producing a single machine instruction!
- **Dual Compilation:** The exact same `.dels` program compiles via **GCC C99** (the default for `bv zephyr` / `delsafe.json`, with peak `-O3 -flto` performance) or **Free Pascal** (`ppcx64`, via `--target=pascal` / `--backend=pascal`).
- **Audited Native C Libraries on Both Backends:** Whether you compile with GCC or Free Pascal, Zephyr's SQLite3, PostgreSQL (`libpq`), OpenSSL cryptography/TLS (`libcrypto`/`libssl`) modules bind directly to the system's C libraries via `extern c` (no `clang` needed for Zephyr itself — on Windows, MSYS2 UCRT64 provides both `gcc` and those DLLs cleanly).

> [!NOTE]
> Think of `borrow` like **letting a friend read your book without ripping pages out**, and `mut borrow` like **lending a whiteboard marker so they can update the score cleanly**.

---

## 📂 3. Two Ways Zephyr Lives in BlaiseVue

| Location | What it is | When you touch it |
| :--- | :--- | :--- |
| **`vendor/zephyr/`** | The core Zephyr framework & SDK (`Zephyr`, `ZephyrOrm`, `ZephyrSoa`, `ZephyrCrypto`, `ZephyrAuth`, tests, demo). | Included automatically via `-I` when you run `bv zephyr`. |
| **`server-zephyr/`** | **Your** application backend folder inside a BlaiseVue project (created by `bv create my-app --backend=zephyr` or `bv zephyr init`). | Where you define your routes, schemas, SOA services, and startup port (`8091` by default). |

---

## 🚀 4. Creating & Running Your First Zephyr Backend

### Option A: Inside Any BlaiseVue Project
```bash
# Scaffold frontend + Zephyr backend together:
bv create my-shop --backend=zephyr
cd my-shop

# Build frontend + start native Zephyr server on port 8091:
bv zephyr run

# Or run frontend HMR (:8080) + Zephyr (:8091) in two terminals (`bv dev` auto-proxies /api/* & /ws -> :8091):
bv dev
```

Or add Zephyr later to an existing BlaiseVue project:
```bash
bv zephyr init
bv zephyr status
bv zephyr run --port 8091
```

### Option B: Minimal `hello_zephyr.dels` Program
Inside `server-zephyr/` (or a standalone folder with `-I vendor/zephyr/src`), here is a complete HTTP API in 18 lines:

```delsafe
module hello_zephyr;

import Zephyr;

function HandleHello(req: Request) return Response is
begin
    return OkJson("{\"message\":\"Hello from Zephyr!\",\"path\":\"" + req.path + "\"}");
end HandleHello;

program Main;
var
    srv: ZephyrServer;
begin
    srv := NewServer(8091);
    srv.Get("/api/hello", HandleHello);
    PrintLn("Zephyr listening on http://localhost:8091/api/hello");
    ListenAndServe(mut borrow srv);
end hello_zephyr.
```

Compile and verify on both C99 and Free Pascal:
```bash
delsafec build --backend=c
delsafec build --backend=pascal
```

And inside `vendor/zephyr/`, run the entire framework verification suite:
```bash
delsafec test --target=all
delsafec test --diff
```

---

## 🎯 5. Practical Exercise

1. Run `bv zephyr status` inside a BlaiseVue project (or `delsafec test --target=all` inside `vendor/zephyr/`).
2. Open [zephyr_demo.dels](../../examples/zephyr_demo.dels) and trace how `NewServer(port)` registers `/api/health` and `--self-test`.
3. Add a `/api/ping` route to your test server returning `Status(200).Json("{\"pong\":true}")`.

---
**Course Navigation:** [Course Hub](README.md) | **Next →** [Module 02: HTTP/1.1 Server, Routing & Groups](02-http-server-and-routing.md)
