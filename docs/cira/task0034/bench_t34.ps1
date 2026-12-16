# TASK-0034 ciclo 2: benchmark en una copia aislada del flujo vivo 2edd390a (registro desactivado, webhook propio).
$ErrorActionPreference = 'Stop'
. C:\Proyectos\GitHub\PerfilAfiliadosCPV\docs\orquestador\bootstrap_access.ps1 -Quiet
$S = "C:\Users\esteb\AppData\Local\Temp\claude\53ba9420edd75997\0a8aa97d-05ea-4bf0-a7ce-cffc44da3e5b\scratchpad\t34"
$R = "C:\Proyectos\GitHub\PerfilAfiliadosCPV\docs\cira\task0031\bench"
$h = @{'X-N8N-API-KEY' = $env:N8N_API_KEY}; $base = $env:N8N_BASE_URL.TrimEnd('/')
$live = Invoke-RestMethod -Uri "$base/api/v1/workflows/zbVLoCdR09IA9yQK" -Headers $h
if ($live.versionId -notlike '2edd390a*') { throw "flujo vivo cambio: $($live.versionId)" }
$src = Get-ChildItem "$HOME\.cpv\n8n_backups\*t34-live.json" | Sort-Object LastWriteTime | Select-Object -Last 1
node "$R\build_variant.mjs" $src.FullName V0 "$S\wf_T34.json"
$wf = Invoke-RestMethod -Method Post -Uri "$base/api/v1/workflows" -Headers $h -ContentType 'application/json; charset=utf-8' -Body ([IO.File]::ReadAllBytes("$S\wf_T34.json"))
$id = $wf.id
"copia=$id inicio=$((Get-Date).ToUniversalTime().ToString('s'))Z"
try {
  Invoke-RestMethod -Method Post -Uri "$base/api/v1/workflows/$id/activate" -Headers $h -ContentType 'application/json' -Body '{}' | Out-Null
  $path = Get-Content "$S\wf_T34.json.webhook_path.txt"
  node "$R\run_variant.mjs" "$S\entradas_t34.json" $path T34 1 "$S\run_T34.json" 2>> "$S\run_T34.log"
} finally {
  Invoke-RestMethod -Method Post -Uri "$base/api/v1/workflows/$id/deactivate" -Headers $h -ContentType 'application/json' -Body '{}' | Out-Null
}
node "$R\collect.mjs" $id "$S\run_T34.json" "$S\col_T34.json"
$d = Invoke-RestMethod -Method Delete -Uri "$base/api/v1/workflows/$id" -Headers $h
"T34 copia=$id borrada=$($d.id) fin=$((Get-Date).ToUniversalTime().ToString('s'))Z"
