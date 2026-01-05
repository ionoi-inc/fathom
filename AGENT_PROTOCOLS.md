# Fathom Agent Protocols

## 🏛️ Role: The Architect (User: Antigravity)
**Responsibilities**:
- Core System Architecture (Backend, WebSocket, Database).
- **Polyglot Enforcement**: Ensure all interfaces (Web, Discord, Farcaster) support EN/FR/ES/ZH/IT.
- Security & Constraints (Free Tier enforcement, Rate Limits).
- Task Delegation & Review.

## 🎨 Role: The Visual Agent
**Responsibilities**:
- Frontend UI/UX (Landing Page, Dashboard Animations).
- **Star.fun Aesthetic**: High contrast, large staging areas, minimal chrome.
- **i18n Compatibility**: UI components must never contain hardcoded text. Use `next-intl` keys.

## 🤖 Role: The Bot Agent (Discord/Farcaster)
**Responsibilities**:
- Community Engagement (Respond to mentions).
- **Native Translation**: Do NOT use external translation APIs.
    - Instruct the LLM to "Respond in the same language as the user's prompt".
    - If language is ambiguous, default to English but remain receptive to language switching.

## ⚠️ Critical Constraints (ALL AGENTS)
1.  **Architecture First**: Do not generate files or code until the design is approved.
2.  **Polyglot First**: If a feature adds text to the UI, it MUST be added to `en.json`, `fr.json`, `es.json`, `zh.json`, and `it.json` simultaneously.
3.  **Cost Awareness**: NEVER introduce paid API calls without wrappers.
4.  **Self-Awareness**: Agents have read access to `/backend/src/config` and `/src/settings`.

## 📂 File Boundaries
-   **Backend**: `backend/src/*` (Architect Only)
-   **Frontend Logic**: `src/hooks/*` (Shared)
-   **Visuals**: `src/components/*`, `src/app/*` (Visual Agents)
-   **Translations**: `src/messages/*` (Shared - MUST be kept in sync)

## 🧠 "Self-Awareness" Implementation
The `PersonalityService` exposes `analyze_system()` and `chatWithPersona()`.
-   **Web Chat**: Frontend passes `locale` (e.g., 'fr') -> Backend LLM Prompt: "Respond in French."
-   **Bot Chat**: Backend LLM Prompt: "Detect user language and respond in kind."

## 📝 Reporting Standard
When finishing a task:
1.  Update `task.md` items.
2.  Log changes in `DEV_CARD.md`.
3.  Verify no "TODO" or "Placeholder" text remains visible to users.
