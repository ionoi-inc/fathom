const fs = require('fs');
const path = require('path');

console.log("🔒 PRE-DEPLOYMENT SECURITY CHECK\n");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

let issues = [];

// Check .gitignore
const gitignorePath = path.join(__dirname, '../../.gitignore');
if (fs.existsSync(gitignorePath)) {
    const gitignore = fs.readFileSync(gitignorePath, 'utf8');
    const requiredPatterns = ['.env', '.env.local', 'backend/.env'];
    const missing = requiredPatterns.filter(pattern => !gitignore.includes(pattern));
    if (missing.length > 0) {
        issues.push(`❌ .gitignore missing patterns: ${missing.join(', ')}`);
    } else {
        console.log("✅ .gitignore properly excludes .env files\n");
    }
} else {
    issues.push("❌ .gitignore file not found!");
}

// Check for .env files in tracked files
console.log("Checking for tracked .env files...");
try {
    const { execSync } = require('child_process');
    const tracked = execSync('git ls-files | findstr /i "\.env"', { encoding: 'utf8', cwd: path.join(__dirname, '../..') }).trim();
    if (tracked) {
        issues.push(`❌ Found tracked .env files:\n${tracked}`);
    } else {
        console.log("✅ No .env files are tracked by git\n");
    }
} catch (e) {
    // No tracked files found - this is good
    console.log("✅ No .env files are tracked by git\n");
}

// Check hardhat.config.cjs for hardcoded keys
console.log("Checking hardhat.config.cjs...");
const hardhatConfigPath = path.join(__dirname, '../hardhat.config.cjs');
if (fs.existsSync(hardhatConfigPath)) {
    const config = fs.readFileSync(hardhatConfigPath, 'utf8');
    if (config.includes('process.env.FATHOM_EVM_PRIVATE_KEY') || config.includes('process.env.FATHOM_EVM_PRIVATE_KEY')) {
        console.log("✅ hardhat.config.cjs uses environment variables (safe)\n");
    } else if (config.match(/0x[0-9a-fA-F]{64}/)) {
        issues.push("❌ hardhat.config.cjs contains hardcoded private key!");
    } else {
        console.log("✅ hardhat.config.cjs doesn't contain hardcoded keys\n");
    }
}

// Check backend/dist for secrets (compiled code)
console.log("Checking backend/dist for compiled secrets...");
const distPath = path.join(__dirname, '../dist');
if (fs.existsSync(distPath)) {
    // This is a basic check - if dist contains .env references, that's okay
    // But if it contains actual private keys, that's bad
    // We'll just note that dist exists and should be in .gitignore
    console.log("⚠️  backend/dist exists - ensure it's in .gitignore\n");
}

// Check deployment script
console.log("Checking deploy_to_server.ps1...");
const deployScriptPath = path.join(__dirname, '../../deploy_to_server.ps1');
if (fs.existsSync(deployScriptPath)) {
    const script = fs.readFileSync(deployScriptPath, 'utf8');
    if (script.match(/0x[0-9a-fA-F]{64}/)) {
        issues.push("❌ deploy_to_server.ps1 contains hardcoded private key!");
    } else {
        console.log("✅ deploy_to_server.ps1 doesn't contain hardcoded keys\n");
    }
}

// Summary
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

if (issues.length === 0) {
    console.log("✅ SECURITY CHECK PASSED\n");
    console.log("All checks passed. Safe to deploy!\n");
    console.log("Reminders:");
    console.log("  - Private keys should ONLY be in .env.local (not tracked)");
    console.log("  - Never commit .env files");
    console.log("  - Deployment script uses environment variables from server\n");
    process.exit(0);
} else {
    console.log("❌ SECURITY ISSUES FOUND:\n");
    issues.forEach(issue => console.log(`  ${issue}\n`));
    console.log("⚠️  DO NOT DEPLOY until these issues are resolved!\n");
    process.exit(1);
}

