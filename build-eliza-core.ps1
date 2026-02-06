# Build ElizaOS Core from Source
# This builds the core package from source code instead of using the broken npm bundle

Write-Host "🔨 Building ElizaOS Core from source..." -ForegroundColor Cyan

# Check if Bun is installed
if (-not (Get-Command bun -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Bun is not installed!" -ForegroundColor Red
    Write-Host "Install Bun from: https://bun.sh" -ForegroundColor Yellow
    Write-Host "Or use: powershell -c `"irm bun.sh/install.ps1 | iex`"" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ Bun found: $(bun --version)" -ForegroundColor Green

# Navigate to ElizaOS source
$elizaPath = "research/eliza"
if (-not (Test-Path $elizaPath)) {
    Write-Host "❌ ElizaOS source not found at: $elizaPath" -ForegroundColor Red
    exit 1
}

Set-Location $elizaPath

# Install dependencies if needed
if (-not (Test-Path "node_modules")) {
    Write-Host "📦 Installing dependencies..." -ForegroundColor Cyan
    bun install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Failed to install dependencies" -ForegroundColor Red
        exit 1
    }
}

# Build core package
Write-Host "🔨 Building core package..." -ForegroundColor Cyan
bun run build:core

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to build core package" -ForegroundColor Red
    exit 1
}

# Check if build succeeded
if (Test-Path "packages/core/dist/node/index.node.js") {
    Write-Host "✅ Core package built successfully!" -ForegroundColor Green
    Write-Host "📦 Output: packages/core/dist/" -ForegroundColor Cyan
} else {
    Write-Host "❌ Build output not found" -ForegroundColor Red
    exit 1
}

# Return to original directory
Set-Location ../..

Write-Host "`n✅ Done! Now install in backend:" -ForegroundColor Green
Write-Host "   cd backend" -ForegroundColor Cyan
Write-Host "   npm install" -ForegroundColor Cyan
Write-Host "`nThis will link the built @elizaos/core package." -ForegroundColor Yellow
