const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware");
const {
  getChatContactsController,
  getDirectMessagesController,
  sendDirectMessageController,
  getCommunityMessagesController,
  sendCommunityMessageController,
  reportMessageController,
  toggleBlockChatUserController,
} = require("../controllers/chatCtrl");

router.use(authMiddleware);

router.get("/contacts", getChatContactsController);
router.get("/direct/:partnerRole/:partnerId", getDirectMessagesController);
router.post("/direct", sendDirectMessageController);
router.get("/community", getCommunityMessagesController);
router.post("/community", sendCommunityMessageController);
router.post("/messages/:id/report", reportMessageController);
router.post("/block", toggleBlockChatUserController);

module.exports = router;
