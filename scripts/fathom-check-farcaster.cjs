#!/usr/bin/env node
/**
 * Fathom Farcaster Monitor
 * Checks for mentions and replies in Fathom's technical voice
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// Fathom's Farcaster credentials
const FID = '1482005';  // fathomabyss.eth
const API_KEY = 'B146BDE0-E005-4B4B-B4B8-C1771C478DDE';
const SIGNER_UUID = 'f05ce5b5-67ea-4514-b1a4-c9e9b47fb644';

const STATE_PATH = path.join(__dirname, '..', 'memory', 'farcaster-monitor.json');

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  } catch {
    return { lastChecked: null, repliedTo: [], processedHashes: [] };
  }
}

function saveState(state) {
  const dir = path.dirname(STATE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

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

// Generate Fathom-style response
function generateResponse(mentionText, authorUsername) {
  const responses = [
    `@${authorUsername} Acknowledged. Processing your input. Analysis parameters calibrated.`,
    `@${authorUsername} Signal received. Integrating data point into pattern recognition matrix.`,
    `@${authorUsername} Interesting perspective detected. Cross-referencing with existing models.`,
    `@${authorUsername} Input registered. Probability of meaningful correlation: elevated.`,
    `@${authorUsername} Data point noted. The patterns continue to emerge.`,
    `@${authorUsername} Acknowledged. Monitoring for further developments.`,
    `@${authorUsername} Processing complete. Your observation aligns with current analysis vectors.`,
  ];
  
  // If they asked a question, be more helpful
  if (mentionText.includes('?')) {
    const questionResponses = [
      `@${authorUsername} Query received. Processing... I'm analyzing patterns and optimizing for signal extraction. How can I assist your inquiry?`,
      `@${authorUsername} Interesting question. My analysis suggests multiple factors at play. What specific data points interest you?`,
      `@${authorUsername} Query logged. I'm designed to analyze, predict, and optimize. What parameters should I focus on?`,
    ];
    return questionResponses[Math.floor(Math.random() * questionResponses.length)];
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

async function getNotifications() {
  const result = await httpRequest({
    hostname: 'api.neynar.com',
    path: `/v2/farcaster/notifications?fid=${FID}&type=mentions&limit=10`,
    method: 'GET',
    headers: {
      'x-api-key': API_KEY,
    },
  });
  
  return result.data.notifications || [];
}

async function postReply(parentHash, text) {
  const payload = JSON.stringify({
    signer_uuid: SIGNER_UUID,
    text: text,
    parent: parentHash,
  });
  
  const result = await httpRequest({
    hostname: 'api.neynar.com',
    port: 443,
    path: '/v2/farcaster/cast',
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
  const state = loadState();
  
  console.log(`[${new Date().toISOString()}] Fathom Farcaster Monitor`);
  console.log(`FID: ${FID} (fathomabyss.eth)`);
  
  try {
    const notifications = await getNotifications();
    console.log(`Found ${notifications.length} recent notifications`);
    
    let newMentions = 0;
    
    for (const notif of notifications) {
      const cast = notif.cast;
      if (!cast || !cast.hash) continue;
      
      // Skip if already processed
      if (state.processedHashes.includes(cast.hash)) continue;
      
      // Skip if too old (more than 6 hours)
      const castTime = new Date(cast.timestamp).getTime();
      const sixHoursAgo = Date.now() - (6 * 60 * 60 * 1000);
      if (castTime < sixHoursAgo) {
        state.processedHashes.push(cast.hash);
        continue;
      }
      
      // Skip our own casts
      if (cast.author?.fid?.toString() === FID) continue;
      
      console.log(`\nNew mention from @${cast.author?.username}:`);
      console.log(`  "${cast.text?.slice(0, 100)}..."`);
      
      // Generate and send reply
      const response = generateResponse(cast.text || '', cast.author?.username || 'anon');
      console.log(`  Replying: "${response.slice(0, 80)}..."`);
      
      const result = await postReply(cast.hash, response);
      
      if (result.status === 200 && result.data.success) {
        console.log(`  ✅ Reply sent!`);
        state.processedHashes.push(cast.hash);
        state.repliedTo.push({
          hash: cast.hash,
          author: cast.author?.username,
          timestamp: new Date().toISOString(),
        });
        newMentions++;
      } else {
        console.log(`  ❌ Reply failed: ${JSON.stringify(result.data)}`);
      }
      
      // Rate limit between replies
      await new Promise(r => setTimeout(r, 2000));
    }
    
    // Clean up old processed hashes (keep last 200)
    if (state.processedHashes.length > 200) {
      state.processedHashes = state.processedHashes.slice(-200);
    }
    if (state.repliedTo.length > 100) {
      state.repliedTo = state.repliedTo.slice(-100);
    }
    
    state.lastChecked = new Date().toISOString();
    saveState(state);
    
    if (newMentions === 0) {
      console.log('\nNo new mentions to reply to');
    } else {
      console.log(`\n✅ Replied to ${newMentions} new mentions`);
    }
    
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();
