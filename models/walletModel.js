const mongoose = require("mongoose");

const walletSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    userRole: {
      type: String,
      enum: ["student", "teacher", "admin"],
      required: true,
    },
    walletAddress: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    networkId: {
      type: Number,
      default: 31337,
    },
    networkName: {
      type: String,
      default: "Localhost / Hardhat",
    },
    nonce: {
      type: String,
      default: "",
    },
    nonceExpiresAt: {
      type: Date,
      default: null,
    },
    signedMessage: {
      type: String,
      default: "",
    },
    signature: {
      type: String,
      default: "",
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["pending_signature", "linked", "disconnected"],
      default: "pending_signature",
    },
    linkedAt: {
      type: Date,
      default: null,
    },
    disconnectedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

walletSchema.index({ userId: 1, userRole: 1 }, { unique: true });
walletSchema.index(
  { walletAddress: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "linked", isVerified: true },
  }
);

module.exports = mongoose.model("blockchain_wallets", walletSchema);
