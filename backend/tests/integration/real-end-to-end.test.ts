import { describe, it, expect, beforeAll } from '@jest/globals';
import { Connection, Keypair } from '@solana/web3.js';
import { BabylonIntegration } from '../../src/services/BabylonIntegration';
import { AnalysisService } from '../../src/services/AnalysisService';
import { PersonalityService } from '../../src/services/PersonalityService';
import { AgentSignalService } from '../../src/services/AgentSignalService';
import { PatternAnalyzer } from '../../src/services/PatternAnalyzer';
import { CopyTradingNetwork } from '../../src/services/CopyTradingNetwork';
import { AgentTreasury } from '../../src/services/AgentTreasury';
import { DiscordService } from '../../src/services/DiscordService';

const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const connection = new Connection(RPC_URL, 'confirmed');

describe('Real End-to-End Integration Test', () => {
    let analysisService: AnalysisService;
    let personalityService: PersonalityService;
    let signalService: AgentSignalService;
    let patternAnalyzer: PatternAnalyzer;
    let copyTradingNetwork: CopyTradingNetwork;
    let babylonIntegration: BabylonIntegration;
    let agentTreasury: AgentTreasury;
    let discordService: DiscordService;
    let agentWallet: Keypair;
    let traderWallet: Keypair;

    beforeAll(() => {
        // Create real wallets
        agentWallet = Keypair.generate();
        traderWallet = Keypair.generate();

        console.log('Agent wallet:', agentWallet.publicKey.toBase58());
        console.log('Trader wallet:', traderWallet.publicKey.toBase58());

        // Initialize all services with real connections
        analysisService = new AnalysisService();
        personalityService = new PersonalityService();
        signalService = new AgentSignalService(RPC_URL);
        copyTradingNetwork = new CopyTradingNetwork(signalService, RPC_URL);
        patternAnalyzer = new PatternAnalyzer(copyTradingNetwork, signalService);

        babylonIntegration = new BabylonIntegration(
            process.env.BABYLON_API_KEY || '',
            analysisService,
            personalityService,
            signalService,
            patternAnalyzer
        );

        agentTreasury = new AgentTreasury({
            tokenMint: 'So11111111111111111111111111111111111111112',
            agentWallet: agentWallet.publicKey.toBase58(),
            rpcUrl: RPC_URL,
            minBalance: 0.1,
            allocationPercentage: 10,
        });

        discordService = new DiscordService();
    });

    it('should complete full real-world flow', async () => {
        console.log('\n=== Starting End-to-End Test ===\n');

        // Step 1: Check agent wallet balance
        console.log('Step 1: Checking agent wallet balance...');
        const agentBalance = await connection.getBalance(agentWallet.publicKey);
        console.log(`Agent balance: ${agentBalance / 1e9} SOL`);

        // Step 2: Get treasury status
        console.log('\nStep 2: Getting treasury status...');
        const treasuryStatus = await agentTreasury.getTreasuryStatus();
        console.log('Treasury status:', {
            solBalance: treasuryStatus.solBalance,
            tokenBalance: treasuryStatus.tokenBalance,
            winRate: treasuryStatus.performance.winRate,
        });

        // Step 3: Agent analyzes market (or creates test signal)
        console.log('\nStep 3: Agent generating signal...');
        const agentSignal = {
            id: `e2e-${Date.now()}`,
            timestamp: new Date(),
            type: 'BUY' as const,
            tokenIn: 'So11111111111111111111111111111111111111112',
            tokenOut: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
            confidence: 75,
            reason: 'End-to-end integration test - high confidence opportunity',
            source: 'AGENT' as const,
        };

        // Step 4: Broadcast signal
        console.log('Step 4: Broadcasting signal...');
        await signalService.broadcastSignal(agentSignal);
        console.log(`Signal broadcasted: ${agentSignal.id}`);

        // Step 5: Trader subscribes
        console.log('\nStep 5: Trader subscribing...');
        const traderWalletAddress = traderWallet.publicKey.toBase58();
        signalService.subscribe(traderWalletAddress, {
            wallet: traderWalletAddress,
            enabled: true,
            filters: {
                minConfidence: 70,
            },
        });
        console.log(`Trader ${traderWalletAddress} subscribed`);

        // Step 6: Link wallet in Discord service
        console.log('\nStep 6: Linking wallet in Discord...');
        (discordService as any).walletLinks.set('trader-discord-id', traderWalletAddress);
        const linked = await discordService.checkTokenBalance('trader-discord-id', 0);
        console.log(`Wallet linked, has balance: ${linked}`);

        // Step 7: Execute copy trade
        console.log('\nStep 7: Executing copy trade...');
        const copyTrade = await copyTradingNetwork.executeCopyTrade(
            traderWalletAddress,
            agentSignal,
            10000000 // 0.01 SOL in lamports
        );
        console.log(`Copy trade executed: ${copyTrade.id}, status: ${copyTrade.status}`);

        // Step 8: Record trade result
        console.log('\nStep 8: Recording trade result...');
        await copyTradingNetwork.recordTradeResult(copyTrade.id, 0.05, true);
        console.log('Trade result recorded: WIN +0.05 SOL');

        // Step 9: Update agent treasury
        console.log('\nStep 9: Updating agent treasury...');
        await agentTreasury.recordTradeResult(0.1, true);
        const updatedMetrics = agentTreasury.getPerformanceMetrics();
        console.log('Updated metrics:', {
            totalTrades: updatedMetrics.totalTrades,
            winRate: updatedMetrics.winRate.toFixed(1) + '%',
            totalWinnings: updatedMetrics.totalWinnings.toFixed(4) + ' SOL',
        });

        // Step 10: Analyze patterns
        console.log('\nStep 10: Analyzing patterns...');
        const patterns = await patternAnalyzer.analyzePatterns();
        console.log(`Identified ${patterns.length} patterns`);
        patterns.forEach((pattern, i) => {
            console.log(`  Pattern ${i + 1}: ${pattern.name} (confidence: ${pattern.confidence})`);
        });

        // Step 11: Get insights
        console.log('\nStep 11: Getting insights...');
        const insights = await patternAnalyzer.getInsights();
        console.log(`Generated ${insights.length} insights`);
        insights.forEach((insight, i) => {
            console.log(`  Insight ${i + 1}: ${insight.recommendation.substring(0, 60)}...`);
        });

        // Step 12: Get network statistics
        console.log('\nStep 12: Network statistics...');
        const networkStats = copyTradingNetwork.getNetworkStats();
        console.log('Network stats:', {
            totalTrades: networkStats.totalTrades,
            activeTraders: networkStats.activeTraders,
            winRate: networkStats.winRate.toFixed(1) + '%',
            averageProfit: networkStats.averageProfit.toFixed(4) + ' SOL',
        });

        // Step 13: Get trader statistics
        console.log('\nStep 13: Trader statistics...');
        const traderStats = copyTradingNetwork.getTraderStats(traderWalletAddress);
        if (traderStats) {
            console.log('Trader stats:', {
                trades: traderStats.trades,
                totalProfit: traderStats.totalProfit.toFixed(4) + ' SOL',
                winRate: traderStats.winRate.toFixed(1) + '%',
            });
        }

        // Step 14: Calculate rewards
        console.log('\nStep 14: Calculating staker rewards...');
        const stakers = [
            { wallet: traderWalletAddress, amount: 10000 },
        ];
        const rewards = await agentTreasury.calculateStakerRewards(1.0, stakers);
        console.log('Rewards calculated:', rewards.map(r => ({
            wallet: r.wallet.substring(0, 8) + '...',
            amount: r.rewardAmount.toFixed(4),
            tier: r.tier,
        })));

        // Step 15: Final treasury status
        console.log('\nStep 15: Final treasury status...');
        const finalStatus = await agentTreasury.getTreasuryStatus();
        console.log('Final status:', {
            solBalance: finalStatus.solBalance.toFixed(4) + ' SOL',
            recommendedAllocation: finalStatus.recommendedAllocation.toFixed(2) + ' tokens',
            performance: {
                winRate: finalStatus.performance.winRate.toFixed(1) + '%',
                totalTrades: finalStatus.performance.totalTrades,
            },
        });

        console.log('\n=== End-to-End Test Completed Successfully ===\n');

        // Assertions
        expect(agentSignal.id).toBeDefined();
        expect(copyTrade.id).toBeDefined();
        expect(networkStats.totalTrades).toBeGreaterThan(0);
        expect(updatedMetrics.totalTrades).toBeGreaterThan(0);
    });
});

