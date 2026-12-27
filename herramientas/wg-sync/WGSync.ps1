<#
  WG Sync 1.5 · Comunidad Wargames
  Sube el roster y el banco de hermandad que anota el addon WG Roster a tus webs (Supabase).

  Cómo funciona:
    1. El addon anota el roster solo, y el banco de hermandad cuando lo abres.
    2. WoW escribe el archivo al salir del juego o al hacer /reload; este programa lo ve y lo sube a la web.
    3. Con /wgpuente encendido, los conectados y su zona se actualizan cada dos minutos mientras juegas
       (se leen de Logs\*WoWChatLog.txt; el chat no se sube).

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
  } | Sort-Object LastWriteTime -Descending | Where-Object {
    # Con varias cuentas, solo valen los archivos de las hermandades de config.json
    $g = [regex]::Match((Get-Content $_.FullName -Raw -Encoding UTF8), '"WGR1;([^;]*);').Groups[1].Value
    $g -and ($cfg.Hermandades.PSObject.Properties.Name -contains $g)
  } | Select-Object -First 1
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
    [void]$lista.Add([ordered]@{ n = $p[0]; l = [int]$p[1]; c = $p[2]; r = $p[3]; ri = [int]$p[4]; o = [int]$p[5]; cf = $cf; rf = $rf; gs = $gs; z = $(if ($p.Count -ge 10) { $p[9] } else { '' }) })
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

function Subir($roster, [switch]$EnVivo) {
  $destinos = $null
  foreach ($prop in $cfg.Hermandades.PSObject.Properties) { if ($prop.Name -eq $roster.gremio) { $destinos = @($prop.Value) } }
  if (-not $destinos) { Escribir "La hermandad '$($roster.gremio)' no está en config.json (Hermandades). No subo nada." 'Yellow'; return }
  $headers = @{ apikey = $cfg.AnonKey; Authorization = "Bearer $($cfg.AnonKey)" }
  $url = $cfg.SupabaseUrl.TrimEnd('/') + '/rest/v1/rpc/sincronizar_roster'
  foreach ($d in $destinos) {
    # "er" = web de Eternal Reapers. "wg:grupo-aqp" (o solo "grupo-aqp") = grupo de la web de Comunidad Wargames.
    $d = [string]$d
    if ($EnVivo -and $d -ne 'er') { continue }  # en vivo solo la web de la hermandad
    if ($d -eq 'er') { $sitio = 'er'; $grupo = 'roster'; $web = 'web de Eternal Reapers' }
    else { $sitio = 'wg'; $grupo = ($d -replace '^wg:', ''); $web = "web de Comunidad Wargames ($grupo)" }
    $cuerpo = @{ clave = $cfg.ClaveSync; grupo = $grupo; gremio = $roster.gremio; sitio = $sitio; lista = $roster.lista.ToArray() } | ConvertTo-Json -Depth 6 -Compress
    try {
      $n = Invoke-RestMethod -Method Post -Uri $url -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($cuerpo))
      if ($EnVivo) { Escribir "Conectados actualizados en la ${web}: $(@($roster.lista | Where-Object { $_.o -eq 1 }).Count)." 'Green' }
      else { Escribir "Roster de $($roster.gremio) subido a la ${web}: $n miembros." 'Green' }
    } catch {
      Escribir "No pude subir a la ${web}: $($_.Exception.Message)" 'Red'
    }
  }
}

# --- Conectados en vivo: el addon los anota en un canal privado y el juego los escribe en el registro de chat ---
$script:pos = @{}; $script:primera = $true; $script:partes = @{}; $script:enVivo = $null
function Leer-EnVivo {
  # Un registro por sesión: «2026-12-26-19.28.20 WoWChatLog.txt» (o WoWChatLog.txt en otros clientes)
  $L = @(Get-ChildItem -Path (Join-Path $cfg.CarpetaWoW 'Logs') -Filter '*WoWChatLog.txt' -ErrorAction SilentlyContinue)
  foreach ($a in $L) { Leer-Registro $a.FullName }
  $script:primera = $false
}
function Leer-Registro($log) {
  $fs = New-Object IO.FileStream($log, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]'ReadWrite,Delete'))
  try {
    if (-not $script:pos.ContainsKey($log)) { $script:pos[$log] = $(if ($script:primera) { $fs.Length } else { [long]0 }) }   # lo antiguo no cuenta
    if ($fs.Length -lt $script:pos[$log]) { $script:pos[$log] = [long]0 }
    $n = [int][Math]::Min($fs.Length - $script:pos[$log], 4MB); if ($n -le 0) { return }
    $b = New-Object byte[] $n; [void]$fs.Seek($script:pos[$log], 'Begin'); $n = $fs.Read($b, 0, $n)
    $fin = [Array]::LastIndexOf($b, [byte]10, $n - 1); if ($fin -lt 0) { return }
    $script:pos[$log] += $fin + 1
    $texto = [Text.Encoding]::UTF8.GetString($b, 0, $fin + 1)
  } finally { $fs.Dispose() }
  foreach ($m in [regex]::Matches($texto, '(?im)^\d{1,2}/\d{1,2} [\d:.]+\s{2}(?:\|Hchannel:[^|]*\|h)?\[\d+\. Wargames\](?:\|h)? (?<autor>[^:]+): WGC2~(\d+)~(\d+)~(\d+)~([^~\r\n]*)([^\r\n]*)')) {
    if (-not ($cfg.Hermandades.PSObject.Properties.Name -contains $m.Groups[4].Value)) { continue }
    if (-not $script:nombres -or -not $script:nombres.ContainsKey($m.Groups['autor'].Value.Trim())) { continue }  # solo de un miembro
    $serie = $m.Groups[1].Value; $total = [int]$m.Groups[3].Value
    if (-not $script:partes.ContainsKey($serie)) { $script:partes = @{ $serie = @{} } }
    $script:partes[$serie][[int]$m.Groups[2].Value] = $m.Groups[5].Value
    if ($script:partes[$serie].Count -eq $total) {
      $zonas = @{}
      foreach ($t in ((1..$total | ForEach-Object { $script:partes[$serie][$_] }) -join '').Split('~')) {
        $i = $t.IndexOf('>'); if ($i -lt 0) { continue }
        foreach ($p in $t.Substring($i + 1).Split(',')) { $nom = $p.Split(':')[0]; if ($nom) { $zonas[$nom] = $t.Substring(0, $i) } }
      }
      $script:enVivo = $zonas; $script:gremioVivo = $m.Groups[4].Value; $script:partes = @{}
    }
  }
}

function Poner-EnVivo($roster, $zonas) {
  foreach ($x in $roster.lista) { if ($zonas.ContainsKey($x.n)) { $x.o = 1; $x.z = $zonas[$x.n] } else { $x.o = 0; $x.z = '' } }
}

Write-Host ''
Write-Host '  WG Sync · Comunidad Wargames' -ForegroundColor Red
Write-Host '  Deja esta ventana abierta mientras juegas. Ciérrala para detenerlo.' -ForegroundColor DarkGray
Write-Host ''

$ultimo = [datetime]::MinValue
$ultimoRoster = $null
$ultimoBanco = $null
$base = $null
$ultimaVez = [datetime]::MinValue
while ($true) {
  try {
    $f = Buscar-Archivo
    if (-not $f) { Escribir 'Aún no hay roster guardado. Entra al juego con el addon WG Roster y luego usa /reload o sal.' 'DarkGray' }
    elseif ($f.LastWriteTime -gt $ultimo) {
      $r = Leer-Roster $f.FullName
      if ($r) { $base = $r; $script:nombres = @{}; foreach ($x in $r.lista) { $script:nombres[$x.n] = 1 } }
      if ($r) { if ($r.fecha -ne $ultimoRoster) { Subir $r; $ultimoRoster = $r.fecha } } else { Escribir 'El archivo de WG Roster no tiene un roster válido.' 'Yellow' }
      $b = Leer-Banco $f.FullName
      if ($b -and $b.texto -ne $ultimoBanco) { Subir-Banco $b; $ultimoBanco = $b.texto }
      $ultimo = $f.LastWriteTime
    }
    if (-not $UnaVez) {
      Leer-EnVivo
      if ($base -and $script:enVivo -and $base.gremio -eq $script:gremioVivo -and ((Get-Date) - $ultimaVez).TotalSeconds -ge 110) {
        Poner-EnVivo $base $script:enVivo; $script:enVivo = $null; $ultimaVez = Get-Date
        Subir $base -EnVivo
      }
    }
  } catch {
    Escribir ("Error: " + $_.Exception.Message) 'Red'
  }
  if ($UnaVez) { break }
  Start-Sleep -Seconds ([int]$cfg.RevisarCadaSegundos)
}
