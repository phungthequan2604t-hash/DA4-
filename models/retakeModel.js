const mongoose = require("mongoose");

const retakeSchema = new mongoose.Schema(
  {
    studentID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "students",
      required: true,
      index: true,
    },
    originalCourseID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "courses",
      required: true,
    },
    originalTeacherID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teachers",
      required: true,
    },
    newTeacherID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teachers",
      required: true,
    },
    examSubmissionID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "exam_submissions",
      required: true,
      unique: true,
    },
    retakeDurationDays: {
      type: Number,
      default: 15,
    },
    retakeStartDate: {
      type: Date,
      default: Date.now,
    },
    retakeEndDate: {
      type: Date,
      required: true,
    },
    originalFee: {
      type: Number,
      required: true,
      min: 0,
    },
    discountPercent: {
      type: Number,
      default: 50,
    },
    finalFee: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "waived"],
      default: "pending",
    },
    paymentHistory: {
      type: [
        {
          amount: Number,
          method: { type: String, default: "standard" },
          note: String,
          paidAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    note: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["active", "completed", "cancelled"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

const retakeModel = mongoose.model("retake_enrollments", retakeSchema);

module.exports = retakeModel;
