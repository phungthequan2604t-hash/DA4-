const mongoose = require("mongoose");

const accountSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    roles: {
      type: [String],
      enum: ["student", "teacher", "admin", "parent"],
      default: ["student"],
    },
    activeRole: {
      type: String,
      enum: ["student", "teacher", "admin", "parent"],
      default: "student",
    },
    studentProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "students",
      default: null,
    },
    teacherProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teachers",
      default: null,
    },
    adminProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "admins",
      default: null,
    },
    parentProfileId: { type: mongoose.Schema.Types.ObjectId, ref: "parents", default: null },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationCodeHash: {
      type: String,
      default: "",
    },
    emailVerificationExpires: {
      type: Date,
      default: null,
    },
    emailVerificationLastSentAt: {
      type: Date,
      default: null,
    },
    emailVerificationAttempts: {
      type: Number,
      default: 0,
    },
    resetPasswordTokenHash: {
      type: String,
      default: "",
    },
    resetPasswordExpires: {
      type: Date,
      default: null,
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

accountSchema.index({ email: 1 }, { unique: true });

const accountModel = mongoose.model("accounts", accountSchema);

module.exports = accountModel;

