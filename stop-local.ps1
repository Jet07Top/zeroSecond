# zeroSecond – lokale Testumgebung stoppen
#
#   .\stop-local.ps1          stoppt alle Container, Datenbank bleibt erhalten
#   .\stop-local.ps1 -Reset   stoppt und löscht auch die lokale Datenbank (Admin wird beim nächsten Start neu angelegt)

param([switch]$Reset)

Set-Location -Path $PSScriptRoot
$files = @('-f', 'docker-compose.yml', '-f', 'docker-compose.local.yml')

if ($Reset) {
  docker compose @files down -v
  Write-Host 'Gestoppt und lokale Datenbank gelöscht.' -ForegroundColor Yellow
} else {
  docker compose @files down
  Write-Host 'Gestoppt. Die Daten bleiben erhalten.' -ForegroundColor Green
}
