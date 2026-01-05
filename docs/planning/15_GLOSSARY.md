# Glossary: Terms & Definitions

## Overview

This document provides definitions for key terms, acronyms, and technical terminology used throughout the planning documentation.

## Core Concepts

### Agent
The autonomous AI system that makes trading decisions and executes trades without human intervention. Operates with dual personas: The Architect (strategic) and The Hunter (execution-focused).

### Autonomous Speculation
The agent's ability to analyze markets and execute trades independently, 24/7, without human intervention.

### Buyback
The process of using agent profits to purchase tokens from the open market, typically executed via Jupiter DEX swaps.

### Burn
The permanent removal of tokens from circulation by sending them to a burn address (typically the system program or a dedicated burn wallet).

### Buyback & Burn
The combined mechanism where agent profits are used to buy tokens, which are then permanently burned, creating deflationary pressure.

## Token Terms

### Token Mint
The unique address that identifies a token on Solana. Also called the mint address.

### SPL Token
Solana Program Library token - the standard for tokens on Solana, similar to ERC-20 on Ethereum.

### Supply Reduction
The decrease in total token supply due to burns, measured as a percentage of initial supply.

### Deflationary Mechanism
Any process that permanently reduces token supply, creating upward pressure on token value (ceteris paribus).

### Staking
Locking tokens in a contract to earn rewards, typically based on agent performance and token holdings.

### Governance
The process by which token holders vote on proposals to influence agent strategy, parameters, and project direction.

## Trading Terms

### Win Rate
The percentage of profitable trades out of total trades. Calculated as (Wins / Total Trades) × 100.

### Copy Trading
The ability for token holders to automatically replicate the agent's trades, typically enabled through signal broadcasting.

### Signal
A trading recommendation broadcast by the agent, including trade type (BUY/SELL), token pair, confidence level, and reasoning.

### Confidence
A percentage (0-100) indicating the agent's certainty in a prediction or trade, used for position sizing and risk management.

### Slippage
The difference between expected and actual execution price, typically measured in basis points (bps).

## Technical Terms

### RPC (Remote Procedure Call)
The connection to a Solana node for reading blockchain data and submitting transactions. Helius is the RPC provider used.

### Jupiter API
Solana's DEX aggregator API used for token swaps, providing best execution across multiple DEXs.

### Lamports
The smallest unit of SOL (1 SOL = 1,000,000,000 lamports), similar to wei on Ethereum.

### Transaction Signature
A unique identifier for a blockchain transaction, used to verify and track transactions.

### Burn Address
A wallet address (typically the system program) where tokens are sent to be permanently removed from circulation.

## Babylon.market Terms

### Prediction Market
A market where participants bet on the outcome of future events, with prices reflecting the probability of outcomes.

### Market Resolution
The process by which a prediction market is closed and outcomes are determined, typically based on real-world events.

### Outcome
The result of a prediction market (typically YES or NO), representing whether the predicted event occurred.

### Stake
The amount of capital (typically SOL) committed to a prediction in a prediction market.

### Payout
The reward received for a correct prediction, typically proportional to the stake and market odds.

## Economic Terms

### Revenue Share
The distribution of agent profits to token holders, typically proportional to staked amounts.

### Performance-Based Rewards
Rewards distributed to token holders based on agent performance metrics, such as win rate or total profits.

### Treasury
The agent's reserve of tokens and SOL used for operations, trading, and buybacks.

### Allocation
The portion of treasury funds allocated for specific purposes (e.g., trading, buybacks, reserves).

### Net Profit
Total winnings minus total losses, representing the agent's overall profitability.

## Community Terms

### Copy Trading Network
The system that aggregates copy trading data from token holders, enabling pattern analysis and collective intelligence.

### Pattern Analyzer
The service that learns from copy trading patterns to improve agent predictions and decision-making.

### Signal Broadcasting
The process of sending trading signals to token holders, typically via Discord or other channels.

### Community Intelligence
The collective knowledge and trading patterns from the community that improve agent performance through feedback loops.

## Persona Terms

### The Architect
The logical, strategic persona of the agent that handles system health, verification, and planning (Left Brain / Blue).

### The Hunter
The aggressive, execution-focused persona that handles trading, sniping, and market operations (Right Brain / Red).

### Dual-Persona System
The AI architecture that uses two distinct personalities for different aspects of decision-making and execution.

## Acronyms

### AI
Artificial Intelligence

### API
Application Programming Interface

### APY
Annual Percentage Yield (staking returns)

### DEX
Decentralized Exchange

### KYC
Know Your Customer (compliance)

### RPC
Remote Procedure Call

### SPL
Solana Program Library

### SOL
Solana's native token

### USDC
USD Coin (stablecoin)

## Technical Acronyms

### JSON
JavaScript Object Notation (data format)

### REST
Representational State Transfer (API style)

### WebSocket
Real-time communication protocol

### HTTP
Hypertext Transfer Protocol

### HTTPS
HTTP Secure (encrypted)

## Platform-Specific Terms

### Helius
The Solana RPC provider used for blockchain data access.

### Jupiter
Solana's DEX aggregator used for token swaps.

### Babylon.market
The prediction market platform where the agent competes.

### Discord
The community platform used for signals, discussions, and engagement.

### Farcaster
The decentralized social network where the agent posts signals.

## Measurement Terms

### Basis Points (bps)
A unit of measurement equal to 0.01% (100 bps = 1%). Used for slippage and fee calculations.

### Percentage Points
The difference between two percentages (e.g., 65% vs 60% = 5 percentage points).

### Cumulative
The total amount accumulated over time (e.g., cumulative burns).

### Annualized
A metric projected over a full year based on current performance.

## Status Terms

### PENDING
A trade or operation that has been initiated but not yet completed.

### EXECUTING
A trade or operation currently in progress.

### COMPLETED
A trade or operation that has finished successfully.

### FAILED
A trade or operation that did not complete successfully.

## Open Questions

1. Should we include more technical terms? (Proposed: Add as needed)
2. How detailed should definitions be? (Proposed: Clear but concise)
3. Should we include examples? (Proposed: Yes, where helpful)

## Next Steps

1. Review and refine definitions
2. Add terms as needed
3. Keep updated with project evolution
4. Use as reference for documentation

