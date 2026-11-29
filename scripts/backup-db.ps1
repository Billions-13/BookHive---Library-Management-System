<#
.SYNOPSIS
    Backs up the BookHive MySQL database (local or Railway) to backups\bookhive-<date>-<time>.sql.

.DESCRIPTION
    Connection settings default to Railway's variable names (MYSQLHOST, MYSQLPORT, MYSQLUSER).
    The password is read from MYSQL_PWD if it is set; otherwise mysqldump asks for it,
    so it never appears on the command line or in the shell history.
    The backups folder gets its own .gitignore, so dumps are never committed.

.EXAMPLE
    .\scripts\backup-db.ps1
    .\scripts\backup-db.ps1 -DbHost roundhouse.proxy.rlwy.net -Port 41234 -User root
#>
param(
    [string]$DbHost = $(if ($env:MYSQLHOST) { $env:MYSQLHOST } else { 'localhost' }),
    [int]$Port = $(if ($env:MYSQLPORT) { [int]$env:MYSQLPORT } else { 3306 }),
    [string]$User = $(if ($env:MYSQLUSER) { $env:MYSQLUSER } else { 'root' }),
    [string]$Database = 'bookhive_db',
    [string]$OutDir = 'backups'
)

$ErrorActionPreference = 'Stop'

if (-not (Get-Command mysqldump -ErrorAction SilentlyContinue)) {
    throw 'mysqldump was not found. Install the MySQL client tools or add their bin folder to PATH.'
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$ignore = Join-Path $OutDir '.gitignore'
if (-not (Test-Path $ignore)) { Set-Content -Path $ignore -Value '*' -Encoding ascii }

$file = Join-Path $OutDir ("bookhive-{0}.sql" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
$arguments = @(
    "--host=$DbHost", "--port=$Port", "--user=$User",
    '--single-transaction', '--routines', '--triggers', '--set-gtid-purged=OFF',
    '--default-character-set=utf8mb4',
    '--databases', $Database, "--result-file=$file"
)
if (-not $env:MYSQL_PWD) { $arguments += '-p' }

& mysqldump @arguments
if ($LASTEXITCODE -ne 0) { throw "mysqldump failed with exit code $LASTEXITCODE" }

Write-Host "Backup written to $file"
Write-Host "Restore with: mysql --host=<host> --port=<port> --user=<user> -p < $file"
