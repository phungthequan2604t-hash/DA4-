const mongoose = require("mongoose");
module.exports = mongoose.model("learning_materials", new mongoose.Schema({
  teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "teachers", required: true, index: true }, studentId: { type: mongoose.Schema.Types.ObjectId, ref: "students", default: null, index: true },
  subject: { type: String, required: true, trim: true, index: true }, title: { type: String, required: true, trim: true }, description: { type: String, default: "" }, fileUrl: { type: String, required: true }, tags: { type: [String], default: [] }, favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: "students" }],
}, { timestamps: true }));
