"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DiscordModerationService = void 0;
const discord_js_1 = require("discord.js");
class DiscordModerationService {
    warnings = new Map();
    MAX_WARNINGS = 3;
    /**
     * Warn a user
     */
    async warnUser(member, reason, moderatorId) {
        const userId = member.id;
        if (!this.warnings.has(userId)) {
            this.warnings.set(userId, { userId, warnings: [] });
        }
        const record = this.warnings.get(userId);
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
    async kickUser(member, reason) {
        try {
            await member.kick(reason);
            return `👢 ${member.user.tag} has been kicked. Reason: ${reason}`;
        }
        catch (error) {
            throw new Error(`Failed to kick user: ${error.message}`);
        }
    }
    /**
     * Ban a user
     */
    async banUser(member, reason, deleteDays = 0) {
        try {
            await member.ban({ reason, deleteMessageDays: deleteDays });
            return `🔨 ${member.user.tag} has been banned. Reason: ${reason}`;
        }
        catch (error) {
            throw new Error(`Failed to ban user: ${error.message}`);
        }
    }
    /**
     * Timeout/mute a user
     */
    async timeoutUser(member, minutes, reason) {
        try {
            const duration = minutes * 60 * 1000; // Convert to milliseconds
            await member.timeout(duration, reason);
            return `🔇 ${member.user.tag} has been timed out for ${minutes} minutes. Reason: ${reason}`;
        }
        catch (error) {
            throw new Error(`Failed to timeout user: ${error.message}`);
        }
    }
    /**
     * Remove timeout
     */
    async removeTimeout(member) {
        try {
            await member.timeout(null);
            return `✅ Timeout removed for ${member.user.tag}`;
        }
        catch (error) {
            throw new Error(`Failed to remove timeout: ${error.message}`);
        }
    }
    /**
     * Delete messages (cleanup)
     */
    async deleteMessages(channel, amount, userId) {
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
        }
        catch (error) {
            throw new Error(`Failed to delete messages: ${error.message}`);
        }
    }
    /**
     * Get warning count for a user
     */
    getWarningCount(userId) {
        return this.warnings.get(userId)?.warnings.length || 0;
    }
    /**
     * Clear warnings for a user
     */
    clearWarnings(userId) {
        this.warnings.delete(userId);
    }
    /**
     * Check if user has permission to moderate
     */
    canModerate(member) {
        return member.permissions.has([
            discord_js_1.PermissionFlagsBits.KickMembers,
            discord_js_1.PermissionFlagsBits.BanMembers,
            discord_js_1.PermissionFlagsBits.ModerateMembers,
        ]);
    }
}
exports.DiscordModerationService = DiscordModerationService;
