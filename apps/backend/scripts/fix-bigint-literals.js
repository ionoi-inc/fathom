const fs = require('fs');
const path = require('path');

// Files to fix based on grep results
const filesToFix = [
    'src/services/BaseMonitoringService.ts',
    'src/services/evm/EVMExecutionService.ts',
    'src/services/FaucetRefillService.ts',
    'src/services/FeeClaimBurner.ts',
    'src/services/MarketCapService.ts',
    'src/services/ParimutuelService.ts',
    'src/services/retake-scanner/RetakeLaunchScanner.ts',
    'src/services/StakerTrackingService.ts',
    'src/services/StakingFeeDistributor.ts',
    'src/services/TelegramService.ts',
    'src/services/evm/BaseMonitoringService.ts'
];

function fixBigIntLiterals(content) {
    // Replace BigInt literals with BigInt() constructor
    // Match patterns like 0n, 1n, 10n, 100n, 128n, etc.
    return content.replace(/(\d+)n\b/g, 'BigInt($1)');
}

filesToFix.forEach(file => {
    const fullPath = path.join(__dirname, '..', file);

    if (!fs.existsSync(fullPath)) {
        console.log(`Skipping ${file} (not found)`);
        return;
    }

    try {
        const content = fs.readFileSync(fullPath, 'utf8');
        const fixed = fixBigIntLiterals(content);

        if (content !== fixed) {
            fs.writeFileSync(fullPath, fixed, 'utf8');
            console.log(`✅ Fixed ${file}`);
        } else {
            console.log(`⏭️  ${file} (no changes needed)`);
        }
    } catch (error) {
        console.error(`❌ Error fixing ${file}:`, error.message);
    }
});

console.log('\n✅ BigInt literal fix complete!');
