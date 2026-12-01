const jwt = require("jsonwebtoken");
const Student = require("../models/studentModel.js");
const Teacher = require("../models/teacherModel.js");
const Admin = require("../models/adminModel.js");
const Account = require("../models/accountModel.js");
const Parent = require("../models/parentModel.js");

async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).send({
        message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn",
        success: false,
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    let account = null;
    if (decoded.accountId) {
      account = await Account.findById(decoded.accountId).select(
        "_id email roles isBlocked isEmailVerified tokenVersion studentProfileId teacherProfileId adminProfileId"
      );
    }

    let profile = null;
    if (decoded.myRole === "student") {
      profile = await Student.findById(decoded.id).select("_id isBlocked accountId");
    } else if (decoded.myRole === "teacher") {
      profile = await Teacher.findById(decoded.id).select(
        "_id isBlocked approvalStatus isAcceptingStudents accountId"
      );
    } else if (decoded.myRole === "admin") {
      profile = await Admin.findById(decoded.id).select("_id isActive");
    } else if (decoded.myRole === "parent") {
      profile = await Parent.findById(decoded.id).select("_id isActive accountId");
    }

    if (!profile) {
      return res.status(401).send({
        message: "Tài khoản không tồn tại hoặc đã bị xóa",
        success: false,
      });
    }

    if (!account && profile.accountId) {
      account = await Account.findById(profile.accountId).select(
        "_id email roles isBlocked isEmailVerified tokenVersion"
      );
    }

    if (account) {
      if (account.isBlocked) {
        return res.status(403).send({
          message: "Tài khoản của bạn đã bị khóa bởi quản trị viên",
          success: false,
        });
      }
      if (
        typeof decoded.tokenVersion === "number" &&
        decoded.tokenVersion !== account.tokenVersion
      ) {
        return res.status(401).send({
          message: "Phiên đăng nhập đã hết hiệu lực, vui lòng đăng nhập lại",
          success: false,
        });
      }
    }

    if ((decoded.myRole === "admin" || decoded.myRole === "parent") && profile.isActive === false) {
      return res.status(403).send({
        message: "Tài khoản quản trị viên đã bị vô hiệu hóa",
        success: false,
      });
    }

    if (
      (decoded.myRole === "student" || decoded.myRole === "teacher") &&
      profile.isBlocked
    ) {
      return res.status(403).send({
        message: "Tài khoản của bạn đã bị khóa bởi quản trị viên",
        success: false,
      });
    }

    req.user = {
      id: String(decoded.id),
      role: decoded.myRole,
      accountId: account ? String(account._id) : decoded.accountId || null,
      roles: account ? account.roles : [decoded.myRole],
      teacherApprovalStatus: profile.approvalStatus || null,
    };

    if (!req.body || typeof req.body !== "object") {
      req.body = {};
    }
    req.body.role = decoded.myRole;
    req.body.userId = String(decoded.id);

    return next();
  } catch (error) {
    return res.status(401).send({
      message: "Auth failed",
      success: false,
    });
  }
}

module.exports = authMiddleware;
