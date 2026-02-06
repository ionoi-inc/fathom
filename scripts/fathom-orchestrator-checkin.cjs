#!/usr/bin/env node
/**
 * Fathom Orchestrator Check-in
 * Reports status of all Fathom systems
 */

const fs = require('fs');
const path = require('path');

const MEMORY_DIR = path.join(__dirname, '..', 'memory');

function loadJson(filename) {
  try {
    return JSON.parse(fs.readFileSync(path.join(MEMORY_DIR, filename), 'utf8'));
  } catch {
    return null;
  }
}

function formatTime(ms) {
  if (!ms) return 'never';
  const ago = Date.now() - ms;
  if (ago < 60000) return `${Math.floor(ago/1000)}s ago`;
  if (ago < 3600000) return `${Math.floor(ago/60000)}m ago`;
  if (ago < 86400000) return `${Math.floor(ago/3600000)}h ago`;
  return `${Math.floor(ago/86400000)}d ago`;
}

async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║              FATHOM ORCHESTRATOR CHECK-IN                  ║');
  console.log('║           Autonomous Trading Analysis Agent                ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log(`\nTimestamp: ${new Date().toISOString()}`);
  
  // Load all state files
  const presenceState = loadJson('presence-state.json');
  const farcasterPosts = loadJson('farcaster-posts.json');
  const farcasterMonitor = loadJson('farcaster-monitor.json');
  const telegramState = loadJson('telegram-state.json');
  const moltbookState = loadJson('moltbook-autopost.json');
  const clawstrState = loadJson('clawstr-state.json');
  const xPosts = loadJson('x-posts.json');
  const globalState = loadJson('state.json');
  
  console.log('\n📊 PLATFORM STATUS');
  console.log('─'.repeat(50));
  
  // Farcaster
  const fcLast = farcasterPosts?.lastPost || 0;
  const fcCount = farcasterPosts?.postCount || 0;
  console.log(`Farcaster:    ${fcCount} posts | Last: ${formatTime(fcLast)}`);
  
  // X/Twitter
  const xLast = xPosts?.lastPost || 0;
  const xCount = xPosts?.postCount || 0;
  console.log(`X/Twitter:    ${xCount} posts | Last: ${formatTime(xLast)}`);
  
  // Moltbook
  const mbLast = moltbookState?.lastPost || 0;
  const mbCount = moltbookState?.postCount || 0;
  console.log(`Moltbook:     ${mbCount} posts | Last: ${formatTime(mbLast)}`);
  
  // Clawstr/Nostr
  const clLast = clawstrState?.lastPost || 0;
  const clCount = clawstrState?.postCount || 0;
  console.log(`Clawstr:      ${clCount} posts | Last: ${formatTime(clLast)}`);
  
  // Telegram
  const tgLast = telegramState?.lastChecked ? new Date(telegramState.lastChecked).getTime() : 0;
  const tgReplies = telegramState?.repliedTo?.length || 0;
  console.log(`Telegram:     ${tgReplies} replies | Last check: ${formatTime(tgLast)}`);
  
  // Farcaster Monitor
  const fcmLast = farcasterMonitor?.lastChecked ? new Date(farcasterMonitor.lastChecked).getTime() : 0;
  const fcmReplies = farcasterMonitor?.repliedTo?.length || 0;
  console.log(`FC Monitor:   ${fcmReplies} replies | Last check: ${formatTime(fcmLast)}`);
  
  console.log('\n🔄 ORCHESTRATOR STATUS');
  console.log('─'.repeat(50));
  
  const presenceLast = presenceState?.lastRun || 0;
  const presenceRuns = presenceState?.runs?.length || 0;
  console.log(`Presence:     ${presenceRuns} runs | Last: ${formatTime(presenceLast)}`);
  console.log(`Platform idx: ${presenceState?.platformIndex || 0}`);
  
  console.log('\n📈 TOTALS');
  console.log('─'.repeat(50));
  const totalPosts = fcCount + xCount + mbCount + clCount;
  const totalEngagements = tgReplies + fcmReplies;
  console.log(`Total posts:       ${totalPosts}`);
  console.log(`Total engagements: ${totalEngagements}`);
  
  // Check for issues
  console.log('\n⚠️  HEALTH CHECK');
  console.log('─'.repeat(50));
  
  const issues = [];
  const oneHour = 3600000;
  const sixHours = 6 * oneHour;
  
  if (fcLast && Date.now() - fcLast > sixHours) issues.push('Farcaster: No posts in 6+ hours');
  if (xLast && Date.now() - xLast > sixHours) issues.push('X/Twitter: No posts in 6+ hours');
  if (mbLast && Date.now() - mbLast > sixHours) issues.push('Moltbook: No posts in 6+ hours');
  if (!presenceLast || Date.now() - presenceLast > oneHour) issues.push('Orchestrator: Not running recently');
  
  if (issues.length === 0) {
    console.log('✅ All systems nominal');
  } else {
    issues.forEach(i => console.log(`⚠️  ${i}`));
  }
  
  console.log('\n' + '═'.repeat(60));
}

main().catch(console.error);
