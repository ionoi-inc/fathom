# Fathom System Documentation

## 1. The Brain Architecture
Fathom's "Brain" is a concept that unifies multiple AI services into a coherent decision-making engine.

### Flowchart: Brain Loop
```mermaid
graph TD
    User[User Input] -->|WebSocket/API| Backend[Node.js Backend]
    Backend -->|Analyze| PersonalityRouter{Personality Service}
    
    PersonalityRouter -->|Strategic/Planning| Architect[THE ARCHITECT]
    PersonalityRouter -->|Execution/Trade| Hunter[THE HUNTER]
    
    Architect -->|Logic/Health| Response
    Hunter -->|Trade/Snipe| Response
    
    Response -->|Stream| Frontend[Next.js Dashboard]
    Response -->|Action| Blockchain[Solana Chain]
```

## 2. Autonomous Agents

### Farcaster Bot (QuantMuse)
Located in `research/QuantMuse`, this python agent runs autonomously.
1.  **Data Ingestion**: Adapts Solana AMM data (`crypto_adapter.py`).
2.  **Analysis**: Runs `MomentumStrategy` to find high-volume/RSI-divergence tokens.
3.  **Synthesis**: Uses LLM to write a "Cypherpunk" style cast.
4.  **Broadcast**: Posts to Farcaster via Neynar.

### Discord Bot
Located in `backend/src/services/DiscordService.ts`.
-   **Concierge Mode**: Listens to general channels and answers questions.
-   **Moderation**: Auto-detects spam and timeouts users.
-   **Commands**: `!status`, `!verify`, `!purge`.

## 3. Frontend Data Strategy
To ensure "Slow and Low" RPC usage:
-   **Portfolio**: Fetches strictly **ONCE** per user session (on mount).
-   **Metadata**: Resolves token names using Jupiter's Strict List (cached in memory).
-   **Real-time**: Only uses WebSockets for "Brain State" (Thoughts/Actions), not for polling blockchain balances.

## 4. User Guide
-   **Connecting**: Use Phantom or Solflare. The app auto-detects your wallet.
-   **Portfolio**: Click "Portfolio" to see assets. Click "[REFRESH]" manually to update balances.
-   **Chat**: Toggle the switch (Mobile) or use the split view (Desktop) to talk to specific personas.
