# zeroSecond – lokale Testumgebung mit Docker starten
#
#   .\start-local.ps1          baut und startet alles im Hintergrund
#   .\start-local.ps1 -Watch   wie oben, danach werden Änderungen an public/ und server/ automatisch übernommen
#   .\stop-local.ps1           stoppt alles (Daten bleiben erhalten)
#
# Falls Windows das Skript blockiert:
#   powershell -ExecutionPolicy Bypass -File .\start-local.ps1

param([switch]$Watch)

$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot

function Random-String([int]$Length) {
  $chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'.ToCharArray()
  $bytes = New-Object byte[] $Length
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

# 1. Docker prüfen (und Docker Desktop bei Bedarf starten)
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Host 'Docker ist nicht installiert.' -ForegroundColor Red
  Write-Host 'Installieren: https://www.docker.com/products/docker-desktop/  oder in PowerShell:  winget install Docker.DockerDesktop'
  Write-Host 'Danach Docker Desktop einmal starten, den Einrichtungsschritten folgen und dieses Skript erneut ausführen.'
  exit 1
}

function Test-DockerRunning {
  $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  docker info *> $null
  $ok = ($LASTEXITCODE -eq 0)
  $ErrorActionPreference = $prev
  return $ok
}

if (-not (Test-DockerRunning)) {
  $desktop = @(
    (Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'),
    (Join-Path $env:LOCALAPPDATA 'Docker\Docker Desktop.exe')
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $desktop) {
    Write-Host 'Docker läuft nicht und Docker Desktop wurde nicht gefunden. Bitte Docker Desktop starten und das Skript erneut ausführen.' -ForegroundColor Red
    exit 1
  }
  Write-Host 'Docker Desktop wird gestartet, das kann bis zu 2 Minuten dauern …' -ForegroundColor Cyan
  Start-Process $desktop
  $ready = $false
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 3
    if (Test-DockerRunning) { $ready = $true; break }
  }
  if (-not $ready) {
    Write-Host 'Docker ist nach 3 Minuten noch nicht bereit. In Docker Desktop nachsehen (ggf. WSL-Update oder Nutzungsbedingungen bestätigen) und das Skript erneut ausführen.' -ForegroundColor Red
    exit 1
  }
  Write-Host 'Docker ist bereit.' -ForegroundColor Green
}

# 2. .env anlegen (nur beim ersten Mal)
if (-not (Test-Path '.env')) {
  $adminPass = Random-String 16
  $envText = Get-Content '.env.example' -Raw
  $envText = $envText -replace '(?m)^BETTER_AUTH_URL=.*$', 'BETTER_AUTH_URL=http://localhost:8080'
  $envText = $envText -replace '(?m)^BETTER_AUTH_SECRET=.*$', ('BETTER_AUTH_SECRET=' + (Random-String 48))
  $envText = $envText -replace '(?m)^POSTGRES_PASSWORD=.*$', ('POSTGRES_PASSWORD=' + (Random-String 24))
  $envText = $envText -replace '(?m)^ADMIN_EMAIL=.*$', 'ADMIN_EMAIL=admin@zerosecond.local'
  $envText = $envText -replace '(?m)^ADMIN_PASSWORD=.*$', ('ADMIN_PASSWORD=' + $adminPass)
  [System.IO.File]::WriteAllText((Join-Path $PSScriptRoot '.env'), $envText, (New-Object System.Text.UTF8Encoding $false))
  Write-Host '.env angelegt.' -ForegroundColor Green
}

$envMap = @{}
Get-Content '.env' | Where-Object { $_ -match '^\s*([A-Z_]+)=(.*)$' } | ForEach-Object { $envMap[$matches[1]] = $matches[2] }

# 3. Bauen und starten
$files = @('-f', 'docker-compose.yml', '-f', 'docker-compose.local.yml')
Write-Host 'Baue und starte Container (beim ersten Mal dauert das ein paar Minuten) …' -ForegroundColor Cyan
$ErrorActionPreference = 'Continue'
docker compose @files up --build -d
$ErrorActionPreference = 'Stop'
if ($LASTEXITCODE -ne 0) { Write-Host 'Start fehlgeschlagen. Logs: docker compose logs app' -ForegroundColor Red; exit 1 }

# 4. Warten, bis die App antwortet
$ok = $false
for ($i = 0; $i -lt 60; $i++) {
  try {
    $r = Invoke-WebRequest -Uri 'http://localhost:8080/api/health' -UseBasicParsing -TimeoutSec 2
    if ($r.StatusCode -eq 200) { $ok = $true; break }
  } catch {}
  Start-Sleep -Seconds 2
}
if (-not $ok) {
  Write-Host 'Die App antwortet noch nicht. Logs ansehen mit: docker compose logs -f app' -ForegroundColor Yellow
  exit 1
}

Write-Host ''
Write-Host 'zeroSecond läuft lokal:' -ForegroundColor Green
Write-Host '  Website        http://localhost:8080'
Write-Host '  Admin-Bereich  http://localhost:8080/admin'
Write-Host "    E-Mail:      $($envMap['ADMIN_EMAIL'])"
Write-Host "    Passwort:    $($envMap['ADMIN_PASSWORD'])   (steht in .env)"
Write-Host '  Test-Postfach  http://localhost:8025   (alle E-Mails landen hier)'
Write-Host ''
Write-Host 'Stoppen: .\stop-local.ps1    Logs: docker compose logs -f app'
Start-Process 'http://localhost:8080'

if ($Watch) {
  Write-Host 'Watch-Modus: Änderungen an public/ und server/ werden automatisch übernommen (Strg + C beendet).' -ForegroundColor Cyan
  docker compose @files watch
}
