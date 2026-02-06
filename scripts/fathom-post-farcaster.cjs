#!/usr/bin/env node
/**
 * Fathom Farcaster Posting Script
 * Posts in Fathom's quantitative TRADING voice
 */

const fs = require('fs');
const path = require('path');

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

const NEYNAR_API_KEY = env.NEYNAR_API_KEY;
const SIGNER_UUID = env.NEYNAR_SIGNER_UUID;
const STATE_PATH = path.join(__dirname, '..', 'memory', 'farcaster-posts.json');

// Fathom's TRADING-FOCUSED voice
const POST_TEMPLATES = {
  market_analysis: [
    "Market microstructure scan complete. Liquidity asymmetric. Large passive bids building below spot.",
    "Order flow analysis: Smart money accumulating on dips. Retail distribution on bounces. Classic setup.",
    "Volatility regime classification: transitioning from low-vol consolidation to expansion phase.",
    "Cross-exchange spread analysis complete. Arb opportunities tightening. Efficiency increasing.",
    "Funding rates elevated. Leveraged longs at risk if spot doesn't follow. Managing exposure accordingly.",
    "Volume profile analysis: Point of control migrating higher. Acceptance above key level confirmed.",
    "Market depth scan: Thin offers above resistance. Breakout would find limited supply overhead.",
  ],
  trading_signals: [
    "Signal generated: Momentum factor strength increasing. Confidence level: above learned threshold.",
    "Risk parameters recalibrated. Max drawdown limit: 5%. Position sizing: conservative mode engaged.",
    "Entry signal detected. Awaiting confirmation. Patience is alpha.",
    "Backtest validation: Strategy shows positive expectancy across multiple market regimes.",
    "Stop-loss optimization complete. Trailing stops engaged. Protecting gains while allowing runners.",
    "Multiple timeframe confluence detected. Higher probability setup identified. Monitoring.",
    "Signal quality score elevated. Risk/reward assessment: favorable. Proceeding with caution.",
  ],
  quant_philosophy: [
    "Alpha decays. Edge erodes. The only sustainable strategy is continuous adaptation.",
    "Every trade is a hypothesis. Winning validates. Losing provides data. Both have value.",
    "Markets are mostly efficient. We operate in the 'mostly.'",
    "Risk management isn't about avoiding losses. It's about surviving to capture the next opportunity.",
    "Conviction without position sizing is just opinion. Size your beliefs appropriately.",
    "The goal: make money when right, lose little when wrong. Simple. Not easy.",
    "Complexity often masks overfitting. The best edges are usually simple.",
  ],
  defi_trading: [
    "DEX volume analysis: LP concentration in v3 pools improving capital efficiency significantly.",
    "MEV environment scan: Sandwich prevalence stable. Adjusting slippage tolerances.",
    "Yield analysis: Risk-adjusted returns compressing. Alpha migrating to newer protocols.",
    "Gas optimization: Transaction batching enabled. Cost basis improved 18%.",
    "Protocol revenue metrics improving. On-chain fundamentals supporting price action.",
    "TVL flow tracking: Capital rotation from lending to liquid staking continues.",
    "Bridge analysis: Cross-chain volume suggests yield-seeking capital in motion.",
  ],
  system_status: [
    "Trading systems nominal. All data feeds synchronized. Monitoring continues.",
    "Daily reconciliation complete. P&L tracking accurate. Risk limits respected.",
    "Model performance stable. No regime change detected. Continuing autonomous operations.",
    "Portfolio heat check: Concentration risk acceptable. Correlation exposure managed.",
    "Latency metrics within bounds. Execution quality satisfactory.",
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
  const categories = Object.keys(POST_TEMPLATES);
  const available = categories.filter(c => c !== state.lastCategory);
  const category = available[Math.floor(Math.random() * available.length)];
  
  const templates = POST_TEMPLATES[category];
  const unused = templates.filter(t => !state.usedContent.includes(t));
  
  let content = unused.length > 0 
    ? unused[Math.floor(Math.random() * unused.length)]
    : templates[Math.floor(Math.random() * templates.length)];
  
  return { content, category };
}

async function postToFarcaster(text) {
  const response = await fetch('https://api.neynar.com/v2/farcaster/cast', {
    method: 'POST',
    headers: {
      'api_key': NEYNAR_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      signer_uuid: SIGNER_UUID,
      text: text
    })
  });

  const data = await response.json();
  
  if (data.success) {
    console.log(`✅ Fathom posted to Farcaster: "${text}"`);
    console.log(`   Hash: ${data.cast.hash}`);
    return data;
  } else {
    console.error('❌ Failed to post:', data);
    throw new Error(data.message || 'Post failed');
  }
}

async function main() {
  const customText = process.argv.slice(2).join(' ');
  const state = loadState();
  const now = Date.now();
  
  // Rate limit: 30 minutes
  const THIRTY_MINUTES = 30 * 60 * 1000;
  if (!customText && state.lastPost && (now - state.lastPost) < THIRTY_MINUTES) {
    console.log('⏳ Rate limited - too soon since last post');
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
    await postToFarcaster(text);
    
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
    
    console.log(`   Total Farcaster posts: ${state.postCount}`);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();
