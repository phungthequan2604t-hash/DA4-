const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["mcq", "essay"],
      default: "mcq",
    },
    questionText: {
      type: String,
      required: true,
      trim: true,
    },
    options: {
      type: [String],
      default: [],
    },
    correctOptionIndex: {
      type: Number,
      default: 0,
    },
    essayKeywords: {
      type: [String],
      default: [],
    },
    points: {
      type: Number,
      default: 10,
      min: 1,
    },
  },
  { _id: false }
);

const examSchema = new mongoose.Schema(
  {
    courseID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "courses",
      required: true,
      index: true,
    },
    teacherID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teachers",
      required: true,
    },
    createdByRole: {
      type: String,
      enum: ["teacher", "admin"],
      default: "teacher",
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    durationMinutes: {
      type: Number,
      default: 30,
      min: 5,
      max: 180,
    },
    passingScore: {
      type: Number,
      default: 60,
      min: 1,
      max: 100,
    },
    questions: {
      type: [questionSchema],
      default: [],
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const examSubmissionSchema = new mongoose.Schema(
  {
    examID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "exams",
      required: true,
    },
    courseID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "courses",
      required: true,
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
    answers: {
      type: [
        {
          questionIndex: Number,
          selectedOption: Number,
          essayAnswer: String,
          earnedPoints: Number,
          isCorrect: Boolean,
        },
      ],
      default: [],
    },
    rawPoints: {
      type: Number,
      default: 0,
    },
    maxPoints: {
      type: Number,
      default: 100,
    },
    score: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    passed: {
      type: Boolean,
      default: false,
    },
    retakeEligible: {
      type: Boolean,
      default: false,
    },
    retakeUsed: {
      type: Boolean,
      default: false,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const Exam = mongoose.model("exams", examSchema);
const ExamSubmission = mongoose.model("exam_submissions", examSubmissionSchema);

module.exports = { Exam, ExamSubmission };
