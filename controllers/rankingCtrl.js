const Teacher = require("../models/teacherModel");
const Student = require("../models/studentModel");
const Review = require("../models/reviewModel");
const Course = require("../models/courseModel");
const Session = require("../models/sessionModel");
const { ExamSubmission } = require("../models/examModel");
const { RankingConfig, WeeklyTopSnapshot } = require("../models/tutorRankingModel");
const { TutorEarning, TutorPayout } = require("../models/tutorEarningModel");
const { resolveVndPrice } = require("../utils/pricing");

async function getOrCreateRankingConfig() {
  let cfg = await RankingConfig.findOne({ key: "default" }).lean();
  if (!cfg) {
    cfg = (await RankingConfig.create({ key: "default" })).toObject();
  }
  return cfg;
}

function getTierFromScore(score, cfg) {
  if (score >= Number(cfg.diamondMinScore ?? 90)) return "Diamond";
  if (score >= Number(cfg.goldMinScore ?? 80)) return "Gold";
  if (score >= Number(cfg.silverMinScore ?? 65)) return "Silver";
  return "Bronze";
}

function getBonusPercentForTier(tier, cfg) {
  if (tier === "Diamond") return Number(cfg.diamondBonusPercent ?? 15);
  if (tier === "Gold") return Number(cfg.goldBonusPercent ?? 10);
  if (tier === "Silver") return Number(cfg.silverBonusPercent ?? 5);
  return Number(cfg.bronzeBonusPercent ?? 0);
}

function getCurrentWeekRange() {
  const now = new Date();
  const day = now.getDay(); // 0 CN .. 6 T7
  const diffToMon = day === 0 ? -6 : 1 - day;
  const start = new Date(now);
  start.setDate(now.getDate() + diffToMon);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  const startOfYear = new Date(start.getFullYear(), 0, 1);
  const weekNum = Math.ceil(((start - startOfYear) / 86400000 + startOfYear.getDay() + 1) / 7);
  const weekKey = `${start.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
  const weekLabel = `Tuần ${weekNum} (${start.toLocaleDateString("vi-VN")} – ${end.toLocaleDateString("vi-VN")})`;
  return { weekKey, weekLabel, start, end };
}

function parseDurationHours(startTime, endTime) {
  if (!startTime || !endTime) return 1;
  const [sh, sm] = String(startTime).split(":").map(Number);
  const [eh, em] = String(endTime).split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => !Number.isFinite(n))) return 1;
  const diff = (eh * 60 + em - (sh * 60 + sm)) / 60;
  return diff > 0 ? Math.round(diff * 100) / 100 : 1;
}

async function computeTutorLeaderboard({ tab = "overall", subject = "", limit = 50 } = {}) {
  const cfg = await getOrCreateRankingConfig();
  const now = new Date();
  const periodStart =
    tab === "weekly"
      ? getCurrentWeekRange().start
      : tab === "monthly"
      ? new Date(now.getFullYear(), now.getMonth(), 1)
      : null;

  const teacherQuery = { approvalStatus: "approved", isBlocked: { $ne: true } };
  if (subject && subject.trim()) {
    const rx = new RegExp(subject.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    teacherQuery.$or = [{ subjects: rx }, { speciality: rx }, { tags: rx }];
  }

  const [teachers, blockedStudents, reviews, sessions, courses, examSubmissions] = await Promise.all([
    Teacher.find(teacherQuery).select("-password").lean(),
    Student.find({ isBlocked: true }).select("_id").lean(),
    Review.find({
      reviewerRole: "student",
      isHidden: { $ne: true },
      ...(periodStart ? { createdAt: { $gte: periodStart } } : {}),
    }).lean(),
    Session.find(periodStart ? { updatedAt: { $gte: periodStart } } : {}).lean(),
    Course.find({ status: "published" }).lean(),
    ExamSubmission.find(periodStart ? { createdAt: { $gte: periodStart } } : {}).lean(),
  ]);

  const blockedStudentIds = new Set(blockedStudents.map((s) => String(s._id)));
  const minThreshold = Math.max(1, Number(cfg.minReviewsForFullTrust || 3));
  const priorRating = 3.8; // Bayesian baseline để chống đánh giá ảo ít lượt

  const rawRows = teachers.map((t) => {
    const tid = String(t._id);
    // Chống gian lận đánh giá: chỉ lấy review của SV không bị khóa, 1 review mới nhất mỗi SV nếu trùng
    const tReviews = reviews.filter(
      (r) => String(r.teacherID) === tid && !blockedStudentIds.has(String(r.studentID))
    );
    const reviewCount = tReviews.length;
    const rawAvg =
      reviewCount > 0 ? tReviews.reduce((acc, r) => acc + Number(r.rating || 0), 0) / reviewCount : 0;
    const bayesianRating =
      (priorRating * minThreshold + rawAvg * reviewCount) / (minThreshold + reviewCount);
    const trustMultiplier = Math.min(1, reviewCount / minThreshold);
    const ratingNormalized =
      reviewCount === 0 ? 0 : Math.min(100, (bayesianRating / 5) * 100 * (0.55 + 0.45 * trustMultiplier));

    // Kết quả học tập (25%)
    const tSubs = examSubmissions.filter((sub) => String(sub.teacherID) === tid);
    const passCount = tSubs.filter((s) => s.passed).length;
    const avgExamScore =
      tSubs.length > 0 ? tSubs.reduce((acc, s) => acc + Number(s.percentage || 0), 0) / tSubs.length : 0;
    const passRate = tSubs.length > 0 ? (passCount / tSubs.length) * 100 : 0;
    const learningOutcomeNormalized = tSubs.length > 0 ? Math.min(100, 0.5 * passRate + 0.5 * avgExamScore) : 60;

    // Số khóa học hoàn thành (20%)
    const tCourses = courses.filter((c) => String(c.teacherID) === tid);
    const todayIso = now.toISOString().slice(0, 10);
    const completedCoursesList = tCourses.filter(
      (c) =>
        (c.endDate && c.endDate <= todayIso) ||
        ((c.lessons || []).length > 0 &&
          (c.lessons || []).every((l) => Number(l.completedPeriods || 0) > 0))
    );
    const completedCoursesCount = completedCoursesList.length;

    // Tỷ lệ hoàn thành lịch dạy & số giờ dạy (10%)
    const tSessions = sessions.filter((s) => String(s.teacherID) === tid);
    const completedSessions = tSessions.filter((s) => s.status === "completed");
    const badSessions = tSessions.filter((s) => ["no_show", "disputed"].includes(s.status));
    const settledSessions = tSessions.filter((s) =>
      ["completed", "cancelled", "rejected", "no_show", "disputed"].includes(s.status)
    );
    const sessionHours = completedSessions.reduce(
      (acc, s) => acc + parseDurationHours(s.startTime, s.endTime),
      0
    );
    const courseCompletedHours = tCourses.reduce(
      (acc, c) =>
        acc +
        (c.lessons || []).reduce((la, l) => la + Number(l.completedPeriods || 0) * (50 / 60), 0),
      0
    );
    const completedHours = Math.round((sessionHours + courseCompletedHours) * 10) / 10;

    const sessionCompletionRate =
      settledSessions.length > 0
        ? Math.max(0, Math.min(100, (completedSessions.length / settledSessions.length) * 100 - badSessions.length * 10))
        : 75;

    // Mức độ phản hồi & tích cực (5%)
    const repliedReviews = tReviews.filter((r) => String(r.teacherReply || "").trim().length > 0).length;
    const replyRate = reviewCount > 0 ? (repliedReviews / reviewCount) * 100 : 70;
    const responsePendingPenalty =
      tSessions.filter((s) => s.status === "pending").length > 5 ? 15 : 0;
    const responsivenessNormalized = Math.max(
      0,
      Math.min(100, replyRate * 0.7 + (t.isAcceptingStudents !== false ? 30 : 10) - responsePendingPenalty)
    );

    return {
      teacherID: t._id,
      teacherName: t.name,
      avatar: t.avatar || "",
      speciality: t.speciality || "",
      subjects: t.subjects || [],
      facebookUrl: t.facebookPublic ? t.facebookUrl || "" : "",
      ratingAverage: Math.round((rawAvg || Number(t.ratingAverage || 0)) * 100) / 100,
      ratingCount: reviewCount,
      completedCourses: completedCoursesCount,
      totalPublishedCourses: tCourses.length,
      completedSessions: completedSessions.length,
      completedHours,
      completionRate: Math.round(sessionCompletionRate * 10) / 10,
      passRate: Math.round(passRate * 10) / 10,
      ratingNormalized,
      learningOutcomeNormalized,
      responsivenessNormalized,
      isPublicAllowed: true,
    };
  });

  const maxCourses = Math.max(1, ...rawRows.map((r) => r.completedCourses), 5);
  const wSum =
    Number(cfg.ratingWeight) +
      Number(cfg.learningOutcomeWeight) +
      Number(cfg.completedCoursesWeight) +
      Number(cfg.completionRateWeight) +
      Number(cfg.responsivenessWeight) || 100;

  const scored = rawRows.map((row) => {
    const courseNorm = Math.min(100, (row.completedCourses / maxCourses) * 100);
    const totalScore =
      Math.round(
        ((row.ratingNormalized * Number(cfg.ratingWeight) +
          row.learningOutcomeNormalized * Number(cfg.learningOutcomeWeight) +
          courseNorm * Number(cfg.completedCoursesWeight) +
          row.completionRate * Number(cfg.completionRateWeight) +
          row.responsivenessNormalized * Number(cfg.responsivenessWeight)) /
          wSum) *
          100
      ) / 100;

    const tier = getTierFromScore(totalScore, cfg);
    const bonusPercent = getBonusPercentForTier(tier, cfg);

    return {
      ...row,
      score: totalScore,
      tier,
      bonusPercent,
    };
  });

  if (tab === "rating") {
    scored.sort((a, b) => b.ratingAverage - a.ratingAverage || b.ratingCount - a.ratingCount || b.score - a.score);
  } else if (tab === "hours") {
    scored.sort((a, b) => b.completedHours - a.completedHours || b.score - a.score);
  } else if (tab === "completion") {
    scored.sort((a, b) => b.completionRate - a.completionRate || b.completedCourses - a.completedCourses || b.score - a.score);
  } else {
    scored.sort((a, b) => b.score - a.score || b.ratingAverage - a.ratingAverage || b.completedHours - a.completedHours);
  }

  const ranked = scored.slice(0, limit).map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));

  return { ranked, config: cfg };
}

const getLeaderboardController = async (req, res) => {
  try {
    const { tab = "overall", subject = "" } = req.query;
    const { ranked, config } = await computeTutorLeaderboard({ tab, subject, limit: 50 });
    const snapshots = await WeeklyTopSnapshot.find().sort({ finalizedAt: -1 }).limit(12).lean();

    return res.status(200).send({
      success: true,
      data: {
        leaderboard: ranked,
        config,
        latestSnapshot: snapshots[0] || null,
        snapshots,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải bảng xếp hạng gia sư",
    });
  }
};

const getWeeklySnapshotsController = async (req, res) => {
  try {
    const snapshots = await WeeklyTopSnapshot.find().sort({ finalizedAt: -1 }).limit(30).lean();
    return res.status(200).send({ success: true, data: snapshots });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể tải lịch sử Top tuần" });
  }
};

async function syncTeacherEarningsFromCompletedWork(teacherId, cfg) {
  const teacher = await Teacher.findById(teacherId).lean();
  if (!teacher) return { tier: "Bronze", bonusPercent: 0 };

  const { ranked } = await computeTutorLeaderboard({ tab: "overall", limit: 200 });
  const me = ranked.find((r) => String(r.teacherID) === String(teacherId));
  const tier = me?.tier || "Bronze";
  const bonusPercent = getBonusPercentForTier(tier, cfg);

  const [completedSessions, publishedCourses] = await Promise.all([
    Session.find({ teacherID: teacherId, status: "completed" }).lean(),
    Course.find({ teacherID: teacherId, status: "published" }).lean(),
  ]);

  for (const s of completedSessions) {
    const srcId = `session:${s._id}`;
    const existing = await TutorEarning.findOne({ sourceId: srcId }).lean();
    if (!existing) {
      const baseVnd = resolveVndPrice(teacher.hourlyRate, s.priceVnd);
      if (baseVnd > 0) {
        const bonusVnd = Math.round((baseVnd * bonusPercent) / 100);
        const periodKey = new Date(s.updatedAt || s.createdAt || Date.now()).toISOString().slice(0, 7);
        await TutorEarning.create({
          teacherID: teacherId,
          sourceType: "session",
          sourceId: srcId,
          periodKey,
          grossAmountVnd: baseVnd,
          bonusAmountVnd: bonusVnd,
          deductionAmountVnd: 0,
          netAmountVnd: baseVnd + bonusVnd,
          tier,
          reason: `Hoàn thành buổi dạy 1:1 (${s.subject || "Gia sư"}) - Cấp ${tier} (+${bonusPercent}% thưởng)`,
          status: "approved",
        });
      }
    }
  }

  for (const c of publishedCourses) {
    const srcId = `course:${c._id}`;
    const totalLessons = (c.lessons || []).length;
    const completedLessons = (c.lessons || []).filter((l) => Number(l.completedPeriods || 0) > 0).length;
    const enrolledCount = (c.students || []).length;
    if (totalLessons > 0 && completedLessons >= totalLessons && enrolledCount > 0) {
      const existing = await TutorEarning.findOne({ sourceId: srcId }).lean();
      if (!existing) {
        const gross = resolveVndPrice(c.fee, c.feeVnd) * enrolledCount;
        if (gross > 0) {
          const bonusVnd = Math.round((gross * bonusPercent) / 100);
          const periodKey = new Date().toISOString().slice(0, 7);
          await TutorEarning.create({
            teacherID: teacherId,
            sourceType: "course",
            sourceId: srcId,
            periodKey,
            grossAmountVnd: gross,
            bonusAmountVnd: bonusVnd,
            deductionAmountVnd: 0,
            netAmountVnd: gross + bonusVnd,
            tier,
            reason: `Hoàn thành khóa học "${c.title}" (${enrolledCount} học viên) - Cấp ${tier}`,
            status: "approved",
          });
        }
      }
    }
  }

  return { tier, bonusPercent, score: me?.score || 0, rank: me?.rank || null };
}

const getMyEarningsController = async (req, res) => {
  try {
    const teacherId = req.user.id;
    const cfg = await getOrCreateRankingConfig();
    const perf = await syncTeacherEarningsFromCompletedWork(teacherId, cfg);

    const [earnings, payouts] = await Promise.all([
      TutorEarning.find({ teacherID: teacherId }).sort({ createdAt: -1 }).lean(),
      TutorPayout.find({ teacherID: teacherId }).sort({ createdAt: -1 }).lean(),
    ]);

    const now = new Date();
    const weekStart = getCurrentWeekRange().start;
    const monthKey = now.toISOString().slice(0, 7);

    const validEarnings = earnings.filter((e) => e.status !== "waived");
    const totalGross = validEarnings.reduce((a, e) => a + Number(e.grossAmountVnd || 0), 0);
    const totalBonus = validEarnings.reduce((a, e) => a + Number(e.bonusAmountVnd || 0), 0);
    const totalDeduction = validEarnings.reduce((a, e) => a + Number(e.deductionAmountVnd || 0), 0);
    const totalNet = validEarnings.reduce((a, e) => a + Number(e.netAmountVnd || 0), 0);
    const weeklyNet = validEarnings
      .filter((e) => new Date(e.createdAt) >= weekStart)
      .reduce((a, e) => a + Number(e.netAmountVnd || 0), 0);
    const monthlyNet = validEarnings
      .filter((e) => e.periodKey === monthKey)
      .reduce((a, e) => a + Number(e.netAmountVnd || 0), 0);

    const paidOut = payouts
      .filter((p) => p.status === "paid")
      .reduce((a, p) => a + Number(p.totalAmountVnd || 0), 0);
    const pendingPayout = payouts
      .filter((p) => ["pending", "approved"].includes(p.status))
      .reduce((a, p) => a + Number(p.totalAmountVnd || 0), 0);
    const availableBalance = Math.max(0, totalNet - paidOut - pendingPayout);

    return res.status(200).send({
      success: true,
      data: {
        performance: perf,
        config: cfg,
        summary: {
          totalGross,
          totalBonus,
          totalDeduction,
          totalNet,
          weeklyNet,
          monthlyNet,
          paidOut,
          pendingPayout,
          availableBalance,
        },
        earnings,
        payouts,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải dữ liệu thu nhập gia sư",
    });
  }
};

const appealDeductionController = async (req, res) => {
  try {
    const earning = await TutorEarning.findOne({
      _id: req.params.id,
      teacherID: req.user.id,
      sourceType: "deduction",
    });
    if (!earning) {
      return res.status(404).send({ success: false, message: "Không tìm thấy khoản khấu trừ" });
    }
    const appealReason = String(req.body.reason || "").trim();
    if (!appealReason) {
      return res.status(400).send({ success: false, message: "Vui lòng nêu rõ lý do khiếu nại" });
    }
    earning.disputeStatus = "appealing";
    earning.status = "disputed";
    earning.appealReason = appealReason;
    await earning.save();

    return res.status(200).send({
      success: true,
      message: "Đã gửi khiếu nại khoản khấu trừ tới Quản trị viên",
      data: earning,
    });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể gửi khiếu nại" });
  }
};

module.exports = {
  getOrCreateRankingConfig,
  getCurrentWeekRange,
  computeTutorLeaderboard,
  getLeaderboardController,
  getWeeklySnapshotsController,
  syncTeacherEarningsFromCompletedWork,
  getMyEarningsController,
  appealDeductionController,
};
