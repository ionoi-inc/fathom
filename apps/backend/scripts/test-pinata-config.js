require('dotenv').config({ path: '../.env' });

console.log("Checking Pinata credentials...");
console.log("");

const hasKey = !!process.env.PINATA_API_KEY;
const hasSecret = !!process.env.PINATA_API_SECRET;
const hasJWT = !!process.env.PINATA_JWT;

console.log("PINATA_API_KEY:", hasKey ? "✅ Set" : "❌ Not set");
console.log("PINATA_API_SECRET:", hasSecret ? "✅ Set" : "❌ Not set");
console.log("PINATA_JWT:", hasJWT ? "✅ Set" : "❌ Not set");
console.log("");

if (hasJWT) {
    console.log("✅ Script will use JWT token (takes precedence)");
} else if (hasKey && hasSecret) {
    console.log("✅ Script will use API Key + Secret");
} else {
    console.log("❌ Missing credentials! Need either:");
    console.log("   - PINATA_JWT, OR");
    console.log("   - PINATA_API_KEY + PINATA_API_SECRET");
}

console.log("");
console.log("Image path check:");
const path = require('path');
const fs = require('fs');
const imagePath = path.join(__dirname, "../../public/images/fathom-thinking-nft.png");
const imageExists = fs.existsSync(imagePath);
console.log("Path:", imagePath);
console.log("Exists:", imageExists ? "✅ Yes" : "❌ No");

