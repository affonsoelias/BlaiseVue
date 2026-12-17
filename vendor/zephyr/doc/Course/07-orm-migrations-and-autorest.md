# ✨ Module 07: Fluent ORM, Migrations & 1-Line Auto-REST
**Turn one `OrmSchema` definition into automatic database migrations, optimistic concurrency CRUD, soft deletes, and a full REST API.**

Writing repetitive `CREATE TABLE`, `INSERT`, `UPDATE`, pagination, and HTTP handler boilerplate for every table wastes days. In this module, you declare your entity **once** with `OrmSchema` and let **`ZephyrOrm`** (`zephyr_orm.dels`) and **`ZephyrPgOrm`** (`zephyr_pg_orm.dels`) handle migrations and REST endpoints automatically.

---

## 📐 1. Declaring an Entity Schema (`OrmSchema`)

```delsafe
var
    prod_schema: OrmSchema;
begin
    prod_schema := NewSchema("products")
        .Id("id")
        .UniqueText("sku")
        .Text("title", false)
        .Text("category", false)
        .Float("price", false)
        .Flag("active", false)
        .Int("stock", true)
        .Indexed("category")
        .WithTimestamps()   // Adds created_at & updated_at (UTC ISO-8601)
        .WithSoftDelete()   // Adds deleted_at
        .WithVersioning();  // Adds version (Optimistic Locking!)
end
```

---

## 🔄 2. Schema Diffing & Versioned Migrations

### Idempotent Auto-Migration (`AutoMigrateSqlite` / `AutoMigratePostgres`)
When your app starts, `AutoMigrate*` inspects the live database (`PRAGMA table_info` + `sqlite_master` on SQLite, `information_schema.columns` + `pg_indexes` on PostgreSQL):
- If the table doesn't exist → executes `CREATE TABLE ...` + `CREATE INDEX ...`.
- If you later add `.Int("stock", true)` to your schema → generates and executes **only** `ALTER TABLE "products" ADD COLUMN "stock" ...`!
- If nothing changed → does nothing (`0` statements executed).

### Transactional Up/Down Migrations (`SchemaMigration`)
For strict DBA workflows:

```delsafe
var
    migs: array of SchemaMigration;
begin
    SetLength(migs, 1);
    migs[0] := SchemaMigration(
        version: "001_audit",
        name: "create_audit_log",
        up_sql: "CREATE TABLE audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, msg TEXT NOT NULL)",
        down_sql: "DROP TABLE IF EXISTS audit_logs"
    );
    _ := ApplyMigrationsSqlite(mut borrow db, borrow migs);
    // Or roll back the latest migration inside a transaction:
    _ := RollbackLastMigrationSqlite(mut borrow db, borrow migs);
end
```

---

## 🛡️ 3. Optimistic Locking (`409 Conflict`) & Soft Deletes

- **Optimistic Concurrency (`.WithVersioning()`):** Suppose Alice and Bob both open `Product #3` (`version = 1`). Alice saves first → DB increments `version` to `2`. When Bob sends `PUT /api/products/3` carrying stale `"version": 1`, Zephyr returns **`409 Conflict`** instead of silently overwriting Alice's edit!
- **Soft Deletes (`.WithSoftDelete()`):** `DELETE /api/products/3` stamps `deleted_at` with the current UTC timestamp instead of erasing history. Normal `GET /api/products` queries exclude soft-deleted rows unless the caller asks for `?include_deleted=true` (or hard-deletes with `?hard=true`).

---

## 🚀 4. 1-Line Auto-REST (`AutoRestSqlite` & `AutoRestPostgres`)

Expose 5 production endpoints in **one line**:

```delsafe
AutoRestSqlite(mut borrow srv, "/api/products", borrow prod_schema, "shop.db");
// Or for PostgreSQL:
// AutoRestPostgres(mut borrow srv, "/api/products", borrow prod_schema, "host=127.0.0.1 port=5432 user=postgres password=1324 dbname=postgres");
```

Generated endpoints & built-in query superpowers:
| Method & Path | What it gives you out of the box |
| :--- | :--- |
| `POST /api/products` | JSON validation, automatic `created_at`/`updated_at`/`version=1`, `201 Created` (`409` on duplicate unique column). |
| `GET /api/products` | Filtering (`?category=hardware`), sorting (`?sort=-price`), field projection (`?fields=id,sku,price`), pagination (`?limit=20&offset=0`), `"total"` count, and `?include_deleted=true`. |
| `GET /api/products/:id` | Single record lookup (`404` if missing or soft-deleted). |
| `PUT /api/products/:id` | Partial update + optimistic lock (`"version": N` -> `409 Conflict` if stale) + refreshed `updated_at`. |
| `DELETE /api/products/:id` | Soft delete by default (`?hard=true` for physical delete). |

---

## 🎯 5. Practical Exercise

1. Mount `AutoRestSqlite` in memory/temp file for a `tasks` schema with `.WithTimestamps().WithSoftDelete().WithVersioning()`.
2. Use `ZephyrTestClient` to:
   - `POST /api/tasks` → expect `201` with `"version":1`
   - `PUT /api/tasks/1` with `"version":1` → expect `200` with `"version":2`
   - Replay `PUT /api/tasks/1` with stale `"version":1` → assert `409 Conflict`!
3. Soft-delete item `1` and verify `GET /api/tasks/1` returns `404`, while `?include_deleted=true` still finds it!

---
**Course Navigation:** [← Module 06](06-database-core-and-query-builder.md) | [Course Hub](README.md) | **Next →** [Module 08: Interface-Based SOA, Shared Contracts & Dual Wire RPC](08-soa-contracts-and-rpc.md)
