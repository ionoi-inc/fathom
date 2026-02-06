# ===== CONFIG =====
$ServerUser = "root"
$ServerHost = "fathomtheabyss.xyz"
$RemoteDir  = "/var/www/fathom/backend"
$LocalEnv   = ".\.env"   # project root .env
# ==================

if (-not (Test-Path $LocalEnv)) {
    Write-Error "Local .env not found at project root."
    exit 1
}

Write-Host "Removing remote env files..."
ssh "$ServerUser@$ServerHost" "rm -f $RemoteDir/.env $RemoteDir/.env.local"

Write-Host "Uploading .env to server..."
scp $LocalEnv "$ServerUser@$ServerHost:$RemoteDir/.env"

Write-Host "Creating .env.local..."
ssh "$ServerUser@$ServerHost" "cp $RemoteDir/.env $RemoteDir/.env.local"

Write-Host "Env deployment complete."
