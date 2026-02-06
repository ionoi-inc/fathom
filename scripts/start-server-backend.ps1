# Script to start the server backend after local testing
# This restarts the PM2 processes on the server

$serverHost = "fathomtheabyss.xyz"
$sshUser = "root"

Write-Host "Starting server backend..." -ForegroundColor Cyan

ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} "pm2 start fathom-backend && echo '✅ Server backend started'"

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "✅ Server backend started successfully!" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "❌ Failed to start server backend" -ForegroundColor Red
}
