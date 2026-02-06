"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.FeeClaimBurner = void 0;
const ethers_1 = require("ethers");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const SupabaseService_1 = require("./SupabaseService");
const BURN_ADDRESS = '0x000000000000000000000000000000000000dEaD';
const HISTORY_FILE = path.join(process.cwd(), 'data', 'fee-claim-burns.json');
const BURN_PILE_FILE = path.join(process.cwd(), 'data', 'burn-pile.json');
// Minimum thresholds for burn pile
const MIN_BURN_PILE_USD = parseFloat(process.env.MIN_BURN_PILE_USD || '10'); // $10 USD minimum
const MIN_BURN_PILE_WETH = ethers_1.ethers.parseEther(process.env.MIN_BURN_PILE_WETH || '0.001'); // 0.001 WETH minimum (fallback)
class FeeClaimBurner {
    provider;
    retakeWallet;
    fathomWallet = undefined; // For staking contract interaction (optional)
    feeLocker; // Clanker Fee Locker contract (read-only, uses provider)
    feeLockerWrite; // Clanker Fee Locker contract (write, uses wallet)
    weth;
    fathomToken;
    stakingContract = null;
    burnHistory = [];
    burnPile = 0n; // Accumulated WETH for burning
    burnPercentage;
    stakingPercentage;
    treasuryPercentage;
    supabaseService = null;
    feeTracker;
    mcapThresholdService;
    // Contract addresses on Base
    CLANKER_FEE_LOCKER = '0xF3622742b1E446D92e45E22923Ef11C2fcD55D68'; // Clanker Fee Locker v4.0.0
    WETH_ADDRESS = '0x4200000000000000000000000000000000000006'; // WETH on Base
    FATHOM_TOKEN = '0x945320509683cfc75190684a8d258e8711353b07';
    STAKING_CONTRACT_ADDRESS;
    // ABIs - Clanker Fee Locker v4.0.0
    FEE_LOCKER_ABI = [
        'function claim(address feeOwner, address token) external',
        'function availableFees(address feeOwner, address token) external view returns (uint256)',
        'function feesToClaim(address feeOwner, address token) external view returns (uint256)',
        'function storeFees(address feeOwner, address token, uint256 amount) external'
    ];
    ERC20_ABI = [
        'function balanceOf(address account) external view returns (uint256)',
        'function approve(address spender, uint256 amount) external returns (bool)',
        'function allowance(address owner, address spender) external view returns (uint256)',
        'function transfer(address to, uint256 amount) external returns (bool)'
    ];
    STAKING_ABI = [
        'function distributeFees(uint256 amount) external',
        'function distributeFeesWETH(uint256 amount) external',
        'function fathomToken() external view returns (address)',
        'function wethToken() external view returns (address)',
        'function totalWeightedStake() external view returns (uint256)',
        'function updateFeeDistribution(uint256 _stakerPercent, uint256 _treasuryPercent, uint256 _burnPercent) external',
        'function stakerFeePercent() external view returns (uint256)',
        'function treasuryFeePercent() external view returns (uint256)',
        'function burnFeePercent() external view returns (uint256)'
    ];
    constructor(burnPercentage = parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33', 10), rpcUrl = 'https://mainnet.base.org', feeTracker, mcapThresholdService, stakingContractAddress) {
        this.burnPercentage = burnPercentage;
        this.stakingPercentage = parseInt(process.env.FEE_CLAIM_STAKING_PERCENTAGE || '33', 10);
        this.treasuryPercentage = parseInt(process.env.FEE_CLAIM_TREASURY_PERCENTAGE || '34', 10);
        this.mcapThresholdService = mcapThresholdService;
        this.STAKING_CONTRACT_ADDRESS = stakingContractAddress || process.env.STAKING_CONTRACT_ADDRESS;
        // Initialize provider
        this.provider = new ethers_1.ethers.JsonRpcProvider(rpcUrl);
        // Initialize RETAKE wallet
        const retakePrivateKey = process.env.RETAKE_PRIVATE_KEY;
        if (!retakePrivateKey) {
            throw new Error('RETAKE_PRIVATE_KEY not found in environment');
        }
        this.retakeWallet = new ethers_1.ethers.Wallet(retakePrivateKey, this.provider);
        // Initialize Fathom wallet for staking contract interaction
        const fathomPrivateKey = process.env.FATHOM_EVM_PRIVATE_KEY;
        if (this.STAKING_CONTRACT_ADDRESS && !fathomPrivateKey) {
            console.warn('[FeeClaimBurner] FATHOM_EVM_PRIVATE_KEY not found, staking distribution will be disabled');
        }
        else if (fathomPrivateKey) {
            this.fathomWallet = new ethers_1.ethers.Wallet(fathomPrivateKey, this.provider);
        }
        // Initialize contracts
        // Use provider for read calls (view functions), wallet for write calls
        this.feeLocker = new ethers_1.ethers.Contract(this.CLANKER_FEE_LOCKER, this.FEE_LOCKER_ABI, this.provider // Use provider for view functions
        );
        this.feeLockerWrite = new ethers_1.ethers.Contract(this.CLANKER_FEE_LOCKER, this.FEE_LOCKER_ABI, this.retakeWallet // Use wallet for write functions
        );
        this.weth = new ethers_1.ethers.Contract(this.WETH_ADDRESS, this.ERC20_ABI, this.retakeWallet);
        this.fathomToken = new ethers_1.ethers.Contract(this.FATHOM_TOKEN, this.ERC20_ABI, this.retakeWallet);
        // Log configuration for debugging
        console.log('[FeeClaimBurner] Initialized with configuration:');
        console.log(`  Clanker Fee Locker: ${this.CLANKER_FEE_LOCKER}`);
        console.log(`  Expected FATHOM Token: ${this.FATHOM_TOKEN}`);
        console.log(`  Expected WETH Token: ${this.WETH_ADDRESS}`);
        console.log(`  RETAKE Wallet (feeOwner): ${this.retakeWallet.address}`);
        if (this.fathomWallet) {
            console.log(`  Fathom Wallet: ${this.fathomWallet.address}`);
        }
        if (this.STAKING_CONTRACT_ADDRESS) {
            console.log(`  Staking Contract: ${this.STAKING_CONTRACT_ADDRESS}`);
        }
        // Initialize staking contract if address provided
        if (this.STAKING_CONTRACT_ADDRESS && this.fathomWallet) {
            this.stakingContract = new ethers_1.ethers.Contract(this.STAKING_CONTRACT_ADDRESS, this.STAKING_ABI, this.fathomWallet);
            console.log(`[FeeClaimBurner] Staking contract initialized: ${this.STAKING_CONTRACT_ADDRESS}`);
        }
        // Load history
        this.burnHistory = this.loadHistory();
        // Load burn pile
        this.burnPile = this.loadBurnPile();
        // Store FeeTracker
        this.feeTracker = feeTracker;
        // Initialize Supabase service if configured
        try {
            if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY) {
                this.supabaseService = new SupabaseService_1.SupabaseService();
                console.log('[FeeClaimBurner] Supabase service initialized');
            }
        }
        catch (error) {
            console.warn('[FeeClaimBurner] Supabase not configured, will only save to local file:', error.message);
        }
        console.log('[FeeClaimBurner] Initialized');
        console.log(`  RETAKE Wallet: ${this.retakeWallet.address}`);
        console.log(`  Burn Percentage: ${this.burnPercentage}%`);
        console.log(`  Staking Percentage: ${this.stakingPercentage}%`);
        console.log(`  Treasury Percentage: ${this.treasuryPercentage}%`);
        if (this.STAKING_CONTRACT_ADDRESS) {
            console.log(`  Staking Contract: ${this.STAKING_CONTRACT_ADDRESS}`);
        }
        else {
            console.log(`  Staking Contract: Not configured`);
        }
    }
    /**
     * Load burn history from file
     */
    loadHistory() {
        if (!fs.existsSync(HISTORY_FILE)) {
            return [];
        }
        try {
            const data = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
            return data.burns || [];
        }
        catch (error) {
            console.error('[FeeClaimBurner] Error loading history:', error.message);
            return [];
        }
    }
    /**
     * Save burn history to file
     */
    saveHistory() {
        try {
            const dir = path.dirname(HISTORY_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(HISTORY_FILE, JSON.stringify({ burns: this.burnHistory.slice(-100) }, null, 2));
        }
        catch (error) {
            console.error('[FeeClaimBurner] Error saving history:', error.message);
        }
    }
    /**
     * Load burn pile from file
     */
    loadBurnPile() {
        if (!fs.existsSync(BURN_PILE_FILE)) {
            return 0n;
        }
        try {
            const data = JSON.parse(fs.readFileSync(BURN_PILE_FILE, 'utf-8'));
            const amount = data.amount || '0';
            return BigInt(amount);
        }
        catch (error) {
            console.error('[FeeClaimBurner] Error loading burn pile:', error.message);
            return 0n;
        }
    }
    /**
     * Save burn pile to file
     */
    saveBurnPile() {
        try {
            const dir = path.dirname(BURN_PILE_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(BURN_PILE_FILE, JSON.stringify({ amount: this.burnPile.toString(), lastUpdated: Date.now() }, null, 2));
        }
        catch (error) {
            console.error('[FeeClaimBurner] Error saving burn pile:', error.message);
        }
    }
    /**
     * Add WETH to burn pile
     */
    addToBurnPile(amount) {
        this.burnPile += amount;
        this.saveBurnPile();
        console.log(`[FeeClaimBurner] Added ${ethers_1.ethers.formatEther(amount)} WETH to burn pile (Total: ${ethers_1.ethers.formatEther(this.burnPile)} WETH)`);
    }
    /**
     * Clear burn pile (after successful burn)
     */
    clearBurnPile() {
        this.burnPile = 0n;
        this.saveBurnPile();
        console.log('[FeeClaimBurner] Burn pile cleared');
    }
    /**
     * Check if burn pile meets minimum threshold (USD or WETH)
     */
    async checkBurnPileThreshold() {
        if (this.burnPile === 0n) {
            return false;
        }
        // Check WETH minimum first (fast fallback)
        if (this.burnPile >= MIN_BURN_PILE_WETH) {
            return true;
        }
        // Check USD minimum (requires price fetch)
        try {
            const ethPrice = await this.fetchEthPrice();
            if (ethPrice) {
                const wethAmount = parseFloat(ethers_1.ethers.formatEther(this.burnPile));
                const usdValue = wethAmount * ethPrice;
                if (usdValue >= MIN_BURN_PILE_USD) {
                    return true;
                }
            }
        }
        catch (error) {
            console.warn('[FeeClaimBurner] Failed to check USD threshold, using WETH threshold:', error.message);
        }
        return false;
    }
    /**
     * Process burn pile: swap to FATHOM and burn if threshold met
     * Returns true if burn was successful, false if threshold not met or swap failed
     */
    async processBurnPile(nonce) {
        const thresholdMet = await this.checkBurnPileThreshold();
        if (!thresholdMet) {
            console.log(`[FeeClaimBurner] Burn pile (${ethers_1.ethers.formatEther(this.burnPile)} WETH) below threshold, skipping burn`);
            return { success: false, nextNonce: nonce };
        }
        const pileAmount = this.burnPile;
        console.log(`[FeeClaimBurner] Processing burn pile: ${ethers_1.ethers.formatEther(pileAmount)} WETH`);
        try {
            // Swap WETH → FATHOM
            const burnSwapResult = await this.swapWETHToFathom(pileAmount.toString(), nonce);
            let currentNonce = burnSwapResult.nextNonce;
            // Burn FATHOM
            const burnTxHash = await this.burnFathom(burnSwapResult.fathomOut, currentNonce++);
            // Clear burn pile on success
            this.clearBurnPile();
            console.log(`[FeeClaimBurner] ✅ Burn pile processed successfully!`);
            console.log(`  Swapped: ${ethers_1.ethers.formatEther(pileAmount)} WETH → ${ethers_1.ethers.formatEther(burnSwapResult.fathomOut)} FATHOM`);
            console.log(`  Burn tx: ${burnTxHash}`);
            return { success: true, txHash: burnTxHash, nextNonce: currentNonce };
        }
        catch (error) {
            console.error('[FeeClaimBurner] Failed to process burn pile:', error.message);
            // Don't clear pile on failure - will retry next time
            return { success: false, nextNonce: nonce };
        }
    }
    /**
     * Check pending LP fees from Clanker Fee Locker
     */
    async checkPendingFees() {
        try {
            console.log('[FeeClaimBurner] Checking pending fees from Clanker Fee Locker...');
            console.log(`[FeeClaimBurner] Fee Locker: ${this.CLANKER_FEE_LOCKER}`);
            console.log(`[FeeClaimBurner] Fee Owner (RETAKE Wallet): ${this.retakeWallet.address}`);
            console.log(`[FeeClaimBurner] Token (WETH): ${this.WETH_ADDRESS}`);
            // Check available WETH fees for the RETAKE wallet
            // Try feesToClaim first (more reliable), then fall back to availableFees
            let availableWETH = 0n;
            // Try feesToClaim first, then fall back to availableFees
            try {
                const result = await this.feeLocker.feesToClaim(this.retakeWallet.address, this.WETH_ADDRESS);
                availableWETH = BigInt(result.toString());
                if (availableWETH > 0n) {
                    console.log(`[FeeClaimBurner] ✅ Available WETH fees (feesToClaim): ${ethers_1.ethers.formatEther(availableWETH)} WETH`);
                }
            }
            catch (error) {
                // If feesToClaim fails, try availableFees as fallback
                try {
                    const result = await this.feeLocker.availableFees(this.retakeWallet.address, this.WETH_ADDRESS);
                    availableWETH = BigInt(result.toString());
                    if (availableWETH > 0n) {
                        console.log(`[FeeClaimBurner] ✅ Available WETH fees (availableFees): ${ethers_1.ethers.formatEther(availableWETH)} WETH`);
                    }
                }
                catch (error2) {
                    // Both failed - no fees available
                    if (error2.code === 'CALL_EXCEPTION') {
                        availableWETH = 0n;
                    }
                    else {
                        console.error('[FeeClaimBurner] Error checking fees:', error2.message);
                        availableWETH = 0n;
                    }
                }
            }
            // Return in the format expected by the API (token1 is WETH)
            return {
                token0: this.FATHOM_TOKEN, // FATHOM (for compatibility, though fees are in WETH)
                token1: this.WETH_ADDRESS, // WETH
                token0Fees: '0', // No FATHOM fees in Clanker Fee Locker
                token1Fees: availableWETH.toString() // WETH fees
            };
        }
        catch (error) {
            console.error('[FeeClaimBurner] ❌ Error checking pending fees:', error);
            console.error('[FeeClaimBurner] Error details:', {
                message: error.message,
                code: error.code,
                data: error.data,
                feeLocker: this.CLANKER_FEE_LOCKER,
                feeOwner: this.retakeWallet.address,
                token: this.WETH_ADDRESS
            });
            // Return zeros on error so frontend doesn't crash
            return {
                token0: this.FATHOM_TOKEN,
                token1: this.WETH_ADDRESS,
                token0Fees: '0',
                token1Fees: '0'
            };
        }
    }
    /**
     * Step 1: Claim LP fees from Clanker Fee Locker to RETAKE wallet
     */
    async claimLPFees(nonce) {
        console.log('[FeeClaimBurner] Step 1: Claiming LP fees from Clanker Fee Locker...');
        console.log(`  Fee Owner: ${this.retakeWallet.address}`);
        console.log(`  Token: ${this.WETH_ADDRESS}`);
        // Get WETH balance before claim to calculate actual amount claimed
        const balanceBefore = await this.weth.balanceOf(this.retakeWallet.address);
        console.log(`  WETH balance before claim: ${ethers_1.ethers.formatEther(balanceBefore)} WETH`);
        // Claim fees from Clanker Fee Locker
        // Function: claim(address feeOwner, address token)
        const tx = await this.feeLockerWrite.claim(this.retakeWallet.address, this.WETH_ADDRESS, { nonce });
        console.log(`  Claim tx submitted: ${tx.hash}`);
        const receipt = await tx.wait();
        console.log(`  Claim confirmed in block ${receipt.blockNumber}`);
        // Get WETH balance after claim to calculate actual amount claimed
        const balanceAfter = await this.weth.balanceOf(this.retakeWallet.address);
        const claimedAmount = BigInt(balanceAfter.toString()) - BigInt(balanceBefore.toString());
        if (claimedAmount === 0n) {
            console.log('[FeeClaimBurner] Claim succeeded but no WETH was received');
            return {
                amount0: '0',
                amount1: '0',
                txHash: receipt.hash
            };
        }
        console.log(`  ✅ WETH claimed: ${ethers_1.ethers.formatEther(claimedAmount)} WETH`);
        return {
            amount0: '0', // No FATHOM fees
            amount1: claimedAmount.toString(), // WETH fees
            txHash: receipt.hash
        };
    }
    /**
     * Step 2: Swap WETH → FATHOM using 0x API (Aggregator)
     */
    async swapWETHToFathom(wethAmount, nonce) {
        console.log('[FeeClaimBurner] Step 2: Swapping WETH → FATHOM (via 0x)...');
        console.log(`  WETH to swap: ${ethers_1.ethers.formatEther(wethAmount)}`);
        // Get FATHOM balance before swap to calculate actual amount received
        const balanceBefore = await this.fathomToken.balanceOf(this.retakeWallet.address);
        // 1. Get Quote from 0x
        const OX_API_KEY = process.env.OX_API_KEY;
        if (!OX_API_KEY)
            throw new Error('OX_API_KEY not set');
        // Note: 0x API v2 params
        // sellToken: WETH address
        // buyToken: FATHOM address
        const searchParams = new URLSearchParams({
            sellToken: this.WETH_ADDRESS,
            buyToken: this.FATHOM_TOKEN,
            sellAmount: wethAmount.toString(),
            taker: this.retakeWallet.address // Important for RFQ
        });
        console.log('[FeeClaimBurner] Fetching 0x quote...');
        const quoteResponse = await fetch(`https://api.0x.org/swap/swap/v2/quote?${searchParams.toString()}`, {
            headers: {
                '0x-api-key': OX_API_KEY,
                'Accept': 'application/json'
            }
        });
        if (!quoteResponse.ok) {
            const errText = await quoteResponse.text();
            throw new Error(`0x API Failed: ${errText}`);
        }
        const swapData = await quoteResponse.json();
        // Use logic from index.ts fix
        // In v2, tx details are in swapData.transaction
        const txData = swapData.transaction;
        const allowanceTarget = swapData.allowanceTarget;
        let currentNonce = nonce;
        // 2. Approve if needed
        const allowance = await this.weth.allowance(this.retakeWallet.address, allowanceTarget);
        if (allowance < BigInt(wethAmount)) {
            console.log('  Approving WETH for 0x allowance target...');
            const approveTx = await this.weth.approve(allowanceTarget, ethers_1.ethers.MaxUint256, { nonce: currentNonce++ });
            await approveTx.wait();
            console.log('  WETH approved');
        }
        // 3. Execute Swap
        console.log('  Executing swap transaction...');
        const swapTx = await this.retakeWallet.sendTransaction({
            to: txData.to,
            data: txData.data,
            value: txData.value || 0,
            gasLimit: txData.gas || 500000,
            gasPrice: txData.gasPrice ? BigInt(txData.gasPrice) : undefined,
            nonce: currentNonce++
        });
        console.log(`  Swap tx submitted: ${swapTx.hash}`);
        const receipt = await swapTx.wait();
        if (!receipt)
            throw new Error('Swap receipt is null');
        console.log(`  Swap confirmed in block ${receipt.blockNumber}`);
        // Wait a bit for balance to update
        await new Promise(resolve => setTimeout(resolve, 2000));
        // Check FATHOM balance after swap
        const balanceAfter = await this.fathomToken.balanceOf(this.retakeWallet.address);
        const fathomReceived = balanceAfter > balanceBefore ? balanceAfter - balanceBefore : BigInt(0);
        console.log(`  FATHOM received: ${ethers_1.ethers.formatEther(fathomReceived)} FATHOM`);
        return {
            fathomOut: fathomReceived.toString(),
            txHash: receipt.hash,
            nextNonce: currentNonce
        };
    }
    /**
     * Step 3: Burn FATHOM tokens
     */
    async burnFathom(fathomAmount, nonce) {
        console.log('[FeeClaimBurner] Step 3: Burning FATHOM tokens...');
        console.log(`  Amount: ${ethers_1.ethers.formatEther(fathomAmount)} FATHOM`);
        // Transfer to burn address
        const tx = await this.fathomToken.transfer(BURN_ADDRESS, fathomAmount, { nonce });
        console.log(`  Burn tx submitted: ${tx.hash}`);
        const receipt = await tx.wait();
        console.log(`  Burn confirmed in block ${receipt.blockNumber}`);
        console.log(`  🔥 FATHOM burned successfully!`);
        return receipt.hash;
    }
    /**
     * Distribute WETH to staking contract
     * Stakers stake FATHOM but receive rewards in WETH
     * @param wethAmount Amount of WETH to distribute (in wei)
     * @param retakeNonce Nonce for RETAKE wallet (for WETH transfer)
     * @returns Transaction hash and next RETAKE wallet nonce
     */
    async distributeToStaking(wethAmount, retakeNonce) {
        if (!this.stakingContract || !this.fathomWallet) {
            throw new Error('Staking contract not configured');
        }
        console.log('[FeeClaimBurner] Distributing WETH to staking contract...');
        console.log(`  Amount: ${ethers_1.ethers.formatEther(wethAmount)} WETH`);
        // Transfer WETH from RETAKE wallet to Fathom wallet first
        console.log('[FeeClaimBurner] Transferring WETH to Fathom wallet...');
        const transferTx = await this.weth.transfer(this.fathomWallet.address, wethAmount, { nonce: retakeNonce });
        await transferTx.wait();
        console.log(`  WETH transferred to Fathom wallet: ${transferTx.hash}`);
        retakeNonce++;
        // Get nonce for Fathom wallet (separate from RETAKE wallet)
        let fathomNonce = await this.provider.getTransactionCount(this.fathomWallet.address, 'pending');
        // Check if we need to approve WETH for staking contract
        const wethContractForFathom = new ethers_1.ethers.Contract(this.WETH_ADDRESS, this.ERC20_ABI, this.fathomWallet);
        const allowance = await wethContractForFathom.allowance(this.fathomWallet.address, this.STAKING_CONTRACT_ADDRESS);
        if (allowance < BigInt(wethAmount)) {
            console.log('  Approving WETH for staking contract...');
            const approveTx = await wethContractForFathom.approve(this.STAKING_CONTRACT_ADDRESS, ethers_1.ethers.MaxUint256, { nonce: fathomNonce++ });
            await approveTx.wait();
            console.log('  WETH approved');
        }
        // Call distributeFeesWETH - contract now supports WETH distribution
        const tx = await this.stakingContract.distributeFeesWETH(wethAmount, { nonce: fathomNonce });
        console.log('[FeeClaimBurner] Using distributeFeesWETH function');
        console.log(`  Staking distribution tx submitted: ${tx.hash}`);
        const receipt = await tx.wait();
        console.log(`  Staking distribution confirmed in block ${receipt.blockNumber}`);
        console.log(`  ✅ WETH distributed to staking contract!`);
        return {
            txHash: receipt.hash,
            nextRetakeNonce: retakeNonce
        };
    }
    /**
     * Complete flow: Claim → Check MCAP → Distribute (Burn/Staking/Treasury)
     */
    async claimAndDistribute() {
        // Keep claimAndBurn for backward compatibility
        return this.claimAndBurn();
    }
    /**
     * Complete flow: Claim → Check MCAP → Distribute (Burn/Staking/Treasury)
     */
    async claimAndBurn() {
        console.log('[FeeClaimBurner] Starting fee claim and distribution flow...');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        // Fetch initial pending nonce
        let currentNonce = await this.provider.getTransactionCount(this.retakeWallet.address, 'pending');
        console.log(`[FeeClaimBurner] Starting nonce: ${currentNonce}`);
        try {
            // Step 1: Claim LP fees
            const claimResult = await this.claimLPFees(currentNonce++);
            const totalWETH = BigInt(claimResult.amount1);
            console.log(`  Total WETH claimed: ${ethers_1.ethers.formatEther(totalWETH)}`);
            // Track LP fees in FeeTracker
            if (this.feeTracker) {
                try {
                    const ethPrice = await this.fetchEthPrice();
                    if (ethPrice) {
                        const wethAmount = parseFloat(ethers_1.ethers.formatEther(totalWETH));
                        const usdValue = wethAmount * ethPrice;
                        this.feeTracker.addCopyTradingFees(usdValue);
                        console.log(`[FeeClaimBurner] Tracked ${usdValue.toFixed(2)} USD in LP fees`);
                    }
                }
                catch (e) {
                    console.error('[FeeClaimBurner] Failed to track LP fees:', e);
                }
            }
            // Step 2: Check MCAP thresholds (force fresh check for accurate fee distribution)
            let mcapStatus = null;
            if (this.mcapThresholdService) {
                // Use getFreshStatus() to bypass cache - we need current MCAP for fee distribution decisions
                mcapStatus = await this.mcapThresholdService.getFreshStatus();
                console.log(`[FeeClaimBurner] MCAP: $${mcapStatus.currentMcap.toLocaleString()}`);
                console.log(`[FeeClaimBurner] Thresholds met: Burn=${mcapStatus.burnEnabled}, Staking=${mcapStatus.stakingEnabled}`);
            }
            const thresholdsMet = mcapStatus?.burnEnabled && mcapStatus?.stakingEnabled;
            // Initialize record
            const record = {
                timestamp: Date.now(),
                wethClaimed: totalWETH.toString(),
                wethForBurn: '0',
                wethForStaking: '0',
                wethForTreasury: totalWETH.toString(),
                fathomBurned: '0',
                wethForStakingAmount: '0',
                claimTxHash: claimResult.txHash,
                mcapThresholdMet: thresholdsMet || false,
                mcapAtTime: mcapStatus?.currentMcap || 0
            };
            if (thresholdsMet && mcapStatus) {
                // Use dynamic MCAP tier percentage
                // sharePercentage: 7.5 (Tier 1), 15 (Tier 2), or 33 (Tier 3)
                const sharePercent = mcapStatus.sharePercentage;
                // Split: sharePercent to burn, sharePercent to staking, rest to treasury
                // Convert percentage to basis points (multiply by 100) for precision
                const shareBasisPoints = Math.round(sharePercent * 100); // 750, 1500, or 3300
                const wethForBurn = (totalWETH * BigInt(shareBasisPoints)) / BigInt(10000);
                const wethForStaking = (totalWETH * BigInt(shareBasisPoints)) / BigInt(10000);
                const wethForTreasury = totalWETH - wethForBurn - wethForStaking;
                record.wethForBurn = wethForBurn.toString();
                record.wethForStaking = wethForStaking.toString();
                record.wethForTreasury = wethForTreasury.toString();
                const tierName = mcapStatus.tier === 'tier1' ? 'Tier 1 (7.5%)' :
                    mcapStatus.tier === 'tier2' ? 'Tier 2 (15%)' :
                        'Tier 3 (33%)';
                console.log(`  MCAP Tier: ${tierName} - Share: ${sharePercent}%`);
                console.log(`  WETH for burn (${sharePercent}%): ${ethers_1.ethers.formatEther(wethForBurn)}`);
                console.log(`  WETH for staking (${sharePercent}%): ${ethers_1.ethers.formatEther(wethForStaking)}`);
                console.log(`  WETH for treasury (${(100 - sharePercent * 2).toFixed(2)}%): ${ethers_1.ethers.formatEther(wethForTreasury)}`);
                // Step 3: Add burn portion to burn pile (don't swap immediately)
                if (wethForBurn > 0n) {
                    this.addToBurnPile(wethForBurn);
                }
                // Step 3b: Process burn pile if threshold met (optional - continue even if it fails)
                try {
                    const burnPileResult = await this.processBurnPile(currentNonce);
                    if (burnPileResult.success) {
                        currentNonce = burnPileResult.nextNonce;
                        record.burnSwapTxHash = 'burn_pile_processed'; // Indicate pile was processed
                        record.burnTxHash = burnPileResult.txHash;
                        // Note: fathomBurned will be 0 if we processed from pile (recorded separately)
                    }
                }
                catch (error) {
                    console.warn('[FeeClaimBurner] Burn pile processing failed, continuing with staking distribution:', error.message);
                    // Continue flow even if burn fails
                }
                // Step 4: Send staking portion to contract (ALWAYS happens, separate from burn)
                // Since we're only sending the staking portion, we need to update contract to give 100% to stakers
                // (We handle burn and treasury separately)
                if (wethForStaking > 0n && this.stakingContract && this.fathomWallet) {
                    try {
                        // Update contract to give 100% to stakers (we handle burn/treasury separately)
                        console.log(`  Updating contract to give 100% to stakers (burn/treasury handled separately)...`);
                        // Get nonce for Fathom wallet
                        let fathomNonce = await this.provider.getTransactionCount(this.fathomWallet.address, 'pending');
                        // Update contract: 100% stakers, 0% treasury, 0% burn
                        const updateTx = await this.stakingContract.updateFeeDistribution(10000, // 100% to stakers
                        0, // 0% to treasury (we handle separately)
                        0, // 0% to burn (we handle via burn pile)
                        { nonce: fathomNonce++ });
                        await updateTx.wait();
                        console.log(`  ✅ Contract updated: 100% to stakers`);
                        // Now send the staking portion - contract will give 100% to stakers
                        const stakingResult = await this.distributeToStaking(wethForStaking.toString(), currentNonce);
                        record.wethForStakingAmount = wethForStaking.toString();
                        record.stakingTxHash = stakingResult.txHash;
                        currentNonce = stakingResult.nextRetakeNonce;
                        console.log(`  ✅ Staking distribution completed (separate from burn)`);
                    }
                    catch (error) {
                        console.error('[FeeClaimBurner] Staking distribution failed:', error.message);
                        // Don't throw - keep staking portion as WETH in RETAKE wallet
                        record.wethForTreasury = (BigInt(record.wethForTreasury) + wethForStaking).toString();
                    }
                }
                else if (wethForStaking > 0n && !this.stakingContract) {
                    console.warn('[FeeClaimBurner] Staking contract not configured, keeping staking portion as WETH');
                    record.wethForTreasury = (BigInt(record.wethForTreasury) + wethForStaking).toString();
                }
            }
            else {
                console.log(`  MCAP thresholds not met - keeping 100% as WETH in RETAKE wallet`);
            }
            // Save record
            this.burnHistory.push(record);
            this.saveHistory();
            // Save to Supabase if configured
            await this.saveToSupabase(record);
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log('✅ Distribution flow completed successfully!');
            console.log(`   WETH claimed: ${ethers_1.ethers.formatEther(record.wethClaimed)}`);
            if (thresholdsMet) {
                console.log(`   WETH for burn: ${ethers_1.ethers.formatEther(record.wethForBurn)}`);
                console.log(`   WETH for staking: ${ethers_1.ethers.formatEther(record.wethForStaking)}`);
                console.log(`   WETH for treasury: ${ethers_1.ethers.formatEther(record.wethForTreasury)}`);
                if (record.fathomBurned !== '0') {
                    console.log(`   FATHOM burned: ${ethers_1.ethers.formatEther(record.fathomBurned)}`);
                }
                if (record.wethForStakingAmount !== '0') {
                    console.log(`   WETH to staking: ${ethers_1.ethers.formatEther(record.wethForStakingAmount)}`);
                }
            }
            else {
                console.log(`   All WETH kept in treasury (thresholds not met)`);
            }
            console.log(`   Claim tx: ${record.claimTxHash}`);
            if (record.burnSwapTxHash)
                console.log(`   Burn swap tx: ${record.burnSwapTxHash}`);
            if (record.burnTxHash)
                console.log(`   Burn tx: ${record.burnTxHash}`);
            if (record.stakingTxHash)
                console.log(`   Staking tx: ${record.stakingTxHash}`);
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            return record;
        }
        catch (error) {
            console.error('[FeeClaimBurner] Error in distribution flow:', error.message);
            throw error;
        }
    }
    /**
     * Fetch ETH price from CoinGecko
     */
    async fetchEthPrice() {
        try {
            const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
            const data = await response.json();
            return data?.ethereum?.usd || null;
        }
        catch (error) {
            console.error('[FeeClaimBurner] Failed to fetch ETH price:', error);
            return null;
        }
    }
    /**
     * Save burn record to Supabase
     */
    async saveToSupabase(record) {
        if (!this.supabaseService) {
            return; // Supabase not configured, skip silently
        }
        try {
            const ethPrice = await this.fetchEthPrice();
            const wethAmount = parseFloat(ethers_1.ethers.formatEther(record.wethForBurn));
            const usdValue = ethPrice ? (wethAmount * ethPrice) : null;
            // Access the supabase client directly
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
            if (!supabaseUrl || !supabaseKey) {
                return;
            }
            const { createClient } = await Promise.resolve().then(() => __importStar(require('@supabase/supabase-js')));
            const supabase = createClient(supabaseUrl, supabaseKey);
            const { error } = await supabase.from('fee_burns').insert({
                timestamp: new Date(record.timestamp).toISOString(),
                weth_claimed: ethers_1.ethers.formatEther(record.wethClaimed),
                weth_for_burn: ethers_1.ethers.formatEther(record.wethForBurn),
                weth_for_staking: ethers_1.ethers.formatEther(record.wethForStaking),
                weth_for_treasury: ethers_1.ethers.formatEther(record.wethForTreasury),
                fathom_burned: ethers_1.ethers.formatEther(record.fathomBurned),
                weth_for_staking_amount: ethers_1.ethers.formatEther(record.wethForStakingAmount),
                usd_value: usdValue,
                claim_tx_hash: record.claimTxHash,
                swap_tx_hash: record.burnSwapTxHash || null,
                burn_tx_hash: record.burnTxHash,
                staking_tx_hash: record.stakingTxHash,
                mcap_threshold_met: record.mcapThresholdMet,
                mcap_at_time: record.mcapAtTime
            });
            if (error) {
                console.error('[FeeClaimBurner] Failed to save to Supabase:', error.message);
            }
            else {
                console.log('[FeeClaimBurner] ✅ Saved burn record to Supabase');
            }
        }
        catch (error) {
            console.error('[FeeClaimBurner] Error saving to Supabase:', error.message);
            // Don't fail the burn if Supabase save fails
        }
    }
    /**
     * Get burn statistics
     */
    getStats() {
        const totalWETH = this.burnHistory.reduce((sum, r) => sum + BigInt(r.wethClaimed), BigInt(0));
        const totalWETHBurned = this.burnHistory.reduce((sum, r) => sum + BigInt(r.wethForBurn), BigInt(0));
        const totalFathomBurned = this.burnHistory.reduce((sum, r) => sum + BigInt(r.fathomBurned), BigInt(0));
        return {
            totalBurns: this.burnHistory.length,
            totalWETHClaimed: ethers_1.ethers.formatEther(totalWETH),
            totalWETHBurned: ethers_1.ethers.formatEther(totalWETHBurned),
            totalFathomBurned: ethers_1.ethers.formatEther(totalFathomBurned),
            burnPercentage: this.burnPercentage,
            retakeWallet: this.retakeWallet.address,
            feeLocker: this.CLANKER_FEE_LOCKER,
            recentBurns: this.burnHistory.slice(-10)
        };
    }
}
exports.FeeClaimBurner = FeeClaimBurner;
