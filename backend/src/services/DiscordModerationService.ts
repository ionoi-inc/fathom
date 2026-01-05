import { GuildMember, TextChannel, Message, Guild, PermissionFlagsBits } from 'discord.js';

export interface ModerationAction {
    type: 'warn' | 'kick' | 'ban' | 'mute' | 'timeout';
    userId: string;
    reason: string;
    moderatorId: string;
    duration?: number; // in minutes
    timestamp: number;
}

export interface WarnRecord {
    userId: string;
    warnings: Array<{
        reason: string;
        moderatorId: string;
        timestamp: number;
    }>;
}

export class DiscordModerationService {
    private warnings: Map<string, WarnRecord> = new Map();
    private readonly MAX_WARNINGS = 3;

    /**
     * Warn a user
     */
    async warnUser(member: GuildMember, reason: string, moderatorId: string): Promise<string> {
        const userId = member.id;

        if (!this.warnings.has(userId)) {
            this.warnings.set(userId, { userId, warnings: [] });
        }

        const record = this.warnings.get(userId)!;
        record.warnings.push({
            reason,
            moderatorId,
            timestamp: Date.now(),
        });

        const warningCount = record.warnings.length;

        if (warningCount >= this.MAX_WARNINGS) {
            await this.timeoutUser(member, 60, `Auto-timeout: ${this.MAX_WARNINGS} warnings`);
            return `⚠️ ${member.user.tag} has been warned (${warningCount}/${this.MAX_WARNINGS}). Auto-timeout applied.`;
        }

        return `⚠️ ${member.user.tag} has been warned (${warningCount}/${this.MAX_WARNINGS}). Reason: ${reason}`;
    }

    /**
     * Kick a user
     */
    async kickUser(member: GuildMember, reason: string): Promise<string> {
        try {
            await member.kick(reason);
            return `👢 ${member.user.tag} has been kicked. Reason: ${reason}`;
        } catch (error: any) {
            throw new Error(`Failed to kick user: ${error.message}`);
        }
    }

    /**
     * Ban a user
     */
    async banUser(member: GuildMember, reason: string, deleteDays: number = 0): Promise<string> {
        try {
            await member.ban({ reason, deleteMessageDays: deleteDays });
            return `🔨 ${member.user.tag} has been banned. Reason: ${reason}`;
        } catch (error: any) {
            throw new Error(`Failed to ban user: ${error.message}`);
        }
    }

    /**
     * Timeout/mute a user
     */
    async timeoutUser(member: GuildMember, minutes: number, reason: string): Promise<string> {
        try {
            const duration = minutes * 60 * 1000; // Convert to milliseconds
            await member.timeout(duration, reason);
            return `🔇 ${member.user.tag} has been timed out for ${minutes} minutes. Reason: ${reason}`;
        } catch (error: any) {
            throw new Error(`Failed to timeout user: ${error.message}`);
        }
    }

    /**
     * Remove timeout
     */
    async removeTimeout(member: GuildMember): Promise<string> {
        try {
            await member.timeout(null);
            return `✅ Timeout removed for ${member.user.tag}`;
        } catch (error: any) {
            throw new Error(`Failed to remove timeout: ${error.message}`);
        }
    }

    /**
     * Delete messages (cleanup)
     */
    async deleteMessages(channel: TextChannel, amount: number, userId?: string): Promise<string> {
        try {
            const messages = await channel.messages.fetch({ limit: amount });
            const toDelete = userId
                ? messages.filter(m => m.author.id === userId)
                : messages;

            if (toDelete.size === 0) {
                return 'No messages found to delete.';
            }

            await channel.bulkDelete(toDelete, true);
            return `🗑️ Deleted ${toDelete.size} message(s).`;
        } catch (error: any) {
            throw new Error(`Failed to delete messages: ${error.message}`);
        }
    }

    /**
     * Get warning count for a user
     */
    getWarningCount(userId: string): number {
        return this.warnings.get(userId)?.warnings.length || 0;
    }

    /**
     * Clear warnings for a user
     */
    clearWarnings(userId: string): void {
        this.warnings.delete(userId);
    }

    /**
     * Check if user has permission to moderate
     */
    canModerate(member: GuildMember): boolean {
        return member.permissions.has([
            PermissionFlagsBits.KickMembers,
            PermissionFlagsBits.BanMembers,
            PermissionFlagsBits.ModerateMembers,
        ]);
    }
}

