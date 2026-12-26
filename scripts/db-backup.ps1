# نسخة احتياطية آمنة لقاعدة بيانات منصة عصائر الأمير (Windows PowerShell)
param(
  [string]$DatabaseUrl = $env:DATABASE_URL,
  [string]$OutDir = ".\backups"
)

if (-not $DatabaseUrl) {
  Write-Error "DATABASE_URL is required. Pass -DatabaseUrl or set `$env:DATABASE_URL."
  exit 1
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $OutDir "alamer_juices_$timestamp.dump"

Write-Host "Creating PostgreSQL custom-format backup at $outFile ..."
pg_dump --format=custom --no-owner --no-acl --file=$outFile $DatabaseUrl
if ($LASTEXITCODE -ne 0) {
  Write-Error "pg_dump failed with exit code $LASTEXITCODE"
  exit $LASTEXITCODE
}
Write-Host "Backup completed successfully: $outFile"
Write-Host "To restore: pg_restore --clean --if-exists --no-owner --no-acl --dbname=<DATABASE_URL> $outFile"
