# تشغيل منصة عصائر الأمير محلياً (PostgreSQL 16 + Next.js على 127.0.0.1)
$ErrorActionPreference = "Continue"
$pgDir = Join-Path $env:TEMP "alamer_pgdata_16"
$pgLog = Join-Path $env:TEMP "alamer_pg_local.log"

if (-not (Test-Path (Join-Path $pgDir "PG_VERSION"))) {
  Write-Error "Local PostgreSQL cluster not initialized at $pgDir. Run initdb or configure DATABASE_URL in .env.local."
  exit 1
}

& pg_isready -h 127.0.0.1 -p 5439 -q
if ($LASTEXITCODE -ne 0) {
  $pidFile = Join-Path $pgDir "postmaster.pid"
  if (Test-Path $pidFile) { Remove-Item -Force $pidFile -ErrorAction SilentlyContinue }
  Write-Host "Starting PostgreSQL 16 on 127.0.0.1:5439..."
  & pg_ctl -D $pgDir -l $pgLog -o "-p 5439 -h 127.0.0.1" start
}

Write-Host "Starting Alamer Juices production server at http://127.0.0.1:3000 ..."
Write-Host "Admin Login: http://127.0.0.1:3000/admin/login"
& npm run start
