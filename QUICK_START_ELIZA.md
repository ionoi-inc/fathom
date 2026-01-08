# ElizaOS Quick Start Guide

## TL;DR

We've integrated ElizaOS to replace Fathom's simulated dual-persona system with **true multi-agent competition**. The Architect and The Hunter are now separate agent instances with different confidence thresholds, position sizing, and decision-making logic.

---

## What's New

### Before (Simulated)
- One LLM with two different prompts
- Same decision logic, different tone
- No independent memory
- Hardcoded position sizing

### After (True Multi-Agent)
- Two separate AgentRuntimes
- Different confidence thresholds (70% vs 55%)
- Different position sizing (1.4x vs 2.2x)
- Independent memory systems
- Competing decisions on same signals

---

## Files Overview

### Services
- `backend/src/services/ElizaFarcasterService.ts` - Autonomous Farcaster bot

### Actions (Custom Logic)
- `backend/eliza-actions/generateSignal.ts` - Market signal generation
- `backend/eliza-actions/analyzeSentiment.ts` - Social sentiment analysis
- `backend/eliza-actions/evaluateCopyTrade.ts` - Copy trade decisions
- `backend/eliza-actions/executePaperTrade.ts` - Paper trade execution

### Characters
- `backend/characters/architect.character.json` - Conservative agent (70% threshold)
- `backend/characters/hunter.character.json` - Aggressive agent (55% threshold)

### Tests
- `backend/test-action-simple.ts` - Quick validation test ✅ WORKS
- `backend/test-eliza-farcaster.ts` - Farcaster integration test
- `backend/test-all-eliza-actions.ts` - Full integration test

---

## Quick Test

Run the simple validation test to see personality differences:

```bash
cd backend
npx tsx test-action-simple.ts
```

**Expected Output**: Architect rejects trades below 70%, Hunter accepts above 55%

---

## Deploy Farcaster Bot

### Step 1: Environment Variables

Ensure these are set in `backend/.env`:

```bash
NEYNAR_API_KEY=your_key_here
NEYNAR_SIGNER_UUID=your_signer_uuid
OPENAI_API_KEY=your_openai_key
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
SUPABASE_SECRET_KEY=your_supabase_secret
```

### Step 2: Initialize Service

```typescript
import { getArchitectFarcasterService } from './services/ElizaFarcasterService';

const service = getArchitectFarcasterService();
await service.initialize();
```

### Step 3: Start Autonomous Mode

```typescript
// WARNING: This will make the agent post autonomously!
await service.start();

// To stop:
await service.stop();
```

### Step 4: Manual Testing (Safer)

```typescript
// Generate a cast without posting autonomously
const cast = await service.generateAndPostCast('Market update context');
console.log(cast); // See what it would post
```

---

## Architecture Decisions

### Why Separate Actions Instead of One Big Service?

**Modularity**: Each action (signal, sentiment, copy trade) can be:
- Tested independently
- Reused across multiple agents
- Modified without affecting others
- Registered only when needed

### Why Two Character Files?

**Distinct Agents**: Architect and Hunter have fundamentally different:
- Risk profiles (70% vs 55% confidence)
- Position sizing (1.4x vs 2.2x)
- Language/tone (systematic vs aggressive)
- Topics (risk management vs momentum trading)

### Why Memory via Supabase?

**Persistence**: Agents remember:
- Previous signals generated
- Past sentiment analyses
- Copy trade decisions made
- Conversation context

This enables learning and consistency over time.

---

## Key Differences by Character

| Feature | The Architect | The Hunter |
|---------|---------------|------------|
| **Confidence Threshold** | 70% | 55% |
| **Position Sizing** | 1.4x base | 2.2x base |
| **Risk Tolerance** | No HIGH risk | Accepts HIGH risk |
| **Sentiment Interpretation** | Conservative (ignores hype) | Aggressive (chases momentum) |
| **Copy Trade** | Strict criteria | Relaxed criteria |
| **Paper Trade Risk Mgmt** | Stop loss -5%, Target +12% | No stop loss, Target +35% |
| **Language** | "Risk parameters validated" | "Strike now, fortune favors bold" |

---

## Integration with Existing Services

### Sentiment Analysis

**Old**:
```typescript
SentimentAnalysisService → Direct OpenAI call → Single sentiment score
```

**New**:
```typescript
ElizaOS Runtime → analyzeSentiment action → Character-specific interpretation
```

**Result**: Same social data produces different sentiments:
- Architect: "NEUTRAL - unsubstantiated hype"
- Hunter: "BULLISH - momentum building"

### Copy Trading

**Old**:
```typescript
CopyTradeOpportunityEngine → Hardcoded decision logic → Execute
```

**New**:
```typescript
Opportunity → Architect evaluates (70% threshold, no HIGH risk)
           → Hunter evaluates (55% threshold, accepts HIGH risk)
           → Different decisions on same opportunity
```

### Farcaster Bot

**Old**:
```typescript
FarcasterService.publishCast(manuallyComposedText)
```

**New**:
```typescript
ElizaFarcasterService → Character personality → Auto-generated cast
                      → Optional autonomous posting
```

---

## What's Mock vs Real

### Currently Mock (For Testing)
- Signal confidence scores (random 50-90%)
- Sentiment social signals (random mentions/trending)
- Copy trade opportunities (simulated wallet data)
- Token prices (hardcoded ETH=$3250, SOL=$125)

### Ready to Connect (4-6 hours work)
Replace mock data with:
- `FathomService.analyzeToken()` for real confidence scores
- `FarcasterService.fetchUserCasts()` for real sentiment data
- `CopyTradeOpportunityEngine.getTopOpportunities()` for real trades
- `FathomPriceService` for real token prices

### Already Real
- Character personality system
- Action validation and triggering
- Memory creation via Supabase
- Response formatting
- Decision logic (thresholds, position sizing)

---

## Common Tasks

### Add a New Action

1. Create `backend/eliza-actions/myAction.ts`:

```typescript
import { Action, HandlerCallback, IAgentRuntime, Memory, State } from '@ai16z/eliza';

export const myAction: Action = {
    name: 'MY_ACTION',
    description: 'What this action does',

    validate: async (runtime, message) => {
        // Return true if action should run
        return message.content.text?.includes('trigger word');
    },

    handler: async (runtime, message, state, options, callback) => {
        // Your logic here
        const isArchitect = runtime.character.name === 'The Architect';

        // Character-specific behavior
        if (isArchitect) {
            // Conservative logic
        } else {
            // Aggressive logic
        }

        if (callback) {
            callback({ text: 'Response', action: 'MY_ACTION' });
        }

        return true;
    },

    examples: [...]
};
```

2. Register with runtime:

```typescript
const runtime = new AgentRuntime({
    ...config,
    actions: [generateSignalAction, myAction] // Add here
});
```

### Modify Character Personality

Edit `backend/characters/architect.character.json`:

```json
{
  "topics": ["add new topic here"],
  "postExamples": ["Add example social post"],
  "adjectives": ["add personality trait"]
}
```

No code changes needed! Agent will automatically use new personality.

### Test Action Without Full Runtime

Use the simple test pattern:

```typescript
// Generate decision without runtime initialization
function testLogic(characterName: 'architect' | 'hunter') {
    const threshold = characterName === 'architect' ? 70 : 55;
    const mockConfidence = 65;

    if (mockConfidence >= threshold) {
        console.log(`${characterName}: BUY`);
    } else {
        console.log(`${characterName}: WATCH`);
    }
}

testLogic('architect'); // WATCH (65 < 70)
testLogic('hunter');    // BUY (65 >= 55)
```

---

## Deployment Checklist

### Pre-Deployment
- [ ] Environment variables configured
- [ ] Character files validated (JSON syntax)
- [ ] Simple test passes (`test-action-simple.ts`)
- [ ] Supabase connection working
- [ ] Neynar signer UUID approved

### Pilot Deployment (Farcaster)
- [ ] Initialize ElizaFarcasterService
- [ ] Test manual cast generation
- [ ] Monitor personality consistency
- [ ] Enable autonomous mode (optional)
- [ ] Monitor for 7 days
- [ ] Gather community feedback

### Full Deployment
- [ ] Farcaster pilot successful
- [ ] Connect real data sources (4-6 hours)
- [ ] Deploy sentiment analysis action
- [ ] Deploy copy trade evaluation
- [ ] Deploy paper trading
- [ ] Migrate Discord bot
- [ ] Replace PersonalityService
- [ ] Launch performance dashboard

---

## Troubleshooting

### "NEYNAR_SIGNER_UUID not found"
Add to `backend/.env`:
```bash
NEYNAR_SIGNER_UUID=your_uuid_from_neynar_dashboard
```

### "Character file not found"
Ensure files exist at:
- `backend/characters/architect.character.json`
- `backend/characters/hunter.character.json`

### "Zod dependency error" when running tests
Use the simple test (`test-action-simple.ts`) which avoids full runtime initialization.

### Agent making unexpected decisions
Check character file confidence thresholds and position sizing. Verify they match expected values:
- Architect: 70% threshold, 1.4x sizing
- Hunter: 55% threshold, 2.2x sizing

---

## Performance Metrics to Track

Once deployed, monitor:

1. **Personality Consistency**: % of responses matching character tone
2. **Decision Accuracy**: Architect vs Hunter win rates
3. **Response Latency**: Time to generate and post
4. **Memory Usage**: Supabase storage growth
5. **Community Engagement**: Likes, recasts, replies
6. **Error Rate**: Crashes, failed posts, API errors

**Target**: 95%+ personality consistency, <2s latency, 0 crashes/week

---

## Resources

- **ElizaOS Docs**: https://elizaos.github.io/eliza/
- **GitHub**: https://github.com/ai16z/eliza
- **Discord**: https://discord.gg/ai16z
- **Character Examples**: https://github.com/ai16z/characterfile
- **Full Analysis**: See `PLATFORM_STATUS_AND_ELIZA_INTEGRATION_PLAN.md`
- **PoC Results**: See `ELIZA_POC_RESULTS.md`

---

## Next Steps

1. **Review** this guide + comprehensive summary
2. **Decide** on Farcaster pilot deployment
3. **Deploy** Architect to Farcaster (autonomous or manual mode)
4. **Monitor** for 7 days
5. **Evaluate** results against success criteria
6. **Decide** GO/NO-GO for full migration

**Estimated time to first autonomous cast**: 30 minutes (if env vars ready)

---

*Quick Start Guide - January 7, 2026*
