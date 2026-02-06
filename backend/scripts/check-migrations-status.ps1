# Script to check which migrations have been applied to Supabase
# This helps identify missing migrations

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
    exit 1
}

$supabaseUrl = ""
Get-Content $envFile | ForEach-Object {
    if ($_ -match '^NEXT_PUBLIC_SUPABASE_URL=(.+)') {
        $supabaseUrl = $matches[1]
    }
}

if (-not $supabaseUrl) {
    Write-Host "Error: Could not find NEXT_PUBLIC_SUPABASE_URL in .env" -ForegroundColor Red
    exit 1
}

# Extract project ref
if ($supabaseUrl -match 'https://([^.]+)\.supabase\.co') {
    $projectRef = $matches[1]
} else {
    Write-Host "Error: Could not parse Supabase URL" -ForegroundColor Red
    exit 1
}

Write-Host "Checking migration status for project: $projectRef" -ForegroundColor Cyan
Write-Host ""

# Check if psql is available
try {
    $null = Get-Command psql -ErrorAction Stop
} catch {
    Write-Host "psql not found. Cannot check migration status automatically." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "To check manually, go to Supabase Dashboard:" -ForegroundColor Cyan
    Write-Host "https://supabase.com/dashboard/project/$projectRef/editor" -ForegroundColor White
    Write-Host ""
    Write-Host "Key things to check:" -ForegroundColor Yellow
    Write-Host "  - Tables: accounts, rooms, participants, goals, memories, messages" -ForegroundColor White
    Write-Host "  - Functions: get_goals(BOOLEAN, UUID, INTEGER), create_room(UUID)" -ForegroundColor White
    exit 0
}

Write-Host "Checking for key tables and functions..." -ForegroundColor Cyan
Write-Host ""

# Check for key tables
$keyTables = @("accounts", "rooms", "participants", "goals", "memories", "messages", "nft_mints", "fee_burns", "faucet_claims")
$keyFunctions = @("get_goals", "create_room")

$checkQuery = @"
SELECT
    CASE
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'accounts') THEN '✅'
        ELSE '❌'
    END as accounts,
    CASE
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'rooms') THEN '✅'
        ELSE '❌'
    END as rooms,
    CASE
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'goals') THEN '✅'
        ELSE '❌'
    END as goals,
    CASE
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'memories') THEN '✅'
        ELSE '❌'
    END as memories,
    CASE
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'messages') THEN '✅'
        ELSE '❌'
    END as messages,
    CASE
        WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_goals' AND pronargs = 3) THEN '✅'
        ELSE '❌'
    END as get_goals_func,
    CASE
        WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_room') THEN '✅'
        ELSE '❌'
    END as create_room_func;
"@

try {
    $result = $checkQuery | psql -h "${projectRef}.supabase.co" -p 5432 -U postgres -d postgres -t -A -F "|"

    if ($LASTEXITCODE -eq 0 -and $result) {
        $fields = $result -split '\|'
        Write-Host "Database Status:" -ForegroundColor Cyan
        Write-Host "  accounts table:      $($fields[0])" -ForegroundColor $(if ($fields[0] -eq '✅') { 'Green' } else { 'Red' })
        Write-Host "  rooms table:          $($fields[1])" -ForegroundColor $(if ($fields[1] -eq '✅') { 'Green' } else { 'Red' })
        Write-Host "  goals table:         $($fields[2])" -ForegroundColor $(if ($fields[2] -eq '✅') { 'Green' } else { 'Red' })
        Write-Host "  memories table:      $($fields[3])" -ForegroundColor $(if ($fields[3] -eq '✅') { 'Green' } else { 'Red' })
        Write-Host "  messages table:      $($fields[4])" -ForegroundColor $(if ($fields[4] -eq '✅') { 'Green' } else { 'Red' })
        Write-Host "  get_goals function:  $($fields[5])" -ForegroundColor $(if ($fields[5] -eq '✅') { 'Green' } else { 'Red' })
        Write-Host "  create_room function: $($fields[6])" -ForegroundColor $(if ($fields[6] -eq '✅') { 'Green' } else { 'Red' })
        Write-Host ""

        $allGood = $fields -notcontains '❌'
        if ($allGood) {
            Write-Host "✅ All key tables and functions exist!" -ForegroundColor Green
        } else {
            Write-Host "⚠️  Some migrations are missing. Run apply-all-migrations.ps1 to fix." -ForegroundColor Yellow
        }
    } else {
        Write-Host "Could not check database status. You may need to apply migrations." -ForegroundColor Yellow
    }
} catch {
    Write-Host "Error checking database: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host ""
    Write-Host "You can check manually in Supabase Dashboard:" -ForegroundColor Yellow
    Write-Host "https://supabase.com/dashboard/project/$projectRef/editor" -ForegroundColor White
}
