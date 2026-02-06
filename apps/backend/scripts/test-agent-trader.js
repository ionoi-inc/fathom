"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const MockGnosisService_1 = require("../src/services/MockGnosisService");
const AgentTrader_1 = require("../src/services/AgentTrader");
async function main() {
    console.log("=== STARTING AGENT TRAINING ROUND SIMULATION ===\n");
    // 1. Initialize Mock Infrastructure
    const gnosis = new MockGnosisService_1.MockGnosisService();
    // 2. Initialize Agents
    const hunter = new AgentTrader_1.AgentTrader(gnosis, "ARCHITECT", "0xAgent1...");
    const architect = new AgentTrader_1.AgentTrader(gnosis, "HUNTER", "0xAgent2...");
    // 3. Fetch Active Markets
    // We need to cast or just know the IDs from the mock
    // In real app, we'd have gnosis.getAllMarkets()
    const marketIds = ['0xMockEthMarket', '0xMockGptMarket'];
    for (const id of marketIds) {
        const market = await gnosis.getMarket(id);
        if (!market)
            continue;
        console.log(`\n--- Processing Market: ${market.question} ---`);
        // Run Hunter
        await hunter.evaluateMarket(market);
        // Run Architect
        await architect.evaluateMarket(market);
    }
    console.log("\n=== SIMULATION COMPLETE ===");
}
main().catch(console.error);
