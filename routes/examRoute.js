const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware");
const studentAuth = require("../middlewares/studentauth");
const {
  createExamController,
  getExamsByCourseController,
  getMyExamsOverviewController,
  submitExamController,
  registerRetakeController,
  payRetakeFeeController,
} = require("../controllers/examCtrl");

router.use(authMiddleware);

router.get("/mine", getMyExamsOverviewController);
router.get("/course/:courseId", getExamsByCourseController);
router.post("/", createExamController);
router.post("/:examId/submit", studentAuth, submitExamController);

router.post("/retakes", studentAuth, registerRetakeController);
router.post("/retakes/:id/pay", studentAuth, payRetakeFeeController);

module.exports = router;
