import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { API_BASE_URL } from '@/lib/constants';

export interface CopyTarget {
    id: string;
    username: string; // Username or FID (the primary identifier)
    label: string; // Display name
    active: boolean;
    createdAt: number;
    pfpUrl?: string; // Optional PFP URL
    maxAllocation?: number; // Optional global max allocation for this user
}

export interface DiscoveredWallet {
    address: string;
    chain: 'SOL' | 'BASE';
    hidden?: boolean; // Can hide individual wallets, but not delete them
}

const STORAGE_KEY = 'fathom_copy_targets';

export function useCopyTrading() {
    const [targets, setTargets] = useState<CopyTarget[]>([]);
    const [walletCache, setWalletCache] = useState<Record<string, DiscoveredWallet[]>>({}); // username -> wallets
    const [isLoading, setIsLoading] = useState(true);

    // Fetch wallets for a user from Neynar
    const fetchWalletsForUser = async (username: string): Promise<DiscoveredWallet[]> => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/fathom/lookup?q=${username}`);
            if (res.ok) {
                const userData = await res.json();
                const wallets: DiscoveredWallet[] = [];

                // Add custody address if present
                if (userData.custody_address) {
                    const isEVM = userData.custody_address.startsWith('0x') && userData.custody_address.length === 42;
                    wallets.push({
                        address: userData.custody_address,
                        chain: isEVM ? 'BASE' : 'SOL',
                        hidden: false
                    });
                }

                // Add verified addresses
                userData.verifications?.forEach((v: string) => {
                    const isEVM = v.startsWith('0x') && v.length === 42;
                    const isSolana = !v.startsWith('0x') && v.length >= 32 && v.length <= 44 && /^[A-Za-z0-9]+$/.test(v);
                    const chain: 'SOL' | 'BASE' = isEVM ? 'BASE' : (isSolana ? 'SOL' : 'BASE');

                    wallets.push({
                        address: v,
                        chain,
                        hidden: false
                    });
                });

                return wallets;
            }
        } catch (e) {
            console.error(`Failed to fetch wallets for ${username}:`, e);
        }
        return [];
    };

    // Load from local storage on mount
    useEffect(() => {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                // Handle migration from old format (wallets) to new format (users)
                if (parsed.length > 0 && parsed[0].address) {
                    // Old format - convert to new format
                    const userMap = new Map<string, CopyTarget>();
                    parsed.forEach((old: any) => {
                        const username = old.label || old.address;
                        if (!userMap.has(username)) {
                            userMap.set(username, {
                                id: uuidv4(),
                                username,
                                label: username,
                                active: old.active !== false,
                                createdAt: old.createdAt || Date.now(),
                                pfpUrl: old.pfpUrl,
                                maxAllocation: old.maxAllocation
                            });
                        }
                    });
                    setTargets(Array.from(userMap.values()));
                } else {
                    setTargets(parsed);
                }
            } catch (e) {
                console.error("Failed to parse copy targets", e);
            }
        }
        setIsLoading(false);

        // SYNC WITH BACKEND (Self-Healing)
        const syncBackend = async () => {
            try {
                const url = `${API_BASE_URL}/api/fathom/targets`;
                console.log('🌊 Fetching targets from:', url);
                const res = await fetch(url);

                if (!res.ok) {
                    const text = await res.text();
                    console.error(`🌊 Backend sync failed: ${res.status} ${res.statusText}`, text.substring(0, 200));
                    return;
                }

                const data = await res.json();
                const backendTargets: string[] = data.targets || [];

                if (backendTargets.length > 0) {
                    console.log("🌊 Backend reports targets:", backendTargets);

                    // Add any missing users from backend
                    setTargets(prev => {
                        const existingUsernames = new Set(prev.map(t => t.username));
                        const newTargets: CopyTarget[] = [];

                        for (const username of backendTargets) {
                            if (!existingUsernames.has(username)) {
                                newTargets.push({
                                    id: uuidv4(),
                                    username,
                                    label: username,
                                    active: true,
                                    createdAt: Date.now()
                                });
                            }
                        }

                        if (newTargets.length > 0) {
                            console.log(`🌊 Adding ${newTargets.length} new users from backend`);
                            return [...prev, ...newTargets];
                        }
                        return prev;
                    });

                    // Fetch wallets for all backend targets
                    for (const username of backendTargets) {
                        const wallets = await fetchWalletsForUser(username);
                        if (wallets.length > 0) {
                            setWalletCache(prev => ({
                                ...prev,
                                [username]: wallets
                            }));
                        }
                    }
                }
            } catch (e) {
                const error = e as Error;
                console.error("🌊 Backend sync failed (backend might be offline)", e);
                console.error("🌊 Error details:", error.message, "URL was:", `${API_BASE_URL}/api/fathom/targets`);
            }
        };

        syncBackend();
    }, []);

    // Save to local storage whenever targets change
    useEffect(() => {
        if (!isLoading) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(targets));
        }
    }, [targets, isLoading]);

    // Fetch wallets for all targets on mount and when targets change
    useEffect(() => {
        if (isLoading) return;

        const fetchAllWallets = async () => {
            for (const target of targets) {
                if (!walletCache[target.username]) {
                    const wallets = await fetchWalletsForUser(target.username);
                    if (wallets.length > 0) {
                        setWalletCache(prev => ({
                            ...prev,
                            [target.username]: wallets
                        }));
                    }
                }
            }
        };

        fetchAllWallets();
    }, [targets, isLoading]);

    const lookupUser = async (query: string) => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/fathom/lookup?q=${query}`);
            if (res.ok) {
                return await res.json();
            }
            return null;
        } catch (e) {
            console.error("Lookup failed", e);
            return null;
        }
    };

    const addTarget = async (username: string, label?: string, maxAllocation?: number, pfpUrl?: string) => {
        // Check if user already exists
        setTargets(prev => {
            const exists = prev.find(t => t.username.toLowerCase() === username.toLowerCase());
            if (exists) {
                console.log(`User ${username} already exists`);
                return prev;
            }

            const newTarget: CopyTarget = {
                id: uuidv4(),
                username: username.trim(),
                label: label || username.trim(),
                maxAllocation,
                active: true,
                createdAt: Date.now(),
                pfpUrl
            };

            return [newTarget, ...prev];
        });

        // Fetch wallets for the new user
        const wallets = await fetchWalletsForUser(username);
        if (wallets.length > 0) {
            setWalletCache(prev => ({
                ...prev,
                [username]: wallets
            }));
        }

        // Also add to backend
        try {
            await fetch(`${API_BASE_URL}/api/fathom/targets`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ target: username })
            });
        } catch (e) {
            console.error("Failed to add target to backend:", e);
        }
    };

    const removeTarget = (id: string) => {
        setTargets(prev => {
            const target = prev.find(t => t.id === id);
            if (!target) return prev;

            // Remove from wallet cache
            setWalletCache(prevCache => {
                const newCache = { ...prevCache };
                delete newCache[target.username];
                return newCache;
            });

            // Remove from backend
            fetch(`${API_BASE_URL}/api/fathom/targets`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ target: target.username })
            }).catch(e => console.error("Failed to remove target from backend:", e));

            return prev.filter(t => t.id !== id);
        });
    };

    const toggleTarget = (id: string) => {
        setTargets(prev => prev.map(t =>
            t.id === id ? { ...t, active: !t.active } : t
        ));
    };

    const toggleWalletVisibility = (username: string, address: string) => {
        setWalletCache(prev => {
            const wallets = prev[username] || [];
            return {
                ...prev,
                [username]: wallets.map(w =>
                    w.address === address ? { ...w, hidden: !w.hidden } : w
                )
            };
        });
    };

    const resetStrategies = () => {
        localStorage.removeItem(STORAGE_KEY);
        setTargets([]);
        setWalletCache({});
        setIsLoading(true);
        window.location.reload();
    };

    return {
        targets,
        walletCache,
        isLoading,
        lookupUser,
        addTarget,
        removeTarget,
        toggleTarget,
        toggleWalletVisibility,
        fetchWalletsForUser,
        resetStrategies
    };
}
