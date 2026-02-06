
import { Wallet, JsonRpcProvider } from 'ethers';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const RPC_URL = process.env.BASE_RPC_URL || process.env.RPC_URL || 'https://mainnet.base.org';
const provider = new JsonRpcProvider(RPC_URL);

// FATHOM (Architect) - Protocol Management
const FATHOM_PK = process.env.FATHOM_EVM_PRIVATE_KEY;
export const FathomWallet = FATHOM_PK ? new Wallet(FATHOM_PK, provider) : null;

// ABYSS (Hunter) - Trade Execution
const ABYSS_PK = process.env.ABYSS_EVM_PRIVATE_KEY;
export const AbyssWallet = ABYSS_PK ? new Wallet(ABYSS_PK, provider) : null;

export const AGENT_CONFIG = {
    rpc: RPC_URL,
    fathomAddress: FathomWallet ? FathomWallet.address : '0x0000000000000000000000000000000000000000',
    abyssAddress: AbyssWallet ? AbyssWallet.address : '0x0000000000000000000000000000000000000000'
};
