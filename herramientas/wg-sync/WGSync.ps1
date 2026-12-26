<#
  WG Sync 1.2 · Comunidad Wargames
  Sube el roster y el banco de hermandad que anota el addon WG Roster a tus webs (Supabase).

  Cómo funciona:
    1. En el juego usas /wgroster (el addon guarda el roster) y abres el banco de hermandad (el addon lo anota).
    2. WoW escribe el archivo al salir del juego o al hacer /reload.
    3. Este programa ve el archivo nuevo y lo sube a la web.

  Configura config.json (está al lado de este archivo) y abre "Iniciar WG Sync.bat".
  Con -UnaVez sube el último roster y se cierra.
#>
param([switch]$UnaVez)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$cfg = Get-Content (Join-Path $dir 'config.json') -Raw -Encoding UTF8 | ConvertFrom-Json

function Escribir($texto, $color = 'Gray') { Write-Host ("[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $texto) -ForegroundColor $color }

function Buscar-Archivo {
  $wtf = Join-Path $cfg.CarpetaWoW 'WTF\Account'
  if (-not (Test-Path $wtf)) { throw "No encuentro la carpeta $wtf. Revisa CarpetaWoW en config.json." }
  Get-ChildItem -Path $wtf -Directory | ForEach-Object {
    $f = Join-Path $_.FullName 'SavedVariables\WGRoster.lua'
    if (Test-Path $f) { Get-Item $f }
  } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
}

function Leer-Roster($ruta) {
  $raw = Get-Content $ruta -Raw -Encoding UTF8
  $m = [regex]::Match($raw, '\["texto"\]\s*=\s*"((?:[^"\\]|\\.)*)"')
  if (-not $m.Success) { return $null }
  $texto = $m.Groups[1].Value.Replace('\n', "`n").Replace('\"', '"').Replace('\\', '\')
  $lineas = $texto -split "`n" | Where-Object { $_.Trim() -ne '' }
  if ($lineas.Count -lt 1 -or -not $lineas[0].StartsWith('WGR1;')) { return $null }
  $cab = $lineas[0].Split(';')
  $lista = New-Object System.Collections.ArrayList
  foreach ($l in ($lineas | Select-Object -Skip 1)) {
    $p = $l.Split(';')
    if ($p.Count -lt 6 -or $p[0] -eq '') { continue }
    $cf = ''; if ($p.Count -ge 7) { $cf = $p[6].ToUpper() }
    $rf = ''; if ($p.Count -ge 8 -and $p[7] -match '^[A-Za-z]{2,16}$') { $rf = $p[7] }
    $gs = 0; if ($p.Count -ge 9 -and $p[8] -match '^\d{1,5}$') { $gs = [int]$p[8] }
    [void]$lista.Add([ordered]@{ n = $p[0]; l = [int]$p[1]; c = $p[2]; r = $p[3]; ri = [int]$p[4]; o = [int]$p[5]; cf = $cf; rf = $rf; gs = $gs })
  }
  return @{ gremio = $cab[1]; reino = $cab[2]; fecha = $cab[3]; lista = $lista }
}

function Leer-Texto($raw, $clave) {
  $m = [regex]::Match($raw, '\["' + $clave + '"\]\s*=\s*"((?:[^"\\]|\\.)*)"')
  if (-not $m.Success) { return $null }
  return $m.Groups[1].Value.Replace('\n', "`n").Replace('\"', '"').Replace('\\', '\')
}

function Leer-Banco($ruta) {
  $texto = Leer-Texto (Get-Content $ruta -Raw -Encoding UTF8) 'banco'
  if (-not $texto) { return $null }
  $lineas = $texto -split "`n" | Where-Object { $_.Trim() -ne '' }
  if ($lineas.Count -lt 1 -or -not $lineas[0].StartsWith('WGB1;')) { return $null }
  $cab = $lineas[0].Split(';')
  $tabs = [ordered]@{}
  $movs = New-Object System.Collections.ArrayList
  foreach ($l in ($lineas | Select-Object -Skip 1)) {
    $p = $l.Split(';')
    switch ($p[0]) {
      'T' { $tabs[$p[1]] = [ordered]@{ n = [int]$p[1]; nombre = $p[2]; items = (New-Object System.Collections.ArrayList) } }
      'I' { if ($tabs.Contains($p[1]) -and $p.Count -ge 5) { [void]$tabs[$p[1]].items.Add([ordered]@{ id = [int]$p[2]; n = $p[3]; c = [int]$p[4] }) } }
      'L' { if ($p.Count -ge 8) { [void]$movs.Add([ordered]@{ p = [int]$p[1]; t = $p[2]; quien = $p[3]; id = [int]$p[4]; n = $p[5]; c = [int]$p[6]; h = [int]$p[7] }) } }
    }
  }
  $oro = 0; if ($cab.Count -ge 5) { [long]::TryParse($cab[4], [ref]$oro) | Out-Null }
  return @{ gremio = $cab[1]; texto = $texto; datos = [ordered]@{ gremio = $cab[1]; reino = $cab[2]; fecha = $cab[3]; oro = $oro; pestanas = @($tabs.Values); movimientos = $movs.ToArray() } }
}

function Subir-Banco($banco) {
  $destinos = $null
  foreach ($prop in $cfg.Hermandades.PSObject.Properties) { if ($prop.Name -eq $banco.gremio) { $destinos = @($prop.Value) } }
  if (-not $destinos -or -not ($destinos -contains 'er')) { return }  # el banco solo va a la web de Eternal Reapers
  $headers = @{ apikey = $cfg.AnonKey; Authorization = "Bearer $($cfg.AnonKey)" }
  $url = $cfg.SupabaseUrl.TrimEnd('/') + '/rest/v1/rpc/sincronizar_banco'
  $cuerpo = @{ clave = $cfg.ClaveSync; banco = $banco.datos; gremio = $banco.gremio; sitio = 'er' } | ConvertTo-Json -Depth 8 -Compress
  try {
    $n = Invoke-RestMethod -Method Post -Uri $url -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($cuerpo))
    Escribir "Banco de $($banco.gremio) subido a la web de Eternal Reapers: $n objetos distintos." 'Green'
  } catch {
    Escribir "No pude subir el banco: $($_.Exception.Message)" 'Red'
  }
}

function Subir($roster) {
  $destinos = $null
  foreach ($prop in $cfg.Hermandades.PSObject.Properties) { if ($prop.Name -eq $roster.gremio) { $destinos = @($prop.Value) } }
  if (-not $destinos) { Escribir "La hermandad '$($roster.gremio)' no está en config.json (Hermandades). No subo nada." 'Yellow'; return }
  $headers = @{ apikey = $cfg.AnonKey; Authorization = "Bearer $($cfg.AnonKey)" }
  $url = $cfg.SupabaseUrl.TrimEnd('/') + '/rest/v1/rpc/sincronizar_roster'
  foreach ($d in $destinos) {
    # "er" = web de Eternal Reapers. "wg:grupo-aqp" (o solo "grupo-aqp") = grupo de la web de Comunidad Wargames.
    $d = [string]$d
    if ($d -eq 'er') { $sitio = 'er'; $grupo = 'roster'; $web = 'web de Eternal Reapers' }
    else { $sitio = 'wg'; $grupo = ($d -replace '^wg:', ''); $web = "web de Comunidad Wargames ($grupo)" }
    $cuerpo = @{ clave = $cfg.ClaveSync; grupo = $grupo; gremio = $roster.gremio; sitio = $sitio; lista = $roster.lista.ToArray() } | ConvertTo-Json -Depth 6 -Compress
    try {
      $n = Invoke-RestMethod -Method Post -Uri $url -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($cuerpo))
      Escribir "Roster de $($roster.gremio) subido a la ${web}: $n miembros." 'Green'
    } catch {
      Escribir "No pude subir a la ${web}: $($_.Exception.Message)" 'Red'
    }
  }
}

Write-Host ''
Write-Host '  WG Sync · Comunidad Wargames' -ForegroundColor Red
Write-Host '  Deja esta ventana abierta mientras juegas. Ciérrala para detenerlo.' -ForegroundColor DarkGray
Write-Host ''

$ultimo = [datetime]::MinValue
$ultimoRoster = $null
$ultimoBanco = $null
while ($true) {
  try {
    $f = Buscar-Archivo
    if (-not $f) { Escribir 'Aún no hay roster guardado. Usa /wgroster en el juego y luego /reload.' 'DarkGray' }
    elseif ($f.LastWriteTime -gt $ultimo) {
      $r = Leer-Roster $f.FullName
      if ($r) { if ($r.fecha -ne $ultimoRoster) { Subir $r; $ultimoRoster = $r.fecha } } else { Escribir 'El archivo de WG Roster no tiene un roster válido.' 'Yellow' }
      $b = Leer-Banco $f.FullName
      if ($b -and $b.texto -ne $ultimoBanco) { Subir-Banco $b; $ultimoBanco = $b.texto }
      $ultimo = $f.LastWriteTime
    }
  } catch {
    Escribir ("Error: " + $_.Exception.Message) 'Red'
  }
  if ($UnaVez) { break }
  Start-Sleep -Seconds ([int]$cfg.RevisarCadaSegundos)
}
