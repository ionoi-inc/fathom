# Fathom Architecture Guide

> [!NOTE]
> **Aesthetic Goal**: "Star.fun" / Cyberpunk / Sci-Fi Dashboard.
> **Core Philosophy**: Autonomous, Premium, "Living" UI.

## 1. High-Level Overview
Fathom (Project AISOL) is a **Dual-Persona Autonomous Launch Controller**. It combines a sleek Next.js dashboard with a powerful Node.js/Python backend swarm.

### The Stack
-   **Frontend**: Next.js 14, TailwindCSS, GSAP (Animations), WebSockets (Real-time).
-   **Backend**: Node.js (Express), Discord.js, Farcaster (Neynar), Python (QuantMuse).
-   **AI Core**: OpenAI + DeepSeek + Gemini (routed via `PersonalityService`).
-   **Blockchain**: Solana (Helius RPC, Jupiter API).

## 2. Key Systems

### A. The Brain (Dual Persona)
The system operates with two distinct personalities, managed by `PersonalityService.ts`.
1.  **THE ARCHITECT**: Logical, calm, strategic. Handles system health, verifying inputs, and planning. (Left Brain / Blue).
2.  **THE HUNTER**: Aggressive, execution-focused. Handles trading, snipping, and market attacks. (Right Brain / Red).

### B. Autonomous Agent Swarm
-   **Discord Bot**: Concierge & Moderation. Supports `!status`, `!verify`.
-   **Farcaster Agent**: Python-based (`QuantMuse`). Scans markets (Momentum Strategy) and posts "Cypherpunk" signals.
-   **Browser Agent**: Used for verifying UI state (part of the dev loop).

### C. Data Pipeline
-   **Portfolio**: `usePortfolio.ts` fetches on-chain data via Helius RPC. Optimized for "One-Shot" fetching to save RPC credits. Checks `https://token.jup.ag/strict` for metadata.
-   **Brain Socket**: `useBrainSocket.ts` connects to `ws://localhost:3001` to steam "Thoughts" and "Actions" from the backend to the UI visualizer.

### D. Token Ecosystem (Babylon Token)
The system includes a Solana token that funds the agent and enables collective intelligence:
-   **Agent Treasury** (`AgentTreasury.ts`): Manages agent funding, performance tracking, and reward distribution
-   **Signal Service** (`AgentSignalService.ts`): Broadcasts agent trading signals to token holders
-   **Copy Trading Network** (`CopyTradingNetwork.ts`): Aggregates copy trading data from token holders
-   **Pattern Analyzer** (`PatternAnalyzer.ts`): Learns from copy trading patterns to improve agent performance
-   **Babylon Integration** (`BabylonIntegration.ts`): Connects agent to Babylon.market prediction markets
-   **Token Components**: Staking, governance, and performance dashboards in `src/components/token/`

## 3. Directory Structure
```
AISOL/
├── src/                    # Frontend (Next.js)
│   ├── app/[locale]/       # Routes (Internationalized)
│   ├── components/         # React Components (UI)
│   │   └── token/          # Token components (Staking, Governance, Performance)
│   ├── hooks/              # Custom Hooks (usePortfolio, useBrainData, useTokenBalance, useStaking)
│   └── messages/           # Translations (en.json, etc.)
├── backend/                # Backend (Node.js)
│   ├── src/services/       # Core Logic (Personality, Discord, Farcaster, Token Services)
│   │   ├── AgentTreasury.ts
│   │   ├── AgentSignalService.ts
│   │   ├── CopyTradingNetwork.ts
│   │   ├── PatternAnalyzer.ts
│   │   └── BabylonIntegration.ts
│   └── .env                # Backend Secrets
├── contracts/              # Solana Smart Contracts
│   └── babylon-token/      # Token, Governance, Staking, Treasury programs
├── docs/                   # Documentation
│   ├── TOKENOMICS.md       # Token economics and distribution
│   └── BABYLON_INTEGRATION.md  # Babylon.market integration guide
└── research/               # Python Agents (QuantMuse)
```

## 4. Token Integration Flow

The token ecosystem creates a feedback loop between the agent and community:

1. **Agent Analysis**: Agent analyzes Babylon.market markets using `AnalysisService` and `PersonalityService`
2. **Pattern Learning**: `PatternAnalyzer` learns from historical copy trading patterns
3. **Prediction Generation**: Agent generates predictions with insights from patterns
4. **Signal Broadcasting**: `AgentSignalService` broadcasts signals to token holders
5. **Copy Trading**: Token holders copy trade via `CopyTradingNetwork`
6. **Data Aggregation**: Copy trading data feeds back into `PatternAnalyzer`
7. **Performance Loop**: Agent performance improves → Token value increases → More funding → Better agent

## 5. Design Guidelines for UI Agent
-   **Vibe**: Deep Space, Neon Accents, Glassmorphism, "Void Black" backgrounds.
-   **Typography**: Monospace for data (`font-mono`), Sans-serif for headers (`Geist`).
-   **Motion**: Always use smooth transitions. Elements should "fade in" or "pulse" rather than appearing abruptly.
