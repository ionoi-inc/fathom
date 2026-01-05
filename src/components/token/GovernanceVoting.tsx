"use client";

import { useState, useEffect } from 'react';
import { useTokenBalance } from '@/hooks/useTokenBalance';

export interface GovernanceProposal {
    id: string;
    title: string;
    description: string;
    proposer: string;
    votesFor: number;
    votesAgainst: number;
    status: 'ACTIVE' | 'PASSED' | 'FAILED' | 'EXECUTED';
    endTime: Date;
    category: 'STRATEGY' | 'RISK' | 'TREASURY' | 'MARKET';
}

export default function GovernanceVoting() {
    const { balance } = useTokenBalance();
    const [proposals, setProposals] = useState<GovernanceProposal[]>([]);
    const [selectedProposal, setSelectedProposal] = useState<GovernanceProposal | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        // Fetch proposals (mock data for now)
        const mockProposals: GovernanceProposal[] = [
            {
                id: '1',
                title: 'Increase Agent Risk Tolerance',
                description: 'Proposal to increase the agent\'s maximum position size from 10% to 15% of treasury.',
                proposer: '0x1234...5678',
                votesFor: 1500000,
                votesAgainst: 500000,
                status: 'ACTIVE',
                endTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                category: 'RISK',
            },
            {
                id: '2',
                title: 'Focus on High-Volume Markets',
                description: 'Prioritize Babylon.market markets with volume > $100k.',
                proposer: '0xabcd...efgh',
                votesFor: 2000000,
                votesAgainst: 300000,
                status: 'ACTIVE',
                endTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
                category: 'MARKET',
            },
        ];
        setProposals(mockProposals);
    }, []);

    const handleVote = async (proposalId: string, vote: 'FOR' | 'AGAINST') => {
        if (balance < 1000) {
            alert('Minimum 1,000 tokens required to vote');
            return;
        }

        setLoading(true);
        try {
            // In production, this would submit an on-chain vote
            console.log(`Voting ${vote} on proposal ${proposalId}`);
            alert(`Vote submitted: ${vote}`);
        } catch (error: any) {
            alert(`Error: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    const getCategoryColor = (category: GovernanceProposal['category']) => {
        switch (category) {
            case 'STRATEGY': return 'bg-blue-500/20 text-blue-400';
            case 'RISK': return 'bg-red-500/20 text-red-400';
            case 'TREASURY': return 'bg-green-500/20 text-green-400';
            case 'MARKET': return 'bg-purple-500/20 text-purple-400';
        }
    };

    const getStatusColor = (status: GovernanceProposal['status']) => {
        switch (status) {
            case 'ACTIVE': return 'bg-cyan-500/20 text-cyan-400';
            case 'PASSED': return 'bg-green-500/20 text-green-400';
            case 'FAILED': return 'bg-red-500/20 text-red-400';
            case 'EXECUTED': return 'bg-gray-500/20 text-gray-400';
        }
    };

    return (
        <div className="bg-black/40 backdrop-blur-sm border border-cyan-500/20 rounded-lg p-6">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-cyan-400">Governance</h2>
                <div className="text-sm text-gray-400">
                    Voting Power: <span className="text-cyan-400 font-bold">{balance.toFixed(2)} tokens</span>
                </div>
            </div>

            {proposals.length === 0 ? (
                <div className="text-gray-400 text-center py-8">No active proposals</div>
            ) : (
                <div className="space-y-4">
                    {proposals.map((proposal) => (
                        <div
                            key={proposal.id}
                            className="bg-black/40 border border-cyan-500/20 rounded-lg p-4 hover:border-cyan-500/40 transition cursor-pointer"
                            onClick={() => setSelectedProposal(proposal)}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="text-lg font-bold text-cyan-400">{proposal.title}</h3>
                                <div className="flex gap-2">
                                    <span className={`px-2 py-1 rounded text-xs ${getCategoryColor(proposal.category)}`}>
                                        {proposal.category}
                                    </span>
                                    <span className={`px-2 py-1 rounded text-xs ${getStatusColor(proposal.status)}`}>
                                        {proposal.status}
                                    </span>
                                </div>
                            </div>

                            <p className="text-gray-400 text-sm mb-4 line-clamp-2">{proposal.description}</p>

                            <div className="flex justify-between items-center">
                                <div className="flex gap-4 text-sm">
                                    <div>
                                        <span className="text-green-400">For:</span>{' '}
                                        <span className="text-cyan-400">{proposal.votesFor.toLocaleString()}</span>
                                    </div>
                                    <div>
                                        <span className="text-red-400">Against:</span>{' '}
                                        <span className="text-cyan-400">{proposal.votesAgainst.toLocaleString()}</span>
                                    </div>
                                </div>

                                {proposal.status === 'ACTIVE' && (
                                    <div className="flex gap-2">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleVote(proposal.id, 'FOR');
                                            }}
                                            disabled={loading || balance < 1000}
                                            className="px-4 py-1 bg-green-500/20 hover:bg-green-500/30 text-green-400 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
                                        >
                                            Vote For
                                        </button>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleVote(proposal.id, 'AGAINST');
                                            }}
                                            disabled={loading || balance < 1000}
                                            className="px-4 py-1 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
                                        >
                                            Vote Against
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="text-xs text-gray-500 mt-2">
                                Ends: {proposal.endTime.toLocaleString()}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {balance < 1000 && (
                <div className="mt-4 p-3 bg-yellow-500/20 border border-yellow-500/30 rounded text-yellow-400 text-sm">
                    Minimum 1,000 tokens required to vote
                </div>
            )}
        </div>
    );
}

