# 📡 Module 08: Interface-Based SOA, Shared Contracts & Dual Wire RPC
**Expose strongly typed service contracts over JSON-RPC 2.0, BlaiseVue `BVRpc`, compact binary `ZRPC`, and bidirectional WebSockets.**

REST works wonderfully for tables (`GET /api/products`), while business operations (*Calculate shipping quote*, *Authorize payment*, *Generate invoice*) fit **Service-Oriented Architecture (SOA)** much better. Inspired by **mORMot 2 SOA**, **`ZephyrSoa`** (`zephyr_soa.dels`) lets you register typed services once and serve them everywhere!

---

## 📋 1. Defining DTOs, Contracts & Services (`SoaRegistry`)

Think of a `SoaServiceDef` as a **typed business menu**: each method declares what arguments it requires, what range/length rules apply, and what type it returns.

```delsafe
type
    [derive(JSON, Equals)]
    OrderInput = record
        sku: String;
        qty: Int32;
        price: Float64;
    end record;

function HandleQuote(ctx: SoaCallContext) return SoaCallResult is
var
    ord: OrderInput;
begin
    try
        ord := OrderInput.FromJson(SoaArgRaw(borrow ctx, 0, "order"));
    except
        return SoaValidationErr("Invalid OrderInput JSON");
    end try;
    if (ord.qty <= 0) or (ord.price <= 0.0) then
        return SoaValidationErr("qty and price must be > 0");
    end if;
    return SoaOkJson("{\"sku\":\"" + SoaJsonEscape(borrow ord.sku) + "\",\"total\":" + FloatToStr(Float64(ord.qty) * ord.price) + "}");
end HandleQuote;
```

Register services and contract constraints in a `SoaRegistry`:

```delsafe
var
    p_quote, p_get, p_audit: array of SoaParamDef;
    svc: SoaServiceDef;
    reg: SoaRegistry;
begin
    SetLength(p_quote, 1); p_quote[0] := SoaParamDto("order", "OrderInput", true);
    SetLength(p_get, 1);   p_get[0]   := SoaParamIntRange("id", true, 1, 999999);
    SetLength(p_audit, 1); p_audit[0] := SoaParamStrLen("tag", true, 3, 32);

    svc := NewSoaService("OrderService")
        .WithRestPrefix("/api/services/orders")
        .AddMethod("Quote", "QuoteDto", "Calculate order quote", borrow p_quote, HandleQuote)
        .AddMethod("GetOrder", "OrderInput", "Fetch order by ID", borrow p_get, HandleGetOrder)
        .AddAuthMethod("AuditTag", "String", "Protected audit action", borrow p_audit, HandleAudit)
        .AddCallback("OrderQuoted", "QuoteDto", "Pushed live over WebSocket when a quote completes");

    reg := NewSoaRegistry("My Store SOA", "0.5.0").RegisterService(borrow svc);
    MountSoaRegistry(mut borrow srv, borrow reg);
end
```

### Automatic Contract Error Mapping
| Failure | HTTP Status | JSON-RPC Error Code |
| :--- | :--- | :--- |
| Malformed JSON body / missing envelope | `400 Bad Request` | `-32700` / `-32600` |
| Unauthenticated call to `AddAuthMethod` | `401 Unauthorized` | `-32001` |
| Missing param / range (`SoaParamIntRange`) / length (`SoaParamStrLen`) / `SoaValidationErr` | **`422 Unprocessable Entity`** | `-32602` |
| Unknown service or method | `404 Not Found` | `-32601` |

---

## 🌐 2. Native BlaiseVue `BVRpc` Compatibility & Payload Packing

`MountSoaRegistry` exposes **three** HTTP access styles simultaneously:
1. **`POST /api/rpc/:service/:method`** — matches BlaiseVue `core/BVRpc.pas` out of the box! Sending header `X-BlaiseVue-Pack: 1` automatically minifies JSON via `SoaMinifyJson`.
2. **`POST /api/rpc`** — unified JSON-RPC 2.0 router (`"method": "OrderService.GetOrder"` or `"service": "OrderService", "method": "GetOrder"`).
3. **`POST /api/services/orders/:method`** — clean REST JSON object invocation (`{"id": 77}`).

---

## ⚡ 3. Compact Binary Wire Framing (`ZRPC v1`)

For ultra-low-latency internal microservice calls (or `X-Zephyr-Wire: zrpc-v1`), Zephyr includes the **`ZRPC v1`** binary framing protocol with an **FNV-1a32 integrity checksum**:

```delsafe
var
    req_frame, resp_frame: array of UInt8;
    decoded: Result<ZrpcFrame, String>;
begin
    req_frame := ZrpcEncodeFrame(ZRPC_TYPE_REQUEST, UInt32(99), 0, "OrderService", "GetOrder", "[88]");
    resp_frame := DispatchBinaryRpc(borrow reg, borrow req_frame);
    decoded := ZrpcDecodeFrame(borrow resp_frame); // Verifies magic "ZRPC" + version + FNV-1a32 checksum!
end
```

---

## 🔔 4. Bidirectional WebSocket Callbacks (`SoaWsHub`)

Clients connected over WebSocket can call RPC methods (`rpc_call` → `rpc_response`), subscribe to named event channels (`soa_subscribe`), and receive instant typed server pushes:

```delsafe
var
    ws_hub: SoaWsHub;
begin
    ws_hub := NewSoaWsHub();
    MountSoaWebSocket(mut borrow srv, "/ws/soa", borrow reg, mut borrow ws_hub);

    // Later, inside any service handler:
    _ := SoaEmitCallback(mut borrow ws_hub, "OrderQuoted", "{\"sku\":\"NVME-1TB\",\"total\":361.5}");
end
```

---

## 🎯 5. Practical Exercise

1. Mount an `InventoryService` with `.CheckStock` validated via `SoaParamStrLen("sku", true, 3, 20)`.
2. Call it via `ZephyrTestClient` with `"ab"` (assert HTTP `422`) and `"SSD-PRO"` (assert HTTP `200`).
3. Encode a `ZrpcEncodeFrame` packet, flip one byte, and confirm `ZrpcDecodeFrame` rejects it with `"checksum"`.

---
**Course Navigation:** [← Module 07](07-orm-migrations-and-autorest.md) | [Course Hub](README.md) | **Next →** [Module 09: Client Proxy Codegen, OpenAPI 3.1 & Swagger UI](09-codegen-openapi-and-swagger.md)
