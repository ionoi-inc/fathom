import { IGnosisService } from './interfaces';
import { Market, Position, TradeQuote } from '../types/prediction';
import { parseEther, formatEther } from 'viem';

export class MockGnosisService implements IGnosisService {
    private markets: Map<string, Market> = new Map();
    private positions: Map<string, Position[]> = new Map(); // key `${marketId}-${user}`

    constructor() {
        this.seedMockData();
    }

    private seedMockData() {
        // Seed a ETH price market
        const ethId = '0xMockEthMarket';
        this.markets.set(ethId, {
            id: ethId,
            conditionId: '0xCondition1',
            questionId: '0xQuestion1',
            collateralToken: '0xFathom',
            outcomes: ['YES', 'NO'],
            resolutionTimestamp: Math.floor(Date.now() / 1000) + 86400, // 24h
            status: 'OPEN',
            liquidity: parseEther('100000'), // 100k FATHOM Liquidity
            question: 'Will ETH break $4000 before February?',
            description: 'Binary market resolving based on Binance ETH/USDT price.',
            category: 'CRYPTO'
        });

        // Seed a GPT-5 market
        const gptId = '0xMockGptMarket';
        this.markets.set(gptId, {
            id: gptId,
            conditionId: '0xCondition2',
            questionId: '0xQuestion2',
            collateralToken: '0xFathom',
            outcomes: ['Q1', 'LATER'],
            resolutionTimestamp: Math.floor(Date.now() / 1000) + 172800, // 48h
            status: 'OPEN',
            liquidity: parseEther('50000'), // 50k FATHOM
            question: 'GPT-5 Announcement Date',
            description: 'Resolves YES if OpenAI announces GPT-5 release before March 31.',
            category: 'TECH'
        });
    }

    async getMarket(marketAddress: string): Promise<Market | null> {
        return this.markets.get(marketAddress) || null;
    }

    async getMarketState(marketAddress: string): Promise<Market> {
        const market = this.markets.get(marketAddress);
        if (!market) throw new Error('Market not found');
        return market;
    }

    async getCurrentOdds(marketAddress: string): Promise<number[]> {
        // Mock randomized odds that slightly fluctuate
        // deterministic based on time to not be completely random in loops
        const baseYes = 0.65;
        const noise = (Date.now() % 100) / 1000; // 0.00-0.09
        const yes = baseYes + (Math.random() > 0.5 ? noise : -noise);
        const no = 1 - yes;
        return [yes, no];
    }

    async getUserPosition(marketAddress: string, userAddress: string): Promise<Position[]> {
        const key = `${marketAddress}-${userAddress}`;
        return this.positions.get(key) || [];
    }

    async buildBuyTx(marketAddress: string, outcomeIndex: number, investmentAmount: bigint): Promise<any> {
        // In a real implementation, this returns transaction data.
        // For the mock, we can just log and "pretend" we returned a tx object.
        console.log(`[MockGnosis] Building BUY tx for Market ${marketAddress}, Outcome ${outcomeIndex}, Amount ${formatEther(investmentAmount)} FATHOM`);
        return {
            to: marketAddress,
            data: '0xMockBuyData',
            value: 0
        };
    }

    async buildSellTx(marketAddress: string, outcomeIndex: number, returnAmount: bigint): Promise<any> {
        console.log(`[MockGnosis] Building SELL tx for Market ${marketAddress}, Outcome ${outcomeIndex}, Amount ${returnAmount} Shares`);
        return {
            to: marketAddress,
            data: '0xMockSellData',
            value: 0
        };
    }

    async getQuote(marketAddress: string, outcomeIndex: number, amountIn: bigint): Promise<TradeQuote> {
        // Simple CPMM calc simulation position
        // If odds are 0.65, buying 100 FATHOM gets you approx ~100 / 0.65 shares minus fees
        const odds = (await this.getCurrentOdds(marketAddress))[outcomeIndex];
        const fee = (amountIn * BigInt(2)) / BigInt(100); // 2%
        const amountAfterFee = amountIn - fee;

        // Rough approx: shares = investment / probability
        // Real CPMM is ln(odds) changes.. simplified for mock:
        // sharesOut = amountAfterFee * (1 / odds)
        const sharesOut = Number(formatEther(amountAfterFee)) / odds;

        return {
            marketId: marketAddress,
            outcomeIndex,
            amountIn,
            fee,
            minSharesOut: parseEther(sharesOut.toFixed(18))
        };
    }
}
