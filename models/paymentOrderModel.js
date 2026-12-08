const mongoose = require("mongoose");

const paymentOrderSchema = new mongoose.Schema(
  {
    orderCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    userRole: {
      type: String,
      enum: ["student", "teacher", "admin"],
      default: "student",
    },
    targetType: {
      type: String,
      enum: ["course", "session", "retake", "tutor_payout"],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    targetTitle: {
      type: String,
      default: "",
    },
    paymentMethod: {
      type: String,
      enum: ["vnd_bank", "vnd_vietqr", "metamask_token"],
      required: true,
    },
    baseAmountVnd: { type: Number, min: 0 },
    platformFeeVnd: { type: Number, min: 0 },
    platformFeeBps: { type: Number, min: 0, max: 500 },
    amountVnd: {
      type: Number,
      required: true,
      min: 0,
    },
    exchangeRateVndPerToken: {
      type: Number,
      default: 25000,
    },
    tokenSymbol: {
      type: String,
      default: "tUSDC",
    },
    tokenAddress: {
      type: String,
      default: "",
      lowercase: true,
    },
    tokenDecimals: {
      type: Number,
      default: 6,
    },
    tokenAmount: {
      type: String,
      default: "0",
    },
    tokenAmountUnits: {
      type: String,
      default: "0",
    },
    networkId: {
      type: Number,
      default: 31337,
    },
    networkName: {
      type: String,
      default: "",
    },
    contractAddress: {
      type: String,
      default: "",
      lowercase: true,
    },
    treasuryAddress: {
      type: String,
      default: "",
      lowercase: true,
    },
    payerWalletAddress: {
      type: String,
      default: "",
      lowercase: true,
    },
    txHash: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    bankReferenceCode: {
      type: String,
      default: "",
      trim: true,
    },
    proofImageUrl: {
      type: String,
      default: "",
      trim: true,
    },
    proofNote: {
      type: String,
      default: "",
      trim: true,
    },
    quoteExpiresAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: [
        "pending",
        "awaiting_verification",
        "confirming",
        "paid",
        "failed",
        "expired",
        "refund_requested",
        "refunded",
        "cancelled",
      ],
      default: "pending",
      index: true,
    },
    confirmations: {
      type: Number,
      default: 0,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    verifiedByAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "admins",
      default: null,
    },
    failureReason: {
      type: String,
      default: "",
    },
    refundReason: {
      type: String,
      default: "",
    },
    refundTxHash: {
      type: String,
      default: "",
    },
    refundedAt: {
      type: Date,
      default: null,
    },
    appliedToTarget: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

paymentOrderSchema.index(
  { txHash: 1 },
  {
    unique: true,
    partialFilterExpression: { txHash: { $exists: true, $gt: "" } },
  }
);

module.exports = mongoose.model("payment_orders", paymentOrderSchema);
