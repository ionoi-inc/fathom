import TelegramBot from 'node-telegram-bot-api';
import { SentimentAnalysisService, TelegramMessage } from './SentimentAnalysisService';
import { IdentityService } from './IdentityService';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const TELEGRAM_MESSAGES_DIR = path.join(DATA_DIR, 'telegram', 'messages');

// Ensure directories exist
if (!fs.existsSync(TELEGRAM_MESSAGES_DIR)) {
    fs.mkdirSync(TELEGRAM_MESSAGES_DIR, { recursive: true });
}

export class TelegramIntelligenceCollector {
    private sentimentService: SentimentAnalysisService;
    private messageCache: Map<string, TelegramMessage[]> = new Map(); // username -> messages

    constructor(sentimentService: SentimentAnalysisService) {
        this.sentimentService = sentimentService;
    }

    /**
     * Process and store Telegram message for sentiment analysis
     */
    async processMessage(msg: TelegramBot.Message): Promise<void> {
        try {
            // Ignore bot messages
            if (msg.from?.is_bot) return;

            // Try to resolve Telegram user to Farcaster username via wallet
            const username = await this.resolveTelegramUserToUsername(msg.from?.id);

            if (!username) {
                // If we can't resolve, skip for now
                return;
            }

            // Convert Telegram message to our format
            const telegramMessage: TelegramMessage = {
                messageId: msg.message_id,
                text: msg.text || '',
                from: {
                    id: msg.from?.id || 0,
                    username: msg.from?.username,
                    firstName: msg.from?.first_name
                },
                date: new Date((msg.date || 0) * 1000), // Telegram timestamps are in seconds
                chatId: msg.chat.id
            };

            // Add to cache
            if (!this.messageCache.has(username)) {
                this.messageCache.set(username, []);
            }
            const messages = this.messageCache.get(username)!;
            messages.push(telegramMessage);

            // Keep only last 1000 messages per user
            if (messages.length > 1000) {
                messages.shift();
            }

            // Persist to disk periodically (every 10 messages)
            if (messages.length % 10 === 0) {
                this.saveMessagesToDisk(username, messages);
            }
        } catch (error: any) {
            console.error('[TelegramIntelligenceCollector] Failed to process message:', error.message);
        }
    }

    /**
     * Get messages for a user
     */
    async getUserMessages(username: string): Promise<TelegramMessage[]> {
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
     * Resolve Telegram user ID to Farcaster username via wallet
     */
    private async resolveTelegramUserToUsername(telegramUserId?: number): Promise<string | null> {
        try {
            // Try to get wallet from Telegram user ID (if stored)
            // This would require wallet verification in TelegramService
            // For now, return null - will be implemented when wallet linking is added
            return null;
        } catch (error: any) {
            console.error(`[TelegramIntelligenceCollector] Failed to resolve Telegram user ${telegramUserId}:`, error.message);
            return null;
        }
    }

    /**
     * Save messages to disk
     */
    private saveMessagesToDisk(username: string, messages: TelegramMessage[]): void {
        try {
            const filePath = path.join(TELEGRAM_MESSAGES_DIR, `${username.toLowerCase()}.json`);
            fs.writeFileSync(filePath, JSON.stringify({
                username,
                lastUpdated: new Date().toISOString(),
                messages: messages.map(msg => ({
                    ...msg,
                    date: msg.date.toISOString()
                }))
            }, null, 2));
        } catch (error: any) {
            console.error(`[TelegramIntelligenceCollector] Failed to save messages for ${username}:`, error.message);
        }
    }

    /**
     * Load messages from disk
     */
    private loadMessagesFromDisk(username: string): TelegramMessage[] | null {
        try {
            const filePath = path.join(TELEGRAM_MESSAGES_DIR, `${username.toLowerCase()}.json`);
            if (!fs.existsSync(filePath)) {
                return null;
            }

            const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            return (data.messages || []).map((msg: any) => ({
                ...msg,
                date: new Date(msg.date)
            }));
        } catch (error: any) {
            console.error(`[TelegramIntelligenceCollector] Failed to load messages for ${username}:`, error.message);
            return null;
        }
    }
}
