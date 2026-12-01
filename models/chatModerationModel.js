const mongoose = require("mongoose");

const chatViolationSchema = new mongoose.Schema(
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
    userName: {
      type: String,
      default: "",
    },
    userEmail: {
      type: String,
      default: "",
    },
    messageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "messages",
      default: null,
    },
    channelType: {
      type: String,
      enum: ["direct", "community"],
      default: "community",
    },
    matchedWords: {
      type: [String],
      default: [],
    },
    snippet: {
      type: String,
      default: "",
    },
    actionTaken: {
      type: String,
      enum: ["filtered", "warned", "chat_muted", "community_banned", "deleted"],
      default: "filtered",
    },
    note: {
      type: String,
      default: "",
    },
    createdByAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "admins",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const chatRestrictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    userRole: {
      type: String,
      enum: ["student", "teacher", "admin"],
      required: true,
    },
    warningsCount: {
      type: Number,
      default: 0,
    },
    chatMutedUntil: {
      type: Date,
      default: null,
    },
    communityBannedUntil: {
      type: Date,
      default: null,
    },
    blockedUsers: {
      type: [
        {
          userId: String,
          userRole: String,
          blockedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    lastReason: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

chatRestrictionSchema.index({ userId: 1, userRole: 1 }, { unique: true });

const ChatViolation = mongoose.model("chat_violations", chatViolationSchema);
const ChatRestriction = mongoose.model("chat_restrictions", chatRestrictionSchema);

module.exports = { ChatViolation, ChatRestriction };
