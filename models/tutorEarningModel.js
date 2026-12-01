const mongoose = require("mongoose");

const tutorEarningSchema = new mongoose.Schema(
  {
    teacherID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teachers",
      required: true,
      index: true,
    },
    sourceType: {
      type: String,
      enum: ["session", "course", "bonus", "deduction", "weekly_top_reward"],
      required: true,
    },
    sourceId: {
      type: String,
      default: "",
    },
    periodKey: {
      type: String,
      default: "",
      index: true,
    },
    grossAmountVnd: {
      type: Number,
      default: 0,
    },
    bonusAmountVnd: {
      type: Number,
      default: 0,
    },
    deductionAmountVnd: {
      type: Number,
      default: 0,
    },
    netAmountVnd: {
      type: Number,
      default: 0,
    },
    tier: {
      type: String,
      enum: ["Bronze", "Silver", "Gold", "Diamond"],
      default: "Bronze",
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    evidenceNote: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["pending", "approved", "paid", "disputed", "waived"],
      default: "approved",
      index: true,
    },
    disputeStatus: {
      type: String,
      enum: ["none", "appealing", "resolved_kept", "resolved_waived"],
      default: "none",
    },
    appealReason: {
      type: String,
      default: "",
    },
    adminResolutionNote: {
      type: String,
      default: "",
    },
    verifiedByAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "admins",
      default: null,
    },
    payoutId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "tutor_payouts",
      default: null,
    },
  },
  { timestamps: true }
);

const tutorPayoutSchema = new mongoose.Schema(
  {
    payoutCode: {
      type: String,
      required: true,
      unique: true,
    },
    teacherID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teachers",
      required: true,
      index: true,
    },
    earningIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "tutor_earnings" }],
    totalAmountVnd: {
      type: Number,
      required: true,
      min: 0,
    },
    method: {
      type: String,
      enum: ["vnd_bank", "metamask_token"],
      default: "vnd_bank",
    },
    recipientBankInfo: {
      type: String,
      default: "",
    },
    recipientWalletAddress: {
      type: String,
      default: "",
      lowercase: true,
    },
    tokenSymbol: {
      type: String,
      default: "",
    },
    tokenAmount: {
      type: String,
      default: "",
    },
    networkId: {
      type: Number,
      default: 0,
    },
    txHash: {
      type: String,
      default: "",
      lowercase: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "paid", "rejected"],
      default: "pending",
      index: true,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "admins",
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    note: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

const TutorEarning = mongoose.model("tutor_earnings", tutorEarningSchema);
const TutorPayout = mongoose.model("tutor_payouts", tutorPayoutSchema);

module.exports = { TutorEarning, TutorPayout };
