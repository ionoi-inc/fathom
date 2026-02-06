# Security Check Script for GitHub Repository
# Run this before pushing to GitHub

Write-Host "Security Check for GitHub Repository" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$issues = @()
$warnings = @()

# Check 1: Verify sensitive files are ignored
Write-Host "1. Checking .gitignore coverage..." -ForegroundColor Yellow
$sensitiveFiles = @(
    ".env",
    ".env.local",
    "backend/.env",
    "fathomNPMRECOVERY.txt",
    "pairs.txt",
    "backend/wallets",
    "*.key",
    "*.pem"
)

foreach ($file in $sensitiveFiles) {
    $result = git check-ignore "$file" 2>&1
    if ($LASTEXITCODE -ne 0) {
        $warnings += "WARNING: $file might not be properly ignored"
    } else {
        Write-Host "   OK: $file is ignored" -ForegroundColor Green
    }
}

# Check 2: Look for tracked sensitive files
Write-Host "`n2. Checking for tracked sensitive files..." -ForegroundColor Yellow
$tracked = git ls-files | Select-String -Pattern "\.env$|\.key$|\.pem$|wallets/|secret|fathomNPM|pairs\.txt"
if ($tracked) {
    $issues += "CRITICAL: Found tracked sensitive files:"
    $tracked | ForEach-Object { $issues += "   - $_" }
} else {
    Write-Host "   OK: No sensitive files are tracked" -ForegroundColor Green
}

# Check 3: Check for hardcoded API keys in source files
Write-Host "`n3. Scanning for hardcoded secrets in code..." -ForegroundColor Yellow
$sourceFiles = Get-ChildItem -Recurse -Include *.ts,*.tsx,*.js,*.jsx -Exclude node_modules,dist,build,.next | Select-Object -First 100
$foundSecrets = $false

foreach ($file in $sourceFiles) {
    $content = Get-Content $file.FullName -Raw -ErrorAction SilentlyContinue
    if ($content) {
        # Check for OpenAI keys (sk-...)
        if ($content -match "sk-[a-zA-Z0-9]{32}") {
            $issues += "CRITICAL: Potential OpenAI key in: $($file.FullName)"
            $foundSecrets = $true
        }
        # Check for Ethereum private keys (0x followed by 64 hex chars)
        if ($content -match "0x[a-fA-F0-9]{64}") {
            $issues += "CRITICAL: Potential private key in: $($file.FullName)"
            $foundSecrets = $true
        }
        # Check for Supabase secret keys
        if ($content -match "sb_secret_[a-zA-Z0-9]{20}") {
            $issues += "CRITICAL: Potential Supabase secret in: $($file.FullName)"
            $foundSecrets = $true
        }
    }
}

if (-not $foundSecrets) {
    Write-Host "   OK: No hardcoded secrets found in source files" -ForegroundColor Green
}

# Check 4: Verify .env.example exists (optional but recommended)
Write-Host "`n4. Checking for .env.example..." -ForegroundColor Yellow
if (Test-Path ".env.example") {
    Write-Host "   OK: .env.example exists" -ForegroundColor Green
} else {
    $warnings += "Consider creating .env.example with placeholder values"
}

# Summary
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "Security Check Summary" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

if ($issues.Count -eq 0 -and $warnings.Count -eq 0) {
    Write-Host "`nSUCCESS: All security checks passed! Safe to push to GitHub." -ForegroundColor Green
    exit 0
} else {
    if ($issues.Count -gt 0) {
        Write-Host "`nCRITICAL ISSUES FOUND:" -ForegroundColor Red
        $issues | ForEach-Object { Write-Host $_ -ForegroundColor Red }
        Write-Host "`nDO NOT PUSH until these are fixed!" -ForegroundColor Yellow
    }

    if ($warnings.Count -gt 0) {
        Write-Host "`nWARNINGS:" -ForegroundColor Yellow
        $warnings | ForEach-Object { Write-Host $_ -ForegroundColor Yellow }
    }

    exit 1
}
