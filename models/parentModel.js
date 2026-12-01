const mongoose = require("mongoose");
module.exports = mongoose.model("parents", new mongoose.Schema({
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: "accounts", required: true, unique: true },
  name: { type: String, required: true, trim: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true }));
