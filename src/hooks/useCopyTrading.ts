import { API_BASE_URL } from '@/lib/constants';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { useCallback, useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';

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
    const fetchingRef = useRef<Set<string>>(new Set()); // Track ongoing fetches to prevent duplicates

    // Fetch wallets for a user from Neynar
    const fetchWalletsForUser = useCallback(async (username: string): Promise<DiscoveredWallet[]> => {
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
        } finally {
            fetchingRef.current.delete(username);
        }
        return [];
    }, []);

    // Load targets from Supabase (primary) or localStorage (fallback)
    useEffect(() => {
        const loadTargets = async () => {
            let loadedTargets: CopyTarget[] = [];

            // Try Supabase first if configured
            if (isSupabaseConfigured()) {
                try {
                    const supabase = getSupabaseClient();
                    const { data, error } = await supabase
                        .from('copy_trading_targets')
                        .select('*')
                        .not('username', 'is', null)
                        .order('created_at', { ascending: false });

                    if (error) {
                        console.error('🌊 Failed to load targets from Supabase:', error);
                    } else if (data && data.length > 0) {
                        console.log(`🌊 Loaded ${data.length} targets from Supabase`);
                        loadedTargets = data.map((target: {
                            id?: string;
                            username: string;
                            label?: string;
                            active?: boolean;
                            created_at?: string;
                            pfp_url?: string;
                            max_allocation?: number;
                        }) => ({
                            id: target.id || uuidv4(),
                            username: target.username,
                            label: target.label || target.username,
                            active: target.active !== false,
                            createdAt: target.created_at ? new Date(target.created_at).getTime() : Date.now(),
                            pfpUrl: target.pfp_url,
                            maxAllocation: target.max_allocation ? Number(target.max_allocation) : undefined
                        }));
                    }
                } catch (e) {
                    console.error('🌊 Supabase load error:', e);
                }
            }

            // Fallback to localStorage if Supabase didn't return anything
            if (loadedTargets.length === 0) {
                const stored = localStorage.getItem(STORAGE_KEY);
                if (stored) {
                    try {
                        const parsed = JSON.parse(stored);
                        // Handle migration from old format (wallets) to new format (users)
                        if (parsed.length > 0 && parsed[0].address) {
                            // Old format - convert to new format
                            const userMap = new Map<string, CopyTarget>();
                            parsed.forEach((old: { label?: string; address: string; active?: boolean; createdAt?: number; pfpUrl?: string; maxAllocation?: number }) => {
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
                            loadedTargets = Array.from(userMap.values());
                        } else {
                            loadedTargets = parsed;
                        }
                        console.log(`🌊 Loaded ${loadedTargets.length} targets from localStorage (fallback)`);
                    } catch (e) {
                        console.error("Failed to parse copy targets from localStorage", e);
                    }
                }
            }

            setTargets(loadedTargets);
            setIsLoading(false);
        };

        loadTargets();
    }, []);

    // Save to Supabase and localStorage whenever targets change
    useEffect(() => {
        if (isLoading) return;

        // Save to localStorage (always, as backup)
        localStorage.setItem(STORAGE_KEY, JSON.stringify(targets));

        // Save to Supabase if configured
        if (isSupabaseConfigured() && targets.length > 0) {
            const supabase = getSupabaseClient();
            // Batch upsert all targets
            const records = targets.map(target => ({
                username: target.username,
                label: target.label,
                active: target.active,
                pfp_url: target.pfpUrl,
                max_allocation: target.maxAllocation,
                updated_at: new Date().toISOString()
            }));

            (async () => {
                try {
                    const { error } = await supabase
                        .from('copy_trading_targets')
                        .upsert(records, { onConflict: 'username', ignoreDuplicates: false });

                    if (error) {
                        console.error('🌊 Failed to save targets to Supabase:', error);
                    } else {
                        console.debug(`🌊 Saved ${targets.length} targets to Supabase`);
                    }
                } catch (e) {
                    console.error('🌊 Supabase save error:', e);
                }
            })();
        }
    }, [targets, isLoading]);

    // TEMPORARILY DISABLED: Auto-fetching wallets to prevent infinite loops
    // TODO: Fix wallet fetching to only run once, or move to Supabase
    // useEffect(() => {
    //     if (isLoading) return;
    //     // ... wallet fetching code disabled
    // }, [targets, isLoading, fetchWalletsForUser]);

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
        const trimmedUsername = username.trim();

        // Check if user already exists
        setTargets(prev => {
            const exists = prev.find(t => t.username.toLowerCase() === trimmedUsername.toLowerCase());
            if (exists) {
                console.log(`User ${trimmedUsername} already exists`);
                return prev;
            }

            const newTarget: CopyTarget = {
                id: uuidv4(),
                username: trimmedUsername,
                label: label || trimmedUsername,
                maxAllocation,
                active: true,
                createdAt: Date.now(),
                pfpUrl
            };

            return [newTarget, ...prev];
        });

        // Save to Supabase immediately
        if (isSupabaseConfigured()) {
            try {
                const supabase = getSupabaseClient();
                await supabase
                    .from('copy_trading_targets')
                    .upsert({
                        username: trimmedUsername,
                        label: label || trimmedUsername,
                        active: true,
                        pfp_url: pfpUrl,
                        max_allocation: maxAllocation,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'username' });
                console.log(`🌊 Added ${trimmedUsername} to Supabase`);
            } catch (e) {
                console.error('🌊 Failed to add target to Supabase:', e);
            }
        }

        // Fetch wallets for the new user
        const wallets = await fetchWalletsForUser(trimmedUsername);
        if (wallets.length > 0) {
            setWalletCache(prev => ({
                ...prev,
                [trimmedUsername]: wallets
            }));
        }

            // No backend sync needed - everything is in Supabase now
    };

    const removeTarget = async (id: string) => {
        let targetToRemove: CopyTarget | undefined;

        setTargets(prev => {
            targetToRemove = prev.find(t => t.id === id);
            if (!targetToRemove) return prev;

            // Remove from wallet cache
            setWalletCache(prevCache => {
                const newCache = { ...prevCache };
                delete newCache[targetToRemove!.username];
                return newCache;
            });

            return prev.filter(t => t.id !== id);
        });

        if (targetToRemove) {
            // Remove from Supabase
            if (isSupabaseConfigured()) {
                try {
                    const supabase = getSupabaseClient();
                    await supabase
                        .from('copy_trading_targets')
                        .delete()
                        .eq('username', targetToRemove.username);
                    console.log(`🌊 Removed ${targetToRemove.username} from Supabase`);
                } catch (e) {
                    console.error('🌊 Failed to remove target from Supabase:', e);
                }
            }

            // No backend sync needed - everything is in Supabase now
        }
    };

    const toggleTarget = async (id: string) => {
        let targetToUpdate: CopyTarget | undefined;

        setTargets(prev => {
            const updated = prev.map(t => {
                if (t.id === id) {
                    targetToUpdate = { ...t, active: !t.active };
                    return targetToUpdate;
                }
                return t;
            });
            return updated;
        });

        // Update in Supabase
        if (targetToUpdate && isSupabaseConfigured()) {
            try {
                const supabase = getSupabaseClient();
                await supabase
                    .from('copy_trading_targets')
                    .update({ active: targetToUpdate.active, updated_at: new Date().toISOString() })
                    .eq('username', targetToUpdate.username);
                console.log(`🌊 Updated ${targetToUpdate.username} active status in Supabase: ${targetToUpdate.active}`);
            } catch (e) {
                console.error('🌊 Failed to update target in Supabase:', e);
            }
        }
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
