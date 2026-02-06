# Script to apply all Supabase migrations in order
# This ensures your database has all required tables and functions for Eliza and the platform

param(
    [switch]$DryRun = $false,
    [string]$MigrationNumber = ""
)

$migrationsDir = "supabase/migrations"
$migrationFiles = @(
    "001_initial_schema.sql",
    "002_add_username_columns.sql",
    "003_add_user_sentiment_table.sql",
    "004_add_faucet_claims_table.sql",
    "005_add_eth_amount_to_faucet_claims.sql",
    "006_add_seller_status_to_faucet_claims.sql",
    "007_add_fee_burns_table.sql",
    "008_add_nft_mints_table.sql",
    "009_add_elizaos_tables.sql",
    "010_create_room_function.sql",
    "011_add_memories_table.sql",
    "012_add_messages_table_and_get_goals.sql",
    "014_ensure_functions_exposed.sql",
    "015_fix_postgrest_exposure.sql",
    "016_auto_refresh_postgrest_cache.sql",
    "017_verify_and_fix_functions.sql"
)

# Read Supabase connection details from .env
$envFile = ".env"
if (-not (Test-Path $envFile)) {
    Write-Host "Error: .env file not found in backend directory" -ForegroundColor Red
    Write-Host "Make sure you're running this from the backend directory" -ForegroundColor Yellow
    exit 1
}

$supabaseUrl = ""
$supabaseKey = ""
Get-Content $envFile | ForEach-Object {
    if ($_ -match '^NEXT_PUBLIC_SUPABASE_URL=(.+)') {
        $supabaseUrl = $matches[1]
    }
    if ($_ -match '^SUPABASE_SECRET_KEY=(.+)') {
        $supabaseKey = $matches[1]
    }
}

if (-not $supabaseUrl) {
    Write-Host "Error: Could not find NEXT_PUBLIC_SUPABASE_URL in .env" -ForegroundColor Red
    exit 1
}

# Extract project ref from URL
if ($supabaseUrl -match 'https://([^.]+)\.supabase\.co') {
    $projectRef = $matches[1]
} else {
    Write-Host "Error: Could not parse Supabase URL: $supabaseUrl" -ForegroundColor Red
    exit 1
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Supabase Migration Application Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Project: $projectRef" -ForegroundColor Green
Write-Host "Migrations directory: $migrationsDir" -ForegroundColor Green
Write-Host ""

if ($DryRun) {
    Write-Host "DRY RUN MODE - No migrations will be applied" -ForegroundColor Yellow
    Write-Host ""
}

# Filter migrations if specific number provided
$migrationsToApply = $migrationFiles
if ($MigrationNumber) {
    $migrationsToApply = $migrationFiles | Where-Object { $_ -like "*$MigrationNumber*" }
    if (-not $migrationsToApply) {
        Write-Host "Error: No migration found matching: $MigrationNumber" -ForegroundColor Red
        exit 1
    }
    Write-Host "Applying only: $($migrationsToApply -join ', ')" -ForegroundColor Yellow
    Write-Host ""
}

Write-Host "Migrations to apply:" -ForegroundColor Cyan
$migrationsToApply | ForEach-Object { Write-Host "  - $_" -ForegroundColor White }
Write-Host ""

# Check if psql is available
$psqlAvailable = $false
try {
    $null = Get-Command psql -ErrorAction Stop
    $psqlAvailable = $true
} catch {
    Write-Host "Note: psql not found. You'll need to apply migrations via Supabase Dashboard." -ForegroundColor Yellow
}

if ($DryRun) {
    Write-Host ""
    Write-Host "To apply these migrations:" -ForegroundColor Cyan
    Write-Host ""
    if ($psqlAvailable) {
        Write-Host "OPTION 1: Via psql (automated)" -ForegroundColor Yellow
        Write-Host "  Run this script without -DryRun flag" -ForegroundColor White
        Write-Host ""
    }
    Write-Host "OPTION 2: Via Supabase Dashboard (manual)" -ForegroundColor Yellow
    Write-Host "  1. Go to: https://supabase.com/dashboard/project/$projectRef/sql/new" -ForegroundColor White
    Write-Host "  2. Apply each migration file in order" -ForegroundColor White
    Write-Host ""
    exit 0
}

if (-not $psqlAvailable) {
    Write-Host "========================================" -ForegroundColor Yellow
    Write-Host "MANUAL APPLICATION REQUIRED" -ForegroundColor Yellow
    Write-Host "========================================" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "psql is not installed. Please apply migrations manually:" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "1. Go to Supabase Dashboard:" -ForegroundColor Cyan
    Write-Host "   https://supabase.com/dashboard/project/$projectRef/sql/new" -ForegroundColor White
    Write-Host ""
    Write-Host "2. Apply each migration in order:" -ForegroundColor Cyan
    $migrationsToApply | ForEach-Object {
        $filePath = Join-Path $migrationsDir $_
        Write-Host "   - $_" -ForegroundColor White
        Write-Host "     File: $filePath" -ForegroundColor Gray
    }
    Write-Host ""
    Write-Host "3. After applying all migrations, restart your backend server." -ForegroundColor Green
    Write-Host ""
    exit 0
}

# Apply migrations via psql
Write-Host "Applying migrations via psql..." -ForegroundColor Cyan
Write-Host ""

$failedMigrations = @()
$successCount = 0

foreach ($migrationFile in $migrationsToApply) {
    $filePath = Join-Path $migrationsDir $migrationFile

    if (-not (Test-Path $filePath)) {
        Write-Host "⚠️  Skipping: $migrationFile (file not found)" -ForegroundColor Yellow
        continue
    }

    Write-Host "Applying: $migrationFile..." -ForegroundColor Cyan -NoNewline

    try {
        $sqlContent = Get-Content $filePath -Raw
        $sqlContent | psql -h "${projectRef}.supabase.co" -p 5432 -U postgres -d postgres -q 2>&1 | Out-Null

        if ($LASTEXITCODE -eq 0) {
            Write-Host " ✅" -ForegroundColor Green
            $successCount++
        } else {
            Write-Host " ❌ (exit code: $LASTEXITCODE)" -ForegroundColor Red
            $failedMigrations += $migrationFile
        }
    } catch {
        Write-Host " ❌ (error: $($_.Exception.Message))" -ForegroundColor Red
        $failedMigrations += $migrationFile
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
if ($failedMigrations.Count -eq 0) {
    Write-Host "✅ All migrations applied successfully!" -ForegroundColor Green
    Write-Host "   Applied: $successCount migration(s)" -ForegroundColor Green
} else {
    Write-Host "⚠️  Some migrations failed" -ForegroundColor Yellow
    Write-Host "   Successful: $successCount" -ForegroundColor Green
    Write-Host "   Failed: $($failedMigrations.Count)" -ForegroundColor Red
    Write-Host ""
    Write-Host "Failed migrations:" -ForegroundColor Red
    $failedMigrations | ForEach-Object { Write-Host "   - $_" -ForegroundColor Red }
    Write-Host ""
    Write-Host "You may need to apply these manually via Supabase Dashboard." -ForegroundColor Yellow
}
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next step: Restart your backend server to use the new schema." -ForegroundColor Green
