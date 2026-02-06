import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RetakeLaunchScanner } from '../../src/services/retake-scanner/RetakeLaunchScanner';
import { ethers } from 'ethers';
import { IdentityService } from '../../src/services/IdentityService';

// Mock dependencies
vi.mock('ethers');
vi.mock('../../src/services/IdentityService');
import * as fs from 'fs';
vi.mock('fs', () => {
    const actual = vi.importActual('fs');
    return {
        ...actual,
        existsSync: vi.fn(() => false),
        mkdirSync: vi.fn(),
        readFileSync: vi.fn(),
        writeFileSync: vi.fn(),
    };
});

describe('RetakeLaunchScanner', () => {
    let scanner: RetakeLaunchScanner;
    let mockProvider: any; // Mocked ethers types
    let mockFeeLocker: any;
    let mockERC20: any;

    const RETAKE_WALLET = '0x407e95e25c5F8a8d9b5011505c259F640B3c5d89';
    const CLANKER_FEE_LOCKER = '0xF3622742b1E446D92e45E22923Ef11C2fcD55D68';
    const WETH_ADDRESS = '0x4200000000000000000000000000000000000006';

    beforeEach(() => {
        // Reset mocks
        vi.clearAllMocks();

        // Mock provider
        mockProvider = {
            getBlockNumber: vi.fn().mockResolvedValue(1000000),
        } as any;

        // Mock contracts
        mockFeeLocker = {
            queryFilter: vi.fn(),
        } as any;

        mockERC20 = {
            name: vi.fn(),
            symbol: vi.fn(),
            decimals: vi.fn(),
            totalSupply: vi.fn(),
        } as any;

        // Mock ethers.Contract constructor - wrap in vi.fn() to track calls, but keep constructor behavior
        const MockContract = vi.fn().mockImplementation(function(this: any, address: string, abi: any, provider: any) {
            if (address === CLANKER_FEE_LOCKER) {
                return mockFeeLocker;
            }
            return mockERC20;
        });
        (ethers.Contract as any) = MockContract;

        // Mock ethers.JsonRpcProvider constructor - wrap in vi.fn() to track calls
        const MockJsonRpcProvider = vi.fn().mockImplementation(function(this: any, rpcUrl?: string) {
            return mockProvider;
        });
        (ethers.JsonRpcProvider as any) = MockJsonRpcProvider;
    });

    describe('Initialization', () => {
        it('should initialize with correct contract addresses', () => {
            scanner = new RetakeLaunchScanner();
            expect(ethers.JsonRpcProvider).toHaveBeenCalled();
            expect(ethers.Contract).toHaveBeenCalledWith(
                CLANKER_FEE_LOCKER,
                expect.any(Array),
                mockProvider
            );
        });

        it('should load cache if exists', () => {
            (vi.mocked(fs.existsSync) as any).mockReturnValue(true);
            (vi.mocked(fs.readFileSync) as any).mockReturnValue(JSON.stringify({
                data: [],
                timestamp: Date.now() - 1000
            }));

            scanner = new RetakeLaunchScanner();
            expect(fs.readFileSync).toHaveBeenCalled();
        });
    });

    describe('scanLaunchedTokens', () => {
        beforeEach(() => {
            scanner = new RetakeLaunchScanner();
        });

        it('should query fee locker for tokens with fees for RETAKE wallet', async () => {
            // Mock storeFees events from fee locker
            const mockEvents = [
                {
                    args: {
                        feeOwner: RETAKE_WALLET,
                        token: '0x1111111111111111111111111111111111111111',
                        amount: ethers.parseEther('1.0'),
                    },
                    blockNumber: 999000,
                    transactionHash: '0xabc123',
                },
                {
                    args: {
                        feeOwner: RETAKE_WALLET,
                        token: '0x2222222222222222222222222222222222222222',
                        amount: ethers.parseEther('2.0'),
                    },
                    blockNumber: 999100,
                    transactionHash: '0xdef456',
                },
            ];

            mockFeeLocker.queryFilter = vi.fn().mockResolvedValue(mockEvents);

            // Mock ERC20 calls
            (mockERC20.name as any).mockResolvedValue('Test Token');
            (mockERC20.symbol as any).mockResolvedValue('TEST');
            (mockERC20.decimals as any).mockResolvedValue(18);

            const result = await scanner.scanLaunchedTokens();

            expect(mockFeeLocker.queryFilter).toHaveBeenCalled();
            expect(result).toHaveLength(2);
            expect(result[0].tokenAddress).toBe('0x1111111111111111111111111111111111111111');
            expect(result[0].tokenName).toBe('Test Token');
            expect(result[0].tokenSymbol).toBe('TEST');
        });

        it('should filter out tokens with zero fees', async () => {
            const mockEvents = [
                {
                    args: {
                        feeOwner: RETAKE_WALLET,
                        token: '0x1111111111111111111111111111111111111111',
                        amount: ethers.parseEther('1.0'),
                    },
                    blockNumber: 999000,
                },
                {
                    args: {
                        feeOwner: RETAKE_WALLET,
                        token: '0x2222222222222222222222222222222222222222',
                        amount: ethers.parseEther('0.0'), // Zero fees
                    },
                    blockNumber: 999100,
                },
            ];

            mockFeeLocker.queryFilter = vi.fn().mockResolvedValue(mockEvents);
            (mockERC20.name as any).mockResolvedValue('Test Token');
            (mockERC20.symbol as any).mockResolvedValue('TEST');
            (mockERC20.decimals as any).mockResolvedValue(18);

            const result = await scanner.scanLaunchedTokens();

            expect(result).toHaveLength(1); // Only one with fees
        });

        it('should handle errors gracefully when querying token metadata', async () => {
            const mockEvents = [
                {
                    args: {
                        feeOwner: RETAKE_WALLET,
                        token: '0x1111111111111111111111111111111111111111',
                        amount: ethers.parseEther('1.0'),
                    },
                    blockNumber: 999000,
                },
            ];

            mockFeeLocker.queryFilter = vi.fn().mockResolvedValue(mockEvents);
            (mockERC20.name as any).mockRejectedValue(new Error('Contract call failed'));

            const result = await scanner.scanLaunchedTokens();

            // Should return empty array or token with minimal data
            expect(result).toHaveLength(0);
        });
    });

    describe('enrichWithFarcasterProfile', () => {
        beforeEach(() => {
            scanner = new RetakeLaunchScanner();
        });

        it('should enrich token with creator Farcaster profile', async () => {
            const token = {
                tokenAddress: '0x1111111111111111111111111111111111111111',
                tokenName: 'Test Token',
                tokenSymbol: 'TEST',
                creatorWallet: '0x3333333333333333333333333333333333333333',
                launchedAt: Date.now() / 1000,
            };

            const mockFarcasterIdentity = {
                fid: 123,
                username: 'testuser',
                verifications: ['0x3333333333333333333333333333333333333333'],
                pfp_url: 'https://example.com/pfp.jpg',
            };

            (IdentityService.resolveWalletToUser as any).mockResolvedValue(mockFarcasterIdentity);

            const enriched = await scanner.enrichWithFarcasterProfile(token);

            expect(IdentityService.resolveWalletToUser).toHaveBeenCalledWith(token.creatorWallet);
            expect(enriched.creator?.farcaster?.fid).toBe(123);
            expect(enriched.creator?.farcaster?.username).toBe('testuser');
            expect(enriched.creator?.farcaster?.pfp_url).toBe('https://example.com/pfp.jpg');
        });

        it('should handle missing Farcaster profile gracefully', async () => {
            const token = {
                tokenAddress: '0x1111111111111111111111111111111111111111',
                tokenName: 'Test Token',
                tokenSymbol: 'TEST',
                creatorWallet: '0x3333333333333333333333333333333333333333',
                launchedAt: Date.now() / 1000,
            };

            (IdentityService.resolveWalletToUser as any).mockResolvedValue(null);

            const enriched = await scanner.enrichWithFarcasterProfile(token);

            expect(enriched.creator?.farcaster).toBeUndefined();
            expect(enriched.creator?.wallet).toBe(token.creatorWallet);
        });
    });

    describe('getLatestLaunches', () => {
        beforeEach(() => {
            scanner = new RetakeLaunchScanner();
        });

        it('should return cached launches if cache is valid', async () => {
            const cachedLaunches = [
                {
                    tokenAddress: '0x1111111111111111111111111111111111111111',
                    tokenName: 'Cached Token',
                    tokenSymbol: 'CACHED',
                    launchedAt: Date.now() / 1000 - 3600, // 1 hour ago
                },
            ];

            // Mock cache loading
            (vi.mocked(fs.existsSync) as any).mockReturnValue(true);
            (vi.mocked(fs.readFileSync) as any).mockReturnValue(JSON.stringify({
                data: cachedLaunches,
                timestamp: Date.now() - 1000, // Very recent
            }));

            scanner = new RetakeLaunchScanner();
            const result = await scanner.getLatestLaunches();

            expect(result).toEqual(cachedLaunches);
            // Should not query fee locker if cache is valid
            expect(mockFeeLocker.queryFilter).not.toHaveBeenCalled();
        });

        it('should refresh cache if expired and return fresh launches', async () => {
            (vi.mocked(fs.existsSync) as any).mockReturnValue(true);
            (vi.mocked(fs.readFileSync) as any).mockReturnValue(JSON.stringify({
                data: [],
                timestamp: Date.now() - 7200000, // 2 hours ago (expired)
            }));

            const mockEvents = [
                {
                    args: {
                        feeOwner: RETAKE_WALLET,
                        token: '0x1111111111111111111111111111111111111111',
                        amount: ethers.parseEther('1.0'),
                    },
                    blockNumber: 999000,
                },
            ];

            mockFeeLocker.queryFilter = vi.fn().mockResolvedValue(mockEvents);
            (mockERC20.name as any).mockResolvedValue('Fresh Token');
            (mockERC20.symbol as any).mockResolvedValue('FRESH');
            (mockERC20.decimals as any).mockResolvedValue(18);

            scanner = new RetakeLaunchScanner();
            const result = await scanner.getLatestLaunches(10);

            expect(mockFeeLocker.queryFilter).toHaveBeenCalled();
            expect(result.length).toBeGreaterThan(0);
        });

        it('should limit results to specified limit', async () => {
            const mockEvents = Array(20).fill(null).map((_, i) => ({
                args: {
                    feeOwner: RETAKE_WALLET,
                    token: `0x${i.toString().padStart(40, '0')}`,
                    amount: ethers.parseEther('1.0'),
                },
                blockNumber: 999000 + i,
            }));

            mockFeeLocker.queryFilter = vi.fn().mockResolvedValue(mockEvents);
            (mockERC20.name as any).mockResolvedValue('Test Token');
            (mockERC20.symbol as any).mockResolvedValue('TEST');
            (mockERC20.decimals as any).mockResolvedValue(18);

            const result = await scanner.getLatestLaunches(10);

            expect(result.length).toBeLessThanOrEqual(10);
        });
    });

    describe('findCreatorFromDeployment', () => {
        beforeEach(() => {
            scanner = new RetakeLaunchScanner();
        });

        it('should find creator wallet from token deployment transaction', async () => {
            const tokenAddress = '0x1111111111111111111111111111111111111111';
            const creatorWallet = '0x3333333333333333333333333333333333333333';

            // Mock transaction receipt with contract creation
            const mockReceipt = {
                from: creatorWallet,
                contractAddress: tokenAddress,
                blockNumber: 999000,
                timestamp: Date.now() / 1000,
            };

            // Add missing provider methods for findCreatorFromDeployment
            mockProvider.getCode = vi.fn().mockResolvedValue('0x1234'); // Contract has code
            mockProvider.getLogs = vi.fn().mockResolvedValue([
                {
                    transactionHash: '0xtx123',
                    address: tokenAddress,
                }
            ]);
            mockProvider.getTransactionReceipt = vi.fn().mockResolvedValue(mockReceipt);
            mockProvider.getTransaction = vi.fn().mockResolvedValue({
                from: creatorWallet,
                to: null, // Contract creation
            });

            const creator = await scanner.findCreatorFromDeployment(tokenAddress);

            expect(creator).toBe(creatorWallet);
        });

        it('should return null if creator cannot be found', async () => {
            const tokenAddress = '0x1111111111111111111111111111111111111111';

            (mockProvider.getTransactionReceipt as any) = vi.fn().mockRejectedValue(new Error('Not found'));

            const creator = await scanner.findCreatorFromDeployment(tokenAddress);

            expect(creator).toBeNull();
        });
    });
});
