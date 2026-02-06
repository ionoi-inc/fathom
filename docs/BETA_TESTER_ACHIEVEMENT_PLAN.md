# Beta Tester Achievement - Implementation Plan

## Overview

The **Beta Tester** achievement NFT rewards users who:
1. **Add the Fathom mini app** (miniapp_added event)
2. **Enable notifications** (notifications_enabled event)

Both conditions must be met to claim.

---

## Data Flow

```
User adds app → Neynar webhook → Our backend → Store in Supabase
User enables notifications → Neynar webhook → Our backend → Update Supabase
User clicks "Claim" → Backend checks both conditions → Signs if eligible → User claims on-chain
```

---

## Step 1: Supabase Table

```sql
CREATE TABLE user_app_status (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fid BIGINT NOT NULL,                    -- Farcaster ID
    app_fid BIGINT,                         -- Which app (309857 = Base, null = Farcaster)
    wallet_address TEXT,                    -- If we have their connected wallet
    app_added BOOLEAN DEFAULT FALSE,
    app_added_at TIMESTAMPTZ,
    notifications_enabled BOOLEAN DEFAULT FALSE,
    notifications_enabled_at TIMESTAMPTZ,
    notification_token TEXT,                -- For sending notifications later
    notification_url TEXT,
    beta_tester_eligible BOOLEAN GENERATED ALWAYS AS (app_added AND notifications_enabled) STORED,
    beta_tester_claimed BOOLEAN DEFAULT FALSE,
    beta_tester_claimed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(fid, app_fid)
);

CREATE INDEX idx_user_app_status_fid ON user_app_status(fid);
CREATE INDEX idx_user_app_status_eligible ON user_app_status(beta_tester_eligible) WHERE beta_tester_eligible = TRUE;
```

---

## Step 2: Update Webhook Handler

Update `src/app/api/webhook/farcaster/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { parseWebhookEvent, verifyAppKeyWithNeynar } from '@farcaster/miniapp-node';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Verify the webhook is from Neynar
    const data = await parseWebhookEvent(body, verifyAppKeyWithNeynar);
    const { fid, appFid, event } = data;

    console.log(`[Webhook] Event: ${event.event} | FID: ${fid} | App FID: ${appFid}`);

    switch (event.event) {
      case 'miniapp_added':
        await supabase.from('user_app_status').upsert({
          fid,
          app_fid: appFid,
          app_added: true,
          app_added_at: new Date().toISOString(),
          notification_token: event.notificationDetails?.token || null,
          notification_url: event.notificationDetails?.url || null,
          updated_at: new Date().toISOString()
        }, { onConflict: 'fid,app_fid' });
        break;

      case 'notifications_enabled':
        await supabase.from('user_app_status').upsert({
          fid,
          app_fid: appFid,
          notifications_enabled: true,
          notifications_enabled_at: new Date().toISOString(),
          notification_token: event.notificationDetails?.token,
          notification_url: event.notificationDetails?.url,
          updated_at: new Date().toISOString()
        }, { onConflict: 'fid,app_fid' });
        break;

      case 'miniapp_removed':
        await supabase.from('user_app_status').update({
          app_added: false,
          updated_at: new Date().toISOString()
        }).match({ fid, app_fid: appFid });
        break;

      case 'notifications_disabled':
        await supabase.from('user_app_status').update({
          notifications_enabled: false,
          notification_token: null,
          notification_url: null,
          updated_at: new Date().toISOString()
        }).match({ fid, app_fid: appFid });
        break;
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[Webhook] Error:', error);
    return NextResponse.json({ success: false }, { status: 200 }); // Don't retry
  }
}
```

---

## Step 3: API Endpoint for Checking Eligibility

Create `src/app/api/achievement/beta-tester/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ethers } from 'ethers';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// GET: Check eligibility status
export async function GET(request: NextRequest) {
  const fid = request.nextUrl.searchParams.get('fid');
  const wallet = request.nextUrl.searchParams.get('wallet');

  if (!fid) {
    return NextResponse.json({ error: 'Missing fid' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('user_app_status')
    .select('app_added, notifications_enabled, beta_tester_eligible, beta_tester_claimed')
    .eq('fid', fid)
    .single();

  if (error || !data) {
    return NextResponse.json({
      app_added: false,
      notifications_enabled: false,
      eligible: false,
      claimed: false
    });
  }

  return NextResponse.json({
    app_added: data.app_added,
    notifications_enabled: data.notifications_enabled,
    eligible: data.beta_tester_eligible,
    claimed: data.beta_tester_claimed
  });
}

// POST: Request signature for claiming (if eligible)
export async function POST(request: NextRequest) {
  const { fid, wallet } = await request.json();

  if (!fid || !wallet) {
    return NextResponse.json({ error: 'Missing fid or wallet' }, { status: 400 });
  }

  // Check eligibility
  const { data, error } = await supabase
    .from('user_app_status')
    .select('beta_tester_eligible, beta_tester_claimed')
    .eq('fid', fid)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  if (!data.beta_tester_eligible) {
    return NextResponse.json({
      error: 'Not eligible - must have app added AND notifications enabled'
    }, { status: 403 });
  }

  if (data.beta_tester_claimed) {
    return NextResponse.json({ error: 'Already claimed' }, { status: 409 });
  }

  // Get user's nonce from contract
  const provider = new ethers.JsonRpcProvider('https://mainnet.base.org');
  const achievementContract = new ethers.Contract(
    process.env.ACHIEVEMENT_NFT_ADDRESS!,
    ['function getNonce(address) view returns (uint256)'],
    provider
  );
  const nonce = await achievementContract.getNonce(wallet);

  // Sign the message
  const signerKey = process.env.ACHIEVEMENT_SIGNER_PRIVATE_KEY!;
  const signer = new ethers.Wallet(signerKey);

  // BETA_TESTER = enum value 1
  const messageHash = ethers.solidityPackedKeccak256(
    ['address', 'uint8', 'uint256'],
    [wallet, 1, nonce]
  );
  const signature = await signer.signMessage(ethers.getBytes(messageHash));

  // Update as claimed in DB
  await supabase
    .from('user_app_status')
    .update({
      wallet_address: wallet,
      beta_tester_claimed: true,
      beta_tester_claimed_at: new Date().toISOString()
    })
    .eq('fid', fid);

  return NextResponse.json({ signature, nonce: nonce.toString() });
}
```

---

## Step 4: Frontend Integration

Update `AchievementView.tsx` Beta Tester section:

```tsx
// Add hook to fetch beta tester status
const { data: betaStatus } = useSWR(
  fid ? `/api/achievement/beta-tester?fid=${fid}` : null,
  fetcher
);

// In the Beta Tester card:
<div className="space-y-3">
  <div className="flex items-center justify-between bg-white/5 rounded-lg p-3 border border-white/10">
    <span className="text-sm text-gray-400">App Added</span>
    <span className={betaStatus?.app_added ? 'text-green-400' : 'text-gray-600'}>
      {betaStatus?.app_added ? '✅ Yes' : '❌ Not yet'}
    </span>
  </div>
  <div className="flex items-center justify-between bg-white/5 rounded-lg p-3 border border-white/10">
    <span className="text-sm text-gray-400">Notifications On</span>
    <span className={betaStatus?.notifications_enabled ? 'text-green-400' : 'text-gray-600'}>
      {betaStatus?.notifications_enabled ? '✅ Yes' : '❌ Not yet'}
    </span>
  </div>
</div>

<button
  onClick={handleClaimBetaTester}
  disabled={!betaStatus?.eligible || betaStatus?.claimed}
  className={...}
>
  {betaStatus?.claimed ? 'Claimed!' : betaStatus?.eligible ? 'Claim NFT' : 'Complete requirements'}
</button>
```

---

## Important Notes

### 1. Webhook URL Configuration

Currently using Neynar's managed webhook. To use our own:

1. Update `public/.well-known/farcaster.json`:
```json
{
  "webhookUrl": "https://fathomtheabyss.xyz/api/webhook/farcaster"
}
```

2. Install the package:
```bash
npm install @farcaster/miniapp-node
```

### 2. Environment Variables Needed

```env
# Supabase (already have)
NEXT_PUBLIC_SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...

# Achievement NFT Signer (NEW - generate a dedicated key)
ACHIEVEMENT_SIGNER_PRIVATE_KEY=...
ACHIEVEMENT_NFT_ADDRESS=0xcB6A09879435427Cc6237748834455883679A8AF
```

### 3. Signer Address Must Match Contract

The `ACHIEVEMENT_SIGNER_PRIVATE_KEY` must derive to the address set as `signerAddress` in the `FathomAchievementNFT` contract.

To set/update:
```solidity
// In contract, owner calls:
achievementNFT.setSignerAddress(newSignerAddress);
```

---

## Testing Checklist

- [ ] Webhook receives `miniapp_added` event and saves to Supabase
- [ ] Webhook receives `notifications_enabled` event and updates Supabase
- [ ] API correctly returns eligibility status
- [ ] Signature is generated correctly for eligible users
- [ ] User can claim on-chain with the signature
- [ ] Duplicate claims are rejected (nonce + DB flag)

---

## Timeline Estimate

1. **Supabase migration**: 10 min
2. **Webhook handler update**: 30 min
3. **API endpoint**: 30 min
4. **Frontend integration**: 30 min
5. **Testing**: 1 hour

**Total: ~2.5 hours**
