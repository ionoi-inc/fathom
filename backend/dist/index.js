"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const express_1 = __importDefault(require("express"));
const path_1 = __importDefault(require("path"));
const eliza_1 = __importDefault(require("./routes/eliza"));
const farcaster_1 = __importDefault(require("./routes/farcaster"));
const openai_info_1 = __importDefault(require("./routes/openai-info"));
const mcap_simulator_1 = __importDefault(require("./routes/mcap-simulator"));
const AnalysisService_1 = require("./services/AnalysisService");
const BotService_1 = require("./services/BotService");
const ElizaRuntimeManager_1 = require("./services/ElizaRuntimeManager");
const IdentityService_1 = require("./services/IdentityService");
const HealthService_1 = require("./services/HealthService");
const FaucetRefillService_1 = require("./services/FaucetRefillService");
// --- HEALTH MONITORING (Must be first) ---
const healthService = HealthService_1.HealthService.getInstance();
// Global Error Handlers
process.on('uncaughtException', (error) => {
    console.error('[FATAL] Uncaught Exception:', error);
    healthService.reportError('SYSTEM_FATAL', error);
    // Ideally we might restart, but for now we just log to persist the error in memory
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('[FATAL] Unhandled Rejection:', reason);
    healthService.reportError('SYSTEM_FATAL', reason instanceof Error ? reason : String(reason));
});
// Load .env files from backend directory
// When compiled, __dirname is in dist/, so go up one level to backend root
// When running from source, __dirname is in src/, so go up one level to backend root
const backendDir = path_1.default.resolve(__dirname, '..');
const envLocalPath = path_1.default.join(backendDir, '.env.local');
const envPath = path_1.default.join(backendDir, '.env');
// Load env files quietly
dotenv_1.default.config({ path: envLocalPath });
dotenv_1.default.config({ path: envPath });
// Suppress ElizaOS verbose logging
process.env.VERBOSE = 'false';
const app = (0, express_1.default)();
// CORS configuration - allow ngrok and localhost
const allowedOrigins = [
    'https://746dddb01115.ngrok-free.app',
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:5100', // Fathom frontend (local dev)
    'http://localhost:5101', // Fathom backend (local dev)
    'http://localhost:5173', // Streaming dashboard (Vite dev server)
    'http://localhost:5174', // Streaming dashboard (Vite fallback port)
    'http://fathomtheabyss.xyz',
    'https://fathomtheabyss.xyz',
    'http://www.fathomtheabyss.xyz',
    'https://www.fathomtheabyss.xyz',
    process.env.FRONTEND_URL,
    process.env.NGROK_URL
].filter(Boolean);
app.use((0, cors_1.default)({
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
        }
        else {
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
app.use(express_1.default.json());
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
    }
    else {
        res.status(403).send('CORS not allowed');
    }
});
const PORT = process.env.PORT || 5101;
// Service Initialization
const identityService = new IdentityService_1.IdentityService();
const analysisService = new AnalysisService_1.AnalysisService();
// Routes
app.get('/health', (req, res) => {
    res.json({ status: 'ok', system: 'FATHOM_BACKEND', version: '0.1.0' });
});
app.get('/api/identify/:wallet', async (req, res) => {
    const { wallet } = req.params;
    const identity = await IdentityService_1.IdentityService.resolveWalletToUser(wallet);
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
const botService = new BotService_1.BotService();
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
app.use('/api/eliza', eliza_1.default);
// OpenAI Info Route (credit/usage tracking)
app.use('/api/openai-info', openai_info_1.default);
// Market Cap Simulator Route
app.use('/api/mcap-simulator', mcap_simulator_1.default);
// Discord Setup Endpoint
const DiscordServerSetup_1 = require("./services/DiscordServerSetup");
const DiscordSetupService_1 = require("./services/DiscordSetupService");
app.get('/api/discord/setup', async (req, res) => {
    const token = process.env.DISCORD_BOT_TOKEN;
    if (!token) {
        return res.status(400).json({
            error: 'DISCORD_BOT_TOKEN not configured',
            message: 'Please add DISCORD_BOT_TOKEN to your .env file'
        });
    }
    try {
        const setupService = new DiscordSetupService_1.DiscordSetupService(token);
        const result = await setupService.completeSetup();
        res.json(result);
    }
    catch (error) {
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
        const setupService = new DiscordSetupService_1.DiscordSetupService(token);
        const servers = await setupService.getServers();
        res.json({ servers });
    }
    catch (error) {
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
        const setupService = new DiscordServerSetup_1.DiscordServerSetup(token);
        const structure = await setupService.setupServer(serverId);
        await setupService.disconnect();
        res.json({ success: true, structure });
    }
    catch (error) {
        res.status(500).json({
            error: 'Failed to setup server',
            message: error.message
        });
    }
});
const DiscordBot_1 = require("./services/DiscordBot");
const ElizaChatService_1 = require("./services/ElizaChatService");
const FarcasterBot_1 = require("./services/FarcasterBot");
const SentimentAnalysisService_1 = require("./services/SentimentAnalysisService");
const SignalParser_1 = require("./services/SignalParser");
const TelegramBot_1 = require("./services/TelegramBot");
const signalParser = new SignalParser_1.SignalParser();
let farcasterBot = null;
const sentimentAnalysisService = new SentimentAnalysisService_1.SentimentAnalysisService();
// Fathom EVM Service (Drown Port)
const CopyTradeOpportunityEngine_1 = require("./services/CopyTradeOpportunityEngine");
const CopyTrader_1 = require("./services/CopyTrader");
const FathomService_1 = require("./services/FathomService");
const FeeTracker_1 = require("./services/FeeTracker");
const NFTEventListener_1 = require("./services/NFTEventListener");
const SolanaWalletManager_1 = require("./services/SolanaWalletManager");
const StakingFeeDistributor_1 = require("./services/StakingFeeDistributor");
const StakerTrackingService_1 = require("./services/StakerTrackingService");
const VaultService_1 = require("./services/evm/VaultService");
const fathomService = new FathomService_1.FathomService();
// Initialize VaultService safely (will warn if VAULT_ADDRESS missing but won't crash)
let vaultService;
try {
    vaultService = new VaultService_1.VaultService();
}
catch (error) {
    console.error('[FATHOM] Failed to initialize VaultService:', error.message);
    // Create a dummy instance that will return errors for vault operations
    vaultService = {};
}
const feeTracker = new FeeTracker_1.FeeTracker();
const nftEventListener = new NFTEventListener_1.NFTEventListener(feeTracker);
// Create intelligence collectors for Discord and Telegram (before bot initialization)
const DiscordIntelligenceCollector_1 = require("./services/DiscordIntelligenceCollector");
const TelegramIntelligenceCollector_1 = require("./services/TelegramIntelligenceCollector");
const discordIntelligenceCollector = new DiscordIntelligenceCollector_1.DiscordIntelligenceCollector(sentimentAnalysisService);
const telegramIntelligenceCollector = new TelegramIntelligenceCollector_1.TelegramIntelligenceCollector(sentimentAnalysisService);
// Telegram Bot Initialization (enabled by default if token is provided)
let telegramBot = null;
const shouldEnableTelegramBot = process.env.ENABLE_TELEGRAM_BOT === 'true' ||
    (process.env.NODE_ENV === 'production' && process.env.ENABLE_TELEGRAM_BOT !== 'false');
if (shouldEnableTelegramBot && process.env.TELEGRAM_BOT_TOKEN) {
    telegramBot = new TelegramBot_1.TelegramBot();
    telegramBot.initialize({
        token: process.env.TELEGRAM_BOT_TOKEN,
        autoRespond: true,
        persona: 'FATHOM', // Default persona for Telegram
        conciergeMode: true, // Can respond proactively (30% chance)
        intelligenceCollector: telegramIntelligenceCollector, // Hook in intelligence collector
    }).catch((error) => {
        console.error('[FATHOM] Failed to initialize Telegram bot:', error.message);
    });
}
else if (shouldEnableTelegramBot) {
    console.log('[FATHOM] TelegramBot not configured (missing TELEGRAM_BOT_TOKEN)');
}
else {
    console.log('[FATHOM] TelegramBot disabled (set ENABLE_TELEGRAM_BOT=true to enable)');
}
// Initialize StakingFeeDistributor (will only be initialized if enabled)
let stakingDistributor = null;
let stakerTrackingService = null;
const STAKING_CONTRACT_ADDRESS = process.env.STAKING_CONTRACT_ADDRESS;
const shouldEnableStakingDistributor = process.env.ENABLE_STAKING_DISTRIBUTOR === 'true' ||
    (process.env.NODE_ENV === 'production' && process.env.ENABLE_STAKING_DISTRIBUTOR !== 'false');
if (STAKING_CONTRACT_ADDRESS && shouldEnableStakingDistributor) {
    try {
        stakingDistributor = new StakingFeeDistributor_1.StakingFeeDistributor(STAKING_CONTRACT_ADDRESS, process.env.BASE_RPC_URL || process.env.RPC_URL, telegramBot || undefined, process.env.TELEGRAM_CHAT_ID ? parseInt(process.env.TELEGRAM_CHAT_ID) : undefined);
        stakingDistributor.initialize().then(() => {
            stakingDistributor.start();
            console.log('[FATHOM] StakingFeeDistributor started');
        }).catch((error) => {
            console.error('[FATHOM] Failed to initialize StakingFeeDistributor:', error.message);
        });
        // Initialize StakerTrackingService (for tracking stakers and caching PFPs)
        stakerTrackingService = new StakerTrackingService_1.StakerTrackingService(STAKING_CONTRACT_ADDRESS, process.env.BASE_RPC_URL || process.env.RPC_URL);
    }
    catch (error) {
        console.error('[FATHOM] Failed to create StakingFeeDistributor:', error.message);
    }
}
else if (shouldEnableStakingDistributor) {
    console.log('[FATHOM] StakingFeeDistributor missing STAKING_CONTRACT_ADDRESS');
}
else {
    console.log('[FATHOM] StakingFeeDistributor disabled (set ENABLE_STAKING_DISTRIBUTOR=true to enable)');
}
// Solana Agent Services (Restored)
// Solana Agent Services (Restored)
const SOLANA_RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
// Get keys from environment (they should be loaded by now via dotenv.config calls)
const ABYSS_KEY = process.env.ABYSS_SOLANA_PRIVATE_KEY;
const FATHOM_KEY = process.env.FATHOM_SOLANA_PRIVATE_KEY;
if (!ABYSS_KEY) {
    console.warn('[FATHOM] ABYSS_SOLANA_PRIVATE_KEY not found in environment');
}
if (!FATHOM_KEY) {
    console.warn('[FATHOM] FATHOM_SOLANA_PRIVATE_KEY not found in environment');
}
const abyssSolanaWallet = new SolanaWalletManager_1.SolanaWalletManager(SOLANA_RPC, ABYSS_KEY);
const fathomSolanaWallet = new SolanaWalletManager_1.SolanaWalletManager(SOLANA_RPC, FATHOM_KEY);
const copyTrader = new CopyTrader_1.CopyTrader(abyssSolanaWallet);
// Babylon Integration Services
const AgentSignalService_1 = require("./services/AgentSignalService");
const BabylonIntegration_1 = require("./services/BabylonIntegration");
const CopyTradingNetwork_1 = require("./services/CopyTradingNetwork");
const CuratorService_1 = require("./services/CuratorService");
const PatternAnalyzer_1 = require("./services/PatternAnalyzer");
// Initialize CuratorService
const curatorService = new CuratorService_1.CuratorService(process.env.BASE_RPC_URL || process.env.RPC_URL);
const agentSignalService = new AgentSignalService_1.AgentSignalService(SOLANA_RPC, curatorService);
const copyTradingNetwork = new CopyTradingNetwork_1.CopyTradingNetwork(agentSignalService, SOLANA_RPC, curatorService);
const patternAnalyzer = new PatternAnalyzer_1.PatternAnalyzer(copyTradingNetwork, agentSignalService);
// Get BaseMonitoringService from FathomService (need to expose it)
// For now, we'll create the engine after BabylonIntegration and set it
const babylonIntegration = new BabylonIntegration_1.BabylonIntegration(process.env.BABYLON_API_KEY || '', analysisService, agentSignalService, patternAnalyzer, process.env.BASE_RPC_URL, process.env.SOLANA_RPC_URL, undefined, // copyTradeEngine - will be set later
curatorService);
// Create CopyTradeOpportunityEngine after all services are initialized
const copyTradeOpportunityEngine = new CopyTradeOpportunityEngine_1.CopyTradeOpportunityEngine(sentimentAnalysisService, fathomService.getMonitor(), babylonIntegration, fathomService);
// Create MetaPredictionEngine
const MetaPredictionEngine_1 = require("./services/MetaPredictionEngine");
const metaPredictionEngine = new MetaPredictionEngine_1.MetaPredictionEngine(copyTradeOpportunityEngine, sentimentAnalysisService);
// Inject MetaPredictionEngine into CopyTradeOpportunityEngine
copyTradeOpportunityEngine.setMetaPredictionEngine(metaPredictionEngine);
// Set the engine in BabylonIntegration
babylonIntegration.setCopyTradeEngine(copyTradeOpportunityEngine);
// Create IntelligenceService
const IntelligenceService_1 = require("./services/IntelligenceService");
const intelligenceService = new IntelligenceService_1.IntelligenceService(copyTradeOpportunityEngine, babylonIntegration);
// Paper Trading Service
const clanker_1 = __importStar(require("./routes/clanker"));
const paperTrading_1 = __importStar(require("./routes/paperTrading"));
const ClankerService_1 = require("./services/ClankerService");
const PaperTradingService_1 = require("./services/PaperTradingService");
const paperTradingService = new PaperTradingService_1.PaperTradingService(process.env.BASE_RPC_URL || process.env.RPC_URL);
// Clanker Service (Public API - no auth required)
const clankerService = new ClankerService_1.ClankerService();
(0, clanker_1.setClankerService)(clankerService);
// ClankerService initialized quietly
// Initialize Paper Trading Service
paperTradingService.initialize().then(() => {
    // Paper Trading Service initialized
    // Set up broadcast callback for WebSocket
    paperTradingService.setBroadcastCallback((event) => {
        broadcast(event);
    });
    // Set service for API routes
    (0, paperTrading_1.setPaperTradingService)(paperTradingService);
    // Schedule trading cycles every 15 minutes
    const shouldEnablePaperTrading = process.env.ENABLE_PAPER_TRADING === 'true' ||
        (process.env.NODE_ENV === 'production' && process.env.ENABLE_PAPER_TRADING !== 'false');
    if (shouldEnablePaperTrading) {
        const TRADING_INTERVAL = 15 * 60 * 1000; // 15 minutes
        setInterval(async () => {
            console.log('[PaperTrading] Running scheduled trading cycles...');
            try {
                // Run both agents concurrently
                const [architectResult, hunterResult] = await Promise.allSettled([
                    paperTradingService.executeTradingCycle('FATHOM'),
                    paperTradingService.executeTradingCycle('ABYSS'),
                ]);
                if (architectResult.status === 'fulfilled') {
                    console.log('[FATHOM] Result:', architectResult.value.message);
                }
                else {
                    console.error('[FATHOM] Error:', architectResult.reason);
                }
                if (hunterResult.status === 'fulfilled') {
                    console.log('[ABYSS] Result:', hunterResult.value.message);
                }
                else {
                    console.error('[ABYSS] Error:', hunterResult.reason);
                }
            }
            catch (error) {
                console.error('[PaperTrading] Scheduled cycle error:', error.message);
            }
        }, TRADING_INTERVAL);
        console.log('[FATHOM] Paper Trading scheduled');
    }
    else {
        console.log('[FATHOM] Paper Trading disabled (set ENABLE_PAPER_TRADING=true to enable)');
    }
}).catch((error) => {
    console.error('[FATHOM] Failed to initialize Paper Trading Service:', error.message);
});
// Auto-start CopyTrader (Passive Mode)
copyTrader.start();
// Auto-start NFT Event Listener
// Auto-start NFT Event Listener
nftEventListener.start().catch((error) => {
    console.error('[FATHOM] Failed to start NFT event listener:', error.message);
});
// --- WALLET API ENDPOINTS ---
const ethers_1 = require("ethers");
const agents_1 = require("./config/agents");
app.get('/api/wallets/solana', async (req, res) => {
    try {
        const wallets = [
            {
                name: 'Fathom',
                publicKey: fathomSolanaWallet.getPublicKey()?.toString() || 'Not Configured',
                purpose: 'token_deployment',
                balance: await fathomSolanaWallet.getBalance()
            },
            {
                name: 'Abyss',
                publicKey: abyssSolanaWallet.getPublicKey()?.toString() || 'Not Configured',
                purpose: 'copy_trading',
                balance: await abyssSolanaWallet.getBalance()
            }
        ];
        res.json({ wallets });
    }
    catch (e) {
        console.error('[API] Error fetching Solana wallets:', e);
        res.status(500).json({ error: e.message });
    }
});
app.get('/api/wallets/evm', async (req, res) => {
    try {
        const FATHOM_TOKEN_ADDRESS = '0x945320509683cfc75190684a8d258e8711353b07'; // FATHOM token on Base
        const ERC20_ABI = ['function balanceOf(address owner) view returns (uint256)'];
        const toEth = (wei) => Number(wei) / 1e18;
        const toFathom = (raw) => Number(raw) / 1e18; // FATHOM has 18 decimals
        // Get ETH balances
        const fEthBal = agents_1.FathomWallet ? await agents_1.FathomWallet.provider?.getBalance(agents_1.FathomWallet.address) : BigInt(0);
        const aEthBal = agents_1.AbyssWallet ? await agents_1.AbyssWallet.provider?.getBalance(agents_1.AbyssWallet.address) : BigInt(0);
        // Get FATHOM token balances
        let fFathomBal = BigInt(0);
        let aFathomBal = BigInt(0);
        if (agents_1.FathomWallet?.provider && agents_1.FathomWallet.address) {
            try {
                const tokenContract = new ethers_1.ethers.Contract(FATHOM_TOKEN_ADDRESS, ERC20_ABI, agents_1.FathomWallet.provider);
                fFathomBal = await tokenContract.balanceOf(agents_1.FathomWallet.address);
            }
            catch (e) {
                console.warn('[API] Error fetching Fathom wallet FATHOM balance:', e);
            }
        }
        if (agents_1.AbyssWallet?.provider && agents_1.AbyssWallet.address) {
            try {
                const tokenContract = new ethers_1.ethers.Contract(FATHOM_TOKEN_ADDRESS, ERC20_ABI, agents_1.AbyssWallet.provider);
                aFathomBal = await tokenContract.balanceOf(agents_1.AbyssWallet.address);
            }
            catch (e) {
                console.warn('[API] Error fetching Abyss wallet FATHOM balance:', e);
            }
        }
        const wallets = [
            {
                name: 'Fathom',
                address: agents_1.FathomWallet?.address || 'Not Configured',
                purpose: 'token_deployment',
                balance: fEthBal ? toEth(fEthBal) : 0, // ETH balance (backward compatibility)
                ethBalance: fEthBal ? toEth(fEthBal) : 0,
                fathomBalance: fFathomBal ? toFathom(fFathomBal) : 0
            },
            {
                name: 'Abyss',
                address: agents_1.AbyssWallet?.address || 'Not Configured',
                purpose: 'copy_trading',
                balance: aEthBal ? toEth(aEthBal) : 0, // ETH balance (backward compatibility)
                ethBalance: aEthBal ? toEth(aEthBal) : 0,
                fathomBalance: aFathomBal ? toFathom(aFathomBal) : 0
            }
        ];
        res.json({ wallets });
    }
    catch (e) {
        console.error('[API] Error fetching EVM wallets:', e);
        res.status(500).json({ error: e.message });
    }
});
// --- CURATOR API ENDPOINTS ---
app.get('/api/curators', async (req, res) => {
    try {
        const curators = curatorService.getAllCurators();
        res.json({ curators });
    }
    catch (e) {
        console.error('[API] Error fetching curators:', e);
        res.status(500).json({ error: e.message });
    }
});
app.get('/api/curators/leaderboard', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 20;
        const leaderboard = curatorService.getLeaderboard(limit);
        res.json({ leaderboard });
    }
    catch (e) {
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
    }
    catch (e) {
        console.error('[API] Error fetching curator profile:', e);
        res.status(500).json({ error: e.message });
    }
});
app.get('/api/curators/:wallet/signals', async (req, res) => {
    try {
        const { wallet } = req.params;
        const limit = parseInt(req.query.limit) || 50;
        const allSignals = agentSignalService.getRecentSignals(1000);
        const curatorSignals = allSignals.filter(s => s.curatorWallet?.toLowerCase() === wallet.toLowerCase());
        res.json({
            signals: curatorSignals.slice(0, limit),
            total: curatorSignals.length
        });
    }
    catch (e) {
        console.error('[API] Error fetching curator signals:', e);
        res.status(500).json({ error: e.message });
    }
});
// --- FARCASTER API ENDPOINTS ---
app.use('/api/farcaster', farcaster_1.default);
// Track server start time for uptime calculation
const serverStartTime = Date.now();
// Auto-Start and Add Monitor Target (Hardcoded for now as per user request to 'connect dots')
const shouldEnableMonitoring = process.env.ENABLE_FATHOM_MONITOR === 'true' ||
    (process.env.NODE_ENV === 'production' && process.env.ENABLE_FATHOM_MONITOR !== 'false');
if (shouldEnableMonitoring) {
    fathomService.start();
    console.log('[FATHOM] FathomService monitoring started');
}
else {
    console.log('[FATHOM] FathomService monitoring disabled (set ENABLE_FATHOM_MONITOR=true to enable)');
}
// Initialize curators from tracked users (quietly)
(async () => {
    try {
        const targets = fathomService.getTargets();
        for (const target of targets) {
            try {
                const wallets = await IdentityService_1.IdentityService.resolveFidToWallets(target);
                if (wallets.length > 0) {
                    const primaryWallet = wallets[0];
                    const identity = await IdentityService_1.IdentityService.resolveWalletToUser(primaryWallet);
                    await curatorService.initializeCurator(primaryWallet, identity?.username);
                }
                else if (typeof target === 'string' && (target.startsWith('0x') || target.length > 30)) {
                    const identity = await IdentityService_1.IdentityService.resolveWalletToUser(target);
                    await curatorService.initializeCurator(target, identity?.username);
                }
            }
            catch {
                // Skip failed curator init
            }
        }
    }
    catch {
        // Curator init error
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
    }
    catch (e) {
        console.error(`[API] Failed to add target:`, e);
        res.status(500).json({ error: 'Failed to add target', details: e.message });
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
    }
    catch (e) {
        console.error(`[API] Failed to remove target:`, e);
        res.status(500).json({ error: 'Failed to remove target', details: e.message });
    }
});
app.get('/api/fathom/lookup', async (req, res) => {
    const { q } = req.query;
    if (!q || typeof q !== 'string')
        return res.status(400).json({ error: 'Query required' });
    try {
        console.log(`[Lookup] Query: ${q}`);
        // Check if query is a wallet address (0x... or Solana address) or username
        const isWalletAddress = q.startsWith('0x') || (q.length > 30 && !q.includes(' ') && !q.match(/^[a-zA-Z0-9_]+$/));
        let identity;
        let verifications = [];
        if (isWalletAddress) {
            console.log(`[Lookup] Treating as wallet address`);
            // Lookup by wallet address
            identity = await IdentityService_1.IdentityService.resolveWalletToUser(q);
            if (identity) {
                verifications = identity.verifications;
                console.log(`[Lookup] Found ${verifications.length} verifications from wallet lookup`);
            }
        }
        else {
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
            }
            catch (e) {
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
    }
    catch (error) {
        console.error('[Lookup] Error:', error);
        res.status(500).json({ error: error.message || 'Lookup failed' });
    }
});
// --- INTELLIGENCE API ENDPOINTS ---
// These are the real endpoints for viewing/running intelligence on tracked users
// Get all tracked users with their intelligence insights
app.get('/api/intelligence/users', async (req, res) => {
    try {
        const targets = fathomService.getTargets();
        const usersWithInsights = [];
        for (const target of targets) {
            try {
                // Resolve target to username
                let username = typeof target === 'string' && !target.match(/^\d+$/)
                    ? target.replace('.eth', '')
                    : null;
                if (!username && typeof target === 'number' || typeof target === 'string') {
                    const wallets = await IdentityService_1.IdentityService.resolveFidToWallets(target);
                    if (wallets.length > 0) {
                        const identity = await IdentityService_1.IdentityService.resolveWalletToUser(wallets[0]);
                        username = identity?.username || null;
                    }
                }
                if (username) {
                    const insights = await sentimentAnalysisService.getUserInsights(username);
                    usersWithInsights.push({
                        target,
                        username,
                        hasInsights: !!insights,
                        insights: insights || null
                    });
                }
            }
            catch (e) {
                // Skip failed lookups
                console.warn(`[Intelligence] Failed to get insights for target ${target}:`, e.message);
            }
        }
        res.json({
            users: usersWithInsights,
            total: usersWithInsights.length,
            withInsights: usersWithInsights.filter(u => u.hasInsights).length
        });
    }
    catch (e) {
        console.error('[API] Error fetching intelligence users:', e);
        res.status(500).json({ error: e.message });
    }
});
// Get insights for a specific user
app.get('/api/intelligence/users/:username', async (req, res) => {
    try {
        const { username } = req.params;
        const normalizedUsername = username.replace('.eth', '');
        const insights = await sentimentAnalysisService.getUserInsights(normalizedUsername);
        if (!insights) {
            return res.status(404).json({
                error: 'No insights found for this user',
                message: 'Run analysis first with POST /api/intelligence/analyze/:username'
            });
        }
        res.json({ username: normalizedUsername, insights });
    }
    catch (e) {
        console.error('[API] Error fetching user insights:', e);
        res.status(500).json({ error: e.message });
    }
});
// Trigger analysis on a specific user (this populates the data!)
app.post('/api/intelligence/analyze/:username', async (req, res) => {
    try {
        const { username } = req.params;
        const forceRefresh = req.query.force === 'true' || req.body.forceRefresh === true;
        const normalizedUsername = username.replace('.eth', '');
        console.log(`[Intelligence] Analyzing user: ${normalizedUsername} (force=${forceRefresh})`);
        // Fetch casts
        const casts = await sentimentAnalysisService.fetchUserCasts(normalizedUsername, forceRefresh);
        if (!casts || casts.length === 0) {
            return res.status(404).json({
                error: 'No casts found for this user',
                username: normalizedUsername
            });
        }
        console.log(`[Intelligence] Found ${casts.length} casts for ${normalizedUsername}`);
        // Run analysis
        const insights = await sentimentAnalysisService.analyzeUserCasts(normalizedUsername, casts);
        console.log(`[Intelligence] Analysis complete for ${normalizedUsername}`);
        res.json({
            success: true,
            username: normalizedUsername,
            castsAnalyzed: casts.length,
            insights
        });
    }
    catch (e) {
        console.error('[API] Error analyzing user:', e);
        res.status(500).json({ error: e.message });
    }
});
// Analyze all tracked targets (batch operation)
app.post('/api/intelligence/analyze-all', async (req, res) => {
    try {
        const forceRefresh = req.query.force === 'true' || req.body.forceRefresh === true;
        const targets = fathomService.getTargets();
        console.log(`[Intelligence] Batch analyzing ${targets.length} targets`);
        const results = [];
        for (const target of targets) {
            try {
                // Resolve target to username
                let username = typeof target === 'string' && !target.match(/^\d+$/)
                    ? target.replace('.eth', '')
                    : null;
                if (!username) {
                    const wallets = await IdentityService_1.IdentityService.resolveFidToWallets(target);
                    if (wallets.length > 0) {
                        const identity = await IdentityService_1.IdentityService.resolveWalletToUser(wallets[0]);
                        username = identity?.username || null;
                    }
                }
                if (username) {
                    const casts = await sentimentAnalysisService.fetchUserCasts(username, forceRefresh);
                    if (casts && casts.length > 0) {
                        const insights = await sentimentAnalysisService.analyzeUserCasts(username, casts);
                        results.push({
                            target,
                            username,
                            success: true,
                            castsAnalyzed: casts.length,
                            pfpUrl: insights.pfpUrl
                        });
                    }
                    else {
                        results.push({ target, username, success: false, error: 'No casts found' });
                    }
                }
                else {
                    results.push({ target, success: false, error: 'Could not resolve username' });
                }
            }
            catch (e) {
                results.push({ target, success: false, error: e.message });
            }
        }
        res.json({
            success: true,
            analyzed: results.filter(r => r.success).length,
            failed: results.filter(r => !r.success).length,
            results
        });
    }
    catch (e) {
        console.error('[API] Error in batch analysis:', e);
        res.status(500).json({ error: e.message });
    }
});
// Get intelligence opportunities (improved version using actual data)
app.get('/api/intelligence/opportunities', async (req, res) => {
    try {
        const minConfidence = parseInt(req.query.minConfidence) || 0;
        const maxRisk = req.query.maxRisk || 'HIGH';
        const limit = parseInt(req.query.limit) || 20;
        const opportunities = await copyTradeOpportunityEngine.getTopOpportunities({
            minConfidence,
            maxRisk: maxRisk,
            limit
        });
        res.json({ opportunities });
    }
    catch (e) {
        console.error('[API] Error fetching opportunities:', e);
        res.status(500).json({ error: e.message, opportunities: [] });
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
        const monitor = fathomService.monitor;
        const activeTargets = monitor ? monitor.targetAddresses?.size || 0 : 0;
        const isMonitoringRunning = monitor ? monitor.isRunning || false : false;
        // Count active services
        let activeAgents = 0;
        if (fathomService)
            activeAgents++; // FathomService
        if (discordBot) {
            try {
                const isReady = discordBot.client?.isReady() || false;
                if (isReady)
                    activeAgents++;
            }
            catch (e) {
                // Discord bot not ready
            }
        }
        if (farcasterBot) {
            try {
                const isRunning = farcasterBot.isRunning || false;
                if (isRunning)
                    activeAgents++;
            }
            catch (e) {
                // Farcaster bot not running
            }
        }
        if (isMonitoringRunning)
            activeAgents++; // BaseMonitor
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
                const discordService = discordBot.discordService;
                discordActive = discordService?.isBotConnected() || false;
            }
            catch (e) {
                discordActive = false;
            }
        }
        if (farcasterBot) {
            try {
                // Check if bot can post (has service configured), not just if autonomous loop is running
                const canPost = !!farcasterBot.farcasterService;
                farcasterActive = canPost;
            }
            catch (e) {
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
                active: !!(fathomService && fathomService.brain),
                enabled: true
            }
        };
        // Get burn data from scheduler if available
        let burnData = null;
        try {
            if (scheduler) {
                const status = scheduler.getStatus();
                burnData = {
                    totalBurns: status.stats?.totalBurns || 0,
                    totalFathomBurned: status.stats?.totalFathomBurned || '0',
                    totalWETHBurned: status.stats?.totalWETHBurned || '0'
                };
            }
        }
        catch (e) {
            console.error('[API] Failed to get burn data:', e);
        }
        res.json({
            online: true,
            latency,
            activeAgents,
            services,
            targets: targets.length,
            uptime,
            timestamp: Date.now(),
            burns: burnData
        });
    }
    catch (error) {
        console.error('[API] Error fetching system status:', error);
        res.status(500).json({ error: error.message });
    }
});
// Fees API
app.get('/api/fees', (req, res) => {
    try {
        const feeData = feeTracker.getFeeDataForAPI();
        res.json(feeData);
    }
    catch (error) {
        console.error('[API] Error fetching fees:', error);
        res.status(500).json({ error: error.message });
    }
});
// Factor Analysis API
const QuantFactorService_1 = require("./services/QuantFactorService");
const BaseDataAdapter_1 = require("./services/adapters/BaseDataAdapter");
const factorService = new QuantFactorService_1.QuantFactorService('', // No Solana RPC
process.env.BASE_RPC_URL || process.env.RPC_URL);
const baseAdapter = (process.env.BASE_RPC_URL || process.env.RPC_URL)
    ? new BaseDataAdapter_1.BaseDataAdapter(process.env.BASE_RPC_URL || process.env.RPC_URL || '')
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
        }
        else {
            return res.status(400).json({ error: `Chain ${chain} not supported or adapter not configured` });
        }
        const result = await factorService.calculateFactors(tokenData);
        res.json(result);
    }
    catch (error) {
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
    }
    catch (error) {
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
    }
    catch (e) {
        console.error('[API] Babylon fetch error:', e);
        res.status(500).json({ error: e.message });
    }
});
app.post('/api/babylon/predict', async (req, res) => {
    try {
        const prediction = req.body; // Expects BabylonPrediction
        const id = await babylonIntegration.submitPrediction(prediction);
        res.json({ success: true, id });
    }
    catch (e) {
        console.error('[API] Babylon prediction error:', e);
        res.status(500).json({ error: e.message });
    }
});
app.get('/api/babylon/performance', (req, res) => {
    try {
        const performance = babylonIntegration.getPerformance();
        res.json(performance);
    }
    catch (e) {
        res.status(500).json({ error: e.message });
    }
});
app.get('/api/babylon/predictions', (req, res) => {
    try {
        const predictions = babylonIntegration.getPredictions();
        res.json(predictions);
    }
    catch (e) {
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
    if (!text)
        return res.status(400).json({ error: 'Text required' });
    try {
        if (!farcasterBot)
            return res.status(503).json({ error: 'Farcaster bot not initialized' });
        const hash = await farcasterBot.cast(text);
        res.json({ success: true, hash });
    }
    catch (error) {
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
        if (!farcasterBot)
            return res.status(503).json({ error: 'Farcaster bot not initialized' });
        const hash = await farcasterBot.cast(castText);
        console.log(`[API] Test cast successful, hash: ${hash}`);
        res.json({
            success: true,
            hash,
            message: 'Cast posted successfully',
            text: castText
        });
    }
    catch (error) {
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
    }
    catch (error) {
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
    }
    catch (error) {
        console.error('[API] Sentiment analysis error:', error);
        res.status(500).json({ error: error.message });
    }
});
app.get('/api/sentiment/users', (req, res) => {
    try {
        const users = sentimentAnalysisService.listUsersWithData();
        res.json({ users });
    }
    catch (error) {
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
    }
    catch (error) {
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
    }
    catch (error) {
        console.error('[API] Error fetching market intelligence:', error);
        res.status(500).json({ error: error.message });
    }
});
app.get('/api/intelligence/opportunities', async (req, res) => {
    try {
        const minConfidence = req.query.minConfidence ? parseInt(req.query.minConfidence) : 70;
        const maxRisk = req.query.maxRisk || 'HIGH';
        const limit = req.query.limit ? parseInt(req.query.limit) : 10;
        const opportunities = await intelligenceService.getTopOpportunities({
            minConfidence,
            maxRisk,
            limit
        });
        res.json({ opportunities });
    }
    catch (error) {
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
    }
    catch (error) {
        console.error('[API] Error fetching agent decision:', error);
        res.status(500).json({ error: error.message });
    }
});
// Meta-Prediction API Endpoints
app.get('/api/meta-prediction/token/:address', async (req, res) => {
    try {
        const { address } = req.params;
        const intelligence = await intelligenceService.getTokenIntelligence(address);
        if (!intelligence) {
            return res.status(404).json({ error: 'Token intelligence not found' });
        }
        // Return intelligence with meta-prediction if available
        res.json(intelligence);
    }
    catch (error) {
        console.error('[API] Error fetching meta-prediction for token:', error);
        res.status(500).json({ error: error.message });
    }
});
app.get('/api/meta-prediction/convergence/:tokenAddress', async (req, res) => {
    try {
        const { tokenAddress } = req.params;
        const platforms = req.query.platforms?.split(',') || ['farcaster'];
        // Get meta-prediction engine from intelligenceService if available
        // For now, use placeholder - will be implemented when engine is fully integrated
        const intelligence = await intelligenceService.getTokenIntelligence(tokenAddress);
        if (!intelligence) {
            return res.status(404).json({ error: 'Token intelligence not found' });
        }
        // Return convergence prediction from metaPrediction if available
        if (intelligence.metaPrediction?.convergenceForecast) {
            return res.json(intelligence.metaPrediction.convergenceForecast);
        }
        // Fallback: return placeholder
        res.status(404).json({ error: 'Convergence prediction not available' });
    }
    catch (error) {
        console.error('[API] Error fetching convergence prediction:', error);
        res.status(500).json({ error: error.message });
    }
});
app.get('/api/meta-prediction/narratives', async (req, res) => {
    try {
        // Get emerging narratives - would need to scan all tokens
        // For now, return empty array - will be implemented when full integration is complete
        res.json({ narratives: [] });
    }
    catch (error) {
        console.error('[API] Error fetching emerging narratives:', error);
        res.status(500).json({ error: error.message });
    }
});
app.get('/api/meta-prediction/correlation/:tokenAddress', async (req, res) => {
    try {
        const { tokenAddress } = req.params;
        const intelligence = await intelligenceService.getTokenIntelligence(tokenAddress);
        if (!intelligence) {
            return res.status(404).json({ error: 'Token intelligence not found' });
        }
        // Return cross-platform correlation if available
        if (intelligence.metaPrediction?.crossPlatformCorrelation) {
            return res.json(intelligence.metaPrediction.crossPlatformCorrelation);
        }
        // Fallback: return placeholder
        res.status(404).json({ error: 'Cross-platform correlation not available' });
    }
    catch (error) {
        console.error('[API] Error fetching cross-platform correlation:', error);
        res.status(500).json({ error: error.message });
    }
});
app.get('/api/meta-prediction/forecast/:tokenAddress', async (req, res) => {
    try {
        const { tokenAddress } = req.params;
        const horizon = req.query.horizon ? parseInt(req.query.horizon) : 24;
        const intelligence = await intelligenceService.getTokenIntelligence(tokenAddress);
        if (!intelligence) {
            return res.status(404).json({ error: 'Token intelligence not found' });
        }
        // Return forecast from metaPrediction if available
        if (intelligence.metaPrediction) {
            return res.json({
                tokenAddress,
                tokenSymbol: intelligence.tokenSymbol,
                formationProbability: intelligence.metaPrediction.formationProbability,
                predictedFormationTime: intelligence.metaPrediction.predictedFormationTime,
                forecastHorizon: horizon,
                confidence: intelligence.confidenceScore
            });
        }
        // Fallback: return placeholder
        res.status(404).json({ error: 'Meta-formation forecast not available' });
    }
    catch (error) {
        console.error('[API] Error fetching meta-formation forecast:', error);
        res.status(500).json({ error: error.message });
    }
});
// Chat Endpoint for User -> Agent communication
app.post('/api/chat', async (req, res) => {
    const { message, targetPersona } = req.body; // 'FATHOM' | 'ABYSS' | 'BOTH'
    const targets = targetPersona === 'BOTH' ? ['FATHOM', 'ABYSS'] : [targetPersona || 'ABYSS'];
    // BROADCAST: Acknowledge receipt
    // If BOTH, we might want to say "System Broadcast"
    // BROADCAST: Echo User Message for UI
    broadcast({
        type: 'USER',
        message: message,
        timestamp: Date.now()
    });
    const processHunter = async () => {
        // 1. Check for TRADING Intent (simple check)
        const lowerMessage = message.toLowerCase();
        const isTrade = lowerMessage.startsWith('buy') || lowerMessage.startsWith('swap') || lowerMessage.startsWith('sell');
        if (isTrade) {
            broadcast({
                type: 'EXECUTION',
                message: `[ABYSS] Trading disabled during system upgrade (Solana Purge).`,
                timestamp: Date.now()
            });
            return "Trading currently disabled.";
        }
        else {
            // General Hunter Chat via ElizaOS
            const response = await ElizaChatService_1.elizaChatService.chat('ABYSS', message, 'api-user', 'api-hunter-chat', 'API User', 'api');
            broadcast({
                type: 'EXECUTION',
                message: `[ABYSS] ${response}`,
                timestamp: Date.now()
            });
            return response;
        }
    };
    const processArchitect = async () => {
        // Block Trades in Architect Mode (Visual Complaint only)
        const lowerMessage = message.toLowerCase();
        const isTrade = lowerMessage.startsWith('buy') || lowerMessage.startsWith('swap') || lowerMessage.startsWith('sell');
        if (isTrade) {
            broadcast({
                type: 'ANALYSIS',
                message: `[FATHOM] Noted execution request. Monitoring Abyss performance.`,
                timestamp: Date.now()
            });
            return "Monitoring trade.";
        }
        // Fee / System Checks - use ElizaOS with context
        if (lowerMessage.includes('fee') || lowerMessage.includes('config')) {
            const decisionPrompt = `User is asking about fees or configuration: "${message}". Provide a response about fee changes or system configuration.`;
            const decision = await ElizaChatService_1.elizaChatService.chat('FATHOM', decisionPrompt, 'api-user', 'api-architect-config', 'API User', 'api');
            broadcast({
                type: 'ANALYSIS',
                message: `[FATHOM] ${decision}`,
                timestamp: Date.now()
            });
            return decision;
        }
        if (lowerMessage.includes('status') || lowerMessage.includes('system')) {
            const statusPrompt = `User is asking about system status: "${message}". Provide a brief system status update.`;
            const status = await ElizaChatService_1.elizaChatService.chat('FATHOM', statusPrompt, 'api-user', 'api-architect-status', 'API User', 'api');
            broadcast({
                type: 'ANALYSIS',
                message: `[FATHOM] ${status}`,
                timestamp: Date.now()
            });
            return status;
        }
        // Default Architect Response via ElizaOS
        const response = await ElizaChatService_1.elizaChatService.chat('FATHOM', message, 'api-user', 'api-architect-chat', 'API User', 'api');
        broadcast({
            type: 'ANALYSIS',
            message: `[FATHOM] ${response}`,
            timestamp: Date.now()
        });
        return response;
    };
    // Execute Logic
    const results = [];
    if (targets.includes('ABYSS')) {
        results.push(await processHunter());
    }
    if (targets.includes('FATHOM')) {
        results.push(await processArchitect());
    }
    // Return the actual response (first result) or combined responses
    const actualResponse = results.length > 0 ? results[0] : "No response generated";
    return res.json({ response: actualResponse, details: results });
});
// Swap Builder Endpoint (Frontend sends Quote + Pubkey, Backend builds Payload)
// This keeps the API logic centralized in the Agent.
app.post('/api/swap', async (req, res) => {
    const { quoteResponse, userPublicKey } = req.body;
    try {
        const swapTransaction = await copyTrader.buildSwapTransaction(quoteResponse, userPublicKey);
        if (swapTransaction) {
            res.json({ swapTransaction });
        }
        else {
            res.status(500).json({ error: "Failed to build swap transaction" });
        }
    }
    catch (e) {
        console.error("Swap build error", e);
        res.status(500).json({ error: e });
    }
});
// WebSocket Server
const http_1 = __importDefault(require("http"));
const ws_1 = require("ws");
const server = http_1.default.createServer(app);
const wss = new ws_1.WebSocketServer({ server });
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
        if (message.toString() === 'ping')
            ws.send('pong');
    });
});
// Broadcast helper
const broadcast = (data) => {
    wss.clients.forEach((client) => {
        if (client.readyState === 1) { // OPEN
            client.send(JSON.stringify(data));
        }
    });
};
// Monkey-patch Bot Creation to emit event
const originalCreateFarcasterBot = botService.createFarcasterBot.bind(botService);
botService.createFarcasterBot = async (name) => {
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
// This endpoint returns fee data calculated from Supabase tables:
// - nft_mints.usd_value: NFT sales fees (populated by NFTEventListener)
// - fee_burns.usd_value: LP/copy trading fees (populated by FeeClaimBurner)
// See: backend/src/services/FeeTracker.ts for calculation logic
// Supabase tables:
//   - backend/supabase/migrations/008_add_nft_mints_table.sql
//   - backend/supabase/migrations/007_add_fee_burns_table.sql
app.get('/api/fees', async (req, res) => {
    try {
        // Query Supabase for accurate fee totals
        // FeeTracker.getFeeDataForAPI() queries:
        // 1. nft_mints table for NFT sales fees
        // 2. fee_burns table for LP/copy trading fees
        const feeData = await feeTracker.getFeeDataForAPI();
        res.json(feeData);
    }
    catch (error) {
        console.error('[API] Error fetching fees:', error);
        res.status(500).json({ error: error.message });
    }
});
// --- FEE CLAIM AND BURN API ENDPOINTS ---
// Trigger Manual Burn (Claim -> Swap -> Burn)
app.post('/api/fees/claim', async (req, res) => {
    try {
        console.log('[API] Manual burn triggered');
        if (!scheduler) {
            return res.status(503).json({
                error: 'Fee Claim Scheduler not initialized (Position Token ID missing)',
                hint: 'Check CLANKER_POSITION_TOKEN_ID in .env'
            });
        }
        const record = await scheduler.triggerManualBurn();
        res.json({
            success: true,
            record,
            message: 'Burn cycle completed successfully'
        });
    }
    catch (error) {
        console.error('[API] Error in manual burn:', error);
        res.status(500).json({ error: error.message });
    }
});
// Get Scheduler Status
app.get('/api/fees/claim/status', async (req, res) => {
    try {
        if (!scheduler) {
            return res.json({
                isRunning: false,
                initialized: false,
                message: 'Scheduler not initialized'
            });
        }
        // Get scheduler status (scheduler maintains nextRunTime internally, no need to refresh on every check)
        const status = scheduler.getStatus();
        // Get MCAP status if service is available
        let mcapStatus = null;
        if (mcapThresholdService) {
            mcapStatus = await mcapThresholdService.getCurrentStatus();
        }
        // Calculate time until next run
        const now = Date.now();
        const nextRunTime = status.nextRunTime;
        const timeUntilNextRun = nextRunTime ? Math.max(0, nextRunTime - now) : null;
        const secondsUntilNextRun = timeUntilNextRun ? Math.floor(timeUntilNextRun / 1000) : null;
        res.json({
            ...status,
            initialized: true,
            mcap: mcapStatus,
            thresholds: {
                burnEnabled: mcapStatus?.burnEnabled ?? false,
                stakingEnabled: mcapStatus?.stakingEnabled ?? false
            },
            timeUntilNextRun: secondsUntilNextRun, // seconds until next check
            nextRunTimeISO: nextRunTime ? new Date(nextRunTime).toISOString() : null,
            lastExecutionTimeISO: status.lastExecutionTime ? new Date(status.lastExecutionTime).toISOString() : null
        });
    }
    catch (error) {
        console.error('[API] Error fetching scheduler status:', error);
        res.status(500).json({ error: error.message });
    }
});
// MCAP Status Endpoint
app.get('/api/mcap/status', async (req, res) => {
    try {
        if (!mcapThresholdService) {
            return res.status(503).json({
                error: 'MCAP threshold service not enabled',
                message: 'Set ENABLE_MCAP_THRESHOLD=true to enable'
            });
        }
        const status = await mcapThresholdService.getCurrentStatus();
        res.json(status);
    }
    catch (error) {
        console.error('[API] Error fetching MCAP status:', error);
        res.status(500).json({ error: error.message });
    }
});
// Fee Claim Threshold Status (includes MCAP and distribution status)
app.get('/api/fee-claim/threshold-status', async (req, res) => {
    try {
        const mcapStatus = mcapThresholdService
            ? await mcapThresholdService.getCurrentStatus()
            : null;
        const schedulerStatus = scheduler ? scheduler.getStatus() : null;
        res.json({
            mcap: mcapStatus,
            scheduler: schedulerStatus,
            thresholds: {
                tier1: 25000,
                tier2: 50000,
                tier3: 100000
            },
            distribution: {
                burnEnabled: mcapStatus?.burnEnabled ?? false,
                stakingEnabled: mcapStatus?.stakingEnabled ?? false,
                burnPercentage: parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33', 10),
                stakingPercentage: parseInt(process.env.FEE_CLAIM_STAKING_PERCENTAGE || '33', 10),
                treasuryPercentage: parseInt(process.env.FEE_CLAIM_TREASURY_PERCENTAGE || '34', 10)
            }
        });
    }
    catch (error) {
        console.error('[API] Error fetching threshold status:', error);
        res.status(500).json({ error: error.message });
    }
});
// Check Pending Fees (Read-Only)
app.get('/api/fees/claim/check', async (req, res) => {
    try {
        if (!scheduler) {
            console.error('[API] /api/fees/claim/check - Scheduler not initialized');
            return res.status(503).json({
                error: 'Scheduler not initialized',
                token0Fees: '0',
                token1Fees: '0',
                token0: '',
                token1: ''
            });
        }
        console.log('[API] /api/fees/claim/check - Checking pending fees...');
        const fees = await scheduler.checkPendingFees();
        console.log('[API] /api/fees/claim/check - Success:', {
            token0: fees?.token0,
            token1: fees?.token1,
            token0Fees: fees?.token0Fees,
            token1Fees: fees?.token1Fees
        });
        res.json(fees);
    }
    catch (error) {
        console.error('[API] /api/fees/claim/check - Error:', error);
        console.error('[API] Error stack:', error.stack);
        res.status(500).json({
            error: error.message,
            token0Fees: '0',
            token1Fees: '0',
            token0: '',
            token1: ''
        });
    }
});
// --- PAPER TRADING API ROUTES ---
app.use('/api/paper-trading', paperTrading_1.default);
// Clanker Service & Routes
app.use('/api/clanker', clanker_1.default);
// --- HEALTH CHECK API ---
app.get('/api/system/health', async (req, res) => {
    try {
        // Report individual bot statuses with detailed metrics
        const now = Date.now();
        // Check if ElizaRuntime is actually functional
        const elizaStatus = ElizaRuntimeManager_1.ElizaRuntimeManager.getStatus();
        const elizaFunctional = elizaStatus.initialized && elizaStatus.fathom.agentId && elizaStatus.abyss.agentId;
        // Farcaster Bot
        if (farcasterBot) {
            const status = farcasterBot.getStatus();
            const lastActionAge = now - status.lastAction;
            // Bot is ERROR if ElizaRuntime is broken, WARNING if no action in 2 hours, OK otherwise
            let healthStatus = 'OK';
            let message = undefined;
            if (!elizaFunctional) {
                healthStatus = 'ERROR';
                message = 'ElizaRuntime not functional';
            }
            else if (!status.running || lastActionAge > 2 * 60 * 60 * 1000) {
                healthStatus = 'WARNING';
                message = lastActionAge > 2 * 60 * 60 * 1000 ? 'No action in 2+ hours' : 'Not running';
            }
            healthService.reportHeartbeat('FarcasterBot', healthStatus, message, {
                lastAction: status.lastAction,
                running: status.running,
                elizaFunctional: elizaFunctional
            });
        }
        // Telegram Bot
        if (telegramBot) {
            const status = await telegramBot.getStatus();
            // Bot is ERROR if connected but ElizaRuntime is broken, WARNING if not connected, OK if both work
            let healthStatus = 'OK';
            let message = undefined;
            if (!status.connected) {
                healthStatus = 'WARNING';
                message = 'Not connected to Telegram';
            }
            else if (!elizaFunctional) {
                healthStatus = 'ERROR';
                message = 'Connected but ElizaRuntime not functional';
            }
            healthService.reportHeartbeat('TelegramBot', healthStatus, message, {
                lastMessageReceived: status.lastMessageReceived,
                initialized: status.initialized,
                connected: status.connected,
                elizaFunctional: elizaFunctional
            });
        }
        // Discord Bot
        if (discordBot) {
            const status = discordBot.getStatus();
            // Bot is ERROR if connected but ElizaRuntime is broken, WARNING if not connected, OK if both work
            let healthStatus = 'OK';
            let message = undefined;
            if (!status.connected) {
                healthStatus = 'WARNING';
                message = 'Not connected to Discord';
            }
            else if (!elizaFunctional) {
                healthStatus = 'ERROR';
                message = 'Connected but ElizaRuntime not functional';
            }
            healthService.reportHeartbeat('DiscordBot', healthStatus, message, {
                lastMessageReceived: status.lastMessageReceived,
                initialized: status.initialized,
                connected: status.connected,
                elizaFunctional: elizaFunctional
            });
        }
        // Fee Tracker (Internal)
        if (feeTracker)
            healthService.reportHeartbeat('FeeTracker');
        // Get fresh report AFTER updates
        const report = healthService.getHealthReport();
        res.json(report);
    }
    catch (error) {
        res.status(500).json({ status: 'ERROR', message: error.message });
    }
});
// Discord Bot Initialization (if configured and enabled)
// Only start if explicitly enabled (default: disabled in dev, enabled in production)
let discordBot = null; // Declare as mutable and nullable
const shouldEnableDiscordBot = process.env.ENABLE_DISCORD_BOT === 'true' ||
    (process.env.NODE_ENV === 'production' && process.env.ENABLE_DISCORD_BOT !== 'false');
if (shouldEnableDiscordBot && process.env.DISCORD_BOT_TOKEN && process.env.DISCORD_SERVER_ID) {
    discordBot = new DiscordBot_1.DiscordBot(); // Construct inside the block
    discordBot.initialize({
        token: process.env.DISCORD_BOT_TOKEN,
        serverId: process.env.DISCORD_SERVER_ID,
        autoRespond: true,
        persona: 'FATHOM', // Default persona for Discord
        conciergeMode: true,
        verificationChannelId: process.env.DISCORD_VERIFICATION_CHANNEL_ID,
        verifiedRoleId: process.env.DISCORD_VERIFIED_ROLE_ID,
        unverifiedRoleId: process.env.DISCORD_UNVERIFIED_ROLE_ID,
        minAccountAgeDays: parseInt(process.env.DISCORD_MIN_ACCOUNT_AGE_DAYS || '3', 10),
        intelligenceCollector: discordIntelligenceCollector, // Hook in intelligence collector
    }).catch((error) => {
        console.error('[FATHOM] Failed to initialize Discord bot:', error.message);
    });
}
else if (!shouldEnableDiscordBot) {
    console.log('[FATHOM] DiscordBot disabled (set ENABLE_DISCORD_BOT=true to enable)');
}
else {
    console.log('[FATHOM] DiscordBot not configured (missing DISCORD_BOT_TOKEN or DISCORD_SERVER_ID)');
}
// Telegram Bot already initialized above (moved earlier for StakingFeeDistributor)
// Fee Claim and Burn - Automated Scheduler
const FeeClaimScheduler_1 = require("./services/FeeClaimScheduler");
const McapThresholdService_1 = require("./services/McapThresholdService");
// Initialize MCAP Threshold Service
let mcapThresholdService = null; // Declare as mutable and nullable
const shouldEnableMcapThreshold = process.env.ENABLE_MCAP_THRESHOLD === 'true' ||
    (process.env.NODE_ENV === 'production' && process.env.ENABLE_MCAP_THRESHOLD !== 'false');
if (shouldEnableMcapThreshold) {
    mcapThresholdService = new McapThresholdService_1.McapThresholdService(process.env.BASE_RPC_URL || process.env.RPC_URL); // Construct inside the block
    mcapThresholdService.start();
    console.log('[FATHOM] McapThresholdService started');
}
else {
    console.log('[FATHOM] McapThresholdService disabled (set ENABLE_MCAP_THRESHOLD=true to enable)');
}
// Initialize scheduler - no position token ID needed for Clanker Fee Locker
let scheduler = null;
// Start automated cycles (async - will check Supabase for last burn time)
const shouldEnableFeeClaimScheduler = process.env.ENABLE_FEE_CLAIM_SCHEDULER === 'true' ||
    (process.env.NODE_ENV === 'production' && process.env.ENABLE_FEE_CLAIM_SCHEDULER !== 'false');
if (shouldEnableFeeClaimScheduler) {
    scheduler = new FeeClaimScheduler_1.FeeClaimScheduler(parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33'), undefined, // farcasterBot disabled - was posting error messages
    telegramBot || undefined, discordBot || undefined, process.env.TELEGRAM_CHAT_ID ? parseInt(process.env.TELEGRAM_CHAT_ID) : undefined, process.env.DISCORD_ANNOUNCEMENTS_CHANNEL_ID, feeTracker, mcapThresholdService || undefined, process.env.STAKING_CONTRACT_ADDRESS);
    scheduler.start().catch(error => {
        console.error('[FATHOM] Failed to start fee claim scheduler:', error.message);
    });
    console.log('[FATHOM] FeeClaimScheduler started (Automatic mode - using Clanker Fee Locker)');
}
else {
    console.log('[FATHOM] FeeClaimScheduler disabled (set ENABLE_FEE_CLAIM_SCHEDULER=true to enable)');
}
// --- FEE CLAIM AND BURN API ENDPOINTS ---
// (Farcaster initialization logic needs to be added somewhere, usually after Eliza)
function initializeFarcasterBot() {
    const shouldEnableFarcasterBot = process.env.ENABLE_FARCASTER_BOT === 'true' ||
        (process.env.NODE_ENV === 'production' && process.env.ENABLE_FARCASTER_BOT !== 'false');
    if (shouldEnableFarcasterBot) {
        farcasterBot = new FarcasterBot_1.FarcasterBot();
        farcasterBot.start().catch((error) => {
            console.error('[FATHOM] Failed to start FarcasterBot:', error.message);
        });
        console.log('[FATHOM] FarcasterBot initialized and started');
    }
    else {
        console.log('[FATHOM] FarcasterBot disabled (set ENABLE_FARCASTER_BOT=true to enable)');
    }
}
app.post('/api/test/error', (req, res) => {
    const { service, message } = req.body;
    console.log(`[API] Triggering test error for ${service || 'TEST_SERVICE'}`);
    // Report to health service
    healthService.reportError(service || 'TEST_SERVICE', new Error(message || 'Manually triggered test error')); // Manually triggered test error
    res.json({ success: true, message: 'Error reported to HealthService' });
});
app.post('/api/test/crash', (req, res) => {
    // Intentionally throw an asynchronous error to test unhandledRejection
    Promise.reject(new Error('This is a simulated CRASH (Unhandled Rejection)'));
    res.json({ success: true, message: 'Simulated crash initiated' });
});
// Swap and burn WETH that's already in the RETAKE wallet (for testing)
app.post('/api/fee-claim/test-swap-burn', async (req, res) => {
    try {
        if (!process.env.RETAKE_PRIVATE_KEY) {
            return res.status(503).json({ error: 'RETAKE_PRIVATE_KEY not configured' });
        }
        // No position token ID needed - using Clanker Fee Locker now
        const burnPercentage = parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33', 10);
        console.log('[API] Test swap and burn triggered');
        console.log(`[API] This endpoint is deprecated - use the scheduler instead`);
        return res.status(400).json({
            error: 'This endpoint is deprecated',
            message: 'Use the automated scheduler or /api/fee-claim/trigger endpoint instead'
        });
    }
    catch (error) {
        console.error('[API] Error in test swap and burn:', error);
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
        // No position token ID needed - using Clanker Fee Locker now
        const burnPercentage = parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33', 10);
        console.log('[API] Full fee claim and burn triggered');
        if (!scheduler) {
            return res.status(503).json({ error: 'Scheduler not initialized' });
        }
        const tempScheduler = new FeeClaimScheduler_1.FeeClaimScheduler(burnPercentage, undefined, // farcasterBot disabled - was posting error messages
        telegramBot || undefined, discordBot || undefined, process.env.TELEGRAM_CHAT_ID ? parseInt(process.env.TELEGRAM_CHAT_ID) : undefined, process.env.DISCORD_ANNOUNCEMENTS_CHANNEL_ID, feeTracker, mcapThresholdService || undefined, process.env.STAKING_CONTRACT_ADDRESS);
        const burnRecord = await tempScheduler.triggerManualBurn();
        res.json({
            success: true,
            message: 'Fee claim and burn completed successfully',
            record: burnRecord
        });
    }
    catch (error) {
        console.error('[API] Error in full fee claim and burn:', error);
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
    }
    catch (error) {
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
        stakingDistributor.updateFeePercent(source, percent);
        res.json({ success: true, source, percent });
    }
    catch (error) {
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
    }
    catch (error) {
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
    }
    catch (error) {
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
    }
    catch (error) {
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
    }
    catch (error) {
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
        stakingDistributor.recordPendingClaim(source, amount);
        res.json({ success: true });
    }
    catch (error) {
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
            increaseFormatted: ethers_1.ethers.formatEther(increase)
        });
    }
    catch (error) {
        console.error('[API] Error checking balance:', error);
        res.status(500).json({ error: error.message });
    }
});
// --- STAKER TRACKING API ENDPOINTS ---
app.post('/api/staking/stakers/sync', async (req, res) => {
    try {
        if (!stakerTrackingService) {
            return res.status(503).json({ error: 'Staker tracking service not initialized' });
        }
        const { walletAddress } = req.body;
        if (!walletAddress) {
            return res.status(400).json({ error: 'walletAddress required' });
        }
        const stakerData = await stakerTrackingService.syncStaker(walletAddress);
        if (!stakerData) {
            return res.status(500).json({ error: 'Failed to sync staker' });
        }
        res.json({ success: true, staker: stakerData });
    }
    catch (error) {
        console.error('[API] Error syncing staker:', error);
        res.status(500).json({ error: error.message });
    }
});
app.get('/api/staking/stakers', async (req, res) => {
    try {
        if (!stakerTrackingService) {
            return res.status(503).json({ error: 'Staker tracking service not initialized' });
        }
        const stakers = await stakerTrackingService.getAllStakers();
        res.json({ stakers });
    }
    catch (error) {
        console.error('[API] Error fetching stakers:', error);
        res.status(500).json({ error: error.message });
    }
});
// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('[FATHOM] Shutting down...');
    await discordBot?.shutdown();
    await telegramBot?.shutdown();
    nftEventListener.stop();
    feeTracker.stop();
    stakingDistributor?.stop();
    server.close();
    process.exit(0);
});
process.on('SIGINT', async () => {
    console.log('[FATHOM] Shutting down...');
    await discordBot?.shutdown();
    await telegramBot?.shutdown();
    farcasterBot?.stop();
    nftEventListener.stop();
    feeTracker.stop();
    stakingDistributor?.stop();
    faucetRefillService?.stopAutoRefill();
    await ElizaRuntimeManager_1.ElizaRuntimeManager.shutdown(); // Shutdown ElizaOS agents
    server.close();
    process.exit(0);
});
// Initialize ElizaOS Agents FIRST (before bot services)
async function initializeEliza() {
    const shouldEnableEliza = process.env.ENABLE_ELIZA === 'true' ||
        (process.env.NODE_ENV === 'production' && process.env.ENABLE_ELIZA !== 'false');
    if (!shouldEnableEliza) {
        console.log('[FATHOM] ElizaOS agents disabled (set ENABLE_ELIZA=true to enable)');
        return false;
    }
    try {
        await ElizaRuntimeManager_1.ElizaRuntimeManager.initialize();
        return true;
    }
    catch (error) {
        console.error('[FATHOM] ⚠️ ElizaOS initialization failed:', error.message);
        console.error('[FATHOM] ⚠️ ElizaOS initialization stack:', error.stack);
        console.error('[FATHOM] ElizaOS features will be unavailable');
        console.error('[FATHOM] Bot services may not respond properly without ElizaOS');
        // Report error to health service
        healthService.reportError('ElizaRuntime', `Initialization failed: ${error.message}`);
        return false;
    }
}
// DISABLED: Auto-start Farcaster Bot - use test endpoint instead
// Use POST /api/farcaster/test-cast with your wallet address to test posting
// Farcaster bot started earlier with 6hr interval
// ============================================
// FAUCET REFILL SERVICE
// Automatically refills FathomDailyReward from treasury
// ============================================
let faucetRefillService = null;
function initializeFaucetRefill() {
    try {
        if (!process.env.FATHOM_EVM_PRIVATE_KEY) {
            console.log('[FATHOM] ⚠️ FATHOM_EVM_PRIVATE_KEY not set - faucet refill disabled');
            return;
        }
        const shouldEnableFaucetRefill = process.env.ENABLE_FAUCET_REFILL === 'true' ||
            (process.env.NODE_ENV === 'production' && process.env.ENABLE_FAUCET_REFILL !== 'false');
        if (!shouldEnableFaucetRefill) {
            console.log('[FATHOM] Faucet refill service disabled (set ENABLE_FAUCET_REFILL=true to enable)');
            return;
        }
        faucetRefillService = new FaucetRefillService_1.FaucetRefillService();
        faucetRefillService.initialize().then(() => {
            // Start auto-refill monitoring (checks every hour by default)
            faucetRefillService.startAutoRefill();
            console.log('[FATHOM] ✅ Faucet refill service started');
        }).catch((error) => {
            console.error('[FATHOM] ⚠️ Faucet refill init failed:', error.message);
        });
    }
    catch (error) {
        console.error('[FATHOM] ⚠️ Faucet refill service error:', error.message);
    }
}
// ============================================
// STARTUP SUMMARY
// ============================================
function printStartupSummary(elizaOk) {
    const divider = '═'.repeat(45);
    const line = (text) => console.log(`║ ${text.padEnd(42)}║`);
    const status = (enabled) => enabled ? '  \x1b[32mON\x1b[0m' : '  \x1b[90mOFF\x1b[0m';
    const ready = (ok) => ok ? '  \x1b[32mREADY\x1b[0m' : '  \x1b[31mFAILED\x1b[0m';
    const localUrl = `http://localhost:${PORT}`;
    console.log('');
    console.log(`\x1b[36m╔${divider}╗\x1b[0m`);
    console.log(`\x1b[36m║\x1b[0m\x1b[1m  🌊 FATHOM AUTONOMOUS BACKEND\x1b[0m${' '.repeat(15)}\x1b[36m║\x1b[0m`);
    console.log(`\x1b[36m╠${divider}╣\x1b[0m`);
    line(`API Status: \x1b[32mRunning\x1b[0m`);
    // Localhost link using ANSI escape for terminal link if supported, otherwise just a nice blue URL
    line(`Local URL: \x1b[34m\x1b[4m${localUrl}\x1b[0m`);
    line('');
    line(`Core Services:`);
    line(`  ElizaOS Middleware:  ${ready(elizaOk)}`);
    line(`  System Health:       ${ready(true)}`);
    line(`  Babylon Integration: ${ready(true)}`);
    line('');
    line(`Autonomous Services (Gated):`);
    line(`  Staking Distributor: ${status(!!stakingDistributor)}`);
    line(`  Fee Claim Scheduler: ${status(!!scheduler)}`);
    line(`  Paper Trading:       ${status(!!process.env.ENABLE_PAPER_TRADING && process.env.ENABLE_PAPER_TRADING === 'true')}`);
    line(`  Faucet Refill:       ${status(!!faucetRefillService)}`);
    line('');
    line(`Social Bots:`);
    line(`  Telegram Bot:        ${status(!!telegramBot)}`);
    line(`  Discord Bot:         ${status(!!discordBot)}`);
    line(`  Farcaster Bot:       ${status(!!farcasterBot)}`);
    line('');
    line(`Wallet Configuration:`);
    const hasEVM = !!(process.env.FATHOM_EVM_PRIVATE_KEY || process.env.ABYSS_EVM_PRIVATE_KEY);
    const hasSolana = !!(process.env.FATHOM_SOLANA_PRIVATE_KEY || process.env.ABYSS_SOLANA_PRIVATE_KEY);
    line(`  EVM Wallets:         ${hasEVM ? '✅' : '❌'}`);
    line(`  Solana Wallets:      ${hasSolana ? '✅' : '❌'}`);
    console.log(`\x1b[36m╚${divider}╝\x1b[0m`);
    console.log('');
}
// Start Server
try {
    initializeEliza().then(() => {
        // Initialize other services after Eliza
        initializeFaucetRefill();
        initializeFarcasterBot();
        server.listen(PORT, () => {
            printStartupSummary(true);
        });
    }).catch((error) => {
        console.error('[FATHOM] ElizaOS init failed:', error.message);
        healthService.reportError('ElizaRuntime', `Initialization failed: ${error.message}`);
        // Still start faucet refill even if Eliza fails
        initializeFaucetRefill();
        server.listen(PORT, () => {
            printStartupSummary(false);
        });
    });
    server.on('error', (error) => {
        if (error.code === 'EADDRINUSE') {
            console.error(`[FATHOM] ❌ Port ${PORT} is already in use`);
        }
        else {
            console.error(`[FATHOM] ❌ Server error:`, error);
        }
    });
}
catch (error) {
    console.error(`[FATHOM] ❌ Failed to start server:`, error);
    process.exit(1);
}
