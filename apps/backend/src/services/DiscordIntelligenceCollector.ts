import { Message } from 'discord.js';
import { SentimentAnalysisService, DiscordMessage } from './SentimentAnalysisService';
import { IdentityService } from './IdentityService';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const DISCORD_MESSAGES_DIR = path.join(DATA_DIR, 'discord', 'messages');

// Ensure directories exist
if (!fs.existsSync(DISCORD_MESSAGES_DIR)) {
    fs.mkdirSync(DISCORD_MESSAGES_DIR, { recursive: true });
}

export class DiscordIntelligenceCollector {
    private sentimentService: SentimentAnalysisService;
    private messageCache: Map<string, DiscordMessage[]> = new Map(); // username -> messages

    constructor(sentimentService: SentimentAnalysisService) {
        this.sentimentService = sentimentService;
    }

    /**
     * Process and store Discord message for sentiment analysis
     */
    async processMessage(message: Message): Promise<void> {
        try {
            // Ignore bot messages
            if (message.author.bot) return;

            // Try to resolve Discord user to Farcaster username via wallet
            const username = await this.resolveDiscordUserToUsername(message.author.id);

            if (!username) {
                // If we can't resolve, skip for now
                return;
            }

            // Convert Discord message to our format
            const discordMessage: DiscordMessage = {
                id: message.id,
                content: message.content,
                author: {
                    id: message.author.id,
                    username: message.author.username,
                    tag: message.author.tag
                },
                timestamp: message.createdAt,
                channelId: message.channel.id
            };

            // Add to cache
            if (!this.messageCache.has(username)) {
                this.messageCache.set(username, []);
            }
            const messages = this.messageCache.get(username)!;
            messages.push(discordMessage);

            // Keep only last 1000 messages per user
            if (messages.length > 1000) {
                messages.shift();
            }

            // Persist to disk periodically (every 10 messages)
            if (messages.length % 10 === 0) {
                this.saveMessagesToDisk(username, messages);
            }
        } catch (error: any) {
            console.error('[DiscordIntelligenceCollector] Failed to process message:', error.message);
        }
    }

    /**
     * Get messages for a user
     */
    async getUserMessages(username: string): Promise<DiscordMessage[]> {
        // Try cache first
        if (this.messageCache.has(username)) {
            return this.messageCache.get(username)!;
        }

        // Try disk
        const cached = this.loadMessagesFromDisk(username);
        if (cached) {
            this.messageCache.set(username, cached);
            return cached;
        }

        return [];
    }

    /**
     * Resolve Discord user ID to Farcaster username via wallet
     */
    private async resolveDiscordUserToUsername(discordUserId: string): Promise<string | null> {
        try {
            // Try to get wallet from Discord user ID (if stored)
            // This would require wallet verification in DiscordService
            // For now, return null - will be implemented when wallet linking is added
            return null;
        } catch (error: any) {
            console.error(`[DiscordIntelligenceCollector] Failed to resolve Discord user ${discordUserId}:`, error.message);
            return null;
        }
    }

    /**
     * Save messages to disk
     */
    private saveMessagesToDisk(username: string, messages: DiscordMessage[]): void {
        try {
            const filePath = path.join(DISCORD_MESSAGES_DIR, `${username.toLowerCase()}.json`);
            fs.writeFileSync(filePath, JSON.stringify({
                username,
                lastUpdated: new Date().toISOString(),
                messages: messages.map(msg => ({
                    ...msg,
                    timestamp: msg.timestamp.toISOString()
                }))
            }, null, 2));
        } catch (error: any) {
            console.error(`[DiscordIntelligenceCollector] Failed to save messages for ${username}:`, error.message);
        }
    }

    /**
     * Load messages from disk
     */
    private loadMessagesFromDisk(username: string): DiscordMessage[] | null {
        try {
            const filePath = path.join(DISCORD_MESSAGES_DIR, `${username.toLowerCase()}.json`);
            if (!fs.existsSync(filePath)) {
                return null;
            }

            const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            return (data.messages || []).map((msg: any) => ({
                ...msg,
                timestamp: new Date(msg.timestamp)
            }));
        } catch (error: any) {
            console.error(`[DiscordIntelligenceCollector] Failed to load messages for ${username}:`, error.message);
            return null;
        }
    }
}
