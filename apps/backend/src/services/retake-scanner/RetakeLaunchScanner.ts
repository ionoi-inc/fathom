import { ethers } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';
import { IdentityService, FarcasterIdentity } from '../IdentityService';

const CACHE_DIR = path.join(process.cwd(), 'data', 'cache');
const CACHE_FILE = path.join(CACHE_DIR, 'retakeLaunches.json');
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

// Ensure cache directory exists
if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
}

// Contract addresses
const CLANKER_FEE_LOCKER = '0xF3622742b1E446D92e45E22923Ef11C2fcD55D68';
const RETAKE_WALLET = '0x407e95e25c5F8a8d9b5011505c259F640B3c5d89';
const WETH_ADDRESS = '0x4200000000000000000000000000000000000006';

// Fee Locker ABI - we need to check if storeFees event exists
// If not, we'll use feesToClaim queries
const FEE_LOCKER_ABI = [
    'event storeFees(address indexed feeOwner, address indexed token, uint256 amount)',
    'function feesToClaim(address feeOwner, address token) external view returns (uint256)',
    'function availableFees(address feeOwner, address token) external view returns (uint256)',
];

// ERC20 ABI for token metadata
const ERC20_ABI = [
    'function name() external view returns (string)',
    'function symbol() external view returns (string)',
    'function decimals() external view returns (uint8)',
    'function totalSupply() external view returns (uint256)',
];

export interface LaunchedToken {
    tokenAddress: string;
    tokenName?: string;
    tokenSymbol?: string;
    tokenDecimals?: number;
    creatorWallet?: string;
    creator?: {
        wallet: string;
        farcaster?: {
            fid: number;
            username: string;
            pfp_url?: string;
        };
    };
    launchedAt?: number;
    feesAccrued: string;
    firstSeenBlock?: number;
    transactionHash?: string;
    lastUpdated: number;
}

export interface EnrichedToken extends LaunchedToken {
    creator: {
        wallet: string;
        farcaster?: {
            fid: number;
            username: string;
            pfp_url?: string;
        };
    };
}

interface CacheData {
    data: LaunchedToken[];
    timestamp: number;
}

export class RetakeLaunchScanner {
    private provider: ethers.JsonRpcProvider;
    private feeLocker: ethers.Contract;
    private cache: CacheData;
    private rpcUrl: string;

    constructor(rpcUrl?: string) {
        this.rpcUrl = rpcUrl || process.env.BASE_RPC_URL || 'https://mainnet.base.org';
        this.provider = new ethers.JsonRpcProvider(this.rpcUrl);

        // Initialize fee locker contract
        this.feeLocker = new ethers.Contract(
            CLANKER_FEE_LOCKER,
            FEE_LOCKER_ABI,
            this.provider
        );

        // Load cache
        this.cache = this.loadCache();

        console.log('[RetakeLaunchScanner] ✅ Initialized');
        console.log(`  Fee Locker: ${CLANKER_FEE_LOCKER}`);
        console.log(`  RETAKE Wallet: ${RETAKE_WALLET}`);
        console.log(`  RPC: ${this.rpcUrl}`);
    }

    private loadCache(): CacheData {
        if (!fs.existsSync(CACHE_FILE)) {
            return { data: [], timestamp: 0 };
        }
        try {
            const data = fs.readFileSync(CACHE_FILE, 'utf-8');
            return JSON.parse(data);
        } catch (e: any) {
            console.warn('[RetakeLaunchScanner] Failed to load cache:', e.message);
            return { data: [], timestamp: 0 };
        }
    }

    private saveCache(data: LaunchedToken[]): void {
        try {
            const cacheData: CacheData = {
                data,
                timestamp: Date.now()
            };
            fs.writeFileSync(CACHE_FILE, JSON.stringify(cacheData, null, 2));
        } catch (e: any) {
            console.error('[RetakeLaunchScanner] Failed to save cache:', e.message);
        }
    }

    isCacheValid(): boolean {
        if (!this.cache.timestamp) return false;
        const age = Date.now() - this.cache.timestamp;
        return age < CACHE_TTL && this.cache.data.length > 0;
    }

    /**
     * Query known tokens from Clanker API and check if they have fees in fee locker
     * This is a practical approach: start with known tokens and filter by fee locker
     */
    async scanLaunchedTokens(knownTokenAddresses?: string[]): Promise<LaunchedToken[]> {
        console.log('[RetakeLaunchScanner] Scanning for launched tokens...');

        try {
            const currentBlock = await this.provider.getBlockNumber();
            const fromBlock = Math.max(0, currentBlock - 1000000); // Last ~1M blocks (~2M seconds = ~23 days)

            console.log(`  Querying blocks ${fromBlock} to ${currentBlock}`);

            // Strategy: Query fee locker logs directly for any interaction
            // Then filter for logs that include RETAKE_WALLET address
            console.log('  Querying fee locker logs for RETAKE wallet interactions...');

            // Get all logs from fee locker
            const allLogs = await this.provider.getLogs({
                address: CLANKER_FEE_LOCKER,
                fromBlock,
                toBlock: currentBlock,
            });

            console.log(`  Found ${allLogs.length} total logs from fee locker`);

            // Filter logs that might contain RETAKE_WALLET
            // RETAKE_WALLET might appear in topics (if indexed) or data
            const retakeWalletLower = RETAKE_WALLET.toLowerCase();
            const retakeWalletPadded = ethers.solidityPacked(['address'], [RETAKE_WALLET]).toLowerCase();

            const relevantLogs = allLogs.filter(log => {
                // Check topics
                const topicsMatch = log.topics.some(topic =>
                    topic.toLowerCase().includes(retakeWalletLower.slice(2)) ||
                    topic.toLowerCase().includes(retakeWalletPadded.slice(2))
                );

                // Check data
                const dataMatch = log.data.toLowerCase().includes(retakeWalletLower.slice(2));

                return topicsMatch || dataMatch;
            });

            console.log(`  Found ${relevantLogs.length} logs potentially related to RETAKE wallet`);

            // Parse logs to extract token addresses
            // We'll try to parse them as storeFees calls
            const tokenSet = new Set<string>();
            const tokenInfo = new Map<string, { amount: bigint; blockNumber: number; txHash: string }>();

            for (const log of relevantLogs) {
                try {
                    // Try to parse as storeFees
                    // The signature might be different, so we'll try multiple approaches

                    // Approach 1: Check if log data contains an address after RETAKE_WALLET
                    // In storeFees(feeOwner, token, amount), token is the second param
                    const dataHex = log.data;
                    if (dataHex && dataHex.length >= 66) {
                        // Extract potential token address from data (32 bytes after RETAKE_WALLET)
                        // This is a heuristic - actual parsing depends on event structure

                        // Try to find token address pattern in topics or data
                        for (const topic of log.topics) {
                            // Topics might contain token address
                            if (topic.length === 66 && topic !== ethers.ZeroHash) {
                                // Check if it's a valid address (not RETAKE_WALLET)
                                const potentialToken = '0x' + topic.slice(-40);
                                if (potentialToken.toLowerCase() !== retakeWalletLower &&
                                    ethers.isAddress(potentialToken)) {
                                    tokenSet.add(potentialToken);
                                }
                            }
                        }

                        // Also check data for address patterns
                        // Data might contain amount, but also might have addresses
                        // This is tricky without knowing exact structure
                    }
                } catch (error) {
                    // Continue if parsing fails
                }
            }

            console.log(`  Extracted ${tokenSet.size} potential token addresses from logs`);

            // Alternative approach: Query recent transactions TO fee locker
            // that were FROM addresses we're interested in
            // But this is expensive, so we'll use the log approach first

            // For now, we'll use a different strategy:
            // Query transaction receipts for storeFees calls manually
            // This requires checking transaction input data

            // Create a simplified events array for processing
            const events: Array<{ args: [string, string, bigint]; blockNumber: number; transactionHash: string }> = [];

            // Process relevant logs and try to extract token/feeOwner/amount
            for (const log of relevantLogs.slice(0, 100)) { // Limit to avoid too many requests
                try {
                    const receipt = await this.provider.getTransactionReceipt(log.transactionHash);
                    if (receipt) {
                        // Check transaction input to see if it's a storeFees call
                        // This is complex without the exact ABI, so we'll skip for now
                        // and use a simpler approach
                    }
                } catch (error) {
                    // Skip if we can't get receipt
                }
            }

            // For now, if we found token addresses from logs, use those
            if (tokenSet.size === 0) {
                console.warn('  ⚠️  No tokens found from logs. Trying alternative approach...');
                // We'll need to query known tokens or use a different method
                // For now, return empty array - implementation can be refined
            }

            // Process events and extract token addresses
            const tokenEvents = new Map<string, any>();

            for (const event of events) {
                if (!event.args || event.args.length < 3) continue;

                const feeOwner = event.args[0];
                const token = event.args[1];
                const amount = event.args[2];

                // Filter for RETAKE wallet and non-zero amounts
                if (feeOwner.toLowerCase() === RETAKE_WALLET.toLowerCase() &&
                    amount > BigInt(0)) {
                    tokenSet.add(token);
                    // Keep the first/most recent event for each token
                    if (!tokenEvents.has(token)) {
                        tokenEvents.set(token, event);
                    }
                }
            }

            console.log(`  Found ${tokenSet.size} unique tokens with fees`);

            // Enrich with token metadata
            const tokens: LaunchedToken[] = [];

            for (const tokenAddress of tokenSet) {
                try {
                    // First check if RETAKE wallet has fees for this token
                    let fees = BigInt(0);
                    try {
                        fees = await this.feeLocker.feesToClaim(RETAKE_WALLET, tokenAddress);
                    } catch (error) {
                        // Token might not have fees or contract call failed
                        // Skip tokens with no fees (not launched by Retake)
                        continue;
                    }

                    const feesFormatted = ethers.formatEther(fees);

                    // Only include tokens with non-zero fees
                    if (fees === BigInt(0)) {
                        continue;
                    }

                    // Get token metadata (with error handling)
                    const tokenContract = new ethers.Contract(tokenAddress, ERC20_ABI, this.provider);

                    let tokenName: string | undefined;
                    let tokenSymbol: string | undefined;
                    let tokenDecimals: number | undefined;

                    try {
                        tokenName = await tokenContract.name();
                    } catch (e) {
                        // Token might not be ERC20 or call failed
                    }

                    try {
                        tokenSymbol = await tokenContract.symbol();
                    } catch (e) {
                        // Token might not be ERC20 or call failed
                    }

                    try {
                        tokenDecimals = await tokenContract.decimals();
                    } catch (e) {
                        tokenDecimals = 18; // Default
                    }

                    // Get contract creation block for launch time
                    const currentBlock = await this.provider.getBlockNumber();
                    let launchedAt: number | undefined;
                    let firstSeenBlock: number | undefined;

                    try {
                        // Try to find when contract was created
                        // Check recent blocks for contract creation
                        const creationTx = await this.findContractCreation(tokenAddress);
                        if (creationTx) {
                            const block = await this.provider.getBlock(creationTx.blockNumber);
                            launchedAt = Number(block?.timestamp || Math.floor(Date.now() / 1000));
                            firstSeenBlock = creationTx.blockNumber;
                        }
                    } catch (e) {
                        // Use current time as fallback
                        launchedAt = Math.floor(Date.now() / 1000);
                        firstSeenBlock = currentBlock;
                    }

                    tokens.push({
                        tokenAddress,
                        tokenName,
                        tokenSymbol,
                        tokenDecimals,
                        feesAccrued: feesFormatted,
                        firstSeenBlock,
                        launchedAt,
                        lastUpdated: Math.floor(Date.now() / 1000),
                    });

                    console.log(`  ✅ ${tokenSymbol || tokenAddress}: ${feesFormatted} WETH fees`);
                } catch (error: any) {
                    console.warn(`  ⚠️  Error processing token ${tokenAddress}:`, error.message);
                    // Skip failed tokens
                }
            }

            // Sort by launchedAt (newest first)
            tokens.sort((a, b) => (b.launchedAt || 0) - (a.launchedAt || 0));

            // Save to cache
            this.saveCache(tokens);
            this.cache = { data: tokens, timestamp: Date.now() };

            console.log(`[RetakeLaunchScanner] ✅ Scan complete: ${tokens.length} tokens found`);
            return tokens;

        } catch (error: any) {
            console.error('[RetakeLaunchScanner] Error scanning launches:', error.message);
            // Return cached data if available
            return this.cache.data;
        }
    }

    /**
     * Find contract creation transaction
     */
    private async findContractCreation(contractAddress: string): Promise<{ blockNumber: number; transactionHash: string; from: string } | null> {
        try {
            // Get contract code to verify it's a contract
            const code = await this.provider.getCode(contractAddress);
            if (!code || code === '0x') {
                return null;
            }

            // Query recent blocks for contract creation
            const currentBlock = await this.provider.getBlockNumber();
            const fromBlock = Math.max(0, currentBlock - 50000); // Last 50k blocks

            // Look for transactions where contractAddress matches
            // We'll query logs from the contract itself (Transfer from 0x0000... indicates minting/creation)
            const transferTopic = ethers.id('Transfer(address,address,uint256)');
            const zeroAddress = '0x0000000000000000000000000000000000000000';
            const zeroTopic = ethers.zeroPadValue(zeroAddress, 32).toLowerCase();

            const logs = await this.provider.getLogs({
                address: contractAddress,
                fromBlock,
                toBlock: currentBlock,
                topics: [transferTopic, zeroTopic], // Transfer(from=0x0000...)
            });

            if (logs.length > 0) {
                const txHash = logs[0].transactionHash;
                const receipt = await this.provider.getTransactionReceipt(txHash);
                const tx = await this.provider.getTransaction(txHash);

                if (receipt && tx) {
                    return {
                        blockNumber: receipt.blockNumber,
                        transactionHash: txHash,
                        from: tx.from,
                    };
                }
            }

            return null;
        } catch (error: any) {
            return null;
        }
    }

    /**
     * Find creator wallet from token deployment transaction
     */
    async findCreatorFromDeployment(tokenAddress: string): Promise<string | null> {
        try {
            // Get token contract creation transaction
            // The token address should be the contractAddress from a transaction
            // We need to find the transaction that created this contract

            // Strategy: Get code at address, if it's not a contract, return null
            const code = await this.provider.getCode(tokenAddress);
            if (!code || code === '0x') {
                return null;
            }

            // Query recent blocks for contract creation
            // We'll look for transactions where contractAddress === tokenAddress
            // This is expensive, so we'll limit to recent blocks or use a heuristic

            // Alternative: Query logs from the token contract to find Transfer(from=0x0000...)
            // This indicates minting/creation
            const transferTopic = ethers.id('Transfer(address,address,uint256)');
            const zeroAddress = '0x0000000000000000000000000000000000000000';
            const zeroTopic = ethers.solidityPackedKeccak256(['address'], [zeroAddress]);

            const currentBlock = await this.provider.getBlockNumber();
            const fromBlock = Math.max(0, currentBlock - 100000); // Last 100k blocks

            const logs = await this.provider.getLogs({
                address: tokenAddress,
                fromBlock,
                toBlock: currentBlock,
                topics: [transferTopic, zeroTopic], // Transfer(from=0x0000...)
            });

            if (logs.length > 0) {
                // Get the transaction from the first Transfer event
                const txHash = logs[0].transactionHash;
                const tx = await this.provider.getTransaction(txHash);
                return tx?.from || null;
            }

            return null;
        } catch (error: any) {
            console.warn(`[RetakeLaunchScanner] Error finding creator for ${tokenAddress}:`, error.message);
            return null;
        }
    }

    /**
     * Enrich token with Farcaster profile
     */
    async enrichWithFarcasterProfile(token: LaunchedToken): Promise<EnrichedToken> {
        // Find creator if not already set
        let creatorWallet = token.creatorWallet;
        if (!creatorWallet && token.tokenAddress) {
            creatorWallet = await this.findCreatorFromDeployment(token.tokenAddress) || undefined;
        }

        if (!creatorWallet) {
            return {
                ...token,
                creator: {
                    wallet: 'unknown',
                },
            };
        }

        // Lookup Farcaster profile
        const farcasterIdentity = await IdentityService.resolveWalletToUser(creatorWallet);

        return {
            ...token,
            creatorWallet,
            creator: {
                wallet: creatorWallet,
                farcaster: farcasterIdentity ? {
                    fid: farcasterIdentity.fid,
                    username: farcasterIdentity.username,
                    pfp_url: farcasterIdentity.pfp_url,
                } : undefined,
            },
        };
    }

    /**
     * Get latest launches (cached or fresh)
     */
    async getLatestLaunches(limit?: number, enrich: boolean = false): Promise<LaunchedToken[]> {
        // Check cache first
        if (this.isCacheValid()) {
            console.log('[RetakeLaunchScanner] Using cached launches');
            let launches = this.cache.data;

            if (limit) {
                launches = launches.slice(0, limit);
            }

            // Enrich if requested
            if (enrich) {
                return Promise.all(launches.map(token => this.enrichWithFarcasterProfile(token)));
            }

            return launches;
        }

        // Refresh cache
        console.log('[RetakeLaunchScanner] Cache expired, refreshing...');
        let launches = await this.scanLaunchedTokens();

        if (limit) {
            launches = launches.slice(0, limit);
        }

        // Enrich if requested
        if (enrich) {
            launches = await Promise.all(launches.map(token => this.enrichWithFarcasterProfile(token)));
        }

        return launches;
    }
}
