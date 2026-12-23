# ⚡ Module 13: Caching, Background Jobs, DDD/CQRS, Webhooks & PDF Reports
**Make hot reads sub-millisecond, move slow work into durable background queues, protect database invariants with Unit of Work, verify outbound webhooks, and generate native PDF 1.4 documents.**

In Modules 01–12 you mastered synchronous APIs, SQL/ORM, SOA/RPC, and Enterprise Auth. Now let's unlock Zephyr's `v0.7.0` enterprise toolkit so your backend handles real-world scale cleanly.

---

## 🍽️ 1. The Kitchen Analogy (Why Async & Caching Matter)

- **Lock-Striped Cache (`ZephyrCache`):** Keeping the top 100 ready-to-serve dishes on a heated pass instead of walking back to the cold room (`SQLite`/`PostgreSQL`) on every single order.
- **Background Jobs (`JobQueue` + `CronRunner`):** Handing an email receipt or invoice PDF task to a ticket rail (`JobQueue`) so the customer gets an immediate `HTTP 202 Accepted` while workers process retries safely behind the scenes.
- **Unit of Work (`UnitOfWork` + `AggregateRoot`):** Never announcing *"Order Paid!"* (`EventBus`) until the SQL transaction commits on disk!

```mermaid
flowchart LR
    API["HTTP Route"] -->|"Fast Read"| CACHE["ZephyrCache (LRU + TTL + Tags)"]
    CACHE -->|"Cache Miss"| DB["SQLite / PostgreSQL"]
    API -->|"Atomic Write"| UOW["UnitOfWork + AggregateRoot"]
    UOW -->|"Strictly Post-Commit"| BUS["EventBus -> JobQueue / Redis"]
    JQ["JobQueue + CronRunner"] -->|"Report Job"| PDF["PdfDocument (PDF 1.4) / Webhook"]
```

---

## 🚀 2. High-Speed In-Memory Cache & Redis/Valkey (`ZephyrCache`)

`ZephyrCache` partitions entries across `Sync.Mutex` stripes so concurrent threads do not block on one giant lock, and supports **tag invalidation** (invalidate `"products"` once to purge every cached product page at once):

```delsafe
var
    cache: ZephyrCache;
    hit: Option<String>;
begin
    cache := NewZephyrCache(512, 8); // 512 entries across 8 lock stripes
    CacheSet(mut borrow cache, "prod:42", "{\"title\":\"NVMe SSD\"}", 300, "products,featured", now_epoch);

    hit := CacheGet(mut borrow cache, "prod:42", now_epoch);
    if hit.is_some then
        PrintLn("Cache HIT: %s", hit.value);
    end if;

    // Purge every key tagged with "products" when an admin updates catalog pricing:
    _ := CacheInvalidateTag(mut borrow cache, "products", now_epoch);
    DestroyZephyrCache(mut borrow cache);
end
```

And when multiple servers share state, connect directly to Redis/Valkey via RESP2 TCP (`RedisConnect`, `RedisAuth`, `RedisSetEx`, `RedisGet`, `RedisPublish`, `RedisXAdd`) with zero external C driver dependencies.

---

## 📬 3. Wildcard `EventBus`, Durable `JobQueue` & `CronRunner` (`ZephyrJobs`)

- **`EventBus`:** Subscribe handlers using wildcard patterns like `"orders.*"` and track failed deliveries in `dead_letters`.
- **`JobQueue`:** Enqueue immediate or delayed jobs into SQLite (survives server restarts!) with priorities, exponential backoff (`ComputeBackoffSecs`), and a Dead-Letter Queue (`ListDeadLetterJobs`, `RequeueDeadLetterJob`).
- **`CronRunner`:** Evaluate standard 5-field UTC cron schedules (`"*/15 * * * *"`, `"0 2 * * *"`) without an external daemon.

---

## 🏛️ 4. DDD `AggregateRoot`, Transactional `UnitOfWork` & `CqrsBus` (`ZephyrDdd`)

```delsafe
agg := NewAggregate("Order", "ord-101", now_epoch);
AggregateRaiseEvent(mut borrow agg, "orders.created", "{\"sku\":\"SKU-B\"}", "corr-101", now_epoch);

uow := NewUnitOfWork();
UowStageSql(mut borrow uow, "INSERT INTO orders (id, sku) VALUES (?, ?);", borrow params);
UowCollectAggregate(mut borrow uow, mut borrow agg);

// Executes SQL transaction atomically; dispatches "orders.created" ONLY if commit succeeds!
_ := UowCommitSqlite(mut borrow uow, borrow db_path, mut borrow ebus, now_epoch);
```

---

## 🌐 5. Outbound HTTPS Client, Webhooks & PDF 1.4 Reports (`ZephyrClient`, `ZephyrReport`)

- **Outbound HTTP/1.1 & TLS (`ZephyrClient`):** Fluent `.WithTimeout(3000).WithRetries(2, 50).WithBearer(tok)` backed by `std/net` + OpenSSL `libssl` for calling Stripe, Slack, or external microservices.
- **Webhook Verification:** Constant-time `VerifyWebhookHmacSha256Hex` and `VerifyStripeWebhookSignature(secret, body, header, now_epoch, 300)` with replay-window enforcement.
- **Mustache HTML & Native PDF 1.4 (`ZephyrReport`):** Render dynamic HTML emails with `RenderTemplate` or build multi-page invoices directly in DelSafe (`NewPdfDocument`, `PdfAddTitle`, `PdfAddTable`, `OkPdf(borrow doc)`).

---

## 🎯 6. Practical Exercise

1. Create a `ZephyrCache` with 4 stripes, cache two `"orders"` keys and one `"users"` key, then invalidate `"orders"` by tag and print `CacheStats(mut borrow cache).ToJSON()`.
2. Add a `/api/invoice.pdf` GET route returning `OkPdf(borrow doc)` after appending a 10-row `PdfTableColumn` table.

---
**Course Navigation:** [← Module 12](12-testing-and-production-capstone.md) | [Course Hub](README.md) | **Next →** [Module 14: Observability, Logging, Prometheus & Benchmarks](14-observability-logging-metrics-and-tracing.md)
