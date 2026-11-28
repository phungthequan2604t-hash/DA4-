const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    conversationKey: {
      type: String,
      required: true,
      index: true,
    },
    studentID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "students",
      required: true,
    },
    teacherID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teachers",
      required: true,
    },
    sessionID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "sessions",
      default: null,
    },
    senderRole: {
      type: String,
      enum: ["student", "teacher"],
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const messageModel = mongoose.model("messages", messageSchema);

module.exports = messageModel;

