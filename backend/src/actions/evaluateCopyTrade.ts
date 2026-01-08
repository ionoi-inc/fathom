import { Action, HandlerCallback, IAgentRuntime, Memory, State } from '@ai16z/eliza';
import { CopyTradeOpportunityEngine, CopyTradeOpportunity as EngineOpportunity } from '../services/CopyTradeOpportunityEngine';

/**
 * ElizaOS Action: Evaluate Copy Trade Opportunity
 *
 * This integrates with CopyTradeOpportunityEngine and adds character-specific
 * decision-making on whether to copy a trade.
 *
 * Key differences:
 * - Architect: 70% confidence threshold, conservative position sizing
 * - Hunter: 55% confidence threshold, aggressive position sizing
 */

interface CopyTradeOpportunity {
    walletAddress: string;
    walletName?: string;
    token: string;
    tokenAddress: string;
    action: 'BUY' | 'SELL';
    amount: number;
    priceImpact: number;
    confidence: number; // From opportunity engine
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
    walletPerformance: {
        winRate: number;
        avgReturn: number;
        totalTrades: number;
    };
}

interface CopyTradeDecision {
    shouldCopy: boolean;
    confidence: number;
    positionSize: number; // Multiplier (1x = match size, 2x = double, etc.)
    reasoning: string;
    riskAssessment: string;
}

export const evaluateCopyTradeAction: Action = {
    name: 'EVALUATE_COPY_TRADE',
    similes: [
        'COPY_TRADE_DECISION',
        'EVALUATE_TRADE',
        'SHOULD_COPY',
        'COPY_SIGNAL',
        'FOLLOW_WALLET'
    ],
    description: 'Evaluates whether to copy a trade based on character risk profile',

    validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
        const text = message.content.text?.toLowerCase() || '';

        const triggers = [
            'copy trade',
            'should we copy',
            'follow this wallet',
            'copy this trade',
            'evaluate trade',
            'wallet signal'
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
        console.log(`[${runtime.character.name}] Evaluating copy trade opportunity...`);

        // Initialize the opportunity engine with required dependencies
        // NOTE: These services need to be initialized - for now we'll use a simpler approach
        // TODO: Pass these as dependencies or initialize properly
        let opportunities: EngineOpportunity[] = [];

        try {
            // TODO: Initialize CopyTradeOpportunityEngine with proper dependencies
            // For now, skip real opportunities and use mock data
            console.log(`[${runtime.character.name}] CopyTradeOpportunityEngine requires dependencies - using mock data for now`);
            // const engine = new CopyTradeOpportunityEngine(sentimentService, monitoringService, babylonIntegration, fathomService);
            // opportunities = await engine.getTopOpportunities({ limit: 5 });
        } catch (error: any) {
            console.error(`[${runtime.character.name}] Error fetching opportunities:`, error.message);
        }

        // If no opportunities found, use mock data
        let mockOpportunity: CopyTradeOpportunity;

        if (opportunities.length > 0) {
            // Convert engine opportunity to our format
            const engineOpp = opportunities[0];
            mockOpportunity = {
                walletAddress: engineOpp.tokenAddress, // Will need wallet tracking
                walletName: undefined,
                token: engineOpp.tokenSymbol,
                tokenAddress: engineOpp.tokenAddress,
                action: engineOpp.recommendation === 'STRONG_BUY' || engineOpp.recommendation === 'BUY' ? 'BUY' : 'SELL',
                amount: 0, // Engine doesn't provide amount
                priceImpact: 0,
                confidence: engineOpp.confidenceScore,
                riskLevel: engineOpp.riskLevel,
                walletPerformance: {
                    winRate: engineOpp.sentimentSignals.averageSentiment, // Approximation
                    avgReturn: 0.2,
                    totalTrades: engineOpp.sentimentSignals.users.length * 10 // Approximation
                }
            };
        } else {
            // Fallback to mock data
            mockOpportunity = {
                walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
                walletName: 'degen.eth',
                token: 'ETH',
                tokenAddress: '0x...',
                action: 'BUY',
                amount: 5.2,
                priceImpact: 0.3,
                confidence: Math.floor(Math.random() * 40) + 50, // 50-90%
                riskLevel: Math.random() > 0.5 ? 'MEDIUM' : 'HIGH',
                walletPerformance: {
                    winRate: 0.68,
                    avgReturn: 0.23,
                    totalTrades: 142
                }
            };
        }

        const isArchitect = runtime.character.name === 'The Architect';

        // Character-specific thresholds
        const confidenceThreshold = isArchitect ? 70 : 55;
        const basePositionSize = isArchitect ? 1.0 : 1.5; // Architect: match size, Hunter: 1.5x

        // Decision logic
        const meetsConfidence = mockOpportunity.confidence >= confidenceThreshold;
        const goodWinRate = mockOpportunity.walletPerformance.winRate >= 0.6;
        const acceptableRisk = isArchitect
            ? mockOpportunity.riskLevel !== 'HIGH' // Architect avoids HIGH risk
            : true; // Hunter accepts all risk levels

        const shouldCopy = meetsConfidence && goodWinRate && acceptableRisk;

        let positionSize = 0;
        let reasoning = '';
        let riskAssessment = '';

        if (isArchitect) {
            // ARCHITECT: Conservative evaluation
            if (shouldCopy) {
                positionSize = basePositionSize;
                reasoning = `Wallet performance validated: ${(mockOpportunity.walletPerformance.winRate * 100).toFixed(0)}% win rate, ${mockOpportunity.confidence}% signal confidence exceeds threshold. Position sizing: ${positionSize}x (conservative).`;
                riskAssessment = `Risk parameters: ${mockOpportunity.riskLevel}. Acceptable for systematic execution. Price impact ${mockOpportunity.priceImpact}% within limits.`;
            } else {
                if (!meetsConfidence) {
                    reasoning = `Signal confidence ${mockOpportunity.confidence}% below required 70% threshold. REJECT.`;
                } else if (!goodWinRate) {
                    reasoning = `Wallet win rate ${(mockOpportunity.walletPerformance.winRate * 100).toFixed(0)}% insufficient. Require ≥60%. REJECT.`;
                } else if (!acceptableRisk) {
                    reasoning = `Risk level HIGH exceeds acceptable parameters. REJECT.`;
                }
                riskAssessment = `Position rejected per risk management protocols.`;
            }
        } else {
            // HUNTER: Aggressive evaluation
            if (shouldCopy) {
                // Hunter may increase position size on high conviction
                positionSize = mockOpportunity.confidence >= 75 ? basePositionSize * 1.5 : basePositionSize;
                reasoning = `${mockOpportunity.confidence}% confidence. Wallet has ${mockOpportunity.walletPerformance.totalTrades} trades, ${(mockOpportunity.walletPerformance.winRate * 100).toFixed(0)}% wins. Moving with ${positionSize}x position.`;
                riskAssessment = `Risk: ${mockOpportunity.riskLevel}. Acceptable. Strike fast before crowd follows.`;
            } else {
                if (!meetsConfidence) {
                    reasoning = `${mockOpportunity.confidence}% confidence too low. Even I need >55%. PASS.`;
                } else if (!goodWinRate) {
                    reasoning = `Win rate ${(mockOpportunity.walletPerformance.winRate * 100).toFixed(0)}% unreliable. Not following this wallet.`;
                }
                riskAssessment = `Opportunity doesn't meet minimum thresholds. Waiting for better setup.`;
            }
        }

        const decision: CopyTradeDecision = {
            shouldCopy,
            confidence: mockOpportunity.confidence,
            positionSize,
            reasoning,
            riskAssessment
        };

        // Create memory
        await runtime.messageManager.createMemory({
            userId: message.userId,
            agentId: runtime.agentId,
            roomId: message.roomId,
            content: {
                text: `Evaluated copy trade: ${shouldCopy ? 'COPY' : 'REJECT'} ${mockOpportunity.token}`,
                action: 'copy_trade_evaluated',
                metadata: { opportunity: mockOpportunity, decision }
            }
        } as Memory);

        // Format response
        const response = isArchitect
            ? `**[COPY TRADE EVALUATION]**\n\n` +
              `**Wallet**: ${mockOpportunity.walletName || mockOpportunity.walletAddress.substring(0, 10)}...\n` +
              `**Signal**: ${mockOpportunity.action} ${mockOpportunity.amount} ${mockOpportunity.token}\n` +
              `**Decision**: ${shouldCopy ? '✅ COPY' : '❌ REJECT'}\n` +
              `**Position Size**: ${positionSize}x\n\n` +
              `**Analysis**: ${reasoning}\n\n` +
              `**Risk Assessment**: ${riskAssessment}`
            : `**[COPY TRADE: ${shouldCopy ? 'GO' : 'NO GO'}]**\n\n` +
              `${mockOpportunity.token} | ${mockOpportunity.action} ${mockOpportunity.amount}\n` +
              `Wallet: ${mockOpportunity.walletPerformance.totalTrades} trades, ${(mockOpportunity.walletPerformance.winRate * 100).toFixed(0)}% wins\n` +
              `${shouldCopy ? `Position: ${positionSize}x` : 'REJECTED'}\n\n` +
              `${reasoning}`;

        if (callback) {
            callback({
                text: response,
                action: 'EVALUATE_COPY_TRADE',
                metadata: decision
            });
        }

        console.log(`[${runtime.character.name}] Copy trade decision: ${shouldCopy ? 'COPY' : 'REJECT'}`);

        return true;
    },

    examples: [
        [
            {
                user: '{{user1}}',
                content: {
                    text: 'Should we copy this degen.eth buy on $ETH?'
                }
            },
            {
                user: '{{agent}}',
                content: {
                    text: 'Evaluating wallet performance... 68% win rate across 142 trades. Signal confidence 72%. APPROVED for 1.0x position.',
                    action: 'EVALUATE_COPY_TRADE'
                }
            }
        ]
    ]
};

export default evaluateCopyTradeAction;
