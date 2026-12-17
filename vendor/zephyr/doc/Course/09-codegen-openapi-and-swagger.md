# 🧩 Module 09: Client Proxy Codegen, OpenAPI 3.1 & Swagger UI
**Generate strongly typed client SDKs for 4 ecosystems from your SOA contracts and serve interactive Swagger UI `/docs` automatically.**

Once your backend contracts live in `SoaRegistry` and `OrmSchema`, you should never write client fetch wrappers or API documentation by hand. **`ZephyrSoa`** generates typed client units for **BlaiseVue**, **DelSafe**, **Delphi**, and **Free Pascal**, while **`ZephyrOpenApi`** (`zephyr_open_api.dels`) publishes OpenAPI 3.1 and Swagger UI!

---

## 🤖 1. Generating Strongly Typed Client Proxies

From a single `reg: SoaRegistry` filled with DTOs (`NewSoaDto`) and services (`NewSoaService`):

```delsafe
var
    shared_pas, bv_pas, delsafe_mod, delphi_pas, fpc_pas: String;
begin
    // Shared interfaces (common/contracts in BlaiseVue):
    shared_pas := GenerateSharedContractCode(borrow reg);

    // BlaiseVue frontend proxies (extends TBVRemoteProxy in core/BVRpc.pas + *Async promises):
    bv_pas := GenerateBlaiseVueClientCode(borrow reg);

    // DelSafe native client module ([derive(JSON)] DTOs + typed HTTP calls):
    delsafe_mod := GenerateDelSafeClientCode(borrow reg);

    // Delphi VCL/FMX desktop & mobile client (System.Net.HttpClient):
    delphi_pas := GenerateDelphiClientCode(borrow reg);

    // Pure Free Pascal / Lazarus client (fphttpclient):
    fpc_pas := GenerateFreePascalClientCode(borrow reg);
end
```

### What BlaiseVue Developers Get (`GenerateBlaiseVueClientCode`)
Your generated `unit ClientProxies;` inherits directly from `TBVRemoteProxy` (see [BlaiseVue Course Module 18](../../../../doc/Course/18-mormot-rpc.md)), giving `.bv` templates both callback and `*Async` Promise calls:

```pascal
{ Inside your BlaiseVue <script> block }
OrderService.QuoteAsync(OrderPayload).then(procedure(res: JSValue)
begin
  quoteTotal := res;
end);
```

---

## 📖 2. Unified OpenAPI `3.1.0` & Swagger UI (`zephyr_open_api.dels`)

In **`ZephyrOpenApi`**, you can merge **both** your SOA RPC endpoints (`SoaRegistry`) **and** your SQLite/PostgreSQL `AutoRest*` tables (`OpenApiMountResource`) into one unified interactive Swagger UI portal:

```delsafe
var
    resources: array of OpenApiMountResource;
begin
    SetLength(resources, 1);
    resources[0] := MakeOpenApiResource("/api/products", borrow prod_schema);

    MountOpenApiDocs(mut borrow srv, borrow reg, borrow resources);
end
```

This single call automatically exposes 4 endpoints:
- **`GET /openapi.json`** and **`GET /api/openapi.json`** — Complete OpenAPI `3.1.0` specification JSON (paths, schemas, required DTO fields, and `x-zephyr-callbacks` WebSocket events).
- **`GET /docs`** and **`GET /api/docs`** — Interactive Swagger UI explorer (with an offline fallback viewer if the browser lacks CDN access).

---

## 🎯 3. Practical Exercise

1. Add two DTOs with `NewSoaDto` and register them with `.RegisterDto(...)` in a `SoaRegistry`.
2. Write the output of `GenerateBlaiseVueClientCode` and `GenerateDelSafeClientCode` to test strings and inspect how parameters and `[derive(JSON)]` records map across languages.
3. Call `GET /openapi.json` and `GET /docs` through `ZephyrTestClient` and verify `"3.1.0"` and `"SwaggerUIBundle"` are present.

---
**Course Navigation:** [← Module 08](08-soa-contracts-and-rpc.md) | [Course Hub](README.md) | **Next →** [Module 10: Audited Cryptography with OpenSSL 4.1 (`ZephyrCrypto`)](10-audited-cryptography.md)
