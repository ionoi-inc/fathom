/**
 * ElizaOS Integration Test Script
 *
 * Run this after the backend restarts to verify ElizaOS is working
 */

const BASE_URL = 'http://localhost:5101';

async function testEndpoint(name, method, path, body = null) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`TEST: ${name}`);
    console.log(`${'='.repeat(60)}`);

    try {
        const options = {
            method,
            headers: { 'Content-Type': 'application/json' }
        };

        if (body) {
            options.body = JSON.stringify(body);
        }

        const response = await fetch(`${BASE_URL}${path}`, options);
        const data = await response.json();

        console.log(`✅ Status: ${response.status}`);
        console.log(`Response:`);
        console.log(JSON.stringify(data, null, 2));

        return data;
    } catch (error) {
        console.error(`❌ Error:`, error.message);
        return null;
    }
}

async function runTests() {
    console.log('\n🧪 ElizaOS Integration Tests\n');
    console.log(`Backend: ${BASE_URL}`);
    console.log(`Started: ${new Date().toISOString()}\n`);

    // Test 1: Backend Health
    await testEndpoint('Backend Health Check', 'GET', '/health');

    // Test 2: ElizaOS Status
    const status = await testEndpoint('ElizaOS Runtime Status', 'GET', '/api/eliza/status');

    if (status && status.success) {
        console.log('\n✅ ElizaOS is initialized!');
        console.log(`   Architect ID: ${status.status.architect.agentId}`);
        console.log(`   Hunter ID: ${status.status.hunter.agentId}`);
    } else {
        console.log('\n⚠️  ElizaOS not initialized yet. Check backend logs.');
        console.log('   Make sure TypeScript compiled successfully.');
        return;
    }

    // Test 3: Sentiment Analysis
    await testEndpoint(
        'Sentiment Analysis (Architect vs Hunter)',
        'POST',
        '/api/eliza/sentiment',
        { target: '@vitalik' }
    );

    // Test 4: Dual Chat
    await testEndpoint(
        'Dual Chat (Both Agents)',
        'POST',
        '/api/eliza/dual-chat',
        { message: 'Should we buy ETH right now?' }
    );

    // Test 5: Signal Generation
    await testEndpoint(
        'Signal Generation (Both Agents)',
        'POST',
        '/api/eliza/signal',
        { token: 'ETH' }
    );

    console.log('\n' + '='.repeat(60));
    console.log('✅ All tests complete!');
    console.log('='.repeat(60) + '\n');
}

// Run tests
runTests().catch(error => {
    console.error('Test suite failed:', error);
    process.exit(1);
});
