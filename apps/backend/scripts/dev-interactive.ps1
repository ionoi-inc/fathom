# Interactive Development Script
# Allows you to choose which services to enable/disable locally
# Automatically disables production bots to prevent conflicts

$ErrorActionPreference = "Stop"

# Configuration
$serverHost = "fathomtheabyss.xyz"
$sshUser = "root"
$REMOTE_PATH = "/var/www/fathom"

Write-Host ""
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "     FATHOM BACKEND - INTERACTIVE DEVELOPMENT SETUP" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host ">>> PLEASE WAIT - Completing configuration before starting servers..." -ForegroundColor Yellow -BackgroundColor DarkBlue
Write-Host ">>> All prompts will appear below. Please answer them all." -ForegroundColor Yellow -BackgroundColor DarkBlue
Write-Host ""
Start-Sleep -Seconds 2  # Let initial Next.js output settle

# ============================================================================
# STEP 1: Check Production Status
# ============================================================================
Write-Host "[1/4] Checking production server status..." -ForegroundColor Yellow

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
}

# ============================================================================
# STEP 2: Choose Services to Enable/Disable
# ============================================================================
Write-Host "[2/4] Configure local services`n" -ForegroundColor Yellow

# ElizaOS (ALWAYS ENABLED - Required for chat)
Write-Host ""
Write-Host "ElizaOS: ENABLED (required for chat)" -ForegroundColor Green
$env:ENABLE_ELIZA = "true"

# Bots (speech/blockchain - Discord, Telegram, Farcaster)
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "BOTS (Discord, Telegram, Farcaster)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
$bots = @{
    "Discord Bot" = "ENABLE_DISCORD_BOT"
    "Telegram Bot" = "ENABLE_TELEGRAM_BOT"
    "Farcaster Bot" = "ENABLE_FARCASTER_BOT"
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Magenta
Write-Host ">>> PROMPT: Do you want to enable any bots locally?" -ForegroundColor Yellow -BackgroundColor DarkBlue
Write-Host "  (This will allow bots to respond in Discord/Telegram/Farcaster)" -ForegroundColor Gray
Write-Host "========================================" -ForegroundColor Magenta
Start-Sleep -Milliseconds 200  # Let output settle
[Console]::Out.Flush()
Write-Host ""
Write-Host ">>> [TYPE YOUR ANSWER BELOW] <<<" -ForegroundColor White -BackgroundColor Red
[Console]::Out.Flush()
$enableBots = Read-Host "Answer (y/N)"
if ($enableBots) { Write-Host ">>> [ANSWER RECEIVED: $enableBots] <<<" -ForegroundColor Green } else { Write-Host ">>> [NO ANSWER] <<<" -ForegroundColor Yellow }
Write-Host ""
Write-Host ""
if ($enableBots -eq "y" -or $enableBots -eq "Y") {
    foreach ($botName in $bots.Keys) {
        $envVar = $bots[$botName]
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Magenta
        Write-Host ">>> PROMPT: Enable ${botName}?" -ForegroundColor Yellow -BackgroundColor DarkBlue
        Write-Host "========================================" -ForegroundColor Magenta
        Start-Sleep -Milliseconds 200  # Let output settle
        [Console]::Out.Flush()
        Write-Host ""
        Write-Host ">>> [TYPE YOUR ANSWER BELOW] <<<" -ForegroundColor White -BackgroundColor Red
        $choice = Read-Host "  Answer (y/N)"
        Write-Host ">>> [ANSWER RECEIVED] <<<" -ForegroundColor Green
        Write-Host ""
        $value = if ($choice -eq "y" -or $choice -eq "Y") { "true" } else { "false" }
        Set-Item -Path "env:$envVar" -Value $value

        if ($value -eq "true") {
            Write-Host ("    -> ${botName}: ENABLED") -ForegroundColor Green
        } else {
            Write-Host ("    -> ${botName}: DISABLED") -ForegroundColor Gray
        }
        Write-Host ""
    }
} else {
    foreach ($envVar in $bots.Values) {
        Set-Item -Path "env:$envVar" -Value "false"
    }
    Write-Host "  -> All bots: DISABLED" -ForegroundColor Gray
    Write-Host ""
}
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Automated Services (schedulers, traders, etc.)
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "AUTOMATED SERVICES (Schedulers, Traders)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
$services = @{
    "Staking Distributor" = "ENABLE_STAKING_DISTRIBUTOR"
    "Fee Claim Scheduler" = "ENABLE_FEE_CLAIM_SCHEDULER"
    "Paper Trading" = "ENABLE_PAPER_TRADING"
    "Fathom Monitor" = "ENABLE_FATHOM_MONITOR"
    "MCAP Threshold" = "ENABLE_MCAP_THRESHOLD"
    "Faucet Refill" = "ENABLE_FAUCET_REFILL"
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Magenta
Write-Host ">>> PROMPT: Do you want to enable any automated services locally?" -ForegroundColor Yellow -BackgroundColor DarkBlue
Write-Host "  (Staking, Fee Claims, Trading, Monitors, etc.)" -ForegroundColor Gray
Write-Host "========================================" -ForegroundColor Magenta
Start-Sleep -Milliseconds 200  # Let output settle
[Console]::Out.Flush()
Write-Host ""
Write-Host ">>> [TYPE YOUR ANSWER BELOW] <<<" -ForegroundColor White -BackgroundColor Red
$enableServices = Read-Host "  Answer (y/N)"
Write-Host ">>> [ANSWER RECEIVED] <<<" -ForegroundColor Green
Write-Host ""
Write-Host ""
if ($enableServices -eq "y" -or $enableServices -eq "Y") {
    foreach ($serviceName in $services.Keys) {
        $envVar = $services[$serviceName]
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Magenta
        Write-Host ">>> PROMPT: Enable ${serviceName}?" -ForegroundColor Yellow -BackgroundColor DarkBlue
        Write-Host "========================================" -ForegroundColor Magenta
        Start-Sleep -Milliseconds 200  # Let output settle
        [Console]::Out.Flush()
        Write-Host ""
        Write-Host ">>> [TYPE YOUR ANSWER BELOW] <<<" -ForegroundColor White -BackgroundColor Red
        $choice = Read-Host "  Answer (y/N)"
        Write-Host ">>> [ANSWER RECEIVED] <<<" -ForegroundColor Green
        Write-Host ""
        $value = if ($choice -eq "y" -or $choice -eq "Y") { "true" } else { "false" }
        Set-Item -Path "env:$envVar" -Value $value

        if ($value -eq "true") {
            Write-Host ("    -> ${serviceName}: ENABLED") -ForegroundColor Green
        } else {
            Write-Host ("    -> ${serviceName}: DISABLED") -ForegroundColor Gray
        }
        Write-Host ""
    }
} else {
    foreach ($envVar in $services.Values) {
        Set-Item -Path "env:$envVar" -Value "false"
    }
    Write-Host "  -> All automated services: DISABLED" -ForegroundColor Gray
    Write-Host ""
}
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ============================================================================
# STEP 3: Manage Production Bots
# ============================================================================
Write-Host "[3/4] Production bot management`n" -ForegroundColor Yellow

$anyBotsEnabled = ($env:ENABLE_DISCORD_BOT -eq "true") -or `
                  ($env:ENABLE_TELEGRAM_BOT -eq "true") -or `
                  ($env:ENABLE_FARCASTER_BOT -eq "true")

if ($anyBotsEnabled -and $isRunning) {
    Write-Host '[WARN] You enabled bots locally AND production is running!' -ForegroundColor Yellow
    Write-Host "   This will cause conflicts (bots will respond twice).`n" -ForegroundColor Yellow

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Magenta
    Write-Host ">>> PROMPT: RECOMMENDED - Stop production bots to avoid conflicts" -ForegroundColor Yellow -BackgroundColor DarkBlue
    Write-Host "========================================" -ForegroundColor Magenta
    Start-Sleep -Milliseconds 200  # Let output settle
    [Console]::Out.Flush()
    Write-Host ""
    Write-Host ">>> [TYPE YOUR ANSWER BELOW] <<<" -ForegroundColor White -BackgroundColor Red
    $stopProd = Read-Host "  Answer (y/N)"
    Write-Host ">>> [ANSWER RECEIVED] <<<" -ForegroundColor Green
    Write-Host ""

    if ($stopProd -eq "y" -or $stopProd -eq "Y") {
        Write-Host ""
        Write-Host '[SYNC] Disabling bots on production server...' -ForegroundColor Cyan

        # Create a script to temporarily disable bots on production
        $disableScript = @"
cd $REMOTE_PATH/backend
# Create .env.temp with bots disabled
grep -v 'ENABLE_DISCORD_BOT\|ENABLE_TELEGRAM_BOT\|ENABLE_FARCASTER_BOT' .env.production > .env.temp || true
echo "ENABLE_DISCORD_BOT=false" >> .env.temp
echo "ENABLE_TELEGRAM_BOT=false" >> .env.temp
echo "ENABLE_FARCASTER_BOT=false" >> .env.temp
# Restart with bots disabled
pm2 restart fathom-backend --update-env
"@

        ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} $disableScript

        if ($LASTEXITCODE -eq 0) {
            Write-Host '[OK] Production bots disabled (will restart with bots off)' -ForegroundColor Green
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
# STEP 4: Start Local Development Server
# ============================================================================
Write-Host "[4/4] Starting local development server...`n" -ForegroundColor Yellow

# Set NODE_ENV
$env:NODE_ENV = "development"

# Set defaults for any not configured
if (-not $env:ENABLE_DISCORD_BOT) { $env:ENABLE_DISCORD_BOT = "false" }
if (-not $env:ENABLE_TELEGRAM_BOT) { $env:ENABLE_TELEGRAM_BOT = "false" }
if (-not $env:ENABLE_FARCASTER_BOT) { $env:ENABLE_FARCASTER_BOT = "false" }
if (-not $env:ENABLE_STAKING_DISTRIBUTOR) { $env:ENABLE_STAKING_DISTRIBUTOR = "false" }
if (-not $env:ENABLE_FEE_CLAIM_SCHEDULER) { $env:ENABLE_FEE_CLAIM_SCHEDULER = "false" }
if (-not $env:ENABLE_PAPER_TRADING) { $env:ENABLE_PAPER_TRADING = "false" }
if (-not $env:ENABLE_FATHOM_MONITOR) { $env:ENABLE_FATHOM_MONITOR = "false" }
if (-not $env:ENABLE_MCAP_THRESHOLD) { $env:ENABLE_MCAP_THRESHOLD = "false" }
if (-not $env:ENABLE_FAUCET_REFILL) { $env:ENABLE_FAUCET_REFILL = "false" }

# Summary
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "                  CONFIGURATION SUMMARY" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host ""

$discordStatus = if ($env:ENABLE_DISCORD_BOT -eq 'true') { '[OK] ENABLED' } else { '[X] DISABLED' }
$telegramStatus = if ($env:ENABLE_TELEGRAM_BOT -eq 'true') { '[OK] ENABLED' } else { '[X] DISABLED' }
$farcasterStatus = if ($env:ENABLE_FARCASTER_BOT -eq 'true') { '[OK] ENABLED' } else { '[X] DISABLED' }

Write-Host 'ElizaOS:     [OK] ENABLED' -ForegroundColor Green
Write-Host "Discord:     $discordStatus"
Write-Host "Telegram:    $telegramStatus"
Write-Host "Farcaster:   $farcasterStatus"
Write-Host ""
Write-Host 'Automated Services: All disabled (use interactive menu to enable)'

# Clean log
if (Test-Path dev-output.log) {
    Remove-Item dev-output.log -Force
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host ">>> CONFIGURATION COMPLETE!" -ForegroundColor Green
Write-Host ">>> STARTING BACKEND SERVER NOW..." -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Backend will start in 2 seconds..." -ForegroundColor Cyan
Start-Sleep -Seconds 2
Write-Host ""

# Start the server
ts-node src/index.ts 2>&1 | Tee-Object -FilePath dev-output.log
