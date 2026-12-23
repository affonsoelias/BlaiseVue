param(
    [ValidateSet('install','start','stop','remove','status')]
    [string]$Action = 'install',
    [string]$ServiceName = 'BlaiseVueZephyr',
    [string]$AppDir = $PSScriptRoot,
    [int]$Port = 8091
)

$exePath = Join-Path $AppDir 'zephyr_server.exe'
$nssm = Get-Command nssm -ErrorAction SilentlyContinue

switch ($Action) {
    'install' {
        if ($null -ne $nssm) {
            nssm install $ServiceName $exePath "--port $Port"
            nssm set $ServiceName AppDirectory $AppDir
            nssm set $ServiceName Start SERVICE_AUTO_START
        } else {
            sc.exe create $ServiceName binPath= "`"$exePath`" --port $Port" start= auto
        }
    }
    'start'  { sc.exe start $ServiceName }
    'stop'   { sc.exe stop $ServiceName }
    'remove' { sc.exe delete $ServiceName }
    'status' { sc.exe query $ServiceName }
}
