const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware.js");
const studentAuth = require("../middlewares/studentauth.js");

const {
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
  appointmentListController,
  teacherDetailsController,
  bookAppointmentController,
  teacherInfoController,
  updateAppointmentController,
  rescheduleAppointmentController,
  respondRescheduleController,
  confirmCompletionController,
  reportNoShowController,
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
  toggleFavoriteTeacherController,
  getFavoriteTeachersController,
  compareTeachersController,
  getSearchHistoryController,
  createStudentReportController,
  getNotificationsController,
  markNotificationReadController,
  markAllNotificationsReadController,
} = require("../controllers/studentCtrl.js");

router.use(express.json());

router.post("/register", registerController);
router.post("/verify-email", verifyEmailController);
router.post("/resend-verification", resendVerificationController);
router.post("/login", loginController);
router.post("/forgot-password", forgotPasswordController);
router.post("/reset-password", resetPasswordController);
router.get("/tags", getPublicTagsController);

router.post("/get-user-info-by-id", authMiddleware, userInfoController);
router.post("/change-password", authMiddleware, changePasswordController);
router.post("/logout", authMiddleware, logoutController);
router.post("/switch-role", authMiddleware, switchRoleController);
router.post("/request-role", authMiddleware, requestAdditionalRoleController);
router.post("/upload", authMiddleware, uploadFileController);

router.get("/student/dashboard", authMiddleware, studentAuth, getStudentDashboardController);
router.get("/student/profile", authMiddleware, studentAuth, getStudentProfileController);
router.put("/student/profile", authMiddleware, studentAuth, updateStudentProfileController);
router.post("/student/survey", authMiddleware, studentAuth, submitStudentSurveyController);
router.get("/student/favorites", authMiddleware, studentAuth, getFavoriteTeachersController);
router.post("/student/favorites/:teacherId", authMiddleware, studentAuth, toggleFavoriteTeacherController);
router.get("/student/compare", authMiddleware, studentAuth, compareTeachersController);
router.get("/student/search-history", authMiddleware, studentAuth, getSearchHistoryController);
router.post("/student/reports", authMiddleware, studentAuth, createStudentReportController);

router.get("/book-appointment", authMiddleware, studentAuth, teacherDetailsController);
router.get("/teachers/:id", authMiddleware, studentAuth, teacherInfoController);
router.post("/teacher/book-appointment/", authMiddleware, studentAuth, bookAppointmentController);
router.post("/get-teacher-by-id", authMiddleware, studentAuth, teacherInfoController);

router.get("/appointments", authMiddleware, appointmentListController);
router.put("/update-appointment/:id", authMiddleware, updateAppointmentController);
router.post("/appointments/:id/reschedule", authMiddleware, rescheduleAppointmentController);
router.patch("/appointments/:id/reschedule-respond", authMiddleware, respondRescheduleController);
router.post("/appointments/:id/confirm-completion", authMiddleware, confirmCompletionController);
router.post("/appointments/:id/report-no-show", authMiddleware, reportNoShowController);
router.delete("/delete-appointment/:id", authMiddleware, deleteAppointmentController);

router.post("/reviews", authMiddleware, studentAuth, createReviewController);
router.get("/teachers/:id/reviews", authMiddleware, getTeacherReviewsController);

router.get("/notifications", authMiddleware, getNotificationsController);
router.patch("/notifications/read-all", authMiddleware, markAllNotificationsReadController);
router.patch("/notifications/:id/read", authMiddleware, markNotificationReadController);

module.exports = router;
