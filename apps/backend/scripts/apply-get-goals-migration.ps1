# Script to apply the get_goals function migration to Supabase
# This fixes the "Could not find the function public.get_goals" error

$migrationFile = "supabase/migrations/017_verify_and_fix_functions.sql"

if (-not (Test-Path $migrationFile)) {
    Write-Host "Error: Migration file not found at $migrationFile" -ForegroundColor Red
    Write-Host "Make sure you're running this from the backend directory" -ForegroundColor Yellow
    exit 1
}

Write-Host "Applying get_goals function migration to Supabase..." -ForegroundColor Cyan
Write-Host ""
Write-Host "This will create the get_goals function required by Eliza." -ForegroundColor Yellow
Write-Host ""

# Read Supabase connection details from .env
$envFile = ".env"
if (-not (Test-Path $envFile)) {
    Write-Host "Error: .env file not found" -ForegroundColor Red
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

if (-not $supabaseUrl -or -not $supabaseKey) {
    Write-Host "Error: Could not find Supabase connection details in .env" -ForegroundColor Red
    exit 1
}

# Extract project ref from URL
if ($supabaseUrl -match 'https://([^.]+)\.supabase\.co') {
    $projectRef = $matches[1]
    Write-Host "Found Supabase project: $projectRef" -ForegroundColor Green
} else {
    Write-Host "Error: Could not parse Supabase URL" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "To apply this migration, you have two options:" -ForegroundColor Cyan
Write-Host ""
Write-Host "OPTION 1: Via Supabase Dashboard (Recommended)" -ForegroundColor Yellow
Write-Host "1. Go to: https://supabase.com/dashboard/project/$projectRef/sql/new" -ForegroundColor White
Write-Host "2. Copy the contents of: $migrationFile" -ForegroundColor White
Write-Host "3. Paste and click 'Run'" -ForegroundColor White
Write-Host ""
Write-Host "OPTION 2: Via psql (if you have it installed)" -ForegroundColor Yellow
Write-Host "Get-Content $migrationFile | psql -h $projectRef.supabase.co -p 5432 -U postgres -d postgres" -ForegroundColor White
Write-Host ""
Write-Host "After applying, restart your backend server." -ForegroundColor Green
