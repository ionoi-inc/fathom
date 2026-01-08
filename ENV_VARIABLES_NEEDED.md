# Environment Variables for Supabase Integration

## What You Need to Add to .env.local

Open `.env.local` (in root folder, not backend) and add these **3 lines**:

```bash
# Supabase (add at the end of your existing .env.local)
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_1ZEha3m2nd5ZmQVCC2RMbA_aqWl1r6p
SUPABASE_SECRET_KEY=sb_secret_... (paste your full secret key here)
```

---

## Where to Get These Values

1. **Go to your Supabase project dashboard**
2. **Click Settings (gear icon) → API**
3. **Copy these exact values:**

### NEXT_PUBLIC_SUPABASE_URL
- Label: "Project URL"
- Looks like: `https://abcdefghijk.supabase.co`
- Example: `https://xyzproject.supabase.co`

### SUPABASE_PUBLISHABLE_KEY
- Label: "Publishable key"
- Starts with: `sb_publishable_...`
- Example: `sb_publishable_1ZEha3m2nd5ZmQVCC2RMbA_aqWl1r6p`
- This one is safe to use in frontend

### SUPABASE_SECRET_KEY
- Label: "Secret key"
- Starts with: `sb_secret_...`
- Example: `sb_secret_d4ejT...` (full key will be longer)
- **Keep this SECRET!** Only use in backend
- **Never commit this to git!**

---

## What You Already Have (Don't Need to Add)

✅ HELIUS_API_KEY - Already in your .env.local
✅ SOLANA_RPC_URL - Already in your .env.local
✅ All other keys - Keep them as-is!

---

## Example

```bash
# Add these to the END of your .env.local:

NEXT_PUBLIC_SUPABASE_URL=https://myproject.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_1ZEha3m2nd5ZmQVCC2RMbA_aqWl1r6p
SUPABASE_SECRET_KEY=sb_secret_d4ejT... (paste your full secret key)
```

---

## After Adding Variables

1. **Save .env.local**
2. **Restart your dev server:**
   ```bash
   # Press Ctrl+C to stop
   npm run dev  # Start again
   ```
3. **Test connection:**
   ```bash
   cd backend
   node scripts/test-supabase.js
   ```

Should see:
```
✅ Connected to Supabase!
✅ Database tables created!
🎉 All tests passed!
```

---

## Troubleshooting

### Can't find the keys?

1. Go to Supabase dashboard
2. Make sure you're in the right project
3. Settings → API (left sidebar)
4. Scroll down to "Project API keys"

### Keys not working?

- Make sure you copied the FULL key (very long!)
- Check for extra spaces at beginning/end
- Make sure URL ends in `.supabase.co`
- Restart dev server after adding keys

---

That's it! Just 3 new environment variables.
