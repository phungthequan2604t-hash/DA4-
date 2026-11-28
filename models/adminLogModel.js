const mongoose = require("mongoose");

const adminLogSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "admins",
      required: true,
    },
    adminName: {
      type: String,
      default: "",
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    targetType: {
      type: String,
      required: true,
      trim: true,
    },
    targetId: {
      type: String,
      default: "",
    },
    detail: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

const adminLogModel = mongoose.model("admin_logs", adminLogSchema);

module.exports = adminLogModel;

