# Fathom: General Overview & Roadmap

## 1. Project Vision
Fathom (Project AISOL) is an **Autonomous Dual-Persona Launch Controller**. It is not just a dashboard; it is a living system that thinks, plans (Archirect), and executes (Hunter).

### Core Pillars
1.  **Aesthetics**: Deep Space / Cyberpunk / "Void" UI. Premium feel, no generic components.
2.  **Autonomy**: Agents work while you sleep (Farcaster bots, Trading algos).
3.  **Efficiency**: "Slow and Low" RPC usage. We don't spam the chain; we strike with precision.
4.  **Multi-Chain (Future)**: Currently Solana-first, but architected for EVM expansion.

## 2. Current Architecture (Solana)
-   **Frontend**: Next.js 14 (React) + Tailwind + GSAP.
-   **Backend**: Node.js (Express) managing the "Brain" state.
-   **Quant Engine**: Python (`QuantMuse`) adaptation for analyzing AMM pools.
-   **Data**: Helius RPC (Solana) + Jupiter API (Metadata/Prices).

## 3. EVM Expansion Roadmap
To support Ethereum, Base, Arbitrum, and other EVM chains, we will build a modular "Chain Adapter" layer.

### Phase A: Infrastructure Readiness
-   [ ] **Wallet Support**: Integrate `wagmi` or `ConnectKit` alongside Solana Wallet Adapter.
-   [ ] **RPC Management**: Add support for Infura/Alchemy keys in `.env`.
-   [ ] **Address Handling**: Update DB schemas to support `0x` addresses (currently optimized for Base58).

### Phase B: Feature Parity
| Feature | Solana Implementation | EVM Target Implementation |
| :--- | :--- | :--- |
| **Portfolio** | `getParsedTokenAccountsByOwner` | `alchemy_getTokenBalances` or `ethers.js` multicast |
| **DEX Swap** | Jupiter API | 1inch API or Uniswap Universal Router |
| **Metadata** | Jupiter Token List | Coingecko / Token Lists (Uniswap) |
| **Quant Algo** | Volume/RSI on Raydium | Volume/RSI on Uniswap V3 (The Graph) |

### Phase C: The "Polyglot" Hunter
-   [ ] Update `The Hunter` persona to routing trades based on chain gas fees.
-   [ ] Implement "Bridge" suggestions (e.g., "Bridge SOL to Base to buy BRETT").

## 4. Current Modules Checklist (Multi-Chain Status)
-   [x] **Chat Interface**: Chain Agnostic (Ready).
-   [x] **Personality Engine**: Chain Agnostic (Ready).
-   [ ] **Portfolio Page**: **Solana Only**. (Needs `wagmi` hook).
-   [ ] **Farcaster Bot**: **Solana Aware**. (Needs to learn Base/Zora tickers).
-   [ ] **Copy Trader**: **Solana Only**. (Needs EVM Mempool listener).

## 5. Development Philosophy
> "If it looks basic, it failed."
We build for the "DeFi Power User" who appreciates speed, aesthetics, and data density.
