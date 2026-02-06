# Interactive Production Management Script
# Remotely manage production services without running dev locally

$ErrorActionPreference = "Stop"

# Configuration
$serverHost = "fathomtheabyss.xyz"
$sshUser = "root"
$REMOTE_PATH = "/var/www/fathom"

Write-Host "`n╔══════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║         FATHOM PRODUCTION - REMOTE MANAGEMENT               ║" -ForegroundColor Cyan
Write-Host "╚══════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

# ============================================================================
# Helper Functions
# ============================================================================
function Get-ProductionStatus {
    Write-Host "Checking production status..." -ForegroundColor Yellow
    try {
        $status = ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "pm2 list fathom-backend --no-color" 2>&1
        return $status
    } catch {
        Write-Host "❌ Failed to connect to production server" -ForegroundColor Red
        return $null
    }
}

function Update-EnvironmentVariable {
    param($varName, $value)

    $script = @"
cd $REMOTE_PATH/backend
# Update .env.production file
if grep -q '^$varName=' .env.production 2>/dev/null; then
    sed -i "s|^$varName=.*|$varName=$value|" .env.production
else
    echo "$varName=$value" >> .env.production
fi
echo "✅ Updated $varName=$value"
"@

    ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} $script
    return $LASTEXITCODE -eq 0
}

function Restart-Backend {
    Write-Host "`n🔄 Restarting backend..." -ForegroundColor Yellow
    ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "pm2 restart fathom-backend --update-env"
    return $LASTEXITCODE -eq 0
}

function Show-CurrentConfig {
    Write-Host "`n📋 Current Production Configuration:`n" -ForegroundColor Cyan
    $script = @"
cd $REMOTE_PATH/backend
echo "=== BOTS ==="
grep -E 'ENABLE_(DISCORD|TELEGRAM|FARCASTER)_BOT=' .env.production 2>/dev/null || echo "Not configured"
echo ""
echo "=== AUTOMATED SERVICES ==="
grep -E 'ENABLE_(STAKING|FEE|PAPER|MONITOR|MCAP|FAUCET)' .env.production 2>/dev/null || echo "Not configured"
echo ""
echo "=== ELIZA ==="
grep 'ENABLE_ELIZA=' .env.production 2>/dev/null || echo "Not configured"
"@

    ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} $script
}

# ============================================================================
# Main Menu
# ============================================================================
while ($true) {
    Write-Host "`n╔══════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
    Write-Host "║                    MAIN MENU                                 ║" -ForegroundColor Cyan
    Write-Host "╚══════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

    Write-Host "1. View current configuration"
    Write-Host "2. Manage BOTS (Discord, Telegram, Farcaster)"
    Write-Host "3. Manage AUTOMATED SERVICES (Schedulers, Traders, etc.)"
    Write-Host "4. Toggle ElizaOS"
    Write-Host "5. Restart backend (apply changes)"
    Write-Host "6. View backend status/logs"
    Write-Host "7. Stop backend"
    Write-Host "8. Start backend"
    Write-Host "0. Exit`n"

    $choice = Read-Host "Select option"

    switch ($choice) {
        "1" {
            Show-CurrentConfig
        }

        "2" {
            Write-Host "`n┌─ BOT MANAGEMENT ──────────────────────────────────────┐" -ForegroundColor Cyan

            $bots = @{
                "1" = @{Name = "Discord Bot"; Var = "ENABLE_DISCORD_BOT"}
                "2" = @{Name = "Telegram Bot"; Var = "ENABLE_TELEGRAM_BOT"}
                "3" = @{Name = "Farcaster Bot"; Var = "ENABLE_FARCASTER_BOT"}
            }

            Write-Host "Select bot to toggle:" -ForegroundColor Yellow
            foreach ($key in $bots.Keys | Sort-Object) {
                Write-Host "  $key. $($bots[$key].Name)"
            }
            Write-Host "  4. Toggle ALL bots"
            Write-Host "  0. Back`n"

            $botChoice = Read-Host "Choice"

            if ($botChoice -eq "0") { break }

            if ($botChoice -eq "4") {
                $allChoice = Read-Host "Enable all bots? (y/N)"
                $allValue = if ($allChoice -eq "y" -or $allChoice -eq "Y") { "true" } else { "false" }

                foreach ($bot in $bots.Values) {
                    Update-EnvironmentVariable -varName $bot.Var -value $allValue
                }
            } elseif ($bots.ContainsKey($botChoice)) {
                $bot = $bots[$botChoice]
                $current = ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "cd $REMOTE_PATH/backend && grep '^$($bot.Var)=' .env.production 2>/dev/null | cut -d'=' -f2" 2>&1
                $newValue = if ($current -match "true") { "false" } else { "true" }

                Write-Host "`nToggling $($bot.Name) to: $newValue" -ForegroundColor Yellow
                Update-EnvironmentVariable -varName $bot.Var -value $newValue
            }

            Write-Host "└──────────────────────────────────────────────────────────┘`n" -ForegroundColor Cyan
        }

        "3" {
            Write-Host "`n┌─ AUTOMATED SERVICES MANAGEMENT ───────────────────────┐" -ForegroundColor Cyan

            $services = @{
                "1" = @{Name = "Staking Distributor"; Var = "ENABLE_STAKING_DISTRIBUTOR"}
                "2" = @{Name = "Fee Claim Scheduler"; Var = "ENABLE_FEE_CLAIM_SCHEDULER"}
                "3" = @{Name = "Paper Trading"; Var = "ENABLE_PAPER_TRADING"}
                "4" = @{Name = "Fathom Monitor"; Var = "ENABLE_FATHOM_MONITOR"}
                "5" = @{Name = "MCAP Threshold"; Var = "ENABLE_MCAP_THRESHOLD"}
                "6" = @{Name = "Faucet Refill"; Var = "ENABLE_FAUCET_REFILL"}
            }

            Write-Host "Select service to toggle:" -ForegroundColor Yellow
            foreach ($key in $services.Keys | Sort-Object) {
                Write-Host "  $key. $($services[$key].Name)"
            }
            Write-Host "  7. Toggle ALL services"
            Write-Host "  0. Back`n"

            $serviceChoice = Read-Host "Choice"

            if ($serviceChoice -eq "0") { break }

            if ($serviceChoice -eq "7") {
                $allChoice = Read-Host "Enable all services? (y/N)"
                $allValue = if ($allChoice -eq "y" -or $allChoice -eq "Y") { "true" } else { "false" }

                foreach ($service in $services.Values) {
                    Update-EnvironmentVariable -varName $service.Var -value $allValue
                }
            } elseif ($services.ContainsKey($serviceChoice)) {
                $service = $services[$serviceChoice]
                $current = ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "cd $REMOTE_PATH/backend && grep '^$($service.Var)=' .env.production 2>/dev/null | cut -d'=' -f2" 2>&1
                $newValue = if ($current -match "true") { "false" } else { "true" }

                Write-Host "`nToggling $($service.Name) to: $newValue" -ForegroundColor Yellow
                Update-EnvironmentVariable -varName $service.Var -value $newValue
            }

            Write-Host "└──────────────────────────────────────────────────────────┘`n" -ForegroundColor Cyan
        }

        "4" {
            Write-Host "`nToggle ElizaOS..." -ForegroundColor Yellow
            $current = ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "cd $REMOTE_PATH/backend && grep '^ENABLE_ELIZA=' .env.production 2>/dev/null | cut -d'=' -f2" 2>&1
            $newValue = if ($current -match "true") { "false" } else { "true" }

            $confirm = Read-Host "Set ENABLE_ELIZA to $newValue? (y/N)"
            if ($confirm -eq "y" -or $confirm -eq "Y") {
                Update-EnvironmentVariable -varName "ENABLE_ELIZA" -value $newValue
            }
        }

        "5" {
            $confirm = Read-Host "`nRestart backend now? (y/N)"
            if ($confirm -eq "y" -or $confirm -eq "Y") {
                if (Restart-Backend) {
                    Write-Host "✅ Backend restarted successfully" -ForegroundColor Green
                } else {
                    Write-Host "❌ Failed to restart backend" -ForegroundColor Red
                }
            }
        }

        "6" {
            Write-Host "`n📊 Backend Status:`n" -ForegroundColor Cyan
            Get-ProductionStatus

            $logs = Read-Host "`nView recent logs? (y/N)"
            if ($logs -eq "y" -or $logs -eq "Y") {
                $lines = Read-Host "Number of lines (default: 50)"
                if (-not $lines) { $lines = 50 }
                ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "pm2 logs fathom-backend --lines $lines --nostream"
            }
        }

        "7" {
            $confirm = Read-Host "`n⚠️  Stop production backend? (y/N)"
            if ($confirm -eq "y" -or $confirm -eq "Y") {
                ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "pm2 stop fathom-backend"
                if ($LASTEXITCODE -eq 0) {
                    Write-Host "✅ Backend stopped" -ForegroundColor Green
                } else {
                    Write-Host "❌ Failed to stop backend" -ForegroundColor Red
                }
            }
        }

        "8" {
            $confirm = Read-Host "`nStart production backend? (y/N)"
            if ($confirm -eq "y" -or $confirm -eq "Y") {
                ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "pm2 start fathom-backend"
                if ($LASTEXITCODE -eq 0) {
                    Write-Host "✅ Backend started" -ForegroundColor Green
                } else {
                    Write-Host "❌ Failed to start backend" -ForegroundColor Red
                }
            }
        }

        "0" {
            Write-Host "`n👋 Exiting...`n" -ForegroundColor Cyan
            exit 0
        }

        default {
            Write-Host "`n❌ Invalid option`n" -ForegroundColor Red
        }
    }
}
