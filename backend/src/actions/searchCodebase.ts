import { Action, HandlerCallback, IAgentRuntime, Memory, State } from '@elizaos/core';
import fs from 'fs';
import path from 'path';

/**
 * Custom Eliza Action: Search Codebase
 *
 * Allows the agent to search through the codebase for files, functions, or code patterns.
 */

export const searchCodebaseAction: Action = {
    name: 'SEARCH_CODEBASE',
    similes: [
        'FIND_CODE',
        'SEARCH_FILES',
        'FIND_FILE',
        'SEARCH_CODE',
        'LOOKUP',
        'FIND_IN_CODEBASE'
    ],
    description: 'Searches the codebase for files, functions, or code patterns. Use when user asks to find, search, or locate code.',

    validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
        const text = message.content.text?.toLowerCase() || '';

        const searchKeywords = [
            'search',
            'find',
            'look for',
            'where is',
            'locate',
            'where does',
            'which file',
            'find file',
            'search code',
            'find code',
            'grep',
            'search for'
        ];

        return searchKeywords.some(keyword => text.includes(keyword)) &&
            !text.includes('read file') && // Don't trigger on read requests
            !text.includes('write file'); // Don't trigger on write requests
    },

    handler: async (
        runtime: IAgentRuntime,
        message: Memory,
        state: State | undefined,
        options: any,
        callback?: HandlerCallback
    ): Promise<void> => {
        console.log(`[${runtime.character.name}] Searching codebase...`);

        try {
            const text = message.content.text || '';

            // Extract search query from message
            // Look for search patterns after keywords
            const searchPatterns = [
                /(?:search|find|look for|where is|locate)[:\s]+(.+?)(?:[.?!]|$)/i,
                /search for (.+?)(?:[.?!]|$)/i,
                /find (.+?)(?:[.?!]|$)/i,
                /where (?:is|does|are) (.+?)(?:[.?!]|$)/i
            ];

            let searchQuery: string | null = null;
            for (const pattern of searchPatterns) {
                const match = text.match(pattern);
                if (match) {
                    searchQuery = match[1].trim();
                    break;
                }
            }

            // If no explicit query, use the whole message
            if (!searchQuery) {
                searchQuery = text.replace(/(?:search|find|look for|where|locate)[:\s]*/gi, '').trim();
            }

            if (!searchQuery || searchQuery.length < 2) {
                const errorMsg = 'Could not determine what to search for. Please specify a search query.';
                if (callback) {
                    callback({
                        text: errorMsg,
                        action: 'SEARCH_CODEBASE',
                        metadata: { error: true }
                    });
                }
            }

            // Simple file search - scan common source directories
            const projectRoot = process.cwd();
            const searchDirs = [
                path.join(projectRoot, 'backend', 'src'),
                path.join(projectRoot, 'src'),
                path.join(projectRoot, 'streaming-dashboard', 'src')
            ].filter(dir => fs.existsSync(dir));

            const results: Array<{ file: string; matches: string[]; lineCount: number }> = [];
            const maxResults = 10;

            // Simple text search through files
            const searchInDirectory = (dir: string, query: string): void => {
                if (results.length >= maxResults) return;

                try {
                    const entries = fs.readdirSync(dir, { withFileTypes: true });

                    for (const entry of entries) {
                        if (results.length >= maxResults) break;

                        const fullPath = path.join(dir, entry.name);

                        // Skip node_modules and other ignored dirs
                        if (entry.name === 'node_modules' || entry.name === '.git' ||
                            entry.name === 'dist' || entry.name.startsWith('.')) {
                            continue;
                        }

                        if (entry.isDirectory()) {
                            searchInDirectory(fullPath, query);
                        } else if (entry.isFile() &&
                            /\.(ts|tsx|js|jsx|json|md)$/i.test(entry.name)) {
                            try {
                                const content = fs.readFileSync(fullPath, 'utf-8');
                                const queryLower = query.toLowerCase();
                                const contentLower = content.toLowerCase();

                                if (entry.name.toLowerCase().includes(queryLower) ||
                                    contentLower.includes(queryLower)) {
                                    // Extract matching lines
                                    const lines = content.split('\n');
                                    const matchingLines: string[] = [];

                                    lines.forEach((line, idx) => {
                                        if (line.toLowerCase().includes(queryLower) && matchingLines.length < 3) {
                                            matchingLines.push(`${idx + 1}: ${line.trim()}`);
                                        }
                                    });

                                    const relativePath = path.relative(projectRoot, fullPath);
                                    results.push({
                                        file: relativePath,
                                        matches: matchingLines,
                                        lineCount: lines.length
                                    });
                                }
                            } catch (err) {
                                // Skip files that can't be read
                            }
                        }
                    }
                } catch (err) {
                    // Skip directories that can't be read
                }
            };

            // Perform search
            for (const searchDir of searchDirs) {
                if (results.length >= maxResults) break;
                searchInDirectory(searchDir, searchQuery);
            }

            // Format response
            if (results.length === 0) {
                const response = `No results found for "${searchQuery}". Try a different search term.`;
                if (callback) {
                    callback({
                        text: response,
                        action: 'SEARCH_CODEBASE',
                        metadata: { query: searchQuery, results: [] }
                    });
                }
            }

            const responseParts = [`**Search results for "${searchQuery}":**\n`];

            results.forEach((result, idx) => {
                responseParts.push(`\n${idx + 1}. **${result.file}** (${result.lineCount} lines)`);
                if (result.matches.length > 0) {
                    responseParts.push(`\n   ${result.matches.join('\n   ')}`);
                }
            });

            if (results.length === maxResults) {
                responseParts.push(`\n\n*Showing first ${maxResults} results*`);
            }

            const response = responseParts.join('');

            // Store search results in memory
            // v1.7.2: createMemory(memory, tableName, unique)
            await runtime.createMemory({
                entityId: message.entityId,
                agentId: runtime.agentId,
                roomId: message.roomId,
                content: {
                    text: `Searched codebase for: ${searchQuery}`,
                    action: 'search_codebase',
                    metadata: { query: searchQuery, results: results.map(r => r.file) }
                }
            } as Memory, 'messages');

            if (callback) {
                callback({
                    text: response,
                    action: 'SEARCH_CODEBASE',
                    metadata: { query: searchQuery, results: results.map(r => r.file) }
                });
            }

            console.log(`[${runtime.character.name}] Search completed: "${searchQuery}" - ${results.length} results`);
        } catch (error: any) {
            console.error(`[${runtime.character.name}] Error searching codebase:`, error.message);

            const errorMsg = `Error searching codebase: ${error.message}`;
            if (callback) {
                callback({
                    text: errorMsg,
                    action: 'SEARCH_CODEBASE',
                    metadata: { error: true, message: error.message }
                });
            }
        }
    },

    examples: [
        [
            { name: '{{user1}}',
                content: {
                    text: 'Search for ChatInput'
                }
            },
            { name: '{{agent}}',
                content: {
                    text: '**Search results for "ChatInput":**\n\n1. **streaming-dashboard/src/components/ChatInput.tsx** (148 lines)',
                    action: 'SEARCH_CODEBASE'
                }
            }
        ],
        [
            { name: '{{user1}}',
                content: {
                    text: 'Where is the ElizaRuntimeManager?'
                }
            },
            { name: '{{agent}}',
                content: {
                    text: '**Search results for "ElizaRuntimeManager":**\n\n1. **backend/src/services/ElizaRuntimeManager.ts** (524 lines)',
                    action: 'SEARCH_CODEBASE'
                }
            }
        ]
    ]
};

export default searchCodebaseAction;
