import { Action, HandlerCallback, IAgentRuntime, Memory, State } from '@elizaos/core';

/**
 * Custom Eliza Action: Generate Trading Signal
 *
 * This action allows The Architect or The Hunter to analyze market data
 * and generate trading signals based on their personality traits.
 */

interface SignalContent {
    symbol: string;
    action: 'BUY' | 'SELL' | 'WATCH' | 'AVOID';
    confidence: number;
    reasoning: string;
    position_size?: number;
    timestamp: number;
}

export const generateSignalAction: Action = {
    name: 'GENERATE_SIGNAL',
    similes: [
        'ANALYZE_MARKET',
        'CREATE_SIGNAL',
        'EVALUATE_OPPORTUNITY',
        'ASSESS_TRADE',
        'GENERATE_TRADING_SIGNAL'
    ],
    description: 'Analyzes market data and generates a trading signal with confidence level and reasoning',

    validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
        // Check if the message is requesting signal generation
        const text = message.content.text?.toLowerCase() || '';

        const signalKeywords = [
            'signal',
            'analyze',
            'should we trade',
            'what do you think about',
            'opportunity',
            'market analysis',
            'buy',
            'sell'
        ];

        return signalKeywords.some(keyword => text.includes(keyword));
    },

    handler: async (
        runtime: IAgentRuntime,
        message: Memory,
        state: State | undefined,
        options: any,
        callback?: HandlerCallback
    ): Promise<void> => {
        console.log(`[${runtime.character.name}] Generating signal...`);

        // Extract symbol/token from message
        const text = message.content.text || '';
        const symbolMatch = text.match(/\$([A-Z]+)/i) || text.match(/([A-Z]{2,10})/);
        const symbol = symbolMatch ? symbolMatch[1].toUpperCase() : 'UNKNOWN';

        // Determine confidence threshold based on character
        const isArchitect = runtime.character.name === 'The Architect';
        const confidenceThreshold = isArchitect ? 70 : 55;

        // Simulate market analysis (in real implementation, this would call actual services)
        const mockConfidence = Math.floor(Math.random() * 40) + 50; // 50-90%
        const meetsThreshold = mockConfidence >= confidenceThreshold;

        // Generate action based on confidence and character personality
        let action: 'BUY' | 'SELL' | 'WATCH' | 'AVOID';
        let reasoning: string;
        let positionSize: number;

        if (meetsThreshold) {
            action = 'BUY';
            positionSize = isArchitect ? 1.4 : 2.2; // Architect: conservative, Hunter: aggressive
            reasoning = isArchitect
                ? `Confidence at ${mockConfidence}% exceeds our 70% threshold. Risk parameters validated. Position sizing calculated at ${positionSize}x base allocation. Technical indicators aligned.`
                : `${mockConfidence}% confidence with momentum building. Moving fast before the crowd notices. ${positionSize}x position - fortune favors the bold.`;
        } else {
            action = 'WATCH';
            positionSize = 0;
            reasoning = isArchitect
                ? `Confidence at ${mockConfidence}% below our 70% threshold. Recommend WATCH status pending additional confirmation. Will re-evaluate when technical signals strengthen.`
                : `Only ${mockConfidence}% confidence. Even I need better odds than this. Watching for entry. Will strike when signal strengthens past ${confidenceThreshold}%.`;
        }

        const signalContent: SignalContent = {
            symbol,
            action,
            confidence: mockConfidence,
            reasoning,
            position_size: positionSize,
            timestamp: Date.now()
        };

        // Create        // Store signal in memory
        // v1.7.2: createMemory(memory, tableName, unique)
        await runtime.createMemory({
            entityId: message.entityId,
            agentId: runtime.agentId,
            roomId: message.roomId,
            content: {
                text: `Generated ${action} signal for ${symbol}`, // Reverted to original variable names
                action: 'signal_generated', // Reverted to original action name
                metadata: signalContent // Reverted to original variable name
            }
        } as Memory, 'messages');

        // Generate response based on character personality
        const response = isArchitect
            ? `**[SIGNAL GENERATED]**\n\n` +
            `**Asset**: ${symbol}\n` +
            `**Action**: ${action}\n` +
            `**Confidence**: ${mockConfidence}%\n` +
            `**Position Size**: ${positionSize}x base\n\n` +
            `**Analysis**: ${reasoning}`
            : `**[SIGNAL: ${action}]**\n\n` +
            `${symbol} - ${mockConfidence}% confidence\n` +
            `${action === 'BUY' ? `Strike with ${positionSize}x position` : 'Holding fire'}\n\n` +
            `${reasoning}`;

        if (callback) {
            callback({
                text: response,
                action: 'GENERATE_SIGNAL',
                metadata: signalContent
            });
        }

        console.log(`[${runtime.character.name}] Signal generated: ${action} ${symbol} @ ${mockConfidence}%`);
    },

    examples: [
        [
            { name: '{{user1}}',
                content: {
                    text: 'What do you think about $ETH right now?'
                }
            },
            { name: '{{agent}}',
                content: {
                    text: 'Analyzing ETH... Confidence at 68%. Position sizing calculated at 1.4x base. Recommend WATCH status pending additional confirmation.',
                    action: 'GENERATE_SIGNAL'
                }
            }
        ],
        [
            { name: '{{user1}}',
                content: {
                    text: 'Should we buy SOL?'
                }
            },
            { name: '{{agent}}',
                content: {
                    text: 'SOL signal: 72% confidence with strong momentum. Moving in with 2.2x position. The market is turning - we strike now.',
                    action: 'GENERATE_SIGNAL'
                }
            }
        ]
    ]
};

export default generateSignalAction;
