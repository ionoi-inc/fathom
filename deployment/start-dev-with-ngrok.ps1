# PowerShell script to start local dev server, ngrok, and update server config
# This automates the process of:
# 1. Starting Next.js dev server
# 2. Starting ngrok tunnel
# 3. Updating server nginx config with ngrok URL

$serverHost = "fathomtheabyss.xyz"
$sshUser = "root"
$localPort = 3000  # Next.js default port

Write-Host "Starting Fathom development environment with ngrok proxy..." -ForegroundColor Cyan
Write-Host ""

# Check if ngrok is installed
$ngrokInstalled = Get-Command ngrok -ErrorAction SilentlyContinue
if (-not $ngrokInstalled) {
    Write-Host "Error: ngrok is not installed or not in PATH" -ForegroundColor Red
    Write-Host "Install ngrok: choco install ngrok" -ForegroundColor Yellow
    Write-Host "Or download from: https://ngrok.com/download" -ForegroundColor Yellow
    exit 1
}

# Check if port is already in use
$portInUse = Get-NetTCPConnection -LocalPort $localPort -ErrorAction SilentlyContinue
if ($portInUse) {
    Write-Host "Warning: Port $localPort is already in use" -ForegroundColor Yellow
    Write-Host "Make sure Next.js dev server is not already running" -ForegroundColor Yellow
}

Write-Host "[1/4] Starting Next.js dev server in background..." -ForegroundColor Cyan
$devServer = Start-Process -FilePath "npm" -ArgumentList "run", "dev" -PassThru -NoNewWindow
Start-Sleep -Seconds 5

if ($devServer.HasExited) {
    Write-Host "Error: Dev server failed to start" -ForegroundColor Red
    exit 1
}

Write-Host "[2/4] Starting ngrok tunnel..." -ForegroundColor Cyan

# Start ngrok in background and capture output
$ngrokProcess = Start-Process -FilePath "ngrok" -ArgumentList "http", $localPort -PassThru -WindowStyle Hidden

# Wait for ngrok to start and get the URL
Start-Sleep -Seconds 3

# Try to get ngrok URL from API
$maxRetries = 10
$retryCount = 0
$ngrokUrl = $null

while ($retryCount -lt $maxRetries -and -not $ngrokUrl) {
    Start-Sleep -Seconds 2
    try {
        $tunnels = Invoke-RestMethod -Uri "http://localhost:4040/api/tunnels" -ErrorAction SilentlyContinue
        if ($tunnels.tunnels -and $tunnels.tunnels.Count -gt 0) {
            $ngrokUrl = $tunnels.tunnels[0].public_url
            if ($ngrokUrl -notlike "https://*") {
                # Prefer HTTPS, try to find HTTPS tunnel
                $httpsTunnel = $tunnels.tunnels | Where-Object { $_.public_url -like "https://*" }
                if ($httpsTunnel) {
                    $ngrokUrl = $httpsTunnel.public_url
                }
            }
        }
    } catch {
        # API not ready yet, continue waiting
    }
    $retryCount++
}

if (-not $ngrokUrl) {
    Write-Host "Error: Could not get ngrok URL. Check ngrok is running:" -ForegroundColor Red
    Write-Host "  Visit http://localhost:4040 to see ngrok dashboard" -ForegroundColor Yellow
    Stop-Process -Id $devServer.Id -Force -ErrorAction SilentlyContinue
    Stop-Process -Id $ngrokProcess.Id -Force -ErrorAction SilentlyContinue
    exit 1
}

Write-Host "Ngrok URL: $ngrokUrl" -ForegroundColor Green

Write-Host "[3/4] Updating server nginx configuration..." -ForegroundColor Cyan

# Try to connect to server and update config
$updateScript = "/usr/local/bin/update_ngrok_url.sh `"$ngrokUrl`""
$result = ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${serverHost} $updateScript 2>&1

if ($LASTEXITCODE -ne 0) {
    # Try alternative hosts
    $altHosts = @("bronkle.xyz", "bushleague.xyz")
    foreach ($altHost in $altHosts) {
        Write-Host "Trying root@${altHost}..." -ForegroundColor Yellow
        $result = ssh -o BatchMode=yes -o StrictHostKeyChecking=no ${sshUser}@${altHost} $updateScript 2>&1
        if ($LASTEXITCODE -eq 0) {
            $serverHost = $altHost
            break
        }
    }
}

if ($LASTEXITCODE -ne 0) {
    Write-Host "Warning: Could not update server config automatically" -ForegroundColor Yellow
    Write-Host "Please run manually:" -ForegroundColor Yellow
    Write-Host "  ssh root@${serverHost} '$updateScript'" -ForegroundColor Yellow
} else {
    Write-Host "Server configuration updated successfully!" -ForegroundColor Green
}

Write-Host ""
Write-Host "[4/4] Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "Development environment is running:" -ForegroundColor Cyan
Write-Host "  Local: http://localhost:$localPort" -ForegroundColor White
Write-Host "  Ngrok: $ngrokUrl" -ForegroundColor White
Write-Host "  Public: http://fathomtheabyss.xyz" -ForegroundColor White
Write-Host ""
Write-Host "Press Ctrl+C to stop all processes" -ForegroundColor Yellow
Write-Host ""

# Keep script running and handle cleanup on exit
try {
    # Wait for user interrupt
    while ($true) {
        Start-Sleep -Seconds 1
        if ($devServer.HasExited) {
            Write-Host "Dev server stopped" -ForegroundColor Yellow
            break
        }
    }
} finally {
    Write-Host ""
    Write-Host "Cleaning up..." -ForegroundColor Cyan
    Stop-Process -Id $devServer.Id -Force -ErrorAction SilentlyContinue
    Stop-Process -Id $ngrokProcess.Id -Force -ErrorAction SilentlyContinue
    Write-Host "Stopped dev server and ngrok" -ForegroundColor Green
}

