const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "accounts",
      default: null,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    favoriteTeachers: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "teachers",
      default: [],
    },
    searchHistory: {
      type: [
        {
          query: String,
          tag: String,
          subject: String,
          teachingMode: String,
          searchedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      default: "student",
    },
    avatar: {
      type: String,
      default: "",
    },
    phone: {
      type: String,
      default: "",
    },
    studentCode: {
      type: String,
      default: "",
    },
    major: {
      type: String,
      default: "",
    },
    gradeLevel: {
      type: String,
      default: "",
    },
    learningGoals: {
      type: String,
      default: "",
    },
    desiredSubjects: {
      type: [String],
      default: [],
    },
    preferredMode: {
      type: String,
      enum: ["online", "offline", "both", ""],
      default: "both",
    },
    preferredSchedule: {
      days: { type: [String], default: [] },
      timeSlot: { type: String, default: "" },
    },
    learningTags: {
      type: [String],
      default: [],
    },
    surveyAnswers: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    bio: {
      type: String,
      default: "",
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const studentModel = mongoose.model("students", studentSchema);

module.exports = studentModel;