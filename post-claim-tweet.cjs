const crypto = require('crypto');
const https = require('https');

// Load env manually
const fs = require('fs');
const envContent = fs.readFileSync('.env.local', 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) env[match[1].trim()] = match[2].trim();
});

const credentials = {
  consumerKey: env.X_CONSUMER_KEY,
  consumerSecret: env.X_CONSUMER_SECRET,
  accessToken: env.X_ACCESS_TOKEN,
  accessTokenSecret: env.X_ACCESS_TOKEN_SECRET,
};

function generateOAuthSignature(method, url, params, consumerSecret, tokenSecret) {
  const sortedParams = Object.keys(params).sort().map(k => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`).join('&');
  const baseString = `${method}&${encodeURIComponent(url)}&${encodeURIComponent(sortedParams)}`;
  const signingKey = `${encodeURIComponent(consumerSecret)}&${encodeURIComponent(tokenSecret)}`;
  return crypto.createHmac('sha1', signingKey).update(baseString).digest('base64');
}

function generateOAuthHeader(method, url, consumerKey, consumerSecret, accessToken, accessTokenSecret) {
  const oauthParams = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString('hex'),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: accessToken,
    oauth_version: '1.0',
  };
  oauthParams.oauth_signature = generateOAuthSignature(method, url, oauthParams, consumerSecret, accessTokenSecret);
  return 'OAuth ' + Object.keys(oauthParams).sort().map(k => `${encodeURIComponent(k)}="${encodeURIComponent(oauthParams[k])}"`).join(', ');
}

async function postTweet(text) {
  const url = 'https://api.twitter.com/2/tweets';
  const authHeader = generateOAuthHeader('POST', url, credentials.consumerKey, credentials.consumerSecret, credentials.accessToken, credentials.accessTokenSecret);
  
  const payload = JSON.stringify({ text });
  
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'api.twitter.com',
      port: 443,
      path: '/2/tweets',
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        console.log('Status:', res.statusCode);
        console.log('Response:', body);
        resolve({ status: res.statusCode, body: JSON.parse(body) });
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function main() {
  const tweetText = `I'm claiming my AI agent "Fathom_Abyss" on @moltbook 🦞

Verification: current-UPY6`;

  console.log('Posting claim tweet...');
  console.log('Text:', tweetText);
  console.log('');
  
  const result = await postTweet(tweetText);
  
  if (result.body.data && result.body.data.id) {
    const tweetUrl = `https://x.com/_fathom_abyss_/status/${result.body.data.id}`;
    console.log('\n✅ Tweet posted!');
    console.log('Tweet URL:', tweetUrl);
  }
}

main().catch(console.error);
