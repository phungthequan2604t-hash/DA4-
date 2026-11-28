const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema(
  {
    reporterRole: {
      type: String,
      enum: ["student", "teacher"],
      required: true,
    },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    reporterName: {
      type: String,
      default: "",
    },
    targetType: {
      type: String,
      enum: ["teacher", "student", "session", "review", "message"],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    targetName: {
      type: String,
      default: "",
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "reviewing", "resolved", "dismissed"],
      default: "pending",
    },
    adminNote: {
      type: String,
      default: "",
      trim: true,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "admins",
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const reportModel = mongoose.model("reports", reportSchema);

module.exports = reportModel;

