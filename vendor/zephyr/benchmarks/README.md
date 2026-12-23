# Zephyr Official Benchmark Suite (`v0.8.0`)

Reproducible performance benchmarks comparing **Zephyr (GCC C99 `-O3 -flto -s`)** and **Zephyr (Free Pascal)** against **mORMot 2** and **Horse** across standard HTTP/database/WebSocket workloads.

## Endpoints Exposed by `zephyr_bench_server.dels`

| Scenario | Route | What It Measures |
| :--- | :--- | :--- |
| **Plaintext** | `GET /plaintext` | Raw HTTP/1.1 Keep-Alive parser & response throughput |
| **JSON Serialization** | `GET /json` | JSON payload emission + Keep-Alive framing |
| **SQLite3 Prepared Query** | `GET /db/items/:id` | Dynamic route param `:id` + prepared `sqlite3` query + row JSON encoding |
| **Health Probe & Prometheus** | `GET /health/live`, `GET /metrics` | Zero-overhead observability overhead |
| **WebSocket Fan-Out** | `WS /ws/echo` | RFC 6455 frame decode/encode throughput |

## Quick Run

### Windows (PowerShell)
```powershell
cd vendor/zephyr
.\benchmarks\run_benchmarks.ps1 -Threads 4 -Connections 64 -Duration 10s
```

### Linux / macOS
```bash
cd vendor/zephyr
chmod +x benchmarks/run_benchmarks.sh
./benchmarks/run_benchmarks.sh
```

The scripts:
1. Compile `benchmarks/zephyr_bench_server.dels` twice:
   - **C99 Release:** `delsafec benchmarks/zephyr_bench_server.dels -I src --target=c --release -o bin/zephyr_bench_c`
   - **Free Pascal:** `delsafec benchmarks/zephyr_bench_server.dels -I src --target=pascal -o bin/zephyr_bench_pas`
2. Run `--self-test` on both binaries (`ZEPHYR_BENCH_SELF_TEST_OK`) to verify parity before measuring (`-SelfTestOnly` / `--self-test-only` stops here cleanly for CI).
3. Execute `bombardier` or `wrk` (if installed on `PATH`; otherwise runs a deterministic Node.js HTTP micro-benchmark fallback).

## Choosing Your Backend: Dev (`Free Pascal`) vs. Production (`GCC C99`)

> [!NOTE]
> By default, `bv zephyr` and `vendor/zephyr/delsafe.json` configure **`--target=c`** (`--release` with `-O3 -flto`) as the default target. However, **Free Pascal (`--target=pascal`)** compiles fast locally and achieves nearly identical throughput on normal HTTP/DB I/O workloads.

| Profile | Command | Why choose it | Native C DLLs needed? |
| :--- | :--- | :--- | :--- |
| **Fast Local Dev** | `bv zephyr run --target=pascal` / `delsafec build --backend=pascal` | Fast compile/link cycle with native machine-code performance | Same C DLLs (`sqlite3`, `libpq`, `openssl`) if used |
| **Production Peak** | `bv zephyr deploy` / `delsafec build --release` (`-O3 -flto -s`) | Maximum CPU/LTO optimization for heavy JSON, gzip compression, and reports | Same C DLLs (auto-bundled on Windows into `bin/`/`deploy/`) |
| **Parity Verification** | `delsafec test --target=all --no-cache` + `delsafec test --diff` | Proves identical behavior on both Free Pascal and GCC C99 | Same |

## Windows Reference Results (`Zephyr C99` vs. `Zephyr Free Pascal`)

Measured locally on Windows (`--threads 4`, Node.js client fallback — sequential 500 reqs via `run_benchmarks.ps1` and concurrent 32-socket Keep-Alive 4,000 reqs):

| Benchmark Mode / Workload | Zephyr (`C99 -O3 -flto -s`) | Zephyr (`Free Pascal`) | Takeaway |
| :--- | :--- | :--- | :--- |
| **Unit Suite (`zephyr_test.dels`)** | `794 ms` | `885 ms` | ~10% faster on C99 |
| **Sequential `GET /plaintext` (500 reqs)** | `1,603 req/s` (`312 ms`) | `1,520 req/s` (`329 ms`) | C99 ~5% ahead |
| **Sequential `GET /json` (500 reqs)** | `1,597 req/s` (`313 ms`) | `1,493 req/s` (`335 ms`) | C99 ~7% ahead |
| **Sequential `GET /db/items/42` (SQLite)** | `901 req/s` (`555 ms`) | `782 req/s` (`639 ms`) | C99 ~13% ahead |
| **Keep-Alive 32-conn `GET /plaintext` (4,000 reqs)** | `2,651 req/s` (`1,509 ms`) | `2,911 req/s` (`1,374 ms`) | Tied (Node client limit) |
| **Keep-Alive 32-conn `GET /json` (4,000 reqs)** | `2,950 req/s` (`1,356 ms`) | `2,876 req/s` (`1,391 ms`) | Tied (~2% diff) |
| **Keep-Alive 32-conn `GET /db/items/42` (4,000 reqs)** | `2,509 req/s` (`1,594 ms`) | `2,404 req/s` (`1,664 ms`) | Tied (~4% diff) |

*(Note: For full server-side saturation beyond Node.js client overhead, install `bombardier` (`go install github.com/codesenberg/bombardier@latest`) or `wrk` so `run_benchmarks.ps1` / `.sh` drives full multi-core load automatically.)*

## How to Reproduce & Compare Against mORMot 2 / Horse

1. **Quick parity smoke check (CI-safe):**
   ```powershell
   cd vendor/zephyr
   .\benchmarks\run_benchmarks.ps1 -SelfTestOnly
   ```
2. **Full local HTTP throughput run:**
   ```powershell
   # Windows (uses bombardier/wrk if installed, otherwise Node fallback):
   .\benchmarks\run_benchmarks.ps1 -Threads 4 -Connections 64 -Duration 10s
   ```
   ```bash
   # Linux / macOS:
   ./benchmarks/run_benchmarks.sh
   ```
3. **Concurrent Keep-Alive comparison (when `bombardier`/`wrk` is not installed):**
   Start `.\bin\zephyr_bench_c.exe --port 8096 --threads 4` (or `zephyr_bench_pas.exe`) and drive persistent connections with `http.Agent({ keepAlive: true, maxSockets: 32 })` against `/plaintext`, `/json`, and `/db/items/42`.

| Workload | Zephyr (`C99 -O3 -flto`) | Zephyr (`Free Pascal`) | mORMot 2 (`THttpAsyncServer`) | Horse (`FPC`) |
| :--- | :--- | :--- | :--- | :--- |
| `GET /plaintext` (req/s) | *(measure with `bombardier`/`wrk`)* | *(measure with `bombardier`/`wrk`)* | *(local baseline)* | *(local baseline)* |
| `GET /json` (req/s) | *(measure with `bombardier`/`wrk`)* | *(measure with `bombardier`/`wrk`)* | *(local baseline)* | *(local baseline)* |
| `GET /db/items/42` (req/s) | *(measure with `bombardier`/`wrk`)* | *(measure with `bombardier`/`wrk`)* | *(local baseline)* | *(local baseline)* |
| `WS /ws/echo` (msg/s) | *(measure with `bombardier`/`wrk`)* | *(measure with `bombardier`/`wrk`)* | *(local baseline)* | *(n/a)* |
