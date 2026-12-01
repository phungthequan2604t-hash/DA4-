const mongoose = require("mongoose");

const rankingConfigSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "default" },
    ratingWeight: { type: Number, default: 40 },
    learningOutcomeWeight: { type: Number, default: 25 },
    completedCoursesWeight: { type: Number, default: 20 },
    completionRateWeight: { type: Number, default: 10 },
    responsivenessWeight: { type: Number, default: 5 },
    minReviewsForFullTrust: { type: Number, default: 3 },
    bronzeMinScore: { type: Number, default: 0 },
    silverMinScore: { type: Number, default: 65 },
    goldMinScore: { type: Number, default: 80 },
    diamondMinScore: { type: Number, default: 90 },
    bronzeBonusPercent: { type: Number, default: 0 },
    silverBonusPercent: { type: Number, default: 5 },
    goldBonusPercent: { type: Number, default: 10 },
    diamondBonusPercent: { type: Number, default: 15 },
    qualityPenaltyPercent: { type: Number, default: 15 },
    updatedBy: { type: String, default: "system" },
  },
  { timestamps: true }
);

const weeklyTopSnapshotSchema = new mongoose.Schema(
  {
    weekKey: { type: String, required: true, unique: true },
    weekLabel: { type: String, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isLocked: { type: Boolean, default: true },
    finalizedBy: { type: String, default: "system" },
    finalizedAt: { type: Date, default: Date.now },
    topTutors: {
      type: [
        {
          rank: Number,
          teacherID: { type: mongoose.Schema.Types.ObjectId, ref: "teachers" },
          teacherName: String,
          avatar: String,
          subjects: [String],
          speciality: String,
          score: Number,
          tier: String,
          ratingAverage: Number,
          ratingCount: Number,
          completedCourses: Number,
          completedHours: Number,
          completionRate: Number,
          isPublicAllowed: { type: Boolean, default: true },
          facebookUrl: { type: String, default: "" },
          posterUrl: { type: String, default: "" },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

const RankingConfig = mongoose.model("ranking_configs", rankingConfigSchema);
const WeeklyTopSnapshot = mongoose.model("weekly_top_snapshots", weeklyTopSnapshotSchema);

module.exports = { RankingConfig, WeeklyTopSnapshot };
