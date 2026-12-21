# TASK-0040: benchmark de V0 (base, la versión publicada) y T40 (lugar) en dos copias aisladas del flujo de CIRA Test
# (registro desactivado, webhook propio). V0 llama al Worker vivo; T40, al Worker temporal de la prueba.
# El flujo de CIRA Test, el Worker vivo y el flujo de producción no se tocan.
# Uso: bench_t40.ps1 -Scratch <carpeta fuera del repo> -Backup <respaldo de zbVLoCdR09IA9yQK> -WorkerT40 <url /mcp del Worker temporal>
param([Parameter(Mandatory)][string]$Scratch, [Parameter(Mandatory)][string]$Backup, [Parameter(Mandatory)][string]$WorkerT40,
  [string[]]$Variants = @('V0', 'T40'), [string]$Entradas = "$PSScriptRoot\entradas_t40.json")
$ErrorActionPreference = 'Stop'
$Here = $PSScriptRoot
$Repo = (Resolve-Path "$Here\..\..\..").Path
. "$Repo\docs\orquestador\bootstrap_access.ps1" -Quiet
$h = @{ 'X-N8N-API-KEY' = $env:N8N_API_KEY }; $base = $env:N8N_BASE_URL.TrimEnd('/')

# PowerShell 5.1 no convierte JSON tan grandes (devuelve texto): las versiones las lee node.
$bkVer = node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).versionId)" $Backup
$liveVer = node -e "fetch(process.env.N8N_BASE_URL.replace(/\/$/,'')+'/api/v1/workflows/zbVLoCdR09IA9yQK',{headers:{'X-N8N-API-KEY':process.env.N8N_API_KEY}}).then(r=>r.json()).then(j=>console.log(j.versionId))"
if (-not $liveVer -or -not "$liveVer".StartsWith($bkVer)) { throw "el flujo de CIRA Test no está en la versión del respaldo: $liveVer" }
"vivo zbVLoCdR09IA9yQK = $("$liveVer".Substring(0, 8))"

$ids = @{}
try {
  foreach ($v in $Variants) {
    $env:WORKER_URL = if ($v -eq 'T40') { $WorkerT40 } else { '' }
    node "$Here\build_t40.mjs" $Backup $v copy "$Scratch\wf_$v.json"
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
  node "$Repo\docs\cira\task0039\run_t39.mjs" $Entradas "$Scratch\run.json" @pairs 2>> "$Scratch\run.log"
  $ErrorActionPreference = 'Stop'
} finally {
  foreach ($id in $ids.Values) { Invoke-RestMethod -Method Post -Uri "$base/api/v1/workflows/$id/deactivate" -Headers $h -ContentType 'application/json' -Body '{}' | Out-Null }
}
foreach ($v in $ids.Keys) { node "$Repo\docs\cira\task0031\bench\collect.mjs" $ids[$v] "$Scratch\run.json" "$Scratch\col_$v.json" }
foreach ($id in $ids.Values) { $d = Invoke-RestMethod -Method Delete -Uri "$base/api/v1/workflows/$id" -Headers $h; "borrada $($d.id)" }
"fin $((Get-Date).ToUniversalTime().ToString('s'))Z"
