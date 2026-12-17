# 🗄️ Module 06: Multi-Database Core (`SQLite3` & `PostgreSQL`) & Query Builder
**Query SQLite3 and PostgreSQL natively with zero SQL injection, connection pools, nested `SAVEPOINT` transactions, and one unified Query Builder.**

In `v0.4.0`, Zephyr gained native C FFI drivers for **SQLite3** (`extern c "sqlite3"`) and **PostgreSQL** (`extern c "libpq"`) plus a dialect-agnostic **`QueryBuilder`**. You write your query logic once, and Zephyr emits `?` placeholders for SQLite or `$1, $2, ...` for PostgreSQL automatically!

---

## 💉 1. Why Parameterized Queries Are Non-Negotiable

Consider a naive string-concatenated SQL query:
```sql
SELECT * FROM users WHERE sku = ' + user_input + '   -- DANGER!
```
If someone sends `' OR '1'='1`, your entire table leaks!

With Zephyr's `QueryBuilder` and native drivers (`SqliteQueryCmd` / `PgQueryCmd` using `sqlite3_bind_*` and PostgreSQL `PQexecParams`):
- SQL structure and user values travel in **separate channels**.
- User text like `"'; DROP TABLE items; --"` is stored as harmless literal text — **SQL injection is impossible by design**.

---

## 🧱 2. The Dialect-Agnostic `QueryBuilder` (`zephyr_db.dels`)

Every value is strongly typed (`ValNull()`, `ValInt(42)`, `ValFloat(19.95)`, `ValText("sku")`, `ValBool(true)`):

```delsafe
var
    cols: array of String;
    qb: QueryBuilder;
    cmd: SqlCommand;
begin
    SetLength(cols, 2);
    cols[0] := "p.sku";
    cols[1] := "c.title";

    qb := NewQuery(DbDialect.Postgres, "products p")
        .Select(borrow cols)
        .InnerJoin("categories c", "p.cat_id", "c.id")
        .WhereEq("c.slug", borrow ValText("hardware"))
        .WhereOp("p.price", ">=", borrow ValFloat(10.0))
        .OrderBy("p.price", true)
        .Limit(20)
        .Offset(0);

    cmd := qb.ToSql();
    // Emits: SELECT "p"."sku", "c"."title" FROM "products p" INNER JOIN ... WHERE "c"."slug" = $1 AND "p"."price" >= $2 ORDER BY "p"."price" DESC LIMIT 20 OFFSET 0
end
```

Change `DbDialect.Postgres` to `DbDialect.Sqlite` and `cmd.sql` automatically switches `$1, $2` to `?, ?`!

### Reading Rows Back
- `RowText(borrow row, "sku")`
- `RowInt(borrow row, "qty")`
- `RowFloat(borrow row, "price")`
- `RowBool(borrow row, "active")`
- `RowIsNull(borrow row, "deleted_at")`
- `RowToJson(borrow row)` / `RowsToJsonArray(borrow rows)`

---

## 🔌 3. Native Drivers, Pools & Nested `SAVEPOINT` Transactions

### SQLite3 (`zephyr_sqlite.dels`)
Ideal for local apps, edge nodes, desktop apps (`bv desktop`), and ultra-fast unit tests (`:memory:`):

```delsafe
var
    pool: SqlitePool;
    db_r: Result<SqliteDb, String>;
    db: SqliteDb;
    tx: Result<Bool, String>;
begin
    pool := NewSqlitePool("app.db", 8);
    db_r := SqlitePoolAcquire(mut borrow pool);
    if db_r.is_ok then
        db := db_r.value;
        _ := SqliteBegin(mut borrow db);
        // ... run inserts/updates ...
        tx := SqliteCommit(mut borrow db); // Or SqliteRollback(mut borrow db) for nested savepoint!
        SqlitePoolRelease(mut borrow pool, mut borrow db);
    end if;
    SqlitePoolDestroy(mut borrow pool);
end
```

### PostgreSQL (`zephyr_pg.dels`)
Native **`libpq`** connection using `PQconnectdb` + `PQexecParams` (`$1..$N`), OID type coercion (`bool`, `int2/4/8`, `float4/8`), nested savepoints (`PgBegin`, `PgCommit`, `PgRollback`), and `PgPool`:

```delsafe
var
    pg_pool: PgPool;
    pg_r: Result<PgDb, String>;
begin
    pg_pool := NewPgPool("host=127.0.0.1 port=5432 user=postgres password=1324 dbname=postgres", 16);
    pg_r := PgPoolAcquire(mut borrow pg_pool);
    // Use PgExec / PgQuery / PgExecCmd / PgQueryCmd identically!
end
```

> [!TIP]
> **Nested Transactions Made Easy:** Calling `SqliteBegin` / `PgBegin` inside an already active transaction automatically emits `SAVEPOINT __z_sp_<depth>` instead of failing, so library functions can safely wrap operations in atomic sub-transactions!

---

## 🎯 4. Practical Exercise

1. Open `:memory:` with `SqliteOpen(":memory:")`, create a `notes` table, and insert a malicious string `"'; DROP TABLE notes; --"` via `ValText` parameter binding; assert `SELECT COUNT(*) AS cnt FROM notes` still equals `1`.
2. Verify `SqliteBegin` → `INSERT` → nested `SqliteBegin` → `INSERT` → `SqliteRollback` → `SqliteCommit` keeps only the outer row!
3. Generate the exact same `QueryBuilder` SQL with `DbDialect.Sqlite` and `DbDialect.Postgres` and compare `?` vs `$1`.

---
**Course Navigation:** [← Module 05](05-concurrency-proxy-and-shutdown.md) | [Course Hub](README.md) | **Next →** [Module 07: Fluent ORM, Migrations & 1-Line Auto-REST](07-orm-migrations-and-autorest.md)
