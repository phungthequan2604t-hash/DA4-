const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware.js");
const teacherAuth = require("../middlewares/teacherauth.js");
const {
  getTeacherDashboardController,
  getTeacherProfileController,
  updateTeacherProfileController,
  getTeacherAppointmentsController,
  updateTeacherAppointmentStatusController,
  getTeacherTagsController,
  updateTeacherTagsController,
  getTeacherByIdCompatController,
} = require("../controllers/teacherCtrl.js");

router.get("/rooms", authMiddleware, teacherAuth, require("../controllers/teacherCtrl").roomList);
router.get("/dashboard", authMiddleware, teacherAuth, getTeacherDashboardController);
router.get("/profile", authMiddleware, teacherAuth, getTeacherProfileController);
router.put("/profile", authMiddleware, teacherAuth, updateTeacherProfileController);
router.get("/appointments", authMiddleware, teacherAuth, getTeacherAppointmentsController);
router.put("/appointments/:id", authMiddleware, teacherAuth, updateTeacherAppointmentStatusController);
router.get("/tags", authMiddleware, teacherAuth, getTeacherTagsController);
router.put("/tags", authMiddleware, teacherAuth, updateTeacherTagsController);

router.post("/get-teacher-by-id", authMiddleware, teacherAuth, getTeacherByIdCompatController);

module.exports = router;
