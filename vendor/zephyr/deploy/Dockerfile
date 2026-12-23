# Multi-stage production Dockerfile for BlaiseVue + Zephyr (C99 Release + Distroless Runtime)
FROM debian:bookworm-slim AS builder
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libc6-dev libsqlite3-dev libssl-dev libpq-dev ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .

FROM gcr.io/distroless/cc-debian12
WORKDIR /app
COPY --from=builder /app/zephyr_server /app/zephyr_server
COPY --from=builder /app/dist /app/dist
EXPOSE 8091
USER 65532:65532
ENTRYPOINT ["/app/zephyr_server", "--port", "8091"]
