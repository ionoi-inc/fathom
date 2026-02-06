import { ethers } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';

const MaxUint128 = (BigInt(1) << BigInt(128)) - BigInt(1);

/**
 * @deprecated This service is LEGACY and should not be used.
 *
 * ClankerLPClaimer - LEGACY Automated LP fee claiming and distribution
 *
 * ⚠️ DEPRECATED: This service swaps WETH → FATHOM before distributing.
 * Use FeeClaimBurner instead, which distributes WETH directly via distributeFeesWETH().
 *
 * LEGACY FLOW (DO NOT USE):
 * 1. Claim Clanker LP fees (WETH) from Uniswap V3 to RETAKE wallet
 * 2. Swap WETH → FATHOM using Uniswap
 * 3. Call distributeFees() on staking contract with FATHOM
 *
 * NEW FLOW (Use FeeClaimBurner):
 * 1. Claim LP fees (WETH) from Uniswap V3 to RETAKE wallet
 * 2. Distribute WETH directly via distributeFeesWETH()
 *
 * SECURITY:
 * - Uses RETAKE_PRIVATE_KEY (separate from Fathom wallet)
 * - Automatically sends 25% to Fathom wallet via staking contract
 * - Complete audit trail
 */

interface ClaimRecord {
    timestamp: number;
    wethClaimed: string;
    fathomSwapped: string;
    distributedToStaking: string;
    claimTxHash: string;
    swapTxHash: string;
    distributeTxHash: string;
}

const HISTORY_FILE = path.join(process.cwd(), 'data', 'clanker-lp-claims.json');

export class ClankerLPClaimer {
    private provider: ethers.JsonRpcProvider;
    private retakeWallet: ethers.Wallet;
    private stakingContract: ethers.Contract;
    private positionManager: ethers.Contract;
    private swapRouter: ethers.Contract;
    private weth: ethers.Contract;
    private fathomToken: ethers.Contract;
    private claimHistory: ClaimRecord[] = [];

    // Contract addresses on Base
    private readonly UNISWAP_V3_POSITION_MANAGER = '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1';
    private readonly UNISWAP_V3_SWAP_ROUTER = '0x2626664c2603336E57B271c5C0b26F421741e481';
    private readonly WETH_ADDRESS = '0x4200000000000000000000000000000000000006'; // WETH on Base
    private readonly FATHOM_TOKEN = '0x945320509683cfc75190684a8d258e8711353b07';
    private readonly STAKING_ADDRESS: string;

    // Your Uniswap V3 NFT Position ID (set this after deployment)
    private readonly POSITION_TOKEN_ID: number;

    // ABIs
    private readonly POSITION_MANAGER_ABI = [
        'function collect(tuple(uint256 tokenId, address recipient, uint128 amount0Max, uint128 amount1Max) params) external payable returns (uint256 amount0, uint256 amount1)',
        'function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)'
    ];

    private readonly SWAP_ROUTER_ABI = [
        'function exactInputSingle(tuple(address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96) params) external payable returns (uint256 amountOut)'
    ];

    private readonly ERC20_ABI = [
        'function balanceOf(address account) external view returns (uint256)',
        'function approve(address spender, uint256 amount) external returns (bool)',
        'function allowance(address owner, address spender) external view returns (uint256)'
    ];

    private readonly STAKING_ABI = [
        'function distributeFees(uint256 amount) external'
    ];

    constructor(
        stakingAddress: string,
        positionTokenId: number,
        rpcUrl: string = 'https://mainnet.base.org'
    ) {
        this.STAKING_ADDRESS = stakingAddress;
        this.POSITION_TOKEN_ID = positionTokenId;

        // Initialize provider
        this.provider = new ethers.JsonRpcProvider(rpcUrl);

        // Initialize RETAKE wallet
        const privateKey = process.env.RETAKE_PRIVATE_KEY;
        if (!privateKey) {
            throw new Error('RETAKE_PRIVATE_KEY not found in environment');
        }
        this.retakeWallet = new ethers.Wallet(privateKey, this.provider);

        // Initialize contracts
        this.positionManager = new ethers.Contract(
            this.UNISWAP_V3_POSITION_MANAGER,
            this.POSITION_MANAGER_ABI,
            this.retakeWallet
        );

        this.swapRouter = new ethers.Contract(
            this.UNISWAP_V3_SWAP_ROUTER,
            this.SWAP_ROUTER_ABI,
            this.retakeWallet
        );

        this.weth = new ethers.Contract(
            this.WETH_ADDRESS,
            this.ERC20_ABI,
            this.retakeWallet
        );

        this.fathomToken = new ethers.Contract(
            this.FATHOM_TOKEN,
            this.ERC20_ABI,
            this.retakeWallet
        );

        this.stakingContract = new ethers.Contract(
            this.STAKING_ADDRESS,
            this.STAKING_ABI,
            this.retakeWallet
        );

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
    private loadHistory(): ClaimRecord[] {
        if (!fs.existsSync(HISTORY_FILE)) {
            return [];
        }

        try {
            const data = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
            return data.claims || [];
        } catch (error: any) {
            console.error('[ClankerLPClaimer] Error loading history:', error.message);
            return [];
        }
    }

    /**
     * Save claim history to file
     */
    private saveHistory(): void {
        try {
            const dir = path.dirname(HISTORY_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(
                HISTORY_FILE,
                JSON.stringify({ claims: this.claimHistory.slice(-100) }, null, 2)
            );
        } catch (error: any) {
            console.error('[ClankerLPClaimer] Error saving history:', error.message);
        }
    }

    /**
     * Check pending LP fees
     */
    public async checkPendingFees(): Promise<{ token0Fees: string; token1Fees: string; token0: string; token1: string }> {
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
    public async claimLPFees(): Promise<{ amount0: string; amount1: string; txHash: string }> {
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

        console.log(`  WETH claimed: ${ethers.formatEther(wethBalance)} WETH`);

        return {
            amount0: '0', // TODO: Parse from event
            amount1: wethBalance.toString(),
            txHash: receipt.hash
        };
    }

    /**
     * Step 2: Swap WETH → FATHOM on Uniswap V3
     */
    public async swapWETHToFathom(wethAmount: string): Promise<{ fathomOut: string; txHash: string }> {
        console.log('[ClankerLPClaimer] Step 2: Swapping WETH → FATHOM...');
        console.log(`  WETH to swap: ${ethers.formatEther(wethAmount)}`);

        // Approve swap router if needed
        const allowance = await this.weth.allowance(
            this.retakeWallet.address,
            this.UNISWAP_V3_SWAP_ROUTER
        );

        if (allowance < BigInt(wethAmount)) {
            console.log('  Approving WETH for swap...');
            const approveTx = await this.weth.approve(
                this.UNISWAP_V3_SWAP_ROUTER,
                ethers.MaxUint256
            );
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
        console.log(`  FATHOM received: ${ethers.formatEther(fathomBalance)} FATHOM`);

        return {
            fathomOut: fathomBalance.toString(),
            txHash: receipt.hash
        };
    }

    /**
     * Step 3: Distribute FATHOM to staking contract
     */
    public async distributeToStaking(fathomAmount: string): Promise<string> {
        console.log('[ClankerLPClaimer] Step 3: Distributing to staking contract...');
        console.log(`  Amount: ${ethers.formatEther(fathomAmount)} FATHOM`);

        // Approve staking contract if needed
        const allowance = await this.fathomToken.allowance(
            this.retakeWallet.address,
            this.STAKING_ADDRESS
        );

        if (allowance < BigInt(fathomAmount)) {
            console.log('  Approving FATHOM for staking contract...');
            const approveTx = await this.fathomToken.approve(
                this.STAKING_ADDRESS,
                ethers.MaxUint256
            );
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
    public async claimSwapAndDistribute(): Promise<ClaimRecord> {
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
            const record: ClaimRecord = {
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
            console.log(`   WETH claimed: ${ethers.formatEther(record.wethClaimed)}`);
            console.log(`   FATHOM swapped: ${ethers.formatEther(record.fathomSwapped)}`);
            console.log(`   Claim tx: ${record.claimTxHash}`);
            console.log(`   Swap tx: ${record.swapTxHash}`);
            console.log(`   Distribute tx: ${record.distributeTxHash}`);
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

            return record;
        } catch (error: any) {
            console.error('[ClankerLPClaimer] Error in claim flow:', error.message);
            throw error;
        }
    }

    /**
     * Get claim statistics
     */
    public getStats() {
        const totalWETH = this.claimHistory.reduce(
            (sum, r) => sum + BigInt(r.wethClaimed),
            BigInt(0)
        );

        const totalFathom = this.claimHistory.reduce(
            (sum, r) => sum + BigInt(r.fathomSwapped),
            BigInt(0)
        );

        return {
            totalClaims: this.claimHistory.length,
            totalWETHClaimed: ethers.formatEther(totalWETH),
            totalFathomDistributed: ethers.formatEther(totalFathom),
            retakeWallet: this.retakeWallet.address,
            stakingContract: this.STAKING_ADDRESS,
            positionTokenId: this.POSITION_TOKEN_ID,
            recentClaims: this.claimHistory.slice(-10)
        };
    }
}
