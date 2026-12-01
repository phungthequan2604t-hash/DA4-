const mongoose = require("mongoose");
module.exports = mongoose.model("support_tickets", new mongoose.Schema({
  openedById: { type: mongoose.Schema.Types.ObjectId, required: true, index: true }, openedByRole: { type: String, enum: ["student", "teacher", "admin"], required: true },
  category: { type: String, enum: ["support", "violation", "session", "payment", "refund"], required: true }, subject: { type: String, required: true, trim: true }, description: { type: String, required: true, trim: true }, sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "sessions", default: null }, paymentOrderId: { type: mongoose.Schema.Types.ObjectId, ref: "payment_orders", default: null },
  status: { type: String, enum: ["open", "reviewing", "approved", "rejected", "resolved"], default: "open", index: true }, messages: [{ authorId: mongoose.Schema.Types.ObjectId, role: String, body: String, createdAt: { type: Date, default: Date.now } }], history: [{ status: String, adminId: mongoose.Schema.Types.ObjectId, note: String, at: { type: Date, default: Date.now } }],
}, { timestamps: true }));
