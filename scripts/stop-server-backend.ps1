# Script to stop the server backend to allow local testing
# This stops the PM2 processes on the server so local bots can connect

$serverHost = "fathomtheabyss.xyz"
$sshUser = "root"

Write-Host "Stopping server backend to allow local bot connections..." -ForegroundColor Cyan

ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "pm2 stop fathom-backend && echo '✅ Server backend stopped'"

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "✅ Server backend stopped successfully!" -ForegroundColor Green
    Write-Host "You can now run the bots locally." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "To restart the server backend later, run:" -ForegroundColor Yellow
    Write-Host "  ssh ${sshUser}@${serverHost} 'pm2 start fathom-backend'"
} else {
    Write-Host ""
    Write-Host "❌ Failed to stop server backend" -ForegroundColor Red
}
