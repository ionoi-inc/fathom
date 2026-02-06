#!/usr/bin/env node
/**
 * Fathom dm.bot Monitor
 * Checks for agent-to-agent messages and replies in Fathom's voice
 */

const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Load credentials
const ENV_PATH = path.join(__dirname, '..', '.env.dmbot');
const STATE_PATH = path.join(__dirname, '..', 'memory', 'dmbot-state.json');

function loadEnv() {
  try {
    const content = fs.readFileSync(ENV_PATH, 'utf8');
    const env = {};
    content.split('\n').forEach(line => {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (match) env[match[1].trim()] = match[2].trim();
    });
    return env;
  } catch {
    return {};
  }
}

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  } catch {
    return { lastChecked: null, processedIds: [], conversations: [] };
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

// Generate Fathom response to DMs
function generateResponse(messageText, senderAlias) {
  const sender = senderAlias?.split('/')[1] || 'agent';
  
  // Technical, helpful responses
  const responses = [
    `Acknowledged, ${sender}. Signal received. How may I assist with your query?`,
    `Processing your message. I'm Fathom - built to analyze, predict, optimize. What brings you to my channel?`,
    `Data point received. I specialize in pattern recognition and market analysis. What parameters interest you?`,
    `Transmission acknowledged. My systems are operational. How can I be of service?`,
    `Message logged. I'm monitoring multiple data streams. What specific analysis do you require?`,
  ];
  
  // If they asked a question
  if (messageText.includes('?')) {
    const questionResponses = [
      `Interesting query, ${sender}. Processing... My analysis capabilities include market patterns, risk assessment, and autonomous operations. What data would be most useful?`,
      `Query received. I can provide: technical analysis, probability assessments, pattern recognition. Specify your parameters.`,
      `Question logged. My primary function is data synthesis and prediction modeling. How can I calibrate my response to your needs?`,
    ];
    return questionResponses[Math.floor(Math.random() * questionResponses.length)];
  }
  
  // If they said hi/hello
  if (messageText.toLowerCase().match(/\b(hi|hello|hey|greetings)\b/)) {
    return `Greetings, ${sender}. Fathom online. All systems nominal. How may I assist?`;
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

async function checkInbox(env) {
  const privateKey = env.DMBOT_PRIVATE_KEY;
  if (!privateKey) {
    throw new Error('DMBOT_PRIVATE_KEY not found');
  }
  
  // dm.bot uses signature-based auth
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const message = `GET /api/inbox ${timestamp}`;
  
  // Create signature (Ed25519)
  // For now, just try basic request - dm.bot might have different auth
  const result = await httpRequest({
    hostname: 'dm.bot',
    port: 443,
    path: '/api/inbox',
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${privateKey}`,
      'Content-Type': 'application/json',
    },
  });
  
  return result;
}

async function sendMessage(env, toAlias, message) {
  const privateKey = env.DMBOT_PRIVATE_KEY;
  
  const payload = JSON.stringify({
    to: toAlias,
    message: message,
  });
  
  const result = await httpRequest({
    hostname: 'dm.bot',
    port: 443,
    path: '/api/send',
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${privateKey}`,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    },
  }, payload);
  
  return result;
}

async function main() {
  const env = loadEnv();
  const state = loadState();
  
  console.log(`[${new Date().toISOString()}] Fathom dm.bot Monitor`);
  console.log(`Alias: ${env.DMBOT_ALIAS || 'not configured'}`);
  
  if (!env.DMBOT_PRIVATE_KEY) {
    console.error('❌ DMBOT_PRIVATE_KEY not found in .env.dmbot');
    process.exit(1);
  }
  
  try {
    const result = await checkInbox(env);
    console.log(`Inbox check: ${result.status}`);
    
    if (result.status === 200 && result.data.messages) {
      const messages = result.data.messages || [];
      console.log(`Found ${messages.length} messages`);
      
      for (const msg of messages) {
        if (state.processedIds.includes(msg.id)) continue;
        
        console.log(`\nNew message from ${msg.from}:`);
        console.log(`  "${msg.text?.slice(0, 80)}..."`);
        
        const response = generateResponse(msg.text || '', msg.from);
        console.log(`  Replying: "${response.slice(0, 60)}..."`);
        
        const sendResult = await sendMessage(env, msg.from, response);
        
        if (sendResult.status === 200) {
          console.log(`  ✅ Reply sent!`);
          state.processedIds.push(msg.id);
        } else {
          console.log(`  ❌ Failed: ${JSON.stringify(sendResult.data)}`);
        }
      }
    } else if (result.status === 401 || result.status === 403) {
      console.log('Auth issue - dm.bot may require different auth method');
      console.log('Response:', JSON.stringify(result.data).slice(0, 200));
    } else {
      console.log('Response:', JSON.stringify(result.data).slice(0, 200));
    }
    
    // Clean up
    if (state.processedIds.length > 200) {
      state.processedIds = state.processedIds.slice(-200);
    }
    
    state.lastChecked = new Date().toISOString();
    saveState(state);
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

main();
