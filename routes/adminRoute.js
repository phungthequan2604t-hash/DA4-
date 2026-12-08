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
  getBadWordsController,
  createBadWordController,
  updateBadWordController,
  deleteBadWordController,
  getChatModerationController,
  deleteChatMessageController,
  moderateChatUserController,
  getReportsController,
  resolveReportController,
  getAdminReviewsController,
  toggleHideReviewController,
  getAdminLogsController,
  broadcastAdminNotificationController,
} = require("../controllers/adminCtrl.js");
const {
  getAdminBlockchainOverviewController,
  verifyVndOrderAdminController,
  processOrderRefundAdminController,
  upsertExchangeRateAdminController,
  verifyTeacherCertificateAdminController,
  getRankingConfigAdminController,
  updateRankingConfigAdminController,
  finalizeWeeklyTopAdminController,
  getAdminEarningsOverviewController,
  adjustTeacherEarningAdminController,
  resolveDeductionDisputeAdminController,
  createAndPayTutorPayoutAdminController,
} = require("../controllers/adminBlockchainCtrl.js");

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

router.get("/bad-words", authMiddleware, adminAuth, getBadWordsController);
router.post("/bad-words", authMiddleware, adminAuth, createBadWordController);
router.put("/bad-words/:id", authMiddleware, adminAuth, updateBadWordController);
router.delete("/bad-words/:id", authMiddleware, adminAuth, deleteBadWordController);

router.get("/chat-moderation", authMiddleware, adminAuth, getChatModerationController);
router.delete("/chat-moderation/messages/:id", authMiddleware, adminAuth, deleteChatMessageController);
router.post("/chat-moderation/users", authMiddleware, adminAuth, moderateChatUserController);

router.get("/reports", authMiddleware, adminAuth, getReportsController);
router.patch("/reports/:id", authMiddleware, adminAuth, resolveReportController);

router.get("/reviews", authMiddleware, adminAuth, getAdminReviewsController);
router.patch("/reviews/:id/toggle-hide", authMiddleware, adminAuth, toggleHideReviewController);

router.get("/logs", authMiddleware, adminAuth, getAdminLogsController);
router.post("/notifications/broadcast", authMiddleware, adminAuth, broadcastAdminNotificationController);

router.get("/blockchain/overview", authMiddleware, adminAuth, getAdminBlockchainOverviewController);
router.patch("/blockchain/orders/:id/verify-vnd", authMiddleware, adminAuth, verifyVndOrderAdminController);
router.patch("/blockchain/orders/:id/refund", authMiddleware, adminAuth, processOrderRefundAdminController);
router.post("/blockchain/rates", authMiddleware, adminAuth, upsertExchangeRateAdminController);
router.put("/blockchain/rates", authMiddleware, adminAuth, upsertExchangeRateAdminController);

router.post(
  "/teachers/:teacherId/certificates/:certIndex/verify",
  authMiddleware,
  adminAuth,
  verifyTeacherCertificateAdminController
);

router.get("/rankings/config", authMiddleware, adminAuth, getRankingConfigAdminController);
router.put("/rankings/config", authMiddleware, adminAuth, updateRankingConfigAdminController);
router.post("/rankings/finalize-week", authMiddleware, adminAuth, finalizeWeeklyTopAdminController);

router.get("/earnings", authMiddleware, adminAuth, getAdminEarningsOverviewController);
router.post("/earnings/adjust", authMiddleware, adminAuth, adjustTeacherEarningAdminController);
router.patch("/earnings/:id/resolve-dispute", authMiddleware, adminAuth, resolveDeductionDisputeAdminController);
router.post("/payouts", authMiddleware, adminAuth, createAndPayTutorPayoutAdminController);

router.get("/teachers/:teacherId/credentials/:id/file", authMiddleware, adminAuth, require("../controllers/credentialCtrl").file);
router.get("/platform-revenue", authMiddleware, adminAuth, require("../controllers/platformFeeCtrl").overview);
router.put("/platform-fee", authMiddleware, adminAuth, require("../controllers/platformFeeCtrl").update);
module.exports = router;
