import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { DiscordService } from '../../src/services/DiscordService';
import { AgentTreasury } from '../../src/services/AgentTreasury';
import { AgentSignalService } from '../../src/services/AgentSignalService';

// Mock Discord.js
jest.mock('discord.js', () => ({
    Client: jest.fn().mockImplementation(() => ({
        login: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
        once: jest.fn(),
        channels: {
            fetch: jest.fn(),
        },
        user: {
            username: 'TestBot',
            id: '123456789',
        },
        isReady: jest.fn().mockReturnValue(true),
        destroy: jest.fn(),
    })),
    GatewayIntentBits: {
        Guilds: 1,
        GuildMessages: 2,
        MessageContent: 3,
        GuildMembers: 4,
    },
}));

describe('Discord Token Integration Tests', () => {
    let discordService: DiscordService;
    let agentTreasury: AgentTreasury;
    let signalService: AgentSignalService;

    beforeEach(() => {
        discordService = new DiscordService();

        agentTreasury = new AgentTreasury({
            tokenMint: 'TestTokenMint1111111111111111111111111',
            agentWallet: 'TestAgentWallet1111111111111111111111',
            rpcUrl: 'https://api.mainnet-beta.solana.com',
            minBalance: 1000,
            allocationPercentage: 10,
        });

        signalService = new AgentSignalService('https://api.mainnet-beta.solana.com');
    });

    describe('Token Verification', () => {
        it('should check token balance for user', async () => {
            // Mock wallet link
            (discordService as any).walletLinks.set('user-123', 'TestWallet1111111111111111111111111');

            const hasBalance = await discordService.checkTokenBalance('user-123', 0);

            expect(typeof hasBalance).toBe('boolean');
        });

        it('should return false for unlinked wallet', async () => {
            const hasBalance = await discordService.checkTokenBalance('user-456', 0);

            expect(hasBalance).toBe(false);
        });
    });

    describe('Signal Broadcasting', () => {
        it('should broadcast signal to Discord channel', async () => {
            const mockSignal = {
                id: 'signal-1',
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenOut: 'SOL',
                confidence: 85,
                reason: 'Test signal',
                source: 'AGENT' as const,
            };

            // Mock channel
            const mockChannel = {
                send: jest.fn().mockResolvedValue(undefined),
            };

            (discordService as any).client = {
                isReady: jest.fn().mockReturnValue(true),
                channels: {
                    fetch: jest.fn().mockResolvedValue(mockChannel),
                },
            };

            (discordService as any).config = {
                signalsChannelId: 'channel-123',
            };

            await discordService.broadcastSignalToChannel(mockSignal);

            expect(mockChannel.send).toHaveBeenCalled();
        });
    });

    describe('Command Handling', () => {
        it('should handle linkwallet command structure', () => {
            // Test that the command handler exists
            const service = discordService as any;
            expect(service.handleLinkWalletCommand).toBeDefined();
        });

        it('should handle copytrade command structure', () => {
            const service = discordService as any;
            expect(service.handleCopyTradeCommand).toBeDefined();
        });

        it('should handle agentstatus command structure', () => {
            const service = discordService as any;
            expect(service.handleAgentStatusCommand).toBeDefined();
        });

        it('should handle signals command structure', () => {
            const service = discordService as any;
            expect(service.handleSignalsCommand).toBeDefined();
        });

        it('should handle stake command structure', () => {
            const service = discordService as any;
            expect(service.handleStakeCommand).toBeDefined();
        });
    });

    describe('Integration with Agent Treasury', () => {
        it('should integrate treasury status in agentstatus command', async () => {
            const status = await agentTreasury.getTreasuryStatus();

            expect(status).toBeDefined();
            expect(status.tokenBalance).toBeDefined();
            expect(status.performance).toBeDefined();
        });
    });

    describe('Integration with Signal Service', () => {
        it('should subscribe wallets to signals', () => {
            signalService.subscribe('wallet-1', {
                wallet: 'wallet-1',
                enabled: true,
            });

            const subscription = signalService.getSubscription('wallet-1');
            expect(subscription).toBeDefined();
            expect(subscription?.enabled).toBe(true);
        });

        it('should enable/disable copy trading', () => {
            signalService.subscribe('wallet-1', {
                wallet: 'wallet-1',
                enabled: true,
            });

            signalService.setCopyTradingEnabled('wallet-1', false);

            const subscription = signalService.getSubscription('wallet-1');
            expect(subscription?.enabled).toBe(false);
        });
    });
});

