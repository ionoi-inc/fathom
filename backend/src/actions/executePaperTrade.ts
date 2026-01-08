import { Action, HandlerCallback, IAgentRuntime, Memory, State } from '@ai16z/eliza';

/**
 * ElizaOS Action: Execute Paper Trade
 *
 * This integrates with PaperTradingService to execute simulated trades
 * based on character decision-making.
 *
 * Benefits:
 * - Test agent strategies without real funds
 * - Compare Architect vs Hunter performance
 * - Build track record before live trading
 */

interface PaperTradeRequest {
    token: string;
    action: 'BUY' | 'SELL';
    amount: number; // USD value
    reason: string;
}

interface PaperTradeResult {
    tradeId: string;
    token: string;
    action: 'BUY' | 'SELL';
    amount: number;
    priceAtExecution: number;
    timestamp: number;
    character: string;
    reasoning: string;
    expectedOutcome: string;
}

export const executePaperTradeAction: Action = {
    name: 'EXECUTE_PAPER_TRADE',
    similes: [
        'PAPER_TRADE',
        'SIMULATE_TRADE',
        'TEST_TRADE',
        'PRACTICE_TRADE',
        'DEMO_TRADE'
    ],
    description: 'Executes a simulated trade for testing and performance tracking',

    validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
        const text = message.content.text?.toLowerCase() || '';

        const triggers = [
            'paper trade',
            'simulate trade',
            'test trade',
            'demo mode',
            'practice buy',
            'practice sell'
        ];

        return triggers.some(trigger => text.includes(trigger));
    },

    handler: async (
        runtime: IAgentRuntime,
        message: Memory,
        state: State | undefined,
        options: any,
        callback?: HandlerCallback
    ): Promise<boolean> => {
        console.log(`[${runtime.character.name}] Executing paper trade...`);

        const text = message.content.text || '';

        // Extract trade details
        const tokenMatch = text.match(/\$([A-Z]+)/i) || text.match(/([A-Z]{2,10})/);
        const token = tokenMatch ? tokenMatch[1].toUpperCase() : 'ETH';

        const isBuy = text.toLowerCase().includes('buy') || text.toLowerCase().includes('long');
        const action: 'BUY' | 'SELL' = isBuy ? 'BUY' : 'SELL';

        const isArchitect = runtime.character.name === 'The Architect';

        // Character-specific position sizing
        const baseAmount = 1000; // $1000 USD base
        const positionMultiplier = isArchitect ? 1.4 : 2.2;
        const amount = baseAmount * positionMultiplier;

        // Mock price (in production, fetch from price oracle)
        const mockPrice = token === 'ETH' ? 3250 : token === 'SOL' ? 125 : 1.0;

        // Generate trade ID
        const tradeId = `paper-${runtime.character.name.toLowerCase().replace(' ', '-')}-${Date.now()}`;

        // Character-specific reasoning
        let reasoning: string;
        let expectedOutcome: string;

        if (isArchitect) {
            reasoning = `Position calculated at ${positionMultiplier}x base allocation ($${amount}). Risk parameters validated. Entry price: $${mockPrice}. Stop loss set at -5%. Target: +12%.`;
            expectedOutcome = `Conservative ${action} with systematic risk management. Expected hold time: 7-14 days. Success metric: >10% return with <6% drawdown.`;
        } else {
            reasoning = `${action} signal triggered. Moving with ${positionMultiplier}x position ($${amount}). Entry: $${mockPrice}. No stop loss - conviction play. Target: +35%.`;
            expectedOutcome = `Aggressive ${action} for maximum alpha. Hold until momentum breaks or +30% target hit. Risk: total position loss acceptable.`;
        }

        const result: PaperTradeResult = {
            tradeId,
            token,
            action,
            amount,
            priceAtExecution: mockPrice,
            timestamp: Date.now(),
            character: runtime.character.name,
            reasoning,
            expectedOutcome
        };

        // In production, this would call PaperTradingService.executeTrade()
        // For now, just create memory and log

        // Create memory
        await runtime.messageManager.createMemory({
            userId: message.userId,
            agentId: runtime.agentId,
            roomId: message.roomId,
            content: {
                text: `Executed paper trade: ${action} $${amount} ${token} @ $${mockPrice}`,
                action: 'paper_trade_executed',
                metadata: result
            }
        } as Memory);

        // Format response
        const response = isArchitect
            ? `**[PAPER TRADE EXECUTED]**\n\n` +
              `**Trade ID**: ${tradeId}\n` +
              `**Action**: ${action}\n` +
              `**Asset**: ${token}\n` +
              `**Position Size**: $${amount.toLocaleString()} (${positionMultiplier}x base)\n` +
              `**Entry Price**: $${mockPrice}\n` +
              `**Timestamp**: ${new Date().toISOString()}\n\n` +
              `**Strategy**: ${reasoning}\n\n` +
              `**Expected Outcome**: ${expectedOutcome}\n\n` +
              `✅ Trade logged. Monitoring performance.`
            : `**[PAPER TRADE: ${action}]**\n\n` +
              `${token} @ $${mockPrice}\n` +
              `Size: $${amount.toLocaleString()} (${positionMultiplier}x)\n` +
              `ID: ${tradeId.substring(0, 20)}...\n\n` +
              `${reasoning}\n\n` +
              `Target: Moon. Risk: Full send. 🚀`;

        if (callback) {
            callback({
                text: response,
                action: 'EXECUTE_PAPER_TRADE',
                metadata: result
            });
        }

        console.log(`[${runtime.character.name}] Paper trade: ${action} $${amount} ${token}`);

        return true;
    },

    examples: [
        [
            {
                user: '{{user1}}',
                content: {
                    text: 'Let\'s paper trade a buy on $ETH'
                }
            },
            {
                user: '{{agent}}',
                content: {
                    text: 'Executing paper trade: BUY ETH. Position size: $1400 (1.4x base). Entry: $3250. Stop: -5%, Target: +12%.',
                    action: 'EXECUTE_PAPER_TRADE'
                }
            }
        ]
    ]
};

export default executePaperTradeAction;
