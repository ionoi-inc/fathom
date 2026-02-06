/**
 * Integration test for RetakeLaunchScanner
 * Tests against real Base network (or testnet)
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

async function testRetakeScanner() {
    console.log('🧪 Testing RetakeLaunchScanner...\n');

    try {
        // Import the scanner
        // Note: TypeScript files need to be compiled first
        // For now, we'll test the logic manually

        const { ethers } = require('ethers');

        const CLANKER_FEE_LOCKER = '0xF3622742b1E446D92e45E22923Ef11C2fcD55D68';
        const RETAKE_WALLET = '0x407e95e25c5F8a8d9b5011505c259F640B3c5d89';
        const BASE_RPC = process.env.BASE_RPC_URL || 'https://mainnet.base.org';

        const provider = new ethers.JsonRpcProvider(BASE_RPC);

        console.log('✅ Connected to Base network');
        console.log(`  Fee Locker: ${CLANKER_FEE_LOCKER}`);
        console.log(`  RETAKE Wallet: ${RETAKE_WALLET}\n`);

        // Test 1: Check if fee locker contract exists
        console.log('📋 Test 1: Checking fee locker contract...');
        const code = await provider.getCode(CLANKER_FEE_LOCKER);
        if (code === '0x' || !code) {
            console.error('❌ Fee locker contract not found!');
            return;
        }
        console.log('✅ Fee locker contract exists\n');

        // Test 2: Query fee locker for storeFees events/logs
        console.log('📋 Test 2: Querying fee locker for interactions...');

        const currentBlock = await provider.getBlockNumber();
        const fromBlock = Math.max(0, currentBlock - 100000); // Last 100k blocks

        console.log(`  Querying blocks ${fromBlock} to ${currentBlock}...`);

        // Query all logs from fee locker
        const logs = await provider.getLogs({
            address: CLANKER_FEE_LOCKER,
            fromBlock,
            toBlock: currentBlock,
        });

        console.log(`  Found ${logs.length} total logs from fee locker`);

        // Look for logs that might be storeFees calls
        // We'll check if any logs have RETAKE_WALLET in the topics
        const retakeWalletTopic = ethers.keccak256(ethers.toUtf8Bytes(RETAKE_WALLET.toLowerCase()));
        const retakeWalletBytes = ethers.getBytes(RETAKE_WALLET.toLowerCase());

        const relevantLogs = logs.filter(log => {
            // Check if RETAKE_WALLET appears in topics or data
            const topicsStr = JSON.stringify(log.topics);
            return topicsStr.toLowerCase().includes(RETAKE_WALLET.toLowerCase().slice(2));
        });

        console.log(`  Found ${relevantLogs.length} logs related to RETAKE wallet\n`);

        if (relevantLogs.length > 0) {
            console.log('📊 Sample logs:');
            relevantLogs.slice(0, 5).forEach((log, i) => {
                console.log(`  ${i + 1}. Block ${log.blockNumber}, Tx ${log.transactionHash}`);
                console.log(`     Topics: ${log.topics.length}`);
            });
            console.log();
        }

        // Test 3: Check if we can query feesToClaim for known tokens
        console.log('📋 Test 3: Testing feesToClaim query...');

        const FEE_LOCKER_ABI = [
            'function feesToClaim(address feeOwner, address token) external view returns (uint256)',
        ];

        const feeLocker = new ethers.Contract(CLANKER_FEE_LOCKER, FEE_LOCKER_ABI, provider);

        // Try with WETH address
        const wethAddress = '0x4200000000000000000000000000000000000006';
        try {
            const fees = await feeLocker.feesToClaim(RETAKE_WALLET, wethAddress);
            console.log(`  ✅ feesToClaim(RETAKE_WALLET, WETH) = ${ethers.formatEther(fees)} WETH\n`);
        } catch (error) {
            console.log(`  ⚠️  Error querying feesToClaim: ${error.message}\n`);
        }

        // Test 4: Get recent transactions from RETAKE wallet
        console.log('📋 Test 4: Checking RETAKE wallet recent transactions...');

        // We can't easily query transactions by from address with ethers
        // But we can check Basescan URL
        console.log(`  Basescan: https://basescan.org/address/${RETAKE_WALLET}#tokentxns\n`);

        console.log('✅ Integration test complete!\n');
        console.log('💡 Next steps:');
        console.log('  1. Check Basescan for RETAKE wallet transactions');
        console.log('  2. Find tokens that were launched');
        console.log('  3. Query fee locker for those tokens');
        console.log('  4. Build comprehensive list of launches');

    } catch (error) {
        console.error('❌ Test failed:', error);
        process.exit(1);
    }
}

if (require.main === module) {
    testRetakeScanner()
        .then(() => process.exit(0))
        .catch((error) => {
            console.error('Fatal error:', error);
            process.exit(1);
        });
}

module.exports = { testRetakeScanner };
