const {validCredential, publicCredential} = require("../utils/credentials");
const {periods: payPeriodsTable} = require("../utils/periods");
const Course = require("../models/courseModel");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Account = require("../models/accountModel.js");
const Parent = require("../models/parentModel.js");
const Student = require("../models/studentModel.js");
const Teacher = require("../models/teacherModel.js");
const Admin = require("../models/adminModel.js");
const Session = require("../models/sessionModel.js");
const Tag = require("../models/tagModel.js");
const Review = require("../models/reviewModel.js");
const Notification = require("../models/notificationModel.js");
const { scoreTeacherForStudent, normalizeText } = require("../utils/matching.js");
const {
  hashToken,
  generateOtpCode,
  hashOtp,
  verifyOtp,
  generateResetToken,
} = require("../utils/emailToken.js");
const { saveBase64Upload } = require("../utils/upload.js");
const { sendVerificationEmail } = require("../utils/emailService.js");
const {
  isAcceptedStatus,
  buildAppointmentSummary,
  syncCompletedSessionToLearningRecord,
} = require("../utils/appointments.js");

const EMAIL_VERIFICATION_TTL_MS = 5 * 60 * 1000;
const EMAIL_VERIFICATION_RESEND_COOLDOWN_MS = 60 * 1000;

const DAY_NAMES_VI = [
  "Chủ nhật",
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
];

function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function getDayOfWeekVi(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return DAY_NAMES_VI[d.getDay()] || "";
}

function isWithinTeacherAvailability(teacher, dateStr, startMin, endMin) {
  const slots = Array.isArray(teacher.availability) ? teacher.availability : [];
  if (slots.length === 0) return false;
  const dayVi = normalizeText(getDayOfWeekVi(dateStr));
  const daySlots = slots.filter((s) => s.date ? s.date === dateStr : normalizeText(s.dayOfWeek) === dayVi);
  if (daySlots.length === 0) return false;

  return daySlots.some((slot) => {
    const sMin = timeToMinutes(slot.startTime);
    const eMin = timeToMinutes(slot.endTime);
    if (sMin === null || eMin === null) return false;
    return slot.date ? startMin === sMin && endMin === eMin : startMin >= sMin && endMin <= eMin;
  });
}

function signAuthToken({ profileId, accountId, role, roles, tokenVersion }) {
  return jwt.sign(
    {
      id: profileId,
      accountId,
      myRole: role,
      roles,
      tokenVersion,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
}

const registerController = async (req, res) => {
  let createdAccountId = null;
  let createdProfileModel = null;
  let createdProfileId = null;
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const confirmPassword = req.body.confirmPassword;
    const role = String(req.body.role || "").trim();
    const name = String(req.body.name || "").trim();
    const phone = String(req.body.phone || "").trim();

    if (!["student", "teacher"].includes(role)) {
      return res.status(400).send({
        message: "Vai trò đăng ký không hợp lệ (chỉ hỗ trợ Sinh viên hoặc Gia sư)",
        success: false,
      });
    }

    if (!email || !password || !name || !confirmPassword) {
      return res.status(400).send({
        message: "Vui lòng nhập đầy đủ họ tên, email, mật khẩu và xác nhận mật khẩu",
        success: false,
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).send({
        message: "Vui lòng nhập địa chỉ email hợp lệ",
        success: false,
      });
    }

    if (password.length < 6) {
      return res.status(400).send({
        message: "Mật khẩu phải có ít nhất 6 ký tự",
        success: false,
      });
    }

    if (password !== String(confirmPassword)) {
      return res.status(400).send({
        message: "Mật khẩu xác nhận không khớp",
        success: false,
      });
    }

    const [existAcc, existStudent, existTeacher, existAdmin] = await Promise.all([
      Account.findOne({ email }),
      Student.findOne({ email }),
      Teacher.findOne({ email }),
      Admin.findOne({ email }),
    ]);

    // Nếu tài khoản tồn tại nhưng chưa từng xác thực email (ví dụ lần trước gửi email bị lỗi)
    if (existAcc && !existAcc.isEmailVerified) {
      // Cho phép cập nhật mật khẩu, vai trò và gửi lại OTP thay vì chặn người dùng
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      const otpCode = generateOtpCode();
      const otpHash = hashOtp(otpCode);
      const now = new Date();
      const otpExpires = new Date(now.getTime() + EMAIL_VERIFICATION_TTL_MS);

      existAcc.name = name;
      existAcc.password = hashedPassword;
      existAcc.phone = phone;
      existAcc.roles = [role];
      existAcc.activeRole = role;
      existAcc.emailVerificationCodeHash = otpHash;
      existAcc.emailVerificationExpires = otpExpires;
      existAcc.emailVerificationLastSentAt = now;
      existAcc.emailVerificationAttempts = 0;

      if (role === "teacher") {
        let teacher = await Teacher.findOne({ email });
        if (!teacher) {
          teacher = await Teacher.create({
            name,
            email,
            phone,
            password: hashedPassword,
            role: "teacher",
            accountId: existAcc._id,
            isEmailVerified: false,
            approvalStatus: "pending_email_verification",
            speciality: req.body.speciality ? String(req.body.speciality).trim() : "",
          });
        } else {
          teacher.name = name;
          teacher.phone = phone;
          teacher.password = hashedPassword;
          teacher.speciality = req.body.speciality ? String(req.body.speciality).trim() : teacher.speciality;
          await teacher.save();
        }
        existAcc.teacherProfileId = teacher._id;
      } else {
        let student = await Student.findOne({ email });
        if (!student) {
          student = await Student.create({
            name,
            email,
            phone,
            password: hashedPassword,
            role: "student",
            accountId: existAcc._id,
            isEmailVerified: false,
          });
        } else {
          student.name = name;
          student.phone = phone;
          student.password = hashedPassword;
          await student.save();
        }
        existAcc.studentProfileId = student._id;
      }

      await existAcc.save();

      let emailResult;
      try {
        emailResult = await sendVerificationEmail({ to: email, name, code: otpCode });
      } catch (emailError) {
        console.error("Verification email delivery failed:", emailError.message);
        return res.status(503).send({
          success: false,
          message: emailError.code === "EMAIL_NOT_CONFIGURED"
            ? "Chưa cấu hình tài khoản gửi email (EMAIL_USER/EMAIL_PASS) trong hệ thống."
            : `Gửi email xác thực thất bại: ${emailError.message}`,
        });
      }

      return res.status(200).send({
        success: true,
        message: emailResult?.devMode
          ? `Mã OTP của bạn là: ${otpCode} (Chế độ phát triển)`
          : "Mã xác thực đã được gửi đến email của bạn.",
        data: {
          email,
          role,
          requiresEmailVerification: true,
          expiresAt: otpExpires.toISOString(),
          resendAvailableAt: new Date(
            now.getTime() + EMAIL_VERIFICATION_RESEND_COOLDOWN_MS
          ).toISOString(),
          otpCode: emailResult?.devMode ? otpCode : undefined,
        },
      });
    }

    if (existAcc || existStudent || existTeacher || existAdmin) {
      let existingRoleLabel = "trên hệ thống";
      if (existAdmin || existAcc?.roles?.includes("admin")) {
        existingRoleLabel = "Quản trị viên";
      } else if (existStudent && existTeacher) {
        existingRoleLabel = "Sinh viên và Gia sư";
      } else if (existStudent) {
        existingRoleLabel = "Sinh viên";
      } else if (existTeacher) {
        existingRoleLabel = "Gia sư";
      }

      return res.status(409).send({
        success: false,
        message: `Email ${email} đã được đăng ký tài khoản ${existingRoleLabel}. Mỗi email chỉ được tạo một tài khoản duy nhất.`,
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const otpCode = generateOtpCode();
    const otpHash = hashOtp(otpCode);
    const now = new Date();
    const otpExpires = new Date(now.getTime() + EMAIL_VERIFICATION_TTL_MS);

    const account = await Account.create({
      name,
      email,
      password: hashedPassword,
      phone,
      roles: [role],
      activeRole: role,
      isEmailVerified: false,
      emailVerificationCodeHash: otpHash,
      emailVerificationExpires: otpExpires,
      emailVerificationLastSentAt: now,
      emailVerificationAttempts: 0,
    });
    createdAccountId = account._id;

    if (role === "teacher") {
      const teacher = await Teacher.create({
        name,
        email,
        phone,
        password: hashedPassword,
        role: "teacher",
        accountId: account._id,
        isEmailVerified: false,
        approvalStatus: "pending_email_verification",
        speciality: req.body.speciality ? String(req.body.speciality).trim() : "",
      });
      createdProfileModel = Teacher;
      createdProfileId = teacher._id;
      account.teacherProfileId = teacher._id;
    } else {
      const student = await Student.create({
        name,
        email,
        phone,
        password: hashedPassword,
        role: "student",
        accountId: account._id,
        isEmailVerified: false,
      });
      createdProfileModel = Student;
      createdProfileId = student._id;
      account.studentProfileId = student._id;
    }

    await account.save();
    let emailResult;
    try {
      emailResult = await sendVerificationEmail({ to: email, name, code: otpCode });
    } catch (emailError) {
      console.error("Verification email delivery failed:", emailError.message);
      const deliveryError = new Error(
        emailError.code === "EMAIL_NOT_CONFIGURED"
          ? "Chưa cấu hình tài khoản gửi email (EMAIL_USER/EMAIL_PASS) trong file .env."
          : `Gửi email xác thực thất bại: ${emailError.message}`
      );
      deliveryError.code = "EMAIL_DELIVERY_FAILED";
      throw deliveryError;
    }

    return res.status(201).send({
      success: true,
      message: emailResult?.devMode
        ? `Mã OTP của bạn là: ${otpCode} (Chế độ phát triển)`
        : "Mã xác thực đã được gửi đến email của bạn.",
      data: {
        email,
        role,
        requiresEmailVerification: true,
        expiresAt: otpExpires.toISOString(),
        resendAvailableAt: new Date(
          now.getTime() + EMAIL_VERIFICATION_RESEND_COOLDOWN_MS
        ).toISOString(),
        otpCode: emailResult?.devMode ? otpCode : undefined,
      },
    });
  } catch (error) {
    if (createdAccountId) {
      const cleanup = [
        Account.deleteOne({ _id: createdAccountId }),
        ...(createdProfileModel && createdProfileId
          ? [createdProfileModel.deleteOne({ _id: createdProfileId })]
          : []),
      ];
      const cleanupResults = await Promise.allSettled(cleanup);
      cleanupResults.forEach((result) => {
        if (result.status === "rejected") {
          console.error("Registration rollback failed:", result.reason.message);
        }
      });
    }
    if (error && error.code === 11000) {
      return res.status(409).send({
        success: false,
        message: "Email này đã được sử dụng trên hệ thống",
      });
    }
    console.error("Registration failed:", error.message);
    if (error && (error.code === "EMAIL_DELIVERY_FAILED" || error.message.includes("EMAIL_USER") || error.code === "EMAIL_NOT_CONFIGURED")) {
      return res.status(503).send({
        message: error.message || "Không thể gửi email xác thực lúc này. Vui lòng kiểm tra cấu hình email và thử lại.",
        success: false,
      });
    }
    return res.status(500).send({ message: "Server error", success: false });
  }
};

const verifyEmailController = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const code = String(req.body.code || "").trim();

    if (!email || !code) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập đầy đủ email và mã xác thực",
      });
    }

    if (!/^\d{6}$/.test(code)) {
      return res.status(400).send({
        success: false,
        message: "Mã xác thực phải gồm đúng 6 chữ số",
      });
    }

    const account = await Account.findOne({ email });
    if (!account) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy tài khoản với email này",
      });
    }

    if (account.isEmailVerified) {
      return res.status(409).send({
        success: false,
        message: "Email này đã được xác thực trước đó. Bạn có thể đăng nhập ngay.",
      });
    }

    if (!account.emailVerificationCodeHash || !account.emailVerificationExpires) {
      return res.status(400).send({
        success: false,
        message: "Không có mã xác thực hợp lệ. Vui lòng gửi lại mã mới.",
      });
    }

    if (new Date() > account.emailVerificationExpires) {
      account.emailVerificationCodeHash = "";
      account.emailVerificationExpires = null;
      await account.save();
      return res.status(400).send({
        success: false,
        message: "Mã xác thực đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.",
      });
    }

    if (account.emailVerificationAttempts >= 5) {
      await Account.updateOne(
        { _id: account._id, isEmailVerified: false },
        {
          $set: {
            emailVerificationCodeHash: "",
            emailVerificationExpires: null,
          },
        }
      );
      return res.status(429).send({
        success: false,
        message: "Bạn đã nhập sai mã 5 lần. Vui lòng gửi lại mã xác thực mới.",
      });
    }

    if (!verifyOtp(code, account.emailVerificationCodeHash)) {
      const attempt = await Account.findOneAndUpdate(
        {
          _id: account._id,
          isEmailVerified: false,
          $or: [
            { emailVerificationAttempts: { $lt: 5 } },
            { emailVerificationAttempts: { $exists: false } },
          ],
        },
        { $inc: { emailVerificationAttempts: 1 } },
        { new: true }
      );
      if (!attempt) {
        return res.status(429).send({
          success: false,
          message: "Bạn đã nhập sai mã 5 lần. Vui lòng gửi lại mã xác thực mới.",
        });
      }
      if (attempt.emailVerificationAttempts >= 5) {
        await Account.updateOne(
          { _id: account._id, isEmailVerified: false },
          {
            $set: {
              emailVerificationCodeHash: "",
              emailVerificationExpires: null,
            },
          }
        );
        return res.status(429).send({
          success: false,
          message: "Bạn đã nhập sai mã 5 lần. Vui lòng gửi lại mã xác thực mới.",
        });
      }
      return res.status(400).send({
        success: false,
        message: "Mã xác thực không chính xác",
      });
    }

    const verificationResult = await Account.updateOne(
      {
        _id: account._id,
        isEmailVerified: false,
        emailVerificationCodeHash: account.emailVerificationCodeHash,
        emailVerificationExpires: { $gt: new Date() },
        $or: [
          { emailVerificationAttempts: { $lt: 5 } },
          { emailVerificationAttempts: { $exists: false } },
        ],
      },
      {
        $set: {
          isEmailVerified: true,
          emailVerificationCodeHash: "",
          emailVerificationExpires: null,
          emailVerificationAttempts: 0,
        },
      }
    );
    if (verificationResult.modifiedCount !== 1) {
      return res.status(400).send({
        success: false,
        message: "Mã xác thực đã được sử dụng hoặc không còn hợp lệ. Vui lòng thử lại.",
      });
    }

    if (account.studentProfileId) {
      await Student.updateOne(
        { _id: account.studentProfileId },
        { $set: { isEmailVerified: true } }
      );
    }

    let nextApprovalStatus = null;
    if (account.teacherProfileId) {
      const teacher = await Teacher.findById(account.teacherProfileId);
      if (teacher) {
        teacher.isEmailVerified = true;
        if (teacher.approvalStatus === "pending_email_verification") {
          teacher.approvalStatus = "pending_profile";
        }
        nextApprovalStatus = teacher.approvalStatus;
        await teacher.save();
      }
    }

    return res.status(200).send({
      success: true,
      message:
        account.activeRole === "teacher"
          ? "Xác thực email thành công! Hãy đăng nhập và hoàn thiện hồ sơ gia sư để gửi Admin xét duyệt."
          : "Xác thực email thành công! Bạn có thể đăng nhập ngay bây giờ.",
      data: {
        email: account.email,
        role: account.activeRole,
        approvalStatus: nextApprovalStatus,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể xác thực email",
    });
  }
};

const resendVerificationController = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập email cần gửi lại mã",
      });
    }

    const account = await Account.findOne({ email });
    if (!account) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy tài khoản với email này",
      });
    }

    if (account.isEmailVerified) {
      return res.status(400).send({
        success: false,
        message: "Tài khoản này đã xác thực email rồi",
      });
    }

    const now = new Date();
    const resendCutoff = new Date(
      now.getTime() - EMAIL_VERIFICATION_RESEND_COOLDOWN_MS
    );
    const otpCode = generateOtpCode();
    const otpExpires = new Date(now.getTime() + EMAIL_VERIFICATION_TTL_MS);
    const updatedAccount = await Account.findOneAndUpdate(
      {
        _id: account._id,
        isEmailVerified: false,
        $or: [
          { emailVerificationLastSentAt: null },
          { emailVerificationLastSentAt: { $lte: resendCutoff } },
        ],
      },
      {
        $set: {
          emailVerificationCodeHash: hashOtp(otpCode),
          emailVerificationExpires: otpExpires,
          emailVerificationLastSentAt: now,
          emailVerificationAttempts: 0,
        },
      },
      { new: true }
    );

    if (!updatedAccount) {
      const availableAt = account.emailVerificationLastSentAt
        ? new Date(
            account.emailVerificationLastSentAt.getTime() +
              EMAIL_VERIFICATION_RESEND_COOLDOWN_MS
          )
        : now;
      return res.status(429).send({
        success: false,
        message: "Vui lòng đợi trước khi yêu cầu gửi mã xác thực mới.",
        data: { resendAvailableAt: availableAt.toISOString() },
      });
    }

    let emailResult;
    try {
      emailResult = await sendVerificationEmail({
        to: updatedAccount.email,
        name: updatedAccount.name,
        code: otpCode,
      });
    } catch (error) {
      await Account.updateOne(
        { _id: updatedAccount._id, emailVerificationCodeHash: hashOtp(otpCode) },
        {
          $set: {
            emailVerificationCodeHash: "",
            emailVerificationExpires: null,
          },
        }
      );
      console.error("Verification email delivery failed:", error.message);
      return res.status(503).send({
        success: false,
        message: error.code === "EMAIL_NOT_CONFIGURED"
          ? "Chưa cấu hình tài khoản gửi email (EMAIL_USER/EMAIL_PASS) trong file .env."
          : `Gửi email xác thực thất bại: ${error.message}`,
      });
    }

    return res.status(200).send({
      success: true,
      message: emailResult?.devMode
        ? `Mã OTP mới của bạn là: ${otpCode} (Chế độ phát triển)`
        : "Đã gửi mã xác thực mới đến email của bạn. Mã có hiệu lực trong 5 phút.",
      data: {
        email: updatedAccount.email,
        expiresAt: otpExpires.toISOString(),
        resendAvailableAt: new Date(
          now.getTime() + EMAIL_VERIFICATION_RESEND_COOLDOWN_MS
        ).toISOString(),
        otpCode: emailResult?.devMode ? otpCode : undefined,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể gửi lại mã xác thực",
    });
  }
};

const loginController = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const requestedRole = String(req.body.role || "").trim();

    if (!email || !password) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập đầy đủ email và mật khẩu",
      });
    }

    if (requestedRole === "admin") {
      return res.status(403).send({
        success: false,
        message: "Quản trị viên vui lòng đăng nhập tại cổng /admin/login",
      });
    }

    const account = await Account.findOne({ email });
    if (!account) {
      return res.status(401).send({
        message: "Email hoặc mật khẩu không chính xác",
        success: false,
      });
    }

    if (account.roles.length === 1 && account.roles[0] === "admin") {
      return res.status(403).send({
        success: false,
        message: "Tài khoản Quản trị viên vui lòng đăng nhập tại trang /admin/login",
      });
    }

    const isMatch = await bcrypt.compare(password, account.password);
    if (!isMatch) {
      return res.status(401).send({
        message: "Email hoặc mật khẩu không chính xác",
        success: false,
      });
    }

    if (account.isBlocked) {
      return res.status(403).send({
        message: "Tài khoản của bạn đã bị khóa bởi quản trị viên",
        success: false,
      });
    }

    if (!account.isEmailVerified) {
      return res.status(403).send({
        success: false,
        requiresEmailVerification: true,
        email: account.email,
        message: "Tài khoản chưa xác thực email. Vui lòng nhập mã xác thực.",
        data: {
          expiresAt: account.emailVerificationExpires
            ? account.emailVerificationExpires.toISOString()
            : null,
          resendAvailableAt: account.emailVerificationLastSentAt
            ? new Date(
                account.emailVerificationLastSentAt.getTime() +
                  EMAIL_VERIFICATION_RESEND_COOLDOWN_MS
              ).toISOString()
            : null,
        },
      });
    }

    const nonAdminRoles = account.roles.filter((r) => r !== "admin");
    let targetRole = requestedRole;
    if (!targetRole) {
      targetRole = nonAdminRoles.includes(account.activeRole)
        ? account.activeRole
        : nonAdminRoles[0];
    }

    if (!nonAdminRoles.includes(targetRole)) {
      return res.status(403).send({
        success: false,
        message: `Tài khoản này chưa được kích hoạt vai trò ${
          targetRole === "teacher" ? "Gia sư" : "Sinh viên"
        }`,
      });
    }

    let profileId =
      targetRole === "teacher" ? account.teacherProfileId : account.studentProfileId;
    let profileDoc = null;
    if (targetRole === "teacher" && profileId) {
      profileDoc = await Teacher.findById(profileId).select(
        "_id isBlocked approvalStatus"
      );
    } else if (targetRole === "student" && profileId) {
      profileDoc = await Student.findById(profileId).select("_id isBlocked");
    }

    if (!profileDoc) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy hồ sơ người dùng tương ứng",
      });
    }

    if (profileDoc.isBlocked) {
      return res.status(403).send({
        success: false,
        message: "Tài khoản của bạn đã bị khóa bởi quản trị viên",
      });
    }

    account.activeRole = targetRole;
    account.lastLoginAt = new Date();
    await account.save();

    const token = signAuthToken({
      profileId: profileDoc._id,
      accountId: account._id,
      role: targetRole,
      roles: account.roles,
      tokenVersion: account.tokenVersion,
    });

    return res.status(200).send({
      message: "Đăng nhập thành công",
      success: true,
      data: {
        token,
        role: targetRole,
        roles: nonAdminRoles,
        teacherApprovalStatus: profileDoc.approvalStatus || null,
      },
    });
  } catch (error) {
    console.error("[LOGIN ERROR]", error.name, error.message, error.stack);
    return res
      .status(500)
      .send({ message: "Server error", success: false });
  }
};

const forgotPasswordController = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập email tài khoản của bạn",
      });
    }

    const account = await Account.findOne({ email });
    if (!account) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy tài khoản nào gắn với email này",
      });
    }

    if (account.roles.length === 1 && account.roles[0] === "admin") {
      return res.status(403).send({
        success: false,
        message: "Tài khoản Admin không hỗ trợ tự đặt lại mật khẩu công khai",
      });
    }

    const resetToken = generateResetToken();
    const resetOtp = generateOtpCode();
    account.resetPasswordTokenHash = hashToken(resetOtp);
    account.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
    await account.save();

    return res.status(200).send({
      success: true,
      message: "Đã tạo mã khôi phục mật khẩu (hiệu lực 15 phút)",
      data: {
        email: account.email,
        ...(process.env.NODE_ENV !== "production"
          ? { devResetCode: resetOtp, devResetTokenHint: resetToken.slice(0, 8) }
          : {}),
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể xử lý yêu cầu quên mật khẩu",
    });
  }
};

const resetPasswordController = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const code = String(req.body.code || req.body.token || "").trim();
    const newPassword = String(req.body.newPassword || "");
    const confirmPassword = req.body.confirmPassword;

    if (!email || !code || !newPassword) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập đầy đủ email, mã xác nhận và mật khẩu mới",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).send({
        success: false,
        message: "Mật khẩu mới phải có ít nhất 6 ký tự",
      });
    }

    if (confirmPassword !== undefined && newPassword !== String(confirmPassword)) {
      return res.status(400).send({
        success: false,
        message: "Mật khẩu xác nhận không khớp",
      });
    }

    const account = await Account.findOne({ email });
    if (!account || !account.resetPasswordTokenHash || !account.resetPasswordExpires) {
      return res.status(400).send({
        success: false,
        message: "Mã khôi phục không hợp lệ hoặc chưa được yêu cầu",
      });
    }

    if (new Date() > account.resetPasswordExpires) {
      account.resetPasswordTokenHash = "";
      account.resetPasswordExpires = null;
      await account.save();
      return res.status(400).send({
        success: false,
        message: "Mã khôi phục mật khẩu đã hết hạn",
      });
    }

    if (hashToken(code) !== account.resetPasswordTokenHash) {
      return res.status(400).send({
        success: false,
        message: "Mã khôi phục mật khẩu không chính xác",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(newPassword, salt);

    account.password = hashed;
    account.resetPasswordTokenHash = "";
    account.resetPasswordExpires = null;
    account.tokenVersion += 1;
    await account.save();

    if (account.studentProfileId) {
      await Student.updateOne(
        { _id: account.studentProfileId },
        { $set: { password: hashed } }
      );
    }
    if (account.teacherProfileId) {
      await Teacher.updateOne(
        { _id: account.teacherProfileId },
        { $set: { password: hashed } }
      );
    }

    return res.status(200).send({
      success: true,
      message: "Đặt lại mật khẩu thành công! Vui lòng đăng nhập lại bằng mật khẩu mới.",
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể đặt lại mật khẩu",
    });
  }
};

const changePasswordController = async (req, res) => {
  try {
    const currentPassword = String(req.body.currentPassword || "");
    const newPassword = String(req.body.newPassword || "");

    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới (tối thiểu 6 ký tự)",
      });
    }

    const account = req.user.accountId
      ? await Account.findById(req.user.accountId)
      : null;

    if (!account) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy tài khoản",
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, account.password);
    if (!isMatch) {
      return res.status(400).send({
        success: false,
        message: "Mật khẩu hiện tại không chính xác",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(newPassword, salt);
    account.password = hashed;
    account.tokenVersion += 1;
    await account.save();

    if (account.studentProfileId) {
      await Student.updateOne(
        { _id: account.studentProfileId },
        { $set: { password: hashed } }
      );
    }
    if (account.teacherProfileId) {
      await Teacher.updateOne(
        { _id: account.teacherProfileId },
        { $set: { password: hashed } }
      );
    }

    const token = signAuthToken({
      profileId: req.user.id,
      accountId: account._id,
      role: req.user.role,
      roles: account.roles,
      tokenVersion: account.tokenVersion,
    });

    return res.status(200).send({
      success: true,
      message: "Đổi mật khẩu thành công",
      data: { token },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể đổi mật khẩu",
    });
  }
};

const logoutController = async (req, res) => {
  try {
    if (req.user?.accountId) {
      await Account.updateOne(
        { _id: req.user.accountId },
        { $inc: { tokenVersion: 1 } }
      );
    }
    return res.status(200).send({
      success: true,
      message: "Đăng xuất an toàn thành công",
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể đăng xuất",
    });
  }
};

const switchRoleController = async (req, res) => {
  try {
    const targetRole = String(req.body.targetRole || "").trim();
    if (!["student", "teacher", "parent"].includes(targetRole)) {
      return res.status(400).send({
        success: false,
        message: "Vai trò chuyển đổi không hợp lệ",
      });
    }

    const account = await Account.findById(req.user.accountId);
    if (!account || !account.roles.includes(targetRole)) {
      return res.status(403).send({
        success: false,
        message: "Tài khoản của bạn chưa có quyền sử dụng vai trò này",
      });
    }

    const profileId = targetRole === "teacher" ? account.teacherProfileId : targetRole === "parent" ? account.parentProfileId : account.studentProfileId;
    if (!profileId) {
      return res.status(404).send({
        success: false,
        message: "Chưa tìm thấy hồ sơ cho vai trò này",
      });
    }

    let teacherApprovalStatus = null;
    if (targetRole === "teacher") {
      const tc = await Teacher.findById(profileId).select("approvalStatus isBlocked");
      if (!tc || tc.isBlocked) {
        return res.status(403).send({
          success: false,
          message: "Hồ sơ Gia sư đã bị khóa",
        });
      }
      teacherApprovalStatus = tc.approvalStatus;
    }

    account.activeRole = targetRole;
    await account.save();

    const token = signAuthToken({
      profileId,
      accountId: account._id,
      role: targetRole,
      roles: account.roles,
      tokenVersion: account.tokenVersion,
    });

    return res.status(200).send({
      success: true,
      message: `Đã chuyển sang vai trò ${
        targetRole === "teacher" ? "Gia sư" : "Sinh viên"
      }`,
      data: {
        token,
        role: targetRole,
        roles: account.roles.filter((r) => r !== "admin"),
        teacherApprovalStatus,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể chuyển đổi vai trò",
    });
  }
};

const requestAdditionalRoleController = async (req, res) => {
  try {
    const targetRole = String(req.body.targetRole || "").trim();
    if (!["student", "teacher", "parent"].includes(targetRole)) {
      return res.status(400).send({
        success: false,
        message: "Vai trò yêu cầu không hợp lệ",
      });
    }

    const account = await Account.findById(req.user.accountId);
    if (!account || !account.isEmailVerified) {
      return res.status(403).send({
        success: false,
        message: "Vui lòng xác thực email trước khi kích hoạt thêm vai trò",
      });
    }

    if (account.roles.includes(targetRole)) {
      return res.status(409).send({
        success: false,
        message: "Tài khoản của bạn đã có vai trò này rồi",
      });
    }

    if (targetRole === "teacher") {
      const teacher = await Teacher.create({
        name: account.name,
        email: account.email,
        phone: account.phone,
        password: account.password,
        role: "teacher",
        accountId: account._id,
        isEmailVerified: true,
        approvalStatus: "pending_profile",
      });
      account.teacherProfileId = teacher._id;
    } else if (targetRole === "parent") {
      const parent = await Parent.create({ name: account.name, accountId: account._id });
      account.parentProfileId = parent._id;
    } else {
      const student = await Student.create({
        name: account.name,
        email: account.email,
        phone: account.phone,
        password: account.password,
        role: "student",
        accountId: account._id,
        isEmailVerified: true,
      });
      account.studentProfileId = student._id;
    }

    account.roles.push(targetRole);
    await account.save();

    return res.status(201).send({
      success: true,
      message:
        targetRole === "teacher"
          ? "Đã kích hoạt hồ sơ Gia sư trên cùng tài khoản! Hãy chuyển sang vai trò Gia sư để hoàn thiện hồ sơ và gửi Admin xét duyệt."
          : "Đã kích hoạt hồ sơ Sinh viên trên cùng tài khoản!",
      data: {
        roles: account.roles.filter((r) => r !== "admin"),
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể kích hoạt vai trò mới",
    });
  }
};

const uploadFileController = async (req, res) => {
  try {
    const { dataUrl, prefix } = req.body;
    const url = saveBase64Upload(dataUrl, prefix || "doc");
    return res.status(200).send({
      success: true,
      message: "Tải tệp lên thành công",
      data: { url },
    });
  } catch (error) {
    return res.status(400).send({
      success: false,
      message: error.message || "Không thể tải tệp lên",
    });
  }
};

const userInfoController = async (req, res) => {
  try {
    const role = req.user?.role || req.body.role;
    const userId = req.user?.id || req.body.userId;

    if (role === "admin") {
      const admin = await Admin.findById(userId).select("-password").lean();
      if (!admin) {
        return res.status(200).send({ message: "User not found", success: false });
      }
      return res.status(200).send({
        success: true,
        data: {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: "admin",
          roles: ["admin"],
        },
      });
    }

    const Model = role === "teacher" ? Teacher : role === "parent" ? Parent : Student;
    const user = await Model.findOne({ _id: userId }).select("-password").lean();
    if (!user) {
      return res.status(200).send({
        message: "User not found",
        success: false,
      });
    }

    const account = req.user?.accountId
      ? await Account.findById(req.user.accountId)
          .select("roles isEmailVerified")
          .lean()
      : null;

    const output = {
      id: user._id,
      accountId: req.user?.accountId || user.accountId || null,
      name: user.name,
      email: user.email,
      role,
      roles: account ? account.roles.filter((r) => r !== "admin") : [role],
      isEmailVerified: account ? account.isEmailVerified : Boolean(user.isEmailVerified),
      avatar: user.avatar || "",
      phone: user.phone || "",
      bio: user.bio || "",
      isBlocked: Boolean(user.isBlocked),
    };
    if (role === "student") {
      output.studentCode = user.studentCode || "";
      output.major = user.major || "";
      output.gradeLevel = user.gradeLevel || "";
      output.learningGoals = user.learningGoals || "";
      output.desiredSubjects = user.desiredSubjects || [];
      output.preferredMode = user.preferredMode || "both";
      output.preferredSchedule = user.preferredSchedule || { days: [], timeSlot: "" };
      output.learningTags = user.learningTags || [];
      output.surveyAnswers = user.surveyAnswers || null;
      output.favoriteTeachers = (user.favoriteTeachers || []).map(String);
    }
    if (role === "teacher") {
      output.speciality = user.speciality || "";
      output.subjects = user.subjects || [];
      output.tags = user.tags || [];
      output.degree = user.degree || "";
      output.experience = user.experience || "";
      output.hourlyRate = user.hourlyRate || 0;
      output.ratingAverage = user.ratingAverage || 0;
      output.ratingCount = user.ratingCount || 0;
      output.teachingMode = user.teachingMode || "both";
      output.voiceIntroUrl = user.voiceIntroUrl || "";
      output.voiceIntroDuration = user.voiceIntroDuration || 0;
      output.voiceIntroTitle = user.voiceIntroTitle || "";
      output.voiceRegion = user.voiceRegion || "";
      output.facebookUrl = user.facebookUrl || "";
      output.facebookPublic = user.facebookPublic !== false;
      output.availability = user.availability || [];
      output.daysOff = user.daysOff || [];
      output.isAcceptingStudents = user.isAcceptingStudents !== false;
      output.certificates = user.certificates || [];
      output.experienceProof = user.experienceProof || "";
      output.approvalStatus = user.approvalStatus || "approved";
      output.reviewNote = user.reviewNote || "";
      output.rejectionReason = user.rejectionReason || "";
    }
    return res.status(200).send({
      success: true,
      data: output,
    });
  } catch (error) {
    return res.status(500).send({
      message: "Error getting user info",
      success: false,
    });
  }
};

const bookAppointmentController = async (req, res) => {
  try {
    const studentID = req.user?.role === "student" ? req.user.id : req.body.studentID;
    const {
      teacherID,
      scheduleDateTime,
      date,
      startTime,
      endTime,
      subject,
      note,
      teachingMode,
    } = req.body;

    let finalDate = String(date || "").trim();
    let finalStart = String(startTime || "").trim();
    let finalEnd = String(endTime || "").trim();
    let finalSchedule = String(scheduleDateTime || "").trim();

    if (!finalSchedule && finalDate && finalStart) {
      finalSchedule = `${finalDate}T${finalStart}`;
    } else if (finalSchedule && (!finalDate || !finalStart)) {
      const parts = finalSchedule.split("T");
      if (parts.length === 2) {
        finalDate = finalDate || parts[0];
        finalStart = finalStart || parts[1].slice(0, 5);
      }
    }

    if (!teacherID || !finalSchedule) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn giảng viên, ngày học và giờ học",
      });
    }

    const parsedDate = new Date(finalSchedule);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Thời gian đặt lịch không hợp lệ",
      });
    }

    if (parsedDate.getTime() <= Date.now()) {
      return res.status(400).json({
        success: false,
        message: "Không thể đặt lịch học trong quá khứ",
      });
    }

    const startMin = timeToMinutes(finalStart);
    let endMin = timeToMinutes(finalEnd);
    if (finalEnd && (startMin === null || endMin === null || endMin <= startMin)) {
      return res.status(400).json({
        success: false,
        message: "Giờ kết thúc phải lớn hơn giờ bắt đầu",
      });
    }
    if (startMin !== null && endMin === null) {
      endMin = startMin + 60;
      const eh = String(Math.floor(endMin / 60)).padStart(2, "0");
      const em = String(endMin % 60).padStart(2, "0");
      finalEnd = `${eh}:${em}`;
    }

    const teacher = await Teacher.findById(teacherID).select(
      "_id name isBlocked approvalStatus certificates isAcceptingStudents availability daysOff hourlyRate"
    );
    if (
      !teacher ||
      teacher.isBlocked ||
      teacher.approvalStatus !== "approved" || !teacher.certificates.some(validCredential) ||
      teacher.isAcceptingStudents === false
    ) {
      return res.status(403).json({
        success: false,
        message: "Gia sư hiện chưa được duyệt hoặc đang tạm ngưng nhận học viên",
      });
    }

    if (Array.isArray(teacher.daysOff) && teacher.daysOff.includes(finalDate)) {
      return res.status(400).json({
        success: false,
        message: "Gia sư đã đánh dấu nghỉ vào ngày này, vui lòng chọn ngày khác",
      });
    }

    if (
      startMin !== null &&
      endMin !== null &&
      !isWithinTeacherAvailability(teacher, finalDate, startMin, endMin)
    ) {
      return res.status(400).json({
        success: false,
        message: "Khung giờ bạn chọn nằm ngoài lịch rảnh của gia sư",
      });
    }

    const activeSessions = await Session.find({
      $or: [{teacherID},{studentID}],
      status: { $in: ["pending", "confirmed", "accepted", "completed"] },
    }).lean();

    const hasConflict = activeSessions.some((sess) => {
      if (sess.scheduleDateTime === finalSchedule) return true;
      const sessDate = sess.date || String(sess.scheduleDateTime || "").split("T")[0];
      if (!finalDate || sessDate !== finalDate) return false;

      const sStartStr =
        sess.startTime || String(sess.scheduleDateTime || "").split("T")[1]?.slice(0, 5);
      const sStart = timeToMinutes(sStartStr);
      const sEnd = timeToMinutes(sess.endTime) ?? (sStart !== null ? sStart + 60 : null);
      if (startMin === null || endMin === null || sStart === null || sEnd === null) {
        return false;
      }
      return startMin < sEnd && endMin > sStart;
    });

    if (hasConflict) {
      return res
        .status(400)
        .json({ success: false, message: "This slot is already booked" });
    }

    if(await Course.exists({status:"published",$or:[{teacherID},{students:studentID}],lessons:{$elemMatch:{date:finalDate,startTime:{$lt:finalEnd},endTime:{$gt:finalStart}}}})) return res.status(409).json({success:false,message:"Trùng lịch khóa học"});
    const pa=payPeriodsTable.findIndex(p=>p.start===finalStart), pb=payPeriodsTable.findIndex(p=>p.end===finalEnd);
    if(pa<0||pb<pa||Math.floor(pa/5)!==Math.floor(pb/5))return res.status(400).json({success:false,message:"Chọn giờ bắt đầu và kết thúc đúng tiết học"});
    const newAppointment = new Session({
      payRatePerPeriod: teacher.hourlyRate || 0, payPeriods: pb-pa+1,
      studentID,
      teacherID,
      scheduleDateTime: finalSchedule,
      date: finalDate,
      startTime: finalStart,
      endTime: finalEnd,
      subject: String(subject || "").trim(),
      teachingMode: String(teachingMode || "").trim(),
      note: String(note || "").trim(),
      status: "pending",
      statusHistory: [
        {
          status: "pending",
          changedByRole: "student",
          changedById: String(studentID),
          reason: "Sinh viên gửi yêu cầu đặt lịch",
          changedAt: new Date(),
        },
      ],
    });

    await newAppointment.save();

    const student = await Student.findById(studentID).select("name").lean();
    const timeDisplay = finalEnd
      ? `${finalDate} (${finalStart} - ${finalEnd})`
      : finalSchedule;
    await Notification.create({
      recipientId: teacherID,
      recipientRole: "teacher",
      title: "Yêu cầu đặt lịch hẹn mới",
      message: `${student?.name || "Sinh viên"} đã gửi yêu cầu đặt lịch vào ${timeDisplay}.`,
      type: "appointment",
      relatedId: newAppointment._id,
    });

    return res.status(201).json({
      success: true,
      message: "Appointment booking request sent successfully",
      appointment: newAppointment,
    });
  } catch (error) {
    console.error("Error booking appointment:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
      error: error.message,
    });
  }
};

const teacherDetailsController = async (req, res) => {
  try {
    const tag = String(req.query.tag || "").trim();
    const subject = String(req.query.subject || "").trim();
    const search = String(req.query.search || "").trim();
    const degree = String(req.query.degree || "").trim();
    const teachingMode = String(req.query.teachingMode || "").trim();
    const voiceRegion = String(req.query.voiceRegion || "").trim();
    const minFee = Number(req.query.minFee || 0);
    const maxFee = Number(req.query.maxFee || 0);
    const onlyMatchingSchedule = req.query.strictSchedule === "true";
    const sortBy = String(req.query.sort || "match");
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 8));

    const student =
      req.user?.role === "student"
        ? await Student.findById(req.user.id).select("-password")
        : null;

    if (student && (search || tag || subject || teachingMode)) {
      student.searchHistory = [
        {
          query: search,
          tag,
          subject,
          teachingMode,
          searchedAt: new Date(),
        },
        ...(student.searchHistory || []),
      ].slice(0, 10);
      await student.save();
    }

    const filter = {
      isBlocked: { $ne: true },
      approvalStatus: "approved",
      isAcceptingStudents: { $ne: false },
    };

    const andConditions = [];
    if (tag) {
      andConditions.push({
        $or: [
          { tags: { $regex: tag, $options: "i" } },
          { subjects: { $regex: tag, $options: "i" } },
          { speciality: { $regex: tag, $options: "i" } },
        ],
      });
    }
    if (subject) {
      andConditions.push({
        $or: [
          { subjects: { $regex: subject, $options: "i" } },
          { speciality: { $regex: subject, $options: "i" } },
          { tags: { $regex: subject, $options: "i" } },
        ],
      });
    }
    if (search) {
      andConditions.push({
        $or: [
          { name: { $regex: search, $options: "i" } },
          { speciality: { $regex: search, $options: "i" } },
          { subjects: { $regex: search, $options: "i" } },
          { tags: { $regex: search, $options: "i" } },
          { degree: { $regex: search, $options: "i" } },
        ],
      });
    }
    if (degree) {
      andConditions.push({ degree: { $regex: degree, $options: "i" } });
    }
    if (teachingMode && ["online", "offline", "both"].includes(teachingMode)) {
      if (teachingMode === "both") {
        andConditions.push({ teachingMode: "both" });
      } else {
        andConditions.push({ teachingMode: { $in: [teachingMode, "both"] } });
      }
    }
    if (voiceRegion && ["bac", "trung", "nam", "khac"].includes(voiceRegion)) {
      andConditions.push({ voiceRegion });
    }
    if (Number.isFinite(minFee) && minFee > 0) {
      andConditions.push({ hourlyRate: { $gte: minFee } });
    }
    if (Number.isFinite(maxFee) && maxFee > 0) {
      andConditions.push({ hourlyRate: { $lte: maxFee } });
    }

    if (andConditions.length > 0) {
      filter.$and = andConditions;
    }

    const [teacherData, allApprovedTeachers] = await Promise.all([
      Teacher.find(filter).select("-password").lean(),
      Teacher.find({
        isBlocked: { $ne: true },
        approvalStatus: "approved",
        isAcceptingStudents: { $ne: false },
      })
        .select("degree subjects")
        .lean(),
    ]);

    let enriched = teacherData.filter(t => (t.certificates || []).some(validCredential)).map((teacher) => {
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
        ratingAverage: teacher.ratingAverage || 0,
        ratingCount: teacher.ratingCount || 0,
        teachingMode: teacher.teachingMode || "both",
        voiceIntroUrl: teacher.voiceIntroUrl || "",
        voiceIntroDuration: teacher.voiceIntroDuration || 0,
        voiceIntroTitle: teacher.voiceIntroTitle || "",
        voiceRegion: teacher.voiceRegion || "",
        facebookUrl: teacher.facebookPublic !== false ? teacher.facebookUrl || "" : "",
        facebookPublic: teacher.facebookPublic !== false,
        availability: teacher.availability || [],
        daysOff: teacher.daysOff || [],
        bio: teacher.bio || "",
        ...match,
      };
    });

    if (onlyMatchingSchedule) {
      enriched = enriched.filter((t) => t.scheduleMatches !== false);
    }

    enriched.sort((a, b) => {
      if (sortBy === "rating")
        return b.ratingAverage - a.ratingAverage || b.matchScore - a.matchScore;
      if (sortBy === "fee_asc") return (a.hourlyRate || 0) - (b.hourlyRate || 0);
      if (sortBy === "fee_desc") return (b.hourlyRate || 0) - (a.hourlyRate || 0);
      return b.matchScore - a.matchScore || b.ratingAverage - a.ratingAverage;
    });

    const total = enriched.length;
    const pagedData = hasPagination
      ? enriched.slice((page - 1) * limit, page * limit)
      : enriched;

    const filterOptions = {
      degrees: [
        ...new Set(
          allApprovedTeachers.map((t) => String(t.degree || "").trim()).filter(Boolean)
        ),
      ],
      subjects: [
        ...new Set(
          allApprovedTeachers
            .flatMap((t) => (Array.isArray(t.subjects) ? t.subjects : []))
            .map((s) => String(s || "").trim())
            .filter(Boolean)
        ),
      ],
    };

    return res.status(200).send({
      success: true,
      data: pagedData,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
      studentTags: student?.learningTags || [],
      hasSurvey: Boolean(student?.surveyAnswers),
      favoriteTeachers: (student?.favoriteTeachers || []).map(String),
      filterOptions,
    });
  } catch (error) {
    return res.status(500).send({
      message: "Error getting teacher info",
      success: false,
    });
  }
};

async function buildTeacherDetailPayload(teacherid, studentId) {
  const teacher = await Teacher.findOne({ _id: teacherid }).select("-password").lean();
  if (!teacher || teacher.isBlocked || teacher.approvalStatus !== "approved") {
    return null;
  }

  const [appointments, reviews, student] = await Promise.all([
    Session.find({
      teacherID: teacherid,
      status: { $in: ["pending", "confirmed", "accepted", "completed"] },
    })
      .select("scheduleDateTime date startTime endTime status")
      .sort({ scheduleDateTime: 1 })
      .lean(),
    Review.find({ teacherID: teacherid, reviewerRole: "student", isHidden: { $ne: true } })
      .populate("studentID", "name avatar")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    studentId ? Student.findById(studentId).select("-password").lean() : null,
  ]);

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
    ratingAverage: teacher.ratingAverage || 0,
    ratingCount: teacher.ratingCount || 0,
    teachingMode: teacher.teachingMode || "both",
    voiceIntroUrl: teacher.voiceIntroUrl || "",
    voiceIntroDuration: teacher.voiceIntroDuration || 0,
    voiceIntroTitle: teacher.voiceIntroTitle || "",
    voiceRegion: teacher.voiceRegion || "",
    facebookUrl: teacher.facebookPublic !== false ? teacher.facebookUrl || "" : "",
    facebookPublic: teacher.facebookPublic !== false,
    availability: teacher.availability || [],
    daysOff: teacher.daysOff || [],
    isAcceptingStudents: teacher.isAcceptingStudents !== false,
    certificates: (teacher.certificates || []).filter(validCredential).map(publicCredential),
    bio: teacher.bio || "",
    approvalStatus: teacher.approvalStatus,
    appointmentsList: appointments,
    bookedSlots: appointments.map((a) => a.scheduleDateTime),
    bookedIntervals: appointments.map((a) => ({
      scheduleDateTime: a.scheduleDateTime,
      date: a.date || String(a.scheduleDateTime || "").split("T")[0],
      startTime:
        a.startTime || String(a.scheduleDateTime || "").split("T")[1]?.slice(0, 5) || "",
      endTime: a.endTime || "",
    })),
    reviews,
    isFavorite: student
      ? (student.favoriteTeachers || []).map(String).includes(String(teacher._id))
      : false,
    ...match,
  };
}

const teacherInfoController = async (req, res) => {
  try {
    const teacherid = req.body.teacherID || req.params.id;
    const detail = await buildTeacherDetailPayload(teacherid, req.user?.id);
    if (!detail) {
      return res.status(404).send({
        message: "Gia sư không tồn tại hoặc chưa được duyệt hiển thị",
        success: false,
      });
    }

    return res.status(200).send({
      success: true,
      data: detail,
    });
  } catch (error) {
    return res.status(500).send({
      message: "Error getting teacher info",
      success: false,
    });
  }
};

const appointmentListController = async (req, res) => {
  try {
    const role = req.user?.role || req.body.role;
    const idName = role === "student" ? "studentID" : "teacherID";
    const id = req.user?.id || req.body.userId;

    const allAppointments = await Session.find({ [idName]: id })
      .populate("teacherID", "name email speciality avatar degree teachingMode hourlyRate")
      .populate("studentID", "name email avatar studentCode major learningTags")
      .sort({ scheduleDateTime: -1, createdAt: -1 })
      .lean();

    const summary = buildAppointmentSummary(allAppointments);

    const status = String(req.query?.status || "all").trim();
    const date = String(req.query?.date || "").trim();
    const search = String(req.query?.search || "").trim().toLowerCase();

    const filtered = allAppointments.filter((app) => {
      if (status && status !== "all") {
        if (isAcceptedStatus(status)) {
          if (!isAcceptedStatus(app.status)) return false;
        } else if (app.status !== status) {
          return false;
        }
      }
      if (date) {
        const appDate = app.date || String(app.scheduleDateTime || "").slice(0, 10);
        if (appDate !== date && !String(app.scheduleDateTime || "").startsWith(date)) {
          return false;
        }
      }
      if (search) {
        const teacherName = String(app.teacherID?.name || "").toLowerCase();
        const studentName = String(app.studentID?.name || "").toLowerCase();
        const subject = String(app.subject || "").toLowerCase();
        const speciality = String(app.teacherID?.speciality || "").toLowerCase();
        if (
          !teacherName.includes(search) &&
          !studentName.includes(search) &&
          !subject.includes(search) &&
          !speciality.includes(search)
        ) {
          return false;
        }
      }
      return true;
    });

    const hasPaging = req.query?.page !== undefined || req.query?.limit !== undefined;
    const page = Math.max(1, parseInt(req.query?.page, 10) || 1);
    const limit = hasPaging
      ? Math.min(100, Math.max(1, parseInt(req.query?.limit, 10) || 8))
      : filtered.length || 1;
    const items = hasPaging ? filtered.slice((page - 1) * limit, page * limit) : filtered;

    return res.status(200).json({
      success: true,
      data: {
        items,
        summary,
        pagination: {
          page,
          limit,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
        },
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const updateAppointmentController = async (req, res) => {
  try {
    const appointmentId = req.body._id || req.params.id;
    const { status, cancelReason } = req.body;
    const appointment = await Session.findById(appointmentId);
    if (!appointment) {
      return res.status(404).send({
        success: false,
        message: "Appointment not found",
      });
    }

    const userId = String(req.user?.id || req.body.userId);
    const role = req.user?.role || req.body.role;
    const isOwner =
      (role === "student" && String(appointment.studentID) === userId) ||
      (role === "teacher" && String(appointment.teacherID) === userId);

    if (!isOwner) {
      return res.status(403).send({
        success: false,
        message: "Bạn không có quyền cập nhật lịch hẹn này",
      });
    }

    if (role === "student") {
      if (status !== "cancelled") {
        return res.status(403).send({
          success: false,
          message: "Sinh viên chỉ có thể hủy lịch hẹn",
        });
      }
      if (!["pending", "confirmed", "accepted"].includes(appointment.status)) {
        return res.status(400).send({
          success: false,
          message: "Chỉ có thể hủy lịch hẹn đang chờ xác nhận hoặc đã xác nhận",
        });
      }
      appointment.cancelReason = String(cancelReason || "").trim();
    }

    appointment.status = status;
    appointment.statusHistory.push({
      status,
      changedByRole: role,
      changedById: userId,
      reason: appointment.cancelReason || "",
      changedAt: new Date(),
    });
    await appointment.save();
    await syncCompletedSessionToLearningRecord(appointment);

    if (role === "student" && status === "cancelled") {
      const student = await Student.findById(userId).select("name").lean();
      await Notification.create({
        recipientId: appointment.teacherID,
        recipientRole: "teacher",
        title: "Sinh viên đã hủy lịch hẹn",
        message: `${student?.name || "Sinh viên"} đã hủy lịch hẹn vào ${appointment.scheduleDateTime}. Khung giờ đã được giải phóng.`,
        type: "appointment",
        relatedId: appointment._id,
      });
    }

    return res.status(200).send({
      success: true,
      message: "Appointment Status Updated",
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const rescheduleAppointmentController = async (req, res) => {
  try {
    const appointment = await Session.findById(req.params.id);
    if (!appointment) {
      return res.status(404).send({ success: false, message: "Không tìm thấy lịch hẹn" });
    }

    const userId = String(req.user.id);
    const role = req.user.role;
    const isOwner =
      (role === "student" && String(appointment.studentID) === userId) ||
      (role === "teacher" && String(appointment.teacherID) === userId);
    if (!isOwner) {
      return res.status(403).send({ success: false, message: "Không có quyền đổi lịch này" });
    }

    if (!["pending", "confirmed", "accepted"].includes(appointment.status)) {
      return res.status(400).send({
        success: false,
        message: "Chỉ có thể yêu cầu đổi lịch khi lịch đang chờ hoặc đã xác nhận",
      });
    }

    const newDate = String(req.body.newDate || "").trim();
    const newStartTime = String(req.body.newStartTime || "").trim();
    const newEndTime = String(req.body.newEndTime || "").trim();
    const reason = String(req.body.reason || "").trim();

    if (!newDate || !newStartTime || !newEndTime) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng chọn đầy đủ ngày, giờ bắt đầu và giờ kết thúc mới",
      });
    }

    const newSchedule = new Date(`${newDate}T${newStartTime}`);
    if (Number.isNaN(newSchedule.getTime()) || newSchedule.getTime() <= Date.now()) {
      return res.status(400).send({
        success: false,
        message: "Thời gian đổi lịch phải ở trong tương lai",
      });
    }

    const startMin = timeToMinutes(newStartTime);
    const endMin = timeToMinutes(newEndTime);
    if (startMin === null || endMin === null || endMin <= startMin) {
      return res.status(400).send({
        success: false,
        message: "Giờ kết thúc mới phải lớn hơn giờ bắt đầu",
      });
    }

    const teacher = await Teacher.findById(appointment.teacherID).select(
      "availability daysOff isBlocked approvalStatus"
    );
    if (!teacher || teacher.isBlocked || teacher.approvalStatus !== "approved") {
      return res.status(400).send({
        success: false,
        message: "Gia sư hiện không khả dụng",
      });
    }
    if (Array.isArray(teacher.daysOff) && teacher.daysOff.includes(newDate)) {
      return res.status(400).send({
        success: false,
        message: "Gia sư nghỉ vào ngày mới này",
      });
    }
    if (!isWithinTeacherAvailability(teacher, newDate, startMin, endMin)) {
      return res.status(400).send({
        success: false,
        message: "Khung giờ mới nằm ngoài lịch rảnh của gia sư",
      });
    }

    const otherSessions = await Session.find({
      _id: { $ne: appointment._id },
      teacherID: appointment.teacherID,
      status: { $in: ["pending", "confirmed", "accepted", "completed"] },
    }).lean();

    const conflict = otherSessions.some((sess) => {
      const sessDate = sess.date || String(sess.scheduleDateTime || "").split("T")[0];
      if (sessDate !== newDate) return false;
      const sStart = timeToMinutes(
        sess.startTime || String(sess.scheduleDateTime || "").split("T")[1]?.slice(0, 5)
      );
      const sEnd = timeToMinutes(sess.endTime) ?? (sStart !== null ? sStart + 60 : null);
      if (sStart === null || sEnd === null) return false;
      return startMin < sEnd && endMin > sStart;
    });

    if (conflict) {
      return res.status(400).send({
        success: false,
        message: "Khung giờ mới bị trùng với lịch hẹn khác của gia sư",
      });
    }

    appointment.rescheduleRequest = {
      requestedByRole: role,
      newDate,
      newStartTime,
      newEndTime,
      reason,
      status: "pending",
      requestedAt: new Date(),
    };
    await appointment.save();
    await syncCompletedSessionToLearningRecord(appointment);

    const recipientId = role === "student" ? appointment.teacherID : appointment.studentID;
    const recipientRole = role === "student" ? "teacher" : "student";
    await Notification.create({
      recipientId,
      recipientRole,
      title: "Yêu cầu đổi lịch học",
      message: `${
        role === "student" ? "Sinh viên" : "Gia sư"
      } đề xuất đổi lịch sang ${newDate} (${newStartTime} - ${newEndTime}).`,
      type: "appointment",
      relatedId: appointment._id,
    });

    return res.status(200).send({
      success: true,
      message: "Đã gửi yêu cầu đổi lịch thành công",
      data: appointment,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể gửi yêu cầu đổi lịch",
    });
  }
};

const respondRescheduleController = async (req, res) => {
  try {
    const decision = String(req.body.decision || "").trim();
    if (!["accepted", "rejected"].includes(decision)) {
      return res.status(400).send({
        success: false,
        message: "Quyết định đổi lịch không hợp lệ",
      });
    }

    const appointment = await Session.findById(req.params.id);
    if (!appointment || appointment.rescheduleRequest?.status !== "pending") {
      return res.status(404).send({
        success: false,
        message: "Không có yêu cầu đổi lịch đang chờ xử lý",
      });
    }

    const userId = String(req.user.id);
    const role = req.user.role;
    const isOwner =
      (role === "student" && String(appointment.studentID) === userId) ||
      (role === "teacher" && String(appointment.teacherID) === userId);
    if (!isOwner) {
      return res.status(403).send({ success: false, message: "Không có quyền thao tác" });
    }

    if (appointment.rescheduleRequest.requestedByRole === role) {
      return res.status(400).send({
        success: false,
        message: "Bạn không thể tự duyệt yêu cầu đổi lịch do chính mình gửi",
      });
    }

    const { newDate, newStartTime, newEndTime } = appointment.rescheduleRequest;
    if (decision === "accepted") {
      const startMin = timeToMinutes(newStartTime);
      const endMin = timeToMinutes(newEndTime);
      const otherSessions = await Session.find({
        _id: { $ne: appointment._id },
        $or: [{teacherID: appointment.teacherID},{studentID:appointment.studentID}],
        status: { $in: ["pending", "confirmed", "accepted", "completed"] },
      }).lean();

      const conflict = otherSessions.some((sess) => {
        const sessDate = sess.date || String(sess.scheduleDateTime || "").split("T")[0];
        if (sessDate !== newDate) return false;
        const sStart = timeToMinutes(
          sess.startTime || String(sess.scheduleDateTime || "").split("T")[1]?.slice(0, 5)
        );
        const sEnd = timeToMinutes(sess.endTime) ?? (sStart !== null ? sStart + 60 : null);
        if (sStart === null || sEnd === null) return false;
        return startMin < sEnd && endMin > sStart;
      });
      if (conflict) {
        return res.status(400).send({
          success: false,
          message: "Khung giờ mới đã có lịch trùng, không thể chấp nhận đổi lịch",
        });
      }

      if(await Course.exists({status:"published",$or:[{teacherID:appointment.teacherID},{students:appointment.studentID}],lessons:{$elemMatch:{date:newDate,startTime:{$lt:newEndTime},endTime:{$gt:newStartTime}}}})) return res.status(409).json({success:false,message:"Trùng lịch khóa học"});
      const pa=payPeriodsTable.findIndex(p=>p.start===newStartTime),pb=payPeriodsTable.findIndex(p=>p.end===newEndTime);
      if(pa<0||pb<pa||Math.floor(pa/5)!==Math.floor(pb/5))return res.status(400).json({success:false,message:"Chọn đúng tiết học"});
      appointment.payPeriods=pb-pa+1;
      appointment.date = newDate;
      appointment.startTime = newStartTime;
      appointment.endTime = newEndTime;
      appointment.scheduleDateTime = `${newDate}T${newStartTime}`;
      appointment.reminder24hSent = false;
      appointment.reminder1hSent = false;
      appointment.statusHistory.push({
        status: appointment.status,
        changedByRole: role,
        changedById: userId,
        reason: `Chấp nhận đổi lịch sang ${newDate} (${newStartTime} - ${newEndTime})`,
        changedAt: new Date(),
      });
    } else {
      appointment.statusHistory.push({
        status: appointment.status,
        changedByRole: role,
        changedById: userId,
        reason: "Từ chối yêu cầu đổi lịch",
        changedAt: new Date(),
      });
    }

    appointment.rescheduleRequest.status = decision;
    await appointment.save();
    await syncCompletedSessionToLearningRecord(appointment);

    const recipientId =
      appointment.rescheduleRequest.requestedByRole === "student"
        ? appointment.studentID
        : appointment.teacherID;
    const recipientRole = appointment.rescheduleRequest.requestedByRole;

    await Notification.create({
      recipientId,
      recipientRole,
      title:
        decision === "accepted"
          ? "Yêu cầu đổi lịch đã được chấp nhận"
          : "Yêu cầu đổi lịch bị từ chối",
      message:
        decision === "accepted"
          ? `Lịch học đã chuyển sang ${newDate} (${newStartTime} - ${newEndTime}).`
          : `Yêu cầu đổi lịch sang ${newDate} (${newStartTime} - ${newEndTime}) đã bị từ chối.`,
      type: "appointment",
      relatedId: appointment._id,
    });

    return res.status(200).send({
      success: true,
      message:
        decision === "accepted"
          ? "Đã chấp nhận đổi lịch thành công"
          : "Đã từ chối yêu cầu đổi lịch",
      data: appointment,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể phản hồi yêu cầu đổi lịch",
    });
  }
};

const confirmCompletionController = async (req, res) => {
  try {
    const appointment = await Session.findById(req.params.id);
    if (!appointment) {
      return res.status(404).send({ success: false, message: "Không tìm thấy lịch hẹn" });
    }

    const userId = String(req.user.id);
    const role = req.user.role;
    const isOwner =
      (role === "student" && String(appointment.studentID) === userId) ||
      (role === "teacher" && String(appointment.teacherID) === userId);
    if (!isOwner) {
      return res.status(403).send({ success: false, message: "Không có quyền thao tác" });
    }

    if (!["confirmed", "accepted", "completed"].includes(appointment.status)) {
      return res.status(400).send({
        success: false,
        message: "Chỉ có thể xác nhận hoàn thành cho lịch đã xác nhận",
      });
    }

    if (role === "student") appointment.studentConfirmedComplete = true;
    if (role === "teacher") appointment.teacherConfirmedComplete = true;

    appointment.status = "completed";
    appointment.statusHistory.push({
      status: "completed",
      changedByRole: role,
      changedById: userId,
      reason:
        role === "student"
          ? "Sinh viên xác nhận hoàn thành buổi học"
          : "Gia sư xác nhận hoàn thành buổi học",
      changedAt: new Date(),
    });
    await appointment.save();
    await syncCompletedSessionToLearningRecord(appointment);

    const recipientId = role === "student" ? appointment.teacherID : appointment.studentID;
    const recipientRole = role === "student" ? "teacher" : "student";
    await Notification.create({
      recipientId,
      recipientRole,
      title: "Xác nhận hoàn thành buổi học",
      message: `${
        role === "student" ? "Sinh viên" : "Gia sư"
      } đã xác nhận buổi học lúc ${appointment.scheduleDateTime} hoàn thành.`,
      type: "appointment",
      relatedId: appointment._id,
    });

    return res.status(200).send({
      success: true,
      message: "Đã xác nhận hoàn thành buổi học",
      data: appointment,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể xác nhận hoàn thành buổi học",
    });
  }
};

const reportNoShowController = async (req, res) => {
  try {
    const appointment = await Session.findById(req.params.id);
    if (!appointment) {
      return res.status(404).send({ success: false, message: "Không tìm thấy lịch hẹn" });
    }

    const userId = String(req.user.id);
    const role = req.user.role;
    const isOwner =
      (role === "student" && String(appointment.studentID) === userId) ||
      (role === "teacher" && String(appointment.teacherID) === userId);
    if (!isOwner) {
      return res.status(403).send({ success: false, message: "Không có quyền thao tác" });
    }

    const targetStatus = req.body.disputed ? "disputed" : "no_show";
    const reason = String(req.body.reason || "Một bên không tham gia buổi học").trim();

    appointment.status = targetStatus;
    appointment.noShowReportedBy = role;
    appointment.noShowReason = reason;
    appointment.statusHistory.push({
      status: targetStatus,
      changedByRole: role,
      changedById: userId,
      reason,
      changedAt: new Date(),
    });
    await appointment.save();
    await syncCompletedSessionToLearningRecord(appointment);

    const recipientId = role === "student" ? appointment.teacherID : appointment.studentID;
    const recipientRole = role === "student" ? "teacher" : "student";
    await Notification.create({
      recipientId,
      recipientRole,
      title:
        targetStatus === "disputed"
          ? "Buổi học phát sinh tranh chấp"
          : "Báo cáo vắng mặt buổi học",
      message: `${
        role === "student" ? "Sinh viên" : "Gia sư"
      } đã cập nhật trạng thái buổi học ${appointment.scheduleDateTime}: ${reason}`,
      type: "appointment",
      relatedId: appointment._id,
    });

    return res.status(200).send({
      success: true,
      message: "Đã ghi nhận trạng thái buổi học",
      data: appointment,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật báo cáo vắng mặt",
    });
  }
};

const deleteAppointmentController = async (req, res) => {
  try {
    const appointmentId = req.body._id || req.params.id;
    const appointment = await Session.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ message: "Appointment not found" });
    }

    const userId = String(req.user?.id || req.body.userId);
    const role = req.user?.role || req.body.role;
    const isOwner =
      (role === "student" && String(appointment.studentID) === userId) ||
      (role === "teacher" && String(appointment.teacherID) === userId);

    if (!isOwner) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền xóa lịch hẹn này",
      });
    }

    await Session.deleteOne({ _id: appointmentId });
    return res.status(200).json({ message: "Appointment deleted successfully" });
  } catch (error) {
    console.error("Error deleting appointment:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getPublicTagsController = async (req, res) => {
  try {
    const tags = await Tag.find({ isActive: true }).sort({ name: 1 }).lean();
    return res.status(200).send({
      success: true,
      data: tags,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách Tag",
    });
  }
};

module.exports = {
  registerController,
  verifyEmailController,
  resendVerificationController,
  loginController,
  forgotPasswordController,
  resetPasswordController,
  changePasswordController,
  logoutController,
  switchRoleController,
  requestAdditionalRoleController,
  uploadFileController,
  userInfoController,
  bookAppointmentController,
  teacherDetailsController,
  teacherInfoController,
  appointmentListController,
  updateAppointmentController,
  rescheduleAppointmentController,
  respondRescheduleController,
  confirmCompletionController,
  reportNoShowController,
  deleteAppointmentController,
  getPublicTagsController,
};
