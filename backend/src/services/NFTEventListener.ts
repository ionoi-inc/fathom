import { ethers } from 'ethers';
import { FeeTracker } from './FeeTracker';
import { FathomPriceService } from './FathomPriceService';
import { IdentityService } from './IdentityService';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * NFT Event Listener
 * Monitors the Fathom NFT contract for Minted events and tracks revenue
 */
export class NFTEventListener {
    private provider: ethers.JsonRpcProvider;
    private contract: ethers.Contract;
    private fathomToken: ethers.Contract;
    private feeTracker: FeeTracker;
    private priceService: FathomPriceService;
    private supabase: SupabaseClient | null = null;
    private isListening: boolean = false;
    private pollingInterval: NodeJS.Timeout | null = null;
    private lastProcessedBlock: number = 0;
    private readonly POLLING_INTERVAL_MS = 12000; // 12 seconds (Base block time ~2s, check every 6 blocks)

    // NFT Contract Configuration
    private readonly NFT_CONTRACT_ADDRESS = '0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E';
    private readonly TREASURY_ADDRESS = '0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126';
    private readonly FATHOM_TOKEN_ADDRESS = '0x945320509683cfc75190684a8d258e8711353b07';
    private readonly MINT_PRICE = 2_000_000; // 2M FATHOM
    private readonly TREASURY_SHARE = 1_000_000; // 1M FATHOM (50% goes to treasury)

    // Minimal ABI for the events we care about
    private readonly NFT_ABI = [
        'event Minted(address indexed minter, uint256 quantity, uint256 totalPrice)',
    ];

    // ERC20 ABI for Transfer event
    private readonly ERC20_ABI = [
        'event Transfer(address indexed from, address indexed to, uint256 value)',
    ];

    constructor(feeTracker: FeeTracker) {
        this.feeTracker = feeTracker;

        // Connect to Base mainnet
        const rpcUrl = process.env.BASE_RPC_URL || 'https://mainnet.base.org';
        this.provider = new ethers.JsonRpcProvider(rpcUrl);

        // Create contract instances
        this.contract = new ethers.Contract(
            this.NFT_CONTRACT_ADDRESS,
            this.NFT_ABI,
            this.provider
        );

        this.fathomToken = new ethers.Contract(
            this.FATHOM_TOKEN_ADDRESS,
            this.ERC20_ABI,
            this.provider
        );

        // Initialize price service
        this.priceService = new FathomPriceService(rpcUrl);

        // Initialize Supabase if configured
        try {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
            if (supabaseUrl && supabaseKey) {
                this.supabase = createClient(supabaseUrl, supabaseKey);
            }
        } catch (error: any) {
            // Supabase not configured - that's ok
        }
    }

    /**
     * Start listening for NFT mint events using polling (more reliable than filters)
     */
    public async start(): Promise<void> {
        if (this.isListening) {
            console.log('[NFTEventListener] Already listening');
            return;
        }

        try {
            // Get the current block to start monitoring from
            const currentBlock = await this.provider.getBlockNumber();
            this.lastProcessedBlock = currentBlock;

            // Start polling loop
            this.isListening = true;
            this.pollForEvents();

        } catch (error: any) {
            console.error('[NFTEventListener] ❌ Failed to start:', error.message);
            throw error;
        }
    }

    /**
     * Poll for new events (avoids filter expiration issues)
     */
    private async pollForEvents(): Promise<void> {
        if (!this.isListening) return;

        try {
            const currentBlock = await this.provider.getBlockNumber();

            if (currentBlock > this.lastProcessedBlock) {
                // Query for events in the new blocks
                const filter = this.contract.filters.Minted();
                const events = await this.contract.queryFilter(
                    filter,
                    this.lastProcessedBlock + 1,
                    currentBlock
                );

                // Process each event
                for (const event of events) {
                    if (!('args' in event) || !event.args) continue;

                    const [minter, quantity, totalPrice] = event.args;
                    const txHash = (event as any).transactionHash || (event as any).log?.transactionHash || 'unknown';
                    const blockNumber = event.blockNumber;

                    console.log('[NFTEventListener] 🎨 NFT Minted!');
                    console.log(`  Minter: ${minter}`);
                    console.log(`  Quantity: ${quantity.toString()}`);
                    console.log(`  Total Price: ${ethers.formatEther(totalPrice)} FATHOM`);
                    console.log(`  Tx Hash: ${txHash}`);

                    // Get transaction receipt to find Transfer events
                    try {
                        const receipt = await this.provider.getTransactionReceipt(txHash);
                        if (!receipt) {
                            console.warn(`  ⚠️  No receipt found for ${txHash}`);
                            continue;
                        }

                        // Parse Transfer events to find transfers to treasury
                        const transferInterface = new ethers.Interface(this.ERC20_ABI);
                        const treasuryAddress = this.TREASURY_ADDRESS.toLowerCase();

                        let treasuryAmount = BigInt(0);

                        for (const log of receipt.logs) {
                            // Check if this is a FATHOM token transfer
                            if (log.address.toLowerCase() !== this.FATHOM_TOKEN_ADDRESS.toLowerCase()) {
                                continue;
                            }

                            try {
                                const parsed = transferInterface.parseLog(log);
                                if (parsed && parsed.name === 'Transfer') {
                                    const [from, to, value] = parsed.args;
                                    if (to.toLowerCase() === treasuryAddress) {
                                        treasuryAmount += BigInt(value);
                                        console.log(`  Treasury Transfer: ${ethers.formatEther(value)} FATHOM from ${from}`);
                                    }
                                }
                            } catch (e) {
                                // Not a Transfer event, skip
                            }
                        }

                        if (treasuryAmount === BigInt(0)) {
                            console.warn('  ⚠️  No FATHOM transfer to treasury found in transaction');
                            continue;
                        }

                        const fathomAmount = parseFloat(ethers.formatEther(treasuryAmount));

                        // Get FATHOM price in USD
                        let fathomPriceUSD = 0;
                        try {
                            fathomPriceUSD = await this.priceService.getFathomPriceUSD();
                        } catch (e) {
                            console.error('[NFTEventListener] Failed to get FATHOM price:', e);
                            // Continue with 0 price, will be updated later
                        }

                        const usdValue = fathomAmount * fathomPriceUSD;

                        // Lookup FID/username for minter
                        let minterFid: number | null = null;
                        let minterUsername: string | null = null;
                        try {
                            const identity = await IdentityService.resolveWalletToUser(minter.toString());
                            if (identity) {
                                minterFid = identity.fid;
                                minterUsername = identity.username;
                                console.log(`  FID Lookup: @${minterUsername} (${minterFid})`);
                            }
                        } catch (e) {
                            console.warn(`  ⚠️  Failed to lookup FID for ${minter}:`, e);
                        }

                        // Save to Supabase
                        await this.saveToSupabase({
                            txHash,
                            blockNumber,
                            minter: minter.toString(),
                            minterFid,
                            minterUsername,
                            quantity: quantity.toString(),
                            fathomAmount,
                            fathomPriceUSD,
                            usdValue
                        });

                        // Track in FeeTracker
                        this.feeTracker.addNFTSalesFees(usdValue);

                        console.log(`  Treasury Revenue: ${fathomAmount.toLocaleString()} FATHOM (~$${usdValue.toFixed(2)})`);
                        console.log('  ✅ Fee tracked successfully');
                    } catch (error: any) {
                        console.error(`  ❌ Error processing mint ${txHash}:`, error.message);
                    }
                }

                this.lastProcessedBlock = currentBlock;
            }
        } catch (error: any) {
            // Handle filter errors gracefully
            if (error?.error?.code === -32000 && error?.error?.message?.includes('filter not found')) {
                console.warn('[NFTEventListener] Filter error (expected with polling), continuing...');
            } else {
                console.error('[NFTEventListener] Polling error:', error.message);
            }
        }

        // Schedule next poll
        if (this.isListening) {
            this.pollingInterval = setTimeout(() => this.pollForEvents(), this.POLLING_INTERVAL_MS);
        }
    }

    /**
     * Stop listening for events
     */
    public stop(): void {
        if (!this.isListening) {
            return;
        }

        try {
            if (this.pollingInterval) {
                clearTimeout(this.pollingInterval);
                this.pollingInterval = null;
            }
            this.isListening = false;
            console.log('[NFTEventListener] Stopped listening');
        } catch (error: any) {
            console.error('[NFTEventListener] Error stopping:', error.message);
        }
    }

    /**
     * Manually sync past events (useful for catching up after downtime)
     */
    public async syncPastEvents(fromBlock: number = -100): Promise<void> {
        try {
            console.log('[NFTEventListener] Syncing past events...');

            const currentBlock = await this.provider.getBlockNumber();
            const startBlock = fromBlock < 0 ? currentBlock + fromBlock : fromBlock;

            console.log(`  Scanning blocks ${startBlock} to ${currentBlock}`);

            // Query past Minted events
            const filter = this.contract.filters.Minted();
            const events = await this.contract.queryFilter(filter, startBlock, currentBlock);

            console.log(`  Found ${events.length} mint events`);

            for (const event of events) {
                // Type guard: check if event is EventLog (has args property)
                if (!('args' in event) || !event.args) continue;

                const args = event.args;
                const [minter, quantity, totalPrice] = args;

                console.log(`  Processing mint: ${quantity.toString()} NFTs by ${minter}`);

                // Calculate treasury revenue
                const treasuryRevenue = Number(quantity) * this.TREASURY_SHARE;
                const treasuryRevenueUSD = treasuryRevenue * 0.0001;

                // Track the fee
                this.feeTracker.addNFTSalesFees(treasuryRevenueUSD);
            }

            console.log('[NFTEventListener] ✅ Sync complete');
        } catch (error: any) {
            console.error('[NFTEventListener] ❌ Sync failed:', error.message);
        }
    }

    /**
     * Save mint data to Supabase
     */
    private async saveToSupabase(data: {
        txHash: string;
        blockNumber: number;
        minter: string;
        minterFid: number | null;
        minterUsername: string | null;
        quantity: string;
        fathomAmount: number;
        fathomPriceUSD: number;
        usdValue: number;
    }): Promise<void> {
        if (!this.supabase) {
            console.warn('[NFTEventListener] Supabase not configured, skipping save');
            return;
        }

        try {
            // Get block timestamp
            const block = await this.provider.getBlock(data.blockNumber);
            const timestamp = block ? new Date(block.timestamp * 1000).toISOString() : new Date().toISOString();

            const { error } = await this.supabase.from('nft_mints').insert({
                tx_hash: data.txHash,
                block_number: data.blockNumber,
                minter_address: data.minter,
                minter_fid: data.minterFid,
                minter_username: data.minterUsername,
                quantity: data.quantity,
                fathom_amount: data.fathomAmount.toString(),
                fathom_price_usd: data.fathomPriceUSD > 0 ? data.fathomPriceUSD : null,
                usd_value: data.usdValue > 0 ? data.usdValue : null,
                timestamp
            });

            if (error) {
                // Check if it's a duplicate (unique constraint on tx_hash)
                if (error.code === '23505') {
                    console.log(`  ⏭️  Mint ${data.txHash} already in database`);
                } else {
                    console.error('[NFTEventListener] Failed to save to Supabase:', error.message);
                }
            } else {
                console.log('[NFTEventListener] ✅ Saved to Supabase');
            }
        } catch (error: any) {
            console.error('[NFTEventListener] Error saving to Supabase:', error.message);
        }
    }

    /**
     * Get contract info
     */
    public getInfo(): any {
        return {
            contract: this.NFT_CONTRACT_ADDRESS,
            treasury: this.TREASURY_ADDRESS,
            token: this.FATHOM_TOKEN_ADDRESS,
            mintPrice: this.MINT_PRICE,
            treasuryShare: this.TREASURY_SHARE,
            isListening: this.isListening
        };
    }
}
