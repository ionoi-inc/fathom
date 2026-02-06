'use client';

import { useEffect, useState } from 'react';

interface Claimer {
  username: string;
  fid: number | null;
  walletAddress: string;
  claimAmount: number;
  currentBalance: number;
  hasSold: boolean;
  soldAmount: number;
  claimedAt: string;
}

export function ClaimersView() {
  const [claimers, setClaimers] = useState<Claimer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [sellersCount, setSellersCount] = useState(0);

  useEffect(() => {
    const fetchClaimers = async () => {
      try {
        setIsLoading(true);
        const response = await fetch('/api/faucet/claimers');

        if (!response.ok) {
          throw new Error('Failed to fetch claimers');
        }

        const data = await response.json();
        setClaimers(data.claimers || []);
        setSellersCount(data.sellers || 0);
      } catch (err: any) {
        console.error('Error fetching claimers:', err);
        setError(err.message || 'Failed to load claimers');
      } finally {
        setIsLoading(false);
      }
    };

    fetchClaimers();
  }, []);

  return (
    <div className="flex items-center justify-center px-4 py-8">
      <div className="max-w-md w-full">
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-8 shadow-2xl">
          <h1 className="text-2xl font-black text-center mb-2">FAUCET CLAIMERS</h1>
          <p className="text-gray-400 text-center text-sm mb-6">
            Users who claimed from the faucet
          </p>

          {sellersCount > 0 && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
              <div className="flex items-center gap-2 text-red-400 text-sm font-bold">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                {sellersCount} Seller{sellersCount !== 1 ? 's' : ''} Detected
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="text-center py-8">
              <div className="text-gray-500 text-sm">Loading claimers...</div>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <div className="text-red-500 text-sm">{error}</div>
            </div>
          ) : claimers.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-gray-500 text-sm">No claimers yet</div>
            </div>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {claimers.map((claimer, index) => (
                <div
                  key={claimer.username || claimer.fid || index}
                  className={`p-4 rounded-lg border transition-colors ${
                    claimer.hasSold
                      ? 'bg-red-500/10 border-red-500/30 hover:bg-red-500/15'
                      : 'bg-white/5 border-white/5 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                        claimer.hasSold
                          ? 'bg-red-500/20 text-red-400'
                          : 'bg-electric-blue/20 text-electric-blue'
                      }`}>
                        {claimer.hasSold ? '💸' : index + 1}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <div className={`text-sm font-bold ${
                            claimer.hasSold ? 'text-red-400 line-through' : 'text-white'
                          }`}>
                            @{claimer.username}
                          </div>
                          {claimer.hasSold && (
                            <span className="text-[10px] bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded border border-red-500/30 uppercase animate-pulse">
                              JEETED
                            </span>
                          )}
                        </div>
                        {claimer.fid && (
                          <div className="text-xs text-gray-500">
                            FID: {claimer.fid}
                          </div>
                        )}
                        {claimer.hasSold && (
                          <div className="text-xs text-red-400/80 mt-1">
                            Sold {claimer.soldAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })} FATHOM
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-gray-500 text-right">
                      <div>{new Date(claimer.claimedAt).toLocaleDateString()}</div>
                      {!claimer.hasSold && (
                        <div className="text-green-400 mt-1">
                          Holding
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {claimers.length > 0 && (
            <div className="mt-6 pt-6 border-t border-white/10 text-center space-y-1">
              <div className="text-xs text-gray-400">
                Total: {claimers.length} claimer{claimers.length !== 1 ? 's' : ''}
              </div>
              {sellersCount > 0 && (
                <div className="text-xs text-red-400">
                  {sellersCount} seller{sellersCount !== 1 ? 's' : ''} detected
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
