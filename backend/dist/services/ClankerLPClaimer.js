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
exports.ClankerLPClaimer = void 0;
const ethers_1 = require("ethers");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const MaxUint128 = (1n << 128n) - 1n;
const HISTORY_FILE = path.join(process.cwd(), 'data', 'clanker-lp-claims.json');
class ClankerLPClaimer {
    provider;
    retakeWallet;
    stakingContract;
    positionManager;
    swapRouter;
    weth;
    fathomToken;
    claimHistory = [];
    // Contract addresses on Base
    UNISWAP_V3_POSITION_MANAGER = '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1';
    UNISWAP_V3_SWAP_ROUTER = '0x2626664c2603336E57B271c5C0b26F421741e481';
    WETH_ADDRESS = '0x4200000000000000000000000000000000000006'; // WETH on Base
    FATHOM_TOKEN = '0x945320509683cfc75190684a8d258e8711353b07';
    STAKING_ADDRESS;
    // Your Uniswap V3 NFT Position ID (set this after deployment)
    POSITION_TOKEN_ID;
    // ABIs
    POSITION_MANAGER_ABI = [
        'function collect(tuple(uint256 tokenId, address recipient, uint128 amount0Max, uint128 amount1Max) params) external payable returns (uint256 amount0, uint256 amount1)',
        'function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)'
    ];
    SWAP_ROUTER_ABI = [
        'function exactInputSingle(tuple(address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96) params) external payable returns (uint256 amountOut)'
    ];
    ERC20_ABI = [
        'function balanceOf(address account) external view returns (uint256)',
        'function approve(address spender, uint256 amount) external returns (bool)',
        'function allowance(address owner, address spender) external view returns (uint256)'
    ];
    STAKING_ABI = [
        'function distributeFees(uint256 amount) external'
    ];
    constructor(stakingAddress, positionTokenId, rpcUrl = 'https://mainnet.base.org') {
        this.STAKING_ADDRESS = stakingAddress;
        this.POSITION_TOKEN_ID = positionTokenId;
        // Initialize provider
        this.provider = new ethers_1.ethers.JsonRpcProvider(rpcUrl);
        // Initialize RETAKE wallet
        const privateKey = process.env.RETAKE_PRIVATE_KEY;
        if (!privateKey) {
            throw new Error('RETAKE_PRIVATE_KEY not found in environment');
        }
        this.retakeWallet = new ethers_1.ethers.Wallet(privateKey, this.provider);
        // Initialize contracts
        this.positionManager = new ethers_1.ethers.Contract(this.UNISWAP_V3_POSITION_MANAGER, this.POSITION_MANAGER_ABI, this.retakeWallet);
        this.swapRouter = new ethers_1.ethers.Contract(this.UNISWAP_V3_SWAP_ROUTER, this.SWAP_ROUTER_ABI, this.retakeWallet);
        this.weth = new ethers_1.ethers.Contract(this.WETH_ADDRESS, this.ERC20_ABI, this.retakeWallet);
        this.fathomToken = new ethers_1.ethers.Contract(this.FATHOM_TOKEN, this.ERC20_ABI, this.retakeWallet);
        this.stakingContract = new ethers_1.ethers.Contract(this.STAKING_ADDRESS, this.STAKING_ABI, this.retakeWallet);
        // Load history
        this.claimHistory = this.loadHistory();
        console.log('[ClankerLPClaimer] Initialized');
        console.log(`  RETAKE Wallet: ${this.retakeWallet.address}`);
        console.log(`  Staking Contract: ${this.STAKING_ADDRESS}`);
        console.log(`  Position Token ID: ${this.POSITION_TOKEN_ID}`);
    }
    /**
     * Load claim history from file
     */
    loadHistory() {
        if (!fs.existsSync(HISTORY_FILE)) {
            return [];
        }
        try {
            const data = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
            return data.claims || [];
        }
        catch (error) {
            console.error('[ClankerLPClaimer] Error loading history:', error.message);
            return [];
        }
    }
    /**
     * Save claim history to file
     */
    saveHistory() {
        try {
            const dir = path.dirname(HISTORY_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(HISTORY_FILE, JSON.stringify({ claims: this.claimHistory.slice(-100) }, null, 2));
        }
        catch (error) {
            console.error('[ClankerLPClaimer] Error saving history:', error.message);
        }
    }
    /**
     * Check pending LP fees
     */
    async checkPendingFees() {
        console.log('[ClankerLPClaimer] Checking pending fees...');
        const position = await this.positionManager.positions(this.POSITION_TOKEN_ID);
        return {
            token0: position.token0,
            token1: position.token1,
            token0Fees: position.tokensOwed0.toString(),
            token1Fees: position.tokensOwed1.toString()
        };
    }
    /**
     * Step 1: Claim LP fees from Uniswap to RETAKE wallet
     */
    async claimLPFees() {
        console.log('[ClankerLPClaimer] Step 1: Claiming LP fees...');
        const collectParams = {
            tokenId: this.POSITION_TOKEN_ID,
            recipient: this.retakeWallet.address,
            amount0Max: MaxUint128,
            amount1Max: MaxUint128
        };
        const tx = await this.positionManager.collect(collectParams);
        console.log(`  Claim tx submitted: ${tx.hash}`);
        const receipt = await tx.wait();
        console.log(`  Claim confirmed in block ${receipt.blockNumber}`);
        // Parse CollectEvent to get actual amounts claimed
        // For now, check balance changes
        const wethBalance = await this.weth.balanceOf(this.retakeWallet.address);
        console.log(`  WETH claimed: ${ethers_1.ethers.formatEther(wethBalance)} WETH`);
        return {
            amount0: '0', // TODO: Parse from event
            amount1: wethBalance.toString(),
            txHash: receipt.hash
        };
    }
    /**
     * Step 2: Swap WETH → FATHOM on Uniswap V3
     */
    async swapWETHToFathom(wethAmount) {
        console.log('[ClankerLPClaimer] Step 2: Swapping WETH → FATHOM...');
        console.log(`  WETH to swap: ${ethers_1.ethers.formatEther(wethAmount)}`);
        // Approve swap router if needed
        const allowance = await this.weth.allowance(this.retakeWallet.address, this.UNISWAP_V3_SWAP_ROUTER);
        if (allowance < BigInt(wethAmount)) {
            console.log('  Approving WETH for swap...');
            const approveTx = await this.weth.approve(this.UNISWAP_V3_SWAP_ROUTER, ethers_1.ethers.MaxUint256);
            await approveTx.wait();
            console.log('  WETH approved');
        }
        // Swap parameters
        const swapParams = {
            tokenIn: this.WETH_ADDRESS,
            tokenOut: this.FATHOM_TOKEN,
            fee: 10000, // 1% fee tier (adjust based on actual pool)
            recipient: this.retakeWallet.address,
            amountIn: wethAmount,
            amountOutMinimum: 0, // TODO: Add slippage protection
            sqrtPriceLimitX96: 0
        };
        const swapTx = await this.swapRouter.exactInputSingle(swapParams);
        console.log(`  Swap tx submitted: ${swapTx.hash}`);
        const receipt = await swapTx.wait();
        console.log(`  Swap confirmed in block ${receipt.blockNumber}`);
        // Check FATHOM balance after swap
        const fathomBalance = await this.fathomToken.balanceOf(this.retakeWallet.address);
        console.log(`  FATHOM received: ${ethers_1.ethers.formatEther(fathomBalance)} FATHOM`);
        return {
            fathomOut: fathomBalance.toString(),
            txHash: receipt.hash
        };
    }
    /**
     * Step 3: Distribute FATHOM to staking contract
     */
    async distributeToStaking(fathomAmount) {
        console.log('[ClankerLPClaimer] Step 3: Distributing to staking contract...');
        console.log(`  Amount: ${ethers_1.ethers.formatEther(fathomAmount)} FATHOM`);
        // Approve staking contract if needed
        const allowance = await this.fathomToken.allowance(this.retakeWallet.address, this.STAKING_ADDRESS);
        if (allowance < BigInt(fathomAmount)) {
            console.log('  Approving FATHOM for staking contract...');
            const approveTx = await this.fathomToken.approve(this.STAKING_ADDRESS, ethers_1.ethers.MaxUint256);
            await approveTx.wait();
            console.log('  FATHOM approved');
        }
        // Call distributeFees
        const tx = await this.stakingContract.distributeFees(fathomAmount);
        console.log(`  Distribution tx submitted: ${tx.hash}`);
        const receipt = await tx.wait();
        console.log(`  Distribution confirmed in block ${receipt.blockNumber}`);
        console.log('  ✅ Staking contract will split:');
        console.log('     60% → Held for stakers to claim');
        console.log('     25% → Sent to Fathom treasury');
        console.log('     15% → Burned');
        return receipt.hash;
    }
    /**
     * Complete flow: Claim → Swap → Distribute
     */
    async claimSwapAndDistribute() {
        console.log('[ClankerLPClaimer] Starting full claim flow...');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        try {
            // Step 1: Claim LP fees
            const claimResult = await this.claimLPFees();
            // Step 2: Swap WETH → FATHOM
            const swapResult = await this.swapWETHToFathom(claimResult.amount1);
            // Step 3: Distribute to staking
            const distributeTxHash = await this.distributeToStaking(swapResult.fathomOut);
            // Record in history
            const record = {
                timestamp: Date.now(),
                wethClaimed: claimResult.amount1,
                fathomSwapped: swapResult.fathomOut,
                distributedToStaking: swapResult.fathomOut,
                claimTxHash: claimResult.txHash,
                swapTxHash: swapResult.txHash,
                distributeTxHash
            };
            this.claimHistory.push(record);
            this.saveHistory();
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log('✅ Claim flow completed successfully!');
            console.log(`   WETH claimed: ${ethers_1.ethers.formatEther(record.wethClaimed)}`);
            console.log(`   FATHOM swapped: ${ethers_1.ethers.formatEther(record.fathomSwapped)}`);
            console.log(`   Claim tx: ${record.claimTxHash}`);
            console.log(`   Swap tx: ${record.swapTxHash}`);
            console.log(`   Distribute tx: ${record.distributeTxHash}`);
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            return record;
        }
        catch (error) {
            console.error('[ClankerLPClaimer] Error in claim flow:', error.message);
            throw error;
        }
    }
    /**
     * Get claim statistics
     */
    getStats() {
        const totalWETH = this.claimHistory.reduce((sum, r) => sum + BigInt(r.wethClaimed), 0n);
        const totalFathom = this.claimHistory.reduce((sum, r) => sum + BigInt(r.fathomSwapped), 0n);
        return {
            totalClaims: this.claimHistory.length,
            totalWETHClaimed: ethers_1.ethers.formatEther(totalWETH),
            totalFathomDistributed: ethers_1.ethers.formatEther(totalFathom),
            retakeWallet: this.retakeWallet.address,
            stakingContract: this.STAKING_ADDRESS,
            positionTokenId: this.POSITION_TOKEN_ID,
            recentClaims: this.claimHistory.slice(-10)
        };
    }
}
exports.ClankerLPClaimer = ClankerLPClaimer;
