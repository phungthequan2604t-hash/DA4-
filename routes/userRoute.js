const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware.js");
const studentAuth = require("../middlewares/studentauth.js");

const {
  registerController,
  verifyEmailController,
  resendVerificationController,
  loginController,
  userInfoController,
  appointmentListController,
  teacherDetailsController,
  bookAppointmentController,
  teacherInfoController,
  updateAppointmentController,
  deleteAppointmentController,
  getPublicTagsController,
} = require("../controllers/userCtrl.js");

const {
  getStudentDashboardController,
  getStudentProfileController,
  updateStudentProfileController,
  submitStudentSurveyController,
  createReviewController,
  getTeacherReviewsController,
  getNotificationsController,
  markNotificationReadController,
  markAllNotificationsReadController,
} = require("../controllers/studentCtrl.js");

router.use(express.json());

router.post("/register", registerController);
router.post("/verify-email", verifyEmailController);
router.post("/resend-verification", resendVerificationController);
router.post("/login", loginController);
router.get("/tags", getPublicTagsController);
router.post("/get-user-info-by-id", authMiddleware, userInfoController);

router.get("/student/dashboard", authMiddleware, studentAuth, getStudentDashboardController);
router.get("/student/profile", authMiddleware, studentAuth, getStudentProfileController);
router.put("/student/profile", authMiddleware, studentAuth, updateStudentProfileController);
router.post("/student/survey", authMiddleware, studentAuth, submitStudentSurveyController);

router.get("/book-appointment", authMiddleware, studentAuth, teacherDetailsController);
router.get("/teachers/:id", authMiddleware, studentAuth, teacherInfoController);
router.post("/teacher/book-appointment/", authMiddleware, studentAuth, bookAppointmentController);
router.post("/get-teacher-by-id", authMiddleware, studentAuth, teacherInfoController);

router.get("/appointments", authMiddleware, appointmentListController);
router.put("/update-appointment/:id", authMiddleware, updateAppointmentController);
router.delete("/delete-appointment/:id", authMiddleware, deleteAppointmentController);

router.post("/reviews", authMiddleware, studentAuth, createReviewController);
router.get("/teachers/:id/reviews", authMiddleware, getTeacherReviewsController);

router.get("/notifications", authMiddleware, getNotificationsController);
router.patch("/notifications/read-all", authMiddleware, markAllNotificationsReadController);
router.patch("/notifications/:id/read", authMiddleware, markNotificationReadController);

module.exports = router;


