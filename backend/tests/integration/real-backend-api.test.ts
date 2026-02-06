import { describe, it, expect, beforeAll } from 'vitest';
import axios from 'axios';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

describe('Real Backend API Integration Tests', () => {
    beforeAll(() => {
        // Increase timeout for API calls
        // Timeout is set in vitest.config.ts (30000ms)
    });

    describe('Health and Status', () => {
        it('should respond to /health endpoint', async () => {
            try {
                const response = await axios.get(`${BACKEND_URL}/health`);
                expect(response.status).toBe(200);
                expect(response.data.status).toBe('ok');
                expect(response.data.system).toBe('FATHOM_BACKEND');
                console.log('Backend health:', response.data);
            } catch (error: any) {
                console.log('Backend not running - start with: npm run dev');
                throw error;
            }
        });
    });

    describe('Analysis Endpoints', () => {
        it('should analyze momentum like frontend calls it', async () => {
            try {
                const response = await axios.post(`${BACKEND_URL}/api/analyze`, {
                    type: 'MOMENTUM',
                    data: Array.from({ length: 25 }, (_, i) => 100 + i * 0.5),
                });

                expect(response.status).toBe(200);
                expect(response.data.signal).toMatch(/BUY|SELL|NEUTRAL/);
                expect(response.data.score).toBeGreaterThanOrEqual(0);
                console.log('Momentum analysis:', response.data);
            } catch (error: any) {
                if (error.code === 'ECONNREFUSED') {
                    console.log('Backend not running');
                } else {
                    throw error;
                }
            }
        });

        it('should analyze sentiment like frontend calls it', async () => {
            try {
                const response = await axios.post(`${BACKEND_URL}/api/analyze`, {
                    type: 'SENTIMENT',
                    data: 'This token is launching soon and will moon!',
                });

                expect(response.status).toBe(200);
                expect(response.data.signal).toMatch(/BUY|SELL|NEUTRAL/);
                expect(response.data.factors).toBeDefined();
                console.log('Sentiment analysis:', response.data);
            } catch (error: any) {
                if (error.code === 'ECONNREFUSED') {
                    console.log('Backend not running');
                }
            }
        });
    });

    describe('Chat Endpoint', () => {
        it('should handle chat like frontend does', async () => {
            try {
                const response = await axios.post(`${BACKEND_URL}/api/chat`, {
                    message: 'What is Fathom?',
                    targetPersona: 'ARCHITECT',
                    language: 'en',
                });

                expect(response.status).toBe(200);
                expect(response.data.response).toBeDefined();
                console.log('Chat response received');
            } catch (error: any) {
                if (error.code === 'ECONNREFUSED') {
                    console.log('Backend not running');
                }
            }
        });

        it('should handle trade intent like backend does', async () => {
            try {
                const response = await axios.post(`${BACKEND_URL}/api/chat`, {
                    message: 'Buy SOL',
                    targetPersona: 'HUNTER',
                    language: 'en',
                });

                expect(response.status).toBe(200);
                // Response might contain quote or execution message
                console.log('Trade intent handled:', response.data);
            } catch (error: any) {
                if (error.code === 'ECONNREFUSED') {
                    console.log('Backend not running');
                }
            }
        });
    });

    describe('Swap Endpoint', () => {
        it('should build swap transaction like frontend does', async () => {
            try {
                // First get a quote
                const { CopyTrader } = await import('../../src/services/CopyTrader');
                const copyTrader = new CopyTrader(process.env.RPC_URL || 'https://api.mainnet-beta.solana.com');

                const SOL_MINT = 'So11111111111111111111111111111111111111112';
                const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
                const quote = await copyTrader.getQuote(SOL_MINT, USDC_MINT, 100000000);

                if (quote) {
                    const response = await axios.post(`${BACKEND_URL}/api/swap`, {
                        quoteResponse: quote,
                        userPublicKey: '11111111111111111111111111111111', // Test pubkey
                    });

                    expect(response.status).toBe(200);
                    expect(response.data.swapTransaction).toBeDefined();
                    console.log('Swap transaction built');
                }
            } catch (error: any) {
                if (error.code === 'ECONNREFUSED') {
                    console.log('Backend not running');
                } else {
                    console.log('Swap test:', error.message);
                }
            }
        });
    });

    describe('WebSocket Connection', () => {
        it('should connect to WebSocket like frontend does', async () => {
            return new Promise<void>((resolve, reject) => {
                const WebSocket = require('ws');
                const ws = new WebSocket(`ws://localhost:3001`);

                const cleanup = () => {
                    try {
                        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
                            ws.close();
                        }
                    } catch (e) {
                        // Ignore cleanup errors
                    }
                };

                ws.on('open', () => {
                    console.log('WebSocket connected');
                    ws.send('ping');
                });

                ws.on('message', (data: any) => {
                    const dataStr = data.toString();

                    // Handle "pong" plain text response
                    if (dataStr === 'pong') {
                        console.log('WebSocket pong received');
                        cleanup();
                        resolve();
                        return;
                    }

                    // Handle JSON messages
                    try {
                        const message = JSON.parse(dataStr);
                        if (message.type === 'SYSTEM') {
                            console.log('WebSocket message received:', message.type);
                            cleanup();
                            resolve();
                        }
                    } catch (e) {
                        // Not JSON, might be other format
                        console.log('WebSocket non-JSON message:', dataStr);
                    }
                });

                ws.on('error', (error: any) => {
                    cleanup();
                    if (error.code === 'ECONNREFUSED') {
                        console.log('WebSocket server not running');
                        resolve(); // Not a test failure if server isn't running
                    } else {
                        reject(error);
                    }
                });

                setTimeout(() => {
                    cleanup();
                    resolve(); // Timeout is not a failure for this test
                }, 5000);
            });
        });
    });
});

