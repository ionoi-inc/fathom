import { ethers } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';
import dotenv from 'dotenv';
import { FeeClaimBurner } from '../src/services/FeeClaimBurner';
import { McapThresholdService } from '../src/services/McapThresholdService';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config({ path: path.join(__dirname, '..', '.env.local') });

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
    } catch (error: any) {
        return { exists: true, error: error.message, amount: '0', lastUpdated: null };
    }
}

async function getBalances(provider: ethers.JsonRpcProvider) {
    const weth = new ethers.Contract(WETH_ADDRESS, WETH_ABI, provider);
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
    console.log("🧪 BURN PILE TEST - SINGLE EXECUTION (DIRECT)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const alchemyKey = process.env.ALCHEMY_API_KEY;
    if (!alchemyKey) {
        console.error("❌ ERROR: ALCHEMY_API_KEY not set!");
        process.exit(1);
    }
    const rpcUrl = `https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`;
    const provider = new ethers.JsonRpcProvider(rpcUrl);

    // ============================================
    // STEP 1: CHECK INITIAL STATE
    // ============================================
    console.log("📊 STEP 1: INITIAL STATE\n");

    const initialBalances = await getBalances(provider);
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

    try {
        // Initialize services
        const mcapThresholdService = new McapThresholdService(rpcUrl);
        const burner = new FeeClaimBurner(
            parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33', 10),
            rpcUrl,
            undefined, // feeTracker
            mcapThresholdService,
            process.env.STAKING_CONTRACT_ADDRESS || STAKING_CONTRACT
        );

        console.log("📝 Executing claimAndBurn()...\n");
        const burnRecord = await burner.claimAndBurn();

        console.log("\n✅ claimAndBurn() completed!");
        console.log("📋 Burn Record:");
        console.log(JSON.stringify({
            timestamp: new Date(burnRecord.timestamp).toISOString(),
            wethClaimed: ethers.formatEther(burnRecord.wethClaimed),
            wethForBurn: ethers.formatEther(burnRecord.wethForBurn),
            wethForStaking: ethers.formatEther(burnRecord.wethForStaking),
            wethForTreasury: ethers.formatEther(burnRecord.wethForTreasury),
            fathomBurned: ethers.formatEther(burnRecord.fathomBurned),
            wethForStakingAmount: ethers.formatEther(burnRecord.wethForStakingAmount),
            mcapThresholdMet: burnRecord.mcapThresholdMet,
            mcapAtTime: burnRecord.mcapAtTime,
            claimTxHash: burnRecord.claimTxHash,
            burnSwapTxHash: burnRecord.burnSwapTxHash,
            burnTxHash: burnRecord.burnTxHash,
            stakingTxHash: burnRecord.stakingTxHash
        }, null, 2));

        // Wait for transactions to confirm
        console.log("\n⏳ Waiting 10 seconds for blockchain transactions to confirm...");
        await new Promise(resolve => setTimeout(resolve, 10000));

    } catch (error: any) {
        console.error("\n❌ Error executing claimAndBurn():");
        console.error(error.message);
        console.error(error.stack);
        process.exit(1);
    }

    // ============================================
    // STEP 3: CHECK RESULTS
    // ============================================
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 STEP 3: RESULTS AFTER EXECUTION");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const finalBalances = await getBalances(provider);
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

    if (pileChange !== BigInt(0)) {
        const changeWETH = ethers.formatEther(pileChange);
        console.log(`   ${pileChange > BigInt(0) ? '✅' : '📉'} Burn Pile: ${pileChange > BigInt(0) ? '+' : ''}${changeWETH} WETH`);
        if (pileChange > BigInt(0)) {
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
    if (pileChange > BigInt(0)) {
        const pileWETH = parseFloat(ethers.formatEther(pileChange));
        const pileUSD = pileWETH * 3000; // Approximate ETH price
        console.log(`   1. ✅ Burn pile INCREASED by ${pileWETH.toFixed(6)} WETH (~$${pileUSD.toFixed(2)})`);
        console.log(`      → WETH was allocated to burn pile (MCAP thresholds met)`);

        const finalPileWETH = parseFloat(ethers.formatEther(finalPileAmount));
        const finalPileUSD = finalPileWETH * 3000;

        if (finalPileAmount >= ethers.parseEther('0.001')) {
            console.log(`   2. ⚠️  Burn pile is ABOVE WETH threshold (0.001 WETH)`);
            console.log(`      → Next execution should trigger swap/burn`);
        } else if (finalPileUSD >= 10) {
            console.log(`   2. ⚠️  Burn pile is ABOVE USD threshold ($10)`);
            console.log(`      → Next execution should trigger swap/burn`);
        } else {
            console.log(`   2. ⚪ Burn pile is BELOW threshold (${finalPileWETH.toFixed(6)} WETH = ~$${finalPileUSD.toFixed(2)})`);
            console.log(`      → Will accumulate more before swap/burn`);
        }
    } else if (pileChange < BigInt(0)) {
        console.log(`   1. ✅ Burn pile DECREASED by ${ethers.formatEther(-pileChange)} WETH`);
        console.log(`      → Burn pile was PROCESSED (swapped and burned)`);
    } else {
        console.log(`   1. ⚪ Burn pile unchanged`);
        if (finalPileAmount === BigInt(0)) {
            console.log(`      → No WETH allocated to burn (MCAP thresholds may not be met)`);
        } else {
            const finalPileWETH = parseFloat(ethers.formatEther(finalPileAmount));
            const finalPileUSD = finalPileWETH * 3000;
            console.log(`      → Burn pile exists (${finalPileWETH.toFixed(6)} WETH = ~$${finalPileUSD.toFixed(2)}) but wasn't processed`);
            if (finalPileUSD < 10 && finalPileAmount < ethers.parseEther('0.001')) {
                console.log(`      → Below threshold - will process when threshold met`);
            }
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
