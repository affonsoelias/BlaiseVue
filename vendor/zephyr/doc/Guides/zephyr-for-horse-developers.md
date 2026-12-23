# 🐎 Zephyr for Horse Developers

If you already build REST APIs in Delphi or Free Pascal with **[Horse](https://github.com/HashLoad/horse)**, you will feel at home in **Zephyr** within 5 minutes.

Zephyr keeps Horse's zero-boilerplate Express-style developer experience — and adds compile-time memory safety (`borrow` / `mut borrow`), native WebSockets/SSE, SQLite3 & PostgreSQL ORM/Auto-REST, OpenSSL 4.1 auth, Prometheus metrics, and dual **Free Pascal + GCC C99 (`-O3 -flto`)** native compilation in one SDK.

---

## 🗺️ Concept Rosetta Stone

| Concept | Horse (Delphi / FPC) | Zephyr (DelSafe — FPC & GCC C99) |
| :--- | :--- | :--- |
| **Create server** | `THorse.Listen(9000)` | `srv := NewServer(8091); ListenAndServe(mut borrow srv);` |
| **Route registration** | `THorse.Get('/users/:id', Proc)` | `srv.Get("/users/:id", HandleGetUser);` (or inline `fn(...)`) |
| **Path parameter** | `Req.Params['id']` | `req.Param("id")` (or `GetParam(borrow req, "id")`) |
| **Query parameter** | `Req.Query['page']` | `req.Query("page")` (or `GetQuery(borrow req, "page")`) |
| **JSON response** | `Res.Status(201).Send<TJSONObject>(Obj)` | `Status(201).Json(borrow receipt.ToJSON())` / `CreatedJson(...)` |
| **Route groups** | `THorse.Group.Prefix('/api/v1')` | `grp := NewGroup("/api/v1"); grp.Get(...); srv.Mount(borrow grp);` |
| **Middleware** | `THorse.Use(Jhonson)` / `Next()` | `srv.Use(MiddlewareLogger);` / custom `fn(req: Request; next: NextFn)` |
| **Compression / CORS** | `Horse.Compression`, `Horse.CORS` | `MiddlewareCompression`, `MiddlewareCors(...)` (built in) |
| **Thread pool & shutdown** | Indy/Synapse worker options | `ServePool(mut borrow srv, borrow ctrl)` + `ShutdownController` |
| **Fast unit tests** | Spin up local HTTP server or mock | `ZephyrTestClient` (`NewTestClient(borrow srv)` — zero TCP sockets) |

---

## 🚀 Side-by-Side Quickstart

### 1. Minimal API Route & Path Parameters

**Horse:**
```pascal
THorse.Get('/ping',
  procedure(Req: THorseRequest; Res: THorseResponse; Next: TProc)
  begin
    Res.Send('pong');
  end);

THorse.Get('/users/:id',
  procedure(Req: THorseRequest; Res: THorseResponse)
  begin
    Res.Status(200).Send('{"id":"' + Req.Params['id'] + '"}');
  end);
```

**Zephyr (`zephyr_server.dels`):**
```delsafe
module my_api;

import Zephyr;

function GetUser(req: Request) return Response is
begin
    return Status(200).Json("{\"id\":\"" + req.Param("id") + "\"}");
end GetUser;

program Main;
var
    srv: ZephyrServer;
begin
    srv := NewServer(8091);
    srv.Get("/ping", fn(req: Request) return Response => OkText("pong"));
    srv.Get("/users/:id", GetUser);
    ListenAndServe(mut borrow srv);
end my_api.
```

---

### 2. Middlewares & Route Groups

Just like Horse middlewares call `Next()`, Zephyr onion middlewares wrap `next(req)`:

```delsafe
function RequireApiVersion(req: Request; next: NextFn) return Response is
var
    res: Response;
begin
    if req.Header("X-Api-Version") = "0" then
        return BadRequest("Unsupported API version");
    end if;
    res := next(req);
    return res with (extra_headers: res.extra_headers + "X-Powered-By: Zephyr\r\n");
end RequireApiVersion;

// Wiring in Main:
srv.Use(MiddlewareRequestId);
srv.Use(MiddlewareCompression);
srv.Use(MiddlewareCors("*", "GET,POST,PUT,DELETE", "Content-Type,Authorization"));
srv.Use(RequireApiVersion);

v1 := NewGroup("/api/v1");
v1.Get("/orders/:id", GetOrder);
srv.Mount(borrow v1);
```

> [!TIP]
> Notice the DelSafe `res with (...)` syntax: you return a clean modified `Response` value without heap leaks or manual `.Free` boilerplate.

---

### 3. Typed JSON Models Without `try..finally Obj.Free`

In Horse + `TJSONObject`, forgetting `.Free` leaks memory under load. In DelSafe + Zephyr, `[derive(JSON, Equals)]` gives zero-allocation-leak value records:

```delsafe
type
    [derive(JSON, Equals)]
    CreateOrderDto = record
        sku: String;
        qty: Int32;
    end record;

function CreateOrder(req: Request) return Response is
var
    dto: CreateOrderDto;
begin
    dto := CreateOrderDto.FromJSON(borrow req.body);
    if (Length(borrow dto.sku) = 0) or (dto.qty <= 0) then
        return UnprocessableEntity("sku and positive qty required");
    end if;
    return CreatedJson(borrow dto.ToJSON());
end CreateOrder;
```

---

### 4. Instant Zero-Socket Tests (Faster Than Starting Horse)

```delsafe
cli := NewTestClient(borrow srv);
Assert(cli.Get("/ping").body = "pong");
Assert(cli.Get("/users/42").status = 200);
```

Run tests compiled with **both** Free Pascal and GCC C99 at once:
```bash
delsafec test --target=all
delsafec test --diff
```

---

## 📈 Where to Grow Next (Beyond Micro-Routing)

Unlike micro-frameworks that stop at HTTP routing, Zephyr gives you first-party batteries whenever your app outgrows raw routes:
- **1-Line CRUD & SQLite/PostgreSQL Migrations:** [Course 06–07](../Course/06-database-core-and-query-builder.md)
- **WebSockets, Rooms & SSE:** [Course 04](../Course/04-realtime-websockets-and-sse.md)
- **JWT, RBAC, CSRF & OpenSSL 4 Crypto:** [Course 10–11](../Course/10-audited-cryptography.md)
- **Prometheus `/metrics`, Rotating Logs & Production Reverse Proxy:** [Deploy Templates](../../deploy/README.md) · [Benchmarks](../../benchmarks/README.md)
