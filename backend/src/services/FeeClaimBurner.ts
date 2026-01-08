import { ethers } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';

const MaxUint128 = BigInt(2) ** BigInt(128) - BigInt(1);
const BURN_ADDRESS = '0x000000000000000000000000000000000000dEaD';

/**
 * FeeClaimBurner - Automated LP fee claiming and burning
 *
 * FLOW:
 * 1. Claim Clanker LP fees (WETH) from Uniswap V3 to RETAKE wallet
 * 2. Calculate 33% of WETH for burn
 * 3. Swap 33% WETH → FATHOM using Uniswap
 * 4. Burn the FATHOM tokens
 * 5. Return transaction details for announcement
 *
 * SECURITY:
 * - Uses RETAKE_PRIVATE_KEY (separate from Fathom wallet)
 * - Complete audit trail
 */

export interface BurnRecord {
    timestamp: number;
    wethClaimed: string;
    wethForBurn: string;
    fathomBurned: string;
    claimTxHash: string;
    swapTxHash: string;
    burnTxHash: string;
}

const HISTORY_FILE = path.join(process.cwd(), 'data', 'fee-claim-burns.json');

export class FeeClaimBurner {
    private provider: ethers.JsonRpcProvider;
    private retakeWallet: ethers.Wallet;
    private positionManager: ethers.Contract;
    private swapRouter: ethers.Contract;
    private weth: ethers.Contract;
    private fathomToken: ethers.Contract;
    private burnHistory: BurnRecord[] = [];
    private burnPercentage: number = 33; // 33% of fees for burn

    // Contract addresses on Base
    private readonly UNISWAP_V3_POSITION_MANAGER = '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1';
    private readonly UNISWAP_V3_SWAP_ROUTER = '0x2626664c2603336E57B271c5C0b26F421741e481';
    private readonly WETH_ADDRESS = '0x4200000000000000000000000000000000000006'; // WETH on Base
    private readonly FATHOM_TOKEN = '0x945320509683cfc75190684a8d258e8711353b07';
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
        'function allowance(address owner, address spender) external view returns (uint256)',
        'function transfer(address to, uint256 amount) external returns (bool)'
    ];

    constructor(
        positionTokenId: number,
        burnPercentage: number = 33,
        rpcUrl: string = 'https://mainnet.base.org'
    ) {
        this.POSITION_TOKEN_ID = positionTokenId;
        this.burnPercentage = burnPercentage;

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

        // Load history
        this.burnHistory = this.loadHistory();

        console.log('[FeeClaimBurner] Initialized');
        console.log(`  RETAKE Wallet: ${this.retakeWallet.address}`);
        console.log(`  Position Token ID: ${this.POSITION_TOKEN_ID}`);
        console.log(`  Burn Percentage: ${this.burnPercentage}%`);
    }

    /**
     * Load burn history from file
     */
    private loadHistory(): BurnRecord[] {
        if (!fs.existsSync(HISTORY_FILE)) {
            return [];
        }

        try {
            const data = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
            return data.burns || [];
        } catch (error: any) {
            console.error('[FeeClaimBurner] Error loading history:', error.message);
            return [];
        }
    }

    /**
     * Save burn history to file
     */
    private saveHistory(): void {
        try {
            const dir = path.dirname(HISTORY_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(
                HISTORY_FILE,
                JSON.stringify({ burns: this.burnHistory.slice(-100) }, null, 2)
            );
        } catch (error: any) {
            console.error('[FeeClaimBurner] Error saving history:', error.message);
        }
    }

    /**
     * Check pending LP fees
     */
    public async checkPendingFees(): Promise<{ token0Fees: string; token1Fees: string; token0: string; token1: string }> {
        console.log('[FeeClaimBurner] Checking pending fees...');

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
    private async claimLPFees(): Promise<{ amount0: string; amount1: string; txHash: string }> {
        console.log('[FeeClaimBurner] Step 1: Claiming LP fees...');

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

        // Check WETH balance after claim
        const wethBalance = await this.weth.balanceOf(this.retakeWallet.address);

        console.log(`  WETH claimed: ${ethers.formatEther(wethBalance)} WETH`);

        return {
            amount0: '0',
            amount1: wethBalance.toString(),
            txHash: receipt.hash
        };
    }

    /**
     * Step 2: Swap WETH → FATHOM on Uniswap V3
     */
    private async swapWETHToFathom(wethAmount: string): Promise<{ fathomOut: string; txHash: string }> {
        console.log('[FeeClaimBurner] Step 2: Swapping WETH → FATHOM...');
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
            fee: 10000, // 1% fee tier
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
     * Step 3: Burn FATHOM tokens
     */
    private async burnFathom(fathomAmount: string): Promise<string> {
        console.log('[FeeClaimBurner] Step 3: Burning FATHOM tokens...');
        console.log(`  Amount: ${ethers.formatEther(fathomAmount)} FATHOM`);

        // Transfer to burn address
        const tx = await this.fathomToken.transfer(BURN_ADDRESS, fathomAmount);
        console.log(`  Burn tx submitted: ${tx.hash}`);

        const receipt = await tx.wait();
        console.log(`  Burn confirmed in block ${receipt.blockNumber}`);
        console.log(`  🔥 FATHOM burned successfully!`);

        return receipt.hash;
    }

    /**
     * Complete flow: Claim → Swap 33% → Burn
     */
    public async claimAndBurn(): Promise<BurnRecord> {
        console.log('[FeeClaimBurner] Starting fee claim and burn flow...');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

        try {
            // Step 1: Claim LP fees
            const claimResult = await this.claimLPFees();

            // Calculate burn amount (33% of WETH)
            const wethForBurn = (BigInt(claimResult.amount1) * BigInt(this.burnPercentage)) / BigInt(100);

            console.log(`  Total WETH claimed: ${ethers.formatEther(claimResult.amount1)}`);
            console.log(`  WETH for burn (${this.burnPercentage}%): ${ethers.formatEther(wethForBurn)}`);

            // Step 2: Swap WETH → FATHOM (only the burn amount)
            const swapResult = await this.swapWETHToFathom(wethForBurn.toString());

            // Step 3: Burn the FATHOM
            const burnTxHash = await this.burnFathom(swapResult.fathomOut);

            // Record in history
            const record: BurnRecord = {
                timestamp: Date.now(),
                wethClaimed: claimResult.amount1,
                wethForBurn: wethForBurn.toString(),
                fathomBurned: swapResult.fathomOut,
                claimTxHash: claimResult.txHash,
                swapTxHash: swapResult.txHash,
                burnTxHash
            };

            this.burnHistory.push(record);
            this.saveHistory();

            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log('✅ Burn flow completed successfully!');
            console.log(`   WETH claimed: ${ethers.formatEther(record.wethClaimed)}`);
            console.log(`   WETH for burn (${this.burnPercentage}%): ${ethers.formatEther(record.wethForBurn)}`);
            console.log(`   FATHOM burned: ${ethers.formatEther(record.fathomBurned)}`);
            console.log(`   Claim tx: ${record.claimTxHash}`);
            console.log(`   Swap tx: ${record.swapTxHash}`);
            console.log(`   Burn tx: ${record.burnTxHash}`);
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

            return record;
        } catch (error: any) {
            console.error('[FeeClaimBurner] Error in burn flow:', error.message);
            throw error;
        }
    }

    /**
     * Get burn statistics
     */
    public getStats() {
        const totalWETH = this.burnHistory.reduce(
            (sum, r) => sum + BigInt(r.wethClaimed),
            BigInt(0)
        );

        const totalWETHBurned = this.burnHistory.reduce(
            (sum, r) => sum + BigInt(r.wethForBurn),
            BigInt(0)
        );

        const totalFathomBurned = this.burnHistory.reduce(
            (sum, r) => sum + BigInt(r.fathomBurned),
            BigInt(0)
        );

        return {
            totalBurns: this.burnHistory.length,
            totalWETHClaimed: ethers.formatEther(totalWETH),
            totalWETHBurned: ethers.formatEther(totalWETHBurned),
            totalFathomBurned: ethers.formatEther(totalFathomBurned),
            burnPercentage: this.burnPercentage,
            retakeWallet: this.retakeWallet.address,
            positionTokenId: this.POSITION_TOKEN_ID,
            recentBurns: this.burnHistory.slice(-10)
        };
    }
}
