const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const auth = require("../middlewares/authMiddleware");
const Session = require("../models/sessionModel");
const Student = require("../models/studentModel");
const Teacher = require("../models/teacherModel");
const Parent = require("../models/parentModel");
const Link = require("../models/guardianLinkModel");
const Record = require("../models/learningRecordModel");
const Package = require("../models/lessonPackageModel");
const Material = require("../models/learningMaterialModel");
const Ticket = require("../models/supportTicketModel");
const Payment = require("../models/paymentOrderModel");
const { saveBase64Upload } = require("../utils/upload");
const { syncCompletedSessionToLearningRecord } = require("../utils/appointments");
const router = express.Router();
router.use(auth);
const fail = (res, status, message) => res.status(status).json({ success: false, message });
const validId = (id) => mongoose.isValidObjectId(id);

// Trial lessons are ordinary appointments with a 25–30 minute duration and explicit approval.
router.get("/sessions", async (req, res) => { if (!["student", "teacher"].includes(req.user.role)) return fail(res, 403, "Không đủ quyền"); const filter = req.user.role === "student" ? { studentID: req.user.id } : { teacherID: req.user.id }; if (req.query.trial === "true") filter.isTrial = true; return res.json({ success: true, data: await Session.find(filter).sort({ scheduleDateTime: -1 }).limit(100).lean() }); });
router.post("/trials", async (req, res) => {
  try {
    if (req.user.role !== "student") return fail(res, 403, "Chỉ sinh viên được đăng ký học thử");
    const { teacherId, startsAt, subject, durationMinutes = 30, note = "" } = req.body;
    if (!validId(teacherId) || ![25, 30].includes(Number(durationMinutes)) || !Number.isFinite(Date.parse(startsAt))) return fail(res, 400, "Thông tin buổi học thử không hợp lệ");
    const teacher = await Teacher.findById(teacherId).select("approvalStatus isAcceptingStudents");
    if (!teacher || teacher.approvalStatus !== "approved" || !teacher.isAcceptingStudents) return fail(res, 404, "Gia sư hiện không nhận học viên");
    const date = new Date(startsAt); if (date <= new Date()) return fail(res, 400, "Thời gian phải ở tương lai");
    const studentId = new mongoose.Types.ObjectId(req.user.id);
    const collision = await Session.findOne({ teacherID: teacherId, status: { $in: ["pending", "confirmed", "accepted"] }, scheduleDateTime: startsAt });
    if (collision) return fail(res, 409, "Gia sư đã có lịch vào thời gian này");
    const session = await Session.create({ studentID: studentId, teacherID: teacherId, scheduleDateTime: date.toISOString(), date: date.toISOString().slice(0, 10), startTime: date.toTimeString().slice(0, 5), endTime: new Date(date.getTime() + Number(durationMinutes) * 60000).toTimeString().slice(0, 5), subject: String(subject || "").slice(0, 120), note: String(note).slice(0, 1000), isTrial: true, durationMinutes: Number(durationMinutes), teachingMode: "online", priceVnd: 0, status: "pending", statusHistory: [{ status: "pending", changedByRole: "student", changedById: req.user.id, reason: "Trial lesson request" }] });
    return res.status(201).json({ success: true, data: session });
  } catch (e) { return fail(res, 500, "Không thể tạo yêu cầu học thử"); }
});
router.patch("/sessions/:id/notes", async (req, res) => { const s = await Session.findById(req.params.id); if (!s || ![String(s.studentID), String(s.teacherID)].includes(req.user.id)) return fail(res, 404, "Không tìm thấy buổi học"); if (req.user.role !== "teacher" && s.status === "completed") return fail(res, 403, "Chỉ gia sư được sửa ghi chú sau buổi học"); s.lessonNotes = String(req.body.notes || "").slice(0, 5000); await s.save(); return res.json({ success: true, data: { notes: s.lessonNotes } }); });

router.get("/sessions/:id/room", async (req, res) => {
  const s = await Session.findById(req.params.id);
  if (!s || ![String(s.studentID), String(s.teacherID)].includes(req.user.id)) return fail(res, 404, "Không tìm thấy buổi học");
  if (!["confirmed", "accepted"].includes(s.status)) return fail(res, 409, "Buổi học cần được gia sư xác nhận trước");
  if (!s.roomUrl) { const base = (process.env.JITSI_BASE_URL || "https://meet.jit.si").replace(/\/$/, ""); s.roomUrl = `${base}/DA4-${s._id}-${crypto.randomBytes(8).toString("hex")}`; await s.save(); }
  return res.json({ success: true, data: { roomUrl: s.roomUrl, durationMinutes: s.durationMinutes, notes: s.lessonNotes, provider: "Jitsi Meet" } });
});

router.post("/sessions/:id/attendance", async (req, res) => {
  const s = await Session.findById(req.params.id); if (!s || ![String(s.studentID), String(s.teacherID)].includes(req.user.id)) return fail(res, 404, "Không tìm thấy buổi học");
  const now = new Date(); const teacher = req.user.role === "teacher";
  if (req.body.action === "start" && teacher) { if (!s.attendance?.startedAt) s.attendance.startedAt = now; }
  else if (req.body.action === "join" && !teacher) { if (!s.attendance?.startedAt) return fail(res, 409, "Gia sư chưa bắt đầu buổi học"); s.attendance.studentJoinedAt = now; }
  else if (req.body.action === "end" && teacher) { if (!s.attendance?.startedAt || s.status === "completed") return fail(res, 409, "Không thể kết thúc buổi học ở trạng thái hiện tại"); s.attendance.endedAt = now; s.teacherConfirmedComplete = true; if (s.studentConfirmedComplete) s.status = "completed"; }
  else if (req.body.action === "confirm" && !teacher) { if (!s.attendance?.endedAt) return fail(res, 409, "Gia sư chưa kết thúc buổi học"); s.attendance.studentConfirmedAt = now; s.studentConfirmedComplete = true; if (s.teacherConfirmedComplete) s.status = "completed"; }
  else return fail(res, 400, "Thao tác điểm danh không hợp lệ");
  if (req.body.action === "start") s.statusHistory.push({ status: "in_progress", changedByRole: req.user.role, changedById: req.user.id, reason: "Teacher started lesson", changedAt: now });
  if (req.body.action === "join") s.statusHistory.push({ status: "student_joined", changedByRole: req.user.role, changedById: req.user.id, reason: "Student confirmed attendance", changedAt: now });
  if (req.body.action === "end") { s.attendance.teacherConfirmedAt = now; s.statusHistory.push({ status: "teacher_ended", changedByRole: req.user.role, changedById: req.user.id, reason: "Teacher ended lesson", changedAt: now }); }
  if (req.body.action === "confirm") s.statusHistory.push({ status: "student_confirmed", changedByRole: req.user.role, changedById: req.user.id, reason: "Student confirmed lesson completion", changedAt: now });
  if (s.status === "completed") {
    s.statusHistory.push({ status: "completed", changedByRole: req.user.role, changedById: req.user.id, reason: "Two-sided attendance confirmation", changedAt: now });
    await s.save();
    await syncCompletedSessionToLearningRecord(s);
    if (!s.isTrial) {
      const pkg = await Package.findOneAndUpdate({ studentId: s.studentID, teacherId: s.teacherID, status: "active", remainingLessons: { $gt: 0 }, "usage.sessionId": { $ne: s._id } }, { $inc: { remainingLessons: -1 }, $push: { usage: { sessionId: s._id, usedAt: now } } }, { new: true });
      if (pkg && pkg.remainingLessons === 0) { pkg.status = "exhausted"; await pkg.save(); }
    }
  } else await s.save();
  return res.json({ success: true, data: s });
});

router.post("/sessions/:id/report", async (req, res) => {
  const s = await Session.findById(req.params.id); if (!s || String(s.teacherID) !== req.user.id) return fail(res, 404, "Không tìm thấy buổi học");
  if (s.status !== "completed" || !s.studentConfirmedComplete || !s.teacherConfirmedComplete) return fail(res, 409, "Chỉ tạo báo cáo sau khi hai bên xác nhận hoàn thành");
  const record = await Record.findOneAndUpdate(
    { sessionId: s._id, type: "report" },
    {
      $set: {
        studentId: s.studentID,
        teacherId: s.teacherID,
        sessionId: s._id,
        type: "report",
        title: String(req.body.title || `Báo cáo buổi học ${s.date}`).slice(0, 160),
        description: String(req.body.description || "").slice(0, 5000),
        teacherComment: String(req.body.teacherComment || "").slice(0, 2000),
        tags: Array.isArray(req.body.tags) ? req.body.tags.slice(0, 20) : [],
        status: "completed",
        completedAt: s.attendance?.endedAt || new Date(),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  s.lessonNotes = String(req.body.notes || "").slice(0, 5000); s.learningRecordCreated = true; await s.save(); return res.status(201).json({ success: true, data: record });
});
router.post("/sessions/:id/trial-review", async (req, res) => {
  if (req.user.role !== "student") return fail(res, 403, "Chỉ sinh viên được đánh giá");
  const rating = Number(req.body.rating); if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail(res, 400, "Điểm phù hợp phải từ 1 đến 5");
  const s = await Session.findOne({ _id: req.params.id, studentID: req.user.id, isTrial: true, status: "completed" });
  if (!s) return fail(res, 404, "Không tìm thấy buổi học thử đã hoàn tất");
  if (s.trialReview?.reviewedAt) return fail(res, 409, "Buổi học thử đã được đánh giá");
  s.trialReview = { rating, comment: String(req.body.comment || "").slice(0, 1000), reviewedAt: new Date() }; await s.save();
  return res.json({ success: true, data: s.trialReview, next: "/courses" });
});

router.get("/progress", async (req, res) => {
  if (req.user.role !== "student") return fail(res, 403, "Chỉ sinh viên xem được tiến độ cá nhân");
  const studentId = req.user.id; const [records, sessions] = await Promise.all([Record.find({ studentId }).populate("teacherId", "name email speciality").sort({ createdAt: -1 }).limit(300).lean(), Session.find({ studentID: studentId, status: "completed" }).populate("teacherID", "name email speciality avatar").select("date startTime endTime subject scheduleDateTime teacherID status durationMinutes teachingMode lessonNotes learningRecordCreated isTrial studentConfirmedComplete teacherConfirmedComplete updatedAt").sort({ scheduleDateTime: -1 }).lean()]);
  return res.json({ success: true, data: { records, completedSessions: sessions, summary: { assignments: records.filter(x => x.type === "assignment").length, completedAssignments: records.filter(x => x.type === "assignment" && x.status === "completed").length, scores: records.filter(x => x.type === "grade" || x.score != null).map(x => ({ date: x.createdAt, score: x.score, title: x.title })) } } });
});

router.post("/records", async (req, res) => {
  if (req.user.role !== "teacher") return fail(res, 403, "Chỉ gia sư được tạo mục tiêu, bài tập, điểm và báo cáo");
  const { studentId, type, title } = req.body; if (!validId(studentId) || !["goal", "report", "assignment", "grade"].includes(type) || !String(title || "").trim()) return fail(res, 400, "Dữ liệu không hợp lệ");
  const record = await Record.create({ studentId, teacherId: req.user.id, type, title: String(title).slice(0, 160), description: String(req.body.description || "").slice(0, 5000), score: req.body.score === undefined ? undefined : Number(req.body.score), dueAt: req.body.dueAt || null, tags: Array.isArray(req.body.tags) ? req.body.tags.slice(0, 20) : [] }); return res.status(201).json({ success: true, data: record });
});
router.patch("/records/:id/submit", async (req, res) => { if (req.user.role !== "student") return fail(res, 403, "Chỉ sinh viên được nộp bài"); const r = await Record.findOne({ _id: req.params.id, studentId: req.user.id, type: "assignment" }); if (!r) return fail(res, 404, "Không tìm thấy bài tập"); r.status = "submitted"; r.description = String(req.body.answer || r.description).slice(0, 5000); r.completedAt = new Date(); await r.save(); return res.json({ success: true, data: r }); });
router.patch("/records/:id/review", async (req, res) => { if (req.user.role !== "teacher") return fail(res, 403, "Chỉ gia sư được nhận xét"); const r = await Record.findOne({ _id: req.params.id, teacherId: req.user.id, type: "assignment" }); if (!r) return fail(res, 404, "Không tìm thấy bài tập"); if (req.body.score !== undefined) r.score = Number(req.body.score); r.teacherComment = String(req.body.comment || "").slice(0, 2000); r.status = "completed"; await r.save(); return res.json({ success: true, data: r }); });

router.post("/guardians/invite", async (req, res) => { if (req.user.role !== "student") return fail(res, 403, "Chỉ sinh viên được yêu cầu liên kết"); const { parentId } = req.body; if (!validId(parentId)) return fail(res, 400, "parentId không hợp lệ"); const p = await Parent.findById(parentId); if (!p) return fail(res, 404, "Không tìm thấy tài khoản phụ huynh"); const link = await Link.findOneAndUpdate({ studentId: req.user.id, parentId }, { $set: { status: "pending", consentedBy: "student", permissions: req.body.permissions || {} } }, { upsert: true, new: true, setDefaultsOnInsert: true }); return res.status(201).json({ success: true, data: link }); });
router.get("/guardians/requests", async (req, res) => { if (req.user.role !== "parent") return fail(res, 403, "Chỉ phụ huynh được xem yêu cầu"); return res.json({ success: true, data: await Link.find({ parentId: req.user.id, status: "pending" }).populate("studentId", "name email") }); });
router.patch("/guardians/:id/accept", async (req, res) => { if (req.user.role !== "parent") return fail(res, 403, "Chỉ phụ huynh được phản hồi"); const l = await Link.findOne({ _id: req.params.id, parentId: req.user.id, status: "pending" }); if (!l) return fail(res, 404, "Không tìm thấy yêu cầu"); l.status = "active"; l.consentedBy = "student"; l.consentedAt = new Date(); await l.save(); return res.json({ success: true, data: l }); });
router.delete("/guardians/:id", async (req, res) => { const l = await Link.findById(req.params.id); if (!l || (req.user.role === "student" ? String(l.studentId) !== req.user.id : req.user.role === "parent" ? String(l.parentId) !== req.user.id : true)) return fail(res, 404, "Không tìm thấy liên kết"); l.status = "revoked"; l.revokedAt = new Date(); await l.save(); return res.json({ success: true }); });
router.get("/guardian/overview/:studentId", async (req, res) => { if (req.user.role !== "parent") return fail(res, 403, "Chỉ phụ huynh được xem"); const l = await Link.findOne({ parentId: req.user.id, studentId: req.params.studentId, status: "active" }); if (!l) return fail(res, 403, "Chưa có sự đồng ý liên kết hợp lệ"); const [sessions, records, packages, payments] = await Promise.all([l.permissions.schedule || l.permissions.attendance ? Session.find({ studentID: l.studentId }).select("date subject status scheduleDateTime teacherID").sort({ scheduleDateTime: -1 }).limit(100).lean() : [], l.permissions.reports || l.permissions.grades ? Record.find({ studentId: l.studentId, type: { $in: ["report", "grade"] } }).sort({ createdAt: -1 }).limit(100).lean() : [], l.permissions.payments ? Package.find({ studentId: l.studentId }).lean() : [], l.permissions.payments ? Payment.find({ userId: l.studentId }).select("amountVnd status targetTitle createdAt").sort({ createdAt: -1 }).limit(100).lean() : []]); return res.json({ success: true, data: { sessions, records, packages, payments, permissions: l.permissions } }); });

router.get("/packages", async (req, res) => { if (req.user.role !== "student") return fail(res, 403, "Chỉ sinh viên được xem gói"); return res.json({ success: true, data: await Package.find({ studentId: req.user.id }).sort({ createdAt: -1 }) }); });
router.post("/packages", async (req, res) => { if (req.user.role !== "student") return fail(res, 403, "Chỉ sinh viên được yêu cầu gói"); const { teacherId, kind } = req.body; const monthlyLimit = Number(req.body.monthlyLessonLimit); if (!validId(teacherId) || !["5", "10", "20", "monthly"].includes(kind) || (kind === "monthly" && (!Number.isInteger(monthlyLimit) || monthlyLimit < 1 || monthlyLimit > 40))) return fail(res, 400, "Gói không hợp lệ; gói tháng cần chọn 1–40 buổi"); const counts = { "5": 5, "10": 10, "20": 20, monthly: monthlyLimit }; const pkg = await Package.create({ studentId: req.user.id, teacherId, kind, totalLessons: counts[kind], remainingLessons: counts[kind], validUntil: kind === "monthly" ? new Date(Date.now() + 30 * 86400000) : null, status: "pending_payment" }); return res.status(201).json({ success: true, message: "Đã tạo yêu cầu gói; gói chỉ kích hoạt sau khi được đối soát thanh toán", data: pkg }); });
router.post("/packages/:id/activate", async (req, res) => { if (req.user.role !== "admin") return fail(res, 403, "Chỉ admin được kích hoạt sau đối soát"); const pkg = await Package.findById(req.params.id); const order = req.body.paymentOrderId && await Payment.findOne({ _id: req.body.paymentOrderId, userId: pkg?.studentId, status: "paid" }); if (!pkg || !order) return fail(res, 409, "Cần payment order đã được xác nhận trước khi kích hoạt"); pkg.status = "active"; pkg.paymentOrderId = order._id; pkg.activatedAt = new Date(); await pkg.save(); return res.json({ success: true, data: pkg }); });

router.post("/materials", async (req, res) => { if (req.user.role !== "teacher") return fail(res, 403, "Chỉ gia sư được tải tài liệu"); try { const fileUrl = saveBase64Upload(req.body.dataUrl, "learning"); const m = await Material.create({ teacherId: req.user.id, studentId: req.body.studentId || null, subject: String(req.body.subject || "").slice(0, 100), title: String(req.body.title || "").slice(0, 160), description: String(req.body.description || "").slice(0, 1000), fileUrl, tags: Array.isArray(req.body.tags) ? req.body.tags.slice(0, 20) : [] }); return res.status(201).json({ success: true, data: m }); } catch (e) { return fail(res, 400, e.message); } });
router.get("/materials", async (req, res) => { const q = String(req.query.q || "").slice(0, 100); const filter = { $or: [{ studentId: null }, { studentId: req.user.id }] }; if (req.user.role === "teacher") { delete filter.$or; filter.teacherId = req.user.id; } if (q) filter.$and = [{ $or: [{ title: { $regex: q, $options: "i" } }, { subject: { $regex: q, $options: "i" } }, { tags: { $regex: q, $options: "i" } }] }]; return res.json({ success: true, data: await Material.find(filter).sort({ createdAt: -1 }).limit(100) }); });
router.post("/materials/:id/favorite", async (req, res) => { if (req.user.role !== "student") return fail(res, 403, "Chỉ sinh viên được yêu thích tài liệu"); const m = await Material.findById(req.params.id); if (!m || (m.studentId && String(m.studentId) !== req.user.id)) return fail(res, 404, "Không tìm thấy tài liệu"); const has = m.favorites.some(x => String(x) === req.user.id); m.favorites = has ? m.favorites.filter(x => String(x) !== req.user.id) : [...m.favorites, req.user.id]; await m.save(); return res.json({ success: true, data: { favorite: !has } }); });

router.post("/support", async (req, res) => { if (!["student", "teacher"].includes(req.user.role)) return fail(res, 403, "Không đủ quyền"); const { category, subject, description } = req.body; if (!["support", "violation", "session", "payment", "refund"].includes(category) || !String(subject || "").trim() || !String(description || "").trim()) return fail(res, 400, "Thiếu thông tin yêu cầu"); const t = await Ticket.create({ openedById: req.user.id, openedByRole: req.user.role, category, subject: String(subject).slice(0, 160), description: String(description).slice(0, 5000), sessionId: validId(req.body.sessionId) ? req.body.sessionId : null, paymentOrderId: validId(req.body.paymentOrderId) ? req.body.paymentOrderId : null }); return res.status(201).json({ success: true, data: t }); });
router.get("/support", async (req, res) => { const filter = req.user.role === "admin" ? {} : { openedById: req.user.id }; return res.json({ success: true, data: await Ticket.find(filter).sort({ updatedAt: -1 }).limit(200) }); });
router.patch("/support/:id", async (req, res) => { if (req.user.role !== "admin") return fail(res, 403, "Chỉ admin được xử lý yêu cầu"); const t = await Ticket.findById(req.params.id); if (!t) return fail(res, 404, "Không tìm thấy yêu cầu"); if (!["reviewing", "approved", "rejected", "resolved"].includes(req.body.status)) return fail(res, 400, "Trạng thái không hợp lệ"); t.status = req.body.status; t.history.push({ status: t.status, adminId: req.user.id, note: String(req.body.note || "").slice(0, 2000) }); if (req.body.message) t.messages.push({ authorId: req.user.id, role: "admin", body: String(req.body.message).slice(0, 3000) }); await t.save(); return res.json({ success: true, data: t }); });

router.get("/recommendations", async (req, res) => { if (req.user.role !== "student") return fail(res, 403, "Chỉ sinh viên xem được gợi ý"); const records = await Record.find({ studentId: req.user.id, score: { $exists: true } }).sort({ createdAt: -1 }).limit(100).lean(); const weak = new Map(); for (const r of records) if (Number.isFinite(r.score) && r.score < 70) for (const tag of r.tags || []) weak.set(tag, (weak.get(tag) || 0) + (70 - r.score)); const subjects = [...weak.entries()].sort((a,b) => b[1] - a[1]).map(([tag]) => tag); const teachers = subjects.length ? await Teacher.find({ approvalStatus: "approved", tags: { $in: subjects } }).select("name speciality subjects tags ratingAverage").limit(8).lean() : []; return res.json({ success: true, data: { generatedBy: "tag-score heuristic", suggestions: subjects.map(tag => ({ tag, reason: "Điểm gần đây dưới 70; nên ôn tập lại nội dung này" })), teachers, nextSteps: subjects.slice(0, 5).map(tag => `Ôn tập: ${tag}`), note: "Gợi ý tự động dựa trên điểm và Tag; không sửa điểm hoặc quyết định kết quả thi." } }); });

// Express 4 does not forward rejected async handlers automatically.
router.stack.forEach((layer) => {
  if (layer.route) layer.route.stack.forEach((routeLayer) => {
    const handler = routeLayer.handle;
    routeLayer.handle = function asyncRoute(req, res, next) { return Promise.resolve(handler(req, res, next)).catch(next); };
  });
});
router.use((error, req, res, next) => { console.error("Learning API error:", error.message); if (!res.headersSent) res.status(500).json({ success: false, message: "Có lỗi khi xử lý yêu cầu học tập" }); });
module.exports = router;
