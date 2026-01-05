"use client";

import { useState } from 'react';
import { useStaking, StakingInfo } from '@/hooks/useStaking';
import { useTokenBalance } from '@/hooks/useTokenBalance';

export default function TokenStaking() {
    const { balance, loading: balanceLoading } = useTokenBalance();
    const { stakingInfo, loading, error, stake, unstake } = useStaking();
    const [amount, setAmount] = useState<string>('');
    const [lockPeriod, setLockPeriod] = useState<number>(0);

    const handleStake = async () => {
        const stakeAmount = parseFloat(amount);
        if (!stakeAmount || stakeAmount <= 0) {
            alert('Please enter a valid amount');
            return;
        }

        if (stakeAmount > balance) {
            alert('Insufficient balance');
            return;
        }

        try {
            await stake(stakeAmount, lockPeriod);
            setAmount('');
            alert('Staking successful!');
        } catch (err: any) {
            alert(`Error: ${err.message}`);
        }
    };

    const handleUnstake = async () => {
        if (!confirm('Are you sure you want to unstake?')) {
            return;
        }

        try {
            await unstake();
            alert('Unstaking successful!');
        } catch (err: any) {
            alert(`Error: ${err.message}`);
        }
    };

    const getTierColor = (tier: StakingInfo['tier']) => {
        switch (tier) {
            case 'PLATINUM': return 'text-purple-400';
            case 'GOLD': return 'text-yellow-400';
            case 'SILVER': return 'text-gray-300';
            case 'BRONZE': return 'text-orange-400';
        }
    };

    return (
        <div className="bg-black/40 backdrop-blur-sm border border-cyan-500/20 rounded-lg p-6">
            <h2 className="text-2xl font-bold text-cyan-400 mb-6">Token Staking</h2>

            {balanceLoading ? (
                <div className="text-cyan-400">Loading balance...</div>
            ) : (
                <div className="mb-6">
                    <div className="text-gray-400 mb-2">Available Balance</div>
                    <div className="text-3xl font-bold text-cyan-400">{balance.toFixed(2)} tokens</div>
                </div>
            )}

            {stakingInfo && stakingInfo.stakedAmount > 0 ? (
                <div className="mb-6 p-4 bg-cyan-500/10 rounded-lg border border-cyan-500/30">
                    <div className="flex justify-between items-center mb-4">
                        <div>
                            <div className="text-gray-400 text-sm">Staked Amount</div>
                            <div className="text-2xl font-bold text-cyan-400">
                                {stakingInfo.stakedAmount.toFixed(2)} tokens
                            </div>
                        </div>
                        <div className={`text-xl font-bold ${getTierColor(stakingInfo.tier)}`}>
                            {stakingInfo.tier}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                            <div className="text-gray-400 text-sm">Rewards</div>
                            <div className="text-lg text-green-400">
                                {stakingInfo.rewardAmount.toFixed(2)} tokens
                            </div>
                        </div>
                        <div>
                            <div className="text-gray-400 text-sm">APY</div>
                            <div className="text-lg text-cyan-400">
                                {stakingInfo.apy.toFixed(1)}%
                            </div>
                        </div>
                    </div>

                    {stakingInfo.unlockTime && (
                        <div className="mb-4">
                            <div className="text-gray-400 text-sm">Unlocks At</div>
                            <div className="text-cyan-400">
                                {stakingInfo.unlockTime.toLocaleString()}
                            </div>
                        </div>
                    )}

                    <button
                        onClick={handleUnstake}
                        disabled={loading || (!!stakingInfo.unlockTime && stakingInfo.unlockTime > new Date())}
                        className="w-full bg-red-500/20 hover:bg-red-500/30 text-red-400 font-bold py-2 px-4 rounded disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                        {loading ? 'Processing...' : 'Unstake'}
                    </button>
                </div>
            ) : (
                <div className="space-y-4">
                    <div>
                        <label className="block text-gray-400 mb-2">Amount to Stake</label>
                        <input
                            type="number"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder="0.00"
                            className="w-full bg-black/40 border border-cyan-500/30 rounded px-4 py-2 text-cyan-400 focus:outline-none focus:border-cyan-500"
                        />
                        <div className="text-sm text-gray-500 mt-1">
                            Max: {balance.toFixed(2)} tokens
                        </div>
                    </div>

                    <div>
                        <label className="block text-gray-400 mb-2">Lock Period (days)</label>
                        <select
                            value={lockPeriod}
                            onChange={(e) => setLockPeriod(Number(e.target.value))}
                            className="w-full bg-black/40 border border-cyan-500/30 rounded px-4 py-2 text-cyan-400 focus:outline-none focus:border-cyan-500"
                        >
                            <option value={0}>No Lock (Flexible)</option>
                            <option value={30}>30 days (+2% APY)</option>
                            <option value={90}>90 days (+6% APY)</option>
                            <option value={180}>180 days (+12% APY)</option>
                            <option value={365}>365 days (+24% APY)</option>
                        </select>
                    </div>

                    <button
                        onClick={handleStake}
                        disabled={loading || !amount || parseFloat(amount) <= 0}
                        className="w-full bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 font-bold py-2 px-4 rounded disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                        {loading ? 'Processing...' : 'Stake Tokens'}
                    </button>
                </div>
            )}

            {error && (
                <div className="mt-4 p-3 bg-red-500/20 border border-red-500/30 rounded text-red-400 text-sm">
                    {error}
                </div>
            )}
        </div>
    );
}

