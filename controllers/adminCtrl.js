const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Admin = require("../models/adminModel.js");
const Student = require("../models/studentModel.js");
const Teacher = require("../models/teacherModel.js");
const Session = require("../models/sessionModel.js");
const Tag = require("../models/tagModel.js");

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
      Teacher.countDocuments({ approvalStatus: "pending" }),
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
    const teacher = await Teacher.findById(req.params.id).select("-password").lean();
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
    const { approvalStatus, rejectionReason } = req.body;
    if (!["pending", "approved", "rejected"].includes(approvalStatus)) {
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

    teacher.approvalStatus = approvalStatus;
    teacher.rejectionReason =
      approvalStatus === "rejected" ? String(rejectionReason || "").trim() : "";
    await teacher.save();

    const msgMap = {
      approved: "Đã duyệt hồ sơ gia sư",
      rejected: "Đã từ chối hồ sơ gia sư",
      pending: "Đã chuyển hồ sơ về trạng thái chờ duyệt",
    };

    return res.status(200).send({
      success: true,
      message: msgMap[approvalStatus],
      data: {
        _id: teacher._id,
        approvalStatus: teacher.approvalStatus,
        rejectionReason: teacher.rejectionReason,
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
    if (status !== "all") {
      filter.status = status;
    }
    if (date) {
      filter.scheduleDateTime = { $regex: `^${date}` };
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
    if(updated){updated.status=status;await require("../utils/fish").saveAppointment(updated);}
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
};
