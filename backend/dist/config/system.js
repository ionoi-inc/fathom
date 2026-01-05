"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SystemConfig = void 0;
exports.SystemConfig = {
    // Agents can read this to determine if they should reduce fees upon user request.
    // Agents can conceptually 'vote' to change this file via PRs.
    fees: {
        tradingFeeBps: 50, // 0.5%
        subscriptionMonthly: 20, // USDC
        burnRate: 0.1 // 10% of fees burned
    },
    limits: {
        maxTradeSize: 100 // SOL
    }
};
