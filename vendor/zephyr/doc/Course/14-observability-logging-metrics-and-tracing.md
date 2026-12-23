# 📊 Module 14: High-Speed Logging, Observability & Benchmarks
**Keep latency predictable with ring-buffered `.gz` logs, expose Prometheus `/metrics` & Kubernetes probes, trace distributed requests with W3C `traceparent` + OTLP, and benchmark C99 vs. Free Pascal.**

When a service runs in production, `"PrintLn"` to a terminal is no longer enough. You need structured logs that never stall request threads, metrics dashboards, automated health checks, and request correlation across microservices.

---

## ✈️ 1. The Flight Recorder Analogy

- **Ring-Buffered Logs (`ZephyrLog`):** Like an aircraft black box — writes fast into memory (`LogJson` or `LogText`), flushes cleanly to dated `.log` files, rotates by byte size or UTC date, compresses old logs to RFC 1952 `.log.gz`, and prunes older archives automatically.
- **Metrics & Probes (`ZephyrTelemetry`):** The cockpit dashboard (`/metrics` for Prometheus/Grafana) and green/red status lights (`/health/live` & `/health/ready`) for load balancers.
- **Distributed Tracing (`traceparent` + OTLP):** Attaching a barcode to every parcel (`W3C traceparent`) so multiple services record connected spans into Jaeger, Tempo, or Grafana Cloud.

```mermaid
flowchart LR
    REQ["Incoming Request (X-Request-Id + traceparent)"] --> LOG["ZephyrLog (Ring Buffer -> .log.gz)"]
    REQ --> MET["MetricsRegistry (/metrics Histogram + Gauges)"]
    REQ --> SP["StartChildSpan / FinishSpan -> ExportOtlpTracesHttp"]
    LB["Load Balancer / K8s"] -->|"GET /health/ready"| PRB["HealthProbeState (200 OK / 503 Draining)"]
```

---

## 📝 2. Structured Ring-Buffered Logger (`ZephyrLog`)

```delsafe
var
    cfg: LogConfig;
    lg: ZephyrLogger;
begin
    cfg := DefaultLogConfig("logs", "orders-api");
    cfg.format := LogFormat.LogJson;   // or LogFormat.LogText
    cfg.ring_capacity := 1024;         // non-blocking ring overwrite on burst
    cfg.max_file_bytes := 10485760;    // rotate at 10 MiB
    cfg.compress_gz := true;           // RFC 1952 .log.gz compression
    cfg.max_archives := 7;             // keep last 7 archives

    lg := NewZephyrLogger(cfg);
    LogWrite(mut borrow lg, LogLevel.LogInfo, "server booted", "", "", "{\"port\":8091}", now_epoch);
    LogHttpAccess(mut borrow lg, "GET", "/api/orders", borrow req_id, borrow trace_id, 200, 380, now_epoch);

    _ := FlushLogBuffer(mut borrow lg, now_epoch);
    DestroyZephyrLogger(mut borrow lg);
end
```

> [!TIP]
> Use `ExtractRequestCorrelationId(borrow req)` to automatically extract incoming `X-Request-Id` or `X-Correlation-Id` headers so every access log line ties back to the caller.

---

## 📈 3. Prometheus `/metrics` & Health Probes (`ZephyrTelemetry`)

Every `bv zephyr init` project wires `/health/live`, `/health/ready`, and `/metrics` automatically:

```delsafe
var
    m: MetricsRegistry;
    probe: HealthProbeState;
begin
    m := NewMetricsRegistry("orders-api");
    probe := NewHealthProbeState("orders-api", "1.0.0", now_epoch);

    RecordHttpMetric(mut borrow m, "GET", 200, 1.4);
    SetDbPoolMetrics(mut borrow m, 2, 6, 16);
    SetWsActiveConnections(mut borrow m, 18);
    SetJobQueueMetrics(mut borrow m, 3, 0);

    // Expose on GET /metrics:
    // return Status(200).Send("text/plain; version=0.0.4; charset=utf-8", borrow RenderPrometheusMetrics(mut borrow m));

    // During graceful shutdown, flip probe.draining := true -> HandleHealthReady returns HTTP 503!
end
```

---

## 🔗 4. W3C `traceparent` Propagation & OTLP/HTTP Export

```delsafe
var
    tp: Option<TraceContext>;
    sp: SpanRecord;
    spans: array of SpanRecord;
begin
    tp := ExtractTraceparentFromRequest(borrow req);
    sp := StartChildSpan(tp, "GET /api/orders", "orders-api", start_ns, "1111222233334444", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
    // ... execute query or SOA handler ...
    FinishSpan(mut borrow sp, end_ns, 200, "[{\"key\":\"http.method\",\"value\":{\"stringValue\":\"GET\"}}]");

    SetLength(spans, 1);
    spans[0] := sp;
    _ := ExportOtlpTracesHttp("http://127.0.0.1:4318/v1/traces", "orders-api", borrow spans, 2000);
end
```

---

## 🏎️ 5. Official Benchmarks (`GCC C99` vs. `Free Pascal`)

Inside `vendor/zephyr/`, run the reproducible benchmark server across `/plaintext`, `/json`, `/db/items/:id`, `/metrics`, and `WS /ws/echo`:

```powershell
# Compile both C99 (-O3 -flto -s) and Free Pascal binaries and verify self-tests:
.\benchmarks\run_benchmarks.ps1 -SelfTestOnly

# Measure throughput locally (uses bombardier/wrk if installed, otherwise Node fallback):
.\benchmarks\run_benchmarks.ps1 -Threads 4 -Connections 64 -Duration 10s
```

See [benchmarks/README.md](../../benchmarks/README.md) for measured Windows numbers and why Free Pascal (`--target=pascal`) and GCC C99 (`--release`) perform within ~5–13% on normal network/DB I/O workloads while C99 `-O3 -flto` shines on CPU-heavy loops.

---

## 🎯 6. Practical Exercise

1. Run `.\benchmarks\run_benchmarks.ps1 -SelfTestOnly` inside `vendor/zephyr/`.
2. Start a Zephyr app with `bv zephyr run`, hit `/api/health`, `/health/live`, `/health/ready`, and inspect `GET /metrics` in your browser!

---
**Course Navigation:** [← Module 13](13-caching-jobs-ddd-and-reporting.md) | [Course Hub](README.md) | **Next →** [Module 15: Clustering, Reverse Proxy, TLS 1.3 & Production LTS](15-clustering-tls-and-production-deploy.md)
