/**
 * Market Cap Simulator - Invariant Tests (TDD)
 * 
 * These tests define system truths that must hold regardless of implementation.
 * Written BEFORE implementation per TDD principles.
 */

import { describe, it, expect } from 'vitest';

// ============================================================================
// PURE MATH FUNCTIONS (will be extracted to MarketCapService)
// ============================================================================

/**
 * Calculate constant product k from reserves
 */
function calculateK(reserveToken: bigint, reserveETH: bigint): bigint {
    return reserveToken * reserveETH;
}

/**
 * Calculate current price (ETH per token)
 */
function calculatePrice(reserveToken: bigint, reserveETH: bigint): number {
    if (reserveToken === 0n) return 0;
    return Number(reserveETH) / Number(reserveToken);
}

/**
 * Calculate tokens bought for a given ETH input
 * Using constant product formula: ΔT = x - (k / (y + ETH_in))
 */
function calculateTokensBought(
    reserveToken: bigint,
    reserveETH: bigint,
    ethIn: bigint
): bigint {
    if (ethIn <= 0n) return 0n;
    const k = calculateK(reserveToken, reserveETH);
    const newReserveETH = reserveETH + ethIn;
    const newReserveToken = k / newReserveETH;
    return reserveToken - newReserveToken;
}

/**
 * Calculate new price after a swap
 */
function calculateNewPrice(
    reserveToken: bigint,
    reserveETH: bigint,
    ethIn: bigint
): number {
    const tokensBought = calculateTokensBought(reserveToken, reserveETH, ethIn);
    const newReserveToken = reserveToken - tokensBought;
    const newReserveETH = reserveETH + ethIn;
    return Number(newReserveETH) / Number(newReserveToken);
}

/**
 * Calculate ETH required to reach a target price
 * Solving: P_target = (y + ETH_in) / (x - ΔT)
 * Where ΔT = x - k/(y + ETH_in)
 * 
 * Rearranging: ETH_in = sqrt(k * P_target) - y
 */
function calculateEthForTargetPrice(
    reserveToken: bigint,
    reserveETH: bigint,
    targetPrice: number
): bigint {
    const k = Number(calculateK(reserveToken, reserveETH));
    const sqrtKP = Math.sqrt(k * targetPrice);
    const ethIn = sqrtKP - Number(reserveETH);
    return ethIn > 0 ? BigInt(Math.floor(ethIn)) : 0n;
}

/**
 * Calculate target price from target market cap
 */
function calculateTargetPrice(targetMcap: number, circulatingSupply: bigint): number {
    if (circulatingSupply === 0n) return 0;
    return targetMcap / Number(circulatingSupply);
}

// ============================================================================
// INVARIANT TESTS
// ============================================================================

describe('Market Cap Simulator - Invariant Tests', () => {
    // Test data: realistic pool state
    const RESERVE_TOKEN = 1_000_000n * 10n ** 18n;  // 1M tokens
    const RESERVE_ETH = 100n * 10n ** 18n;          // 100 ETH
    const TOTAL_SUPPLY = 10_000_000n * 10n ** 18n;  // 10M total supply
    const CIRCULATING = 8_000_000n * 10n ** 18n;    // 8M circulating

    describe('Constant Product Invariant', () => {
        it('k = reserveToken * reserveETH', () => {
            const k = calculateK(RESERVE_TOKEN, RESERVE_ETH);
            expect(k).toBe(RESERVE_TOKEN * RESERVE_ETH);
        });

        it('k remains constant after any swap (integer math allows small variance)', () => {
            const kBefore = calculateK(RESERVE_TOKEN, RESERVE_ETH);
            const ethIn = 10n * 10n ** 18n; // 10 ETH

            const tokensBought = calculateTokensBought(RESERVE_TOKEN, RESERVE_ETH, ethIn);
            const newReserveToken = RESERVE_TOKEN - tokensBought;
            const newReserveETH = RESERVE_ETH + ethIn;

            const kAfter = calculateK(newReserveToken, newReserveETH);

            // Due to integer division, k may decrease slightly but never increase
            expect(kAfter).toBeLessThanOrEqual(kBefore);
            // Variance should be minimal (less than 0.01%)
            const variance = Number(kBefore - kAfter) / Number(kBefore);
            expect(variance).toBeLessThan(0.0001);
        });
    });

    describe('Price Invariants', () => {
        it('price = reserveETH / reserveToken', () => {
            const price = calculatePrice(RESERVE_TOKEN, RESERVE_ETH);
            const expected = Number(RESERVE_ETH) / Number(RESERVE_TOKEN);
            expect(price).toBeCloseTo(expected, 15);
        });

        it('price increases monotonically with ETH input', () => {
            const ethInputs = [1n, 10n, 50n, 100n].map(x => x * 10n ** 18n);
            let prevPrice = calculatePrice(RESERVE_TOKEN, RESERVE_ETH);

            for (const ethIn of ethInputs) {
                const newPrice = calculateNewPrice(RESERVE_TOKEN, RESERVE_ETH, ethIn);
                expect(newPrice).toBeGreaterThan(prevPrice);
                prevPrice = newPrice;
            }
        });

        it('price cannot go negative', () => {
            // Even with huge ETH input, price stays positive
            const hugeEth = 1_000_000n * 10n ** 18n;
            const price = calculateNewPrice(RESERVE_TOKEN, RESERVE_ETH, hugeEth);
            expect(price).toBeGreaterThan(0);
        });
    });

    describe('Token Bought Invariants', () => {
        it('tokensBought is always less than reserveToken', () => {
            // Even with infinite ETH, can't buy ALL tokens (asymptotic)
            const hugeEth = 1_000_000n * 10n ** 18n;
            const tokensBought = calculateTokensBought(RESERVE_TOKEN, RESERVE_ETH, hugeEth);
            expect(tokensBought).toBeLessThan(RESERVE_TOKEN);
        });

        it('tokensBought is 0 when ethIn is 0', () => {
            const tokensBought = calculateTokensBought(RESERVE_TOKEN, RESERVE_ETH, 0n);
            expect(tokensBought).toBe(0n);
        });

        it('tokensBought increases with ethIn', () => {
            const eth1 = 10n * 10n ** 18n;
            const eth2 = 20n * 10n ** 18n;

            const bought1 = calculateTokensBought(RESERVE_TOKEN, RESERVE_ETH, eth1);
            const bought2 = calculateTokensBought(RESERVE_TOKEN, RESERVE_ETH, eth2);

            expect(bought2).toBeGreaterThan(bought1);
        });
    });

    describe('Target Price Simulation Invariants', () => {
        it('computed ETH input produces target price (within tolerance)', () => {
            const currentPrice = calculatePrice(RESERVE_TOKEN, RESERVE_ETH);
            const targetPrice = currentPrice * 2; // Double the price

            const ethRequired = calculateEthForTargetPrice(RESERVE_TOKEN, RESERVE_ETH, targetPrice);
            const achievedPrice = calculateNewPrice(RESERVE_TOKEN, RESERVE_ETH, ethRequired);

            // Should be within 1% of target due to integer rounding
            const tolerance = targetPrice * 0.01;
            expect(Math.abs(achievedPrice - targetPrice)).toBeLessThan(tolerance);
        });

        it('returns 0 ETH if target price is below current price', () => {
            const currentPrice = calculatePrice(RESERVE_TOKEN, RESERVE_ETH);
            const lowerPrice = currentPrice * 0.5; // Half the price

            const ethRequired = calculateEthForTargetPrice(RESERVE_TOKEN, RESERVE_ETH, lowerPrice);
            expect(ethRequired).toBe(0n);
        });

        it('target market cap correctly derives target price', () => {
            const targetMcap = 1000; // 1000 ETH market cap
            const targetPrice = calculateTargetPrice(targetMcap, CIRCULATING);

            const expectedPrice = targetMcap / Number(CIRCULATING);
            expect(targetPrice).toBeCloseTo(expectedPrice, 15);
        });
    });

    describe('Edge Cases', () => {
        it('handles zero reserves gracefully', () => {
            expect(calculatePrice(0n, RESERVE_ETH)).toBe(0);
            expect(calculateK(0n, RESERVE_ETH)).toBe(0n);
        });

        it('handles very small ETH inputs', () => {
            const tinyEth = 1n; // 1 wei
            const tokensBought = calculateTokensBought(RESERVE_TOKEN, RESERVE_ETH, tinyEth);
            expect(tokensBought).toBeGreaterThanOrEqual(0n);
        });

        it('handles very large token supplies', () => {
            const hugeSupply = 10n ** 30n; // Quadrillion tokens
            const price = calculateTargetPrice(1000, hugeSupply);
            expect(price).toBeGreaterThan(0);
            expect(Number.isFinite(price)).toBe(true);
        });
    });
});
