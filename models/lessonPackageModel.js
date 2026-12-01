const mongoose = require("mongoose");
module.exports = mongoose.model("lesson_packages", new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "students", required: true, index: true }, teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "teachers", required: true },
  kind: { type: String, enum: ["5", "10", "20", "monthly"], required: true }, totalLessons: { type: Number, required: true }, remainingLessons: { type: Number, required: true },
  validUntil: Date, status: { type: String, enum: ["pending_payment", "active", "expired", "exhausted", "cancelled"], default: "pending_payment" },
  paymentOrderId: { type: mongoose.Schema.Types.ObjectId, ref: "payment_orders", default: null }, activatedAt: Date,
  usage: [{ sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "sessions" }, usedAt: Date }],
}, { timestamps: true }));
