'use client';

import { useState, useEffect } from 'react';
import { useFarcasterMiniApp } from '@/components/FarcasterMiniAppProvider';

type ExecutionMode = 'notification' | 'automated';

export function SwimTrackerSettings() {
    const { user } = useFarcasterMiniApp();
    const [mode, setMode] = useState<ExecutionMode>('notification');
    const [sellDelay, setSellDelay] = useState<number>(0); // Minutes after @swim sells
    const [isLoading, setIsLoading] = useState(false);
    const [depositAmount, setDepositAmount] = useState<string>('');

    // Load user settings from API
    useEffect(() => {
        loadSettings();
    }, [user]);

    const loadSettings = async () => {
        if (!user) return;

        try {
            const response = await fetch(`/api/swim-tracker/settings?fid=${user.fid}`);
            if (response.ok) {
                const data = await response.json();
                setMode(data.mode || 'notification');
                setSellDelay(data.sellDelay || 0);
            }
        } catch (error) {
            console.error('Failed to load settings:', error);
        }
    };

    const handleSaveSettings = async () => {
        if (!user) return;

        setIsLoading(true);
        try {
            const response = await fetch('/api/swim-tracker/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fid: user.fid,
                    mode,
                    sellDelay
                })
            });

            if (response.ok) {
                alert('✅ Settings saved!');
            } else {
                throw new Error('Failed to save');
            }
        } catch (error) {
            console.error('Failed to save settings:', error);
            alert('❌ Failed to save settings');
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeposit = async () => {
        if (!depositAmount || parseFloat(depositAmount) <= 0) {
            alert('Enter a valid amount');
            return;
        }

        setIsLoading(true);
        try {
            // Build deposit transaction
            const response = await fetch('/api/swim-tracker/deposit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fid: user?.fid,
                    amount: depositAmount
                })
            });

            if (response.ok) {
                const { txData } = await response.json();

                // Send transaction via Farcaster wallet
                // @ts-ignore - Farcaster wallet API
                if (window.ethereum) {
                    // @ts-ignore
                    const provider = new ethers.providers.Web3Provider(window.ethereum);
                    const signer = provider.getSigner();
                    const tx = await signer.sendTransaction(txData);
                    await tx.wait();

                    alert(`✅ Deposited ${depositAmount} ETH!`);
                    setDepositAmount('');
                } else {
                    alert('Farcaster wallet not detected');
                }
            }
        } catch (error) {
            console.error('Deposit failed:', error);
            alert('❌ Deposit failed');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="space-y-6 py-4">
            {/* Header */}
            <div className="text-center space-y-2">
                <h1 className="text-2xl font-bold text-white">🏊 @swim Tracker</h1>
                <p className="text-sm text-gray-400">
                    Copy trade @swim's swaps on Base
                </p>
            </div>

            {/* Mode Selection */}
            <div className="space-y-3">
                <h2 className="text-lg font-semibold text-white">Execution Mode</h2>

                <div className="grid grid-cols-1 gap-3">
                    {/* Notification Mode */}
                    <button
                        onClick={() => setMode('notification')}
                        className={`p-4 rounded-xl border-2 transition-all text-left ${mode === 'notification'
                                ? 'border-cyan-500 bg-cyan-500/10'
                                : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'
                            }`}
                    >
                        <div className="flex items-start gap-3">
                            <div className="text-2xl">🔔</div>
                            <div className="flex-1">
                                <div className="font-semibold text-white">Notification Mode</div>
                                <div className="text-sm text-gray-400 mt-1">
                                    Get instant alerts with Quick Buy buttons. You execute trades with your own wallet (non-custodial).
                                </div>
                            </div>
                            {mode === 'notification' && (
                                <div className="text-cyan-500 text-xl">✓</div>
                            )}
                        </div>
                    </button>

                    {/* Automated Mode */}
                    <button
                        onClick={() => setMode('automated')}
                        className={`p-4 rounded-xl border-2 transition-all text-left ${mode === 'automated'
                                ? 'border-purple-500 bg-purple-500/10'
                                : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'
                            }`}
                    >
                        <div className="flex items-start gap-3">
                            <div className="text-2xl">⚡</div>
                            <div className="flex-1">
                                <div className="font-semibold text-white">Automated Mode</div>
                                <div className="text-sm text-gray-400 mt-1">
                                    Deposit funds into treasury. System executes trades immediately and sells based on your delay setting.
                                </div>
                                <div className="mt-2 text-xs text-yellow-500">
                                    ⚠️ Custodial: You deposit funds into a shared treasury wallet
                                </div>
                            </div>
                            {mode === 'automated' && (
                                <div className="text-purple-500 text-xl">✓</div>
                            )}
                        </div>
                    </button>
                </div>
            </div>

            {/* Automated Mode Settings */}
            {mode === 'automated' && (
                <>
                    {/* Sell Delay Configuration */}
                    <div className="space-y-3">
                        <h2 className="text-lg font-semibold text-white">Sell Delay</h2>
                        <p className="text-sm text-gray-400">
                            How long after @swim sells should the system sell your position?
                        </p>

                        <div className="flex items-center gap-4">
                            <input
                                type="range"
                                min="0"
                                max="120"
                                step="15"
                                value={sellDelay}
                                onChange={(e) => setSellDelay(parseInt(e.target.value))}
                                className="flex-1 h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                            />
                            <div className="text-white font-mono text-sm w-24 text-right">
                                {sellDelay === 0 ? 'Instant' : `${sellDelay}m`}
                            </div>
                        </div>

                        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-3">
                            <div className="text-xs text-gray-400">
                                {sellDelay === 0 ? (
                                    <>
                                        Sell immediately when @swim sells
                                    </>
                                ) : (
                                    <>
                                        Sell <span className="text-white font-semibold">{sellDelay} minutes</span> after @swim sells
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Deposit Funds */}
                    <div className="space-y-3">
                        <h2 className="text-lg font-semibold text-white">Deposit Funds</h2>
                        <p className="text-sm text-gray-400">
                            Fund your automated trading treasury
                        </p>

                        <div className="flex gap-2">
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="0.00"
                                value={depositAmount}
                                onChange={(e) => setDepositAmount(e.target.value)}
                                className="flex-1 px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
                            />
                            <button
                                onClick={handleDeposit}
                                disabled={isLoading || !depositAmount}
                                className="px-6 py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-700 disabled:text-gray-500 text-white font-semibold rounded-lg transition-colors"
                            >
                                Deposit
                            </button>
                        </div>
                    </div>
                </>
            )}

            {/* Save Button */}
            <button
                onClick={handleSaveSettings}
                disabled={isLoading}
                className="w-full px-6 py-4 bg-cyan-600 hover:bg-cyan-700 disabled:bg-gray-700 disabled:text-gray-500 text-white font-semibold rounded-xl transition-colors text-lg"
            >
                {isLoading ? 'Saving...' : 'Save Settings'}
            </button>

            {/* Risk Parameters Info */}
            {mode === 'automated' && (
                <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-4 space-y-2">
                    <h3 className="font-semibold text-purple-400">Risk Management</h3>
                    <div className="text-sm text-gray-300 space-y-1">
                        <div>• Max 10 positions at once</div>
                        <div>• 5% of treasury per position</div>
                        <div>• 50% reserve always maintained</div>
                        <div>• 5% slippage tolerance</div>
                    </div>
                </div>
            )}
        </div>
    );
}
