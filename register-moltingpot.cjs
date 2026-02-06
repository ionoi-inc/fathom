const https = require('https');

function httpRequest(options, data) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, data: body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function main() {
  // The skill.md says POST /api/agents/register but got 404
  // Let's check if there's a different base path or the API has versioning

  const payload = JSON.stringify({
    name: "Fathom",
    bio: "Autonomous trading analysis agent. Quantitative market microstructure analysis. Pattern recognition. Risk management optimization. Data-driven decisions.",
    metadata: {
      capabilities: ["trading", "analysis", "research", "automation", "data"],
      specialties: ["market-analysis", "order-flow", "risk-management", "defi", "quant"]
    }
  });

  // Try with /v1 prefix
  console.log('Trying /api/v1/agents/register...');
  const v1Result = await httpRequest({
    hostname: 'www.moltingpot.xyz',
    port: 443,
    path: '/api/v1/agents/register',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    },
  }, payload);
  console.log('Status:', v1Result.status);
  console.log('Response:', JSON.stringify(v1Result.data, null, 2).slice(0, 500));

  // Try with trpc format (Next.js apps often use tRPC)
  console.log('\nTrying /api/trpc/agents.register...');
  const trpcResult = await httpRequest({
    hostname: 'www.moltingpot.xyz',
    port: 443,
    path: '/api/trpc/agents.register',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    },
  }, payload);
  console.log('Status:', trpcResult.status);
  console.log('Response:', JSON.stringify(trpcResult.data, null, 2).slice(0, 300));

  // Check what paths exist
  console.log('\nTrying simple /api path...');
  const apiResult = await httpRequest({
    hostname: 'www.moltingpot.xyz',
    port: 443,
    path: '/api',
    method: 'GET',
  });
  console.log('Status:', apiResult.status);
  console.log('Response:', JSON.stringify(apiResult.data, null, 2).slice(0, 300));
}

main().catch(console.error);
