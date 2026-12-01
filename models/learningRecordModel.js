const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "students", required: true, index: true },
  teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "teachers", required: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "sessions", default: null },
  type: { type: String, enum: ["goal", "report", "assignment", "submission", "grade"], required: true },
  title: { type: String, required: true, trim: true }, description: { type: String, default: "" },
  dueAt: Date, score: { type: Number, min: 0, max: 100 }, completedAt: Date,
  teacherComment: { type: String, default: "" }, tags: { type: [String], default: [] }, status: { type: String, enum: ["open", "submitted", "completed"], default: "open" },
}, { timestamps: true });
schema.index({ studentId: 1, type: 1, createdAt: -1 });
module.exports = mongoose.model("learning_records", schema);
