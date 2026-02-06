require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-chai-matchers");
require("@nomicfoundation/hardhat-verify");
require("@openzeppelin/hardhat-upgrades");
// Load .env from root (two levels up from apps/backend)
require("dotenv").config({ path: '../../.env.local' });
require("dotenv").config({ path: '../../.env' });

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
    solidity: {
        version: "0.8.22",
        settings: {
            optimizer: {
                enabled: true,
                runs: 200,
            },
            viaIR: true,
        },
    },
    networks: {
        hardhat: {
            chainId: 31337,
            mining: {
                auto: true,
                interval: 0
            }
        },
        localhost: {
            url: "http://127.0.0.1:8545",
            chainId: 31337
        },
        base: {
            url: process.env.BASE_RPC_URL || "https://mainnet.base.org",
            accounts: process.env.FATHOM_EVM_PRIVATE_KEY ? [process.env.FATHOM_EVM_PRIVATE_KEY] : [],
        },
        baseSepolia: {
            url: process.env.BASE_SEPOLIA_RPC_URL || "https://base-sepolia-rpc.publicnode.com",
            accounts: process.env.FATHOM_EVM_PRIVATE_KEY ? [process.env.FATHOM_EVM_PRIVATE_KEY] : [],
        },
    },
    etherscan: {
        // Etherscan v2 API - single API key for all networks
        apiKey: process.env.BASESCAN_API_KEY || process.env.ETHERSCAN_API_KEY || "",
        customChains: [
            {
                network: "base",
                chainId: 8453,
                urls: {
                    apiURL: "https://api.basescan.org/v2/api",
                    browserURL: "https://basescan.org"
                }
            },
            {
                network: "baseSepolia",
                chainId: 84532,
                urls: {
                    apiURL: "https://api-sepolia.basescan.org/v2/api",
                    browserURL: "https://sepolia.basescan.org"
                }
            }
        ]
    },
    paths: {
        sources: "./contracts",
        tests: "./test",
        cache: "./cache",
        artifacts: "./artifacts"
    },
};
