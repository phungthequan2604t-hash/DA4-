const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema(
  {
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
    scheduleDateTime: {
      type: String,
      required: true,
    },
    date: {
      type: String,
      default: "",
    },
    startTime: {
      type: String,
      default: "",
    },
    endTime: {
      type: String,
      default: "",
    },
    payRatePerPeriod: Number,
    payPeriods: Number,
    fishHeld: Number,
    fishState: String,
    priceVnd: {
      type: Number,
      default: 0,
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "pending", "paid", "refunded"],
      default: "unpaid",
    },
    paymentMethod: {
      type: String,
      default: "",
    },
    paymentOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "payment_orders",
      default: null,
    },
    subject: {
      type: String,
      default: "",
    },
    isTrial: { type: Boolean, default: false },
    durationMinutes: { type: Number, min: 1, max: 720, default: 60 },
    roomUrl: { type: String, default: "" },
    attendance: { type: { startedAt: Date, studentJoinedAt: Date, endedAt: Date, studentConfirmedAt: Date, teacherConfirmedAt: Date }, default: () => ({}) },
    lessonNotes: { type: String, default: "" },
    learningRecordCreated: { type: Boolean, default: false },
    trialReview: { rating: { type: Number, min: 1, max: 5 }, comment: { type: String, default: "" }, reviewedAt: Date },
    teachingMode: {
      type: String,
      default: "",
    },
    note: {
      type: String,
      default: "",
    },
    rejectReason: {
      type: String,
      default: "",
    },
    cancelReason: {
      type: String,
      default: "",
    },
    isReviewed: {
      type: Boolean,
      default: false,
    },
    isStudentReviewed: {
      type: Boolean,
      default: false,
    },
    studentConfirmedComplete: {
      type: Boolean,
      default: false,
    },
    teacherConfirmedComplete: {
      type: Boolean,
      default: false,
    },
    noShowReportedBy: {
      type: String,
      enum: ["", "student", "teacher"],
      default: "",
    },
    noShowReason: {
      type: String,
      default: "",
    },
    rescheduleRequest: {
      requestedByRole: { type: String, enum: ["", "student", "teacher"], default: "" },
      newDate: { type: String, default: "" },
      newStartTime: { type: String, default: "" },
      newEndTime: { type: String, default: "" },
      reason: { type: String, default: "" },
      status: { type: String, enum: ["none", "pending", "accepted", "rejected"], default: "none" },
      requestedAt: { type: Date, default: null },
    },
    statusHistory: {
      type: [
        {
          status: String,
          changedByRole: String,
          changedById: String,
          reason: { type: String, default: "" },
          changedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    reminder24hSent: {
      type: Boolean,
      default: false,
    },
    reminder1hSent: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "accepted",
        "completed",
        "rejected",
        "cancelled",
        "no_show",
        "disputed",
      ],
      default: "pending",
    },
  },
  {
    timestamps: true,
  }
);

const sessionModel = mongoose.model("sessions", sessionSchema);

module.exports = sessionModel;
