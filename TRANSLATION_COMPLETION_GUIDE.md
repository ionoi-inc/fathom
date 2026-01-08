# Translation Completion Guide

## Overview

This guide provides step-by-step instructions to complete the translation implementation for all remaining components in the Fathom application.

## Current Status

### ✅ Completed
- All translation keys added to `src/messages/en.json` (lines 99-193)
- FloatingHeader component fully translated
- Footer component fully translated
- Home page fully translated
- Navigation and core UI fully functional

### 🔄 Remaining Work
- 13 components with 89+ hardcoded strings need to be updated to use translations
- Translations need to be added to other language files (fr, es, zh, it)

---

## Step 1: Add Translations to Other Language Files

All translation keys have been added to `en.json` (lines 99-193). Now add the same keys to the other 4 language files.

### Files to Update
1. `src/messages/fr.json`
2. `src/messages/es.json`
3. `src/messages/zh.json`
4. `src/messages/it.json`

### Translation Keys to Add

Add these translations to the `HomePage` section in each language file (after line 98 in most files):

```json
"no_data": "[TRANSLATE: NO DATA]",
"allocation": "[TRANSLATE: Allocation]",
"connect_wallet_to_view": "[TRANSLATE: Connect wallet to view]",
"the_incinerator": "[TRANSLATE: THE INCINERATOR]",
"incinerator_desc_evm": "[TRANSLATE: Sending {token} to the Void (Dead Address) permanently.]",
"incinerator_desc_sol": "[TRANSLATE: Permanently destroy {token} and reclaim SOL rent.]",
"destination": "[TRANSLATE: DESTINATION]",
"destination_dead": "0x...dEaD",
"destination_solana_burn": "SOLANA BURN",
"token_value": "[TRANSLATE: TOKEN VALUE]",
"cancel": "[TRANSLATE: CANCEL]",
"burning": "[TRANSLATE: BURNING...]",
"ashes": "ASHES 💀",
"send_to_abyss": "[TRANSLATE: SEND TO ABYSS]",
"burn_it": "[TRANSLATE: BURN IT]",
"sent_to_abyss": "[TRANSLATE: SENT {token} TO THE ABYSS]",
"incinerated": "[TRANSLATE: INCINERATED {token}. Rent Reclaimed!]",
"incineration_failed": "[TRANSLATE: Incineration Failed]",
"hide_dust": "[TRANSLATE: HIDE DUST]",
"show_dust": "[TRANSLATE: SHOW DUST]",
"hide_dust_tooltip": "[TRANSLATE: Hide Dust (< $1.00)]",
"show_dust_tooltip": "[TRANSLATE: Show Dust (< $1.00)]",
"loading": "[TRANSLATE: LOADING...]",
"send_to_abyss_tooltip": "[TRANSLATE: Send to Abyss (Dead Address)]",
"incinerate_token_tooltip": "[TRANSLATE: Incinerate Token]",
"fee_tracker": "[TRANSLATE: FEE TRACKER]",
"total_accumulated_fees": "[TRANSLATE: Total Accumulated Fees]",
"purchasing_power": "[TRANSLATE: Purchasing Power:]",
"fee_breakdown": "[TRANSLATE: FEE BREAKDOWN]",
"no_fees_accumulated": "[TRANSLATE: No fees accumulated yet]",
"copy_trading_fees": "[TRANSLATE: Copy Trading:]",
"agent_trading_fees": "[TRANSLATE: Agent Trading:]",
"nft_sales_fees": "[TRANSLATE: NFT Sales:]",
"fee_history": "[TRANSLATE: FEE HISTORY]",
"milestone_progress": "[TRANSLATE: Milestone Progress]",
"percent_complete": "[TRANSLATE: % Complete]",
"to_next_milestone": "[TRANSLATE: to next milestone]",
"current_milestone": "[TRANSLATE: Current Milestone:]",
"system_status": "[TRANSLATE: SYSTEM STATUS]",
"no_status_data": "[TRANSLATE: No status data available]",
"status_label": "[TRANSLATE: Status]",
"latency_label": "[TRANSLATE: Latency]",
"active_agents_label": "[TRANSLATE: Active Agents]",
"uptime": "[TRANSLATE: Uptime]",
"services": "[TRANSLATE: SERVICES]",
"discord_bot": "[TRANSLATE: Discord Bot]",
"active": "[TRANSLATE: ACTIVE]",
"configured": "[TRANSLATE: CONFIGURED]",
"not_configured": "[TRANSLATE: NOT CONFIGURED]",
"farcaster_bot": "[TRANSLATE: Farcaster Bot]",
"monitoring": "[TRANSLATE: Monitoring]",
"monitoring_active": "[TRANSLATE: ACTIVE ({count} targets)]",
"inactive": "[TRANSLATE: INACTIVE]",
"copy_trading_service": "[TRANSLATE: Copy Trading]",
"wallet_monitor": "[TRANSLATE: WALLET MONITOR]",
"no_wallets_configured": "[TRANSLATE: No wallets configured]",
"sol_chain": "SOL",
"evm_chain": "EVM",
"total_sol": "[TRANSLATE: Total SOL]",
"total_eth": "[TRANSLATE: Total ETH]",
"loading_agent_wallets": "[TRANSLATE: Loading agent wallets...]",
"error_prefix": "⚠️ {error}",
"retry": "[TRANSLATE: Retry]",
"agent_wallets": "[TRANSLATE: AGENT WALLETS]",
"solana": "Solana",
"address": "[TRANSLATE: Address]",
"view_on_solscan": "[TRANSLATE: View on Solscan]",
"balance": "[TRANSLATE: Balance]",
"base_evm": "Base (EVM)",
"view_on_basescan": "[TRANSLATE: View on Basescan]",
"no_wallets_for_agent": "[TRANSLATE: No wallets configured]",
"both_links_severed": "[TRANSLATE: Both links severed. Unmute at least one channel.]",
"transmission_failed": "[TRANSLATE: Transmission Failed]",
"architect": "ARCHITECT",
"hunter": "HUNTER",
"system_online": "[TRANSLATE: SYSTEM ONLINE. PROTOCOLS ACTIVE.]",
"hunting_grounds": "[TRANSLATE: HUNTING GROUNDS. SCANNING FOR ALPHA.]",
"you": "[TRANSLATE: YOU]",
"query_system_placeholder": "[TRANSLATE: Query system parameters...]",
"command_trade_placeholder": "[TRANSLATE: Command trade execution...]",
"send": "[TRANSLATE: SEND]",
"sending": "...",
"waiting_for_intel": "[TRANSLATE: WAITING FOR INTEL...]",
"signal_detected": "[TRANSLATE: SIGNAL DETECTED]",
"view_tx": "[TRANSLATE: VIEW TX [EXT]]",
"chain_date": "[TRANSLATE: Chain / Date]",
"signature": "[TRANSLATE: Signature]",
"status_column": "[TRANSLATE: Status]",
"view": "[TRANSLATE: View]",
"no_transactions_found": "[TRANSLATE: NO TRANSACTIONS FOUND]",
"time_24h": "24h",
"time_7d": "7d",
"time_30d": "30d",
"time_all": "ALL"
```

**Note:** Replace `[TRANSLATE: ...]` with actual translations for each language. Use a translation service or native speaker for best results.

---

## Step 2: Update Components to Use Translations

### Pattern to Follow

For each component, follow this pattern:

1. **Import the translation hook at the top:**
   ```typescript
   import { useTranslations } from 'next-intl';
   ```

2. **Add the hook inside the component:**
   ```typescript
   const t = useTranslations('HomePage');
   ```

3. **Replace hardcoded strings with translation calls:**
   ```typescript
   // Before:
   <div>PORTFOLIO TOTAL</div>

   // After:
   <div>{t('portfolio_total')}</div>
   ```

---

## Step 3: Component-by-Component Updates

### 1. PortfolioMetrics Component
**File:** `src/components/portfolio/PortfolioMetrics.tsx`

**Changes needed:**
```typescript
// Line 1: Add import
import { useTranslations } from 'next-intl';

// Line 12: Add hook
const t = useTranslations('HomePage');

// Line 32: Replace
<div className="text-sm text-gray-500 font-mono mb-1">{t('portfolio_total')}</div>

// Line 34: Replace
<div className="text-sm text-gray-500 font-mono mt-1">{t('connect_wallet_to_view')}</div>

// Line 45: Replace
<div className="text-sm text-gray-500 font-mono mb-1">{t('portfolio_total')}</div>
```

---

### 2. AllocationChart Component
**File:** `src/components/portfolio/AllocationChart.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';
const t = useTranslations('HomePage');

// Line 30, 38: Replace
<h3>{t('total_allocation')}</h3>

// Line 31: Replace
<p>{t('no_data')}</p>

// Line 63: Replace (in tooltip)
label: t('allocation')
```

---

### 3. TokenHoldingsList Component
**File:** `src/components/portfolio/TokenHoldingsList.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';

// Inside component:
const t = useTranslations('HomePage');

// Line 18: Update default prop
title = t('token_holdings')

// Line 50: Replace tooltip
title={showTrash ? t('hide_dust_tooltip') : t('show_dust_tooltip')}

// Line 52: Replace button text
{showTrash ? t('hide_dust') : t('show_dust')}

// Line 59: Replace
{t('loading')}

// Line 118: Replace
{t('no_tokens_found')}

// Line 108: Replace tooltip
title={isSolana ? t('incinerate_token_tooltip') : t('send_to_abyss_tooltip')}
```

---

### 4. TheIncinerator Component
**File:** `src/components/portfolio/TheIncinerator.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';

// Inside component:
const t = useTranslations('HomePage');

// Line 72, 95, 110: Replace toast messages
toast.success(t('sent_to_abyss', { token: tokenBurning.symbol }))
toast.success(t('incinerated', { token: tokenBurning.symbol }))
toast.error(t('incineration_failed'))

// Line 136: Replace modal title
<h2>{t('the_incinerator')}</h2>

// Line 141-144: Replace descriptions (check if EVM vs Solana)
{isEVM ? t('incinerator_desc_evm', { token: tokenBurning.symbol }) : t('incinerator_desc_sol', { token: tokenBurning.symbol })}

// Line 149: Replace
{t('destination')}

// Line 150: Replace
{isEVM ? t('destination_dead') : t('destination_solana_burn')}

// Line 153: Replace
{t('token_value')}

// Line 164: Replace
{t('cancel')}

// Line 172, 174: Replace
{isBurning ? t('burning') : (burnSuccess ? t('ashes') : (isEVM ? t('send_to_abyss') : t('burn_it')))}
```

---

### 5. FeeTracker Component
**File:** `src/components/system/FeeTracker.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';
const t = useTranslations('HomePage');

// Line 97: Replace
{t('fee_tracker')}

// Line 102: Replace
{t('total_accumulated_fees')}

// Line 105: Replace
{t('purchasing_power')}

// Line 119: Replace
{t('fee_breakdown')}

// Line 144: Replace
{t('no_fees_accumulated')}

// Lines 151-165: Replace fee source labels
{t('copy_trading_fees')}
{t('agent_trading_fees')}
{t('nft_sales_fees')}

// Line 172: Replace
{t('fee_history')}
```

---

### 6. MilestoneProgress Component
**File:** `src/components/system/MilestoneProgress.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';
const t = useTranslations('HomePage');

// Line 20: Replace
{t('milestone_progress')}

// Line 35: Replace
{progressValue}{t('percent_complete')}

// Line 37: Replace
{t('to_next_milestone')}

// Line 44: Replace
{t('current_milestone')}
```

---

### 7. SystemStatusCard Component
**File:** `src/components/system/SystemStatusCard.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';
const t = useTranslations('HomePage');

// Line 26: Replace
{t('no_status_data')}

// Line 45: Replace
{t('system_status')}

// Line 56: Replace
{t('status_label')}

// Line 58: Replace
{status.online ? t('online') : t('offline')}

// Line 63: Replace
{t('latency_label')}

// Line 69: Replace
{t('active_agents_label')}

// Line 75: Replace
{t('uptime')}

// Line 82: Replace
{t('services')}

// Lines 85-108: Replace service names and statuses
{t('discord_bot')}
{t('active')} / {t('configured')} / {t('not_configured')}
{t('farcaster_bot')}
{t('monitoring')}
{t('monitoring_active', { count: status.monitoring.targets })} / {t('inactive')}
{t('copy_trading_service')}
{t('active')} / {t('inactive')}
```

---

### 8. WalletMonitor Component
**File:** `src/components/system/WalletMonitor.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';
const t = useTranslations('HomePage');

// Line 74: Replace
{t('wallet_monitor')}

// Line 81: Replace
{t('no_wallets_configured')}

// Lines 95, 113: Replace
{t('sol_chain')} / {t('evm_chain')}

// Lines 141, 145: Replace
{t('total_sol')} / {t('total_eth')}
```

---

### 9. AgentWallets Component
**File:** `src/components/wallets/AgentWallets.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';
const t = useTranslations('HomePage');

// Line 121: Replace
{t('loading_agent_wallets')}

// Line 130: Replace
{t('error_prefix', { error: error })}

// Line 135: Replace
{t('retry')}

// Line 144, 350: Replace
{t('no_wallets_configured')}

// Line 156: Replace
{t('agent_wallets')}

// Line 240: Replace
{t('solana')}

// Line 248: Replace
{t('address')}

// Line 260: Replace title
title={t('view_on_solscan')}

// Line 269: Replace
{t('balance')}

// Line 291: Replace
{t('base_evm')}

// Line 311: Replace title
title={t('view_on_basescan')}
```

---

### 10. DualPersonaChat Component
**File:** `src/components/chat/DualPersonaChat.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';
const t = useTranslations('HomePage');

// Line 41: Replace
{t('both_links_severed')}

// Line 71: Replace
toast.error(t('transmission_failed'))

// Lines 115, 124: Replace
{t('architect')} / {t('hunter')}

// Lines 138, 139: Replace
{t('system_online')} / {t('hunting_grounds')}

// Line 148: Replace
{t('you')}

// Line 181: Replace (placeholder varies by persona)
placeholder={currentPersona === 'architect' ? t('query_system_placeholder') : t('command_trade_placeholder')}

// Line 196: Replace
{sending ? t('sending') : t('send')}
```

---

### 11. LiveFeed Component
**File:** `src/components/fathom/LiveFeed.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';
const t = useTranslations('HomePage');

// Line 15: Replace
{t('waiting_for_intel')}

// Line 25: Replace
{t('signal_detected')}

// Line 39: Replace
{t('view_tx')}
```

---

### 12. PositionsTable Component
**File:** `src/components/trading/PositionsTable.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';
const t = useTranslations('HomePage');

// Line 25: Replace
{t('trading_positions')}

// Lines 32-38: Replace table headers
{t('token')}
{t('entry_price')}
{t('current_price')}
{t('size')}
{t('pnl')}
{t('duration')}
{t('actions')}

// Line 68: Replace
{t('close')}

// Line 79: Replace
{t('no_open_positions')}
```

---

### 13. TransactionHistory Component
**File:** `src/components/trading/TransactionHistory.tsx`

**Changes needed:**
```typescript
// Add import and hook
import { useTranslations } from 'next-intl';
const t = useTranslations('HomePage');

// Line 48: Replace
{t('transaction_history')}

// Lines 52-62: Replace time filter buttons
{t('time_24h')}
{t('time_7d')}
{t('time_30d')}
{t('time_all')}

// Lines 72-76: Replace table headers
{t('chain_date')}
{t('signature')}
{t('type')}
{t('status_column')}
{t('view')}

// Line 116: Replace
{t('no_transactions_found')}
```

---

## Step 4: Testing Checklist

After updating all components, test each translation:

### Test Plan
1. **Start the development server:** `npm run dev`
2. **Test each language:**
   - Switch to English (en) - verify all text shows
   - Switch to French (fr) - verify translations
   - Switch to Spanish (es) - verify translations
   - Switch to Chinese (zh) - verify translations
   - Switch to Italian (it) - verify translations

3. **Test each page:**
   - Home page
   - Dashboard
   - Portfolio
   - Mint
   - System Status
   - Docs

4. **Test each component:**
   - Portfolio metrics
   - Token holdings list (including dust toggle)
   - Fee tracker
   - System status card
   - Wallet monitor
   - Agent wallets
   - Chat interface (both personas)
   - Live feed
   - Positions table
   - Transaction history

### Common Issues to Check
- Missing translation keys (will show the key name instead of text)
- Incorrect translation key names
- Missing `{token}` or `{count}` parameters in interpolated strings
- Console errors about missing translations

---

## Step 5: Translation Quality

### Translation Tips
1. **Maintain tone:** Fathom has a technical, cyberpunk aesthetic - keep translations consistent
2. **Technical terms:** Some terms like "ARCHITECT", "HUNTER", "SOL", "EVM" may stay in English
3. **Placeholders:** Ensure `{token}`, `{count}`, etc. are preserved in translations
4. **Case:** Maintain uppercase where used (e.g., "LOADING..." vs "Loading...")

### Recommended Translation Services
- DeepL (best for French, Spanish, Italian)
- Native speaker review for Chinese
- Google Translate as fallback

---

## Completion Checklist

- [ ] Add all 89+ translation keys to `fr.json`
- [ ] Add all 89+ translation keys to `es.json`
- [ ] Add all 89+ translation keys to `zh.json`
- [ ] Add all 89+ translation keys to `it.json`
- [ ] Update PortfolioMetrics component
- [ ] Update AllocationChart component
- [ ] Update TokenHoldingsList component
- [ ] Update TheIncinerator component
- [ ] Update FeeTracker component
- [ ] Update MilestoneProgress component
- [ ] Update SystemStatusCard component
- [ ] Update WalletMonitor component
- [ ] Update AgentWallets component
- [ ] Update DualPersonaChat component
- [ ] Update LiveFeed component
- [ ] Update PositionsTable component
- [ ] Update TransactionHistory component
- [ ] Test all pages in all 5 languages
- [ ] Verify no console errors
- [ ] Verify language switcher works on all pages

---

## Estimated Time
- Adding translations to 4 language files: **2-3 hours** (with translation service)
- Updating 13 components: **3-4 hours**
- Testing: **1 hour**
- **Total: 6-8 hours**

---

## Questions or Issues?

If you encounter issues:
1. Check the browser console for errors
2. Verify translation keys match exactly between component and JSON files
3. Ensure all JSON files have valid syntax (no trailing commas)
4. Check that `useTranslations('HomePage')` matches the section in JSON

Good luck! 🚀
