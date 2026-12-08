const LearningRecord = require("../models/learningRecordModel");

function isAcceptedStatus(status) {
  return status === "accepted" || status === "confirmed";
}

function buildStatusFilter(status) {
  if (!status || status === "all") return null;
  if (isAcceptedStatus(status)) {
    return { $in: ["accepted", "confirmed"] };
  }
  return status;
}

function buildDateFilter(date) {
  const cleanDate = String(date || "").trim();
  if (!cleanDate) return null;
  const escaped = cleanDate.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return {
    $or: [{ date: cleanDate }, { scheduleDateTime: { $regex: `^${escaped}` } }],
  };
}

function buildAppointmentSummary(appointments = []) {
  const list = Array.isArray(appointments) ? appointments : [];
  const pending = list.filter((a) => a.status === "pending").length;
  const accepted = list.filter((a) => isAcceptedStatus(a.status)).length;
  const completed = list.filter((a) => a.status === "completed").length;
  const rejected = list.filter((a) => a.status === "rejected").length;
  const cancelled = list.filter((a) => a.status === "cancelled").length;
  const no_show = list.filter((a) => a.status === "no_show").length;
  const disputed = list.filter((a) => a.status === "disputed").length;

  return {
    total: list.length,
    upcoming: pending + accepted,
    pending,
    accepted,
    completed,
    rejected,
    cancelled,
    no_show,
    disputed,
  };
}

/**
 * Ensure a completed 1:1 session is reflected once in learning_records without creating duplicates.
 */
async function syncCompletedSessionToLearningRecord(session) {
  if (!session || session.status !== "completed" || !session._id || !session.studentID || !session.teacherID) {
    return null;
  }

  const existing = await LearningRecord.findOne({ sessionId: session._id }).lean();
  if (existing) {
    if (!session.learningRecordCreated) {
      session.learningRecordCreated = true;
      if (typeof session.save === "function") {
        await session.save();
      }
    }
    return existing;
  }

  const dateLabel = session.date || String(session.scheduleDateTime || "").slice(0, 10) || "";
  const timeLabel = session.startTime
    ? `${session.startTime}${session.endTime ? ` - ${session.endTime}` : ""}`
    : "";
  const subjectLabel = session.subject || "Buổi học 1:1";

  const record = await LearningRecord.findOneAndUpdate(
    { sessionId: session._id, type: "report" },
    {
      $setOnInsert: {
        studentId: session.studentID,
        teacherId: session.teacherID,
        sessionId: session._id,
        type: "report",
        title: `Hoàn thành buổi học: ${subjectLabel}${dateLabel ? ` (${dateLabel})` : ""}`,
        description:
          session.lessonNotes ||
          session.note ||
          `Buổi học ${subjectLabel}${timeLabel ? ` lúc ${timeLabel}` : ""} đã hoàn thành.`,
        completedAt: session.attendance?.endedAt || session.updatedAt || new Date(),
        tags: session.subject ? [session.subject] : [],
        status: "completed",
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  if (!session.learningRecordCreated) {
    session.learningRecordCreated = true;
    if (typeof session.save === "function") {
      await session.save();
    }
  }

  return record;
}

module.exports = {
  isAcceptedStatus,
  buildStatusFilter,
  buildDateFilter,
  buildAppointmentSummary,
  syncCompletedSessionToLearningRecord,
};
