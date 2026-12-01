const { resolveVndPrice } = require("../utils/pricing");
const { Exam, ExamSubmission } = require("../models/examModel");
const Retake = require("../models/retakeModel");
const Course = require("../models/courseModel");
const Teacher = require("../models/teacherModel");
const Student = require("../models/studentModel");
const Notification = require("../models/notificationModel");
const { normalizeText } = require("../utils/matching");

const createExamController = async (req, res) => {
  try {
    const role = req.user.role;
    if (role !== "teacher" && role !== "admin") {
      return res.status(403).send({
        success: false,
        message: "Chỉ Gia sư hoặc Quản trị viên mới có quyền tạo bài thi cuối khóa",
      });
    }

    const { courseID, title, description, durationMinutes, passingScore, questions } =
      req.body;
    if (!courseID || !String(title || "").trim()) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng chọn khóa học và nhập tiêu đề bài kiểm tra",
      });
    }

    const course = await Course.findById(courseID);
    if (!course) {
      return res.status(404).send({ success: false, message: "Không tìm thấy khóa học" });
    }

    if (role === "teacher") {
      const teacher = await Teacher.findById(req.user.id).select("approvalStatus isBlocked");
      if (!teacher || teacher.isBlocked || teacher.approvalStatus !== "approved") {
        return res.status(403).send({
          success: false,
          message: "Hồ sơ Gia sư chưa được duyệt nên chưa thể tạo bài thi",
        });
      }
      if (String(course.teacherID) !== String(req.user.id)) {
        return res.status(403).send({
          success: false,
          message: "Bạn chỉ có thể tạo bài thi cho khóa học do chính bạn phụ trách",
        });
      }
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).send({
        success: false,
        message: "Bài kiểm tra phải có ít nhất 1 câu hỏi",
      });
    }

    const normalizedQuestions = questions.map((q, idx) => {
      const type = q.type === "essay" ? "essay" : "mcq";
      const questionText = String(q.questionText || "").trim();
      if (!questionText) {
        throw new Error(`Câu hỏi số ${idx + 1} chưa có nội dung`);
      }
      const points = Math.max(1, Number(q.points || 10));
      if (type === "mcq") {
        const options = Array.isArray(q.options)
          ? q.options.map((o) => String(o || "").trim()).filter(Boolean)
          : [];
        if (options.length < 2) {
          throw new Error(`Câu hỏi trắc nghiệm số ${idx + 1} cần ít nhất 2 đáp án`);
        }
        const correctOptionIndex = Number(q.correctOptionIndex || 0);
        if (correctOptionIndex < 0 || correctOptionIndex >= options.length) {
          throw new Error(`Đáp án đúng của câu hỏi ${idx + 1} không hợp lệ`);
        }
        return {
          type,
          questionText,
          options,
          correctOptionIndex,
          essayKeywords: [],
          points,
        };
      }

      const keywords = Array.isArray(q.essayKeywords)
        ? q.essayKeywords.map((k) => String(k || "").trim()).filter(Boolean)
        : typeof q.essayKeywords === "string"
        ? q.essayKeywords
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean)
        : [];
      return {
        type: "essay",
        questionText,
        options: [],
        correctOptionIndex: 0,
        essayKeywords: keywords,
        points,
      };
    });

    const exam = await Exam.create({
      courseID: course._id,
      teacherID: course.teacherID,
      createdByRole: role,
      title: String(title).trim(),
      description: String(description || "").trim(),
      durationMinutes: Math.min(180, Math.max(5, Number(durationMinutes || 30))),
      passingScore: Math.min(100, Math.max(1, Number(passingScore || 60))),
      questions: normalizedQuestions,
      isPublished: true,
    });

    return res.status(201).send({
      success: true,
      message: "Đã tạo bài kiểm tra cuối khóa thành công",
      data: exam,
    });
  } catch (error) {
    return res.status(400).send({
      success: false,
      message: error.message || "Không thể tạo bài kiểm tra",
    });
  }
};

const getExamsByCourseController = async (req, res) => {
  try {
    const course = await Course.findById(req.params.courseId).lean();
    if (!course) {
      return res.status(404).send({ success: false, message: "Không tìm thấy khóa học" });
    }

    if (
      req.user.role === "student" &&
      !(course.students || []).some((s) => String(s) === String(req.user.id))
    ) {
      return res.status(403).send({
        success: false,
        message: "Bạn cần đăng ký khóa học này mới có thể xem bài thi",
      });
    }

    const exams = await Exam.find({ courseID: course._id, isPublished: true })
      .sort({ createdAt: -1 })
      .lean();

    const safeExams =
      req.user.role === "student"
        ? exams.map((ex) => ({
            ...ex,
            questions: (ex.questions || []).map((q) => ({
              type: q.type,
              questionText: q.questionText,
              options: q.options,
              points: q.points,
            })),
          }))
        : exams;

    return res.status(200).send({
      success: true,
      data: safeExams,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải bài kiểm tra",
    });
  }
};

const getMyExamsOverviewController = async (req, res) => {
  try {
    const role = req.user.role;
    const userId = String(req.user.id);

    if (role === "student") {
      const enrolledCourses = await Course.find({ students: userId })
        .populate("teacherID", "name email speciality")
        .lean();
      const courseIds = enrolledCourses.map((c) => c._id);
      const [exams, submissions, retakes] = await Promise.all([
        Exam.find({ courseID: { $in: courseIds }, isPublished: true })
          .populate("courseID", "title subject fee teacherName")
          .sort({ createdAt: -1 })
          .lean(),
        ExamSubmission.find({ studentID: userId })
          .populate("examID", "title passingScore durationMinutes")
          .populate("courseID", "title subject fee")
          .populate("teacherID", "name email")
          .sort({ createdAt: -1 })
          .lean(),
        Retake.find({ studentID: userId })
          .populate("originalCourseID", "title subject fee")
          .populate("originalTeacherID", "name email")
          .populate("newTeacherID", "name email speciality")
          .sort({ createdAt: -1 })
          .lean(),
      ]);

      const safeExams = exams.map((ex) => ({
        ...ex,
        questions: (ex.questions || []).map((q) => ({
          type: q.type,
          questionText: q.questionText,
          options: q.options,
          points: q.points,
        })),
      }));

      return res.status(200).send({
        success: true,
        data: { enrolledCourses, exams: safeExams, submissions, retakes },
      });
    }

    if (role === "teacher") {
      const [courses, exams, submissions, retakes] = await Promise.all([
        Course.find({ teacherID: userId }).sort({ createdAt: -1 }).lean(),
        Exam.find({ teacherID: userId })
          .populate("courseID", "title subject fee")
          .sort({ createdAt: -1 })
          .lean(),
        ExamSubmission.find({ teacherID: userId })
          .populate("studentID", "name email")
          .populate("examID", "title passingScore")
          .populate("courseID", "title subject")
          .sort({ createdAt: -1 })
          .lean(),
        Retake.find({ $or: [{ originalTeacherID: userId }, { newTeacherID: userId }] })
          .populate("studentID", "name email")
          .populate("originalCourseID", "title fee")
          .populate("newTeacherID", "name")
          .sort({ createdAt: -1 })
          .lean(),
      ]);
      return res.status(200).send({
        success: true,
        data: { courses, exams, submissions, retakes },
      });
    }

    const [courses, exams, submissions, retakes] = await Promise.all([
      Course.find().sort({ createdAt: -1 }).lean(),
      Exam.find()
        .populate("courseID", "title subject fee")
        .populate("teacherID", "name email")
        .sort({ createdAt: -1 })
        .lean(),
      ExamSubmission.find()
        .populate("studentID", "name email")
        .populate("teacherID", "name email")
        .populate("examID", "title passingScore")
        .populate("courseID", "title subject")
        .sort({ createdAt: -1 })
        .lean(),
      Retake.find()
        .populate("studentID", "name email")
        .populate("originalCourseID", "title fee")
        .populate("originalTeacherID", "name")
        .populate("newTeacherID", "name")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return res.status(200).send({
      success: true,
      data: { courses, exams, submissions, retakes },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải dữ liệu bài thi & học lại",
    });
  }
};

const submitExamController = async (req, res) => {
  try {
    const studentId = String(req.user.id);
    const exam = await Exam.findById(req.params.examId);
    if (!exam || !exam.isPublished) {
      return res.status(404).send({ success: false, message: "Không tìm thấy bài thi" });
    }

    const course = await Course.findById(exam.courseID).lean();
    if (!course || !(course.students || []).some((s) => String(s) === studentId)) {
      return res.status(403).send({
        success: false,
        message: "Bạn chưa đăng ký khóa học này nên không thể làm bài thi",
      });
    }

    const submittedAnswers = Array.isArray(req.body.answers) ? req.body.answers : [];
    let rawPoints = 0;
    let maxPoints = 0;

    const gradedAnswers = (exam.questions || []).map((q, idx) => {
      const qPoints = Number(q.points || 10);
      maxPoints += qPoints;

      const userAns = submittedAnswers.find((a) => Number(a.questionIndex) === idx) || {};
      if (q.type === "mcq") {
        const selectedOption = Number(userAns.selectedOption);
        const isCorrect =
          Number.isInteger(selectedOption) && selectedOption === q.correctOptionIndex;
        const earnedPoints = isCorrect ? qPoints : 0;
        rawPoints += earnedPoints;
        return {
          questionIndex: idx,
          selectedOption: Number.isInteger(selectedOption) ? selectedOption : -1,
          essayAnswer: "",
          earnedPoints,
          isCorrect,
        };
      }

      const essayText = String(userAns.essayAnswer || "").trim();
      const keywords = Array.isArray(q.essayKeywords) ? q.essayKeywords : [];
      let earnedPoints = 0;
      let isCorrect = false;
      if (keywords.length > 0 && essayText) {
        const normAns = normalizeText(essayText);
        const hits = keywords.filter((kw) => normAns.includes(normalizeText(kw))).length;
        earnedPoints = Math.round((hits / keywords.length) * qPoints);
        isCorrect = hits >= Math.ceil(keywords.length / 2);
      } else if (essayText.length >= 20) {
        earnedPoints = Math.round(qPoints * 0.7);
        isCorrect = true;
      }
      rawPoints += earnedPoints;
      return {
        questionIndex: idx,
        selectedOption: -1,
        essayAnswer: essayText,
        earnedPoints,
        isCorrect,
      };
    });

    const score = maxPoints > 0 ? Math.round((rawPoints / maxPoints) * 100) : 0;
    const passed = score >= exam.passingScore;

    const submission = await ExamSubmission.create({
      examID: exam._id,
      courseID: exam.courseID,
      studentID: studentId,
      teacherID: exam.teacherID,
      answers: gradedAnswers,
      rawPoints,
      maxPoints,
      score,
      passed,
      retakeEligible: !passed,
      retakeUsed: false,
      submittedAt: new Date(),
    });

    const student = await Student.findById(studentId).select("name").lean();
    await Promise.all([
      Notification.create({
        recipientId: studentId,
        recipientRole: "student",
        title: passed ? "Chúc mừng bạn đã đạt bài thi cuối khóa" : "Kết quả thi cuối khóa: Chưa đạt",
        message: passed
          ? `Bạn đạt ${score}/100 điểm bài thi "${exam.title}" (điểm đạt: ${exam.passingScore}).`
          : `Bạn đạt ${score}/100 điểm bài thi "${exam.title}" (cần ${exam.passingScore}). Bạn đủ điều kiện đăng ký học lại 15 ngày với ưu đãi giảm 50% học phí.`,
        type: "system",
        relatedId: submission._id,
      }),
      Notification.create({
        recipientId: exam.teacherID,
        recipientRole: "teacher",
        title: "Sinh viên vừa hoàn thành bài thi cuối khóa",
        message: `${student?.name || "Sinh viên"} đạt ${score}/100 điểm (${
          passed ? "Đạt" : "Chưa đạt"
        }) trong bài thi "${exam.title}".`,
        type: "system",
        relatedId: submission._id,
      }),
    ]);

    return res.status(201).send({
      success: true,
      message: passed
        ? `Chúc mừng! Bạn đã đạt ${score}/100 điểm.`
        : `Bạn đạt ${score}/100 điểm (chưa đạt ${exam.passingScore}). Bạn có thể đăng ký học lại giảm 50% học phí.`,
      data: submission,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể nộp bài thi",
    });
  }
};

const registerRetakeController = async (req, res) => {
  try {
    const studentId = String(req.user.id);
    const { examSubmissionID, newTeacherID, note } = req.body;

    if (!examSubmissionID) {
      return res.status(400).send({
        success: false,
        message: "Thiếu thông tin kết quả bài thi để áp dụng chính sách học lại",
      });
    }

    const submission = await ExamSubmission.findById(examSubmissionID);
    if (!submission || String(submission.studentID) !== studentId) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy kết quả bài thi của bạn",
      });
    }

    if (submission.passed || !submission.retakeEligible) {
      return res.status(400).send({
        success: false,
        message: "Chỉ sinh viên không đạt bài thi mới đủ điều kiện chính sách học lại",
      });
    }

    if (submission.retakeUsed) {
      return res.status(409).send({
        success: false,
        message: "Kết quả bài thi này đã được sử dụng để đăng ký học lại rồi",
      });
    }

    const course = await Course.findById(submission.originalCourseID || submission.courseID).lean();
    if (!course) {
      return res.status(404).send({ success: false, message: "Không tìm thấy khóa học gốc" });
    }

    const targetTeacherId = newTeacherID || submission.teacherID;
    const newTeacher = await Teacher.findById(targetTeacherId).select(
      "_id name approvalStatus isBlocked hourlyRate"
    );
    if (!newTeacher || newTeacher.isBlocked || newTeacher.approvalStatus !== "approved") {
      return res.status(400).send({
        success: false,
        message: "Gia sư mới được chọn chưa được duyệt hoặc đang bị khóa",
      });
    }

    const originalFee = Math.max(
      0,
      resolveVndPrice(course.fee || newTeacher.hourlyRate || 0, course.feeVnd || 0)
    );
    const discountPercent = 50;
    const finalFee = Math.round((originalFee * (100 - discountPercent)) / 100);
    const retakeDurationDays = 15;
    const startDate = new Date();
    const endDate = new Date(startDate.getTime() + retakeDurationDays * 24 * 60 * 60 * 1000);

    const retake = await Retake.create({
      studentID: studentId,
      originalCourseID: course._id,
      originalTeacherID: submission.teacherID,
      newTeacherID: newTeacher._id,
      examSubmissionID: submission._id,
      retakeDurationDays,
      retakeStartDate: startDate,
      retakeEndDate: endDate,
      originalFee,
      discountPercent,
      finalFee,
      paymentStatus: finalFee === 0 ? "waived" : "pending",
      note: String(note || "").trim(),
      status: "active",
    });

    submission.retakeUsed = true;
    await submission.save();

    const student = await Student.findById(studentId).select("name").lean();
    await Promise.all([
      Notification.create({
        recipientId: studentId,
        recipientRole: "student",
        title: "Đăng ký học lại thành công",
        message: `Bạn đã đăng ký học lại khóa "${course.title}" trong ${retakeDurationDays} ngày với gia sư ${
          newTeacher.name
        }. Học phí sau ưu đãi 50%: ${finalFee.toLocaleString("vi-VN")} VNĐ.`,
        type: "system",
        relatedId: retake._id,
      }),
      Notification.create({
        recipientId: newTeacher._id,
        recipientRole: "teacher",
        title: "Có sinh viên đăng ký học lại",
        message: `Sinh viên ${student?.name || ""} vừa đăng ký học lại khóa "${course.title}" với bạn trong 15 ngày.`,
        type: "system",
        relatedId: retake._id,
      }),
    ]);

    return res.status(201).send({
      success: true,
      message: "Đăng ký học lại (15 ngày, giảm 50% học phí) thành công",
      data: retake,
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).send({
        success: false,
        message: "Bài thi này đã được đăng ký học lại trước đó",
      });
    }
    return res.status(500).send({
      success: false,
      message: "Không thể đăng ký học lại",
    });
  }
};

const payRetakeFeeController = async (req, res) => {
  try {
    const retake = await Retake.findById(req.params.id);
    if (!retake || String(retake.studentID) !== String(req.user.id)) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy hồ sơ đăng ký học lại",
      });
    }

    if (retake.paymentStatus === "paid" || retake.paymentStatus === "waived") {
      return res.status(400).send({
        success: false,
        message: "Học phí học lại đã được thanh toán trước đó",
      });
    }

    if (Number(retake.finalFee || 0) === 0) {
      retake.paymentStatus = "waived";
      await retake.save();
      return res.status(200).send({
        success: true,
        message: "Đã xác nhận miễn học phí học lại",
        data: retake,
      });
    }

    return res.status(400).send({
      success: false,
      message:
        "Vui lòng tạo đơn thanh toán VNĐ (có đối soát) hoặc thanh toán MetaMask tại cổng thanh toán học lại.",
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể xử lý thanh toán học lại",
    });
  }
};

module.exports = {
  createExamController,
  getExamsByCourseController,
  getMyExamsOverviewController,
  submitExamController,
  registerRetakeController,
  payRetakeFeeController,
};
