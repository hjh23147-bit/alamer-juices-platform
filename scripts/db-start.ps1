# تشغيل خادم PostgreSQL 16 المحلي على 127.0.0.1:5439
$ErrorActionPreference = "Continue"
$pgDir = Join-Path $env:TEMP "alamer_pgdata_16"
$pgLog = Join-Path $env:TEMP "alamer_pg_local.log"

if (-not (Test-Path (Join-Path $pgDir "PG_VERSION"))) {
  Write-Error "لم يتم تهيئة مجلد قاعدة البيانات المحلية بعد في: $pgDir"
  exit 1
}

& pg_isready -h 127.0.0.1 -p 5439 -q
if ($LASTEXITCODE -eq 0) {
  Write-Host "PostgreSQL 16 يعمل بالفعل على 127.0.0.1:5439"
  exit 0
}

$pidFile = Join-Path $pgDir "postmaster.pid"
if (Test-Path $pidFile) {
  Remove-Item -Force $pidFile -ErrorAction SilentlyContinue
}

& pg_ctl -D $pgDir -l $pgLog -o "-p 5439 -h 127.0.0.1" start
if ($LASTEXITCODE -ne 0) {
  Write-Error "تعذر تشغيل PostgreSQL 16. راجع السجل: $pgLog"
  exit $LASTEXITCODE
}

& pg_isready -h 127.0.0.1 -p 5439
