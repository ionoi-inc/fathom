
import { FarcasterService } from './FarcasterService';
import { PersonalityService } from './PersonalityService';

export class FarcasterBot {
    private farcasterService: FarcasterService;
    private personalityService: PersonalityService;
    private isRunning: boolean = false;
    private pollInterval: NodeJS.Timeout | null = null;
    private readonly AUTO_POST_INTERVAL_MS = 60 * 60 * 1000; // 1 hour (default)

    constructor() {
        this.farcasterService = new FarcasterService();
        this.personalityService = new PersonalityService();
    }

    /**
     * Start the autonomous posting loop
     */
    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        console.log('[FarcasterBot] Starting autonomous agent loop...');

        // Initial thought
        this.generateAndPostThought();

        // Schedule future thoughts
        this.pollInterval = setInterval(() => {
            this.generateAndPostThought();
        }, this.AUTO_POST_INTERVAL_MS);
    }

    stop() {
        if (this.pollInterval) clearInterval(this.pollInterval);
        this.isRunning = false;
        console.log('[FarcasterBot] Stopped autonomous agent.');
    }

    /**
     * Manually cast a message (CLI Control)
     */
    async cast(text: string): Promise<string> {
        try {
            console.log(`[FarcasterBot] Executing manual cast command: "${text}"`);
            const hash = await this.farcasterService.publishCast(text);
            console.log(`[FarcasterBot] Cast published successfully! Hash: ${hash}`);
            return hash;
        } catch (error: any) {
            console.error('[FarcasterBot] Failed to execute manual cast:', error.message);
            throw error;
        }
    }

    /**
     * Internal: Generate a market thought and post it
     */
    private async generateAndPostThought() {
        try {
            // 1. Ask Personality Engine for a thought (AUTO language is tricky here, 
            //    we probably want to default to English for global updates, or rotate languages?)
            //    For now, let's stick to English ('en') for autonomous broadcasts 
            //    unless User overrides.

            // "Generate a short, crypto-native status update about the current market state or your own internal systems."
            const prompt = "Generate a short, cryptic, cypherpunk-style status update about the autonomous system's readiness. Max 280 chars.";

            // We use 'chatWithPersona' as a proxy for generation for now
            const thought = await this.personalityService.chatWithPersona('ARCHITECT', prompt, 'en');

            // 2. Publish
            console.log(`[FarcasterBot] Generated autonomous thought: "${thought}"`);
            const hash = await this.farcasterService.publishCast(thought);
            console.log(`[FarcasterBot] Autonomous cast published: ${hash}`);

        } catch (error: any) {
            console.error('[FarcasterBot] Autonomous cycle failed:', error.message);
        }
    }
}
