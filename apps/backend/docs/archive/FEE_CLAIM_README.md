# Fee Claim Automation

This document describes how to programmatically claim fees from the fee distribution contract.

## Contract Details

- **Contract Address**: `0xf3622742b1e446d92e45e22923ef11c2fcd55d68` (Base network)
- **Function**: `claim(address feeOwner, address token)`
- **Function Selector**: `0x21c0b342`
- **Fee Owner**: `0x407e95e25c5F8a8d9b5011505c259F640B3c5d89`
- **Token**: `0x945320509683cFC75190684A8D258e8711353B07` (Fathom)

## Implementation

### Service Class

The `FeeClaimService` is located at:
- `backend/src/services/evm/FeeClaimService.ts`

This service uses the existing `EVMWalletManager` to handle wallet operations and viem for contract interactions.

### API Endpoints

Two API endpoints are available:

#### 1. Claim Fees
```http
POST /api/fees/claim
```

**Response (Success):**
```json
{
  "success": true,
  "txHash": "0x...",
  "message": "Fee claim transaction submitted successfully"
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "Error message"
}
```

#### 2. Check Status
```http
GET /api/fees/claim/status
```

**Response:**
```json
{
  "contractAddress": "0xf3622742b1e446d92e45e22923ef11c2fcd55d68",
  "feeOwner": "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89",
  "tokenAddress": "0x945320509683cFC75190684A8D258e8711353B07",
  "walletAddress": "0x...",
  "isConfigured": true
}
```

### Standalone Script

A standalone script is available for automated/scheduled execution:

**Location**: `backend/scripts/claim-fees.cjs`

**Usage:**
```bash
# Make sure backend is built first
npm run build

# Run the script
node scripts/claim-fees.cjs
```

**Environment Variables Required:**
- `ABYSS_EVM_PRIVATE_KEY`: Private key of the wallet that will claim fees (must have 0x prefix or will be added automatically)
- `BASE_RPC_URL`: Base network RPC URL (optional, defaults to `https://mainnet.base.org`)

## Automation Options

### Option 1: API Endpoint (Recommended for Web/Manual Triggers)

Call the API endpoint from your application or use tools like `curl`:

```bash
curl -X POST http://localhost:5101/api/fees/claim
```

### Option 2: Standalone Script (Recommended for Scheduled Tasks)

Use the standalone script with a task scheduler:

#### Linux/Mac (cron)
```bash
# Edit crontab
crontab -e

# Add this line to run daily at 2 AM
0 2 * * * cd /path/to/backend && npm run build && node scripts/claim-fees.cjs >> logs/fee-claims.log 2>&1
```

#### Windows (Task Scheduler)
1. Open Task Scheduler
2. Create a new task
3. Set trigger (e.g., daily at 2 AM)
4. Set action to run:
   ```
   cmd.exe /c "cd C:\path\to\backend && npm run build && node scripts\claim-fees.cjs"
   ```

#### Using Node.js scheduler (node-cron)
You can also add this to your backend `index.ts`:

```typescript
import cron from 'node-cron';

// Run daily at 2 AM
cron.schedule('0 2 * * *', async () => {
    console.log('[Cron] Running scheduled fee claim...');
    try {
        const result = await feeClaimService.claimFees();
        if (result.success) {
            console.log(`[Cron] Fee claim successful: ${result.txHash}`);
        } else {
            console.error(`[Cron] Fee claim failed: ${result.error}`);
        }
    } catch (error) {
        console.error('[Cron] Error in scheduled fee claim:', error);
    }
});
```

## Security Considerations

1. **Private Key Storage**: Never commit private keys to version control. Always use environment variables.

2. **Wallet Permissions**: The wallet used for claiming must have permission to call the `claim` function on the contract.

3. **Gas Costs**: Ensure the wallet has sufficient ETH for gas fees.

4. **Error Handling**: The service includes error handling, but monitor logs for failures.

5. **Rate Limiting**: If calling via API, consider rate limiting to prevent abuse.

## Testing

Before automating, test the claim manually:

1. **Check Status:**
   ```bash
   curl http://localhost:5101/api/fees/claim/status
   ```

2. **Test Claim:**
   ```bash
   curl -X POST http://localhost:5101/api/fees/claim
   ```

3. **Verify Transaction:**
   - Check the returned transaction hash on Basescan
   - Verify the fees were claimed successfully

## Troubleshooting

### "No wallet configured"
- Ensure `ABYSS_EVM_PRIVATE_KEY` is set in your `.env` file
- The private key should start with `0x` (or it will be added automatically)

### "Transaction failed"
- Check that the wallet has sufficient ETH for gas
- Verify the contract address and function parameters are correct
- Check that the wallet has permission to claim fees

### "Script not found" (when running standalone script)
- Make sure you've built the TypeScript code: `npm run build`
- The script imports from `dist/services/evm/FeeClaimService.js`

## Contract ABI

The contract ABI used in the service:

```typescript
{
    name: 'claim',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
        { name: 'feeOwner', type: 'address' },
        { name: 'token', type: 'address' }
    ],
    outputs: []
}
```

## View on Basescan

- Contract: https://basescan.org/address/0xf3622742b1e446d92e45e22923ef11c2fcd55d68
- Write Contract: https://basescan.org/address/0xf3622742b1e446d92e45e22923ef11c2fcd55d68#writeContract

