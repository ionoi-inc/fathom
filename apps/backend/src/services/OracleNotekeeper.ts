// Lazy import - better-sqlite3 doesn't work in Bun
let Database: any = null;
function getDatabaseClass() {
    if (Database) return Database;
    // Check for Bun runtime (better-sqlite3 doesn't work in Bun)
    // @ts-ignore
    const isBun = typeof (globalThis as any).Bun !== 'undefined';
    if (isBun) {
        console.warn('[OracleNotekeeper] Running in Bun - SQLite disabled');
        return null;
    }
    try {
        Database = require('better-sqlite3');
        return Database;
    } catch (error: any) {
        console.warn('[OracleNotekeeper] Failed to load better-sqlite3:', error.message);
        return null;
    }
}
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';

/**
 * OracleNotekeeper
 *
 * Maintains incremental notes per market - NO full chat history reads.
 *
 * Data flow:
 * 1. Messages arrive → buffer until batch size reached
 * 2. Batch processed → extract sentiment + observations via LLM
 * 3. Notes updated → raw messages discarded
 * 4. Query notes → get current signal without history scan
 */

const DATA_DIR = path.join(process.cwd(), 'data', 'oracle');
const DB_PATH = path.join(DATA_DIR, 'oracle.db');

// Ensure directory exists (only if not Bun)
// @ts-ignore - Bun global check
if (typeof (globalThis as any).Bun === 'undefined' && !fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// ==================== Types ====================

export interface MarketNotes {
    marketId: number;
    question: string;
    stats: {
        totalMessages: number;
        yesSignals: number;
        noSignals: number;
        neutralSignals: number;
        uniqueUsers: number;
        lastUpdated: Date;
    };
    synthesis: {
        prediction: 'YES' | 'NO' | 'UNCERTAIN';
        confidence: number;
        reasoning: string;
        generatedAt: Date;
    } | null;
}

export interface Observation {
    id?: number;
    marketId: number;
    text: string;
    sentiment: number;       // -1 to 1
    confidence: number;      // 0 to 1
    userId: string;
    timestamp: Date;
}

interface BufferedMessage {
    marketId: number;
    text: string;
    userId: string;
    timestamp: Date;
    platform: 'telegram' | 'farcaster' | 'discord';
}

// ==================== Database Schema ====================

const SCHEMA = `
-- Market notes (running tallies)
CREATE TABLE IF NOT EXISTS market_notes (
    market_id INTEGER PRIMARY KEY,
    question TEXT NOT NULL,
    total_messages INTEGER DEFAULT 0,
    yes_signals INTEGER DEFAULT 0,
    no_signals INTEGER DEFAULT 0,
    neutral_signals INTEGER DEFAULT 0,
    unique_users TEXT DEFAULT '[]',
    last_updated TEXT,
    synthesis_prediction TEXT,
    synthesis_confidence REAL,
    synthesis_reasoning TEXT,
    synthesis_generated_at TEXT
);

-- Observations (capped per market, FTS5 searchable)
CREATE VIRTUAL TABLE IF NOT EXISTS observations USING fts5(
    market_id,
    observation_text,
    sentiment,
    confidence,
    user_id,
    timestamp,
    content='observations_content'
);

CREATE TABLE IF NOT EXISTS observations_content (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    market_id INTEGER NOT NULL,
    observation_text TEXT NOT NULL,
    sentiment REAL NOT NULL,
    confidence REAL NOT NULL,
    user_id TEXT NOT NULL,
    timestamp TEXT NOT NULL
);

-- Triggers to keep FTS5 in sync
CREATE TRIGGER IF NOT EXISTS observations_ai AFTER INSERT ON observations_content BEGIN
    INSERT INTO observations(rowid, market_id, observation_text, sentiment, confidence, user_id, timestamp)
    VALUES (new.id, new.market_id, new.observation_text, new.sentiment, new.confidence, new.user_id, new.timestamp);
END;

CREATE TRIGGER IF NOT EXISTS observations_ad AFTER DELETE ON observations_content BEGIN
    INSERT INTO observations(observations, rowid, market_id, observation_text, sentiment, confidence, user_id, timestamp)
    VALUES ('delete', old.id, old.market_id, old.observation_text, old.sentiment, old.confidence, old.user_id, old.timestamp);
END;

-- Message buffer (holds messages until batch threshold)
CREATE TABLE IF NOT EXISTS message_buffer (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    market_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    user_id TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    platform TEXT NOT NULL
);
`;

// ==================== OracleNotekeeper Class ====================

export class OracleNotekeeper {
    private db: any | null;
    private readonly BATCH_SIZE = 10;
    private readonly MAX_OBSERVATIONS_PER_MARKET = 50;
    private readonly SYNTHESIS_STALE_HOURS = 1;

    constructor() {
        const DbClass = getDatabaseClass();
        if (!DbClass) {
            console.warn('[OracleNotekeeper] SQLite not available (Bun detected) - running without persistence');
            this.db = null;
            return;
        }
        this.db = new DbClass(DB_PATH);
        this.db.pragma('journal_mode = WAL');
        this.initSchema();
        console.log(`[OracleNotekeeper] Initialized with database at ${DB_PATH}`);
    }

    private initSchema(): void {
        if (!this.db) return; // No DB in Bun mode

        // Split schema into individual statements and execute
        const statements = SCHEMA.split(';')
            .map(s => s.trim())
            .filter(s => s.length > 0);

        for (const stmt of statements) {
            try {
                this.db.exec(stmt);
            } catch (error: any) {
                // Ignore "already exists" errors for triggers
                if (!error.message.includes('already exists')) {
                    console.warn(`[OracleNotekeeper] Schema warning: ${error.message}`);
                }
            }
        }
    }

    // ==================== Message Buffering ====================

    /**
     * Add a message to the buffer for a market
     * Returns true if batch threshold reached (ready for processing)
     */
    addMessage(
        marketId: number,
        text: string,
        userId: string,
        platform: 'telegram' | 'farcaster' | 'discord' = 'telegram'
    ): boolean {
        if (!this.db) return false; // No persistence in Bun mode

        const stmt = this.db.prepare(`
            INSERT INTO message_buffer (market_id, text, user_id, timestamp, platform)
            VALUES (?, ?, ?, ?, ?)
        `);
        stmt.run(marketId, text, userId, new Date().toISOString(), platform);

        // Check if batch threshold reached
        const count = this.getBufferCount(marketId);
        return count >= this.BATCH_SIZE;
    }

    /**
     * Get count of buffered messages for a market
     */
    getBufferCount(marketId: number): number {
        const row = this.db.prepare(`
            SELECT COUNT(*) as count FROM message_buffer WHERE market_id = ?
        `).get(marketId) as { count: number };
        return row?.count || 0;
    }

    /**
     * Get and clear buffer for a market
     */
    consumeBuffer(marketId: number): BufferedMessage[] {
        if (!this.db) return []; // No persistence in Bun mode

        const rows = this.db.prepare(`
            SELECT * FROM message_buffer WHERE market_id = ? ORDER BY timestamp ASC
        `).all(marketId) as any[];

        // Clear buffer
        this.db.prepare(`DELETE FROM message_buffer WHERE market_id = ?`).run(marketId);

        return rows.map(row => ({
            marketId: row.market_id,
            text: row.text,
            userId: row.user_id,
            timestamp: new Date(row.timestamp),
            platform: row.platform
        }));
    }

    // ==================== Batch Processing ====================

    /**
     * Process a batch of messages and update market notes
     * This is where the LLM call happens
     */
    async processBatch(marketId: number, question: string): Promise<void> {
        const messages = this.consumeBuffer(marketId);
        if (messages.length === 0) return;

        console.log(`[OracleNotekeeper] Processing batch of ${messages.length} messages for market #${marketId}`);

        try {
            // Extract sentiment via LLM
            const extraction = await this.extractSentiment(messages, question);

            // Update market notes
            this.updateNotes(marketId, question, messages, extraction);

            // Add notable observations
            for (const obs of extraction.observations) {
                this.addObservation(marketId, obs);
            }

            // Check if synthesis needs regeneration
            await this.maybeRegenerateSynthesis(marketId, question);

        } catch (error: any) {
            console.error(`[OracleNotekeeper] Batch processing error: ${error.message}`);
            // On error, do basic keyword analysis as fallback
            this.fallbackUpdate(marketId, question, messages);
        }
    }

    /**
     * LLM call to extract sentiment from messages
     */
    private async extractSentiment(
        messages: BufferedMessage[],
        question: string
    ): Promise<{
        yesCount: number;
        noCount: number;
        neutralCount: number;
        observations: Array<{ text: string; sentiment: number; confidence: number; userId: string }>;
    }> {
        const openaiKey = process.env.OPENAI_API_KEY;
        if (!openaiKey) {
            throw new Error('OPENAI_API_KEY not configured');
        }

        const messagesText = messages
            .map(m => `[${m.userId}]: ${m.text}`)
            .join('\n');

        const prompt = `Analyze these messages about the prediction market question: "${question}"

Messages:
${messagesText}

Extract:
1. Count how many lean YES, NO, or NEUTRAL
2. Pick 1-3 notable quotes that express strong opinions

Return ONLY valid JSON:
{
    "yesCount": 0,
    "noCount": 0,
    "neutralCount": 0,
    "observations": [
        {"text": "notable quote or summary", "sentiment": 0.8, "confidence": 0.9, "userId": "user123"}
    ]
}`;

        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: 'gpt-4o-mini',
                messages: [
                    { role: 'system', content: 'You analyze sentiment. Return only valid JSON.' },
                    { role: 'user', content: prompt }
                ],
                max_tokens: 500,
                temperature: 0.3
            },
            {
                headers: { 'Authorization': `Bearer ${openaiKey}` },
                timeout: 30000
            }
        );

        const content = response.data?.choices?.[0]?.message?.content || '{}';
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('No JSON in response');
        }

        return JSON.parse(jsonMatch[0]);
    }

    /**
     * Update market notes with batch results
     */
    private updateNotes(
        marketId: number,
        question: string,
        messages: BufferedMessage[],
        extraction: { yesCount: number; noCount: number; neutralCount: number }
    ): void {
        // Get existing notes or create new
        const existing = this.getNotes(marketId);
        const uniqueUsers = new Set<string>(
            existing ? JSON.parse((existing as any).uniqueUsersJson || '[]') : []
        );
        messages.forEach(m => uniqueUsers.add(m.userId));

        if (existing) {
            if (!this.db) return; // No persistence in Bun mode
            this.db.prepare(`
                UPDATE market_notes SET
                    total_messages = total_messages + ?,
                    yes_signals = yes_signals + ?,
                    no_signals = no_signals + ?,
                    neutral_signals = neutral_signals + ?,
                    unique_users = ?,
                    last_updated = ?
                WHERE market_id = ?
            `).run(
                messages.length,
                extraction.yesCount,
                extraction.noCount,
                extraction.neutralCount,
                JSON.stringify(Array.from(uniqueUsers)),
                new Date().toISOString(),
                marketId
            );
        } else {
            if (!this.db) return; // No persistence in Bun mode
            this.db.prepare(`
                INSERT INTO market_notes
                (market_id, question, total_messages, yes_signals, no_signals, neutral_signals, unique_users, last_updated)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                marketId,
                question,
                messages.length,
                extraction.yesCount,
                extraction.noCount,
                extraction.neutralCount,
                JSON.stringify(Array.from(uniqueUsers)),
                new Date().toISOString()
            );
        }
    }

    /**
     * Fallback update when LLM fails
     */
    private fallbackUpdate(marketId: number, question: string, messages: BufferedMessage[]): void {
        const yesKeywords = ['yes', 'definitely', 'absolutely', 'will', 'bullish', 'agree'];
        const noKeywords = ['no', 'never', 'wont', "won't", 'bearish', 'disagree'];

        let yesCount = 0, noCount = 0, neutralCount = 0;

        for (const msg of messages) {
            const lower = msg.text.toLowerCase();
            const hasYes = yesKeywords.some(kw => lower.includes(kw));
            const hasNo = noKeywords.some(kw => lower.includes(kw));

            if (hasYes && !hasNo) yesCount++;
            else if (hasNo && !hasYes) noCount++;
            else neutralCount++;
        }

        this.updateNotes(marketId, question, messages, { yesCount, noCount, neutralCount });
    }

    // ==================== Observations ====================

    /**
     * Add an observation (capped per market)
     */
    addObservation(
        marketId: number,
        obs: { text: string; sentiment: number; confidence: number; userId: string }
    ): void {
        // Check current count
        if (!this.db) return; // No persistence in Bun mode
        const count = this.db.prepare(`
            SELECT COUNT(*) as count FROM observations_content WHERE market_id = ?
        `).get(marketId) as { count: number };

        // If at max, delete oldest
        if (count.count >= this.MAX_OBSERVATIONS_PER_MARKET) {
            if (!this.db) return; // No persistence in Bun mode
            this.db.prepare(`
                DELETE FROM observations_content
                WHERE id = (SELECT id FROM observations_content WHERE market_id = ? ORDER BY timestamp ASC LIMIT 1)
            `).run(marketId);
        }

        this.db.prepare(`
            INSERT INTO observations_content (market_id, observation_text, sentiment, confidence, user_id, timestamp)
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(marketId, obs.text, obs.sentiment, obs.confidence, obs.userId, new Date().toISOString());
    }

    /**
     * Search observations using FTS5
     */
    searchObservations(marketId: number, query: string, limit: number = 10): Observation[] {
        const rows = this.db.prepare(`
            SELECT oc.* FROM observations o
            JOIN observations_content oc ON o.rowid = oc.id
            WHERE o.market_id = ? AND o.observation_text MATCH ?
            ORDER BY rank
            LIMIT ?
        `).all(marketId.toString(), query, limit) as any[];

        return rows.map(row => ({
            id: row.id,
            marketId: row.market_id,
            text: row.observation_text,
            sentiment: row.sentiment,
            confidence: row.confidence,
            userId: row.user_id,
            timestamp: new Date(row.timestamp)
        }));
    }

    // ==================== Synthesis ====================

    /**
     * Regenerate synthesis if stale
     */
    private async maybeRegenerateSynthesis(marketId: number, question: string): Promise<void> {
        const notes = this.getNotes(marketId);
        if (!notes) return;

        const synthesisAge = notes.synthesis?.generatedAt
            ? (Date.now() - notes.synthesis.generatedAt.getTime()) / (1000 * 60 * 60)
            : Infinity;

        if (synthesisAge > this.SYNTHESIS_STALE_HOURS) {
            await this.regenerateSynthesis(marketId, question);
        }
    }

    /**
     * Force regenerate synthesis
     */
    async regenerateSynthesis(marketId: number, question: string): Promise<void> {
        const notes = this.getNotes(marketId);
        if (!notes) return;

        const total = notes.stats.yesSignals + notes.stats.noSignals + notes.stats.neutralSignals;
        if (total === 0) return;

        const yesRatio = notes.stats.yesSignals / total;
        const noRatio = notes.stats.noSignals / total;

        let prediction: 'YES' | 'NO' | 'UNCERTAIN';
        let confidence: number;

        if (yesRatio > noRatio + 0.2) {
            prediction = 'YES';
            confidence = Math.min(0.95, yesRatio);
        } else if (noRatio > yesRatio + 0.2) {
            prediction = 'NO';
            confidence = Math.min(0.95, noRatio);
        } else {
            prediction = 'UNCERTAIN';
            confidence = 0.5;
        }

        // Adjust confidence by sample size
        const sampleFactor = Math.min(1, notes.stats.totalMessages / 100);
        const userFactor = Math.min(1, notes.stats.uniqueUsers / 20);
        confidence *= (sampleFactor * 0.5 + userFactor * 0.5);

        const reasoning = `Based on ${notes.stats.totalMessages} messages from ${notes.stats.uniqueUsers} users: ${notes.stats.yesSignals} YES, ${notes.stats.noSignals} NO, ${notes.stats.neutralSignals} neutral.`;

        this.db.prepare(`
            UPDATE market_notes SET
                synthesis_prediction = ?,
                synthesis_confidence = ?,
                synthesis_reasoning = ?,
                synthesis_generated_at = ?
            WHERE market_id = ?
        `).run(prediction, confidence, reasoning, new Date().toISOString(), marketId);
    }

    // ==================== Queries ====================

    /**
     * Get notes for a market
     */
    getNotes(marketId: number): MarketNotes | null {
        if (!this.db) return null; // No persistence in Bun mode
        const row = this.db.prepare(`
            SELECT * FROM market_notes WHERE market_id = ?
        `).get(marketId) as any;

        if (!row) return null;

        return {
            marketId: row.market_id,
            question: row.question,
            stats: {
                totalMessages: row.total_messages,
                yesSignals: row.yes_signals,
                noSignals: row.no_signals,
                neutralSignals: row.neutral_signals,
                uniqueUsers: JSON.parse(row.unique_users || '[]').length,
                lastUpdated: new Date(row.last_updated)
            },
            synthesis: row.synthesis_prediction ? {
                prediction: row.synthesis_prediction,
                confidence: row.synthesis_confidence,
                reasoning: row.synthesis_reasoning,
                generatedAt: new Date(row.synthesis_generated_at)
            } : null
        };
    }

    /**
     * Get all market notes
     */
    getAllNotes(): MarketNotes[] {
        const rows = this.db.prepare(`SELECT * FROM market_notes`).all() as any[];
        return rows.map(row => ({
            marketId: row.market_id,
            question: row.question,
            stats: {
                totalMessages: row.total_messages,
                yesSignals: row.yes_signals,
                noSignals: row.no_signals,
                neutralSignals: row.neutral_signals,
                uniqueUsers: JSON.parse(row.unique_users || '[]').length,
                lastUpdated: new Date(row.last_updated)
            },
            synthesis: row.synthesis_prediction ? {
                prediction: row.synthesis_prediction,
                confidence: row.synthesis_confidence,
                reasoning: row.synthesis_reasoning,
                generatedAt: new Date(row.synthesis_generated_at)
            } : null
        }));
    }

    /**
     * Format notes for display
     */
    formatNotesForTelegram(notes: MarketNotes): string {
        const synth = notes.synthesis;
        const emoji = synth?.prediction === 'YES' ? '✅'
            : synth?.prediction === 'NO' ? '❌' : '🤷';

        const confidenceBar = synth
            ? '█'.repeat(Math.round(synth.confidence * 5)) + '░'.repeat(5 - Math.round(synth.confidence * 5))
            : '░░░░░';

        return `🔮 *Oracle Signal - Market #${notes.marketId}*

❓ ${notes.question}

📊 *Community Signals:*
• YES: ${notes.stats.yesSignals}
• NO: ${notes.stats.noSignals}
• Neutral: ${notes.stats.neutralSignals}

${emoji} *Prediction:* ${synth?.prediction || 'Insufficient data'}
📈 *Confidence:* [${confidenceBar}] ${synth ? (synth.confidence * 100).toFixed(0) : 0}%

👥 ${notes.stats.uniqueUsers} unique contributors
📝 ${notes.stats.totalMessages} total messages

_${synth?.reasoning || 'Awaiting more community input.'}_`;
    }

    /**
     * Close database connection
     */
    close(): void {
        this.db.close();
    }
}

// Singleton
let notekeeperInstance: OracleNotekeeper | null = null;

export function getOracleNotekeeper(): OracleNotekeeper {
    if (!notekeeperInstance) {
        notekeeperInstance = new OracleNotekeeper();
    }
    return notekeeperInstance;
}
