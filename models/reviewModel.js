const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    sessionID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "sessions",
      default: null,
    },
    courseID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "courses",
      default: null,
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
    criteria: {
      teachingQuality: { type: Number, min: 1, max: 5, default: 5 },
      communication: { type: Number, min: 1, max: 5, default: 5 },
      attitude: { type: Number, min: 1, max: 5, default: 5 },
      supportLevel: { type: Number, min: 1, max: 5, default: 5 },
      effectiveness: { type: Number, min: 1, max: 5, default: 5 },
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

reviewSchema.index(
  { sessionID: 1, reviewerRole: 1 },
  {
    unique: true,
    partialFilterExpression: { sessionID: { $type: "objectId" } },
  }
);
reviewSchema.index(
  { courseID: 1, studentID: 1, reviewerRole: 1 },
  {
    unique: true,
    partialFilterExpression: { courseID: { $type: "objectId" } },
  }
);

const reviewModel = mongoose.model("reviews", reviewSchema);

module.exports = reviewModel;
