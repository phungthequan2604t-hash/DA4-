require("dotenv").config();
require("@nomicfoundation/hardhat-ethers");

module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    ...(process.env.BLOCKCHAIN_RPC_URL && process.env.DEPLOYER_PRIVATE_KEY
      ? {
          testnet: {
            url: process.env.BLOCKCHAIN_RPC_URL,
            chainId: Number(process.env.BLOCKCHAIN_CHAIN_ID || 11155111),
            accounts: [process.env.DEPLOYER_PRIVATE_KEY],
          },
        }
      : {}),
  },
};
