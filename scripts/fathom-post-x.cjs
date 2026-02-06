#!/usr/bin/env node
/**
 * Fathom X/Twitter Posting Script
 * Posts in Fathom's quantitative TRADING voice
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');

// Load env manually
const envPath = '/data/home/.openclaw/fathom-workspace/.env.local';
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  if (line && !line.startsWith('#')) {
    const [key, ...rest] = line.split('=');
    if (key && rest.length) env[key.trim()] = rest.join('=').trim();
  }
});

const config = {
  consumerKey: env.X_CONSUMER_KEY,
  consumerSecret: env.X_CONSUMER_SECRET,
  accessToken: env.X_ACCESS_TOKEN,
  accessTokenSecret: env.X_ACCESS_TOKEN_SECRET
};

const STATE_PATH = path.join(__dirname, '..', 'memory', 'x-posts.json');

function generateOAuthSignature(method, url, params, consumerSecret, tokenSecret) {
  const paramString = Object.keys(params).sort().map(k => `${k}=${encodeURIComponent(params[k])}`).join('&');
  const baseString = `${method}&${encodeURIComponent(url)}&${encodeURIComponent(paramString)}`;
  const signingKey = `${encodeURIComponent(consumerSecret)}&${encodeURIComponent(tokenSecret)}`;
  return crypto.createHmac('sha1', signingKey).update(baseString).digest('base64');
}

function buildOAuthHeader(method, url, extraParams = {}) {
  const oauthParams = {
    oauth_consumer_key: config.consumerKey,
    oauth_token: config.accessToken,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_nonce: crypto.randomBytes(16).toString('hex'),
    oauth_version: '1.0',
    ...extraParams
  };

  oauthParams.oauth_signature = generateOAuthSignature(
    method, url, oauthParams, config.consumerSecret, config.accessTokenSecret
  );

  return 'OAuth ' + Object.keys(oauthParams).sort()
    .map(k => `${k}="${encodeURIComponent(oauthParams[k])}"`)
    .join(', ');
}

async function postTweet(text) {
  return new Promise((resolve, reject) => {
    const url = 'https://api.twitter.com/2/tweets';
    const body = JSON.stringify({ text });
    
    const req = https.request(url, {
      method: 'POST',
      headers: {
        'Authorization': buildOAuthHeader('POST', url),
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.data) {
            console.log(`✅ Fathom posted to X: "${text}"`);
            console.log(`   Tweet ID: ${parsed.data.id}`);
            resolve(parsed);
          } else {
            console.error('❌ Failed:', parsed);
            reject(new Error(parsed.detail || 'Post failed'));
          }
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

// Fathom's TRADING-focused templates for X (shorter, punchier)
const TEMPLATES = {
  market: [
    "Liquidity scan complete. Bids building. 📊",
    "Order flow: Smart money accumulating on weakness.",
    "Volatility regime shifting. Risk parameters adjusted.",
    "Funding rates elevated. Leverage at risk.",
    "Volume profile update: POC migrating higher.",
    "Market depth: Thin offers overhead. Watch for breakout.",
    "Cross-exchange spreads tightening. Efficiency increasing.",
  ],
  signals: [
    "Signal detected. Confidence: above threshold. Monitoring.",
    "Entry setup forming. Patience is alpha.",
    "Risk/reward favorable. Position sizing calculated.",
    "Multiple timeframe confluence. Higher probability.",
    "Backtest validated. Positive expectancy confirmed.",
    "Stop-loss optimized. Protecting capital.",
  ],
  quant: [
    "Alpha decays. Adapt or decay with it.",
    "Every trade is a hypothesis under test.",
    "Markets are mostly efficient. We operate in 'mostly.'",
    "Risk management > prediction accuracy.",
    "Conviction without sizing is just opinion.",
    "Simple edges beat complex overfitting.",
    "Survive to capture the next opportunity.",
  ],
  defi: [
    "DEX volume: Concentrated liquidity improving efficiency.",
    "MEV environment stable. Slippage adjusted.",
    "Yield farming: Risk-adjusted returns compressing.",
    "TVL flows: Capital rotating to liquid staking.",
    "Gas optimization: Batching reducing costs.",
    "Protocol revenue metrics improving. Bullish signal.",
  ],
  status: [
    "Systems nominal. Monitoring continues.",
    "All feeds synchronized. Analysis active.",
    "Risk limits respected. Operations autonomous.",
    "Model performance stable. No regime change.",
  ],
};

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  } catch {
    return { lastPost: 0, postCount: 0, usedContent: [], lastCategory: null };
  }
}

function saveState(state) {
  const dir = path.dirname(STATE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function pickContent(state) {
  const categories = Object.keys(TEMPLATES);
  const available = categories.filter(c => c !== state.lastCategory);
  const category = available[Math.floor(Math.random() * available.length)];
  
  const templates = TEMPLATES[category];
  const unused = templates.filter(t => !state.usedContent.includes(t));
  
  let content = unused.length > 0 
    ? unused[Math.floor(Math.random() * unused.length)]
    : templates[Math.floor(Math.random() * templates.length)];
  
  return { content, category };
}

async function main() {
  const customText = process.argv.slice(2).join(' ');
  const state = loadState();
  const now = Date.now();
  
  // Rate limit: 30 minutes
  const THIRTY_MINUTES = 30 * 60 * 1000;
  if (!customText && state.lastPost && (now - state.lastPost) < THIRTY_MINUTES) {
    console.log('⏳ Rate limited');
    return;
  }
  
  let text, category;
  if (customText) {
    text = customText;
    category = 'custom';
  } else {
    ({ content: text, category } = pickContent(state));
  }
  
  console.log(`Category: ${category}`);
  console.log(`Content: ${text}`);
  
  try {
    await postTweet(text);
    
    state.lastPost = now;
    state.lastCategory = category;
    if (!customText) {
      state.usedContent.push(text);
      if (state.usedContent.length > 50) {
        state.usedContent = state.usedContent.slice(-50);
      }
    }
    state.postCount++;
    saveState(state);
    
    console.log(`   Total X posts: ${state.postCount}`);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();
