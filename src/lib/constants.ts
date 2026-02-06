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

// NFT Configuration
export const NFT_CONTRACT_ADDRESS = '0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E'; // Fathom NFT Proxy (Base Mainnet)
export const TREASURY_WALLET_ADDRESS = '0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126'; // FATHM Agent EVM Address
export const NFT_MINT_PRICE = 2_000_000; // 2 Million FTHM (1M to treasury, 1M burned)

// Faucet Configuration
export const FAUCET_CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_FAUCET_CONTRACT_ADDRESS || ''; // FathomFaucet contract address (set via env variable)
export const DAILY_REWARD_FAUCET_ADDRESS = '0xb91BeBe046200676449f87219965158679A8AF94'; // FTH-only daily reward faucet
export const FAUCET_CLAIM_AMOUNT = 100_000; // 100K FATHOM tokens per claim
export const FAUCET_ETH_USD_VALUE = 0.02; // $0.02 USD worth of ETH per claim

// Achievement NFT Configuration
export const ACHIEVEMENT_NFT_ADDRESS = '0x826dC7e6Af5F99cA72fc50Ec3736CBC6039b015d'; // Fathom Abyss Pioneer NFT Proxy
export const CASE_CLOSED_NFT_ADDRESS = ''; // To be updated after deployment
export const CASE_CLOSED_METADATA_URL = 'ipfs://bafkreibh4prgrg32ehds5i4w3maul2z6jybyio5gkychjlforc7afktjo4/metadata.json'; // Placeholder
export const WEBSITE_URL = 'https://fathomtheabyss.xyz';

// Staking Configuration
export const FATHOM_STAKING_ADDRESS = process.env.NEXT_PUBLIC_STAKING_CONTRACT_ADDRESS || '0x933D048322066a8d3Bfce85cc23E03Bef3734f72';

// Wallet Addresses for Tracking
export const RETAKE_WALLET_ADDRESS = process.env.NEXT_PUBLIC_RETAKE_WALLET_ADDRESS || '0x407e95e25c5F8a8d9b5011505c259F640B3c5d89';
export const FATHOM_EVM_ADDRESS = process.env.NEXT_PUBLIC_FATHOM_EVM_ADDRESS || '0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126';
export const BURN_ADDRESS = '0x000000000000000000000000000000000000dEaD';
export const WETH_ADDRESS = '0x4200000000000000000000000000000000000006';

// Farcaster Referral
export const FARCASTER_REFERRAL_CODE = '98TW42'; // Farcaster referral code for rewards

// Backend API URL - use relative paths on client (Next.js proxies to backend)
// Server-side always uses localhost
// This allows the frontend to work whether viewed through ngrok or localhost
export const API_BASE_URL = typeof window === 'undefined'
  ? 'http://localhost:5101'  // Server-side: direct backend connection
  : '';  // Client-side: use relative paths (Next.js API routes will proxy)

// WebSocket URL - always use localhost (WebSocket connections are direct)
// Note: WebSockets through ngrok require ngrok to forward port 5101
export const WS_BASE_URL = typeof window === 'undefined'
  ? 'ws://localhost:5101'
  : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.hostname}:5101`;

