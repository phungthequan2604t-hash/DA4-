const {validCredential, publicCredential} = require("../utils/credentials");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Admin = require("../models/adminModel.js");
const Account = require("../models/accountModel.js");
const Student = require("../models/studentModel.js");
const Teacher = require("../models/teacherModel.js");
const Session = require("../models/sessionModel.js");
const Tag = require("../models/tagModel.js");
const BadWord = require("../models/badWordModel.js");
const Message = require("../models/messageModel.js");
const Report = require("../models/reportModel.js");
const Review = require("../models/reviewModel.js");
const Notification = require("../models/notificationModel.js");
const AdminLog = require("../models/adminLogModel.js");
const { ChatViolation, ChatRestriction } = require("../models/chatModerationModel.js");
const {
  normalizeProfanityText,
  invalidateBadWordCache,
  ensureDefaultBadWords,
} = require("../utils/profanityFilter.js");
const {
  buildStatusFilter,
  buildDateFilter,
  syncCompletedSessionToLearningRecord,
} = require("../utils/appointments.js");

async function logAdminAction(req, action, targetType, targetId, detail = "") {
  try {
    const admin = await Admin.findById(req.user?.id).select("name").lean();
    await AdminLog.create({
      adminId: req.user?.id,
      adminName: admin?.name || "Admin",
      action,
      targetType,
      targetId: String(targetId || ""),
      detail,
    });
  } catch (_) {}
}

function createSlug(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}

const adminLoginController = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập đầy đủ email và mật khẩu quản trị",
      });
    }

    const admin = await Admin.findOne({ email });
    if (!admin) {
      return res.status(401).send({
        success: false,
        message: "Email hoặc mật khẩu quản trị không chính xác",
      });
    }

    if (!admin.isActive) {
      return res.status(403).send({
        success: false,
        message: "Tài khoản quản trị đã bị vô hiệu hóa",
      });
    }

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).send({
        success: false,
        message: "Email hoặc mật khẩu quản trị không chính xác",
      });
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const token = jwt.sign(
      { id: admin._id, myRole: "admin" },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).send({
      success: true,
      message: "Đăng nhập quản trị thành công",
      data: {
        token,
        admin: {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: "admin",
        },
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Lỗi máy chủ khi đăng nhập quản trị",
    });
  }
};

const adminProfileController = async (req, res) => {
  try {
    const admin = await Admin.findById(req.user.id).select("-password").lean();
    if (!admin) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy quản trị viên",
      });
    }
    return res.status(200).send({
      success: true,
      data: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: "admin",
        lastLoginAt: admin.lastLoginAt,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải thông tin quản trị viên",
    });
  }
};

const getAdminDashboardController = async (req, res) => {
  try {
    const [
      totalStudents,
      blockedStudents,
      totalTeachers,
      approvedTeachers,
      pendingTeachers,
      rejectedTeachers,
      blockedTeachers,
      totalAppointments,
      pendingAppointments,
      acceptedAppointments,
      completedAppointments,
      cancelledAppointments,
      rejectedAppointments,
      totalTags,
      recentSessions,
      recentStudents,
      recentTeachers,
    ] = await Promise.all([
      Student.countDocuments(),
      Student.countDocuments({ isBlocked: true }),
      Teacher.countDocuments(),
      Teacher.countDocuments({ approvalStatus: "approved" }),
      Teacher.countDocuments({ approvalStatus: { $in: ["pending", "pending_review", "requires_update", "pending_profile"] } }),
      Teacher.countDocuments({ approvalStatus: "rejected" }),
      Teacher.countDocuments({ isBlocked: true }),
      Session.countDocuments(),
      Session.countDocuments({ status: "pending" }),
      Session.countDocuments({ status: "accepted" }),
      Session.countDocuments({ status: "completed" }),
      Session.countDocuments({ status: "cancelled" }),
      Session.countDocuments({ status: "rejected" }),
      Tag.countDocuments(),
      Session.find()
        .populate("studentID", "name email")
        .populate("teacherID", "name email")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Student.find().select("name email createdAt").sort({ createdAt: -1 }).limit(4).lean(),
      Teacher.find().select("name email speciality approvalStatus createdAt").sort({ createdAt: -1 }).limit(4).lean(),
    ]);

    const today = new Date();
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      last7Days.push({
        label: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`,
        start: d,
        end: next,
      });
    }

    const sevenDaysStart = last7Days[0].start;
    const [students7d, teachers7d, sessions7d] = await Promise.all([
      Student.find({ createdAt: { $gte: sevenDaysStart } }).select("createdAt").lean(),
      Teacher.find({ createdAt: { $gte: sevenDaysStart } }).select("createdAt").lean(),
      Session.find({ createdAt: { $gte: sevenDaysStart } }).select("createdAt").lean(),
    ]);

    const growthChart = last7Days.map((day) => ({
      date: day.label,
      students: students7d.filter((x) => x.createdAt >= day.start && x.createdAt < day.end).length,
      teachers: teachers7d.filter((x) => x.createdAt >= day.start && x.createdAt < day.end).length,
      appointments: sessions7d.filter((x) => x.createdAt >= day.start && x.createdAt < day.end).length,
    }));

    const userDistribution = [
      { label: "Sinh viên", count: totalStudents, color: "#1677ff" },
      { label: "Gia sư", count: totalTeachers, color: "#52c41a" },
      { label: "Sinh viên bị khóa", count: blockedStudents, color: "#fa8c16" },
      { label: "Gia sư bị khóa", count: blockedTeachers, color: "#ff4d4f" },
    ];

    const appointmentStatusChart = [
      { status: "pending", label: "Chờ xác nhận", count: pendingAppointments, color: "#faad14" },
      { status: "accepted", label: "Đã xác nhận", count: acceptedAppointments, color: "#1677ff" },
      { status: "completed", label: "Đã hoàn thành", count: completedAppointments, color: "#52c41a" },
      { status: "cancelled", label: "Đã hủy", count: cancelledAppointments, color: "#8c8c8c" },
      { status: "rejected", label: "Đã từ chối", count: rejectedAppointments, color: "#ff4d4f" },
    ];

    const activities = [
      ...recentSessions.map((s) => ({
        id: `session-${s._id}`,
        type: "appointment",
        title: `Lịch hẹn: ${s.studentID?.name || "Sinh viên"} → ${s.teacherID?.name || "Gia sư"}`,
        detail: `Thời gian hẹn: ${s.scheduleDateTime}`,
        status: s.status,
        createdAt: s.createdAt,
      })),
      ...recentStudents.map((st) => ({
        id: `student-${st._id}`,
        type: "student",
        title: `Sinh viên mới đăng ký: ${st.name}`,
        detail: st.email,
        status: "active",
        createdAt: st.createdAt,
      })),
      ...recentTeachers.map((tc) => ({
        id: `teacher-${tc._id}`,
        type: "teacher",
        title: `Gia sư mới đăng ký: ${tc.name}`,
        detail: tc.speciality ? `${tc.email} (${tc.speciality})` : tc.email,
        status: tc.approvalStatus || "approved",
        createdAt: tc.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 10);

    return res.status(200).send({
      success: true,
      data: {
        summary: {
          totalStudents,
          blockedStudents,
          totalTeachers,
          approvedTeachers,
          pendingTeachers,
          rejectedTeachers,
          blockedTeachers,
          totalAppointments,
          pendingAppointments,
          acceptedAppointments,
          completedAppointments,
          cancelledAppointments,
          rejectedAppointments,
          totalTags,
        },
        userDistribution,
        appointmentStatusChart,
        growthChart,
        recentActivities: activities,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải dữ liệu thống kê tổng quan",
    });
  }
};

const getStudentsController = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "all");

    const filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { studentCode: { $regex: search, $options: "i" } },
        { major: { $regex: search, $options: "i" } },
      ];
    }
    if (status === "blocked") filter.isBlocked = true;
    if (status === "active") filter.isBlocked = { $ne: true };

    const [items, total] = await Promise.all([
      Student.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Student.countDocuments(filter),
    ]);

    return res.status(200).send({
      success: true,
      data: {
        items,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách sinh viên",
    });
  }
};

const getStudentDetailController = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id).select("-password").lean();
    if (!student) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy sinh viên",
      });
    }

    const appointments = await Session.find({ studentID: student._id })
      .populate("teacherID", "name email speciality")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.status(200).send({
      success: true,
      data: { student, appointments },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải chi tiết sinh viên",
    });
  }
};

const toggleBlockStudentController = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy sinh viên",
      });
    }

    const nextBlocked =
      typeof req.body.isBlocked === "boolean" ? req.body.isBlocked : !student.isBlocked;
    student.isBlocked = nextBlocked;
    await student.save();

    if (student.accountId) {
      await Account.updateOne(
        { _id: student.accountId },
        { $set: { isBlocked: nextBlocked }, $inc: { tokenVersion: 1 } }
      );
    }

    await logAdminAction(
      req,
      nextBlocked ? "BLOCK_STUDENT" : "UNBLOCK_STUDENT",
      "student",
      student._id,
      `${nextBlocked ? "Khóa" : "Mở khóa"} sinh viên ${student.name} (${student.email})`
    );

    return res.status(200).send({
      success: true,
      message: nextBlocked ? "Đã khóa tài khoản sinh viên" : "Đã mở khóa tài khoản sinh viên",
      data: { _id: student._id, isBlocked: student.isBlocked },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật trạng thái tài khoản sinh viên",
    });
  }
};

const deleteStudentController = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy sinh viên",
      });
    }

    await Session.deleteMany({ studentID: student._id });
    await Student.deleteOne({ _id: student._id });
    if (student.accountId) {
      const acc = await Account.findById(student.accountId);
      if (acc) {
        acc.roles = acc.roles.filter((r) => r !== "student");
        acc.studentProfileId = null;
        if (acc.roles.length === 0) {
          await Account.deleteOne({ _id: acc._id });
        } else {
          if (acc.activeRole === "student") acc.activeRole = acc.roles[0];
          await acc.save();
        }
      }
    }

    await logAdminAction(
      req,
      "DELETE_STUDENT",
      "student",
      student._id,
      `Xóa sinh viên ${student.name} (${student.email})`
    );

    return res.status(200).send({
      success: true,
      message: "Đã xóa tài khoản sinh viên thành công",
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể xóa tài khoản sinh viên",
    });
  }
};

const getTeachersController = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const search = String(req.query.search || "").trim();
    const approvalStatus = String(req.query.approvalStatus || "all");
    const status = String(req.query.status || "all");

    const filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { speciality: { $regex: search, $options: "i" } },
        { subjects: { $regex: search, $options: "i" } },
        { tags: { $regex: search, $options: "i" } },
      ];
    }
    if (approvalStatus !== "all") {
      filter.approvalStatus = approvalStatus;
    }
    if (status === "blocked") filter.isBlocked = true;
    if (status === "active") filter.isBlocked = { $ne: true };

    const [items, total] = await Promise.all([
      Teacher.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Teacher.countDocuments(filter),
    ]);

    return res.status(200).send({
      success: true,
      data: {
        items,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách gia sư",
    });
  }
};

const getTeacherDetailController = async (req, res) => {
  try {
    const teacherDoc = await Teacher.findById(req.params.id).select("-password");
    if (teacherDoc && teacherDoc.isModified("certificates")) await teacherDoc.save();
    const teacher = teacherDoc?.toObject();
    if (!teacher) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy gia sư",
      });
    }

    const appointments = await Session.find({ teacherID: teacher._id })
      .populate("studentID", "name email")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.status(200).send({
      success: true,
      data: { teacher, appointments },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải chi tiết hồ sơ gia sư",
    });
  }
};

const toggleBlockTeacherController = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy gia sư",
      });
    }

    const nextBlocked =
      typeof req.body.isBlocked === "boolean" ? req.body.isBlocked : !teacher.isBlocked;
    teacher.isBlocked = nextBlocked;
    await teacher.save();

    if (teacher.accountId) {
      await Account.updateOne(
        { _id: teacher.accountId },
        { $set: { isBlocked: nextBlocked }, $inc: { tokenVersion: 1 } }
      );
    }

    await logAdminAction(
      req,
      nextBlocked ? "BLOCK_TEACHER" : "UNBLOCK_TEACHER",
      "teacher",
      teacher._id,
      `${nextBlocked ? "Khóa" : "Mở khóa"} gia sư ${teacher.name} (${teacher.email})`
    );

    return res.status(200).send({
      success: true,
      message: nextBlocked ? "Đã khóa tài khoản gia sư" : "Đã mở khóa tài khoản gia sư",
      data: { _id: teacher._id, isBlocked: teacher.isBlocked },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật trạng thái tài khoản gia sư",
    });
  }
};

const updateTeacherApprovalController = async (req, res) => {
  try {
    const { approvalStatus, rejectionReason, reviewNote } = req.body;
    const allowed = [
      "pending_review",
      "pending_profile",
      "requires_update",
      "pending",
      "approved",
      "rejected",
      "suspended",
    ];
    if (!allowed.includes(approvalStatus)) {
      return res.status(400).send({
        success: false,
        message: "Trạng thái duyệt hồ sơ không hợp lệ",
      });
    }

    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy gia sư",
      });
    }

    if (approvalStatus === "rejected" && !String(rejectionReason || "").trim()) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập lý do từ chối hồ sơ gia sư",
      });
    }

    if (
      (approvalStatus === "requires_update" || approvalStatus === "pending_profile") &&
      !String(reviewNote || rejectionReason || "").trim()
    ) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng ghi rõ nội dung cần gia sư bổ sung",
      });
    }

    if (approvalStatus === "approved" && !teacher.certificates.some(validCredential)) return res.status(400).send({success:false,message:"Cần xác minh ít nhất một văn bằng đầy đủ minh chứng trước khi duyệt hồ sơ"});
    teacher.approvalStatus = approvalStatus;
    teacher.reviewedAt = new Date();
    teacher.rejectionReason =
      approvalStatus === "rejected" ? String(rejectionReason || "").trim() : "";
    teacher.reviewNote =
      approvalStatus === "requires_update" ||
      approvalStatus === "pending_profile" ||
      approvalStatus === "suspended"
        ? String(reviewNote || rejectionReason || "").trim()
        : "";
    if (approvalStatus === "suspended") {
      teacher.isBlocked = true;
    } else if (approvalStatus === "approved") {
      teacher.isBlocked = false;
    }
    await teacher.save();

    const msgMap = {
      approved: "Đã phê duyệt hồ sơ gia sư",
      rejected: "Đã từ chối hồ sơ gia sư",
      requires_update: "Đã yêu cầu gia sư bổ sung hồ sơ",
      pending_profile: "Đã yêu cầu gia sư bổ sung hồ sơ",
      suspended: "Đã tạm đình chỉ hồ sơ gia sư",
      pending_review: "Đã chuyển hồ sơ về trạng thái chờ duyệt",
      pending: "Đã chuyển hồ sơ về trạng thái chờ duyệt",
    };

    const notifMap = {
      approved: {
        title: "Hồ sơ gia sư đã được phê duyệt",
        message:
          "Chúc mừng! Hồ sơ gia sư của bạn đã được Admin phê duyệt. Bạn đã có thể nhận lịch dạy và xuất hiện trong tìm kiếm.",
      },
      rejected: {
        title: "Hồ sơ gia sư bị từ chối",
        message: `Hồ sơ gia sư của bạn bị từ chối. Lý do: ${teacher.rejectionReason}. Bạn có thể chỉnh sửa và gửi xét duyệt lại.`,
      },
      requires_update: {
        title: "Yêu cầu bổ sung hồ sơ gia sư",
        message: `Admin yêu cầu bổ sung hồ sơ: ${teacher.reviewNote}`,
      },
      pending_profile: {
        title: "Yêu cầu bổ sung hồ sơ gia sư",
        message: `Admin yêu cầu bổ sung hồ sơ: ${teacher.reviewNote}`,
      },
      suspended: {
        title: "Hồ sơ gia sư bị tạm khóa",
        message: `Tài khoản gia sư của bạn đã bị tạm đình chỉ${
          teacher.reviewNote ? `: ${teacher.reviewNote}` : "."
        }`,
      },
    };

    if (notifMap[approvalStatus]) {
      await Notification.create({
        recipientId: teacher._id,
        recipientRole: "teacher",
        title: notifMap[approvalStatus].title,
        message: notifMap[approvalStatus].message,
        type: "approval",
        relatedId: teacher._id,
      });
    }

    await logAdminAction(
      req,
      `TEACHER_APPROVAL_${approvalStatus.toUpperCase()}`,
      "teacher",
      teacher._id,
      `${msgMap[approvalStatus]}: ${teacher.name} (${teacher.email})`
    );

    return res.status(200).send({
      success: true,
      message: msgMap[approvalStatus],
      data: {
        _id: teacher._id,
        approvalStatus: teacher.approvalStatus,
        rejectionReason: teacher.rejectionReason,
        reviewNote: teacher.reviewNote,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật trạng thái duyệt hồ sơ",
    });
  }
};

const getAppointmentsController = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const status = String(req.query.status || "all");
    const date = String(req.query.date || "").trim();
    const studentSearch = String(req.query.studentSearch || "").trim();
    const teacherSearch = String(req.query.teacherSearch || "").trim();
    const studentId = String(req.query.studentId || "").trim();
    const teacherId = String(req.query.teacherId || "").trim();

    const filter = {};
    const statusFilter = buildStatusFilter(status);
    if (statusFilter) {
      filter.status = statusFilter;
    }
    const dateFilter = buildDateFilter(date);
    if (dateFilter) {
      filter.$and = [dateFilter];
    }
    if (studentId) {
      filter.studentID = studentId;
    } else if (studentSearch) {
      const matchedStudents = await Student.find({
        $or: [
          { name: { $regex: studentSearch, $options: "i" } },
          { email: { $regex: studentSearch, $options: "i" } },
        ],
      })
        .select("_id")
        .lean();
      filter.studentID = { $in: matchedStudents.map((s) => s._id) };
    }

    if (teacherId) {
      filter.teacherID = teacherId;
    } else if (teacherSearch) {
      const matchedTeachers = await Teacher.find({
        $or: [
          { name: { $regex: teacherSearch, $options: "i" } },
          { email: { $regex: teacherSearch, $options: "i" } },
        ],
      })
        .select("_id")
        .lean();
      filter.teacherID = { $in: matchedTeachers.map((t) => t._id) };
    }

    const [items, total] = await Promise.all([
      Session.find(filter)
        .populate("studentID", "name email phone studentCode")
        .populate("teacherID", "name email speciality teachingMode")
        .sort({ scheduleDateTime: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Session.countDocuments(filter),
    ]);

    return res.status(200).send({
      success: true,
      data: {
        items,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách lịch hẹn",
    });
  }
};

const getAppointmentDetailController = async (req, res) => {
  try {
    const appointment = await Session.findById(req.params.id)
      .populate("studentID", "-password")
      .populate("teacherID", "-password")
      .lean();

    if (!appointment) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy lịch hẹn",
      });
    }

    return res.status(200).send({
      success: true,
      data: appointment,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải chi tiết lịch hẹn",
    });
  }
};

const updateAppointmentStatusController = async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ["pending", "accepted", "completed", "cancelled", "rejected"];
    if (!allowed.includes(status)) {
      return res.status(400).send({
        success: false,
        message: "Trạng thái lịch hẹn không hợp lệ",
      });
    }

    const updated = await Session.findById(req.params.id);
    if (updated) {
      updated.status = status;
      await updated.save();
      if (status === "completed") {
        await syncCompletedSessionToLearningRecord(updated);
      }
    }
    if (!updated) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy lịch hẹn",
      });
    }

    return res.status(200).send({
      success: true,
      message: "Đã cập nhật trạng thái lịch hẹn",
      data: updated,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật trạng thái lịch hẹn",
    });
  }
};

const getTagsController = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const search = String(req.query.search || "").trim();
    const category = String(req.query.category || "all");

    const filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { subject: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }
    if (category !== "all") {
      filter.category = category;
    }

    const [tags, total, teachers] = await Promise.all([
      Tag.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Tag.countDocuments(filter),
      Teacher.find().select("tags").lean(),
    ]);

    const items = tags.map((tag) => ({
      ...tag,
      teacherCount: teachers.filter((t) => Array.isArray(t.tags) && t.tags.includes(tag.name)).length,
    }));

    return res.status(200).send({
      success: true,
      data: {
        items,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách Tag",
    });
  }
};

const createTagController = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const category = ["subject", "speciality", "skill"].includes(req.body.category)
      ? req.body.category
      : "subject";
    const subject = String(req.body.subject || "").trim();
    const description = String(req.body.description || "").trim();
    const isActive = req.body.isActive !== false;

    if (!name) {
      return res.status(400).send({
        success: false,
        message: "Tên Tag không được để trống",
      });
    }

    const slug = createSlug(name);
    const existing = await Tag.findOne({ $or: [{ name }, { slug }] });
    if (existing) {
      return res.status(409).send({
        success: false,
        message: "Tag hoặc slug này đã tồn tại",
      });
    }

    const newTag = await Tag.create({
      name,
      slug,
      category,
      subject,
      description,
      isActive,
    });

    return res.status(201).send({
      success: true,
      message: "Tạo Tag thành công",
      data: newTag,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tạo Tag mới",
    });
  }
};

const updateTagController = async (req, res) => {
  try {
    const tag = await Tag.findById(req.params.id);
    if (!tag) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy Tag",
      });
    }

    const oldName = tag.name;
    const nextName = req.body.name !== undefined ? String(req.body.name).trim() : tag.name;
    if (!nextName) {
      return res.status(400).send({
        success: false,
        message: "Tên Tag không được để trống",
      });
    }

    const nextSlug = createSlug(nextName);
    const duplicate = await Tag.findOne({
      _id: { $ne: tag._id },
      $or: [{ name: nextName }, { slug: nextSlug }],
    });
    if (duplicate) {
      return res.status(409).send({
        success: false,
        message: "Tên Tag đã tồn tại",
      });
    }

    tag.name = nextName;
    tag.slug = nextSlug;
    if (["subject", "speciality", "skill"].includes(req.body.category)) {
      tag.category = req.body.category;
    }
    if (req.body.subject !== undefined) tag.subject = String(req.body.subject).trim();
    if (req.body.description !== undefined) tag.description = String(req.body.description).trim();
    if (typeof req.body.isActive === "boolean") tag.isActive = req.body.isActive;

    await tag.save();

    if (oldName !== nextName) {
      await Teacher.updateMany(
        { tags: oldName },
        { $set: { "tags.$[elem]": nextName } },
        { arrayFilters: [{ elem: oldName }] }
      );
    }

    return res.status(200).send({
      success: true,
      message: "Cập nhật Tag thành công",
      data: tag,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật Tag",
    });
  }
};

const deleteTagController = async (req, res) => {
  try {
    const tag = await Tag.findById(req.params.id);
    if (!tag) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy Tag",
      });
    }

    await Teacher.updateMany({ tags: tag.name }, { $pull: { tags: tag.name } });
    await Tag.deleteOne({ _id: tag._id });

    return res.status(200).send({
      success: true,
      message: "Đã xóa Tag thành công",
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể xóa Tag",
    });
  }
};

const getBadWordsController = async (req, res) => {
  try {
    await ensureDefaultBadWords();
    const search = String(req.query.search || "").trim();
    const filter = search
      ? { word: { $regex: search, $options: "i" } }
      : {};
    const items = await BadWord.find(filter).sort({ createdAt: -1 }).lean();
    return res.status(200).send({ success: true, data: items });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách từ cấm",
    });
  }
};

const createBadWordController = async (req, res) => {
  try {
    const word = String(req.body.word || "").trim();
    const severity = ["low", "medium", "high"].includes(req.body.severity)
      ? req.body.severity
      : "medium";
    if (!word) {
      return res.status(400).send({ success: false, message: "Vui lòng nhập từ cấm" });
    }
    const normalizedWord = normalizeProfanityText(word);
    const exists = await BadWord.findOne({
      $or: [{ word }, { normalizedWord }],
    });
    if (exists) {
      return res.status(409).send({ success: false, message: "Từ cấm này đã tồn tại" });
    }

    const item = await BadWord.create({
      word,
      normalizedWord,
      severity,
      isActive: true,
      createdBy: req.user.id,
    });
    invalidateBadWordCache();
    await logAdminAction(req, "CREATE_BAD_WORD", "bad_word", item._id, `Thêm từ cấm: ${word}`);
    return res.status(201).send({ success: true, message: "Đã thêm từ cấm", data: item });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể thêm từ cấm" });
  }
};

const updateBadWordController = async (req, res) => {
  try {
    const item = await BadWord.findById(req.params.id);
    if (!item) {
      return res.status(404).send({ success: false, message: "Không tìm thấy từ cấm" });
    }
    if (req.body.word !== undefined && String(req.body.word).trim()) {
      item.word = String(req.body.word).trim();
      item.normalizedWord = normalizeProfanityText(item.word);
    }
    if (["low", "medium", "high"].includes(req.body.severity)) {
      item.severity = req.body.severity;
    }
    if (typeof req.body.isActive === "boolean") {
      item.isActive = req.body.isActive;
    }
    await item.save();
    invalidateBadWordCache();
    await logAdminAction(req, "UPDATE_BAD_WORD", "bad_word", item._id, `Cập nhật từ cấm: ${item.word}`);
    return res.status(200).send({ success: true, message: "Đã cập nhật từ cấm", data: item });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể cập nhật từ cấm" });
  }
};

const deleteBadWordController = async (req, res) => {
  try {
    const item = await BadWord.findById(req.params.id);
    if (!item) {
      return res.status(404).send({ success: false, message: "Không tìm thấy từ cấm" });
    }
    await BadWord.deleteOne({ _id: item._id });
    invalidateBadWordCache();
    await logAdminAction(req, "DELETE_BAD_WORD", "bad_word", item._id, `Xóa từ cấm: ${item.word}`);
    return res.status(200).send({ success: true, message: "Đã xóa từ cấm" });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể xóa từ cấm" });
  }
};

const getChatModerationController = async (req, res) => {
  try {
    const [reportedMessages, flaggedMessages, violations, restrictions] = await Promise.all([
      Message.find({ isReported: true, isDeleted: { $ne: true } })
        .sort({ updatedAt: -1 })
        .limit(50)
        .lean(),
      Message.find({ hasBadWords: true, isDeleted: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      ChatViolation.find().sort({ createdAt: -1 }).limit(80).lean(),
      ChatRestriction.find({
        $or: [
          { warningsCount: { $gt: 0 } },
          { chatMutedUntil: { $ne: null } },
          { communityBannedUntil: { $ne: null } },
        ],
      })
        .sort({ updatedAt: -1 })
        .lean(),
    ]);

    return res.status(200).send({
      success: true,
      data: {
        reportedMessages,
        flaggedMessages,
        violations,
        restrictions,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải dữ liệu kiểm duyệt chat",
    });
  }
};

const deleteChatMessageController = async (req, res) => {
  try {
    const msg = await Message.findById(req.params.id);
    if (!msg) {
      return res.status(404).send({ success: false, message: "Không tìm thấy tin nhắn" });
    }
    const reason = String(req.body.reason || "Vi phạm quy định cộng đồng").trim();
    msg.isDeleted = true;
    msg.deletedByAdmin = true;
    msg.deletedReason = reason;
    await msg.save();

    await ChatViolation.create({
      userId: msg.senderId,
      userRole: msg.senderRole,
      userName: msg.senderName,
      messageId: msg._id,
      channelType: msg.channelType,
      matchedWords: msg.matchedBadWords || [],
      snippet: msg.content.slice(0, 120),
      actionTaken: "deleted",
      note: reason,
      createdByAdminId: req.user.id,
    });

    await logAdminAction(
      req,
      "DELETE_CHAT_MESSAGE",
      "message",
      msg._id,
      `Xóa tin nhắn của ${msg.senderName}: ${reason}`
    );

    const io = req.app.get("io");
    if (io) {
      io.emit("chat:message_deleted", { messageId: String(msg._id), conversationKey: msg.conversationKey });
    }

    return res.status(200).send({ success: true, message: "Đã xóa tin nhắn vi phạm" });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể xóa tin nhắn" });
  }
};

const moderateChatUserController = async (req, res) => {
  try {
    const { userId, userRole, action, durationHours, reason } = req.body;
    if (!userId || !["student", "teacher"].includes(userRole)) {
      return res.status(400).send({ success: false, message: "Người dùng không hợp lệ" });
    }
    if (!["warn", "mute_chat", "ban_community", "unrestrict"].includes(action)) {
      return res.status(400).send({ success: false, message: "Hành động xử lý không hợp lệ" });
    }

    let restriction = await ChatRestriction.findOne({ userId, userRole });
    if (!restriction) {
      restriction = new ChatRestriction({ userId, userRole });
    }

    const hours = Math.max(1, Number(durationHours || 24));
    const untilDate = new Date(Date.now() + hours * 60 * 60 * 1000);
    const noteText = String(reason || "Vi phạm quy định giao tiếp").trim();

    let actionLabel = "";
    if (action === "warn") {
      restriction.warningsCount = (restriction.warningsCount || 0) + 1;
      restriction.lastReason = noteText;
      actionLabel = "Cảnh cáo người dùng";
    } else if (action === "mute_chat") {
      restriction.chatMutedUntil = untilDate;
      restriction.lastReason = noteText;
      actionLabel = `Tạm khóa quyền chat ${hours} giờ`;
    } else if (action === "ban_community") {
      restriction.communityBannedUntil = untilDate;
      restriction.lastReason = noteText;
      actionLabel = `Cấm tham gia cộng đồng ${hours} giờ`;
    } else if (action === "unrestrict") {
      restriction.chatMutedUntil = null;
      restriction.communityBannedUntil = null;
      restriction.lastReason = "";
      actionLabel = "Gỡ hạn chế chat";
    }

    await restriction.save();

    if (action !== "unrestrict") {
      await ChatViolation.create({
        userId,
        userRole,
        actionTaken:
          action === "warn"
            ? "warned"
            : action === "mute_chat"
            ? "chat_muted"
            : "community_banned",
        note: `${actionLabel} — ${noteText}`,
        createdByAdminId: req.user.id,
      });
    }

    await Notification.create({
      recipientId: userId,
      recipientRole: userRole,
      title: `Thông báo kiểm duyệt chat: ${actionLabel}`,
      message: `${actionLabel}. Lý do: ${noteText}`,
      type: "admin",
    });

    await logAdminAction(req, `MODERATE_CHAT_${action.toUpperCase()}`, userRole, userId, `${actionLabel}: ${noteText}`);

    return res.status(200).send({
      success: true,
      message: `Đã áp dụng: ${actionLabel}`,
      data: restriction,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể xử lý kiểm duyệt người dùng",
    });
  }
};

const getReportsController = async (req, res) => {
  try {
    const status = String(req.query.status || "all");
    const filter = status !== "all" ? { status } : {};
    const items = await Report.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    return res.status(200).send({ success: true, data: items });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể tải danh sách khiếu nại" });
  }
};

const resolveReportController = async (req, res) => {
  try {
    const { status, adminNote } = req.body;
    if (!["reviewing", "resolved", "dismissed"].includes(status)) {
      return res.status(400).send({ success: false, message: "Trạng thái xử lý không hợp lệ" });
    }
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      {
        status,
        adminNote: String(adminNote || "").trim(),
        resolvedBy: req.user.id,
        resolvedAt: new Date(),
      },
      { new: true }
    );
    if (!report) {
      return res.status(404).send({ success: false, message: "Không tìm thấy khiếu nại" });
    }

    await Notification.create({
      recipientId: report.reporterId,
      recipientRole: report.reporterRole,
      title: "Kết quả xử lý báo cáo / khiếu nại",
      message: `Báo cáo của bạn (${report.reason}) đã được chuyển sang trạng thái "${status}". ${
        report.adminNote ? `Ghi chú: ${report.adminNote}` : ""
      }`,
      type: "admin",
      relatedId: report._id,
    });

    await logAdminAction(
      req,
      `RESOLVE_REPORT_${status.toUpperCase()}`,
      "report",
      report._id,
      report.adminNote || report.reason
    );

    return res.status(200).send({ success: true, message: "Đã cập nhật xử lý khiếu nại", data: report });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể xử lý khiếu nại" });
  }
};

const getAdminReviewsController = async (req, res) => {
  try {
    const items = await Review.find()
      .populate("studentID", "name email")
      .populate("teacherID", "name email")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.status(200).send({ success: true, data: items });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể tải danh sách đánh giá" });
  }
};

const toggleHideReviewController = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).send({ success: false, message: "Không tìm thấy đánh giá" });
    }
    review.isHidden = !review.isHidden;
    await review.save();

    const stats = await Review.aggregate([
      { $match: { teacherID: review.teacherID, reviewerRole: "student", isHidden: { $ne: true } } },
      { $group: { _id: "$teacherID", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    await Teacher.findByIdAndUpdate(review.teacherID, {
      ratingAverage: stats[0] ? Math.round(stats[0].avg * 10) / 10 : 0,
      ratingCount: stats[0] ? stats[0].count : 0,
    });

    await logAdminAction(
      req,
      review.isHidden ? "HIDE_REVIEW" : "SHOW_REVIEW",
      "review",
      review._id,
      `Đánh giá ${review.rating} sao`
    );

    return res.status(200).send({
      success: true,
      message: review.isHidden ? "Đã ẩn đánh giá vi phạm" : "Đã hiển thị lại đánh giá",
      data: review,
    });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể cập nhật đánh giá" });
  }
};

const getAdminLogsController = async (req, res) => {
  try {
    const logs = await AdminLog.find().sort({ createdAt: -1 }).limit(100).lean();
    return res.status(200).send({ success: true, data: logs });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể tải nhật ký quản trị" });
  }
};

const broadcastAdminNotificationController = async (req, res) => {
  try {
    const { targetRole, title, message } = req.body;
    if (!String(title || "").trim() || !String(message || "").trim()) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo",
      });
    }

    const docs = [];
    if (targetRole === "student" || targetRole === "all") {
      const students = await Student.find({ isBlocked: { $ne: true } }).select("_id").lean();
      students.forEach((s) =>
        docs.push({
          recipientId: s._id,
          recipientRole: "student",
          title: title.trim(),
          message: message.trim(),
          type: "admin",
        })
      );
    }
    if (targetRole === "teacher" || targetRole === "all") {
      const teachers = await Teacher.find({ isBlocked: { $ne: true } }).select("_id").lean();
      teachers.forEach((t) =>
        docs.push({
          recipientId: t._id,
          recipientRole: "teacher",
          title: title.trim(),
          message: message.trim(),
          type: "admin",
        })
      );
    }

    if (docs.length > 0) {
      await Notification.insertMany(docs);
    }

    await logAdminAction(
      req,
      "BROADCAST_NOTIFICATION",
      "notification",
      targetRole || "all",
      `Gửi ${docs.length} thông báo: ${title.trim()}`
    );

    return res.status(201).send({
      success: true,
      message: `Đã gửi thông báo đến ${docs.length} người dùng`,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể gửi thông báo hệ thống",
    });
  }
};

module.exports = {
  adminLoginController,
  adminProfileController,
  getAdminDashboardController,
  getStudentsController,
  getStudentDetailController,
  toggleBlockStudentController,
  deleteStudentController,
  getTeachersController,
  getTeacherDetailController,
  toggleBlockTeacherController,
  updateTeacherApprovalController,
  getAppointmentsController,
  getAppointmentDetailController,
  updateAppointmentStatusController,
  getTagsController,
  createTagController,
  updateTagController,
  deleteTagController,
  getBadWordsController,
  createBadWordController,
  updateBadWordController,
  deleteBadWordController,
  getChatModerationController,
  deleteChatMessageController,
  moderateChatUserController,
  getReportsController,
  resolveReportController,
  getAdminReviewsController,
  toggleHideReviewController,
  getAdminLogsController,
  broadcastAdminNotificationController,
};
