
const { v5: uuidv5 } = require('uuid');

// Eliza defaults (usually uses a custom namespace or URL namespace)
// Try URL namespace first
const NAMESPACE_URL = uuidv5.URL;
const NAMESPACE_DNS = uuidv5.DNS;

// Or verified from Eliza source: 00000000-0000-0000-0000-000000000000 ?
// Source: const settings = { ... }; stringToUuid uses sha1 hash + uuid formatting.
// It might be difficult to replicate exact algo without @elizaos/core.
// But I can try standard v5.

console.log('--- UUID CHECKS ---');
const names = ['Fathom', 'Abyss', 'The Architect', 'The Hunter'];

names.forEach(name => {
    console.log(`Name: ${name}`);
    console.log(`  v5(URL): ${uuidv5(name, NAMESPACE_URL)}`);
    console.log(`  v5(DNS): ${uuidv5(name, NAMESPACE_DNS)}`);
});

// Check strict log ID 3c507d35-c8f8-0778-ac58-14cb5c744335
// Check log ID e47dd76e-71b2-46e6-b78b-ad81ec3b0468
