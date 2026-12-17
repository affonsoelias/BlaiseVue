# 🧅 Module 03: Middleware Pipelines, Compression & Files
**Wrap your routes in reusable security, logging, compression, and file-streaming layers without cluttering handlers.**

In clean backend design, business handlers should focus purely on business logic — while cross-cutting jobs like CORS headers, error recovery, request IDs, and gzip compression run automatically around every request.

---

## 🧅 1. How Onion Middleware Works

Think of middlewares as **concentric security checkpoints** around your route handler:

```mermaid
flowchart LR
    Req["Incoming Request"] --> M1["Middleware 1: RequestId"]
    M1 --> M2["Middleware 2: Logger"]
    M2 --> M3["Middleware 3: Recovery (try/except)"]
    M3 --> H["Your Route Handler"]
    H --> M3r["Recovery inspects reply"]
    M3r --> M2r["Logger prints status"]
    M2r --> M1r["Adds X-Request-Id header"]
    M1r --> Resp["Final HTTP Response"]
```

Writing a custom middleware takes only one function:

```delsafe
function TimingMiddleware(req: Request; next: NextFn) return Response is
var
    res: Response;
begin
    PrintLn("-> " + req.method + " " + req.path);
    res := next(req); // Passes control to the next middleware or handler
    res := res with (extra_headers: res.extra_headers + "X-Served-By: Zephyr\r\n");
    return res;
end TimingMiddleware;
```

Attach globally or per `RouteGroup`:
```delsafe
srv.Use(MiddlewareRecovery);
srv.Use(MiddlewareRequestId);
srv.Use(MiddlewareCors("http://localhost:8080", "GET, POST, PUT, DELETE", "Authorization, Content-Type"));
srv.Use(MiddlewareCompression);
srv.Use(MiddlewareETag);
```

### Built-in Middlewares Overview (`zephyr.dels`)
| Middleware | Purpose |
| :--- | :--- |
| `MiddlewareRequestId` | Generates/propagates `X-Request-Id`. |
| `MiddlewareLogger` | Logs method, path, and response status. |
| `MiddlewareRecovery` | Catches runtime `except` panics cleanly as HTTP `500`. |
| `MiddlewareBodyLimit(max_bytes)` | Rejects oversized request bodies with `413 Payload Too Large`. |
| `MiddlewareCors(origin, methods, headers)` | Handles preflight `OPTIONS` and adds CORS headers. |
| `MiddlewareETag` | Computes SHA-256 `ETag` and replies `304 Not Modified` on `If-None-Match`. |
| `MiddlewareCompression` | Pure-DelSafe RFC 1952 `gzip` & RFC 1950 `deflate` when `Accept-Encoding` requests it (`zephyr_compress.dels`). |

---

## 🔍 2. Query Params, Content Negotiation & Multipart Uploads

Beyond `req.Param(...)`, `Request` gives you ergonomic helpers (`zephyr_http.dels`):

- **Query strings (`?tag=pas&tag=web&page=2`):**
  ```delsafe
  page := req.Query("page");         // "2" (URL-decoded)
  tags := req.QueryAll("tag");       // ["pas", "web"]
  ```
- **Content negotiation (`Accept: text/html, application/json;q=0.9`):**
  ```delsafe
  if req.Negotiate("application/json", "text/html") = "application/json" then
      return OkJson("{\"ok\":true}");
  end if;
  return OkHtml("<h1>OK</h1>");
  ```
- **`multipart/form-data` uploads:**
  ```delsafe
  var parts: array of MultipartPart;
  parts := req.Multipart(); // Reads field_name, file_name, content_type, data
  ```

---

## 📂 3. Downloads, Streaming & HTTP Range (`206 Partial Content`)

Serving reports, PDFs, or media cleanly is one line:

- `Download("reports/invoice.pdf", "invoice-42.pdf")` — sets `Content-Disposition: attachment; filename="invoice-42.pdf"`.
- `StreamFile("assets/bundle.bin")` — sets `Accept-Ranges: bytes` cleanly.
- `ServeFileWithRange(borrow req, "media/clip.mp4")` — parses `Range: bytes=start-end`, returning **`206 Partial Content`** (`Content-Range: bytes 4-7/16`) or **`416 Range Not Satisfiable`** (`bytes */16`) if out of bounds!

> [!IMPORTANT]
> Zephyr distinguishes **route URL traversal guards** (`IsSafePath`, rejecting `..` in HTTP URLs) from local file streaming (`IsSafeFilePath`, allowing relative/Windows filesystem paths safely while rejecting null bytes).

---

## 🎯 4. Practical Exercise

1. Write a middleware `ApiKeyHeaderCheck` that checks `req.Header("X-Client-App")` and returns `Unauthorized("Missing X-Client-App")` unless `"BlaiseVue"` is present.
2. Wrap two routes inside a `RouteGroup` protected by `MiddlewareBodyLimit(1024)` and `MiddlewareETag`.
3. Inspect [zephyr_compress.dels](../../src/zephyr_compress.dels) to see how `MiddlewareCompression` skips tiny payloads cleanly and adds `Vary: Accept-Encoding`.

---
**Course Navigation:** [← Module 02](02-http-server-and-routing.md) | [Course Hub](README.md) | **Next →** [Module 04: WebSockets & Server-Sent Events (SSE)](04-realtime-websockets-and-sse.md)
