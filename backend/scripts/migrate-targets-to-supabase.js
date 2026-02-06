"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const SupabaseService_1 = require("../src/services/SupabaseService");
const IdentityService_1 = require("../src/services/IdentityService");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
// Load environment variables
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../.env') });
const TARGETS_FILE = path_1.default.join(__dirname, '../data/targets.json');
async function migrateTargets() {
    console.log('\n🚀 Starting migration of copy trading targets to Supabase...\n');
    // Check if targets file exists
    if (!fs_1.default.existsSync(TARGETS_FILE)) {
        console.log('ℹ️  No targets.json file found. Nothing to migrate.\n');
        return;
    }
    // Initialize services
    let supabaseService;
    try {
        supabaseService = new SupabaseService_1.SupabaseService();
        console.log('✅ Supabase service initialized\n');
    }
    catch (e) {
        console.error('❌ Failed to initialize Supabase service:', e.message);
        console.error('   Make sure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are set in .env\n');
        process.exit(1);
    }
    // Read existing targets
    let targets;
    try {
        const data = fs_1.default.readFileSync(TARGETS_FILE, 'utf-8');
        targets = JSON.parse(data);
        console.log(`📋 Found ${targets.length} targets to migrate\n`);
    }
    catch (e) {
        console.error('❌ Failed to read targets.json:', e.message);
        process.exit(1);
    }
    if (targets.length === 0) {
        console.log('ℹ️  No targets to migrate.\n');
        return;
    }
    // Migrate each target
    let successCount = 0;
    let errorCount = 0;
    const errors = [];
    for (const target of targets) {
        const username = typeof target === 'string' ? target : target.toString();
        const fid = typeof target === 'number' ? target : undefined;
        try {
            // Try to resolve wallets for this target (optional - for completeness)
            let walletAddress;
            try {
                const wallets = await IdentityService_1.IdentityService.resolveFidToWallets(target);
                // Get first EVM wallet if available
                const evmWallet = wallets.find(w => w.startsWith('0x'));
                if (evmWallet) {
                    walletAddress = evmWallet;
                }
            }
            catch (e) {
                // Wallet resolution failed - that's ok, we can still save the username
                console.log(`   ⚠️  Could not resolve wallets for ${username}, saving without wallet`);
            }
            // Save to Supabase
            await supabaseService.saveUsernameTarget({
                username,
                fid,
                label: username,
                active: true,
                walletAddress,
                network: walletAddress?.startsWith('0x') ? 'base' : 'solana'
            });
            console.log(`   ✅ Migrated: ${username}${fid ? ` (FID: ${fid})` : ''}${walletAddress ? ` [${walletAddress.substring(0, 10)}...]` : ''}`);
            successCount++;
            // Small delay to avoid rate limiting
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        catch (e) {
            const errorMsg = e.message;
            console.error(`   ❌ Failed to migrate ${username}: ${errorMsg}`);
            errors.push({ target, error: errorMsg });
            errorCount++;
        }
    }
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log(`✅ Migration complete!`);
    console.log(`   Success: ${successCount}`);
    console.log(`   Errors: ${errorCount}`);
    if (errors.length > 0) {
        console.log('\n⚠️  Errors encountered:');
        errors.forEach(({ target, error }) => {
            console.log(`   - ${target}: ${error}`);
        });
    }
    // Create backup of original file
    const backupFile = `${TARGETS_FILE}.backup.${Date.now()}`;
    try {
        fs_1.default.copyFileSync(TARGETS_FILE, backupFile);
        console.log(`\n📦 Backup created: ${backupFile}`);
        console.log('   You can safely delete this after verifying the migration.\n');
    }
    catch (e) {
        console.warn(`\n⚠️  Could not create backup: ${e.message}\n`);
    }
}
// Run migration
migrateTargets().catch((e) => {
    console.error('\n❌ Migration failed:', e);
    process.exit(1);
});
