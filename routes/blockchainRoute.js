const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/authMiddleware");
const studentAuth = require("../middlewares/studentauth");
const {
  getBlockchainConfigController,
  getMyWalletController,
  requestWalletNonceController,
  verifyWalletSignatureController,
  disconnectWalletController,
  createPaymentOrderController,
  submitVndProofController,
  verifyMetaMaskOrderController,
  requestOrderRefundController,
  getMyOrdersController,
  getOrderDetailController,
  verifyPublicCertificateController,
} = require("../controllers/blockchainCtrl");

router.get("/config", getBlockchainConfigController);
router.get("/certificates/verify", verifyPublicCertificateController);

router.get("/wallet/mine", authMiddleware, getMyWalletController);
router.post("/wallet/nonce", authMiddleware, requestWalletNonceController);
router.post("/wallet/verify", authMiddleware, verifyWalletSignatureController);
router.post("/wallet/disconnect", authMiddleware, disconnectWalletController);

router.get("/orders/mine", authMiddleware, getMyOrdersController);
router.get("/orders/:id", authMiddleware, getOrderDetailController);
router.post("/orders", authMiddleware, studentAuth, createPaymentOrderController);
router.post("/orders/:id/vnd-proof", authMiddleware, studentAuth, submitVndProofController);
router.post("/orders/:id/verify-metamask", authMiddleware, studentAuth, verifyMetaMaskOrderController);
router.post("/orders/:id/refund-request", authMiddleware, studentAuth, requestOrderRefundController);

module.exports = router;
