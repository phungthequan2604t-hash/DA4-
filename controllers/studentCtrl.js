const Student = require("../models/studentModel.js");
const Teacher = require("../models/teacherModel.js");
const Session = require("../models/sessionModel.js");
const Course = require("../models/courseModel.js");
const Tag = require("../models/tagModel.js");
const Review = require("../models/reviewModel.js");
const Notification = require("../models/notificationModel.js");
const Report = require("../models/reportModel.js");
const { analyzeSurveyToTags, scoreTeacherForStudent } = require("../utils/matching.js");

function normalizeStringArray(input) {
  if (Array.isArray(input)) {
    return [...new Set(input.map((x) => String(x || "").trim()).filter(Boolean))];
  }
  if (typeof input === "string") {
    return [
      ...new Set(
        input
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean)
      ),
    ];
  }
  return [];
}

const getStudentDashboardController = async (req, res) => {
  try {
    const studentId = req.user.id;
    const [student, appointments, teachers, notifications] = await Promise.all([
      Student.findById(studentId).select("-password").lean(),
      Session.find({ studentID: studentId })
        .populate("teacherID", "name email speciality avatar degree teachingMode hourlyRate")
        .sort({ scheduleDateTime: 1 })
        .lean(),
      Teacher.find({
        isBlocked: { $ne: true },
        approvalStatus: "approved",
        isAcceptingStudents: { $ne: false },
      })
        .select("-password")
        .lean(),
      Notification.find({ recipientId: studentId, recipientRole: "student" })
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
    ]);

    if (!student) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy thông tin sinh viên",
      });
    }

    const summary = {
      total: appointments.length,
      upcoming: appointments.filter(
        (a) => a.status === "accepted" || a.status === "confirmed" || a.status === "pending"
      ).length,
      pending: appointments.filter((a) => a.status === "pending").length,
      accepted: appointments.filter((a) => a.status === "accepted" || a.status === "confirmed")
        .length,
      completed: appointments.filter((a) => a.status === "completed").length,
      cancelled: appointments.filter((a) => a.status === "cancelled").length,
      rejected: appointments.filter((a) => a.status === "rejected").length,
    };

    const upcomingAppointments = appointments
      .filter((a) => a.status === "accepted" || a.status === "confirmed" || a.status === "pending")
      .slice(0, 4);

    const recentActivities = [...appointments]
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
      .slice(0, 6)
      .map((item) => ({
        id: item._id,
        teacherName: item.teacherID?.name || "Giảng viên",
        subject: item.subject || item.teacherID?.speciality || "Buổi tư vấn 1:1",
        scheduleDateTime: item.scheduleDateTime,
        status: item.status,
        isReviewed: Boolean(item.isReviewed),
        updatedAt: item.updatedAt || item.createdAt,
      }));

    const recommendedTeachers = teachers
      .map((teacher) => {
        const match = scoreTeacherForStudent(teacher, student);
        return {
          id: teacher._id,
          name: teacher.name,
          email: teacher.email,
          avatar: teacher.avatar || "",
          speciality: teacher.speciality || "",
          subjects: teacher.subjects || [],
          tags: teacher.tags || [],
          degree: teacher.degree || "",
          experience: teacher.experience || "",
          hourlyRate: teacher.hourlyRate || 0,
          teachingMode: teacher.teachingMode || "both",
          voiceRegion: teacher.voiceRegion || "",
          voiceIntroUrl: teacher.voiceIntroUrl || "",
          ratingAverage: teacher.ratingAverage || 0,
          ratingCount: teacher.ratingCount || 0,
          ...match,
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore || b.ratingAverage - a.ratingAverage)
      .slice(0, 4);

    return res.status(200).send({
      success: true,
      data: {
        student,
        hasSurvey: Boolean(student.surveyAnswers && (student.learningTags || []).length > 0),
        summary,
        upcomingAppointments,
        recommendedTeachers,
        recentActivities,
        notifications,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải trang chủ sinh viên",
    });
  }
};

const getStudentProfileController = async (req, res) => {
  try {
    const student = await Student.findById(req.user.id).select("-password").lean();
    if (!student) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy hồ sơ sinh viên",
      });
    }
    return res.status(200).send({
      success: true,
      data: student,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải hồ sơ sinh viên",
    });
  }
};

const updateStudentProfileController = async (req, res) => {
  try {
    const student = await Student.findById(req.user.id);
    if (!student) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy hồ sơ sinh viên",
      });
    }

    const {
      name,
      avatar,
      phone,
      studentCode,
      major,
      gradeLevel,
      learningGoals,
      desiredSubjects,
      preferredMode,
      preferredSchedule,
      bio,
    } = req.body;

    if (name !== undefined && String(name).trim()) {
      student.name = String(name).trim();
    }
    if (avatar !== undefined) student.avatar = String(avatar).trim();
    if (phone !== undefined) student.phone = String(phone).trim();
    if (studentCode !== undefined) student.studentCode = String(studentCode).trim();
    if (major !== undefined) student.major = String(major).trim();
    if (gradeLevel !== undefined) student.gradeLevel = String(gradeLevel).trim();
    if (learningGoals !== undefined) student.learningGoals = String(learningGoals).trim();
    if (desiredSubjects !== undefined) {
      student.desiredSubjects = normalizeStringArray(desiredSubjects);
    }
    if (["online", "offline", "both", ""].includes(preferredMode)) {
      student.preferredMode = preferredMode;
    }
    if (preferredSchedule && typeof preferredSchedule === "object") {
      student.preferredSchedule = {
        days: normalizeStringArray(preferredSchedule.days),
        timeSlot: String(preferredSchedule.timeSlot || "").trim(),
      };
    }
    if (bio !== undefined) student.bio = String(bio).trim();

    await student.save();

    const safeStudent = student.toObject();
    delete safeStudent.password;

    return res.status(200).send({
      success: true,
      message: "Cập nhật hồ sơ sinh viên thành công",
      data: safeStudent,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật hồ sơ sinh viên",
    });
  }
};

const submitStudentSurveyController = async (req, res) => {
  try {
    const student = await Student.findById(req.user.id);
    if (!student) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy sinh viên",
      });
    }

    const subjects = normalizeStringArray(req.body.subjects);
    const level = String(req.body.level || "").trim();
    const goal = String(req.body.goal || "").trim();
    const preferredDays = normalizeStringArray(req.body.preferredDays);
    const preferredTimeSlot = String(req.body.preferredTimeSlot || "").trim();
    const teachingMode = ["online", "offline", "both"].includes(req.body.teachingMode)
      ? req.body.teachingMode
      : "both";
    const maxFee = Number(req.body.maxFee || 0);
    const extraNotes = String(req.body.extraNotes || "").trim();

    if (subjects.length === 0) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng chọn hoặc nhập ít nhất 1 môn học cần học",
      });
    }

    const surveyAnswers = {
      subjects,
      level,
      goal,
      preferredDays,
      preferredTimeSlot,
      teachingMode,
      maxFee: Number.isFinite(maxFee) && maxFee > 0 ? maxFee : 0,
      extraNotes,
      updatedAt: new Date(),
    };

    const systemTags = await Tag.find({ isActive: true }).lean();
    const learningTags = analyzeSurveyToTags(surveyAnswers, systemTags);

    student.surveyAnswers = surveyAnswers;
    student.learningTags = learningTags;
    student.desiredSubjects = subjects;
    if (level) student.gradeLevel = level;
    if (goal) student.learningGoals = goal;
    student.preferredMode = teachingMode;
    student.preferredSchedule = {
      days: preferredDays,
      timeSlot: preferredTimeSlot,
    };

    await student.save();

    const teachers = await Teacher.find({
      isBlocked: { $ne: true },
      approvalStatus: "approved",
      isAcceptingStudents: { $ne: false },
    })
      .select("-password")
      .lean();

    const rankedTeachers = teachers
      .map((teacher) => ({
        id: teacher._id,
        name: teacher.name,
        email: teacher.email,
        avatar: teacher.avatar || "",
        speciality: teacher.speciality || "",
        subjects: teacher.subjects || [],
        tags: teacher.tags || [],
        degree: teacher.degree || "",
        experience: teacher.experience || "",
        hourlyRate: teacher.hourlyRate || 0,
        teachingMode: teacher.teachingMode || "both",
        voiceRegion: teacher.voiceRegion || "",
        voiceIntroUrl: teacher.voiceIntroUrl || "",
        ratingAverage: teacher.ratingAverage || 0,
        ratingCount: teacher.ratingCount || 0,
        ...scoreTeacherForStudent(teacher, student),
      }))
      .sort((a, b) => b.matchScore - a.matchScore || b.ratingAverage - a.ratingAverage);

    return res.status(200).send({
      success: true,
      message: "Phân tích khảo sát và gợi ý gia sư thành công",
      data: {
        learningTags,
        surveyAnswers,
        recommendedTeachers: rankedTeachers,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể phân tích khảo sát nhu cầu học tập",
    });
  }
};

const createReviewController = async (req, res) => {
  try {
    const studentId = req.user.id;
    const { sessionID, courseID, rating, criteria, comment } = req.body;

    if (!sessionID && !courseID) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng chọn buổi học hoặc khóa học đã hoàn thành để đánh giá",
      });
    }

    const c = criteria || {};
    const crit = {
      teachingQuality: Math.min(5, Math.max(1, Number(c.teachingQuality || rating || 5))),
      communication: Math.min(5, Math.max(1, Number(c.communication || rating || 5))),
      attitude: Math.min(5, Math.max(1, Number(c.attitude || rating || 5))),
      supportLevel: Math.min(5, Math.max(1, Number(c.supportLevel || rating || 5))),
      effectiveness: Math.min(5, Math.max(1, Number(c.effectiveness || rating || 5))),
    };

    const computedAvg =
      criteria && Object.keys(criteria).length > 0
        ? Math.round(
            ((crit.teachingQuality +
              crit.communication +
              crit.attitude +
              crit.supportLevel +
              crit.effectiveness) /
              5) *
              10
          ) / 10
        : Number(rating);

    if (!Number.isFinite(computedAvg) || computedAvg < 1 || computedAvg > 5) {
      return res.status(400).send({
        success: false,
        message: "Điểm đánh giá phải từ 1 đến 5 sao",
      });
    }

    let teacherID = null;
    let relatedId = null;

    if (sessionID) {
      const session = await Session.findById(sessionID);
      if (!session) {
        return res.status(404).send({ success: false, message: "Không tìm thấy buổi học" });
      }
      if (String(session.studentID) !== String(studentId)) {
        return res.status(403).send({
          success: false,
          message: "Bạn không có quyền đánh giá buổi học này",
        });
      }
      if (session.status !== "completed") {
        return res.status(400).send({
          success: false,
          message: "Chỉ có thể đánh giá sau khi buổi học đã hoàn thành",
        });
      }
      const existingReview = await Review.findOne({
        sessionID: session._id,
        reviewerRole: "student",
      });
      if (existingReview || session.isReviewed) {
        return res.status(409).send({
          success: false,
          message: "Bạn đã đánh giá buổi học này rồi",
        });
      }
      teacherID = session.teacherID;
      relatedId = session._id;
      session.isReviewed = true;
      await session.save();
    } else if (courseID) {
      const course = await Course.findById(courseID).lean();
      if (!course) {
        return res.status(404).send({ success: false, message: "Không tìm thấy khóa học" });
      }
      if (!(course.students || []).some((s) => String(s) === String(studentId))) {
        return res.status(403).send({
          success: false,
          message: "Chỉ sinh viên đã đăng ký khóa học mới được phép đánh giá",
        });
      }
      const existingReview = await Review.findOne({
        courseID: course._id,
        studentID: studentId,
        reviewerRole: "student",
      });
      if (existingReview) {
        return res.status(409).send({
          success: false,
          message: "Bạn đã đánh giá khóa học này rồi",
        });
      }
      teacherID = course.teacherID;
      relatedId = course._id;
    }

    const review = await Review.create({
      sessionID: sessionID || null,
      courseID: courseID || null,
      reviewerRole: "student",
      studentID: studentId,
      teacherID,
      rating: computedAvg,
      criteria: crit,
      comment: String(comment || "").trim(),
    });

    const stats = await Review.aggregate([
      { $match: { teacherID, reviewerRole: "student", isHidden: { $ne: true } } },
      {
        $group: {
          _id: "$teacherID",
          avg: { $avg: "$rating" },
          count: { $sum: 1 },
        },
      },
    ]);

    const ratingAverage = stats[0] ? Math.round(stats[0].avg * 10) / 10 : computedAvg;
    const ratingCount = stats[0] ? stats[0].count : 1;

    await Teacher.findByIdAndUpdate(teacherID, {
      ratingAverage,
      ratingCount,
    });

    const student = await Student.findById(studentId).select("name").lean();
    await Notification.create({
      recipientId: teacherID,
      recipientRole: "teacher",
      title: "Bạn nhận được đánh giá mới",
      message: `${student?.name || "Sinh viên"} đã đánh giá ${computedAvg} sao cho buổi học/khóa học của bạn.`,
      type: "review",
      relatedId,
    });

    return res.status(201).send({
      success: true,
      message: "Cảm ơn bạn đã gửi đánh giá gia sư",
      data: {
        review,
        ratingAverage,
        ratingCount,
      },
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).send({
        success: false,
        message: "Bạn đã đánh giá lượt học này trước đó",
      });
    }
    return res.status(500).send({
      success: false,
      message: "Không thể gửi đánh giá",
    });
  }
};

const getTeacherReviewsController = async (req, res) => {
  try {
    const reviews = await Review.find({
      teacherID: req.params.id,
      reviewerRole: "student",
      isHidden: { $ne: true },
    })
      .populate("studentID", "name avatar")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).send({
      success: true,
      data: reviews,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách đánh giá",
    });
  }
};

const toggleFavoriteTeacherController = async (req, res) => {
  try {
    const student = await Student.findById(req.user.id);
    if (!student) {
      return res.status(404).send({ success: false, message: "Không tìm thấy sinh viên" });
    }
    const teacherId = String(req.params.teacherId);
    const current = (student.favoriteTeachers || []).map(String);
    let isFavorite = false;
    if (current.includes(teacherId)) {
      student.favoriteTeachers = student.favoriteTeachers.filter(
        (id) => String(id) !== teacherId
      );
    } else {
      student.favoriteTeachers.push(teacherId);
      isFavorite = true;
    }
    await student.save();

    return res.status(200).send({
      success: true,
      message: isFavorite ? "Đã thêm gia sư vào danh sách yêu thích" : "Đã bỏ yêu thích gia sư",
      data: {
        isFavorite,
        favoriteTeachers: student.favoriteTeachers.map(String),
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật gia sư yêu thích",
    });
  }
};

const getFavoriteTeachersController = async (req, res) => {
  try {
    const student = await Student.findById(req.user.id).select("favoriteTeachers learningTags").lean();
    if (!student) {
      return res.status(404).send({ success: false, message: "Không tìm thấy sinh viên" });
    }
    const teachers = await Teacher.find({
      _id: { $in: student.favoriteTeachers || [] },
      isBlocked: { $ne: true },
      approvalStatus: "approved",
    })
      .select("-password")
      .lean();

    return res.status(200).send({
      success: true,
      data: teachers.map((t) => ({
        id: t._id,
        ...t,
        ...scoreTeacherForStudent(t, student),
      })),
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách gia sư yêu thích",
    });
  }
};

const compareTeachersController = async (req, res) => {
  try {
    const ids = String(req.query.ids || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
    if (ids.length === 0) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng chọn ít nhất 1 gia sư để so sánh",
      });
    }

    const student = await Student.findById(req.user.id).select("-password").lean();
    const teachers = await Teacher.find({
      _id: { $in: ids },
      isBlocked: { $ne: true },
      approvalStatus: "approved",
    })
      .select("-password")
      .lean();

    return res.status(200).send({
      success: true,
      data: teachers.map((t) => ({
        id: t._id,
        name: t.name,
        avatar: t.avatar || "",
        speciality: t.speciality || "",
        degree: t.degree || "",
        experience: t.experience || "",
        hourlyRate: t.hourlyRate || 0,
        teachingMode: t.teachingMode || "both",
        voiceRegion: t.voiceRegion || "",
        voiceIntroUrl: t.voiceIntroUrl || "",
        ratingAverage: t.ratingAverage || 0,
        ratingCount: t.ratingCount || 0,
        subjects: t.subjects || [],
        tags: t.tags || [],
        availability: t.availability || [],
        ...scoreTeacherForStudent(t, student),
      })),
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể so sánh gia sư",
    });
  }
};

const getSearchHistoryController = async (req, res) => {
  try {
    const student = await Student.findById(req.user.id).select("searchHistory").lean();
    return res.status(200).send({
      success: true,
      data: student?.searchHistory || [],
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải lịch sử tìm kiếm",
    });
  }
};

const createStudentReportController = async (req, res) => {
  try {
    const { targetType, targetId, targetName, reason, description } = req.body;
    if (!["teacher", "session", "review", "message"].includes(targetType) || !targetId) {
      return res.status(400).send({
        success: false,
        message: "Đối tượng báo cáo không hợp lệ",
      });
    }
    if (!String(reason || "").trim()) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập lý do báo cáo",
      });
    }

    const student = await Student.findById(req.user.id).select("name").lean();
    const report = await Report.create({
      reporterRole: "student",
      reporterId: req.user.id,
      reporterName: student?.name || "",
      targetType,
      targetId,
      targetName: String(targetName || "").trim(),
      reason: String(reason).trim(),
      description: String(description || "").trim(),
    });

    if (targetType === "review") {
      await Review.updateOne({ _id: targetId }, { $set: { isReported: true } });
    }

    return res.status(201).send({
      success: true,
      message: "Đã gửi báo cáo vi phạm tới Quản trị viên",
      data: report,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể gửi báo cáo",
    });
  }
};

const getNotificationsController = async (req, res) => {
  try {
    const recipientId = req.user.id;
    const recipientRole = req.user.role;
    const [items, unreadCount] = await Promise.all([
      Notification.find({ recipientId, recipientRole })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      Notification.countDocuments({ recipientId, recipientRole, isRead: false }),
    ]);

    return res.status(200).send({
      success: true,
      data: {
        items,
        unreadCount,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải thông báo",
    });
  }
};

const markNotificationReadController = async (req, res) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        recipientId: req.user.id,
        recipientRole: req.user.role,
      },
      { isRead: true },
      { new: true }
    );

    if (!updated) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy thông báo",
      });
    }

    return res.status(200).send({
      success: true,
      data: updated,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật thông báo",
    });
  }
};

const markAllNotificationsReadController = async (req, res) => {
  try {
    await Notification.updateMany(
      {
        recipientId: req.user.id,
        recipientRole: req.user.role,
        isRead: false,
      },
      { isRead: true }
    );

    return res.status(200).send({
      success: true,
      message: "Đã đánh dấu tất cả thông báo là đã đọc",
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật thông báo",
    });
  }
};

module.exports = {
  getStudentDashboardController,
  getStudentProfileController,
  updateStudentProfileController,
  submitStudentSurveyController,
  createReviewController,
  getTeacherReviewsController,
  toggleFavoriteTeacherController,
  getFavoriteTeachersController,
  compareTeachersController,
  getSearchHistoryController,
  createStudentReportController,
  getNotificationsController,
  markNotificationReadController,
  markAllNotificationsReadController,
};
