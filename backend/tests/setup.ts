// Test setup file
// This runs before all tests

// Mock environment variables
process.env.BABYLON_API_KEY = 'test-api-key';
process.env.BABYLON_API_URL = 'https://api.babylon.market';
process.env.SOLANA_RPC_URL = 'https://api.mainnet-beta.solana.com';
process.env.OPENAI_API_KEY = 'test-openai-key';
process.env.GEMINI_API_KEY = 'test-gemini-key';

// Vitest timeout is configured in vitest.config.ts
// No need to set timeout here - vitest handles it via config

// Suppress console logs during tests (optional)
// global.console = {
//   ...console,
//   log: jest.fn(),
//   debug: jest.fn(),
//   info: jest.fn(),
//   warn: jest.fn(),
//   error: jest.fn(),
// };

