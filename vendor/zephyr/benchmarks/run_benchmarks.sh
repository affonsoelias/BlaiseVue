#!/usr/bin/env bash
set -euo pipefail

PORT="${PORT:-8095}"
THREADS="${THREADS:-4}"
CONNECTIONS="${CONNECTIONS:-64}"
DURATION="${DURATION:-10s}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ZEPHYR_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${ZEPHYR_ROOT}"
mkdir -p bin

DELSAFEC_BIN="${DELSAFEC_BIN:-delsafec}"
EXTRA_INC=()
if [[ "${DELSAFEC_BIN}" == */* ]]; then
  DELSAFE_STD="$(cd "$(dirname "${DELSAFEC_BIN}")/.." && pwd)/std"
  if [[ -d "${DELSAFE_STD}" ]]; then
    EXTRA_INC=(-I "${DELSAFE_STD}")
  fi
fi

echo "=== [1/3] Building Zephyr Benchmark Server (C99 Release vs FPC) ==="
"${DELSAFEC_BIN}" benchmarks/zephyr_bench_server.dels -I src ${EXTRA_INC[@]+"${EXTRA_INC[@]}"} --target=c --release -o bin/zephyr_bench_c
"${DELSAFEC_BIN}" benchmarks/zephyr_bench_server.dels -I src ${EXTRA_INC[@]+"${EXTRA_INC[@]}"} --target=pascal -o bin/zephyr_bench_pas

echo "=== [2/3] Running Parity Self-Test ==="
./bin/zephyr_bench_c --self-test
./bin/zephyr_bench_pas --self-test

if [[ "${1:-}" == "--self-test-only" ]]; then
  exit 0
fi

run_bench_target() {
  local name="$1"
  local bin="$2"
  echo ""
  echo "=== [3/3] Benchmarking ${name} ==="
  "${bin}" --port "${PORT}" --threads "${THREADS}" &
  local pid=$!
  trap 'kill "${pid}" 2>/dev/null || true' EXIT
  sleep 0.5

  for ep in /plaintext /json /db/items/42; do
    local url="http://127.0.0.1:${PORT}${ep}"
    echo "-> ${url}"
    if command -v wrk >/dev/null 2>&1; then
      wrk -t"${THREADS}" -c"${CONNECTIONS}" -d"${DURATION}" "${url}"
    elif command -v bombardier >/dev/null 2>&1; then
      bombardier -c "${CONNECTIONS}" -d "${DURATION}" -l "${url}"
    else
      node -e "const http=require('http');const u='${url}';let ok=0,t0=Date.now();(async()=>{for(let i=0;i<500;i++){await new Promise((res,rej)=>http.get(u,r=>{r.resume();r.on('end',()=>{ok++;res();});}).on('error',rej));}const ms=Date.now()-t0;console.log('Node fallback 500 reqs:', ok, 'in', ms+'ms ('+Math.round(ok*1000/ms)+' req/s)');})();"
    fi
  done

  kill "${pid}" 2>/dev/null || true
  wait "${pid}" 2>/dev/null || true
}

run_bench_target "Zephyr-C99-Release" "./bin/zephyr_bench_c"
run_bench_target "Zephyr-FreePascal" "./bin/zephyr_bench_pas"
