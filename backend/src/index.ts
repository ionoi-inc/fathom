import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import express from 'express';
import { AnalysisService } from './services/AnalysisService';
import { BotService } from './services/BotService';
import { IdentityService } from './services/IdentityService';
import { ElizaRuntimeManager } from './services/ElizaRuntimeManager';
import elizaRoutes from './routes/eliza';
import farcasterRoutes from './routes/farcaster';

// Load .env files from backend directory
// When compiled, __dirname is in dist/, so go up one level to backend root
// When running from source, __dirname is in src/, so go up one level to backend root
const backendDir = path.resolve(__dirname, '..');
const envLocalPath = path.join(backendDir, '.env.local');
const envPath = path.join(backendDir, '.env');

// Try to load .env.local first, then .env (local overrides)
const result1 = dotenv.config({ path: envLocalPath });
const result2 = dotenv.config({ path: envPath });

// Log what we loaded (don't log actual values, just that we found files)
if (result1.parsed) {
    console.log(`[ENV] Loaded .env.local from: ${envLocalPath}`);
}
if (result2.parsed) {
    console.log(`[ENV] Loaded .env from: ${envPath}`);
}
if (!result1.parsed && !result2.parsed) {
    console.error(`[ENV] WARNING: No .env files found at ${envLocalPath} or ${envPath}`);
    console.error(`[ENV] Current __dirname: ${__dirname}`);
    console.error(`[ENV] Backend dir resolved to: ${backendDir}`);
}

const app = express();

// CORS configuration - allow ngrok and localhost
const allowedOrigins = [
    'https://746dddb01115.ngrok-free.app',
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:5100',  // Fathom frontend (local dev)
    'http://localhost:5101',  // Fathom backend (local dev)
    'http://fathomtheabyss.xyz',
    'https://fathomtheabyss.xyz',
    'http://www.fathomtheabyss.xyz',
    'https://www.fathomtheabyss.xyz',
    process.env.FRONTEND_URL,
    process.env.NGROK_URL
].filter(Boolean) as string[];

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) {
            console.log('[CORS] Request with no origin - allowing');
            return callback(null, true);
        }

        // Check if origin is in allowed list or matches patterns
        const isAllowed = allowedOrigins.includes(origin) ||
            origin.includes('ngrok-free.app') ||
            origin.includes('fathomtheabyss.xyz') ||
            origin.startsWith('http://localhost:') ||
            origin.startsWith('https://localhost:');

        if (isAllowed) {
            console.log(`[CORS] Allowing origin: ${origin}`);
            callback(null, true);
        } else {
            console.warn(`[CORS] Blocked origin: ${origin}`);
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'ngrok-skip-browser-warning', 'X-Requested-With'],
    exposedHeaders: ['Content-Type', 'Authorization'],
    preflightContinue: false,
    optionsSuccessStatus: 204
}));

app.use(express.json());

// Explicit OPTIONS handler for preflight requests
app.options('*', (req, res) => {
    const origin = req.headers.origin;
    console.log(`[CORS] OPTIONS preflight from: ${origin}`);

    const isAllowed = !origin ||
        allowedOrigins.includes(origin) ||
        origin.includes('ngrok-free.app') ||
        origin.includes('fathomtheabyss.xyz') ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('https://localhost:');

    if (isAllowed) {
        res.header('Access-Control-Allow-Origin', origin || '*');
        res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, ngrok-skip-browser-warning, X-Requested-With');
        res.header('Access-Control-Allow-Credentials', 'true');
        res.status(204).send();
    } else {
        res.status(403).send('CORS not allowed');
    }
});

const PORT = process.env.PORT || 5101;

// Service Initialization
const identityService = new IdentityService();
const analysisService = new AnalysisService();

// Routes
app.get('/health', (req, res) => {
    res.json({ status: 'ok', system: 'FATHOM_BACKEND', version: '0.1.0' });
});

app.get('/api/identify/:wallet', async (req, res) => {
    const { wallet } = req.params;
    const identity = await IdentityService.resolveWalletToUser(wallet);
    res.json(identity);
});

app.post('/api/analyze', async (req, res) => {
    const { type, data } = req.body; // type: 'MOMENTUM' | 'SENTIMENT'

    if (type === 'SENTIMENT') {
        const result = await analysisService.analyzeSentiment(data);
        return res.json(result);
    }

    if (type === 'MOMENTUM') {
        const result = analysisService.analyzeMomentum(data); // data = number[]
        return res.json(result);
    }

    res.status(400).json({ error: 'Invalid analysis type' });
});

// Bot Routes
const botService = new BotService();

app.post('/api/bots/create', async (req, res) => {
    const { platform, name } = req.body;

    if (platform === 'FARCASTER') {
        const bot = await botService.createFarcasterBot(name);
        return res.json(bot);
    }

    if (platform === 'DISCORD') {
        const bot = await botService.createDiscordBot(name);
        return res.json(bot);
    }

    res.status(400).json({ error: 'Invalid platform' });
});

app.get('/api/bots', (req, res) => {
    res.json(botService.getBots());
});

// ElizaOS Routes
app.use('/api/eliza', elizaRoutes);

// Discord Setup Endpoint
import { DiscordServerSetup } from './services/DiscordServerSetup';
import { DiscordSetupService } from './services/DiscordSetupService';

app.get('/api/discord/setup', async (req, res) => {
    const token = process.env.DISCORD_BOT_TOKEN;

    if (!token) {
        return res.status(400).json({
            error: 'DISCORD_BOT_TOKEN not configured',
            message: 'Please add DISCORD_BOT_TOKEN to your .env file'
        });
    }

    try {
        const setupService = new DiscordSetupService(token);
        const result = await setupService.completeSetup();
        res.json(result);
    } catch (error: any) {
        res.status(500).json({
            error: 'Setup failed',
            message: error.message
        });
    }
});

app.get('/api/discord/servers', async (req, res) => {
    const token = process.env.DISCORD_BOT_TOKEN;

    if (!token) {
        return res.status(400).json({
            error: 'DISCORD_BOT_TOKEN not configured'
        });
    }

    try {
        const setupService = new DiscordSetupService(token);
        const servers = await setupService.getServers();
        res.json({ servers });
    } catch (error: any) {
        res.status(500).json({
            error: 'Failed to get servers',
            message: error.message
        });
    }
});

// Server Setup Endpoint
app.post('/api/discord/setup-server', async (req, res) => {
    const token = process.env.DISCORD_BOT_TOKEN;
    const serverId = process.env.DISCORD_SERVER_ID;

    if (!token || !serverId) {
        return res.status(400).json({
            error: 'DISCORD_BOT_TOKEN and DISCORD_SERVER_ID required'
        });
    }

    try {
        const setupService = new DiscordServerSetup(token);
        const structure = await setupService.setupServer(serverId);
        await setupService.disconnect();
        res.json({ success: true, structure });
    } catch (error: any) {
        res.status(500).json({
            error: 'Failed to setup server',
            message: error.message
        });
    }
});

import { DiscordBot } from './services/DiscordBot';
import { FarcasterBot } from './services/FarcasterBot';
import { TelegramBot } from './services/TelegramBot';
import { PersonalityService } from './services/PersonalityService';
import { SignalParser } from './services/SignalParser';
import { SentimentAnalysisService } from './services/SentimentAnalysisService';

const signalParser = new SignalParser();
const personalityCore = new PersonalityService();
const farcasterBot = new FarcasterBot();
const sentimentAnalysisService = new SentimentAnalysisService();

// Fathom EVM Service (Drown Port)
import { FathomService } from './services/FathomService';
import { FeeTracker } from './services/FeeTracker';
import { NFTEventListener } from './services/NFTEventListener';
import { VaultService } from './services/evm/VaultService';
import { CopyTrader } from './services/CopyTrader';
import { SolanaWalletManager } from './services/SolanaWalletManager';
import { BaseMonitoringService } from './services/evm/BaseMonitoringService';
import { CopyTradeOpportunityEngine } from './services/CopyTradeOpportunityEngine';
import { StakingFeeDistributor } from './services/StakingFeeDistributor';

const fathomService = new FathomService();
const vaultService = new VaultService(); // Init Vault
const feeTracker = new FeeTracker();
const nftEventListener = new NFTEventListener(feeTracker);

// Initialize StakingFeeDistributor (will be set up after staking contract deployment)
let stakingDistributor: StakingFeeDistributor | null = null;
const STAKING_CONTRACT_ADDRESS = process.env.STAKING_CONTRACT_ADDRESS;
if (STAKING_CONTRACT_ADDRESS) {
    stakingDistributor = new StakingFeeDistributor(
        STAKING_CONTRACT_ADDRESS,
        process.env.BASE_RPC_URL || process.env.RPC_URL
    );
    // Initialize and start automatic checking
    stakingDistributor.initialize().then(() => {
        stakingDistributor!.start();
        console.log('[FATHOM] StakingFeeDistributor initialized and started');
    }).catch((error) => {
        console.error('[FATHOM] Failed to initialize StakingFeeDistributor:', error.message);
    });
} else {
    console.log('[FATHOM] StakingFeeDistributor not initialized (STAKING_CONTRACT_ADDRESS not set)');
}

// Solana Agent Services (Restored)
// Solana Agent Services (Restored)
const SOLANA_RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const abyssSolanaWallet = new SolanaWalletManager(SOLANA_RPC, process.env.ABYSS_SOLANA_PRIVATE_KEY);
const fathomSolanaWallet = new SolanaWalletManager(SOLANA_RPC, process.env.FATHOM_SOLANA_PRIVATE_KEY);
const copyTrader = new CopyTrader(abyssSolanaWallet);

// Babylon Integration Services
import { BabylonIntegration } from './services/BabylonIntegration';
import { AgentSignalService } from './services/AgentSignalService';
import { CopyTradingNetwork } from './services/CopyTradingNetwork';
import { PatternAnalyzer } from './services/PatternAnalyzer';
import { CuratorService } from './services/CuratorService';

// Initialize CuratorService
const curatorService = new CuratorService(process.env.BASE_RPC_URL || process.env.RPC_URL);
const agentSignalService = new AgentSignalService(SOLANA_RPC, curatorService);
const copyTradingNetwork = new CopyTradingNetwork(agentSignalService, SOLANA_RPC, curatorService);
const patternAnalyzer = new PatternAnalyzer(copyTradingNetwork, agentSignalService);

// Get BaseMonitoringService from FathomService (need to expose it)
// For now, we'll create the engine after BabylonIntegration and set it
const babylonIntegration = new BabylonIntegration(
    process.env.BABYLON_API_KEY || '',
    analysisService,
    personalityCore,
    agentSignalService,
    patternAnalyzer,
    process.env.BASE_RPC_URL,
    process.env.SOLANA_RPC_URL,
    undefined, // copyTradeEngine - will be set later
    curatorService
);

// Create CopyTradeOpportunityEngine after all services are initialized
const copyTradeOpportunityEngine = new CopyTradeOpportunityEngine(
    sentimentAnalysisService,
    fathomService.getMonitor(),
    babylonIntegration,
    fathomService
);

// Set the engine in BabylonIntegration
babylonIntegration.setCopyTradeEngine(copyTradeOpportunityEngine);

// Create IntelligenceService
import { IntelligenceService } from './services/IntelligenceService';
const intelligenceService = new IntelligenceService(
    copyTradeOpportunityEngine,
    babylonIntegration
);

// Paper Trading Service
import { PaperTradingService } from './services/PaperTradingService';
import paperTradingRouter, { setPaperTradingService } from './routes/paperTrading';
import clankerRouter, { setClankerService } from './routes/clanker';
import { ClankerService } from './services/ClankerService';

const paperTradingService = new PaperTradingService(process.env.BASE_RPC_URL || process.env.RPC_URL);

// Clanker Service (Public API - no auth required)
const clankerService = new ClankerService();
setClankerService(clankerService);
console.log('[FATHOM] Clanker Service initialized (using public API)');

// Initialize Paper Trading Service
paperTradingService.initialize().then(() => {
    console.log('[FATHOM] Paper Trading Service initialized');

    // Set up broadcast callback for WebSocket
    paperTradingService.setBroadcastCallback((event) => {
        broadcast(event);
    });

    // Set service for API routes
    setPaperTradingService(paperTradingService);

    // Schedule trading cycles every 15 minutes
    const TRADING_INTERVAL = 15 * 60 * 1000; // 15 minutes

    setInterval(async () => {
        console.log('[PaperTrading] Running scheduled trading cycles...');

        try {
            // Run both agents concurrently
            const [architectResult, hunterResult] = await Promise.allSettled([
                paperTradingService.executeTradingCycle('ARCHITECT'),
                paperTradingService.executeTradingCycle('HUNTER'),
            ]);

            if (architectResult.status === 'fulfilled') {
                console.log('[ARCHITECT] Result:', architectResult.value.message);
            } else {
                console.error('[ARCHITECT] Error:', architectResult.reason);
            }

            if (hunterResult.status === 'fulfilled') {
                console.log('[HUNTER] Result:', hunterResult.value.message);
            } else {
                console.error('[HUNTER] Error:', hunterResult.reason);
            }
        } catch (error: any) {
            console.error('[PaperTrading] Scheduled cycle error:', error.message);
        }
    }, TRADING_INTERVAL);

    console.log(`[FATHOM] Paper Trading scheduled every ${TRADING_INTERVAL / 60000} minutes`);
}).catch((error) => {
    console.error('[FATHOM] Failed to initialize Paper Trading Service:', error.message);
});

// Auto-start CopyTrader (Passive Mode)
copyTrader.start();

// Auto-start NFT Event Listener
nftEventListener.start().catch((error) => {
    console.error('[FATHOM] Failed to start NFT event listener:', error.message);
});

// --- WALLET API ENDPOINTS ---

import { FathomWallet, AbyssWallet } from './config/agents';
import { formatEther } from 'viem'; // or ethers
import { ethers } from 'ethers';

app.get('/api/wallets/solana', async (req, res) => {
    try {
        const wallets = [
            {
                name: 'Fathom (Architect)',
                publicKey: fathomSolanaWallet.getPublicKey()?.toString() || 'Not Configured',
                purpose: 'token_deployment',
                balance: await fathomSolanaWallet.getBalance()
            },
            {
                name: 'Abyss (Hunter)',
                publicKey: abyssSolanaWallet.getPublicKey()?.toString() || 'Not Configured',
                purpose: 'copy_trading',
                balance: await abyssSolanaWallet.getBalance()
            }
        ];
        res.json({ wallets });
    } catch (e: any) {
        console.error('[API] Error fetching Solana wallets:', e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/wallets/evm', async (req, res) => {
    try {
        const FATHOM_TOKEN_ADDRESS = '0x945320509683cfc75190684a8d258e8711353b07'; // FATHOM token on Base
        const ERC20_ABI = ['function balanceOf(address owner) view returns (uint256)'];

        const toEth = (wei: bigint) => Number(wei) / 1e18;
        const toFathom = (raw: bigint) => Number(raw) / 1e18; // FATHOM has 18 decimals

        // Get ETH balances
        const fEthBal = FathomWallet ? await FathomWallet.provider?.getBalance(FathomWallet.address) : BigInt(0);
        const aEthBal = AbyssWallet ? await AbyssWallet.provider?.getBalance(AbyssWallet.address) : BigInt(0);

        // Get FATHOM token balances
        let fFathomBal = BigInt(0);
        let aFathomBal = BigInt(0);

        if (FathomWallet?.provider && FathomWallet.address) {
            try {
                const tokenContract = new ethers.Contract(FATHOM_TOKEN_ADDRESS, ERC20_ABI, FathomWallet.provider);
                fFathomBal = await tokenContract.balanceOf(FathomWallet.address);
            } catch (e) {
                console.warn('[API] Error fetching Fathom wallet FATHOM balance:', e);
            }
        }

        if (AbyssWallet?.provider && AbyssWallet.address) {
            try {
                const tokenContract = new ethers.Contract(FATHOM_TOKEN_ADDRESS, ERC20_ABI, AbyssWallet.provider);
                aFathomBal = await tokenContract.balanceOf(AbyssWallet.address);
            } catch (e) {
                console.warn('[API] Error fetching Abyss wallet FATHOM balance:', e);
            }
        }

        const wallets = [
            {
                name: 'Fathom (Architect)',
                address: FathomWallet?.address || 'Not Configured',
                purpose: 'token_deployment',
                balance: fEthBal ? toEth(fEthBal) : 0, // ETH balance (backward compatibility)
                ethBalance: fEthBal ? toEth(fEthBal) : 0,
                fathomBalance: fFathomBal ? toFathom(fFathomBal) : 0
            },
            {
                name: 'Abyss (Hunter)',
                address: AbyssWallet?.address || 'Not Configured',
                purpose: 'copy_trading',
                balance: aEthBal ? toEth(aEthBal) : 0, // ETH balance (backward compatibility)
                ethBalance: aEthBal ? toEth(aEthBal) : 0,
                fathomBalance: aFathomBal ? toFathom(aFathomBal) : 0
            }
        ];
        res.json({ wallets });
    } catch (e: any) {
        console.error('[API] Error fetching EVM wallets:', e);
        res.status(500).json({ error: e.message });
    }
});

// --- CURATOR API ENDPOINTS ---

app.get('/api/curators', async (req, res) => {
    try {
        const curators = curatorService.getAllCurators();
        res.json({ curators });
    } catch (e: any) {
        console.error('[API] Error fetching curators:', e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/curators/leaderboard', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit as string) || 20;
        const leaderboard = curatorService.getLeaderboard(limit);
        res.json({ leaderboard });
    } catch (e: any) {
        console.error('[API] Error fetching curator leaderboard:', e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/curators/:wallet', async (req, res) => {
    try {
        const { wallet } = req.params;
        const profile = await curatorService.getCuratorProfile(wallet);
        if (!profile) {
            return res.status(404).json({ error: 'Curator not found' });
        }
        res.json({ curator: profile });
    } catch (e: any) {
        console.error('[API] Error fetching curator profile:', e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/curators/:wallet/signals', async (req, res) => {
    try {
        const { wallet } = req.params;
        const limit = parseInt(req.query.limit as string) || 50;
        const allSignals = agentSignalService.getRecentSignals(1000);
        const curatorSignals = allSignals.filter(s => s.curatorWallet?.toLowerCase() === wallet.toLowerCase());
        res.json({
            signals: curatorSignals.slice(0, limit),
            total: curatorSignals.length
        });
    } catch (e: any) {
        console.error('[API] Error fetching curator signals:', e);
        res.status(500).json({ error: e.message });
    }
});

// --- FARCASTER API ENDPOINTS ---
app.use('/api/farcaster', farcasterRoutes);

// Track server start time for uptime calculation
const serverStartTime = Date.now();

// Auto-Start and Add Monitor Target (Hardcoded for now as per user request to 'connect dots')
fathomService.start();

// Initialize curators from tracked users
(async () => {
    try {
        const targets = fathomService.getTargets();
        console.log(`[CuratorService] Initializing ${targets.length} curators from tracked users...`);

        for (const target of targets) {
            try {
                // Resolve target to wallets
                const wallets = await IdentityService.resolveFidToWallets(target);

                if (wallets.length > 0) {
                    // Use first wallet as primary
                    const primaryWallet = wallets[0];

                    // Try to get username
                    const identity = await IdentityService.resolveWalletToUser(primaryWallet);
                    const username = identity?.username;

                    // Initialize curator
                    await curatorService.initializeCurator(primaryWallet, username);
                    console.log(`[CuratorService] Initialized curator: ${primaryWallet}${username ? ` (@${username})` : ''}`);
                } else {
                    // If target is already a wallet address
                    if (typeof target === 'string' && (target.startsWith('0x') || target.length > 30)) {
                        const identity = await IdentityService.resolveWalletToUser(target);
                        await curatorService.initializeCurator(target, identity?.username);
                        console.log(`[CuratorService] Initialized curator: ${target}${identity?.username ? ` (@${identity.username})` : ''}`);
                    }
                }
            } catch (error: any) {
                console.error(`[CuratorService] Failed to initialize curator for ${target}:`, error.message);
            }
        }

        console.log(`[CuratorService] Curator initialization complete`);
    } catch (error: any) {
        console.error('[CuratorService] Error initializing curators:', error.message);
    }
})();

// Broadcast Fathom Signals to Frontend
fathomService.on('signal', (signal) => {
    broadcast({
        type: 'FATHOM_SIGNAL',
        signal: signal,
        timestamp: Date.now()
    });
});

// --- FATHOM API ---
app.get('/api/fathom/targets', (req, res) => {
    console.log('[API] GET /api/fathom/targets - Request from:', req.headers.origin || req.headers.referer || 'unknown');
    const targets = fathomService.getTargets();
    console.log('[API] Returning targets:', targets);
    res.json({ targets });
});

app.post('/api/fathom/targets', async (req, res) => {
    const { target } = req.body;
    if (!target) {
        return res.status(400).json({ error: 'target is required' });
    }
    console.log(`[API] Adding Target: ${target}`);
    try {
        await fathomService.addTarget(target);
        res.json({ success: true, target });
    } catch (e) {
        console.error(`[API] Failed to add target:`, e);
        res.status(500).json({ error: 'Failed to add target', details: (e as Error).message });
    }
});

app.delete('/api/fathom/targets', async (req, res) => {
    const { target } = req.body;
    if (!target) {
        return res.status(400).json({ error: 'target is required' });
    }
    console.log(`[API] Removing Target: ${target}`);
    try {
        await fathomService.removeTarget(target);
        res.json({ success: true, target });
    } catch (e) {
        console.error(`[API] Failed to remove target:`, e);
        res.status(500).json({ error: 'Failed to remove target', details: (e as Error).message });
    }
});

app.get('/api/fathom/lookup', async (req, res) => {
    const { q } = req.query;
    if (!q || typeof q !== 'string') return res.status(400).json({ error: 'Query required' });

    try {
        console.log(`[Lookup] Query: ${q}`);
        // Check if query is a wallet address (0x... or Solana address) or username
        const isWalletAddress = q.startsWith('0x') || (q.length > 30 && !q.includes(' ') && !q.match(/^[a-zA-Z0-9_]+$/));

        let identity;
        let verifications: string[] = [];

        if (isWalletAddress) {
            console.log(`[Lookup] Treating as wallet address`);
            // Lookup by wallet address
            identity = await IdentityService.resolveWalletToUser(q);
            if (identity) {
                verifications = identity.verifications;
                console.log(`[Lookup] Found ${verifications.length} verifications from wallet lookup`);
            }
        } else {
            console.log(`[Lookup] Treating as username/FID`);
            // Make ONE API call to get everything (wallets + user info)
            const neynarKey = process.env.NEYNAR_API_KEY;
            if (!neynarKey) {
                return res.status(500).json({ error: 'NEYNAR_API_KEY not configured' });
            }

            try {
                const searchUrl = `https://api.neynar.com/v2/farcaster/user/search?q=${encodeURIComponent(q)}&viewer_fid=3`;
                console.log(`[Lookup] Searching Neynar for: ${q}`);
                const searchResponse = await fetch(searchUrl, {
                    headers: { 'api_key': neynarKey, 'accept': 'application/json' }
                });

                if (!searchResponse.ok) {
                    const errorText = await searchResponse.text();
                    console.error(`[Lookup] Neynar API error (${searchResponse.status}):`, errorText);
                    return res.status(searchResponse.status).json({ error: `Neynar API error: ${searchResponse.statusText}` });
                }

                const searchJson = await searchResponse.json();
                const users = searchJson.result?.users || searchJson.users || [];
                console.log(`[Lookup] Neynar returned ${users.length} users`);

                if (users.length === 0) {
                    console.log(`[Lookup] No users found for: ${q}`);
                    return res.status(404).json({ error: 'User not found' });
                }

                const user = users[0];
                // Get ALL addresses from the SAME response
                const eth = user.verified_addresses?.eth_addresses || [];
                const sol = user.verified_addresses?.sol_addresses || [];
                verifications = [...eth, ...sol];

                identity = {
                    username: user.username,
                    fid: user.fid,
                    verifications: verifications,
                    pfp_url: user.pfp_url
                };
            } catch (e) {
                console.error('[Lookup] Error:', e);
                return res.status(500).json({ error: 'Lookup failed' });
            }
        }

        console.log(`[Lookup] Final verifications for ${q}:`, verifications);
        // Filter out Solana wallets for now if purged, but verifications might still have them.
        // We will just return what we find.
        const evmWallets = verifications.filter(v => v.startsWith('0x'));
        console.log(`[Lookup] EVM wallets: ${evmWallets.length}`);

        if (!identity && verifications.length === 0) {
            return res.status(404).json({ error: 'Not found' });
        }

        // Format for frontend
        const response = {
            username: identity?.username || q,
            pfp_url: identity?.pfp_url,
            verifications: verifications,
            custody_address: null // We don't have custody address easily, but verifications helps
        };
        console.log(`[Lookup] Returning response for ${q}:`, JSON.stringify(response, null, 2));
        res.json(response);
    } catch (error: any) {
        console.error('[Lookup] Error:', error);
        res.status(500).json({ error: error.message || 'Lookup failed' });
    }
});

// Vault API
app.get('/api/vault/stats', async (req, res) => {
    const stats = await vaultService.getVaultStats();
    res.json(stats);
});

// System Status API
app.get('/api/system/status', async (req, res) => {
    try {
        // Get active agents count
        const targets = fathomService.getTargets();
        const monitor = (fathomService as any).monitor;
        const activeTargets = monitor ? (monitor as any).targetAddresses?.size || 0 : 0;
        const isMonitoringRunning = monitor ? (monitor as any).isRunning || false : false;

        // Count active services
        let activeAgents = 0;
        if (fathomService) activeAgents++; // FathomService
        if (discordBot) {
            try {
                const isReady = (discordBot as any).client?.isReady() || false;
                if (isReady) activeAgents++;
            } catch (e) {
                // Discord bot not ready
            }
        }
        if (farcasterBot) {
            try {
                const isRunning = (farcasterBot as any).isRunning || false;
                if (isRunning) activeAgents++;
            } catch (e) {
                // Farcaster bot not running
            }
        }
        if (isMonitoringRunning) activeAgents++; // BaseMonitor

        // Note: Latency is now measured client-side for accurate network latency
        // This value is just a placeholder - client will override it
        const latency = 0;

        // Get uptime
        const uptime = Date.now() - serverStartTime;

        // Service statuses
        let discordActive = false;
        let farcasterActive = false;

        if (discordBot) {
            try {
                const discordService = (discordBot as any).discordService;
                discordActive = discordService?.isBotConnected() || false;
            } catch (e) {
                discordActive = false;
            }
        }

        if (farcasterBot) {
            try {
                farcasterActive = (farcasterBot as any).isRunning || false;
            } catch (e) {
                farcasterActive = false;
            }
        }

        const services = {
            discord: {
                active: discordActive,
                configured: !!process.env.DISCORD_BOT_TOKEN
            },
            farcaster: {
                active: farcasterActive,
                configured: !!process.env.NEYNAR_SIGNER_UUID
            },
            monitoring: {
                active: isMonitoringRunning,
                targets: activeTargets
            },
            copyTrading: {
                active: !!(fathomService && (fathomService as any).brain),
                enabled: true
            }
        };

        res.json({
            online: true,
            latency,
            activeAgents,
            services,
            targets: targets.length,
            uptime,
            timestamp: Date.now()
        });
    } catch (error: any) {
        console.error('[API] Error fetching system status:', error);
        res.status(500).json({ error: error.message });
    }
});

// Fees API
app.get('/api/fees', (req, res) => {
    try {
        const feeData = feeTracker.getFeeDataForAPI();
        res.json(feeData);
    } catch (error: any) {
        console.error('[API] Error fetching fees:', error);
        res.status(500).json({ error: error.message });
    }
});

// Factor Analysis API
import { QuantFactorService } from './services/QuantFactorService';
import { BaseDataAdapter } from './services/adapters/BaseDataAdapter';

const factorService = new QuantFactorService(
    '', // No Solana RPC
    process.env.BASE_RPC_URL || process.env.RPC_URL
);

const baseAdapter = (process.env.BASE_RPC_URL || process.env.RPC_URL)
    ? new BaseDataAdapter(process.env.BASE_RPC_URL || process.env.RPC_URL || '')
    : null;

// Calculate factors for a token
app.post('/api/factors/calculate', async (req, res) => {
    try {
        const { chain, address, days = 60 } = req.body;

        if (!chain || !address) {
            return res.status(400).json({ error: 'chain and address required' });
        }

        let tokenData;
        if (chain === 'BASE' && baseAdapter) {
            tokenData = await baseAdapter.fetchTokenData(address, days);
        } else {
            return res.status(400).json({ error: `Chain ${chain} not supported or adapter not configured` });
        }

        const result = await factorService.calculateFactors(tokenData);
        res.json(result);
    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('[API] Error calculating factors:', errorMessage);
        res.status(500).json({ error: errorMessage });
    }
});

// Screen tokens by factors
app.post('/api/factors/screen', async (req, res) => {
    try {
        const { tokens, criteria } = req.body;

        if (!tokens || !Array.isArray(tokens)) {
            return res.status(400).json({ error: 'tokens array required' });
        }

        const results = await factorService.screenTokens(tokens, criteria || {});
        res.json(results);
    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('[API] Error screening tokens:', errorMessage);
        res.status(500).json({ error: errorMessage });
    }
});

// Compare tokens across chains -- DISABLED for now (No Solana)
app.post('/api/factors/compare', async (req, res) => {
    res.status(400).json({ error: 'Solana compare disabled' });
});

// Babylon Market API Routes
app.get('/api/babylon/markets', async (req, res) => {
    try {
        const markets = await babylonIntegration.getMarkets(50);
        res.json({ questions: markets });
    } catch (e: any) {
        console.error('[API] Babylon fetch error:', e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/babylon/predict', async (req, res) => {
    try {
        const prediction = req.body; // Expects BabylonPrediction
        const id = await babylonIntegration.submitPrediction(prediction);
        res.json({ success: true, id });
    } catch (e: any) {
        console.error('[API] Babylon prediction error:', e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/babylon/performance', (req, res) => {
    try {
        const performance = babylonIntegration.getPerformance();
        res.json(performance);
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/babylon/predictions', (req, res) => {
    try {
        const predictions = babylonIntegration.getPredictions();
        res.json(predictions);
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

// CLI Control Endpoint for Farcaster
app.post('/api/farcaster/cast', async (req, res) => {
    const { text, apiKey } = req.body;

    // Simple security check (in prod use real auth)
    if (apiKey !== process.env.ADMIN_API_KEY) {
        // allowing it for now if ADMIN_API_KEY is not set for dev ease,
        // OR if it matches.
        if (process.env.ADMIN_API_KEY && apiKey !== process.env.ADMIN_API_KEY) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
    }

    if (!text) return res.status(400).json({ error: 'Text required' });

    try {
        const hash = await farcasterBot.cast(text);
        res.json({ success: true, hash });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Simple Test Post Endpoint - no auth required for testing
app.post('/api/farcaster/test-cast', async (req, res) => {
    const { text } = req.body;

    // Debug: Log what env vars we have
    console.log('[TEST-CAST] Checking env vars...');
    console.log('[TEST-CAST] NEYNAR_API_KEY exists:', !!process.env.NEYNAR_API_KEY);
    console.log('[TEST-CAST] NEYNAR_API_KEY length:', process.env.NEYNAR_API_KEY?.length || 0);
    console.log('[TEST-CAST] NEYNAR_SIGNER_UUID exists:', !!process.env.NEYNAR_SIGNER_UUID);
    console.log('[TEST-CAST] NEYNAR_SIGNER_UUID length:', process.env.NEYNAR_SIGNER_UUID?.length || 0);

    if (!process.env.NEYNAR_API_KEY) {
        return res.status(500).json({
            error: 'NEYNAR_API_KEY not found in environment',
            hint: 'Check backend/.env file'
        });
    }

    if (!process.env.NEYNAR_SIGNER_UUID) {
        return res.status(500).json({
            error: 'NEYNAR_SIGNER_UUID not found in environment',
            hint: 'Check backend/.env file'
        });
    }

    // Optional: If no text provided, use default test message
    const castText = text || `🧪 Test cast from Fathom Agent - ${new Date().toISOString()}`;

    try {
        const hash = await farcasterBot.cast(castText);
        console.log(`[API] Test cast successful, hash: ${hash}`);
        res.json({
            success: true,
            hash,
            message: 'Cast posted successfully',
            text: castText
        });
    } catch (error: any) {
        console.error(`[API] Test cast failed:`, error.message);
        res.status(500).json({
            error: error.message,
            details: error.response?.data || 'No additional details'
        });
    }
});


// Sentiment Analysis Endpoints
app.get('/api/sentiment/user/:username', async (req, res) => {
    try {
        let { username } = req.params;
        // Decode URL-encoded username
        username = decodeURIComponent(username);
        // Normalize (remove .eth suffix if present)
        username = username.replace(/\.eth$/i, '');

        const insights = await sentimentAnalysisService.getUserInsights(username);

        if (!insights) {
            return res.status(404).json({ error: 'No sentiment data found for this user' });
        }

        res.json(insights);
    } catch (error: any) {
        console.error('[API] Sentiment fetch error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/sentiment/user/:username/analyze', async (req, res) => {
    try {
        let { username } = req.params;
        // Decode URL-encoded username
        username = decodeURIComponent(username);
        // Normalize (remove .eth suffix if present)
        username = username.replace(/\.eth$/i, '');
        const { forceRefresh } = req.body;

        console.log(`[API] Analyzing sentiment for user: ${username}`);
        const insights = await sentimentAnalysisService.fetchAndAnalyzeUser(username, forceRefresh === true);

        res.json({
            success: true,
            insights
        });
    } catch (error: any) {
        console.error('[API] Sentiment analysis error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/sentiment/users', (req, res) => {
    try {
        const users = sentimentAnalysisService.listUsersWithData();
        res.json({ users });
    } catch (error: any) {
        console.error('[API] List users error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Intelligence API Endpoints
app.get('/api/intelligence/token/:address', async (req, res) => {
    try {
        const { address } = req.params;
        const intelligence = await intelligenceService.getTokenIntelligence(address);

        if (!intelligence) {
            return res.status(404).json({ error: 'Token intelligence not found' });
        }

        res.json(intelligence);
    } catch (error: any) {
        console.error('[API] Error fetching token intelligence:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/intelligence/market/:marketId', async (req, res) => {
    try {
        const { marketId } = req.params;
        const intelligence = await intelligenceService.getMarketIntelligence(marketId);

        if (!intelligence) {
            return res.status(404).json({ error: 'Market intelligence not found' });
        }

        res.json(intelligence);
    } catch (error: any) {
        console.error('[API] Error fetching market intelligence:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/intelligence/opportunities', async (req, res) => {
    try {
        const minConfidence = req.query.minConfidence ? parseInt(req.query.minConfidence as string) : 70;
        const maxRisk = (req.query.maxRisk as 'LOW' | 'MEDIUM' | 'HIGH') || 'HIGH';
        const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;

        const opportunities = await intelligenceService.getTopOpportunities({
            minConfidence,
            maxRisk,
            limit
        });

        res.json({ opportunities });
    } catch (error: any) {
        console.error('[API] Error fetching opportunities:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/intelligence/decision/:marketId', async (req, res) => {
    try {
        const { marketId } = req.params;
        const decision = await intelligenceService.getAgentDecision(marketId);

        if (!decision) {
            return res.status(404).json({ error: 'Agent decision not found for this market' });
        }

        res.json(decision);
    } catch (error: any) {
        console.error('[API] Error fetching agent decision:', error);
        res.status(500).json({ error: error.message });
    }
});

// Chat Endpoint for User -> Agent communication
app.post('/api/chat', async (req, res) => {
    const { message, targetPersona } = req.body; // 'ARCHITECT' | 'HUNTER' | 'BOTH'
    const targets = targetPersona === 'BOTH' ? ['ARCHITECT', 'HUNTER'] : [targetPersona || 'HUNTER'];

    // BROADCAST: Acknowledge receipt
    // If BOTH, we might want to say "System Broadcast"
    // BROADCAST: Echo User Message for UI
    broadcast({
        type: 'USER',
        message: message,
        timestamp: Date.now()
    });

    const processHunter = async () => {
        // 1. Check for TRADING Intent
        const tradeIntent = personalityCore.detectTradeIntent(message);
        if (tradeIntent.isTrade) {
            broadcast({
                type: 'EXECUTION',
                message: `[HUNTER] Trading disabled during system upgrade (Solana Purge).`,
                timestamp: Date.now()
            });
            return "Trading currently disabled.";
        } else {
            // General Hunter Chat
            const response = await personalityCore.chatWithPersona('HUNTER', message, req.body.language || 'en');
            broadcast({
                type: 'EXECUTION',
                message: `[HUNTER] ${response}`,
                timestamp: Date.now()
            });
            return response;
        }
    };

    const processArchitect = async () => {
        // Block Trades in Architect Mode (Visual Complaint only)
        const tradeIntent = personalityCore.detectTradeIntent(message);
        if (tradeIntent.isTrade) {
            broadcast({
                type: 'ANALYSIS',
                message: `[ARCHITECT] Noted execution request. Monitoring Hunter performance.`,
                timestamp: Date.now()
            });
            return "Monitoring trade.";
        }

        // Fee / System Checks
        if (message.toLowerCase().includes('fee') || message.toLowerCase().includes('config')) {
            const decision = await personalityCore.considerFeeChange(message);
            broadcast({
                type: 'ANALYSIS',
                message: `[ARCHITECT] ${decision.decision}`,
                timestamp: Date.now()
            });
            return decision.decision;
        }

        if (message.toLowerCase().includes('status') || message.toLowerCase().includes('system')) {
            const status = await personalityCore.analyzeSystem();
            broadcast({
                type: 'ANALYSIS',
                message: `[ARCHITECT] ${status}`,
                timestamp: Date.now()
            });
            return status;
        }

        // Default Architect Response (Generic)
        // Default: Chat with Architect via LLM
        const response = await personalityCore.chatWithPersona('ARCHITECT', message, req.body.language || 'en');
        broadcast({
            type: 'ANALYSIS',
            message: `[ARCHITECT] ${response}`,
            timestamp: Date.now()
        });
        return response;
    };

    // Execute Logic
    const results = [];
    if (targets.includes('HUNTER')) {
        results.push(await processHunter());
    }
    if (targets.includes('ARCHITECT')) {
        results.push(await processArchitect());
    }

    return res.json({ response: "Processed", details: results });
});

// Swap Builder Endpoint (Frontend sends Quote + Pubkey, Backend builds Payload)
// This keeps the API logic centralized in the Agent.
app.post('/api/swap', async (req, res) => {
    const { quoteResponse, userPublicKey } = req.body;
    try {
        const swapTransaction = await copyTrader.buildSwapTransaction(quoteResponse, userPublicKey);
        if (swapTransaction) {
            res.json({ swapTransaction });
        } else {
            res.status(500).json({ error: "Failed to build swap transaction" });
        }
    } catch (e) {
        console.error("Swap build error", e);
        res.status(500).json({ error: e });
    }
});

// WebSocket Server
import http from 'http';
import { WebSocketServer } from 'ws';

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
    console.log('[FATHOM] Frontend connected to Brain Stream');

    // Send initial handshake
    ws.send(JSON.stringify({
        type: 'SYSTEM',
        message: 'FATHOM_CORE_CONNECTED',
        timestamp: Date.now()
    }));

    // Simple ping-pong for health
    ws.on('message', (message) => {
        if (message.toString() === 'ping') ws.send('pong');
    });
});

// Broadcast helper
const broadcast = (data: any) => {
    wss.clients.forEach((client) => {
        if (client.readyState === 1) { // OPEN
            client.send(JSON.stringify(data));
        }
    });
};

// Monkey-patch Bot Creation to emit event
const originalCreateFarcasterBot = botService.createFarcasterBot.bind(botService);
botService.createFarcasterBot = async (name: string) => {
    const bot = await originalCreateFarcasterBot(name);
    broadcast({
        type: 'ACTION',
        action: 'BOT_CREATED',
        details: `Deployed Farcaster Agent: @${bot.username}`,
        timestamp: Date.now()
    });
    return bot;
};

// --- FEE TRACKING API ENDPOINT ---
app.get('/api/fees', (req, res) => {
    try {
        const feeData = feeTracker.getFeeDataForAPI();
        res.json(feeData);
    } catch (error: any) {
        console.error('[API] Error fetching fees:', error);
        res.status(500).json({ error: error.message });
    }
});

// --- PAPER TRADING API ROUTES ---
app.use('/api/paper-trading', paperTradingRouter);

// Clanker Service & Routes
app.use('/api/clanker', clankerRouter);

// Discord Bot Initialization (if configured)
const discordBot = new DiscordBot();
if (process.env.DISCORD_BOT_TOKEN && process.env.DISCORD_SERVER_ID) {
    discordBot.initialize({
        token: process.env.DISCORD_BOT_TOKEN,
        serverId: process.env.DISCORD_SERVER_ID,
        autoRespond: true,
        persona: 'ARCHITECT', // Default persona for Discord
        conciergeMode: true,
        verificationChannelId: process.env.DISCORD_VERIFICATION_CHANNEL_ID,
        verifiedRoleId: process.env.DISCORD_VERIFIED_ROLE_ID,
        unverifiedRoleId: process.env.DISCORD_UNVERIFIED_ROLE_ID,
        minAccountAgeDays: parseInt(process.env.DISCORD_MIN_ACCOUNT_AGE_DAYS || '3', 10),
    }).catch((error) => {
        console.error('[FATHOM] Failed to initialize Discord bot:', error.message);
    });
} else if (process.env.DISCORD_BOT_TOKEN) {
    console.log('[FATHOM] Discord bot token found but DISCORD_SERVER_ID missing');
    console.log('[FATHOM] Run "npm run setup:discord" to get your server ID');
} else {
    console.log('[FATHOM] Discord bot not configured (missing DISCORD_BOT_TOKEN)');
}

// Telegram Bot Initialization (if configured)
const telegramBot = new TelegramBot();
if (process.env.TELEGRAM_BOT_TOKEN) {
    telegramBot.initialize({
        token: process.env.TELEGRAM_BOT_TOKEN,
        autoRespond: true,
        persona: 'ARCHITECT', // Default persona for Telegram
        conciergeMode: true, // Can respond proactively (30% chance)
    }).catch((error) => {
        console.error('[FATHOM] Failed to initialize Telegram bot:', error.message);
    });
} else {
    console.log('[FATHOM] Telegram bot not configured (missing TELEGRAM_BOT_TOKEN)');
}

// Fee Claim and Burn - Manual trigger only
import { FeeClaimScheduler } from './services/FeeClaimScheduler';

// Just check if configured - will create on demand when API is called
if (process.env.RETAKE_PRIVATE_KEY && process.env.CLANKER_POSITION_TOKEN_ID) {
    console.log('[FATHOM] Fee Claim and Burn ready');
    console.log(`[FATHOM]   Position: ${process.env.CLANKER_POSITION_TOKEN_ID}`);
    console.log(`[FATHOM]   Trigger: POST /api/fee-claim/burn`);
} else {
    console.log('[FATHOM] Fee Claim and Burn not configured');
    if (!process.env.RETAKE_PRIVATE_KEY) console.log('[FATHOM]   Missing: RETAKE_PRIVATE_KEY');
    if (!process.env.CLANKER_POSITION_TOKEN_ID) console.log('[FATHOM]   Missing: CLANKER_POSITION_TOKEN_ID');
}

// --- FEE CLAIM AND BURN API ENDPOINTS ---

// Swap and burn WETH that's already in the RETAKE wallet (for testing)
app.post('/api/fee-claim/test-swap-burn', async (req, res) => {
    try {
        if (!process.env.RETAKE_PRIVATE_KEY) {
            return res.status(503).json({ error: 'RETAKE_PRIVATE_KEY not configured' });
        }

        if (!process.env.CLANKER_POSITION_TOKEN_ID) {
            return res.status(503).json({ error: 'CLANKER_POSITION_TOKEN_ID not configured' });
        }

        const positionTokenId = parseInt(process.env.CLANKER_POSITION_TOKEN_ID, 10);
        const burnPercentage = parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33', 10);

        console.log('[API] Test swap and burn triggered');
        console.log(`[API] Will swap and burn ${burnPercentage}% of WETH balance`);

        // Import here to avoid loading if not needed
        const { FeeClaimBurner } = await import('./services/FeeClaimBurner');
        const burner = new FeeClaimBurner(positionTokenId, burnPercentage);

        // Check WETH balance
        const wethBalance = await burner['weth'].balanceOf(burner['retakeWallet'].address);

        if (wethBalance === BigInt(0)) {
            return res.status(400).json({
                error: 'No WETH balance',
                message: 'RETAKE wallet has no WETH to swap and burn'
            });
        }

        console.log(`[API] WETH balance: ${wethBalance.toString()}`);

        // Calculate burn amount
        const wethForBurn = (wethBalance * BigInt(burnPercentage)) / BigInt(100);

        // Swap and burn
        const swapResult = await burner['swapWETHToFathom'](wethForBurn.toString());
        const burnTxHash = await burner['burnFathom'](swapResult.fathomOut);

        res.json({
            success: true,
            message: 'Swap and burn completed',
            wethBalance: wethBalance.toString(),
            wethBurned: wethForBurn.toString(),
            fathomBurned: swapResult.fathomOut,
            swapTxHash: swapResult.txHash,
            burnTxHash
        });
    } catch (error: any) {
        console.error('[API] Error in swap and burn:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Full flow: Claim + Swap + Burn
app.post('/api/fee-claim/burn', async (req, res) => {
    try {
        if (!process.env.RETAKE_PRIVATE_KEY) {
            return res.status(503).json({ error: 'RETAKE_PRIVATE_KEY not configured' });
        }

        if (!process.env.CLANKER_POSITION_TOKEN_ID) {
            return res.status(503).json({ error: 'CLANKER_POSITION_TOKEN_ID not configured' });
        }

        const positionTokenId = parseInt(process.env.CLANKER_POSITION_TOKEN_ID, 10);
        const burnPercentage = parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33', 10);

        console.log('[API] Full fee claim and burn triggered');

        const tempScheduler = new FeeClaimScheduler(
            positionTokenId,
            burnPercentage,
            farcasterBot,
            telegramBot,
            discordBot
        );

        const burnRecord = await tempScheduler.triggerManualBurn();

        res.json({
            success: true,
            message: 'Fee claim and burn completed successfully',
            record: burnRecord
        });
    } catch (error: any) {
        console.error('[API] Error triggering fee claim:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// --- STAKING FEE DISTRIBUTION API ENDPOINTS ---

app.get('/api/staking/distribution/stats', (req, res) => {
    try {
        if (!stakingDistributor) {
            return res.status(503).json({ error: 'Staking distributor not initialized' });
        }
        const stats = stakingDistributor.getStats();
        res.json(stats);
    } catch (error: any) {
        console.error('[API] Error fetching distribution stats:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/staking/distribution/update-config', async (req, res) => {
    try {
        if (!stakingDistributor) {
            return res.status(503).json({ error: 'Staking distributor not initialized' });
        }

        const { source, percent } = req.body;

        if (!source || percent === undefined) {
            return res.status(400).json({ error: 'source and percent required' });
        }

        if (!['lp', 'agent', 'prediction'].includes(source)) {
            return res.status(400).json({ error: 'Invalid source. Must be lp, agent, or prediction' });
        }

        stakingDistributor.updateFeePercent(source as 'lp' | 'agent' | 'prediction', percent);
        res.json({ success: true, source, percent });
    } catch (error: any) {
        console.error('[API] Error updating fee config:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/staking/distribution/distribute-agent-profits', async (req, res) => {
    try {
        if (!stakingDistributor) {
            return res.status(503).json({ error: 'Staking distributor not initialized' });
        }

        const { profit } = req.body;

        if (!profit) {
            return res.status(400).json({ error: 'profit amount required (in wei)' });
        }

        const txHash = await stakingDistributor.distributeAgentProfits(profit);
        res.json({ success: true, txHash });
    } catch (error: any) {
        console.error('[API] Error distributing agent profits:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/staking/distribution/distribute-prediction-fees', async (req, res) => {
    try {
        if (!stakingDistributor) {
            return res.status(503).json({ error: 'Staking distributor not initialized' });
        }

        const { fees } = req.body;

        if (!fees) {
            return res.status(400).json({ error: 'fees amount required (in wei)' });
        }

        const txHash = await stakingDistributor.distributePredictionMarketFees(fees);
        res.json({ success: true, txHash });
    } catch (error: any) {
        console.error('[API] Error distributing prediction fees:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/staking/distribution/distribute-lp-fees', async (req, res) => {
    try {
        if (!stakingDistributor) {
            return res.status(503).json({ error: 'Staking distributor not initialized' });
        }

        const { fees } = req.body;

        if (!fees) {
            return res.status(400).json({ error: 'fees amount required (in wei)' });
        }

        const txHash = await stakingDistributor.distributeLPFees(fees);
        res.json({ success: true, txHash });
    } catch (error: any) {
        console.error('[API] Error distributing LP fees:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/staking/distribution/distribute-all-pending', async (req, res) => {
    try {
        if (!stakingDistributor) {
            return res.status(503).json({ error: 'Staking distributor not initialized' });
        }

        const results = await stakingDistributor.distributeAllPending();
        res.json(results);
    } catch (error: any) {
        console.error('[API] Error distributing pending claims:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/staking/distribution/record-pending', async (req, res) => {
    try {
        if (!stakingDistributor) {
            return res.status(503).json({ error: 'Staking distributor not initialized' });
        }

        const { source, amount } = req.body;

        if (!source || !amount) {
            return res.status(400).json({ error: 'source and amount required' });
        }

        if (!['lp', 'agent', 'prediction'].includes(source)) {
            return res.status(400).json({ error: 'Invalid source. Must be lp, agent, or prediction' });
        }

        stakingDistributor.recordPendingClaim(source as 'lp' | 'agent' | 'prediction', amount);
        res.json({ success: true });
    } catch (error: any) {
        console.error('[API] Error recording pending claim:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/staking/distribution/balance-check', async (req, res) => {
    try {
        if (!stakingDistributor) {
            return res.status(503).json({ error: 'Staking distributor not initialized' });
        }

        const increase = await stakingDistributor.checkBalanceIncrease();
        res.json({
            increase: increase,
            increaseFormatted: ethers.formatEther(increase)
        });
    } catch (error: any) {
        console.error('[API] Error checking balance:', error);
        res.status(500).json({ error: error.message });
    }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('[FATHOM] Shutting down...');
    await discordBot.shutdown();
    await telegramBot.shutdown();
    nftEventListener.stop();
    feeTracker.stop();
    stakingDistributor?.stop();
    feeClaimScheduler?.stop();
    server.close();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('[FATHOM] Shutting down...');
    await discordBot.shutdown();
    await telegramBot.shutdown();
    farcasterBot.stop();
    nftEventListener.stop();
    feeTracker.stop();
    stakingDistributor?.stop();
    feeClaimScheduler?.stop();
    await ElizaRuntimeManager.shutdown(); // Shutdown ElizaOS agents
    server.close();
    process.exit(0);
});

// DISABLED: Auto-start Farcaster Bot - use test endpoint instead
// Use POST /api/farcaster/test-cast with your wallet address to test posting
console.log('[FATHOM] Farcaster autonomous agent DISABLED - use /api/farcaster/test-cast endpoint to test');

// Initialize ElizaOS Agents
async function initializeEliza() {
    try {
        console.log('[FATHOM] Initializing ElizaOS agents (Architect & Hunter)...');
        await ElizaRuntimeManager.initialize();
        console.log('[FATHOM] ✅ ElizaOS agents ready');
    } catch (error: any) {
        console.error('[FATHOM] ⚠️ ElizaOS initialization failed:', error.message);
        console.error('[FATHOM] ElizaOS features will be unavailable');
    }
}

// Start Server
console.log(`[FATHOM] About to start server on port ${PORT}...`);
console.log(`[FATHOM] Server object exists:`, !!server);
console.log(`[FATHOM] PORT value:`, PORT);

try {
    server.listen(PORT, () => {
        console.log(`[FATHOM] ✅ Backend (HTTP + WS) active on port ${PORT}`);

        // Initialize ElizaOS after server starts (don't await, let it run in background)
        initializeEliza().catch((error: any) => {
            console.error('[FATHOM] ⚠️ ElizaOS initialization failed:', error.message);
        });
    });

    server.on('error', (error: any) => {
        if (error.code === 'EADDRINUSE') {
            console.error(`[FATHOM] ❌ Port ${PORT} is already in use`);
        } else {
            console.error(`[FATHOM] ❌ Server error:`, error);
        }
    });
} catch (error: any) {
    console.error(`[FATHOM] ❌ Failed to start server:`, error);
    process.exit(1);
}
