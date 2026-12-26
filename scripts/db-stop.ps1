# إيقاف خادم PostgreSQL 16 المحلي
$ErrorActionPreference = "Continue"
$pgDir = Join-Path $env:TEMP "alamer_pgdata_16"
& pg_ctl -D $pgDir stop -m fast
