# PowerShell script to set up fathomtheabyss.xyz on the server
# This script:
# 1. Copies nginx config to server
# 2. Enables the site
# 3. Tests and reloads nginx
# 4. Sets up SSL certificate (optional, commented out)

$serverHost = "fathomtheabyss.xyz"
$sshUser = "root"

Write-Host "[1/4] Copying nginx configuration to server..." -ForegroundColor Cyan

# Copy the nginx config file
scp -o BatchMode=yes -o StrictHostKeyChecking=no deployment/fathomtheabyss_xyz.conf ${sshUser}@${serverHost}:/etc/nginx/sites-available/fathomtheabyss_xyz

if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: Failed to copy nginx config. Trying alternative host..." -ForegroundColor Red
    # Try alternative hosts
    $altHosts = @("bronkle.xyz", "bushleague.xyz")
    foreach ($altHost in $altHosts) {
        Write-Host "Trying root@${altHost}..." -ForegroundColor Yellow
        scp -o BatchMode=yes -o StrictHostKeyChecking=no deployment/fathomtheabyss_xyz.conf ${sshUser}@${altHost}:/etc/nginx/sites-available/fathomtheabyss_xyz
        if ($LASTEXITCODE -eq 0) {
            $serverHost = $altHost
            Write-Host "Successfully connected via ${altHost}" -ForegroundColor Green
            break
        }
    }
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Error: Could not connect to server" -ForegroundColor Red
        exit 1
    }
}

Write-Host "[2/4] Copying update script to server..." -ForegroundColor Cyan
scp -o BatchMode=yes -o StrictHostKeyChecking=no deployment/update_ngrok_url.sh ${sshUser}@${serverHost}:/usr/local/bin/update_ngrok_url.sh

Write-Host "[3/4] Setting up nginx site on server..." -ForegroundColor Cyan

$remoteScript = @"
#!/bin/bash
set -e

# Make update script executable
chmod +x /usr/local/bin/update_ngrok_url.sh

# Create symlink to enable site
if [ ! -L /etc/nginx/sites-enabled/fathomtheabyss_xyz ]; then
    ln -s /etc/nginx/sites-available/fathomtheabyss_xyz /etc/nginx/sites-enabled/fathomtheabyss_xyz
    echo "Site enabled"
else
    echo "Site already enabled"
fi

# Test nginx configuration
if nginx -t; then
    echo "Nginx configuration is valid"
    systemctl reload nginx
    echo "Nginx reloaded successfully"
else
    echo "Error: Nginx configuration test failed"
    exit 1
fi

echo "Setup complete! Note: You need to update the ngrok URL using:"
echo "  /usr/local/bin/update_ngrok_url.sh <your-ngrok-url>"
"@

ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} $remoteScript

if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: Failed to set up nginx site" -ForegroundColor Red
    exit 1
}

Write-Host "[4/4] Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Make sure DNS is pointing fathomtheabyss.xyz to your server IP"
Write-Host "2. Start ngrok locally: ngrok http 3000"
Write-Host "3. Update ngrok URL on server: ssh root@${serverHost} '/usr/local/bin/update_ngrok_url.sh <your-ngrok-url>'"
Write-Host "4. (Optional) Set up SSL: ssh root@${serverHost} 'certbot --nginx -d fathomtheabyss.xyz -d www.fathomtheabyss.xyz'"
Write-Host ""
Write-Host "Or use the local start-dev-with-ngrok.ps1 script to automate steps 2-3"

