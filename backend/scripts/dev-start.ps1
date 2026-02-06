# Server Start Script - Loads Config and Starts Backend
# This runs AFTER dev-configure.ps1 has collected all prompts

$ErrorActionPreference = "Continue"

$CONFIG_FILE = ".env.local.dev"

Write-Host ""
Write-Host "================================================================" -ForegroundColor Green
Write-Host "     FATHOM BACKEND - STARTING SERVER" -ForegroundColor Green
Write-Host "================================================================" -ForegroundColor Green
Write-Host ""

# Load configuration from file
if (Test-Path $CONFIG_FILE) {
    Write-Host "Loading configuration from $CONFIG_FILE..." -ForegroundColor Cyan

    Get-Content $CONFIG_FILE | ForEach-Object {
        if ($_ -match '^([^=]+)=(.*)$') {
            $key = $matches[1].Trim()
            $value = $matches[2].Trim()
            Set-Item -Path "env:$key" -Value $value
        }
    }

    Write-Host "Configuration loaded successfully." -ForegroundColor Green
} else {
    Write-Host "[WARN] Configuration file $CONFIG_FILE not found. Using defaults." -ForegroundColor Yellow
    Write-Host "Run 'npm run dev:configure' first to set up configuration." -ForegroundColor Yellow

    # Set defaults
    $env:NODE_ENV = "development"
    $env:ENABLE_ELIZA = "true"
    $env:ENABLE_DISCORD_BOT = "false"
    $env:ENABLE_TELEGRAM_BOT = "false"
    $env:ENABLE_FARCASTER_BOT = "false"
    $env:ENABLE_STAKING_DISTRIBUTOR = "false"
    $env:ENABLE_FEE_CLAIM_SCHEDULER = "false"
    $env:ENABLE_PAPER_TRADING = "false"
    $env:ENABLE_FATHOM_MONITOR = "false"
    $env:ENABLE_MCAP_THRESHOLD = "false"
    $env:ENABLE_FAUCET_REFILL = "false"
}

Write-Host ""
Write-Host "Configuration Summary:" -ForegroundColor Cyan
    Write-Host "  Runtime:     [BUN] Bun $(bun --version)"
Write-Host "  ElizaOS:     $(if ($env:ENABLE_ELIZA -eq 'true') { '[OK] ENABLED' } else { '[X] DISABLED' })"
Write-Host "  Discord:     $(if ($env:ENABLE_DISCORD_BOT -eq 'true') { '[OK] ENABLED' } else { '[X] DISABLED' })"
Write-Host "  Telegram:    $(if ($env:ENABLE_TELEGRAM_BOT -eq 'true') { '[OK] ENABLED' } else { '[X] DISABLED' })"
Write-Host "  Farcaster:   $(if ($env:ENABLE_FARCASTER_BOT -eq 'true') { '[OK] ENABLED' } else { '[X] DISABLED' })"
Write-Host ""

# Clean log
if (Test-Path dev-output.log) {
    Remove-Item dev-output.log -Force
}

Write-Host "Starting backend server..." -ForegroundColor Green
Write-Host ""

# Start the server with Bun (has built-in watch mode)
# Bun automatically watches for file changes and restarts
Write-Host "Using Bun with hot reload..." -ForegroundColor Cyan
Write-Host ""
bun --watch src/index.ts 2>&1 | Tee-Object -FilePath dev-output.log
