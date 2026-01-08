"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseMonitoringService = void 0;
const EVMWalletManager_1 = require("./EVMWalletManager");
const IdentityService_1 = require("../IdentityService");
const TransactionParser_1 = require("./TransactionParser");
const viem_1 = require("viem");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
class BaseMonitoringService {
    walletManager;
    isRunning = false;
    lastBlock = 0n;
    POLLING_INTERVAL = 3000; // 3 seconds (Base block time is ~2s)
    transactionParser;
    // In-memory list of addresses we are "connecting dots" for
    targetAddresses = new Set();
    // Map wallet addresses to usernames (for tracking which user made which trade) - persisted to disk
    addressToUsername = new Map();
    ADDRESS_TO_USERNAME_FILE = path_1.default.join(process.cwd(), 'data', 'address_to_username.json');
    // Store token trades per user (username -> TokenTrade[])
    userTokenTrades = new Map();
    // Token symbol cache (address -> symbol) - persisted to disk
    tokenSymbolCache = new Map();
    TOKEN_SYMBOL_CACHE_FILE = path_1.default.join(process.cwd(), 'data', 'token_symbol_cache.json');
    // Data directory for persistence
    TRADES_DIR = path_1.default.join(process.cwd(), 'data', 'trades');
    // Callback for when a dot is connected
    onSignal = null;
    constructor() {
        this.walletManager = EVMWalletManager_1.EVMWalletManager.getInstance();
        this.transactionParser = new TransactionParser_1.TransactionParser();
        // Use the public client from walletManager to avoid type issues
        // We'll access it via walletManager.publicClient in methods
        // Ensure trades directory exists
        if (!fs_1.default.existsSync(this.TRADES_DIR)) {
            fs_1.default.mkdirSync(this.TRADES_DIR, { recursive: true });
        }
        // Load existing trades from disk
        this.loadTradesFromDisk();
        // Load token symbol cache from disk
        this.loadTokenSymbolCache();
        // Load address to username mappings from disk
        this.loadAddressToUsername();
    }
    /**
     * Load address to username mappings from disk
     */
    loadAddressToUsername() {
        try {
            if (fs_1.default.existsSync(this.ADDRESS_TO_USERNAME_FILE)) {
                const data = JSON.parse(fs_1.default.readFileSync(this.ADDRESS_TO_USERNAME_FILE, 'utf-8'));
                for (const [address, username] of Object.entries(data)) {
                    this.addressToUsername.set(address.toLowerCase(), username);
                }
                console.log(`[BaseMonitor] Loaded ${this.addressToUsername.size} address-to-username mappings from disk`);
            }
        }
        catch (error) {
            console.error('[BaseMonitor] Failed to load address-to-username mappings:', error.message);
        }
    }
    /**
     * Save address to username mappings to disk
     */
    saveAddressToUsername() {
        try {
            const dataDir = path_1.default.dirname(this.ADDRESS_TO_USERNAME_FILE);
            if (!fs_1.default.existsSync(dataDir)) {
                fs_1.default.mkdirSync(dataDir, { recursive: true });
            }
            const data = Object.fromEntries(this.addressToUsername);
            fs_1.default.writeFileSync(this.ADDRESS_TO_USERNAME_FILE, JSON.stringify(data, null, 2));
        }
        catch (error) {
            console.error('[BaseMonitor] Failed to save address-to-username mappings:', error.message);
        }
    }
    /**
     * Load token symbol cache from disk
     */
    loadTokenSymbolCache() {
        try {
            if (fs_1.default.existsSync(this.TOKEN_SYMBOL_CACHE_FILE)) {
                const data = JSON.parse(fs_1.default.readFileSync(this.TOKEN_SYMBOL_CACHE_FILE, 'utf-8'));
                for (const [address, symbol] of Object.entries(data)) {
                    this.tokenSymbolCache.set(address.toLowerCase(), symbol);
                }
                console.log(`[BaseMonitor] Loaded ${this.tokenSymbolCache.size} token symbol mappings from disk`);
            }
        }
        catch (error) {
            console.error('[BaseMonitor] Failed to load token symbol cache:', error.message);
        }
    }
    /**
     * Save token symbol cache to disk
     */
    saveTokenSymbolCache() {
        try {
            const dataDir = path_1.default.dirname(this.TOKEN_SYMBOL_CACHE_FILE);
            if (!fs_1.default.existsSync(dataDir)) {
                fs_1.default.mkdirSync(dataDir, { recursive: true });
            }
            const data = Object.fromEntries(this.tokenSymbolCache);
            fs_1.default.writeFileSync(this.TOKEN_SYMBOL_CACHE_FILE, JSON.stringify(data, null, 2));
        }
        catch (error) {
            console.error('[BaseMonitor] Failed to save token symbol cache:', error.message);
        }
    }
    /**
     * Start the "Eye" (Polling Loop)
     */
    async start() {
        if (this.isRunning)
            return;
        this.isRunning = true;
        console.log("[BaseMonitor] Starting 'Eye of Sauron' polling loop...");
        // Initial sync of targets
        await this.refreshTargets();
        this.poll();
    }
    stop() {
        this.isRunning = false;
        console.log("[BaseMonitor] Stopping polling loop.");
    }
    /**
     * Refresh the list of addresses to watch from IdentityService/Database
     */
    async refreshTargets() {
        // TODO: Fetch from DB. For now, we'll expose a method to add manually.
        console.log(`[BaseMonitor] Monitoring ${this.targetAddresses.size} addresses.`);
    }
    addTarget(address, username) {
        const normalizedAddress = address.toLowerCase();
        this.targetAddresses.add(normalizedAddress);
        if (username) {
            this.addressToUsername.set(normalizedAddress, username);
            this.saveAddressToUsername();
        }
        else {
            // Try to resolve username from address
            this.resolveUsernameForAddress(normalizedAddress);
        }
        console.log(`[BaseMonitor] Added target: ${address}${username ? ` (${username})` : ''}`);
    }
    /**
     * Resolve username for an address (async, non-blocking)
     */
    async resolveUsernameForAddress(address) {
        try {
            const identity = await IdentityService_1.IdentityService.resolveWalletToUser(address);
            if (identity) {
                this.addressToUsername.set(address.toLowerCase(), identity.username);
                this.saveAddressToUsername();
                console.log(`[BaseMonitor] Resolved ${address} -> @${identity.username}`);
            }
        }
        catch (error) {
            // Silent fail - will try again later
        }
    }
    /**
     * Get token symbol from address (with caching)
     */
    async getTokenSymbol(tokenAddress) {
        // Check cache first
        if (this.tokenSymbolCache.has(tokenAddress.toLowerCase())) {
            return this.tokenSymbolCache.get(tokenAddress.toLowerCase());
        }
        const client = this.walletManager.publicClient;
        if (!client) {
            const shortAddress = `${tokenAddress.slice(0, 6)}...${tokenAddress.slice(-4)}`;
            this.tokenSymbolCache.set(tokenAddress.toLowerCase(), shortAddress);
            this.saveTokenSymbolCache();
            return shortAddress;
        }
        try {
            // ERC20 symbol() call
            const symbol = await client.readContract({
                address: tokenAddress,
                abi: [{
                        name: 'symbol',
                        type: 'function',
                        stateMutability: 'view',
                        inputs: [],
                        outputs: [{ type: 'string' }]
                    }],
                functionName: 'symbol'
            });
            const symbolStr = String(symbol || 'UNKNOWN').toUpperCase();
            this.tokenSymbolCache.set(tokenAddress.toLowerCase(), symbolStr);
            this.saveTokenSymbolCache();
            return symbolStr;
        }
        catch (error) {
            // If contract call fails, use address prefix
            const shortAddress = `${tokenAddress.slice(0, 6)}...${tokenAddress.slice(-4)}`;
            this.tokenSymbolCache.set(tokenAddress.toLowerCase(), shortAddress);
            this.saveTokenSymbolCache();
            return shortAddress;
        }
    }
    /**
     * Calculate USD value (simplified - would use price feed in production)
     */
    async calculateUSDValue(tokenAddress, ethAmount) {
        // Simplified: assume ETH = $2500, token price would need price feed
        // For now, just return ETH value * 2500
        try {
            const ethValue = parseFloat(ethAmount);
            return ethValue * 2500; // Rough ETH price
        }
        catch {
            return 0;
        }
    }
    async poll() {
        if (!this.isRunning)
            return;
        try {
            const client = this.walletManager.publicClient;
            if (!client) {
                console.warn("[BaseMonitor] No public client available.");
                return;
            }
            const currentBlock = await client.getBlockNumber();
            if (this.lastBlock === 0n) {
                this.lastBlock = currentBlock; // Start from now
                console.log(`[BaseMonitor] Synced to head: ${currentBlock}`);
            }
            else if (currentBlock > this.lastBlock) {
                // Process range (usually just 1 block)
                for (let b = this.lastBlock + 1n; b <= currentBlock; b++) {
                    await this.processBlock(b);
                }
                this.lastBlock = currentBlock;
            }
        }
        catch (e) {
            console.error("[BaseMonitor] Polling Error:", e);
        }
        // Schedule next poll
        if (this.isRunning) {
            setTimeout(() => this.poll(), this.POLLING_INTERVAL);
        }
    }
    async processBlock(blockNumber) {
        const client = this.walletManager.publicClient;
        try {
            // Get block with transactions
            // Type assertion needed due to viem transaction type variations
            const block = await client.getBlock({
                blockNumber: blockNumber,
                includeTransactions: true
            });
            // Filter for our targets
            for (const tx of block.transactions) {
                // Check 'from' (Sender is our Target)
                if (this.targetAddresses.has(tx.from.toLowerCase())) {
                    this.connectDot(tx, block.timestamp);
                }
                // Check 'to' (Receiver is our Target - maybe less relevant for CopyTrade but good for intel)
                else if (tx.to && this.targetAddresses.has(tx.to.toLowerCase())) {
                    this.connectDot(tx, block.timestamp);
                }
            }
        }
        catch (e) {
            console.error(`[BaseMonitor] Error processing block ${blockNumber}:`, e);
        }
    }
    async connectDot(tx, timestamp) {
        const signal = {
            txHash: tx.hash,
            from: tx.from,
            to: tx.to,
            value: (0, viem_1.formatEther)(tx.value),
            blockNumber: Number(tx.blockNumber),
            timestamp: Number(timestamp)
        };
        console.log(`\n🔴 [DOT CONNECTED] Activity Detected!`);
        console.log(`    Who: ${signal.from}`);
        console.log(`    Did: Sent ${signal.value} ETH to ${signal.to}`);
        console.log(`    Tx:  ${signal.txHash}`);
        // Try to parse as token trade
        await this.parseTokenTrade(tx, timestamp);
        // Forward to Cortex/Execution Engine
        if (this.onSignal) {
            this.onSignal(signal);
        }
    }
    /**
     * Parse transaction as token trade if it's a swap
     */
    async parseTokenTrade(tx, timestamp) {
        try {
            // Check if transaction is to a known DEX router
            const knownRouters = [
                '0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24', // Uniswap V2 Router
                '0xcda53b1f66614552a834973a794f4b17b42d8491', // Aerodrome Router
            ];
            if (!tx.to || !knownRouters.includes(tx.to.toLowerCase())) {
                return; // Not a swap transaction
            }
            // Parse transaction with TransactionParser
            const parsed = await this.transactionParser.parseTransaction(tx.hash);
            if (!parsed || !parsed.tokenAddress) {
                return; // Not a token trade
            }
            // Get username for this address
            const username = this.addressToUsername.get(tx.from.toLowerCase()) || tx.from;
            // Get token symbol
            const tokenSymbol = await this.getTokenSymbol(parsed.tokenAddress);
            // Calculate USD value
            const ethAmount = parsed.ethAmount || (0, viem_1.formatEther)(tx.value || 0n);
            const amountUSD = await this.calculateUSDValue(parsed.tokenAddress, ethAmount);
            // Create TokenTrade
            const trade = {
                tokenAddress: parsed.tokenAddress.toLowerCase(),
                tokenSymbol,
                action: parsed.direction === 'buy' ? 'BUY' : 'SELL',
                amount: parsed.amount || '0',
                amountUSD,
                timestamp: Number(timestamp),
                txHash: tx.hash,
                user: username
            };
            // Store trade
            if (!this.userTokenTrades.has(username)) {
                this.userTokenTrades.set(username, []);
            }
            this.userTokenTrades.get(username).push(trade);
            // Save to disk
            this.saveTradesToDisk(username);
            console.log(`[BaseMonitor] Token trade detected: ${username} ${trade.action} ${tokenSymbol} (${trade.amountUSD.toFixed(2)} USD)`);
        }
        catch (error) {
            // Silent fail - don't break monitoring if trade parsing fails
            console.warn(`[BaseMonitor] Failed to parse token trade: ${error.message}`);
        }
    }
    /**
     * Get trades for a user
     */
    getUserTrades(username) {
        return this.userTokenTrades.get(username) || [];
    }
    /**
     * Get all trades for a token
     */
    getTokenTrades(tokenAddress) {
        const allTrades = [];
        for (const trades of this.userTokenTrades.values()) {
            allTrades.push(...trades.filter(t => t.tokenAddress.toLowerCase() === tokenAddress.toLowerCase()));
        }
        return allTrades;
    }
    /**
     * Save trades to disk
     */
    saveTradesToDisk(username) {
        try {
            const trades = this.userTokenTrades.get(username) || [];
            const filePath = path_1.default.join(this.TRADES_DIR, `${username.toLowerCase()}.json`);
            fs_1.default.writeFileSync(filePath, JSON.stringify(trades, null, 2));
        }
        catch (error) {
            console.error(`[BaseMonitor] Failed to save trades for ${username}:`, error.message);
        }
    }
    /**
     * Load trades from disk
     */
    loadTradesFromDisk() {
        try {
            if (!fs_1.default.existsSync(this.TRADES_DIR)) {
                return;
            }
            const files = fs_1.default.readdirSync(this.TRADES_DIR);
            for (const file of files) {
                if (file.endsWith('.json')) {
                    const username = file.replace('.json', '');
                    const filePath = path_1.default.join(this.TRADES_DIR, file);
                    const trades = JSON.parse(fs_1.default.readFileSync(filePath, 'utf-8'));
                    this.userTokenTrades.set(username, trades);
                }
            }
            console.log(`[BaseMonitor] Loaded trades for ${this.userTokenTrades.size} users`);
        }
        catch (error) {
            console.error(`[BaseMonitor] Failed to load trades:`, error.message);
        }
    }
}
exports.BaseMonitoringService = BaseMonitoringService;
