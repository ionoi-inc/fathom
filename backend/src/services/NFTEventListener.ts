import { ethers } from 'ethers';
import { FeeTracker } from './FeeTracker';

/**
 * NFT Event Listener
 * Monitors the Fathom NFT contract for Minted events and tracks revenue
 */
export class NFTEventListener {
    private provider: ethers.JsonRpcProvider;
    private contract: ethers.Contract;
    private feeTracker: FeeTracker;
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

        // Create contract instance
        this.contract = new ethers.Contract(
            this.NFT_CONTRACT_ADDRESS,
            this.NFT_ABI,
            this.provider
        );

        console.log('[NFTEventListener] Initialized');
        console.log(`  Contract: ${this.NFT_CONTRACT_ADDRESS}`);
        console.log(`  Treasury: ${this.TREASURY_ADDRESS}`);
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
            console.log('[NFTEventListener] Starting event listener (polling mode)...');

            // Get the current block to start monitoring from
            const currentBlock = await this.provider.getBlockNumber();
            this.lastProcessedBlock = currentBlock;
            console.log(`  Monitoring from block: ${currentBlock}`);

            // Start polling loop
            this.isListening = true;
            this.pollForEvents();

            console.log('[NFTEventListener] ✅ Now listening for NFT mints');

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
                    // queryFilter returns events with transactionHash directly
                    const txHash = (event as any).transactionHash || (event as any).log?.transactionHash || 'unknown';

                    console.log('[NFTEventListener] 🎨 NFT Minted!');
                    console.log(`  Minter: ${minter}`);
                    console.log(`  Quantity: ${quantity.toString()}`);
                    console.log(`  Total Price: ${ethers.formatEther(totalPrice)} FATHOM`);
                    console.log(`  Tx Hash: ${txHash}`);

                    // Calculate treasury revenue (50% of mint price)
                    const treasuryRevenue = Number(quantity) * this.TREASURY_SHARE;
                    const treasuryRevenueUSD = treasuryRevenue * 0.0001; // Approximate USD value (adjust based on FATHOM price)

                    // Track the fee
                    this.feeTracker.addNFTSalesFees(treasuryRevenueUSD);

                    console.log(`  Treasury Revenue: ${treasuryRevenue.toLocaleString()} FATHOM (~$${treasuryRevenueUSD.toFixed(2)})`);
                    console.log('  ✅ Fee tracked successfully');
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
