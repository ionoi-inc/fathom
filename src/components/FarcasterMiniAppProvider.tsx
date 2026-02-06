'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';

/**
 * Mini App context structure from Farcaster SDK.
 */
interface MiniAppContext {
  user?: {
    fid: number;
    username: string;
  };
}

/**
 * Farcaster Mini App context type for provider.
 */
interface FarcasterMiniAppContextType {
  isMiniApp: boolean;
  isLoading: boolean;
  error?: string;
  fid?: number;
  username?: string;
  context: MiniAppContext | null;
}

const FarcasterMiniAppContext = createContext<FarcasterMiniAppContextType | null>(null);

/**
 * Hook to access Farcaster Mini App context.
 *
 * Must be used within FarcasterMiniAppProvider. Returns Mini App
 * state including detection and user info.
 *
 * @returns Farcaster Mini App context
 * @throws Error if used outside FarcasterMiniAppProvider
 */
export function useFarcasterMiniApp() {
  const context = useContext(FarcasterMiniAppContext);
  if (!context) {
    throw new Error(
      'useFarcasterMiniApp must be used within FarcasterMiniAppProvider'
    );
  }
  return context;
}

/**
 * Farcaster Mini App provider component for Mini App integration.
 *
 * Detects Farcaster Mini App context, initializes SDK, and calls ready().
 * Works in both Mini App and standalone browser modes.
 *
 * Features:
 * - Mini App detection
 * - SDK initialization (ready())
 * - Context provider
 *
 * @param props - FarcasterMiniAppProvider component props
 * @returns Farcaster Mini App provider element
 */
export function FarcasterMiniAppProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  console.log('[FarcasterMiniAppProvider] Component mounting');
  const [isMiniApp, setIsMiniApp] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [fid, setFid] = useState<number>();
  const [username, setUsername] = useState<string>();
  const [miniAppContext, setMiniAppContext] = useState<MiniAppContext | null>(
    null
  );
  const hasCalledReady = useRef(false);

  // Detect Mini App context and call sdk.actions.ready()
  useEffect(() => {
    if (typeof window === 'undefined') {
      setIsLoading(false);
      return;
    }

    const initializeMiniApp = async () => {
      console.log('[FarcasterMiniAppProvider] Starting initialization');

      // Dynamically import SDK to avoid bundling it in main chunk
      let sdk;
      try {
        const sdkModule = await import('@farcaster/miniapp-sdk');
        sdk = sdkModule.sdk;
      } catch (importErr) {
        console.error('[FarcasterMiniAppProvider] Failed to import SDK:', importErr);
        setIsLoading(false);
        return;
      }

      // ALWAYS call ready() IMMEDIATELY to hide splash screen
      // This is critical for the page to render - do NOT delay this call
      if (!hasCalledReady.current) {
        hasCalledReady.current = true;
        try {
          console.log('[FarcasterMiniAppProvider] Calling sdk.actions.ready() immediately...');
          // Call ready() immediately, not in setTimeout - the SDK expects it ASAP
          await sdk.actions.ready();
          console.log('[FarcasterMiniAppProvider] sdk.actions.ready() completed');
        } catch (err) {
          console.error('[FarcasterMiniAppProvider] Failed to call sdk.actions.ready():', err);
          // Don't set error here - ready() can fail in standalone mode, that's OK
          // But still set loading to false so page can render
          setIsLoading(false);
        }
      }

      try {
        console.log('[FarcasterMiniAppProvider] Awaiting sdk.context...');
        const context = await sdk.context;
        console.log('[FarcasterMiniAppProvider] Got context:', !!context);

        if (context) {
          setIsMiniApp(true);
          setMiniAppContext(context as MiniAppContext);

          if (context.user) {
            setFid(context.user.fid);
            setUsername(context.user.username);
          }
        }
      } catch (err) {
        console.error('[FarcasterMiniAppProvider] Failed to get context:', err);
        // Context can fail in standalone mode - that's OK, page should still render
      } finally {
        setIsLoading(false);
        console.log('[FarcasterMiniAppProvider] Initialization complete');
      }
    };

    initializeMiniApp();
  }, []);

  const value: FarcasterMiniAppContextType = {
    isMiniApp,
    isLoading,
    error,
    fid,
    username,
    context: miniAppContext,
  };

  return (
    <FarcasterMiniAppContext.Provider value={value}>
      {children}
    </FarcasterMiniAppContext.Provider>
  );
}

