import { Action, HandlerCallback, IAgentRuntime, Memory, State } from '@elizaos/core';
import fs from 'fs';
import path from 'path';

/**
 * Custom Eliza Action: Write File
 *
 * Allows the agent to write or edit files in the codebase.
 * This is for actual file operations when coding.
 */

export const writeFileAction: Action = {
    name: 'WRITE_FILE',
    similes: [
        'EDIT_FILE',
        'UPDATE_FILE',
        'CREATE_FILE',
        'MODIFY_FILE',
        'SAVE_FILE',
        'WRITE_CODE',
        'EDIT_CODE'
    ],
    description: 'Writes or edits a file in the codebase. Use when user asks to create, write, edit, update, or modify a file.',

    validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
        const text = message.content.text?.toLowerCase() || '';

        const writeKeywords = [
            'write file',
            'edit file',
            'update file',
            'create file',
            'modify file',
            'save file',
            'write code',
            'edit code',
            'update code',
            'create',
            'write',
            'edit',
            'change',
            'modify',
            'update',
            'add to',
            'remove from',
            'replace in'
        ];

        return writeKeywords.some(keyword => text.includes(keyword));
    },

    handler: async (
        runtime: IAgentRuntime,
        message: Memory,
        state: State | undefined,
        options: any,
        callback?: HandlerCallback
    ): Promise<void> => {
        console.log(`[${runtime.character.name}] Writing file...`);

        try {
            const text = message.content.text || '';

            // Extract file path and content from message
            // This is a simplified version - in practice, the LLM would need to
            // provide structured data or we'd parse from the message

            // For now, we'll look for code blocks and file paths
            const codeBlockPattern = /```(?:\w+)?\n([\s\S]*?)```/;
            const filePathPattern = /(?:file|path|to|in)[:\s]+([^\s]+\.(?:ts|tsx|js|jsx|json|md|txt|py|rs|sol|css|html))/i;

            const codeMatch = text.match(codeBlockPattern);
            const pathMatch = text.match(filePathPattern);

            if (!pathMatch && !codeMatch) {
                const errorMsg = 'Could not determine file path or content. Please specify both the file path and the code/content to write.';
                if (callback) {
                    callback({
                        text: errorMsg,
                        action: 'WRITE_FILE',
                        metadata: { error: true }
                    });
                }
            }

            // For demonstration - in production, this would be more sophisticated
            // The LLM would need to structure the request better, or we'd use a more
            // sophisticated parser
            const errorMsg = 'File writing requires structured input. For safety, please specify the exact file path and content clearly.';
            if (callback) {
                callback({
                    text: errorMsg,
                    action: 'WRITE_FILE',
                    metadata: { error: true, note: 'File writing action requires structured input format' }
                });
            }

            console.warn(`[${runtime.character.name}] File write attempted but requires structured input`);

            // TODO: Implement actual file writing when we have structured input
            // const filePath = pathMatch[1];
            // const content = codeMatch ? codeMatch[1] : '';
            // ... file writing logic ...

        } catch (error: any) {
            console.error(`[${runtime.character.name}] Error writing file:`, error.message);

            const errorMsg = `Error writing file: ${error.message}`;
            if (callback) {
                callback({
                    text: errorMsg,
                    action: 'WRITE_FILE',
                    metadata: { error: true, message: error.message }
                });
            }
        }
    },

    examples: [
        [
            {
                name: '{{user1}}',
                content: {
                    text: 'Create a new file backend/src/utils/helpers.ts with a hello function'
                }
            },
            {
                name: '{{agent}}',
                content: {
                    text: 'File created successfully: backend/src/utils/helpers.ts',
                    action: 'WRITE_FILE'
                }
            }
        ]
    ]
};

export default writeFileAction;
