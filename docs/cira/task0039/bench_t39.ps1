# TASK-0039: benchmark de V0 (base) y T39 (A+B) en dos copias aisladas del flujo de CIRA Test
# (registro desactivado, webhook propio). El flujo de CIRA Test y el de producción no se tocan.
# Uso: bench_t39.ps1 -Scratch <carpeta fuera del repo> -Backup <respaldo de zbVLoCdR09IA9yQK> [-Variants V0,A]
param([Parameter(Mandatory)][string]$Scratch, [Parameter(Mandatory)][string]$Backup, [string[]]$Variants = @('V0', 'T39'))
$ErrorActionPreference = 'Stop'
$Here = $PSScriptRoot
$Repo = (Resolve-Path "$Here\..\..\..").Path
. "$Repo\docs\orquestador\bootstrap_access.ps1" -Quiet
$h = @{ 'X-N8N-API-KEY' = $env:N8N_API_KEY }; $base = $env:N8N_BASE_URL.TrimEnd('/')

$bk = Get-Content $Backup -Raw -Encoding UTF8 | ConvertFrom-Json
$live = Invoke-RestMethod -Uri "$base/api/v1/workflows/zbVLoCdR09IA9yQK" -Headers $h
if ($live.versionId -ne $bk.versionId) { throw "el flujo de CIRA Test cambió desde el respaldo: $($live.versionId)" }

$ids = @{}
try {
  foreach ($v in $Variants) {
    node "$Here\build_t39.mjs" $Backup $v copy "$Scratch\wf_$v.json"
    if ($LASTEXITCODE) { throw "build $v" }
    $wf = Invoke-RestMethod -Method Post -Uri "$base/api/v1/workflows" -Headers $h -ContentType 'application/json; charset=utf-8' -Body ([IO.File]::ReadAllBytes("$Scratch\wf_$v.json"))
    $ids[$v] = $wf.id
    Invoke-RestMethod -Method Post -Uri "$base/api/v1/workflows/$($wf.id)/activate" -Headers $h -ContentType 'application/json' -Body '{}' | Out-Null
    "copia $v = $($wf.id)"
  }
  "inicio $((Get-Date).ToUniversalTime().ToString('s'))Z"
  $pairs = $Variants | ForEach-Object { "$_=" + (Get-Content "$Scratch\wf_$_.json.webhook_path.txt") }
  # PowerShell 5.1 envuelve cada línea de stderr de node como error: el progreso va a run.log sin detener el script.
  $ErrorActionPreference = 'Continue'
  node "$Here\run_t39.mjs" "$Here\entradas_t39.json" "$Scratch\run.json" @pairs 2>> "$Scratch\run.log"
  $ErrorActionPreference = 'Stop'
} finally {
  foreach ($id in $ids.Values) { Invoke-RestMethod -Method Post -Uri "$base/api/v1/workflows/$id/deactivate" -Headers $h -ContentType 'application/json' -Body '{}' | Out-Null }
}
foreach ($v in $ids.Keys) {
  node "$Repo\docs\cira\task0031\bench\collect.mjs" $ids[$v] "$Scratch\run.json" "$Scratch\col_$v.json"
}
foreach ($id in $ids.Values) { $d = Invoke-RestMethod -Method Delete -Uri "$base/api/v1/workflows/$id" -Headers $h; "borrada $($d.id)" }
"fin $((Get-Date).ToUniversalTime().ToString('s'))Z"
