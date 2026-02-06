"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supabase_js_1 = require("@supabase/supabase-js");
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
// Load environment variables
const backendDir = path_1.default.resolve(__dirname, '..', '..'); // Go up to root of backend from scripts/
dotenv_1.default.config({ path: path_1.default.join(backendDir, '.env.local') });
dotenv_1.default.config({ path: path_1.default.join(backendDir, '.env') });
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
// MUST use Service Key to bypass RLS and delete rows
const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('❌ Missing Supabase credentials. Ensure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are set.');
    process.exit(1);
}
const supabase = (0, supabase_js_1.createClient)(SUPABASE_URL, SUPABASE_KEY);
async function cleanupDuplicates(table, idColumn = 'id') {
    console.log(`\n🔍 Checking for duplicates in table: ${table}...`);
    // 1. Fetch all rows (warning: efficient mainly for small-medium datasets)
    const { data: rows, error } = await supabase
        .from(table)
        .select('*');
    if (error) {
        console.error(`❌ Error fetching ${table}:`, error.message);
        return;
    }
    if (!rows || rows.length === 0) {
        console.log(`✅ No rows found in ${table}.`);
        return;
    }
    // 2. Group by ID
    const groups = {};
    for (const row of rows) {
        const id = row[idColumn];
        if (!groups[id]) {
            groups[id] = [];
        }
        groups[id].push(row);
    }
    // 3. Identify duplicates
    let duplicateCount = 0;
    let deletedCount = 0;
    for (const id in groups) {
        const group = groups[id];
        if (group.length > 1) {
            duplicateCount++;
            console.log(`⚠️  Found ${group.length} records for ID: ${id}`);
            // Sort by creation time (descending) - Keep the NEWEST
            // Assuming 'createdAt' or 'created_at' exists, otherwise likely just arbitrary
            group.sort((a, b) => {
                const tA = new Date(a.createdAt || a.created_at || 0).getTime();
                const tB = new Date(b.createdAt || b.created_at || 0).getTime();
                return tB - tA; // Newest first
            });
            // Keep the first (newest), delete the rest
            const toKeep = group[0];
            const toDelete = group.slice(1);
            console.log(`   Keeping record created at: ${toKeep.createdAt || toKeep.created_at || 'unknown'}`);
            for (const item of toDelete) {
                // Use internal Row ID if available (often not exposed cleanly in Eliza schema unless 'uuid' column exists separate from 'id')
                // Eliza schema usually makes 'id' the primary key. If 'id' is verified distinct in DB but duplicate in logic, that's one thing.
                // BUT: Eliza adapters usually use 'id' (UUID) as Primary Key.
                // IF Supabase allowed duplicates, it means 'id' is NOT the Primary Key, or we are talking about logical duplicates.
                // However, "Cannot coerce result to single JSON object" means the query `SELECT * FROM table WHERE id = ?` returned multiple rows.
                // This implies 'id' is NOT unique constraint in the DB schema? Or RLS is weird.
                // We will try deleting by matching ALL fields or just internal postgres row ID if we can get it?
                // Supabase JS client doesn't expose hidden row ID easily.
                // If the table allows duplicates on 'id', we have to delete extremely carefully.
                // We risk deleting ALL of them if we saying "DELETE WHERE id = X".
                // STRATEGY: Delete ALL rows with this ID, then re-insert the ONE we want to keep.
                // This is safer than trying to delete "the other ones" if we can't distinguish them unique via query.
            }
            // Safe Swap Strategy
            try {
                // 1. Delete ALL with this ID
                await supabase.from(table).delete().eq(idColumn, id);
                // 2. Insert the KEEPER back
                await supabase.from(table).insert(toKeep);
                console.log(`   ✅ Fixed ID: ${id} (Deleted ${toDelete.length} duplicates)`);
                deletedCount += toDelete.length;
            }
            catch (err) {
                console.error(`   ❌ Failed to fix ID ${id}:`, err.message);
            }
        }
    }
    if (duplicateCount === 0) {
        console.log(`✅ No duplicates found in ${table}.`);
    }
    else {
        console.log(`🎉 Cleanup complete for ${table}. Removed ${deletedCount} duplicate rows.`);
    }
}
async function run() {
    console.log('🧹 Starting Supabase Cleanup Script...');
    // Cleanup key tables
    await cleanupDuplicates('rooms');
    await cleanupDuplicates('accounts');
    // await cleanupDuplicates('memories'); // Memories might be too huge to fetch all, and usually handled by ID
    console.log('\n✨ Database cleanup finished.');
}
run().catch(console.error);
