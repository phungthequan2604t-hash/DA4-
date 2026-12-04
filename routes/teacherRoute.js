const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware.js");
const { teacherAuth, approvedTeacherAuth } = require("../middlewares/teacherauth.js");
const {
  roomList,
  getTeacherDashboardController,
  getTeacherProfileController,
  updateTeacherProfileController,
  getTeacherAppointmentsController,
  updateTeacherAppointmentStatusController,
  getTeacherTagsController,
  updateTeacherTagsController,
  getTeacherByIdCompatController,
  submitTeacherReviewController,
  getTeacherReviewsListController,
  replyToReviewController,
  createTeacherStudentReviewController,
} = require("../controllers/teacherCtrl.js");

router.get("/rooms", authMiddleware, teacherAuth, roomList);
router.get("/dashboard", authMiddleware, teacherAuth, getTeacherDashboardController);
router.get("/profile", authMiddleware, teacherAuth, getTeacherProfileController);
router.put("/profile", authMiddleware, teacherAuth, updateTeacherProfileController);
router.post("/submit-review", authMiddleware, teacherAuth, submitTeacherReviewController);
router.get("/tags", authMiddleware, teacherAuth, getTeacherTagsController);
router.put("/tags", authMiddleware, teacherAuth, updateTeacherTagsController);

router.get("/appointments", authMiddleware, teacherAuth, getTeacherAppointmentsController);
router.put(
  "/appointments/:id",
  authMiddleware,
  approvedTeacherAuth,
  updateTeacherAppointmentStatusController
);

router.get("/reviews", authMiddleware, teacherAuth, getTeacherReviewsListController);
router.post(
  "/reviews/:id/reply",
  authMiddleware,
  approvedTeacherAuth,
  replyToReviewController
);
router.post(
  "/student-reviews",
  authMiddleware,
  approvedTeacherAuth,
  createTeacherStudentReviewController
);

router.post("/get-teacher-by-id", authMiddleware, teacherAuth, getTeacherByIdCompatController);

const credentials = require("../controllers/credentialCtrl");
router.get("/credentials", authMiddleware, teacherAuth, credentials.list);
router.post("/credentials", authMiddleware, teacherAuth, credentials.save);
router.put("/credentials/:id", authMiddleware, teacherAuth, credentials.save);
router.get("/credentials/:id/file", authMiddleware, teacherAuth, credentials.file);
module.exports = router;
