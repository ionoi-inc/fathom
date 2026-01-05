/**
 * Fathom Token Configuration
 * Token deployed on Base network
 */

// Fathom token contract address on Base
export const FATHOM_TOKEN_ADDRESS = '0x945320509683cfc75190684a8d258e8711353b07';

// Base network configuration (for EVM Copy Trading)
export const BASE_CHAIN_ID = 8453;
export const BASE_RPC_URL = 'https://mainnet.base.org';
export const BASE_EXPLORER_URL = 'https://basescan.org';

// Solana network configuration (Backend Agent Usage Only)
export const SOLANA_RPC_URL = 'https://api.mainnet-beta.solana.com';
export const SOLANA_EXPLORER_URL = 'https://solscan.io';

// Token information
export const TOKEN_INFO = {
  address: FATHOM_TOKEN_ADDRESS,
  network: 'Base',
  explorerUrl: `${BASE_EXPLORER_URL}/token/${FATHOM_TOKEN_ADDRESS}`,
  ticker: 'FATHOM', // Token ticker/symbol
  platform: 'virtuals.io'
};

// Backend API URL - use relative paths on client (Next.js proxies to backend)
// Server-side always uses localhost
// This allows the frontend to work whether viewed through ngrok or localhost
export const API_BASE_URL = typeof window === 'undefined'
  ? 'http://localhost:3001'  // Server-side: direct backend connection
  : '';  // Client-side: use relative paths (Next.js API routes will proxy)

// WebSocket URL - always use localhost (WebSocket connections are direct)
// Note: WebSockets through ngrok require ngrok to forward port 3001
export const WS_BASE_URL = typeof window === 'undefined'
  ? 'ws://localhost:3001'
  : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.hostname}:3001`;

