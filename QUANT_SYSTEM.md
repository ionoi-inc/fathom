# QuantMuse Trading System

## Overview
QuantMuse is the "Right Brain" analytical engine of Fathom. It was originally a TradFi stock analyzer, now adapted for Solana AMMs.

## Strategy: Momentum & Divergence
The core strategy currently implemented is **Momentum**.

### Logic
1.  **Volume Surge**: Looks for tokens where `Volume(24h) > Volume(7d_avg)`.
2.  **RSI (Relative Strength Index)**:
    -   **Overbought (>70)**: Potential sell signal (or "parabolic run" in crypto).
    -   **Oversold (<30)**: Potential buy signal (dip).
3.  **Liquidity Filter**: Only analyzes tokens with Liquidity > $50k to avoid rug pulls.

## Architecture
```python
# Pseudo-code flow
def run_agent():
    raw_data = fetch_solana_data() # Price, Vol, Liq
    df = CryptoAdapter.normalize(raw_data)
    
    signals = MomentumStrategy.analyze(df)
    top_picks = signals.filter(score > 80)
    
    cast = LLM.generate_thought(top_picks)
    Farcaster.post(cast)
```

## Future Expansions
-   **Mean Reversion**: Betting on prices returning to the moving average.
-   **Whale Watch**: Detecting large wallet movements (requires Helius Webhooks).
-   **Copy Trading**: Following specific profitable wallets (The Hunter's specialty).
