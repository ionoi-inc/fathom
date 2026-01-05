# Fathom Agent Job Cards

## 🌍 Polyglot Agent (Localization Team)
**Objective**: Ensure Fathom speaks 5 languages fluently across all interfaces.
**Context**: We support EN, FR, ES, ZH, IT.

### Job 1: Discord/Farcaster Bot Upgrade
-   **File**: `backend/src/services/DiscordService.ts`, `backend/src/services/FarcasterService.ts`
-   **Task**: Update `handleMessage` routines to instruct the `PersonalityService` to respect the user's language.
    -   *Logic*: Since we don't have a reliable `locale` from Discord, update the System Prompt in `PersonalityService` to include: "If the user speaks a different language, reply in that language."
    -   *Alternative*: Implement a simple language detector (heuristic) if LLM auto-detect fails.

### Job 2: Translation Sync
-   **File**: `src/messages/*.json`
-   **Task**: Ensure all new keys added during development are immediately propagated to all 5 JSON files. No "missing key" errors allowed.

---

## 🎨 Visual Agent (UI/UX Team)
**Objective**: Polish the "Star.fun" aesthetic to be production-ready.

### Job 1: Landing Page Animations
-   **File**: `src/app/[locale]/page.tsx`
-   **Task**: Implement complex GSAP scroll triggers for the "FATHOM" title.
-   **Constraint**: Must maintain >60fps. Use `will-change` properties.

### Job 2: Mobile Responsiveness
-   **File**: `src/components/layout/FloatingHeader.tsx`
-   **Task**: The current header might clip on mobile. Implement a collapsible hamburger menu for mobile view.

---

## 🔧 Backend Agent (Optimization Team)
**Objective**: Reduce RPC calls to absolute zero where possible.

### Job 1: Cache Hardening
-   **File**: `backend/src/services/CopyTrader.ts`
-   **Task**: Persist the `tokenCache` to disk (JSON file) so it survives server restarts. Currently it is in-memory only.

### Job 2: Trade Pipeline Safety
-   **File**: `backend/src/index.ts`
-   **Task**: Ensure the "Chat-to-Trade" pipeline properly handles errors when fetching quotes. Add retries for Helius/Jupiter API calls.

