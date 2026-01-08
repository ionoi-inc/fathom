import { NextResponse } from 'next/server';

// Backend URL (never derive from Next.js dev server port)
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5101';

/**
 * Combined wallets endpoint - returns both Solana and EVM wallets for all agents
 */
export async function GET() {
    try {
        // Fetch both Solana and EVM wallets in parallel
        const [solanaResponse, evmResponse] = await Promise.all([
            fetch(`${BACKEND_URL}/api/wallets/solana`, {
                cache: 'no-store',
            }).catch(() => ({ ok: false, json: async () => ({ wallets: [] }) })),
            fetch(`${BACKEND_URL}/api/wallets/evm`, {
                cache: 'no-store',
            }).catch(() => ({ ok: false, json: async () => ({ wallets: [] }) }))
        ]);

        const solanaData = solanaResponse.ok ? await solanaResponse.json() : { wallets: [] };
        const evmData = evmResponse.ok ? await evmResponse.json() : { wallets: [] };

        // Combine wallets by agent name
        const agents: Record<string, {
            name: string;
            solana?: {
                publicKey: string;
                purpose: string;
                balance: number;
            };
            evm?: {
                address: string;
                purpose: string;
                balance: number;
                ethBalance?: number;
                fthmBalance?: number;
            };
            totalValueSol: number;
            totalValueEth: number;
        }> = {};

        // Process Solana wallets
        for (const wallet of solanaData.wallets || []) {
            const agentName = wallet.name;
            if (!agents[agentName]) {
                agents[agentName] = {
                    name: agentName,
                    totalValueSol: 0,
                    totalValueEth: 0,
                };
            }
            agents[agentName].solana = {
                publicKey: wallet.publicKey,
                purpose: wallet.purpose,
                balance: wallet.balance || 0,
            };
            agents[agentName].totalValueSol += wallet.balance || 0;
        }

        // Process EVM wallets
        for (const wallet of evmData.wallets || []) {
            const agentName = wallet.name;
            if (!agents[agentName]) {
                agents[agentName] = {
                    name: agentName,
                    totalValueSol: 0,
                    totalValueEth: 0,
                };
            }
            agents[agentName].evm = {
                address: wallet.address,
                purpose: wallet.purpose,
                balance: wallet.balance || 0,
                ethBalance: wallet.ethBalance || wallet.balance || 0,
                fthmBalance: wallet.fthmBalance || 0,
            };
            agents[agentName].totalValueEth += wallet.balance || 0;
        }

        // Convert to array format
        const agentList = Object.values(agents);

        // Calculate totals
        const totalSol = agentList.reduce((sum, agent) => sum + agent.totalValueSol, 0);
        const totalEth = agentList.reduce((sum, agent) => sum + agent.totalValueEth, 0);

        return NextResponse.json({
            agents: agentList,
            totals: {
                sol: totalSol,
                eth: totalEth,
            },
        });
    } catch (error: any) {
        console.error('[API] Error fetching combined wallets:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to fetch wallets' },
            { status: 500 }
        );
    }
}

