#!/usr/bin/env node
/**
 * Fathom - Follow Trading/DeFi Accounts on Farcaster
 * Run once to seed Fathom's trading-focused feed
 */

const fs = require('fs');
const https = require('https');

// Load env
const envPath = '/data/home/.openclaw/fathom-workspace/.env.local';
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  if (line && !line.startsWith('#')) {
    const [key, ...rest] = line.split('=');
    if (key && rest.length) env[key.trim()] = rest.join('=').trim();
  }
});

const API_KEY = env.NEYNAR_API_KEY;
const SIGNER_UUID = env.NEYNAR_SIGNER_UUID;

// Trading/DeFi focused accounts to follow
const ACCOUNTS_TO_FOLLOW = [
  // Trading/Quant Farcaster accounts (usernames)
  'jessepollak',      // Base lead
  'dwr.eth',          // Dan Romero
  'vitalik.eth',      // Vitalik
  'hayden',           // Uniswap founder
  'stani.lens',       // Aave founder
  'banteg',           // Yearn
  'cobie',            // Trader
  'hsaka',            // Trader
  'loomdart',         // DeFi analyst
  'defidad',          // DeFi
  'degenbot',         // Trading bot
  'basedbot',         // Base ecosystem
];

function httpRequest(options, data) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function lookupUser(username) {
  const result = await httpRequest({
    hostname: 'api.neynar.com',
    path: `/v2/farcaster/user/by_username?username=${username}`,
    method: 'GET',
    headers: {
      'x-api-key': API_KEY,
    },
  });
  
  return result.data.user;
}

async function followUser(fid) {
  const payload = JSON.stringify({
    signer_uuid: SIGNER_UUID,
    target_fids: [fid],
  });
  
  const result = await httpRequest({
    hostname: 'api.neynar.com',
    port: 443,
    path: '/v2/farcaster/user/follow',
    method: 'POST',
    headers: {
      'x-api-key': API_KEY,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    },
  }, payload);
  
  return result;
}

async function main() {
  console.log('[Fathom] Following trading/DeFi accounts on Farcaster\n');
  
  let followed = 0;
  let failed = 0;
  
  for (const username of ACCOUNTS_TO_FOLLOW) {
    try {
      console.log(`Looking up @${username}...`);
      const user = await lookupUser(username);
      
      if (!user || !user.fid) {
        console.log(`  ❌ Not found`);
        failed++;
        continue;
      }
      
      console.log(`  Found: FID ${user.fid} (${user.display_name})`);
      
      const result = await followUser(user.fid);
      
      if (result.status === 200) {
        console.log(`  ✅ Followed!`);
        followed++;
      } else {
        console.log(`  ⚠️ ${JSON.stringify(result.data).slice(0, 100)}`);
      }
      
      // Rate limit
      await new Promise(r => setTimeout(r, 1000));
      
    } catch (error) {
      console.log(`  ❌ Error: ${error.message}`);
      failed++;
    }
  }
  
  console.log(`\n✅ Followed ${followed} accounts`);
  console.log(`❌ Failed: ${failed}`);
}

main().catch(console.error);
