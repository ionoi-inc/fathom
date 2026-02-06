import { Action, HandlerCallback, IAgentRuntime, Memory, State } from '@elizaos/core';
import { elizaChatService } from '../services/ElizaChatService';

/**
 * Action for ABYSS to delegate questions or tasks to FATHOM
 * This allows ABYSS to "run FATHOM" when it needs trading/market analysis
 */
export const askFathomAction: Action = {
    name: 'ASK_FATHOM',
    similes: ['DELEGATE_TO_FATHOM', 'ASK_TRADING_AGENT', 'CONSULT_FATHOM', 'RUN_FATHOM'],
    description: 'Delegates a question or task to FATHOM, the trading and market analysis agent. Use this when you need trading insights, market analysis, or risk assessment.',
    validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
        // Only ABYSS should be able to delegate to FATHOM
        if (runtime.character.name !== 'Abyss') {
            return false;
        }

        const text = message.content.text?.toLowerCase() || '';
        const keywords = [
            'ask fathom',
            'delegate to fathom',
            'consult fathom',
            'what would fathom say',
            'what does fathom think',
            'fathom analyze',
            'run fathom',
            'have fathom'
        ];
        return keywords.some(keyword => text.includes(keyword));
    },
    handler: async (
        runtime: IAgentRuntime,
        message: Memory,
        state: State | undefined,
        options: any,
        callback?: HandlerCallback
    ): Promise<void> => {
        console.log(`[${runtime.character.name}] Executing ASK_FATHOM action...`);

        // Extract question from options or message
        const question = options.question || message.content.text?.replace(/ask fathom|delegate to fathom|consult fathom|run fathom|have fathom/i, '').trim();

        if (!question) {
            const response = "Please provide a question or task to ask FATHOM.";
            if (callback) callback({ text: response, action: 'ASK_FATHOM', metadata: { success: false, error: response } });
            return;
        }

        try {
            // Delegate to FATHOM via ElizaChatService
            const fathomResponse = await elizaChatService.chat(
                'FATHOM',
                question,
                message.entityId || 'abyss-agent',
                message.roomId || 'abyss-fathom-delegation',
                'ABYSS (Delegating)',
                'api'
            );

            const response = `[FATHOM's response]: ${fathomResponse}`;
            // Store delegation in memory
            // v1.7.2: createMemory(memory, tableName, unique)
            await runtime.createMemory({
                entityId: message.entityId,
                agentId: runtime.agentId,
                roomId: message.roomId,
                content: {
                    text: `Delegated to FATHOM: ${question}`,
                    action: 'delegate_to_fathom',
                    metadata: { question, response: fathomResponse }
                }
            } as Memory, 'messages');

            if (callback) {
                callback({ text: response, action: 'ASK_FATHOM', metadata: { question, fathomResponse, success: true } });
            }
            console.log(`[${runtime.character.name}] Successfully delegated to FATHOM: ${question}`);
        } catch (error: any) {
            const response = `Error delegating to FATHOM: ${error.message}`;
            console.error(`[${runtime.character.name}] ${response}`);
            if (callback) callback({ text: response, action: 'ASK_FATHOM', metadata: { success: false, error: error.message } });
        }
    },
    examples: [
        [
            { name: '{{user1}}', content: { text: 'Ask FATHOM what the market outlook is' } },
            { name: '{{agent}}', content: { text: '[FATHOM\'s response]: ...', action: 'ASK_FATHOM' } }
        ],
        [
            { name: '{{user1}}', content: { text: 'Have FATHOM analyze the risk on this trade' } },
            { name: '{{agent}}', content: { text: '[FATHOM\'s response]: ...', action: 'ASK_FATHOM' } }
        ]
    ]
};

export default askFathomAction;
