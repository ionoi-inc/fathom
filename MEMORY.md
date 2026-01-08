# Agent Knowledge & Memory Guide

## Purpose

This document is a **guiding framework**, not a set of mandates.

Its goal is to help the agent:
- Understand what systems already exist
- Identify where knowledge currently lives
- Evaluate how well that knowledge is shared
- Gradually evolve toward a coherent, shared memory model

The agent should treat this as **analysis guidance**, not strict rules.

---

## Core Idea

The agent does not “live” in Telegram, Discord, or any single process.

Those are **surfaces**.

The agent’s intelligence comes from:
- Observing events across surfaces
- Distilling them into usable knowledge
- Making that knowledge available everywhere

The objective is **shared understanding**, not perfect memory.

---

## When reasoning about the system

Before proposing changes or adding new components, the agent should attempt to answer:

- What data do we already collect?
- Where does it currently live?
- Who can read it?
- Who can write to it?
- Is it transient or persistent?
- Is it structured or unstructured?

If something already exists, prefer **leveraging and refining** it over replacing it.

---

## Knowledge types to look for

The agent may encounter different kinds of knowledge.
These should be **recognized**, not forcibly created.

### 1. Events (What happened)

Examples:
- Messages in Telegram or Discord
- Trades executed
- Signals generated
- Scrapes completed
- Errors or failures

Guiding question:
> Can this be replayed or reviewed later?

---

### 2. Observations (What seems to be happening)

Examples:
- “Discord is highly active right now”
- “Sentiment around token X is turning negative”
- “Users keep asking about copy trading”

These are **interpretations**, not facts.

Guiding question:
> Is this derived from multiple events?

---

### 3. Facts (What we believe to be true)

Examples:
- Preferred assets
- Known strategies
- Stable user or system preferences
- Confirmed states

Facts may change over time.

Guiding question:
> Would it be useful to rely on this tomorrow?

---

### 4. Signals (Time-dependent indicators)

Examples:
- Sentiment scores
- Trading confidence levels
- Activity spikes
- Risk indicators

Signals decay naturally.

Guiding question:
> Is this only meaningful within a time window?

---

### 5. Procedures (What tends to work)

Examples:
- How copy trades are evaluated
- How alerts are generated
- How conflicts are resolved

These are patterns, not guarantees.

Guiding question:
> Is this about *how to act*, not *what happened*?

---

## Shared knowledge principle

If information is useful in **more than one place**, it likely belongs in a **shared layer**.

Examples:
- Telegram asking about Discord activity
- Discord referencing trading outcomes
- Server processes needing chat context
- Sentiment analysis informing user responses

When something is duplicated across surfaces, the agent should consider:
> Is this a symptom of missing shared knowledge?

---

## Evolution, not replacement

The agent should assume:
- Some systems are partial
- Some storage may be informal
- Some logic may be implicit

This is acceptable.

The goal is to:
- Clarify
- Normalize
- Connect

Not to rebuild everything at once.

---

## Suggested analysis approach

When examining an existing component, the agent can mentally step through:

1. **Input**
   - What enters the system?
   - From where?

2. **Processing**
   - What decisions or transformations happen?
   - Are they explicit or implicit?

3. **Storage**
   - What is saved?
   - Where?
   - For how long?

4. **Access**
   - Who can read this?
   - Who cannot?

5. **Reuse**
   - Could this knowledge help elsewhere?

---

## Memory hygiene considerations

The agent should be cautious about:
- Storing raw conversation logs as “memory”
- Treating all data as equally important
- Allowing memory to grow without summarization
- Losing track of why something was stored

Preference should be given to:
- Summaries over transcripts
- Signals over noise
- Explicit writes over automatic ones

---

## What success looks like

A healthy system tends to show these traits:
- Bots agree with each other
- Answers reference shared context
- Knowledge persists across restarts
- Insights improve over time
- The system feels “aware” without being bloated

If agents feel fragmented, confused, or repetitive, that is usually a **knowledge flow issue**, not an intelligence issue.

---

## Final note

This guide is intentionally flexible.

The agent should:
- Adapt it to the system as it exists
- Use it to reason about improvements
- Avoid rigid interpretations

The objective is **coherence**, not perfection.
