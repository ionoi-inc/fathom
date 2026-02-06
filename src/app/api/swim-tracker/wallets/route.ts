import { NextResponse } from 'next/server';

// Import WalletDiscoveryService from Drown backend
// For now, we'll call the backend directly via fetch since it's a separate service

export async function GET() {
    try {
        // TODO: This should call the Drown backend service
        // For now, use Neynar directly in the API route

        const NEYNAR_API_KEY = process.env.NEYNAR_API_KEY;

        if (!NEYNAR_API_KEY) {
            return NextResponse.json({
                error: 'NEYNAR_API_KEY not configured',
                wallets: { base: [], solana: [] }
            }, { status: 500 });
        }

        // Call Neynar API to lookup @swim
        const response = await fetch('https://api.neynar.com/v2/farcaster/user/bulk?usernames=swim', {
            headers: {
                'accept': 'application/json',
                'api_key': NEYNAR_API_KEY
            }
        });

        if (!response.ok) {
            throw new Error(`Neynar API failed: ${response.status}`);
        }

        const data = await response.json();

        if (!data.users || data.users.length === 0) {
            return NextResponse.json({
                error: 'User @swim not found',
                wallets: { base: [], solana: [] }
            });
        }

        const user = data.users[0];
        const wallets = extractWallets(user);

        console.log('[swim-wallets] Found wallets for @swim:', wallets);

        return NextResponse.json({
            username: 'swim',
            fid: user.fid,
            wallets,
            lastUpdated: new Date().toISOString()
        });

    } catch (error) {
        console.error('[swim-wallets] Error:', error);
        return NextResponse.json({
            error: error instanceof Error ? error.message : 'Failed to fetch wallets',
            wallets: { base: [], solana: [] }
        }, { status: 500 });
    }
}

function extractWallets(profile: any) {
    const baseWallets: string[] = [];
    const solanaWallets: string[] = [];

    // Add custody address if present
    if (profile.custody_address) {
        const address = profile.custody_address;
        if (isEVMAddress(address)) {
            baseWallets.push(address);
        } else if (isSolanaAddress(address)) {
            solanaWallets.push(address);
        }
    }

    // Add verified addresses
    if (profile.verifications && Array.isArray(profile.verifications)) {
        for (const verification of profile.verifications) {
            const address = verification;
            if (isEVMAddress(address)) {
                baseWallets.push(address);
            } else if (isSolanaAddress(address)) {
                solanaWallets.push(address);
            }
        }
    }

    // Add connected addresses (newer Neynar API format)
    if (profile.verified_addresses) {
        if (profile.verified_addresses.eth_addresses && Array.isArray(profile.verified_addresses.eth_addresses)) {
            baseWallets.push(...profile.verified_addresses.eth_addresses);
        }
        if (profile.verified_addresses.sol_addresses && Array.isArray(profile.verified_addresses.sol_addresses)) {
            solanaWallets.push(...profile.verified_addresses.sol_addresses);
        }
    }

    // Deduplicate
    const uniqueBase = [...new Set(baseWallets.map(addr => addr.toLowerCase()))];
    const uniqueSolana = [...new Set(solanaWallets)];

    return {
        base: uniqueBase,
        solana: uniqueSolana
    };
}

function isEVMAddress(address: string): boolean {
    return typeof address === 'string' &&
        address.startsWith('0x') &&
        address.length === 42 &&
        /^0x[a-fA-F0-9]{40}$/.test(address);
}

function isSolanaAddress(address: string): boolean {
    return typeof address === 'string' &&
        !address.startsWith('0x') &&
        address.length >= 32 &&
        address.length <= 44 &&
        /^[1-9A-HJ-NP-Za-km-z]+$/.test(address); // Base58 alphabet
}
