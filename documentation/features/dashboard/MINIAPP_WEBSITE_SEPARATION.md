# Miniapp and Website Separation Guide

## CRITICAL: This separation must be maintained at all times

This document explains the **absolute separation** required between the Farcaster miniapp and the regular website. Violating this separation causes:
- SVG attribute errors (RainbowKit in miniapp)
- CSP violations (direct RPC calls in miniapp)
- "Lockdown failed" errors (Farcaster SDK on website)
- Connection failures and broken wallet functionality

---

## Architecture Overview

### Two Separate Routes

```
/src/app/[locale]/...     → Regular Website (uses RainbowKit)
/src/app/miniapp/...      → Farcaster Miniapp (uses Farcaster SDK ONLY)
```

**NEVER share components, providers, or layouts between these two routes.**

---

## Wallet Providers

### Miniapp: `MiniAppWalletProvider.tsx`
**Location:** `/src/components/MiniAppWalletProvider.tsx`

**What it includes:**
- ✅ Wagmi ONLY
- ✅ Farcaster connector (`@farcaster/miniapp-wagmi-connector`)
- ✅ QueryClient for Wagmi

**What it MUST NEVER include:**
- ❌ RainbowKit (`@rainbow-me/rainbowkit`)
- ❌ RainbowKitProvider
- ❌ RainbowKit styles
- ❌ Solana wallet adapters
- ❌ Any wallet selection UI

**Key points:**
- Connector automatically routes ALL RPC through Farcaster SDK
- No direct RPC calls to Base network (violates CSP in miniapp)
- `http()` transport is required by Wagmi config but won't be used when connector is active

### Website: `WalletContextProvider.tsx`
**Location:** `/src/components/WalletContextProvider.tsx`

**What it includes:**
- ✅ Wagmi
- ✅ RainbowKit (`@rainbow-me/rainbowkit`)
- ✅ RainbowKitProvider
- ✅ Standard wallet connectors (MetaMask, WalletConnect, etc.)
- ✅ Solana wallet adapters (if needed)

**What it MUST NEVER include:**
- ❌ Farcaster SDK (`@farcaster/miniapp-sdk`)
- ❌ Farcaster connector (`@farcaster/miniapp-wagmi-connector`)
- ❌ FarcasterMiniAppProvider

---

## Layouts

### Miniapp Layout
**Location:** `/src/app/miniapp/layout.tsx`

**What it includes:**
- `MiniAppProviders` (includes `FarcasterMiniAppProvider` + `MiniAppWalletProvider`)
- NO `FloatingHeader` (uses RainbowKit ConnectButton)
- NO shared navigation components

### Website Layout
**Location:** `/src/app/[locale]/layout.tsx`

**What it includes:**
- `ClientWalletProvider` (wraps `WalletContextProvider`)
- Standard website components

---

## Components

### Components in `/src/components/miniapp/`
**These are ONLY for miniapp routes:**
- ✅ `MintView.tsx`
- ✅ `FaucetView.tsx`
- ✅ `SwipeableTabNavigator.tsx`
- ✅ Any other miniapp-specific components

**Rules:**
- ❌ NEVER import RainbowKit components
- ❌ NEVER import `ConnectButton` from RainbowKit
- ❌ NEVER use `WebConnectButton`
- ✅ ONLY use Farcaster connector via `useConnect` hook
- ✅ Use `useFarcasterMiniApp()` hook for miniapp context

### Components for Website
**These are ONLY for regular website routes:**
- ✅ `FloatingHeader.tsx` (uses RainbowKit `ConnectButton`)
- ✅ Any components importing RainbowKit
- ✅ Components using `WebConnectButton`

**Rules:**
- ❌ NEVER import Farcaster SDK
- ❌ NEVER import Farcaster connector
- ❌ NEVER use `FarcasterMiniAppProvider`

---

## Connect Button Pattern

### In Miniapp Components
```tsx
// ✅ CORRECT - Use Wagmi hooks directly
import { useConnect, useConnectors } from 'wagmi';

const { connect, connectors } = useConnect();
const farcasterConnector = connectors.find(c => c.id === 'farcasterMiniApp');

<button onClick={() => connect({ connector: farcasterConnector })}>
  Connect Wallet
</button>
```

```tsx
// ❌ WRONG - Never use RainbowKit in miniapp
import { ConnectButton } from '@rainbow-me/rainbowkit';
import WebConnectButton from '@/components/wallets/WebConnectButton';

<ConnectButton />  // NO!
<WebConnectButton />  // NO!
```

### In Website Components
```tsx
// ✅ CORRECT - Use RainbowKit
import { ConnectButton } from '@rainbow-me/rainbowkit';

<ConnectButton />
```

OR use the dynamically loaded wrapper:

```tsx
// ✅ CORRECT - Dynamically loaded
import WebConnectButton from '@/components/wallets/WebConnectButton';

<WebConnectButton />
```

---

## Content Security Policy (CSP)

**Location:** `/next.config.ts`

### Miniapp Routes (`/miniapp/*`)
- ❌ **NO Base RPC URLs** in `connect-src`
- Miniapp MUST use Farcaster SDK for all RPC calls
- Direct RPC calls to `mainnet.base.org` will be blocked by CSP

### Website Routes
- ✅ **Base RPC URLs allowed** in `connect-src`
- Website uses RainbowKit which needs direct RPC access
- Includes: `https://mainnet.base.org`, `https://*.base.org`, etc.

---

## Adding New Pages

### Adding a Miniapp Page
1. Create page in `/src/app/miniapp/your-page/page.tsx`
2. Use `MiniAppProviders` from layout (already included)
3. Use Farcaster connector via Wagmi hooks
4. ❌ Do NOT import RainbowKit
5. ❌ Do NOT import `FloatingHeader` or other website components
6. ✅ Use `useFarcasterMiniApp()` for miniapp context

### Adding a Website Page
1. Create page in `/src/app/[locale]/your-page/page.tsx`
2. Use `ClientWalletProvider` from layout (already included)
3. Can use RainbowKit `ConnectButton`
4. Can use `FloatingHeader` if needed
5. ❌ Do NOT import Farcaster SDK
6. ❌ Do NOT import Farcaster connector

---

## Common Mistakes to Avoid

### ❌ MISTAKE 1: Sharing Components
```tsx
// BAD: Component used in both miniapp and website
export function SharedWalletButton() {
  return <ConnectButton />; // This imports RainbowKit everywhere!
}
```

**Fix:** Create separate components for miniapp and website.

### ❌ MISTAKE 2: Conditional Rendering
```tsx
// BAD: Still imports RainbowKit even if conditionally rendered
import { ConnectButton } from '@rainbow-me/rainbowkit';

{isMiniApp ? <MiniappButton /> : <ConnectButton />}
```

**Fix:** Use dynamic imports with `next/dynamic` OR create separate components entirely.

### ❌ MISTAKE 3: Importing from Wrong Provider
```tsx
// BAD: Website component importing Farcaster SDK
import { useFarcasterMiniApp } from '@/components/FarcasterMiniAppProvider';
```

**Fix:** Check which route you're in. Miniapp routes use Farcaster, website routes don't.

### ❌ MISTAKE 4: Adding RainbowKit to Miniapp Provider
```tsx
// BAD: RainbowKit in miniapp provider
import { RainbowKitProvider } from '@rainbow-me/rainbowkit';

<RainbowKitProvider>
  {children}
</RainbowKitProvider>
```

**Fix:** Remove RainbowKit completely from miniapp provider.

---

## Testing Checklist

Before deploying, verify:

### Miniapp Routes (`/miniapp/*`)
- [ ] No RainbowKit errors in console
- [ ] No SVG attribute errors
- [ ] No CSP violations for Base RPC
- [ ] Wallet connects via Farcaster connector
- [ ] Transactions work through Farcaster SDK
- [ ] No "Lockdown failed" errors

### Website Routes
- [ ] No Farcaster SDK errors
- [ ] No "Lockdown failed" errors
- [ ] RainbowKit ConnectButton works
- [ ] Wallet selection modal appears
- [ ] Can connect to MetaMask, WalletConnect, etc.
- [ ] Base RPC calls work (no CSP violations)

---

## File Locations Reference

### Miniapp Files (ONLY for `/miniapp/*` routes)
- `/src/app/miniapp/` - Miniapp routes
- `/src/components/miniapp/` - Miniapp components
- `/src/components/MiniAppWalletProvider.tsx` - Miniapp wallet provider
- `/src/components/FarcasterMiniAppProvider.tsx` - Farcaster SDK provider
- `/src/components/miniapp/MiniAppProviders.tsx` - Combined providers

### Website Files (ONLY for `/[locale]/*` routes)
- `/src/app/[locale]/` - Website routes
- `/src/components/WalletContextProvider.tsx` - Website wallet provider
- `/src/components/ClientWalletProvider.tsx` - Client wrapper
- `/src/components/layout/FloatingHeader.tsx` - Website header (uses RainbowKit)
- `/src/components/wallets/WebConnectButton.tsx` - Dynamic RainbowKit button

---

## Key Takeaways

1. **Routes are separate** - `/miniapp/*` vs `/[locale]/*`
2. **Providers are separate** - `MiniAppWalletProvider` vs `WalletContextProvider`
3. **Components are separate** - `/miniapp/` folder vs regular components
4. **CSP is different** - Miniapp blocks direct RPC, website allows it
5. **Never share** - Components, providers, or wallet UI between the two

**When in doubt, create separate components for miniapp and website. The separation is more important than code reuse.**

---

## Related Documentation

- [Farcaster Miniapp Wallets Guide](https://miniapps.farcaster.xyz/docs/guides/wallets)
- [Wagmi Documentation](https://wagmi.sh)
- [RainbowKit Documentation](https://rainbowkit.com)

