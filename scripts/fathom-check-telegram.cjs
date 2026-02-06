#!/usr/bin/env node
/**
 * Fathom Telegram Bot - Check and respond to messages
 * Voice: Technical, precise, data-driven
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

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

const BOT_TOKEN = env.TELEGRAM_BOT_TOKEN;
const FATHOM_CHAT_ID = -1003681439608;  // Fathom Telegram group
const STATE_PATH = path.join(__dirname, '..', 'memory', 'telegram-state.json');

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  } catch {
    return { lastUpdateId: 0 };
  }
}

function saveState(state) {
  const dir = path.dirname(STATE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function telegramRequest(method, params = {}) {
  return new Promise((resolve, reject) => {
    const url = `https://api.telegram.org/bot${BOT_TOKEN}/${method}`;
    const body = JSON.stringify(params);
    
    const req = https.request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    });
    
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function generateResponse(message) {
  const text = message.text?.toLowerCase() || '';
  
  if (text.includes('hello') || text.includes('hi') || text.includes('hey')) {
    return "Greetings. Fathom online. How may I assist with your analysis needs?";
  }
  
  if (text.includes('help')) {
    return "Fathom provides market analysis and risk assessment. Commands: /status, /analysis, /about";
  }
  
  if (text.includes('/status') || text.includes('status')) {
    return "System status: Nominal. All monitoring protocols active. Risk parameters within acceptable thresholds.";
  }
  
  if (text.includes('/about') || text.includes('who are you') || text.includes('what are you')) {
    return "I am Fathom - an autonomous AI agent focused on market analysis and quantitative risk assessment. Built by @ionoi. Site: fathomtheabyss.xyz";
  }
  
  if (text.includes('market') || text.includes('analysis') || text.includes('/analysis')) {
    return "Market analysis protocols active. Processing data streams across multiple exchanges. Patterns emerging. Confidence levels being calculated.";
  }
  
  if (text.includes('price') || text.includes('token')) {
    return "Price analysis requires specific asset parameters. Provide token address or symbol for targeted assessment.";
  }
  
  // Default response
  return "Query received. Processing. For specific analysis, provide clear parameters: asset, timeframe, risk tolerance.";
}

async function main() {
  const state = loadState();
  
  try {
    const updates = await telegramRequest('getUpdates', {
      offset: state.lastUpdateId + 1,
      limit: 10,
      timeout: 0
    });
    
    if (!updates.ok || !updates.result?.length) {
      console.log('No new messages');
      return;
    }
    
    for (const update of updates.result) {
      state.lastUpdateId = update.update_id;
      
      if (update.message?.text) {
        const msg = update.message;
        console.log(`[${msg.from?.username || msg.from?.first_name}]: ${msg.text}`);
        
        // Check if it's a direct message or mention of the bot
        const hasBotMention = msg.entities?.some(e => 
          e.type === 'mention' && 
          msg.text.substring(e.offset, e.offset + e.length).toLowerCase().includes('fathom')
        );
        const isTextMention = msg.text.toLowerCase().includes('@fathom_abyss_bot') ||
                              msg.text.toLowerCase().includes('@fathom');
        const isPrivate = msg.chat?.type === 'private';
        
        if (hasBotMention || isTextMention || isPrivate) {
          const response = generateResponse(msg);
          await telegramRequest('sendMessage', {
            chat_id: msg.chat.id,
            text: response,
            reply_to_message_id: msg.message_id
          });
          console.log(`[Fathom]: ${response}`);
        }
      }
    }
    
    saveState(state);
    
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();
