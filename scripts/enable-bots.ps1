# Script to re-enable Telegram and Discord bots on the server
# This uncomments the bot tokens in the .env file

$serverHost = "fathomtheabyss.xyz"
$sshUser = "root"

Write-Host "Connecting to server to re-enable Telegram and Discord bots..." -ForegroundColor Cyan

$remoteScript = '#!/bin/bash
set -e

# Try to find the backend directory
BACKEND_DIR=""
if [ -d "/root/drown_app/backend" ]; then
    BACKEND_DIR="/root/drown_app/backend"
elif [ -d "/root/Fathom/backend" ]; then
    BACKEND_DIR="/root/Fathom/backend"
elif [ -d "/home/root/Fathom/backend" ]; then
    BACKEND_DIR="/home/root/Fathom/backend"
elif [ -d "/var/www/fathom/backend" ]; then
    BACKEND_DIR="/var/www/fathom/backend"
else
    BACKEND_DIR=$(find /root /home /var/www -name ".env" -path "*/backend/.env" 2>/dev/null | xargs dirname | head -1)
fi

if [ -z "$BACKEND_DIR" ]; then
    echo "Error: Could not find backend directory"
    exit 1
fi

ENV_FILE="${BACKEND_DIR}/.env"

if [ ! -f "$ENV_FILE" ]; then
    echo "Error: .env file not found at $ENV_FILE"
    exit 1
fi

echo "Found .env file at: $ENV_FILE"

# Uncomment Discord and Telegram bot tokens
sed -i "s/^#DISCORD_BOT_TOKEN=/DISCORD_BOT_TOKEN=/" "$ENV_FILE"
sed -i "s/^#TELEGRAM_BOT_TOKEN=/TELEGRAM_BOT_TOKEN=/" "$ENV_FILE"

echo "Bot tokens uncommented in .env file"

# Check if service is running with PM2
if command -v pm2 &> /dev/null; then
    echo "Restarting PM2 process..."
    cd "$BACKEND_DIR"
    pm2 restart all || pm2 restart fathom || echo "PM2 restart attempted"
    echo "PM2 process restarted"
elif systemctl is-active --quiet fathom; then
    echo "Restarting systemd service..."
    systemctl restart fathom
    echo "Systemd service restarted"
else
    echo "Warning: Could not detect service manager. Please restart the service manually."
fi

echo ""
echo "✅ Bots re-enabled successfully!"'

ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} $remoteScript

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "✅ Successfully re-enabled Telegram and Discord bots on the server!" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "❌ Failed to connect or execute commands on server" -ForegroundColor Red
}
