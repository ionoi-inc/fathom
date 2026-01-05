import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { AnalysisService } from './services/AnalysisService';
import { BotService } from './services/BotService';
import { IdentityService } from './services/IdentityService';

dotenv.config();

const app = express();

// CORS configuration - allow ngrok and localhost
const allowedOrigins = [
    'https://746dddb01115.ngrok-free.app',
    'http://localhost:3000',
    'http://localhost:3001',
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

const PORT = process.env.PORT || 3001;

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
import { PersonalityService } from './services/PersonalityService';
import { SignalParser } from './services/SignalParser';

const signalParser = new SignalParser();
const personalityCore = new PersonalityService();
const farcasterBot = new FarcasterBot();

// Fathom EVM Service (Drown Port)
import { FathomService } from './services/FathomService';
import { FeeTracker } from './services/FeeTracker';
import { VaultService } from './services/evm/VaultService';
import { CopyTrader } from './services/CopyTrader';
import { SolanaWalletManager } from './services/SolanaWalletManager';

const fathomService = new FathomService();
const vaultService = new VaultService(); // Init Vault
const feeTracker = new FeeTracker();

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

const agentSignalService = new AgentSignalService(SOLANA_RPC);
const copyTradingNetwork = new CopyTradingNetwork(agentSignalService, SOLANA_RPC);
const patternAnalyzer = new PatternAnalyzer(copyTradingNetwork, agentSignalService);

const babylonIntegration = new BabylonIntegration(
    process.env.BABYLON_API_KEY || '',
    analysisService,
    personalityCore,
    agentSignalService,
    patternAnalyzer
);

// Auto-start CopyTrader (Passive Mode)
copyTrader.start();

// --- WALLET API ENDPOINTS ---

import { FathomWallet, AbyssWallet } from './config/agents';
import { formatEther } from 'viem'; // or ethers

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
        // Need provider to fetch balance. FathomWallet has .provider
        const getBal = async (w: any) => {
            if (!w) return 0;
            const bal = await w.provider?.getBalance(w.address);
            return bal ? parseFloat(formatEther(bal)) : 0; // Helper or just divide by 1e18
        };

        // Note: formatEther is not imported from 'viem' usually in this context if we use ethers wallet.
        // ethers.formatEther is standard. Assuming ethers is available or we use simple math.
        // Let's use string conversion safely.
        const toEth = (wei: bigint) => Number(wei) / 1e18;

        const fBal = FathomWallet ? await FathomWallet.provider?.getBalance(FathomWallet.address) : 0n;
        const aBal = AbyssWallet ? await AbyssWallet.provider?.getBalance(AbyssWallet.address) : 0n;

        const wallets = [
            {
                name: 'Fathom (Architect)',
                address: FathomWallet?.address || 'Not Configured',
                purpose: 'token_deployment',
                balance: fBal ? toEth(fBal) : 0
            },
            {
                name: 'Abyss (Hunter)',
                address: AbyssWallet?.address || 'Not Configured',
                purpose: 'copy_trading',
                balance: aBal ? toEth(aBal) : 0
            }
        ];
        res.json({ wallets });
    } catch (e: any) {
        console.error('[API] Error fetching EVM wallets:', e);
        res.status(500).json({ error: e.message });
    }
});

// Track server start time for uptime calculation
const serverStartTime = Date.now();

// Auto-Start and Add Monitor Target (Hardcoded for now as per user request to 'connect dots')
fathomService.start();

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

app.post('/api/fathom/targets', (req, res) => {
    const { target } = req.body;
    if (!target) {
        return res.status(400).json({ error: 'target is required' });
    }
    console.log(`[API] Adding Target: ${target}`);
    fathomService.addTarget(target);
    res.json({ success: true, target });
});

app.delete('/api/fathom/targets', (req, res) => {
    const { target } = req.body;
    if (!target) {
        return res.status(400).json({ error: 'target is required' });
    }
    console.log(`[API] Removing Target: ${target}`);
    fathomService.removeTarget(target);
    res.json({ success: true, target });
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
                const searchUrl = `https://api.neynar.com/v2/farcaster/user/search?q=${q}&viewer_fid=3`;
                const searchResponse = await fetch(searchUrl, {
                    headers: { 'api_key': neynarKey, 'accept': 'application/json' }
                });

                if (!searchResponse.ok) {
                    return res.status(404).json({ error: 'Not found' });
                }

                const searchJson = await searchResponse.json();
                const users = searchJson.result?.users || searchJson.users || [];

                if (users.length === 0) {
                    return res.status(404).json({ error: 'Not found' });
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
                discordActive = discordService?.isConnected() || false;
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

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('[FATHOM] Shutting down...');
    await discordBot.shutdown();
    server.close();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('[FATHOM] Shutting down...');
    await discordBot.shutdown();
    farcasterBot.stop();
    server.close();
    process.exit(0);
});

// Auto-start Farcaster Bot if configured
if (process.env.NEYNAR_SIGNER_UUID) {
    farcasterBot.start();
} else {
    console.log('[FATHOM] Farcaster autonomous agent skipped (missing NEYNAR_SIGNER_UUID)');
}

// Start Server (Change app.listen to server.listen)
server.listen(PORT, () => {
    console.log(`[FATHOM] Backend (HTTP + WS) active on port ${PORT}`);
});
