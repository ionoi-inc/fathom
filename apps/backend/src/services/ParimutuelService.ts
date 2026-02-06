import { ethers } from 'ethers';
import { BASE_RPC_URL, FATHOM_TOKEN_ADDRESS } from './constants';

/**
 * ParimutuelService - Contract wrapper for ParimutuelMarket
 * 
 * Provides read/write access to the prediction market contract for:
 * - Listing active markets
 * - Getting market details and odds
 * - Placing bets (requires linked wallet)
 * - Claiming winnings
 */

// Market struct matching the contract
export interface Market {
    id: number;
    question: string;
    description: string;
    yesPool: bigint;
    noPool: bigint;
    endTime: Date;
    createdAt: Date;
    creator: string;
    resolved: boolean;
    outcome: boolean;
    paused: boolean;
    cancelled: boolean;
    totalBettors: number;
    totalClaimed: bigint;
}

export interface MarketOdds {
    yesOdds: number;      // Implied odds for YES (scaled by 100)
    noOdds: number;       // Implied odds for NO (scaled by 100)
    yesPercent: number;   // Percentage in YES pool (0-100)
    noPercent: number;    // Percentage in NO pool (0-100)
}

export interface UserPosition {
    yesBet: bigint;
    noBet: bigint;
    potentialPayout: bigint;
}

// Minimal ABI for read operations (no private key needed)
const PARIMUTUEL_READ_ABI = [
    'function marketCount() view returns (uint256)',
    'function getMarket(uint256 marketId) view returns (tuple(string question, string description, uint256 yesPool, uint256 noPool, uint256 endTime, uint256 createdAt, address creator, bool resolved, bool outcome, bool paused, bool cancelled, uint256 totalBettors, uint256 totalClaimed))',
    'function getCurrentOdds(uint256 marketId) view returns (uint256 yesOdds, uint256 noOdds, uint256 yesPercent, uint256 noPercent)',
    'function getUserPosition(uint256 marketId, address user) view returns (uint256 yesBet, uint256 noBet, uint256 potentialPayout)',
    'function getActiveMarkets(uint256 offset, uint256 limit) view returns (uint256[])',
    'function getActiveMarketCount() view returns (uint256)',
    'function fathomToken() view returns (address)',
    'function fathomNFT() view returns (address)',
    'function MIN_BET() view returns (uint256)',
    'function maxBetPerUser() view returns (uint256)'
];

// Write operations ABI (requires signer)
const PARIMUTUEL_WRITE_ABI = [
    ...PARIMUTUEL_READ_ABI,
    'function placeBet(uint256 marketId, bool isYes, uint256 amount)',
    'function claimWinnings(uint256 marketId)',
    'function claimRefund(uint256 marketId)'
];

// ERC20 ABI for token approval
const ERC20_ABI = [
    'function approve(address spender, uint256 amount) returns (bool)',
    'function allowance(address owner, address spender) view returns (uint256)',
    'function balanceOf(address account) view returns (uint256)'
];

export class ParimutuelService {
    private provider: ethers.JsonRpcProvider;
    private contractAddress: string;
    private readContract: ethers.Contract;
    private tokenContract: ethers.Contract;
    private marketCache: Map<number, { market: Market; timestamp: number }> = new Map();
    private readonly CACHE_TTL_MS = 30000; // 30 second cache

    constructor(contractAddress: string, rpcUrl: string = BASE_RPC_URL) {
        this.contractAddress = contractAddress;
        this.provider = new ethers.JsonRpcProvider(rpcUrl);
        this.readContract = new ethers.Contract(
            contractAddress,
            PARIMUTUEL_READ_ABI,
            this.provider
        );
        this.tokenContract = new ethers.Contract(
            FATHOM_TOKEN_ADDRESS,
            ERC20_ABI,
            this.provider
        );

        console.log(`[ParimutuelService] Initialized for contract: ${contractAddress}`);
    }

    // ==================== READ OPERATIONS ====================

    /**
     * Get the total number of markets created
     */
    async getMarketCount(): Promise<number> {
        const count = await this.readContract.marketCount();
        return Number(count);
    }

    /**
     * Get the number of currently active markets
     */
    async getActiveMarketCount(): Promise<number> {
        const count = await this.readContract.getActiveMarketCount();
        return Number(count);
    }

    /**
     * Get active market IDs with pagination
     */
    async getActiveMarketIds(offset: number = 0, limit: number = 20): Promise<number[]> {
        const ids = await this.readContract.getActiveMarkets(offset, limit);
        return ids.map((id: bigint) => Number(id));
    }

    /**
     * Get full market details by ID
     */
    async getMarket(marketId: number): Promise<Market> {
        // Check cache first
        const cached = this.marketCache.get(marketId);
        if (cached && Date.now() - cached.timestamp < this.CACHE_TTL_MS) {
            return cached.market;
        }

        const raw = await this.readContract.getMarket(marketId);

        const market: Market = {
            id: marketId,
            question: raw.question,
            description: raw.description,
            yesPool: raw.yesPool,
            noPool: raw.noPool,
            endTime: new Date(Number(raw.endTime) * 1000),
            createdAt: new Date(Number(raw.createdAt) * 1000),
            creator: raw.creator,
            resolved: raw.resolved,
            outcome: raw.outcome,
            paused: raw.paused,
            cancelled: raw.cancelled,
            totalBettors: Number(raw.totalBettors),
            totalClaimed: raw.totalClaimed
        };

        // Cache the result
        this.marketCache.set(marketId, { market, timestamp: Date.now() });

        return market;
    }

    /**
     * Get all active markets with full details
     */
    async getActiveMarkets(offset: number = 0, limit: number = 20): Promise<Market[]> {
        const ids = await this.getActiveMarketIds(offset, limit);
        const markets = await Promise.all(ids.map(id => this.getMarket(id)));
        return markets;
    }

    /**
     * Get current odds for a market
     */
    async getCurrentOdds(marketId: number): Promise<MarketOdds> {
        const [yesOdds, noOdds, yesPercent, noPercent] = await this.readContract.getCurrentOdds(marketId);
        return {
            yesOdds: Number(yesOdds),
            noOdds: Number(noOdds),
            yesPercent: Number(yesPercent),
            noPercent: Number(noPercent)
        };
    }

    /**
     * Get user's position in a market
     */
    async getUserPosition(marketId: number, walletAddress: string): Promise<UserPosition> {
        const [yesBet, noBet, potentialPayout] = await this.readContract.getUserPosition(marketId, walletAddress);
        return { yesBet, noBet, potentialPayout };
    }

    /**
     * Get minimum bet amount (in wei)
     */
    async getMinBet(): Promise<bigint> {
        return await this.readContract.MIN_BET();
    }

    /**
     * Get maximum bet per user (in wei)
     */
    async getMaxBetPerUser(): Promise<bigint> {
        return await this.readContract.maxBetPerUser();
    }

    /**
     * Check if user has enough FTHM balance for a bet
     */
    async checkBalance(walletAddress: string, amount: bigint): Promise<boolean> {
        const balance = await this.tokenContract.balanceOf(walletAddress);
        return balance >= amount;
    }

    // ==================== WRITE OPERATIONS ====================

    /**
     * Place a bet on a market
     * @param marketId - Market ID to bet on
     * @param isYes - true for YES, false for NO
     * @param amount - Amount in FTHM (wei)
     * @param signer - Connected wallet signer
     * @returns Transaction hash
     */
    async placeBet(
        marketId: number,
        isYes: boolean,
        amount: bigint,
        signer: ethers.Wallet
    ): Promise<string> {
        const contract = new ethers.Contract(
            this.contractAddress,
            PARIMUTUEL_WRITE_ABI,
            signer
        );

        const token = new ethers.Contract(
            FATHOM_TOKEN_ADDRESS,
            ERC20_ABI,
            signer
        );

        // Check and approve if needed
        const allowance = await token.allowance(signer.address, this.contractAddress);
        if (allowance < amount) {
            console.log('[ParimutuelService] Approving FTHM spend...');
            const approveTx = await token.approve(this.contractAddress, ethers.MaxUint256);
            await approveTx.wait();
            console.log('[ParimutuelService] Approval confirmed');
        }

        // Place the bet
        console.log(`[ParimutuelService] Placing bet: Market ${marketId}, ${isYes ? 'YES' : 'NO'}, ${ethers.formatEther(amount)} FTHM`);
        const tx = await contract.placeBet(marketId, isYes, amount);
        const receipt = await tx.wait();

        // Invalidate cache for this market
        this.marketCache.delete(marketId);

        console.log(`[ParimutuelService] Bet placed! TX: ${receipt.hash}`);
        return receipt.hash;
    }

    /**
     * Claim winnings from a resolved market
     */
    async claimWinnings(marketId: number, signer: ethers.Wallet): Promise<string> {
        const contract = new ethers.Contract(
            this.contractAddress,
            PARIMUTUEL_WRITE_ABI,
            signer
        );

        console.log(`[ParimutuelService] Claiming winnings for market ${marketId}...`);
        const tx = await contract.claimWinnings(marketId);
        const receipt = await tx.wait();

        console.log(`[ParimutuelService] Winnings claimed! TX: ${receipt.hash}`);
        return receipt.hash;
    }

    /**
     * Claim refund from a cancelled market
     */
    async claimRefund(marketId: number, signer: ethers.Wallet): Promise<string> {
        const contract = new ethers.Contract(
            this.contractAddress,
            PARIMUTUEL_WRITE_ABI,
            signer
        );

        console.log(`[ParimutuelService] Claiming refund for market ${marketId}...`);
        const tx = await contract.claimRefund(marketId);
        const receipt = await tx.wait();

        console.log(`[ParimutuelService] Refund claimed! TX: ${receipt.hash}`);
        return receipt.hash;
    }

    // ==================== FORMATTED OUTPUT ====================

    /**
     * Format market for Telegram display
     */
    formatMarketForTelegram(market: Market, odds: MarketOdds): string {
        const now = new Date();
        const timeLeft = market.endTime.getTime() - now.getTime();
        const hoursLeft = Math.max(0, Math.floor(timeLeft / (1000 * 60 * 60)));
        const daysLeft = Math.floor(hoursLeft / 24);

        const timeStr = daysLeft > 0
            ? `${daysLeft}d ${hoursLeft % 24}h`
            : `${hoursLeft}h`;

        const totalPool = market.yesPool + market.noPool;
        const poolStr = ethers.formatEther(totalPool);

        let status = '🟢';
        if (market.resolved) status = market.outcome ? '✅ YES won' : '❌ NO won';
        else if (market.paused) status = '⏸️ Paused';
        else if (market.cancelled) status = '🚫 Cancelled';
        else if (timeLeft <= 0) status = '⏰ Ended';

        return `#${market.id} ${status}
❓ ${market.question}
📊 YES ${odds.yesPercent}% / NO ${odds.noPercent}%
💰 Pool: ${Number(poolStr).toLocaleString(undefined, { maximumFractionDigits: 0 })} FTHM
⏱️ ${timeLeft > 0 ? `Ends in ${timeStr}` : 'Ended'}`;
    }

    /**
     * Format odds for display
     */
    formatOdds(odds: MarketOdds): string {
        return `YES ${odds.yesPercent}% (${(odds.yesOdds / 100).toFixed(2)}x) / NO ${odds.noPercent}% (${(odds.noOdds / 100).toFixed(2)}x)`;
    }

    /**
     * Format user position for display
     */
    formatPosition(position: UserPosition, marketResolved: boolean, marketOutcome: boolean): string {
        const yesBet = ethers.formatEther(position.yesBet);
        const noBet = ethers.formatEther(position.noBet);
        const payout = ethers.formatEther(position.potentialPayout);

        let status = '';
        if (marketResolved) {
            const userWon = (marketOutcome && position.yesBet > BigInt(0)) || (!marketOutcome && position.noBet > BigInt(0));
            status = userWon ? '🏆 YOU WON!' : '😢 Lost';
        }

        return `Your Position:
• YES: ${Number(yesBet).toLocaleString()} FTHM
• NO: ${Number(noBet).toLocaleString()} FTHM
• Potential Payout: ${Number(payout).toLocaleString()} FTHM
${status}`;
    }

    /**
     * Clear the market cache
     */
    clearCache(): void {
        this.marketCache.clear();
    }
}

// Singleton instance (requires contract address from env)
let parimutuelServiceInstance: ParimutuelService | null = null;

export function getParimutuelService(): ParimutuelService | null {
    if (!parimutuelServiceInstance) {
        const contractAddress = process.env.PARIMUTUEL_CONTRACT_ADDRESS;
        if (!contractAddress) {
            console.warn('[ParimutuelService] PARIMUTUEL_CONTRACT_ADDRESS not set');
            return null;
        }
        parimutuelServiceInstance = new ParimutuelService(contractAddress);
    }
    return parimutuelServiceInstance;
}
