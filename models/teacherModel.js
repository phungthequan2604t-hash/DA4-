const mongoose = require("mongoose");

const availabilitySlotSchema = new mongoose.Schema(
  {
    date: String,
    fromPeriod: Number,
    toPeriod: Number,
    room: String,
    dayOfWeek: {
      type: String,
      required: true,
      trim: true,
    },
    startTime: {
      type: String,
      required: true,
      trim: true,
    },
    endTime: {
      type: String,
      required: true,
      trim: true,
    },
    note: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { _id: false }
);

const certificateSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    issuer: { type: String, default: "", trim: true },
    year: { type: String, default: "", trim: true },
    fileUrl: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const teacherSchema = new mongoose.Schema(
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
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      default: "teacher",
    },
    avatar: {
      type: String,
      default: "",
    },
    speciality: {
      type: String,
      default: "",
    },
    subjects: {
      type: [String],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
    },
    degree: {
      type: String,
      default: "",
    },
    experience: {
      type: String,
      default: "",
    },
    hourlyRate: {
      type: Number,
      default: 0,
    },
    ratingAverage: {
      type: Number,
      default: 0,
    },
    ratingCount: {
      type: Number,
      default: 0,
    },
    teachingMode: {
      type: String,
      enum: ["online", "offline", "both", ""],
      default: "both",
    },
    availability: {
      type: [availabilitySlotSchema],
      default: [],
    },
    daysOff: {
      type: [String],
      default: [],
    },
    isAcceptingStudents: {
      type: Boolean,
      default: true,
    },
    certificates: {
      type: [certificateSchema],
      default: [],
    },
    experienceProof: {
      type: String,
      default: "",
    },
    phone: {
      type: String,
      default: "",
    },
    bio: {
      type: String,
      default: "",
    },
    approvalStatus: {
      type: String,
      enum: [
        "pending_email_verification",
        "pending_profile",
        "pending_review",
        "approved",
        "rejected",
        "suspended",
        "pending",
      ],
      default: "pending_email_verification",
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      default: "",
    },
    rejectionReason: {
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

const teacherModel = mongoose.model("teachers", teacherSchema);

module.exports = teacherModel;