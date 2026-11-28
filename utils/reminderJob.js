const Session = require("../models/sessionModel");
const Notification = require("../models/notificationModel");

async function runAppointmentReminders() {
  try {
    const now = Date.now();
    const upcomingSessions = await Session.find({
      status: { $in: ["confirmed", "accepted"] },
      $or: [{ reminder24hSent: { $ne: true } }, { reminder1hSent: { $ne: true } }],
    })
      .populate("studentID", "name")
      .populate("teacherID", "name")
      .lean();

    for (const sess of upcomingSessions) {
      const startMs = new Date(sess.scheduleDateTime).getTime();
      if (Number.isNaN(startMs) || startMs <= now) continue;

      const diffHours = (startMs - now) / (1000 * 60 * 60);
      const timeRange = sess.endTime
        ? `${sess.date || ""} (${sess.startTime} - ${sess.endTime})`
        : sess.scheduleDateTime;

      if (diffHours <= 24 && diffHours > 1 && !sess.reminder24hSent) {
        await Promise.all([
          Notification.create({
            recipientId: sess.studentID?._id || sess.studentID,
            recipientRole: "student",
            title: "Nhắc lịch học sắp tới (trước 24 giờ)",
            message: `Bạn có lịch học với gia sư ${sess.teacherID?.name || ""} vào ${timeRange}.`,
            type: "reminder",
            relatedId: sess._id,
          }),
          Notification.create({
            recipientId: sess.teacherID?._id || sess.teacherID,
            recipientRole: "teacher",
            title: "Nhắc lịch giảng dạy sắp tới (trước 24 giờ)",
            message: `Bạn có buổi dạy với sinh viên ${sess.studentID?.name || ""} vào ${timeRange}.`,
            type: "reminder",
            relatedId: sess._id,
          }),
          Session.updateOne({ _id: sess._id }, { $set: { reminder24hSent: true } }),
        ]);
      } else if (diffHours <= 1 && diffHours > 0 && !sess.reminder1hSent) {
        await Promise.all([
          Notification.create({
            recipientId: sess.studentID?._id || sess.studentID,
            recipientRole: "student",
            title: "Nhắc lịch học sắp diễn ra (trong 1 giờ tới)",
            message: `Buổi học với gia sư ${sess.teacherID?.name || ""} sắp bắt đầu lúc ${timeRange}.`,
            type: "reminder",
            relatedId: sess._id,
          }),
          Notification.create({
            recipientId: sess.teacherID?._id || sess.teacherID,
            recipientRole: "teacher",
            title: "Nhắc lịch dạy sắp diễn ra (trong 1 giờ tới)",
            message: `Buổi dạy với sinh viên ${sess.studentID?.name || ""} sắp bắt đầu lúc ${timeRange}.`,
            type: "reminder",
            relatedId: sess._id,
          }),
          Session.updateOne({ _id: sess._id }, { $set: { reminder1hSent: true } }),
        ]);
      }
    }
  } catch (error) {
    console.error("Lỗi chạy nhắc lịch tự động:", error.message);
  }
}

function startReminderScheduler() {
  setTimeout(runAppointmentReminders, 5000);
  return setInterval(runAppointmentReminders, 60 * 1000);
}

module.exports = {
  runAppointmentReminders,
  startReminderScheduler,
};

