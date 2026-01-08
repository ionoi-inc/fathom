import { NextResponse } from 'next/server';

// Backend URL (never derive from Next.js dev server port)
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5101';

// Simple in-memory cache to avoid hammering the backend/status endpoint
let cachedResponse: any | null = null;
let cachedAt = 0;
let inFlight: Promise<any> | null = null;
const CACHE_TTL_MS = 300_000; // 5 minutes - match polling interval
const ERROR_CACHE_TTL_MS = 60_000; // 1 minute cache on errors to prevent hammering

export async function GET() {
    // If cached and fresh, return immediately
    if (cachedResponse && Date.now() - cachedAt < CACHE_TTL_MS) {
        return NextResponse.json(cachedResponse);
    }

    // If a request is already in flight, await it and return the result
    if (inFlight) {
        try {
            const data = await inFlight;
            return NextResponse.json(data);
        } catch {
            // fall through to return a safe placeholder
        }
    }

    // Kick off a new request with a reasonable timeout
    inFlight = (async () => {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout (backend takes ~1.5s)
            const response = await fetch(`${BACKEND_URL}/api/system/status`, {
                cache: 'no-store',
                signal: controller.signal,
            });
            clearTimeout(timeoutId);

            if (!response.ok) {
                // Treat as unknown but cache briefly to prevent hammering
                const fallback = {
                    status: 'unknown',
                    services: [],
                    message: 'Backend status endpoint returned error',
                    online: false
                };
                cachedResponse = fallback;
                cachedAt = Date.now();
                return fallback;
            }

            const data = await response.json();
            cachedResponse = data;
            cachedAt = Date.now();
            return data;
        } catch (error: any) {
            // On timeout/error, cache a fallback to prevent immediate retry
            const fallback = {
                status: 'backend_unavailable',
                services: [],
                message: 'Backend not reachable',
                online: false,
                error: 'connection_failed'
            };
            cachedResponse = fallback;
            cachedAt = Date.now() - (CACHE_TTL_MS - ERROR_CACHE_TTL_MS); // Cache for 1 minute on error
            return fallback;
        } finally {
            inFlight = null;
        }
    })();

    try {
        const data = await inFlight;
        return NextResponse.json(data);
    } catch (error: any) {
        // Return a cached (even if stale) or a safe placeholder without erroring
        const fallback = cachedResponse ?? {
            status: 'backend_unavailable',
            services: [],
            message: 'Backend not reachable or status endpoint not implemented',
            online: false,
            error: 'connection_failed'
        };
        // Cache the fallback to prevent immediate retry
        if (!cachedResponse) {
            cachedResponse = fallback;
            cachedAt = Date.now() - (CACHE_TTL_MS - ERROR_CACHE_TTL_MS); // Cache for 1 minute
        }
        return NextResponse.json(fallback);
    }
}
