const {validCredential, publicCredential} = require("../utils/credentials");
const Teacher = require("../models/teacherModel.js");

function teacherAuth(req, res, next) {
  try {
    if (req.user?.role === "teacher") {
      return next();
    }
    return res.status(403).send({
      message: "Bạn không có quyền truy cập khu vực giảng viên",
      success: false,
    });
  } catch (error) {
    return res.status(401).send({
      message: "Auth failed",
      success: false,
    });
  }
}

async function approvedTeacherAuth(req, res, next) {
  try {
    if (req.user?.role !== "teacher") {
      return res.status(403).send({
        message: "Bạn không có quyền truy cập chức năng giảng viên",
        success: false,
      });
    }

    const teacher = await Teacher.findById(req.user.id).select(
      "approvalStatus isBlocked certificates"
    );
    if (!teacher || teacher.isBlocked) {
      return res.status(403).send({
        message: "Tài khoản gia sư không khả dụng hoặc đã bị khóa",
        success: false,
      });
    }

    if (teacher.approvalStatus !== "approved" || !teacher.certificates.some(validCredential)) {
      return res.status(403).send({
        message:
          "Hồ sơ gia sư của bạn chưa được quản trị viên phê duyệt nên chưa thể thực hiện thao tác này",
        success: false,
        approvalStatus: teacher.approvalStatus,
      });
    }

    return next();
  } catch (error) {
    return res.status(500).send({
      message: "Lỗi kiểm tra quyền giảng viên",
      success: false,
    });
  }
}

module.exports = teacherAuth;
module.exports.teacherAuth = teacherAuth;
module.exports.approvedTeacherAuth = approvedTeacherAuth;
