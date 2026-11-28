const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware.js");
const adminAuth = require("../middlewares/adminauth.js");
const {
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
} = require("../controllers/adminCtrl.js");

router.post("/login", adminLoginController);

router.get("/me", authMiddleware, adminAuth, adminProfileController);
router.get("/dashboard", authMiddleware, adminAuth, getAdminDashboardController);

router.get("/students", authMiddleware, adminAuth, getStudentsController);
router.get("/students/:id", authMiddleware, adminAuth, getStudentDetailController);
router.patch("/students/:id/block", authMiddleware, adminAuth, toggleBlockStudentController);
router.delete("/students/:id", authMiddleware, adminAuth, deleteStudentController);

router.get("/teachers", authMiddleware, adminAuth, getTeachersController);
router.get("/teachers/:id", authMiddleware, adminAuth, getTeacherDetailController);
router.patch("/teachers/:id/block", authMiddleware, adminAuth, toggleBlockTeacherController);
router.patch("/teachers/:id/approval", authMiddleware, adminAuth, updateTeacherApprovalController);

router.get("/appointments", authMiddleware, adminAuth, getAppointmentsController);
router.get("/appointments/:id", authMiddleware, adminAuth, getAppointmentDetailController);
router.patch("/appointments/:id/status", authMiddleware, adminAuth, updateAppointmentStatusController);

router.get("/tags", authMiddleware, adminAuth, getTagsController);
router.post("/tags", authMiddleware, adminAuth, createTagController);
router.put("/tags/:id", authMiddleware, adminAuth, updateTagController);
router.delete("/tags/:id", authMiddleware, adminAuth, deleteTagController);

module.exports = router;
