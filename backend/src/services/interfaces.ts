import { Market, Position, TradeQuote } from '../types/prediction';

// Wrapper for the Gnosis Conditional Tokens + FPMM Smart Contracts
export interface IGnosisService {
    // Read-Only
    getMarket(marketAddress: string): Promise<Market | null>;
    getMarketState(marketAddress: string): Promise<Market>;
    getCurrentOdds(marketAddress: string): Promise<number[]>; // [0.65, 0.35]
    getUserPosition(marketAddress: string, userAddress: string): Promise<Position[]>;

    // Transactions (Returns Call Data usually, but here we might abstract for Agent)
    // For Agent, we might want it to actually EXECUTE or return the tx object.
    // Since this is backend, we'll assume it returns the transaction data/object to be signed.
    buildBuyTx(
        marketAddress: string,
        outcomeIndex: number,
        investmentAmount: bigint
    ): Promise<any>; // 'any' for now, ideally specific TransactionRequest type

    buildSellTx(
        marketAddress: string,
        outcomeIndex: number,
        returnAmount: bigint
    ): Promise<any>;

    getQuote(
        marketAddress: string,
        outcomeIndex: number,
        amountIn: bigint
    ): Promise<TradeQuote>;
}

// The Agent's "Brain" for prediction markets
export interface IAgentTrader {
    // The main loop trigger
    evaluateMarket(market: Market): Promise<void>;

    // Internal Analysis
    calculateProbability(market: Market): Promise<number[]>;

    // Execution Logic
    // Kelly Criterion usage to determine bet size
    amountToBet(confidence: number, currentOdds: number, budget: bigint): bigint;
}
