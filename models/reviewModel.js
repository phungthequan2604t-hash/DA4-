const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    sessionID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "sessions",
      required: true,
    },
    reviewerRole: {
      type: String,
      enum: ["student", "teacher"],
      default: "student",
    },
    studentID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "students",
      required: true,
    },
    teacherID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teachers",
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      default: "",
      trim: true,
    },
    teacherReply: {
      type: String,
      default: "",
      trim: true,
    },
    teacherRepliedAt: {
      type: Date,
      default: null,
    },
    isReported: {
      type: Boolean,
      default: false,
    },
    isHidden: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

reviewSchema.index({ sessionID: 1, reviewerRole: 1 }, { unique: true });

const reviewModel = mongoose.model("reviews", reviewSchema);

module.exports = reviewModel;

