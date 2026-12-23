param(
    [int]$Port = 8095,
    [int]$Threads = 4,
    [string]$Connections = "64",
    [string]$Duration = "10s",
    [switch]$SelfTestOnly
)

$ErrorActionPreference = "Stop"
$zephyrRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Push-Location $zephyrRoot

try {
    New-Item -ItemType Directory -Force -Path "bin" | Out-Null

    Write-Host "=== [1/3] Building Zephyr Benchmark Server (C99 Release vs FPC) ==="
    delsafec "benchmarks/zephyr_bench_server.dels" -I src --target=c --release -o "bin/zephyr_bench_c.exe"
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    delsafec "benchmarks/zephyr_bench_server.dels" -I src --target=pascal -o "bin/zephyr_bench_pas.exe"
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    Write-Host "=== [2/3] Running Parity Self-Test ==="
    .\bin\zephyr_bench_c.exe --self-test
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    .\bin\zephyr_bench_pas.exe --self-test
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    if ($SelfTestOnly) {
        Write-Host "Self-tests passed. Skipping load generation (-SelfTestOnly)."
        exit 0
    }

    $hasBombardier = $null -ne (Get-Command bombardier -ErrorAction SilentlyContinue)
    $hasWrk = $null -ne (Get-Command wrk -ErrorAction SilentlyContinue)

    foreach ($variant in @(
        @{ Name = "Zephyr-C99-Release"; Exe = ".\bin\zephyr_bench_c.exe" },
        @{ Name = "Zephyr-FreePascal"; Exe = ".\bin\zephyr_bench_pas.exe" }
    )) {
        Write-Host "`n=== [3/3] Benchmarking $($variant.Name) ==="
        $proc = Start-Process -FilePath $variant.Exe -ArgumentList "--port $Port --threads $Threads" -PassThru -NoNewWindow
        Start-Sleep -Milliseconds 500
        try {
            foreach ($ep in @("/plaintext", "/json", "/db/items/42")) {
                $url = "http://127.0.0.1:$Port$ep"
                Write-Host "-> $url"
                if ($hasBombardier) {
                    bombardier -c $Connections -d $Duration -l $url
                } elseif ($hasWrk) {
                    wrk -t $Threads -c $Connections -d $Duration $url
                } else {
                    node -e "const http=require('http');const u='$url';let ok=0,t0=Date.now();(async()=>{for(let i=0;i<500;i++){await new Promise((res,rej)=>http.get(u,r=>{r.resume();r.on('end',()=>{ok++;res();});}).on('error',rej));}const ms=Date.now()-t0;console.log('Node fallback 500 reqs:', ok, 'in', ms+'ms ('+Math.round(ok*1000/ms)+' req/s)');})();"
                }
            }
        } finally {
            if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
        }
    }
} finally {
    Pop-Location
}
