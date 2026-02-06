import { Action, HandlerCallback, IAgentRuntime, Memory, State } from '@elizaos/core';
import fs from 'fs';
import path from 'path';

/**
 * Custom Eliza Action: Read File
 *
 * Allows the agent to read files from the codebase for analysis and context.
 */

export const readFileAction: Action = {
    name: 'READ_FILE',
    similes: [
        'READ_CODE',
        'VIEW_FILE',
        'SHOW_FILE',
        'GET_FILE',
        'LOAD_FILE',
        'READ_CODEBASE'
    ],
    description: 'Reads a file from the codebase and returns its contents. Use when user asks to see, read, or view a file.',

    validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
        const text = message.content.text?.toLowerCase() || '';

        const fileKeywords = [
            'read file',
            'show file',
            'view file',
            'get file',
            'load file',
            'open file',
            'see file',
            'read code',
            'show code',
            'view code',
            'what is in',
            'contents of',
            'what does',
            'show me',
            'display'
        ];

        return fileKeywords.some(keyword => text.includes(keyword)) ||
            /\.(ts|tsx|js|jsx|json|md|txt|py|rs|sol|css|html)$/i.test(text);
    },

    handler: async (
        runtime: IAgentRuntime,
        message: Memory,
        state: State | undefined,
        options: any,
        callback?: HandlerCallback
    ): Promise<void> => {
        console.log(`[${runtime.character.name}] Reading file...`);

        try {
            const text = message.content.text || '';

            // Extract file path from message
            // Try to find file paths in the message
            const filePathPatterns = [
                /(?:file|path|read|show|view)[:\s]+([^\s]+\.(?:ts|tsx|js|jsx|json|md|txt|py|rs|sol|css|html))/i,
                /([^\s]+\.(?:ts|tsx|js|jsx|json|md|txt|py|rs|sol|css|html))/,
                /(?:src|backend|frontend|streaming-dashboard)[\/\\][^\s]+/i
            ];

            let filePath: string | null = null;
            for (const pattern of filePathPatterns) {
                const match = text.match(pattern);
                if (match) {
                    filePath = match[1] || match[0];
                    break;
                }
            }

            // If no explicit path found, try to infer from context
            if (!filePath) {
                // Look for common patterns
                const inferredPaths = [
                    text.match(/ChatInput/i) ? 'streaming-dashboard/src/components/ChatInput.tsx' : null,
                    text.match(/ElizaRuntime/i) ? 'backend/src/services/ElizaRuntimeManager.ts' : null,
                    text.match(/MetaPrediction/i) ? 'backend/src/services/MetaPredictionEngine.ts' : null,
                ].filter(Boolean);

                if (inferredPaths.length > 0) {
                    filePath = inferredPaths[0]!;
                }
            }

            if (!filePath) {
                const errorMsg = 'Could not determine which file to read. Please specify the file path explicitly.';
                if (callback) {
                    callback({
                        text: errorMsg,
                        action: 'READ_FILE',
                        metadata: { error: true }
                    });
                }
                return; // Early return if no file path
            }

            // Resolve file path relative to project root
            const projectRoot = process.cwd();
            const resolvedPath = path.isAbsolute(filePath)
                ? filePath
                : path.join(projectRoot, filePath);

            // Security: Ensure path is within project root
            const normalizedPath = path.normalize(resolvedPath);
            const normalizedRoot = path.normalize(projectRoot);

            if (!normalizedPath.startsWith(normalizedRoot)) {
                throw new Error('File path is outside project root');
            }

            // Check if file exists
            if (!fs.existsSync(normalizedPath)) {
                const errorMsg = `File not found: ${filePath}`;
                if (callback) {
                    callback({
                        text: errorMsg,
                        action: 'READ_FILE',
                        metadata: { error: true, filePath }
                    });
                }
                return; // Early return if file doesn't exist
            }

            // Read file contents
            const fileContent = fs.readFileSync(normalizedPath, 'utf-8');
            const stats = fs.statSync(normalizedPath);
            const lines = fileContent.split('\n').length;
            const sizeKB = (stats.size / 1024).toFixed(2);

            // Store in memory
            // v1.7.2: createMemory(memory, tableName, unique)
            await runtime.createMemory({
                entityId: message.entityId,
                agentId: runtime.agentId,
                roomId: message.roomId,
                content: {
                    text: `Read file: ${filePath}`,
                    action: 'read_file',
                    metadata: { filePath, content: fileContent }
                }
            } as Memory, 'messages');

            // Format response
            const response = `**File: ${filePath}**\n` +
                `*${lines} lines, ${sizeKB} KB*\n\n` +
                `\`\`\`${path.extname(filePath).slice(1) || 'text'}\n` +
                fileContent +
                `\n\`\`\``;

            if (callback) {
                callback({
                    text: response,
                    action: 'READ_FILE',
                    metadata: { filePath, lines, sizeKB, content: fileContent }
                });
            }

            console.log(`[${runtime.character.name}] File read: ${filePath} (${lines} lines)`);
        } catch (error: any) {
            console.error(`[${runtime.character.name}] Error reading file:`, error.message);

            const errorMsg = `Error reading file: ${error.message}`;
            if (callback) {
                callback({
                    text: errorMsg,
                    action: 'READ_FILE',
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
                    text: 'Read the ChatInput component'
                }
            },
            {
                name: '{{agent}}',
                content: {
                    text: '**File: streaming-dashboard/src/components/ChatInput.tsx**\n*148 lines, 4.2 KB*\n\n```tsx\n// File contents...',
                    action: 'READ_FILE'
                }
            }
        ],
        [
            {
                name: '{{user1}}',
                content: {
                    text: 'Show me backend/src/services/ElizaRuntimeManager.ts'
                }
            },
            {
                name: '{{agent}}',
                content: {
                    text: '**File: backend/src/services/ElizaRuntimeManager.ts**\n*524 lines, 18.5 KB*\n\n```typescript\n// File contents...',
                    action: 'READ_FILE'
                }
            }
        ]
    ]
};

export default readFileAction;
