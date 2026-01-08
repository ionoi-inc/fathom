$ErrorActionPreference = "Stop"

<#
.SYNOPSIS
    Fathom Production Deployment Script (Architecture-First)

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

Write-Host "🌊 STARTING FATHOM 'POWER BUILD' DEPLOYMENT 🌊" -ForegroundColor Cyan

# 1. Build Frontend
Write-Host "`n[1/5] Building Frontend..." -ForegroundColor Yellow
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

# 2. Build Backend
Write-Host "`n[2/5] Building Backend..." -ForegroundColor Yellow
cd backend
npm run build
cd ..
if ($LASTEXITCODE -ne 0) { Write-Error "Backend Build Failed"; exit 1 }

# 3. Stage Production Artifacts (White-list approach to avoid 2GB bundles)
Write-Host "`n[3/5] Staging Production Artifacts..." -ForegroundColor Yellow
if (Test-Path "_deploy_stage") { Remove-Item "_deploy_stage" -Recurse -Force }
New-Item -ItemType Directory -Force -Path "_deploy_stage" | Out-Null
New-Item -ItemType Directory -Force -Path "_deploy_stage/.next" | Out-Null
New-Item -ItemType Directory -Force -Path "_deploy_stage/backend" | Out-Null

# Copy Frontend Build Artifacts (Explicitly only what is needed)
Copy-Item ".next/server" -Destination "_deploy_stage/.next" -Recurse
Copy-Item ".next/static" -Destination "_deploy_stage/.next" -Recurse
Copy-Item ".next/*.json" -Destination "_deploy_stage/.next"
if (Test-Path ".next/BUILD_ID") { Copy-Item ".next/BUILD_ID" -Destination "_deploy_stage/.next" }

# Copy Source Code (needed for server components, MDX, and dynamic routes)
Copy-Item "src" -Destination "_deploy_stage" -Recurse

# Copy Public Assets & Configs
Copy-Item "public" -Destination "_deploy_stage" -Recurse
Copy-Item "package.json" -Destination "_deploy_stage"
Copy-Item "package-lock.json" -Destination "_deploy_stage"
Copy-Item "next.config.ts" -Destination "_deploy_stage"

# Copy Backend Artifacts
Copy-Item "backend/dist" -Destination "_deploy_stage/backend" -Recurse
Copy-Item "backend/package.json" -Destination "_deploy_stage/backend"
Copy-Item "backend/package-lock.json" -Destination "_deploy_stage/backend"

# 4. Archive from Stage
Write-Host "`n[4/5] Archiving Staged Files..." -ForegroundColor Yellow
cd _deploy_stage
tar -czf ../deploy_bundle.tar.gz .
cd ..
Remove-Item "_deploy_stage" -Recurse -Force
if ($LASTEXITCODE -ne 0) { Write-Error "Archiving Failed"; exit 1 }

# Check size
$bundleSize = (Get-Item deploy_bundle.tar.gz).Length / 1MB
Write-Host "Bundle Size: $("known" -f $bundleSize) MB" -ForegroundColor Cyan

# 5. Upload
Write-Host "`n[5/5] Uploading to $SERVER_HOST..." -ForegroundColor Yellow
scp -o StrictHostKeyChecking=no deploy_bundle.tar.gz "$SERVER_USER@${SERVER_HOST}:$REMOTE_PATH/"
if ($LASTEXITCODE -ne 0) { Write-Error "Upload Failed"; exit 1 }

# 6. Remote Install & Restart
Write-Host "`n[6/6] Installing & Restarting Remote Services..." -ForegroundColor Yellow
Write-Host "Port Configuration: Frontend=$FRONTEND_PORT, Backend=$BACKEND_PORT, Docs (reserved)=$DOCS_PORT" -ForegroundColor Cyan
$script = @"
    cd $REMOTE_PATH
    rm -rf .next node_modules/.cache
    tar -xzf deploy_bundle.tar.gz
    rm deploy_bundle.tar.gz

    echo 'Installing Frontend Dependencies...'
    # Note: @next/mdx is in dependencies (not devDependencies) because next.config.ts needs it at runtime
    npm install --production --force

    # Create symlink for hashed module name if it exists (Turbopack cache issue workaround)
    if [ -d "node_modules/next-mdx-remote" ] && [ ! -d "node_modules/next-mdx-remote-74d20b057e5fe4e1" ]; then
        ln -s next-mdx-remote node_modules/next-mdx-remote-74d20b057e5fe4e1 || true
    fi

    echo 'Installing Backend Dependencies...'
    cd backend
    npm install --production --force
    cd ..

    echo 'Cleaning up existing processes...'
    pm2 delete 'fathom-web' --silent || true
    pm2 delete 'fathom-backend' --silent || true
    # Force kill lingering port listeners (FRONTEND: $FRONTEND_PORT, BACKEND: $BACKEND_PORT)
    fuser -k $FRONTEND_PORT/tcp --silent || true
    fuser -k $BACKEND_PORT/tcp --silent || true
    sleep 2

    echo 'Starting Services...'
    echo 'PORT CONFIG: Frontend=$FRONTEND_PORT, Backend=$BACKEND_PORT, Docs (reserved)=$DOCS_PORT'
    # Start Backend first (PORT: $BACKEND_PORT)
    export PORT=$BACKEND_PORT
    pm2 start backend/dist/index.js --name 'fathom-backend' --update-env

    # Start Frontend (PORT: $FRONTEND_PORT)
    # NOTE: Docs are served through the frontend at /docs route (no separate service)
    # Port $DOCS_PORT (5102) is reserved for docs if they need to be separated in future
    export BACKEND_URL='http://localhost:$BACKEND_PORT'
    pm2 start npm --name 'fathom-web' --update-env -- start -- -p $FRONTEND_PORT

    pm2 save
    echo 'Services started. Ports: Frontend=$FRONTEND_PORT, Backend=$BACKEND_PORT'
"@
# Strip \r from script to avoid errors on Linux
$script = $script.Replace("`r", "")
ssh -o StrictHostKeyChecking=no "$SERVER_USER@$SERVER_HOST" $script

Write-Host "`n✅ DEPLOYMENT COMPLETE" -ForegroundColor Green
Write-Host "Verify at https://$SERVER_HOST"
