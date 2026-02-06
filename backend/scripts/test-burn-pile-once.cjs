const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local") });

/**
 * Test Burn Pile System - Single Execution
 *
 * This script:
 * 1. Checks current state (balances, burn pile file)
 * 2. Triggers ONE claimAndBurn() cycle
 * 3. Checks results (burn pile file, transactions)
 * 4. Interprets what happened
 */

const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";
const FATHOM_WALLET = process.env.FATHOM_EVM_ADDRESS || "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
const STAKING_CONTRACT = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const BURN_PILE_FILE = path.join(process.cwd(), 'data', 'burn-pile.json');

const WETH_ABI = [
    "function balanceOf(address account) external view returns (uint256)"
];

async function checkBurnPileFile() {
    if (!fs.existsSync(BURN_PILE_FILE)) {
        return { exists: false, amount: '0', lastUpdated: null };
    }

    try {
        const data = JSON.parse(fs.readFileSync(BURN_PILE_FILE, 'utf-8'));
        return {
            exists: true,
            amount: data.amount || '0',
            lastUpdated: data.lastUpdated || null
        };
    } catch (error) {
        return { exists: true, error: error.message, amount: '0', lastUpdated: null };
    }
}

async function getBalances(provider, weth) {
    const retakeBalance = await weth.balanceOf(RETAKE_WALLET);
    const fathomBalance = await weth.balanceOf(FATHOM_WALLET);
    const stakingBalance = await weth.balanceOf(STAKING_CONTRACT);

    return {
        retake: ethers.formatEther(retakeBalance),
        fathom: ethers.formatEther(fathomBalance),
        staking: ethers.formatEther(stakingBalance)
    };
}

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🧪 BURN PILE TEST - SINGLE EXECUTION");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const alchemyKey = process.env.ALCHEMY_API_KEY;
    if (!alchemyKey) {
        console.error("❌ ERROR: ALCHEMY_API_KEY not set!");
        process.exit(1);
    }
    const rpcUrl = `https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`;
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const weth = new ethers.Contract(WETH_ADDRESS, WETH_ABI, provider);

    // ============================================
    // STEP 1: CHECK INITIAL STATE
    // ============================================
    console.log("📊 STEP 1: INITIAL STATE\n");

    const initialBalances = await getBalances(provider, weth);
    const initialBurnPile = await checkBurnPileFile();

    console.log("💰 WETH Balances:");
    console.log(`   RETAKE Wallet: ${initialBalances.retake} WETH`);
    console.log(`   Fathom Wallet: ${initialBalances.fathom} WETH`);
    console.log(`   Staking Contract: ${initialBalances.staking} WETH\n`);

    console.log("📁 Burn Pile File:");
    if (initialBurnPile.exists) {
        console.log(`   File exists: YES`);
        console.log(`   Amount: ${initialBurnPile.amount} wei (${ethers.formatEther(initialBurnPile.amount || '0')} WETH)`);
        if (initialBurnPile.lastUpdated) {
            const date = new Date(initialBurnPile.lastUpdated);
            console.log(`   Last Updated: ${date.toISOString()}`);
        }
    } else {
        console.log(`   File exists: NO (will be created on first use)`);
    }
    console.log("");

    // ============================================
    // STEP 2: TRIGGER CLAIM/BURN
    // ============================================
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🚀 STEP 2: TRIGGERING CLAIM/BURN CYCLE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    console.log("⚠️  This will execute on MAINNET with real money!");
    console.log("⚠️  Press Ctrl+C within 5 seconds to cancel...\n");

    await new Promise(resolve => setTimeout(resolve, 5000));

    console.log("✅ Proceeding with test execution...\n");

    // Import FeeClaimBurner
    // Note: This requires the backend to be built or we need to use ts-node
    // For now, let's check if we can call the API endpoint instead
    console.log("📝 Note: To trigger claimAndBurn(), use one of these methods:");
    console.log("   1. POST to http://localhost:5101/api/fees/claim (if backend running)");
    console.log("   2. Or run: cd backend && npm run dev (then call API)");
    console.log("   3. Or use FeeClaimBurner directly via ts-node\n");

    console.log("💡 For this test, checking if backend is running...");

    // Try to call the API endpoint
    let apiSuccess = false;
    try {
        const fetch = (await import('node-fetch')).default;
        console.log("📡 Attempting to call backend API...");
        const response = await fetch('http://localhost:5101/api/fees/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            timeout: 5000
        });

        if (response.ok) {
            const result = await response.json();
            console.log("✅ API call successful!");
            console.log(JSON.stringify(result, null, 2));
            apiSuccess = true;
        } else {
            const error = await response.text();
            console.log(`❌ API call failed: ${error}`);
        }
    } catch (error) {
        console.log(`⚠️  Cannot connect to backend API: ${error.message}`);
        console.log("   (Backend may not be running - will check results after delay)\n");
    }

    if (!apiSuccess) {
        console.log("💡 To trigger manually:");
        console.log("   1. Start backend: cd backend && npm run dev");
        console.log("   2. POST to: http://localhost:5101/api/fees/claim");
        console.log("   3. Or use: curl -X POST http://localhost:5101/api/fees/claim\n");
        console.log("⏳ Waiting 15 seconds for manual trigger or backend to process...");
        await new Promise(resolve => setTimeout(resolve, 15000));
    } else {
        // Wait a bit for transactions to confirm
        console.log("\n⏳ Waiting 10 seconds for blockchain transactions to confirm...");
        await new Promise(resolve => setTimeout(resolve, 10000));
    }

    // ============================================
    // STEP 3: CHECK RESULTS
    // ============================================
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 STEP 3: RESULTS AFTER EXECUTION");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const finalBalances = await getBalances(provider, weth);
    const finalBurnPile = await checkBurnPileFile();

    console.log("💰 WETH Balances (After):");
    console.log(`   RETAKE Wallet: ${finalBalances.retake} WETH (was: ${initialBalances.retake})`);
    console.log(`   Fathom Wallet: ${finalBalances.fathom} WETH (was: ${initialBalances.fathom})`);
    console.log(`   Staking Contract: ${finalBalances.staking} WETH (was: ${initialBalances.staking})\n`);

    console.log("📁 Burn Pile File (After):");
    if (finalBurnPile.exists) {
        console.log(`   File exists: YES`);
        console.log(`   Amount: ${finalBurnPile.amount} wei (${ethers.formatEther(finalBurnPile.amount || '0')} WETH)`);
        if (finalBurnPile.lastUpdated) {
            const date = new Date(finalBurnPile.lastUpdated);
            console.log(`   Last Updated: ${date.toISOString()}`);
        }
    } else {
        console.log(`   File exists: NO`);
    }
    console.log("");

    // ============================================
    // STEP 4: INTERPRET RESULTS
    // ============================================
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 STEP 4: INTERPRETATION");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const initialPileAmount = BigInt(initialBurnPile.amount || '0');
    const finalPileAmount = BigInt(finalBurnPile.amount || '0');
    const pileChange = finalPileAmount - initialPileAmount;

    const retakeChange = parseFloat(finalBalances.retake) - parseFloat(initialBalances.retake);
    const fathomChange = parseFloat(finalBalances.fathom) - parseFloat(initialBalances.fathom);
    const stakingChange = parseFloat(finalBalances.staking) - parseFloat(initialBalances.staking);

    console.log("📈 Changes Detected:\n");

    if (pileChange !== 0n) {
        console.log(`   ✅ Burn Pile: ${pileChange > 0n ? '+' : ''}${ethers.formatEther(pileChange)} WETH`);
        if (pileChange > 0n) {
            console.log(`      → Amount was ADDED to burn pile`);
        } else {
            console.log(`      → Amount was REMOVED from burn pile (likely processed)`);
        }
    } else {
        console.log(`   ⚪ Burn Pile: No change (${ethers.formatEther(finalPileAmount)} WETH)`);
    }

    if (Math.abs(retakeChange) > 0.000001) {
        console.log(`   ${retakeChange > 0 ? '✅' : '📉'} RETAKE Wallet: ${retakeChange > 0 ? '+' : ''}${retakeChange.toFixed(6)} WETH`);
    } else {
        console.log(`   ⚪ RETAKE Wallet: No significant change`);
    }

    if (Math.abs(fathomChange) > 0.000001) {
        console.log(`   ${fathomChange > 0 ? '✅' : '📉'} Fathom Wallet: ${fathomChange > 0 ? '+' : ''}${fathomChange.toFixed(6)} WETH`);
    } else {
        console.log(`   ⚪ Fathom Wallet: No significant change`);
    }

    if (Math.abs(stakingChange) > 0.000001) {
        console.log(`   ${stakingChange > 0 ? '✅' : '📉'} Staking Contract: ${stakingChange > 0 ? '+' : ''}${stakingChange.toFixed(6)} WETH`);
    } else {
        console.log(`   ⚪ Staking Contract: No significant change`);
    }

    console.log("\n🔍 Analysis:\n");

    // Analyze what happened
    if (pileChange > 0n) {
        const pileWETH = parseFloat(ethers.formatEther(pileChange));
        const pileUSD = pileWETH * 3000; // Approximate ETH price
        console.log(`   1. ✅ Burn pile INCREASED by ${pileWETH.toFixed(6)} WETH (~$${pileUSD.toFixed(2)})`);
        console.log(`      → This means WETH was allocated to burn pile (MCAP thresholds met)`);

        if (finalPileAmount >= ethers.parseEther('0.001')) {
            console.log(`   2. ⚠️  Burn pile is ABOVE threshold (0.001 WETH)`);
            console.log(`      → Next execution should trigger swap/burn`);
        } else {
            const pileUSDValue = parseFloat(ethers.formatEther(finalPileAmount)) * 3000;
            if (pileUSDValue >= 10) {
                console.log(`   2. ⚠️  Burn pile is ABOVE USD threshold ($10)`);
                console.log(`      → Next execution should trigger swap/burn`);
            } else {
                console.log(`   2. ⚪ Burn pile is BELOW threshold`);
                console.log(`      → Will accumulate more before swap/burn`);
            }
        }
    } else if (pileChange < 0n) {
        console.log(`   1. ✅ Burn pile DECREASED by ${ethers.formatEther(-pileChange)} WETH`);
        console.log(`      → This means burn pile was PROCESSED (swapped and burned)`);
    } else {
        console.log(`   1. ⚪ Burn pile unchanged`);
        if (finalPileAmount === 0n) {
            console.log(`      → No WETH allocated to burn (MCAP thresholds may not be met)`);
        } else {
            console.log(`      → Burn pile exists but wasn't processed (below threshold)`);
        }
    }

    if (stakingChange > 0.000001) {
        console.log(`   3. ✅ Staking distribution occurred: +${stakingChange.toFixed(6)} WETH`);
        console.log(`      → Stakers received rewards`);
    } else if (retakeChange < -0.000001 && Math.abs(fathomChange) < 0.000001) {
        console.log(`   3. ⚠️  WETH left RETAKE but didn't reach Fathom wallet`);
        console.log(`      → May be stuck in transfer or swap failed`);
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ TEST COMPLETE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main().catch(console.error);
