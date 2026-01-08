export interface Market {
    id: string; // FPMM Address
    conditionId: string; // Gnosis CTF Condition ID
    questionId: string; // The oracle question ID
    collateralToken: string; // FATHOM Address
    outcomes: string[]; // ["YES", "NO"] or ["A", "B", "C"]
    resolutionTimestamp: number; // Unix timestamp
    status: 'OPEN' | 'PAUSED' | 'CLOSED' | 'RESOLVED';
    liquidity: bigint; // Total FATHOM in AMM

    // Metadata
    question: string;
    description: string;
    category: string;
}

export interface Position {
    account: string;
    marketId: string;
    outcomeIndex: number; // 0 for YES, 1 for NO
    shares: bigint;
    invested: bigint; // FATHOM spent
}

export interface TradeQuote {
    marketId: string;
    outcomeIndex: number;
    amountIn: bigint;
    minSharesOut: bigint; // Slippage protection
    fee: bigint;
}
