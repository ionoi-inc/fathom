$ErrorActionPreference = "Stop"

<#
.SYNOPSIS
    Fathom Production Deployment Script (Smart Change Detection)

.DESCRIPTION
    PORT MAPPING (Production) - CRITICAL: These ports MUST NOT conflict with other services!

    ┌─────────────────────────────────────────────────────────────────┐
    │ PORT ASSIGNMENTS                                                │
    ├─────────────────────────────────────────────────────────────────┤
    │ Frontend (Next.js):  5100  → https://fathomtheabyss.xyz        │
    │ Backend (Express):   5101  → wss://fathomtheabyss.xyz/socket   │
    │ Docs (Next.js /docs): 5100 → Served through frontend           │
    │                                                                 │
    │ RESERVED PORTS (do not use for other services on this server): │
    │ - 5100: FATHOM Frontend (ACTIVE)                               │
    │ - 5101: FATHOM Backend (ACTIVE)                                │
    │ - 5102: FATHOM Docs (Reserved - currently served via 5100)     │
    └─────────────────────────────────────────────────────────────────┘

    INFRASTRUCTURE NOTES:
    - Nginx handles SSL and proxies '/socket' to the backend at port 5101.
    - BACKEND_URL must be set for the frontend to communicate with the API.
    - PORT must be set for the backend to listen on the correct internal port.
    - SSH scripts strip carriage returns (`\r`) to ensure compatibility with Linux.
    - Docs are part of the main Next.js app, served through frontend on 5100.

    SMART DEPLOYMENT:
    - Detects changed files using git
    - Only builds what has changed (frontend/backend)
    - Supports --force flag for full deployment
    - Quick backend-only mode for hotfixes

    PORT CONFLICT PREVENTION:
    - Before deploying, check: netstat -tlnp | grep -E ':(5100|5101|5102)'
    - If ports are in use by other services, change ports here and update nginx config.
#>

$SERVER_USER = "root"
$SERVER_HOST = "fathomtheabyss.xyz"
$REMOTE_PATH = "/var/www/fathom"

# PORT CONFIGURATION - DO NOT CHANGE WITHOUT UPDATING NGINX CONFIG
$FRONTEND_PORT = 5100
$BACKEND_PORT = 5101
$DOCS_PORT = 5102  # Reserved for docs (currently served through frontend on 5100)

# Parse arguments
$FORCE = $args -contains '--force' -or $args -contains '-f'
$QUICK_BACKEND = $args -contains '--quick-backend' -or $args -contains '-qb'
$REF = if ($args.Count -gt 0 -and $args[0] -notmatch '^-') { $args[0] } else { "origin/main" }

Write-Host "STARTING FATHOM SMART DEPLOYMENT" -ForegroundColor Cyan

# ============================================================================
# CHANGE DETECTION
# ============================================================================
if (-not $FORCE -and -not $QUICK_BACKEND) {
    Write-Host "`nDetecting changes..." -ForegroundColor Cyan

    $NEEDS_FRONTEND_BUILD = $false
    $NEEDS_BACKEND_BUILD = $false
    $NEEDS_FULL_DEPLOY = $false
    $changedFiles = @()

    # Check if we're in a git repo
    try {
        $gitStatus = git status --porcelain 2>&1
        $hasUncommitted = $gitStatus -match '\S'

        # Get changed files since last deployment (or since REF)
        $committedChanges = git diff --name-only $REF HEAD 2>&1 | Where-Object { $_ -match '\S' }
        if ($hasUncommitted) {
            $unstagedFiles = git diff --name-only 2>&1 | Where-Object { $_ -match '\S' }
            $stagedFiles = git diff --cached --name-only 2>&1 | Where-Object { $_ -match '\S' }
            $changedFiles = ($committedChanges + $unstagedFiles + $stagedFiles) | Select-Object -Unique
        } else {
            $changedFiles = $committedChanges
        }

        if ($changedFiles.Count -eq 0) {
            Write-Host "No changes detected since $REF" -ForegroundColor Green
            Write-Host "Use --force or -f to force full deployment" -ForegroundColor Gray
            exit 0
        }

        Write-Host "Changed files detected: $($changedFiles.Count)" -ForegroundColor Yellow

        # Determine what needs to be built
        $frontendPatterns = @('^src/', '^public/', '^next\.config', '^package\.json$', '^package-lock\.json$', '^\.next/', '^postcss\.config', '^tsconfig\.json$', '^eslint\.config')
        $backendPatterns = @('^backend/src/', '^backend/package\.json$', '^backend/package-lock\.json$', '^backend/tsconfig\.json$')
        $configPatterns = @('^backend/characters/', '^\.env', '^backend/\.env')
        $dependencyPatterns = @('package.*\.json$', 'package-lock\.json$')

        # Build regex patterns
        $frontendPattern = $frontendPatterns -join '|'
        $backendPattern = $backendPatterns -join '|'
        $configPattern = $configPatterns -join '|'
        $dependencyPattern = $dependencyPatterns -join '|'

        foreach ($file in $changedFiles) {
            # Frontend changes
            if ($file -match $frontendPattern) {
                $NEEDS_FRONTEND_BUILD = $true
                Write-Host "  -> Frontend: $file" -ForegroundColor Cyan
            }

            # Backend changes
            if ($file -match $backendPattern) {
                $NEEDS_BACKEND_BUILD = $true
                Write-Host "  -> Backend: $file" -ForegroundColor Magenta
            }

            # Config changes that require full deploy
            if ($file -match $configPattern) {
                $NEEDS_FULL_DEPLOY = $true
                Write-Host "  -> Config: $file" -ForegroundColor Yellow
            }

            # Dependency changes require full deploy
            if ($file -match $dependencyPattern) {
                $NEEDS_FULL_DEPLOY = $true
                Write-Host "  -> Dependencies: $file" -ForegroundColor Yellow
            }
        }

        # If package files changed, need full deploy
        if ($changedFiles -match 'package.*\.json$|package-lock\.json$') {
            $NEEDS_FULL_DEPLOY = $true
        }
    } catch {
        Write-Host "WARNING: Not a git repo or git not available - performing full build" -ForegroundColor Yellow
        $NEEDS_FRONTEND_BUILD = $true
        $NEEDS_BACKEND_BUILD = $true
        $NEEDS_FULL_DEPLOY = $true
    }

    # Summary
    Write-Host "`nBuild Plan:" -ForegroundColor Cyan
    Write-Host "  Frontend Build: $(if ($NEEDS_FRONTEND_BUILD) { '[YES]' } else { '[SKIP]' })" -ForegroundColor $(if ($NEEDS_FRONTEND_BUILD) { 'Green' } else { 'Gray' })
    Write-Host "  Backend Build:  $(if ($NEEDS_BACKEND_BUILD) { '[YES]' } else { '[SKIP]' })" -ForegroundColor $(if ($NEEDS_BACKEND_BUILD) { 'Green' } else { 'Gray' })
    Write-Host "  Full Deploy:    $(if ($NEEDS_FULL_DEPLOY) { '[YES]' } else { '[PARTIAL]' })" -ForegroundColor $(if ($NEEDS_FULL_DEPLOY) { 'Green' } else { 'Yellow' })
} else {
    if ($FORCE) {
        Write-Host "`nForce mode: Building everything" -ForegroundColor Yellow
    }
    if ($QUICK_BACKEND) {
        Write-Host "`nQuick backend-only mode" -ForegroundColor Cyan
    }
    $NEEDS_FRONTEND_BUILD = $FORCE
    $NEEDS_BACKEND_BUILD = $true
    $NEEDS_FULL_DEPLOY = $FORCE
}

# ============================================================================
# QUICK BACKEND-ONLY DEPLOY
# ============================================================================
if ($QUICK_BACKEND -and -not $NEEDS_FRONTEND_BUILD) {
    Write-Host "`n[1/3] Building Backend..." -ForegroundColor Yellow
    cd backend
    npm run build
    cd ..
    if ($LASTEXITCODE -ne 0) { Write-Error "Backend Build Failed"; exit 1 }

    Write-Host "`n[2/3] Deploying Backend Files..." -ForegroundColor Yellow
    $backendFiles = Get-ChildItem -Path "backend/dist" -Recurse -File | Where-Object { $_.LastWriteTime -gt (Get-Date).AddMinutes(-5) }
    foreach ($file in $backendFiles) {
        $relativePath = $file.FullName.Replace((Get-Location).Path + "\", "").Replace("\", "/")
        $remotePath = "$REMOTE_PATH/$relativePath"
        Write-Host "  -> $relativePath" -ForegroundColor Gray
        scp -o StrictHostKeyChecking=no $file.FullName "$SERVER_USER@${SERVER_HOST}:$remotePath" 2>&1 | Out-Null
    }

    Write-Host "`n[3/3] Restarting Backend..." -ForegroundColor Yellow
    ssh -o StrictHostKeyChecking=no "$SERVER_USER@$SERVER_HOST" "pm2 restart fathom-backend"

    Write-Host "`nQUICK DEPLOYMENT COMPLETE" -ForegroundColor Green
    exit 0
}

# ============================================================================
# FULL DEPLOYMENT
# ============================================================================

# 1. Build Frontend (conditional)
if ($NEEDS_FRONTEND_BUILD) {
    Write-Host "`n[1/6] Building Frontend..." -ForegroundColor Yellow
    # Clean caches before building
    Remove-Item -Path .next -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -Path node_modules/.cache -Recurse -Force -ErrorAction SilentlyContinue
    # Force Production WS Endpoint for the build
    $env:NEXT_PUBLIC_WS_ENDPOINT = "wss://fathomtheabyss.xyz/socket"
    # Build directly with npx to avoid npm script PATH issues
    npx --yes next build
    # Reset it (optional, but good practice if running locally)
    $env:NEXT_PUBLIC_WS_ENDPOINT = "ws://localhost:3001"
    if ($LASTEXITCODE -ne 0) { Write-Error "Frontend Build Failed"; exit 1 }
} else {
    Write-Host "`n[1/6] Skipping Frontend Build (no changes)" -ForegroundColor Gray
}

# 2. Build Backend (conditional)
if ($NEEDS_BACKEND_BUILD) {
    Write-Host "`n[2/6] Building Backend..." -ForegroundColor Yellow
    cd backend
    npm run build
    cd ..
    if ($LASTEXITCODE -ne 0) { Write-Error "Backend Build Failed"; exit 1 }
} else {
    Write-Host "`n[2/6] Skipping Backend Build (no changes)" -ForegroundColor Gray
}

# 3. Stage Production Artifacts (White-list approach to avoid 2GB bundles)
Write-Host "`n[3/6] Staging Production Artifacts..." -ForegroundColor Yellow
if (Test-Path "_deploy_stage") { Remove-Item "_deploy_stage" -Recurse -Force }
New-Item -ItemType Directory -Force -Path "_deploy_stage" | Out-Null
New-Item -ItemType Directory -Force -Path "_deploy_stage/.next" | Out-Null
New-Item -ItemType Directory -Force -Path "_deploy_stage/backend" | Out-Null

# Copy Frontend Build Artifacts (only if built)
if ($NEEDS_FRONTEND_BUILD -or $NEEDS_FULL_DEPLOY) {
    Copy-Item ".next/server" -Destination "_deploy_stage/.next" -Recurse -ErrorAction SilentlyContinue
    Copy-Item ".next/static" -Destination "_deploy_stage/.next" -Recurse -ErrorAction SilentlyContinue
    Copy-Item ".next/*.json" -Destination "_deploy_stage/.next" -ErrorAction SilentlyContinue
    if (Test-Path ".next/BUILD_ID") { Copy-Item ".next/BUILD_ID" -Destination "_deploy_stage/.next" }

    # Copy Source Code (needed for server components, MDX, and dynamic routes)
    Copy-Item "src" -Destination "_deploy_stage" -Recurse
    Copy-Item "public" -Destination "_deploy_stage" -Recurse
    Copy-Item "package.json" -Destination "_deploy_stage"
    Copy-Item "package-lock.json" -Destination "_deploy_stage"
    Copy-Item "next.config.ts" -Destination "_deploy_stage"
}

# Copy Backend Artifacts (only if built)
if ($NEEDS_BACKEND_BUILD -or $NEEDS_FULL_DEPLOY) {
    Copy-Item "backend/dist" -Destination "_deploy_stage/backend" -Recurse
    Copy-Item "backend/package.json" -Destination "_deploy_stage/backend"
    Copy-Item "backend/package-lock.json" -Destination "_deploy_stage/backend"
    # Copy Characters (Critical for Eliza Runtime)
    Copy-Item "backend/characters" -Destination "_deploy_stage" -Recurse
}

# 4. Archive from Stage
Write-Host "`n[4/6] Archiving Staged Files..." -ForegroundColor Yellow
cd _deploy_stage
tar -czf ../bundle.tar.gz .
cd ..
Remove-Item "_deploy_stage" -Recurse -Force
if ($LASTEXITCODE -ne 0) { Write-Error "Archiving Failed"; exit 1 }

# Check size
$bundleSize = (Get-Item bundle.tar.gz).Length / 1MB
Write-Host "Bundle Size: $([math]::Round($bundleSize, 2)) MB" -ForegroundColor Cyan

# 5. Upload
Write-Host "`n[5/6] Uploading to $SERVER_HOST..." -ForegroundColor Yellow
scp -o StrictHostKeyChecking=no bundle.tar.gz "$SERVER_USER@${SERVER_HOST}:$REMOTE_PATH/"
if ($LASTEXITCODE -ne 0) { Write-Error "Upload Failed"; exit 1 }

# 6. Remote Install & Restart
Write-Host "`n[6/6] Installing `& Restarting Remote Services..." -ForegroundColor Yellow
Write-Host "Port Configuration: Frontend=$FRONTEND_PORT, Backend=$BACKEND_PORT, Docs (reserved)=$DOCS_PORT" -ForegroundColor Cyan
$scriptTemplate = @'
cd REMOTE_PATH_PLACEHOLDER
rm -rf .next node_modules/.cache
tar -xzf bundle.tar.gz
rm bundle.tar.gz

echo "Installing Frontend Dependencies..."
# Note: next-mdx is in dependencies (not devDependencies) because next.config.ts needs it at runtime
npm install --production --force

# Create symlink for hashed module name if it exists (Turbopack cache issue workaround)
if [ -d "node_modules/next-mdx-remote" ] && [ ! -d "node_modules/next-mdx-remote-74d20b057e5fe4e1" ]; then
    ln -s next-mdx-remote node_modules/next-mdx-remote-74d20b057e5fe4e1 || true
fi

echo "Installing Backend Dependencies..."
cd backend
npm install --production --force
cd ..

echo "Cleaning up existing processes..."
pm2 delete fathom-web --silent || true
pm2 delete fathom-backend --silent || true
# Force kill lingering port listeners
fuser -k FRONTEND_PORT_PLACEHOLDER/tcp --silent || true
fuser -k BACKEND_PORT_PLACEHOLDER/tcp --silent || true
sleep 2

echo "Starting Services..."
echo "PORT CONFIG: Frontend=FRONTEND_PORT_PLACEHOLDER, Backend=BACKEND_PORT_PLACEHOLDER, Docs reserved=DOCS_PORT_PLACEHOLDER"
# Start Backend first
export PORT=BACKEND_PORT_PLACEHOLDER
pm2 start backend/dist/index.js --name fathom-backend --update-env

# Start Frontend
# NOTE: Docs are served through the frontend at /docs route - no separate service
# Port DOCS_PORT_PLACEHOLDER is reserved for docs if they need to be separated in future
export BACKEND_URL="http://localhost:BACKEND_PORT_PLACEHOLDER"
pm2 start npm --name fathom-web --update-env -- start -- -p FRONTEND_PORT_PLACEHOLDER

pm2 save
echo "Services started. Ports: Frontend=FRONTEND_PORT_PLACEHOLDER, Backend=BACKEND_PORT_PLACEHOLDER"
'@
# Replace placeholders with actual values
$script = $scriptTemplate -replace 'REMOTE_PATH_PLACEHOLDER', $REMOTE_PATH -replace 'FRONTEND_PORT_PLACEHOLDER', $FRONTEND_PORT -replace 'BACKEND_PORT_PLACEHOLDER', $BACKEND_PORT -replace 'DOCS_PORT_PLACEHOLDER', $DOCS_PORT
# Strip \r from script to avoid errors on Linux
$script = $script.Replace("`r", "")
ssh -o StrictHostKeyChecking=no "$SERVER_USER@$SERVER_HOST" $script

Write-Host "`nDEPLOYMENT COMPLETE" -ForegroundColor Green
Write-Host "Verify at https://${SERVER_HOST}"
