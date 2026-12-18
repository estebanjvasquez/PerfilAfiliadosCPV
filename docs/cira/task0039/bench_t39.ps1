# TASK-0039: benchmark de V0 (base) y T39 (A+B) en dos copias aisladas del flujo de CIRA Test
# (registro desactivado, webhook propio). El flujo de CIRA Test y el de producción no se tocan.
# Uso: bench_t39.ps1 -Scratch <carpeta fuera del repo> -Backup <respaldo de zbVLoCdR09IA9yQK> [-Variants A,P] [-Entradas <json>] [-Live <versionId>]
# Con P se crea además una copia del flujo de la voz (build_voz.mjs), que se borra al final.
param([Parameter(Mandatory)][string]$Scratch, [Parameter(Mandatory)][string]$Backup, [string[]]$Variants = @('V0', 'T39'),
  [string]$Entradas = "$PSScriptRoot\entradas_t39.json", [string]$Live = '', [string]$VozBase = 'http://127.0.0.1:5678')
$ErrorActionPreference = 'Stop'
$Here = $PSScriptRoot
$Repo = (Resolve-Path "$Here\..\..\..").Path
. "$Repo\docs\orquestador\bootstrap_access.ps1" -Quiet
$h = @{ 'X-N8N-API-KEY' = $env:N8N_API_KEY }; $base = $env:N8N_BASE_URL.TrimEnd('/')

# PowerShell 5.1 no convierte JSON tan grandes (devuelve texto): las versiones las lee node.
$bkVer = node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).versionId)" $Backup
$liveVer = node -e "fetch(process.env.N8N_BASE_URL.replace(/\/$/,'')+'/api/v1/workflows/zbVLoCdR09IA9yQK',{headers:{'X-N8N-API-KEY':process.env.N8N_API_KEY}}).then(r=>r.json()).then(j=>console.log(j.versionId))"
# Las copias se arman desde el respaldo; -Live acepta otra versión viva conocida (p. ej. la capa A ya publicada).
$esperada = if ($Live) { $Live } else { $bkVer }
if (-not $liveVer -or -not $esperada -or -not "$liveVer".StartsWith($esperada)) { throw "el flujo de CIRA Test no está en la versión esperada: $liveVer" }
"vivo zbVLoCdR09IA9yQK = $("$liveVer".Substring(0, 8))"

$ids = @{}
try {
  $vozUrl = @{}
  # Cada variante P tiene su copia del flujo de la voz: P = modelo del agente; P-mini y P-nano = gpt-5.4-mini/nano.
  foreach ($v in @($Variants | Where-Object { $_ -match '^P(-\w+)?$' })) {
    $env:VOZ_MODEL = switch ($v) { 'P-mini' { 'gpt-5.4-mini' } 'P-nano' { 'gpt-5.4-nano' } default { '' } }
    node "$Here\build_voz.mjs" $Backup copy "$Scratch\wf_voz_$v.json"
    if ($LASTEXITCODE) { throw "build voz $v" }
    $wv = Invoke-RestMethod -Method Post -Uri "$base/api/v1/workflows" -Headers $h -ContentType 'application/json; charset=utf-8' -Body ([IO.File]::ReadAllBytes("$Scratch\wf_voz_$v.json"))
    $ids["voz_$v"] = $wv.id
    Invoke-RestMethod -Method Post -Uri "$base/api/v1/workflows/$($wv.id)/activate" -Headers $h -ContentType 'application/json' -Body '{}' | Out-Null
    $vozUrl[$v] = "$VozBase/webhook/" + (Get-Content "$Scratch\wf_voz_$v.json.webhook_path.txt")
    "copia voz $v = $($wv.id)"
  }
  foreach ($v in $Variants) {
    $env:VOZ_URL = $vozUrl[$v]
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
  node "$Here\run_t39.mjs" $Entradas "$Scratch\run.json" @pairs 2>> "$Scratch\run.log"
  $ErrorActionPreference = 'Stop'
} finally {
  foreach ($id in $ids.Values) { Invoke-RestMethod -Method Post -Uri "$base/api/v1/workflows/$id/deactivate" -Headers $h -ContentType 'application/json' -Body '{}' | Out-Null }
}
foreach ($v in @($ids.Keys | Where-Object { $_ -notlike 'voz_*' })) {
  node "$Repo\docs\cira\task0031\bench\collect.mjs" $ids[$v] "$Scratch\run.json" "$Scratch\col_$v.json"
}
foreach ($id in $ids.Values) { $d = Invoke-RestMethod -Method Delete -Uri "$base/api/v1/workflows/$id" -Headers $h; "borrada $($d.id)" }
"fin $((Get-Date).ToUniversalTime().ToString('s'))Z"
