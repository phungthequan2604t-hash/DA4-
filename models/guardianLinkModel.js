const mongoose = require("mongoose");
module.exports = mongoose.model("guardian_links", new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "students", required: true, index: true },
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: "parents", required: true, index: true },
  consentedBy: { type: String, enum: ["student", "guardian"], required: true },
  status: { type: String, enum: ["pending", "active", "revoked"], default: "pending" },
  permissions: { schedule: { type: Boolean, default: true }, grades: { type: Boolean, default: true }, reports: { type: Boolean, default: true }, attendance: { type: Boolean, default: true }, payments: { type: Boolean, default: true }, notifications: { type: Boolean, default: true } },
  consentedAt: Date, revokedAt: Date,
}, { timestamps: true }));
