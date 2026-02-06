/**
 * Quick test script to lookup a specific wallet
 */

import { readFileSync } from 'fs';
import { join } from 'path';

// Load .env.local
function loadEnv() {
  try {
    const envPath = join(__dirname, '../.env.local');
    const envContent = readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const match = line.match(/^([^=:#]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        const value = match[2].trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }
    });
  } catch (e) {
    // Ignore
  }
}

loadEnv();

const walletAddress = '0x8DFBdEEC8c5d4970BB5F481C6ec7f73fa1C65be5';
const neynarApiKey = process.env.NEYNAR_API_KEY || (process.env as any).NEYNAR_API_KEY;

if (!neynarApiKey) {
  console.error('❌ No NEYNAR_API_KEY found');
  process.exit(1);
}

console.log(`🔍 Looking up wallet: ${walletAddress}`);
console.log(`📡 API Key: ${neynarApiKey.slice(0, 10)}...\n`);

// Try the correct Neynar API endpoint - bulk_by_verifications
const url = `https://api.neynar.com/v2/farcaster/user/bulk_by_verifications?verifications=${encodeURIComponent(walletAddress)}`;
console.log(`🌐 URL: ${url}\n`);

async function testLookup() {
  try {
    const response = await fetch(url, {
      headers: {
        'api_key': neynarApiKey,
        'accept': 'application/json',
      },
    });

    console.log(`📊 Status: ${response.status} ${response.statusText}`);
    const text = await response.text();
    console.log(`📄 Response:`, text);

    if (response.ok) {
      try {
        const data = JSON.parse(text);
        console.log(`\n✅ Parsed JSON:`, JSON.stringify(data, null, 2));

        // bulk_by_verifications returns an object with verification addresses as keys
        const user = data[walletAddress.toLowerCase()] || data[walletAddress] || data.result || data;

        if (user?.fid) {
          console.log(`\n🎉 Found user!`);
          console.log(`   FID: ${user.fid}`);
          console.log(`   Username: ${user.username || 'N/A'}`);
        } else {
          console.log(`\n⚠️  Response OK but no user data found`);
          console.log(`   Keys in response:`, Object.keys(data));
        }
      } catch (e) {
        console.error(`\n❌ Failed to parse JSON:`, e);
      }
    }
  } catch (error: any) {
    console.error(`\n❌ Fetch error:`, error.message);
  }
}

testLookup();
