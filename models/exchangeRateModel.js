const mongoose = require("mongoose");

const exchangeRateSchema = new mongoose.Schema(
  {
    tokenSymbol: {
      type: String,
      required: true,
      trim: true,
      default: "tUSDC",
    },
    tokenName: {
      type: String,
      default: "DA4 Test USD Coin",
    },
    tokenAddress: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    decimals: {
      type: Number,
      default: 6,
    },
    vndPerToken: {
      type: Number,
      required: true,
      default: 25000,
      min: 1,
    },
    networkId: {
      type: Number,
      required: true,
      default: 31337,
    },
    networkName: {
      type: String,
      default: "Hardhat Localhost",
    },
    rpcUrl: {
      type: String,
      default: "http://127.0.0.1:8545",
    },
    explorerUrl: {
      type: String,
      default: "",
    },
    paymentContractAddress: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    certificateContractAddress: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    treasuryAddress: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    confirmationsRequired: {
      type: Number,
      default: 1,
      min: 1,
    },
    isTestnet: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    disclaimer: {
      type: String,
      default: "Token thử nghiệm (Testnet/Localhost) phục vụ đồ án DA4, không có giá trị tiền thật.",
    },
    updatedBy: {
      type: String,
      default: "system",
    },
  },
  { timestamps: true }
);

exchangeRateSchema.index({ networkId: 1, tokenSymbol: 1 }, { unique: true });

module.exports = mongoose.model("exchange_rates", exchangeRateSchema);
