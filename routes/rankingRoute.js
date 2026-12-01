const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware");
const { teacherAuth } = require("../middlewares/teacherauth");
const {
  getLeaderboardController,
  getWeeklySnapshotsController,
  getMyEarningsController,
  appealDeductionController,
} = require("../controllers/rankingCtrl");

router.get("/leaderboard", getLeaderboardController);
router.get("/weekly-snapshots", getWeeklySnapshotsController);

router.get("/earnings/mine", authMiddleware, teacherAuth, getMyEarningsController);
router.post("/earnings/:id/appeal", authMiddleware, teacherAuth, appealDeductionController);

module.exports = router;
