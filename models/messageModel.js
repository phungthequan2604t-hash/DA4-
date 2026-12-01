const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    channelType: {
      type: String,
      enum: ["direct", "community"],
      default: "direct",
      index: true,
    },
    conversationKey: {
      type: String,
      required: true,
      index: true,
    },
    studentID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "students",
      default: null,
    },
    teacherID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teachers",
      default: null,
    },
    sessionID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "sessions",
      default: null,
    },
    senderRole: {
      type: String,
      enum: ["student", "teacher", "admin"],
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    senderName: {
      type: String,
      default: "",
    },
    senderAvatar: {
      type: String,
      default: "",
    },
    recipientRole: {
      type: String,
      enum: ["student", "teacher", "admin", ""],
      default: "",
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    hasBadWords: {
      type: Boolean,
      default: false,
    },
    matchedBadWords: {
      type: [String],
      default: [],
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    isReported: {
      type: Boolean,
      default: false,
    },
    reportCount: {
      type: Number,
      default: 0,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedByAdmin: {
      type: Boolean,
      default: false,
    },
    deletedReason: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

const messageModel = mongoose.model("messages", messageSchema);

module.exports = messageModel;
