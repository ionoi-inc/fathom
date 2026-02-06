# Development script with bots enabled
# Usage: npm run dev:bots or .\scripts\dev-with-bots.ps1

$env:ENABLE_TELEGRAM_BOT = "true"
$env:ENABLE_DISCORD_BOT = "true"
$env:ENABLE_FARCASTER_BOT = "true"
$env:NODE_ENV = "development"

if (Test-Path dev-output.log) {
    Remove-Item dev-output.log -Force
}

Write-Host "Starting backend with bots ENABLED..." -ForegroundColor Green
ts-node src/index.ts 2>&1 | Tee-Object -FilePath dev-output.log
