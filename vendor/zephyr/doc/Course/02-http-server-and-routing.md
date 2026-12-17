# 🚦 Module 02: HTTP/1.1 Server, Routing & Groups
**Direct every incoming URL to the right handler with clean Horse-style syntax, dynamic path parameters, and modular route groups.**

Once your Zephyr server is listening on a port, it needs a traffic controller that inspects each incoming HTTP method (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) and URL path (`/api/users/42`) and invokes the matching handler.

---

## 📮 1. The Request & Response Envelope

Every Zephyr HTTP handler shares the same crisp DelSafe signature:

```delsafe
function HandleItem(req: Request) return Response is
...
```

### Reading Inputs from `Request`
- `req.method` — HTTP verb (`"GET"`, `"POST"`, `"PUT"`, `"DELETE"`, etc.)
- `req.path` — Clean URL path (e.g., `"/api/users/42"`)
- `req.body` — Request body payload (e.g., JSON string)
- `req.Param("id")` — Route parameter (`:id` or `*filepath`) already URL-decoded
- `req.Header("X-Request-Id")` — Case-insensitive header lookup
- `req.BearerToken()` — Extracts `<token>` from `Authorization: Bearer <token>`
- `req.IsJson()` — Checks whether `Content-Type` is `application/json`

### Building Fluent Replies with `Status(...)`
You can use quick shortcuts (`OkJson(...)`, `CreatedJson(...)`, `NoContent()`, `BadRequest(...)`, `NotFound(...)`) or the fluent `ResponseBuilder`:

```delsafe
function HandleCreateUser(req: Request) return Response is
begin
    if not req.IsJson() then
        return BadRequest("Expected application/json body");
    end if;
    return Status(201)
        .Header("X-Api-Version", "2.0")
        .Cookie("session_hint", "active")
        .Json("{\"created\":true}");
end HandleCreateUser;
```

---

## 🧭 2. Segmented Dynamic Router (`zephyr_router.dels`)

Zephyr's router splits paths into segments and ranks matching routes by **specificity**:

```text
Priority: Static segment > Required :param > Optional :param? > Catch-all *wildcard
```

So `/users/me` will **always** win over `/users/:id`, regardless of registration order!

```delsafe
function HandleUserMe(req: Request) return Response is
begin
    return OkJson("{\"user\":\"current\"}");
end HandleUserMe;

function HandleUserById(req: Request) return Response is
var
    uid: String;
begin
    uid := req.Param("id");
    return OkJson("{\"user_id\":\"" + uid + "\"}");
end HandleUserById;

function HandleDocsLang(req: Request) return Response is
var
    lang: String;
begin
    lang := req.Param("lang");
    if Length(borrow lang) = 0 then
        lang := "en";
    end if;
    return OkText("Docs language: " + lang);
end HandleDocsLang;

function HandleStaticAsset(req: Request) return Response is
begin
    return OkText("Serving relative asset: " + req.Param("filepath"));
end HandleStaticAsset;
```

Registering them:
```delsafe
srv.Get("/users/:id", HandleUserById);
srv.Get("/users/me", HandleUserMe);          // Wins for GET /users/me!
srv.Get("/docs/:lang?", HandleDocsLang);     // Matches /docs and /docs/pt
srv.Get("/files/*filepath", HandleStaticAsset); // Catch-all suffix
```

> [!TIP]
> **Automatic `405 Method Not Allowed`:** If a client sends `DELETE /users/42` when `/users/:id` only accepts `GET`, Zephyr automatically returns HTTP `405` with an `Allow: GET` header instead of a misleading `404`.

---

## 📁 3. Modular Route Groups (`RouteGroup`)

When an API grows, repeating `/api/v1/admin/...` on every route gets noisy. A `RouteGroup` works like a folder prefix with shared middlewares:

```mermaid
flowchart TD
    S["srv (ZephyrServer)"] --> G1["v1 := srv.Group('/api/v1')"]
    G1 --> R1["v1.Get('/health', ...) -> /api/v1/health"]
    G1 --> G2["admin := v1.Group('/admin')"]
    G2 --> R2["admin.Post('/ban', ...) -> /api/v1/admin/ban"]
```

```delsafe
var
    srv: ZephyrServer;
    v1_grp, admin_grp: RouteGroup;
begin
    srv := NewServer(8091);

    v1_grp := srv.Group("/api/v1");
    v1_grp.Use(MiddlewareRequestId);
    v1_grp.Get("/health", HandleHealth);

    admin_grp := v1_grp.Group("/admin");
    admin_grp.Use(AdminAuthGuard);
    admin_grp.Post("/users/:id/lock", HandleLockUser);

    v1_grp.Mount(borrow admin_grp);
    srv.Mount(borrow v1_grp);
end
```

---

## 🎯 4. Practical Exercise

1. Create a `catalog` group under `/api/v1` with two routes: `GET /products/:category/:id` and `GET /search/:term?`.
2. Verify in code that `/api/v1/products/electronics/featured` resolves to a dedicated static handler when registered alongside `:id`.
3. Add a `POST` route returning `Status(201).Header("X-Created-By", "Zephyr").Json(...)`.

---
**Course Navigation:** [← Module 01](01-introduction-and-setup.md) | [Course Hub](README.md) | **Next →** [Module 03: Middleware Pipelines, Compression & Files](03-middleware-and-dx.md)
