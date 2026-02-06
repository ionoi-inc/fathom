
// Inspect plugin-sql exports
console.log('Inspecting @elizaos/plugin-sql...');
try {
    const pkg = require('@elizaos/plugin-sql');
    if (pkg.plugin && pkg.plugin.schema) {
        // console.log('Schema tables:', Object.keys(pkg.plugin.schema));
        // Inspect rooms table definition if possible
        const rooms = pkg.plugin.schema.rooms;
        console.log('Rooms Schema keys:', Object.keys(rooms || {}));
        // Try to see columns?
        // Drizzle table structure usually has columns 
        // Iterate and print string representation?
    }
} catch (err) {
    console.error('Require failed:', err);
}

// Try dynamic import (ESM)
(async () => {
    try {
        const pkgEsm = await import('@elizaos/plugin-sql');
        console.log('ESM Keys:', Object.keys(pkgEsm));
        console.log('ESM Schema:', pkgEsm.schema);
    } catch (err) {
        console.error('Import failed:', err);
    }
})();
