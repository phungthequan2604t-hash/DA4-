const mongoose = require("mongoose");

const blockchainTransactionSchema = new mongoose.Schema(
  {
    txHash: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "payment_orders",
      default: null,
    },
    orderCode: {
      type: String,
      default: "",
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    userRole: {
      type: String,
      enum: ["student", "teacher", "admin", "system"],
      default: "student",
    },
    txType: {
      type: String,
      enum: ["payment", "certificate", "refund", "payout"],
      default: "payment",
    },
    walletAddress: {
      type: String,
      default: "",
      lowercase: true,
    },
    toAddress: {
      type: String,
      default: "",
      lowercase: true,
    },
    contractAddress: {
      type: String,
      default: "",
      lowercase: true,
    },
    tokenAddress: {
      type: String,
      default: "",
      lowercase: true,
    },
    tokenSymbol: {
      type: String,
      default: "tUSDC",
    },
    tokenAmount: {
      type: String,
      default: "0",
    },
    amountVnd: {
      type: Number,
      default: 0,
    },
    networkId: {
      type: Number,
      default: 31337,
    },
    networkName: {
      type: String,
      default: "",
    },
    explorerTxUrl: {
      type: String,
      default: "",
    },
    blockNumber: {
      type: Number,
      default: 0,
    },
    gasUsed: {
      type: String,
      default: "0",
    },
    gasFeeNative: {
      type: String,
      default: "0",
    },
    confirmations: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "failed", "expired", "refunded"],
      default: "pending",
      index: true,
    },
    errorMessage: {
      type: String,
      default: "",
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("blockchain_transactions", blockchainTransactionSchema);
