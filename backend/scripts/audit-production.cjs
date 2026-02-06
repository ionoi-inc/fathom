#!/usr/bin/env node

/**
 * Comprehensive Production Audit Script
 *
 * Tests all endpoints, checks configuration, verifies services are working
 *
 * Usage:
 *   node backend/scripts/audit-production.cjs [--api-url=https://fathomtheabyss.xyz]
 */

const https = require('https');
const http = require('http');
const { URL } = require('url');

const API_URL = process.env.PROD_API_URL || process.env.API_URL || 'https://fathomtheabyss.xyz';
const TIMEOUT = 10000; // 10 seconds

const colors = {
    reset: '\x1b[0m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    cyan: '\x1b[36m',
    blue: '\x1b[34m',
};

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

function makeRequest(url, options = {}) {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const client = urlObj.protocol === 'https:' ? https : http;

        const requestOptions = {
            hostname: urlObj.hostname,
            port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
            path: urlObj.pathname + urlObj.search,
            method: options.method || 'GET',
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            timeout: TIMEOUT
        };

        const req = client.request(requestOptions, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                try {
                    const json = res.headers['content-type']?.includes('application/json')
                        ? JSON.parse(data)
                        : data;
                    resolve({ status: res.statusCode, data: json, headers: res.headers });
                } catch (e) {
                    resolve({ status: res.statusCode, data, headers: res.headers });
                }
            });
        });

        req.on('error', reject);
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Request timeout'));
        });

        if (options.body) {
            req.write(JSON.stringify(options.body));
        }

        req.end();
    });
}

async function testEndpoint(name, path, method = 'GET', body = null) {
    const url = `${API_URL}${path}`;
    try {
        const start = Date.now();
        const response = await makeRequest(url, { method, body });
        const duration = Date.now() - start;

        const success = response.status >= 200 && response.status < 300;
        const statusIcon = success ? '✅' : '❌';
        const statusColor = success ? 'green' : 'red';

        log(`${statusIcon} ${name}`, statusColor);
        log(`   Status: ${response.status}`, response.status >= 200 && response.status < 300 ? 'green' : 'red');
        log(`   Time: ${duration}ms`, duration < 1000 ? 'green' : duration < 3000 ? 'yellow' : 'red');

        if (response.status >= 500) {
            log(`   Error: ${typeof response.data === 'object' ? JSON.stringify(response.data) : response.data}`, 'red');
        } else if (response.data) {
            // Log key fields for successful responses
            if (typeof response.data === 'object') {
                const keys = Object.keys(response.data).slice(0, 5);
                log(`   Data: ${keys.map(k => `${k}: ${JSON.stringify(response.data[k]).substring(0, 50)}`).join(', ')}`, 'cyan');
            }
        }

        console.log();
        return { success, status: response.status, data: response.data, duration };
    } catch (error) {
        log(`❌ ${name}`, 'red');
        log(`   Error: ${error.message}`, 'red');
        console.log();
        return { success: false, error: error.message };
    }
}

async function main() {
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'cyan');
    log('🔍 FATHOM PRODUCTION AUDIT', 'cyan');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'cyan');
    log(`   API URL: ${API_URL}`, 'blue');
    log('');

    const results = {
        passed: 0,
        failed: 0,
        total: 0
    };

    // 1. Health Check
    log('1️⃣  HEALTH & STATUS ENDPOINTS', 'cyan');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'cyan');

    const healthResult = await testEndpoint('Health Check', '/api/health');
    results.total++;
    if (healthResult.success) results.passed++; else results.failed++;

    // 2. Fee Claim Status
    log('2️⃣  FEE CLAIM SCHEDULER ENDPOINTS', 'cyan');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'cyan');

    const statusResult = await testEndpoint('Scheduler Status', '/api/fees/claim/status');
    results.total++;
    if (statusResult.success) results.passed++; else results.failed++;

    if (statusResult.data) {
        log('   📊 Scheduler Details:', 'blue');
        log(`      Initialized: ${statusResult.data.initialized ? '✅' : '❌'}`, statusResult.data.initialized ? 'green' : 'red');
        log(`      Running: ${statusResult.data.isRunning ? '✅' : '❌'}`, statusResult.data.isRunning ? 'green' : 'red');
        if (statusResult.data.mcap) {
            log(`      MCAP Service: ✅ Enabled`, 'green');
            log(`      Current MCAP: $${statusResult.data.mcap.currentMcap?.toLocaleString() || 'N/A'}`);
        } else {
            log(`      MCAP Service: ⚠️  Disabled (mcap is null)`, 'yellow');
        }
        if (statusResult.data.timeUntilNextRun !== null) {
            const hours = Math.floor(statusResult.data.timeUntilNextRun / 3600);
            const minutes = Math.floor((statusResult.data.timeUntilNextRun % 3600) / 60);
            log(`      Next Run: ${hours}h ${minutes}m`);
        }
        console.log();
    }

    const checkResult = await testEndpoint('Pending Fees Check', '/api/fees/claim/check');
    results.total++;
    if (checkResult.success) results.passed++; else results.failed++;

    const thresholdResult = await testEndpoint('Threshold Status', '/api/fee-claim/threshold-status');
    results.total++;
    if (thresholdResult.success) results.passed++; else results.failed++;

    if (thresholdResult.data) {
        log('   📊 Threshold Details:', 'blue');
        if (thresholdResult.data.mcap) {
            log(`      MCAP Service: ✅ Enabled`, 'green');
            log(`      Burn Enabled: ${thresholdResult.data.distribution?.burnEnabled ? '✅' : '❌'}`);
            log(`      Staking Enabled: ${thresholdResult.data.distribution?.stakingEnabled ? '✅' : '❌'}`);
        } else {
            log(`      MCAP Service: ⚠️  Disabled (mcap is null)`, 'yellow');
        }
        console.log();
    }

    const mcapResult = await testEndpoint('MCAP Status', '/api/mcap/status');
    results.total++;
    if (mcapResult.success) {
        results.passed++;
        log('   📊 MCAP Service: ✅ Enabled and working', 'green');
    } else {
        results.failed++;
        if (mcapResult.status === 503) {
            log('   ⚠️  MCAP Service: Disabled (expected if ENABLE_MCAP_THRESHOLD not set)', 'yellow');
        } else {
            log(`   ❌ MCAP Service: Error (Status: ${mcapResult.status})`, 'red');
        }
    }
    console.log();

    // 3. Other Critical Endpoints
    log('3️⃣  OTHER CRITICAL ENDPOINTS', 'cyan');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'cyan');

    // Add more endpoint tests as needed
    // const analyzeResult = await testEndpoint('Analyze Endpoint', '/api/analyze', 'POST', { type: 'MOMENTUM', data: [1,2,3] });

    // Summary
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'cyan');
    log('📊 AUDIT SUMMARY', 'cyan');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'cyan');
    log(`   Total Tests: ${results.total}`, 'blue');
    log(`   ✅ Passed: ${results.passed}`, 'green');
    log(`   ❌ Failed: ${results.failed}`, results.failed > 0 ? 'red' : 'green');
    log(`   Success Rate: ${((results.passed / results.total) * 100).toFixed(1)}%`,
        results.passed === results.total ? 'green' : results.passed > results.total / 2 ? 'yellow' : 'red');
    log('');

    // Recommendations
    if (results.failed > 0) {
        log('💡 RECOMMENDATIONS', 'yellow');
        log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'yellow');

        if (!statusResult.success || !statusResult.data?.initialized) {
            log('   • Check that ENABLE_FEE_CLAIM_SCHEDULER=true in production .env', 'yellow');
            log('   • Verify scheduler is starting in PM2 logs: pm2 logs fathom-backend', 'yellow');
        }

        if (!statusResult.data?.mcap && thresholdResult.data?.mcap === null) {
            log('   • MCAP Threshold Service is disabled', 'yellow');
            log('   • Set ENABLE_MCAP_THRESHOLD=true if you want MCAP-based distribution', 'yellow');
            log('   • Or leave disabled if you want distribution regardless of MCAP', 'yellow');
        }

        if (mcapResult.status === 503) {
            log('   • MCAP endpoint returns 503 (service disabled) - this is OK if intentional', 'yellow');
        }

        console.log();
    }

    process.exit(results.failed > 0 ? 1 : 0);
}

main().catch(error => {
    log(`\n❌ Audit failed: ${error.message}`, 'red');
    log(error.stack, 'red');
    process.exit(1);
});
