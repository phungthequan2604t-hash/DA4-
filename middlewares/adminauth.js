const Admin = require("../models/adminModel.js");

async function adminAuth(req, res, next) {
  try {
    if (req.user?.role !== "admin") {
      return res.status(403).send({
        message: "Bạn không có quyền truy cập khu vực quản trị",
        success: false,
      });
    }

    const admin = await Admin.findById(req.user.id).select("_id isActive role");
    if (!admin || !admin.isActive) {
      return res.status(403).send({
        message: "Tài khoản quản trị không hợp lệ hoặc đã bị vô hiệu hóa",
        success: false,
      });
    }

    return next();
  } catch (error) {
    return res.status(401).send({
      message: "Auth failed",
      success: false,
    });
  }
}

module.exports = adminAuth;
