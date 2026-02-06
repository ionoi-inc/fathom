# Configuration Script - Prompts Only
# Collects configuration and handles production conflicts
# Does NOT start servers - that happens in dev-start.ps1

$ErrorActionPreference = "Stop"

# Configuration
$serverHost = "fathomtheabyss.xyz"
$sshUser = "root"
$REMOTE_PATH = "/var/www/fathom"
$CONFIG_FILE = ".env.local.dev"

Write-Host ""
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "     FATHOM BACKEND - CONFIGURATION" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host ""

# ============================================================================
# STEP 1: Check Production Status
# ============================================================================
Write-Host "[1/3] Checking production server status..." -ForegroundColor Yellow

try {
    $prodStatus = ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "pm2 list | grep fathom-backend" 2>&1
    $isRunning = $prodStatus -match "online"

    if ($isRunning) {
        Write-Host '[WARN] Production backend is RUNNING' -ForegroundColor Yellow
        Write-Host "   This will cause conflicts if you enable bots locally!`n" -ForegroundColor Yellow
    } else {
        Write-Host '[OK] Production backend is stopped or not found' -ForegroundColor Green
        Write-Host ""
    }
} catch {
    Write-Host '[WARN] Could not check production status (continuing anyway)' -ForegroundColor Yellow
    Write-Host ""
    $isRunning = $false
}

# ============================================================================
# STEP 2: Collect Configuration
# ============================================================================
Write-Host "[2/3] Configure local services`n" -ForegroundColor Yellow

# ElizaOS (ALWAYS ENABLED - Required for chat)
Write-Host ""
Write-Host "ElizaOS: ENABLED (required for chat)" -ForegroundColor Green
$ENABLE_ELIZA = "true"

# Bots (speech/blockchain - Discord, Telegram, Farcaster) - ALL together
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "BOTS (Discord, Telegram, Farcaster)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Write-Host ">>> PROMPT: Enable ALL bots locally? (Discord, Telegram, Farcaster)" -ForegroundColor Yellow -BackgroundColor DarkBlue
Write-Host "  (This will allow bots to respond in Discord/Telegram/Farcaster)" -ForegroundColor Gray
Write-Host ""
[Console]::Out.Flush()
$enableBots = Read-Host "Answer (y/N)"
if ($enableBots) { Write-Host ">>> [ANSWER RECEIVED: $enableBots] <<<" -ForegroundColor Green } else { Write-Host ">>> [NO ANSWER] <<<" -ForegroundColor Yellow }
Write-Host ""

if ($enableBots -eq "y" -or $enableBots -eq "Y") {
    $ENABLE_DISCORD_BOT = "true"
    $ENABLE_TELEGRAM_BOT = "true"
    $ENABLE_FARCASTER_BOT = "true"
    Write-Host "  -> All bots: ENABLED" -ForegroundColor Green
} else {
    $ENABLE_DISCORD_BOT = "false"
    $ENABLE_TELEGRAM_BOT = "false"
    $ENABLE_FARCASTER_BOT = "false"
    Write-Host "  -> All bots: DISABLED" -ForegroundColor Gray
}
Write-Host ""

Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Automated Services
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "AUTOMATED SERVICES (Schedulers, Traders)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Automated Services - Paper Trading and Monitor (usually yes), others default no
Write-Host ">>> PROMPT: Enable Paper Trading and Fathom Monitor?" -ForegroundColor Yellow -BackgroundColor DarkBlue
Write-Host "  (Usually enabled for local development)" -ForegroundColor Gray
Write-Host ""
[Console]::Out.Flush()
$enableCoreServices = Read-Host "Answer (Y/n)"
if ($enableCoreServices) { Write-Host ">>> [ANSWER RECEIVED: $enableCoreServices] <<<" -ForegroundColor Green } else { Write-Host ">>> [NO ANSWER] <<<" -ForegroundColor Yellow }
Write-Host ""

$enableCoreValue = if ($enableCoreServices -eq "n" -or $enableCoreServices -eq "N") { "false" } else { "true" }

$ENABLE_PAPER_TRADING = $enableCoreValue
$ENABLE_FATHOM_MONITOR = $enableCoreValue

# Other services default to false (no prompt)
$ENABLE_STAKING_DISTRIBUTOR = "false"
$ENABLE_FEE_CLAIM_SCHEDULER = "false"
$ENABLE_MCAP_THRESHOLD = "false"
$ENABLE_FAUCET_REFILL = "false"

Write-Host ("  -> Paper Trading: $(if ($ENABLE_PAPER_TRADING -eq 'true') { 'ENABLED' } else { 'DISABLED' })") -ForegroundColor $(if ($ENABLE_PAPER_TRADING -eq 'true') { 'Green' } else { 'Gray' })
Write-Host ("  -> Fathom Monitor: $(if ($ENABLE_FATHOM_MONITOR -eq 'true') { 'ENABLED' } else { 'DISABLED' })") -ForegroundColor $(if ($ENABLE_FATHOM_MONITOR -eq 'true') { 'Green' } else { 'Gray' })
Write-Host "  -> Staking Distributor: DISABLED" -ForegroundColor Gray
Write-Host "  -> Fee Claim Scheduler: DISABLED" -ForegroundColor Gray
Write-Host "  -> MCAP Threshold: DISABLED" -ForegroundColor Gray
Write-Host "  -> Faucet Refill: DISABLED" -ForegroundColor Gray
Write-Host ""

Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ============================================================================
# STEP 3: Handle Production Conflicts
# ============================================================================
Write-Host "[3/3] Production conflict resolution`n" -ForegroundColor Yellow

$anyBotsEnabled = ($ENABLE_DISCORD_BOT -eq "true") -or `
                  ($ENABLE_TELEGRAM_BOT -eq "true") -or `
                  ($ENABLE_FARCASTER_BOT -eq "true")

if ($anyBotsEnabled -and $isRunning) {
    Write-Host '[WARN] You enabled bots locally AND production is running!' -ForegroundColor Yellow
    Write-Host "   This will cause conflicts (bots will respond twice).`n" -ForegroundColor Yellow

    Write-Host ">>> PROMPT: RECOMMENDED - Stop production bots to avoid conflicts" -ForegroundColor Yellow -BackgroundColor DarkBlue
    [Console]::Out.Flush()
    $stopProd = Read-Host "Stop production bots now? Answer (y/N)"
    if ($stopProd) { Write-Host ">>> [ANSWER RECEIVED: $stopProd] <<<" -ForegroundColor Green }
    Write-Host ""

    if ($stopProd -eq "y" -or $stopProd -eq "Y") {
        Write-Host '[SYNC] Disabling bots on production server...' -ForegroundColor Cyan

        $disableScript = @"
cd $REMOTE_PATH/backend
grep -v 'ENABLE_DISCORD_BOT\|ENABLE_TELEGRAM_BOT\|ENABLE_FARCASTER_BOT' .env.production > .env.temp || true
echo "ENABLE_DISCORD_BOT=false" >> .env.temp
echo "ENABLE_TELEGRAM_BOT=false" >> .env.temp
echo "ENABLE_FARCASTER_BOT=false" >> .env.temp
pm2 restart fathom-backend --update-env
"@

        ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} $disableScript

        if ($LASTEXITCODE -eq 0) {
            Write-Host '[OK] Production bots disabled' -ForegroundColor Green
        } else {
            Write-Host '[WARN] Failed to disable production bots (continuing anyway)' -ForegroundColor Yellow
        }
        Write-Host ""
    } else {
        Write-Host '[WARN] Production bots still active - conflicts may occur!' -ForegroundColor Yellow
        Write-Host ""
    }
} else {
    Write-Host '[OK] No action needed - bots configured safely' -ForegroundColor Green
    Write-Host ""
}

# ============================================================================
# Save Configuration
# ============================================================================
Write-Host "Saving configuration to $CONFIG_FILE..." -ForegroundColor Cyan

$configContent = @"
# Fathom Local Development Configuration
# Generated by dev-configure.ps1

NODE_ENV=development
ENABLE_ELIZA=$ENABLE_ELIZA
ENABLE_DISCORD_BOT=$ENABLE_DISCORD_BOT
ENABLE_TELEGRAM_BOT=$ENABLE_TELEGRAM_BOT
ENABLE_FARCASTER_BOT=$ENABLE_FARCASTER_BOT
ENABLE_STAKING_DISTRIBUTOR=$ENABLE_STAKING_DISTRIBUTOR
ENABLE_FEE_CLAIM_SCHEDULER=$ENABLE_FEE_CLAIM_SCHEDULER
ENABLE_PAPER_TRADING=$ENABLE_PAPER_TRADING
ENABLE_FATHOM_MONITOR=$ENABLE_FATHOM_MONITOR
ENABLE_MCAP_THRESHOLD=$ENABLE_MCAP_THRESHOLD
ENABLE_FAUCET_REFILL=$ENABLE_FAUCET_REFILL
"@

Set-Content -Path $CONFIG_FILE -Value $configContent

Write-Host ""
Write-Host "================================================================" -ForegroundColor Green
Write-Host ">>> CONFIGURATION COMPLETE!" -ForegroundColor Green
Write-Host ">>> Configuration saved to $CONFIG_FILE" -ForegroundColor Green
Write-Host "================================================================" -ForegroundColor Green
Write-Host ""
