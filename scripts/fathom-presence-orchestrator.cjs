#!/usr/bin/env node
/**
 * Fathom Presence Orchestrator
 * Manages posting across all platforms in Fathom's voice
 * Run via cron every 10-30 minutes
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const STATE_PATH = path.join(__dirname, '..', 'memory', 'presence-state.json');
const SCRIPTS_DIR = __dirname;

// Platform rotation - which platform to post to next
const PLATFORMS = [
  { name: 'farcaster', script: 'fathom-post-farcaster.cjs', enabled: true },
  { name: 'telegram', script: 'fathom-check-telegram.cjs', enabled: true },
  { name: 'moltbook', script: 'fathom-post-moltbook.cjs', enabled: true },   // WORKING - Fathom-AI
  { name: 'clawstr', script: 'fathom-post-clawstr.cjs', enabled: true },     // WORKING - keys generated
  { name: 'x', script: 'fathom-post-x.cjs', enabled: true },                 // WORKING
];

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  } catch {
    return { 
      lastRun: 0,
      platformIndex: 0,
      runs: [],
      posts: { farcaster: 0, telegram: 0, moltbook: 0, clawstr: 0, x: 0 }
    };
  }
}

function saveState(state) {
  const dir = path.dirname(STATE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function runScript(scriptName) {
  const scriptPath = path.join(SCRIPTS_DIR, scriptName);
  try {
    const output = execSync(`node ${scriptPath}`, { 
      encoding: 'utf8',
      timeout: 30000,
      cwd: path.join(__dirname, '..')
    });
    return { success: true, output };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function main() {
  const state = loadState();
  const now = Date.now();
  
  console.log(`[${new Date().toISOString()}] Fathom Presence Orchestrator`);
  console.log('=' .repeat(50));
  
  // Check Telegram for messages/mentions
  console.log('\\n📬 Checking Telegram...');
  const telegramResult = runScript('fathom-check-telegram.cjs');
  if (telegramResult.output) {
    console.log(telegramResult.output);
  }
  
  // Post to one platform per run (rotation)
  const enabledPlatforms = PLATFORMS.filter(p => p.enabled && p.name !== 'telegram');
  
  if (enabledPlatforms.length > 0) {
    const platform = enabledPlatforms[state.platformIndex % enabledPlatforms.length];
    console.log(`\\n📣 Posting to ${platform.name}...`);
    
    const result = runScript(platform.script);
    if (result.success) {
      state.posts[platform.name]++;
      console.log(`✅ Posted to ${platform.name}`);
    } else {
      console.log(`❌ Failed: ${result.error}`);
    }
    
    state.platformIndex++;
  }
  
  // Update state
  state.lastRun = now;
  state.runs.push({
    timestamp: new Date().toISOString(),
    platforms: enabledPlatforms.map(p => p.name)
  });
  
  // Keep only last 100 runs
  if (state.runs.length > 100) {
    state.runs = state.runs.slice(-100);
  }
  
  saveState(state);
  
  console.log('\\n📊 Stats:');
  console.log(`   Farcaster posts: ${state.posts.farcaster}`);
  console.log(`   Telegram checks: ${state.posts.telegram || 0}`);
  console.log(`   Total runs: ${state.runs.length}`);
  console.log('\\n✅ Presence check complete');
}

main();
