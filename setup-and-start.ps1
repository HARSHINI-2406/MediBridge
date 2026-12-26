# Interactive secure setup & launcher for MediBridge Backend (port 8085)
# Prompts for your local PostgreSQL password (masked), saves to gitignored .env,
# creates the 'medibridge' DB if missing, and launches Spring Boot.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $root '.env'
$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'

if (-not (Test-Path $envFile)) {
    Copy-Item (Join-Path $root '.env.example') $envFile
}

$lines = Get-Content $envFile
$dbUser = ($lines | Where-Object { $_ -match '^DB_USERNAME=' } | Select-Object -First 1) -replace '^DB_USERNAME=',''
if (-not $dbUser) { $dbUser = 'postgres' }
$dbName = ($lines | Where-Object { $_ -match '^DB_NAME=' } | Select-Object -First 1) -replace '^DB_NAME=',''
if (-not $dbName) { $dbName = 'medibridge' }
$dbPass = ($lines | Where-Object { $_ -match '^DB_PASSWORD=' } | Select-Object -First 1) -replace '^DB_PASSWORD=',''

if (-not $dbPass -or $dbPass -eq 'CHANGE_ME_LOCAL_DB_PASSWORD') {
    $sec = Read-Host "Enter PostgreSQL password for user '$dbUser'" -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try {
        $plainPass = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }

    if (Test-Path $psql) {
        $env:PGPASSWORD = $plainPass
        & $psql -U $dbUser -h 127.0.0.1 -d postgres -tAc "SELECT 1" | Out-Null
        if ($LASTEXITCODE -ne 0) {
            Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
            Write-Host "PostgreSQL authentication failed. Please check the password and try again." -ForegroundColor Red
            exit 1
        }
        $exists = & $psql -U $dbUser -h 127.0.0.1 -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$dbName'"
        if ($exists -ne '1') {
            Write-Host "Creating database '$dbName'..." -ForegroundColor Cyan
            & $psql -U $dbUser -h 127.0.0.1 -d postgres -c "CREATE DATABASE $dbName;" | Out-Null
        }
        Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
    }

    $updated = $lines | ForEach-Object {
        if ($_ -match '^DB_PASSWORD=') { "DB_PASSWORD=$plainPass" } else { $_ }
    }
    [System.IO.File]::WriteAllLines($envFile, $updated, (New-Object System.Text.UTF8Encoding($false)))
    Write-Host "Saved DB_PASSWORD to local .env (gitignored)." -ForegroundColor Green
}

& (Join-Path $root 'start-backend.ps1')
