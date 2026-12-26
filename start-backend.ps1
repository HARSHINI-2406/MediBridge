# Starts MediBridge Spring Boot backend (port 8085) reading variables from .env
# Usage: .\start-backend.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $root '.env'

if (-not (Test-Path $envFile)) {
    Write-Host "No .env file found. Copy .env.example to .env and set DB_PASSWORD first." -ForegroundColor Yellow
    exit 1
}

Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) {
        $idx = $line.IndexOf('=')
        $k = $line.Substring(0, $idx).Trim()
        $v = $line.Substring($idx + 1).Trim()
        [System.Environment]::SetEnvironmentVariable($k, $v, 'Process')
    }
}

$dbName = if ($env:DB_NAME) { $env:DB_NAME } else { 'medibridge' }
$dbUser = if ($env:DB_USERNAME) { $env:DB_USERNAME } else { 'postgres' }
$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
if ((Test-Path $psql) -and $env:DB_PASSWORD) {
    $env:PGPASSWORD = $env:DB_PASSWORD
    $exists = & $psql -U $dbUser -h 127.0.0.1 -tAc "SELECT 1 FROM pg_database WHERE datname='$dbName'" 2>$null
    if ($exists -ne '1') {
        Write-Host "Creating PostgreSQL database '$dbName'..." -ForegroundColor Cyan
        & $psql -U $dbUser -h 127.0.0.1 -c "CREATE DATABASE $dbName;" | Out-Null
    }
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

Push-Location (Join-Path $root 'backend')
try {
    .\mvnw.cmd spring-boot:run
} finally {
    Pop-Location
}
