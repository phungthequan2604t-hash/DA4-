const {getRateBps, splitFee} = require("../utils/platformFee");
const {validCredential, publicCredential} = require("../utils/credentials");
const crypto = require("crypto");
const mongoose = require("mongoose");
const { ethers } = require("ethers");
const Wallet = require("../models/walletModel");
const ExchangeRate = require("../models/exchangeRateModel");
const PaymentOrder = require("../models/paymentOrderModel");
const BlockchainTransaction = require("../models/blockchainTransactionModel");
const Course = require("../models/courseModel");
const Session = require("../models/sessionModel");
const Retake = require("../models/retakeModel");
const Teacher = require("../models/teacherModel");
const Student = require("../models/studentModel");
const Room = require("../models/roomBookingModel");
const Notification = require("../models/notificationModel");
const { TutorEarning } = require("../models/tutorEarningModel");
const { resolveVndPrice, calculateTokenQuote, generateOrderCode } = require("../utils/pricing");
const {
  loadDeployedConfig,
  getExplorerTxUrl,
  buildSiweMessage,
  verifyWalletSignature,
  ensureDefaultExchangeRates,
  verifyPaymentTransaction,
  getOnChainOrderState,
  verifyContractsDeployedOnRpc,
  hashCertificateDocument,
  verifyCertificateOnChain,
} = require("../utils/blockchain");

async function enrichOrdersAndTransactions(orders = [], transactions = []) {
  const orderList = Array.isArray(orders) ? orders : [];
  const txList = Array.isArray(transactions) ? transactions : [];

  const orderById = new Map(orderList.map((o) => [String(o._id), o]));
  const missingOrderIds = [
    ...new Set(
      txList
        .map((t) => (t.orderId ? String(t.orderId) : ""))
        .filter((id) => id && !orderById.has(id))
    ),
  ];
  if (missingOrderIds.length > 0) {
    const extraOrders = await PaymentOrder.find({ _id: { $in: missingOrderIds } }).lean();
    for (const o of extraOrders) orderById.set(String(o._id), o);
  }

  const allOrders = [...orderById.values()];
  const userIds = [
    ...new Set(
      [...allOrders.map((o) => o.userId), ...txList.map((t) => t.userId)]
        .filter(Boolean)
        .map(String)
    ),
  ];
  const sessionIds = [
    ...new Set(
      allOrders
        .filter((o) => o.targetType === "session" && o.targetId)
        .map((o) => String(o.targetId))
    ),
  ];
  const courseIds = [
    ...new Set(
      allOrders
        .filter((o) => o.targetType === "course" && o.targetId)
        .map((o) => String(o.targetId))
    ),
  ];
  const retakeIds = [
    ...new Set(
      allOrders
        .filter((o) => o.targetType === "retake" && o.targetId)
        .map((o) => String(o.targetId))
    ),
  ];

  const [students, teachers, sessions, courses, retakes] = await Promise.all([
    userIds.length
      ? Student.find({ _id: { $in: userIds } }).select("name email").lean()
      : [],
    userIds.length
      ? Teacher.find({ _id: { $in: userIds } }).select("name email").lean()
      : [],
    sessionIds.length
      ? Session.find({ _id: { $in: sessionIds } })
          .populate("teacherID", "name email")
          .select("teacherID subject scheduleDateTime date startTime endTime paymentStatus")
          .lean()
      : [],
    courseIds.length
      ? Course.find({ _id: { $in: courseIds } })
          .populate("teacherID", "name email")
          .select("teacherID teacherName title subject")
          .lean()
      : [],
    retakeIds.length
      ? Retake.find({ _id: { $in: retakeIds } })
          .populate("newTeacherID", "name email")
          .populate("originalCourseID", "title teacherName")
          .lean()
      : [],
  ]);

  const userMap = new Map();
  for (const s of students) userMap.set(String(s._id), { name: s.name, email: s.email });
  for (const t of teachers) {
    if (!userMap.has(String(t._id))) userMap.set(String(t._id), { name: t.name, email: t.email });
  }
  const sessionMap = new Map(sessions.map((s) => [String(s._id), s]));
  const courseMap = new Map(courses.map((c) => [String(c._id), c]));
  const retakeMap = new Map(retakes.map((r) => [String(r._id), r]));

  const resolveTargetInfo = (order) => {
    if (!order) return { teacherName: "", teacherEmail: "", targetTitle: "", targetType: "" };
    if (order.targetType === "session") {
      const s = sessionMap.get(String(order.targetId));
      return {
        teacherName: s?.teacherID?.name || "",
        teacherEmail: s?.teacherID?.email || "",
        targetTitle: order.targetTitle || s?.subject || "Buổi học 1:1",
        targetType: order.targetType,
        targetId: order.targetId,
      };
    }
    if (order.targetType === "course") {
      const c = courseMap.get(String(order.targetId));
      return {
        teacherName: c?.teacherID?.name || c?.teacherName || "",
        teacherEmail: c?.teacherID?.email || "",
        targetTitle: order.targetTitle || c?.title || "Khóa học",
        targetType: order.targetType,
        targetId: order.targetId,
      };
    }
    if (order.targetType === "retake") {
      const r = retakeMap.get(String(order.targetId));
      return {
        teacherName: r?.newTeacherID?.name || r?.originalCourseID?.teacherName || "",
        teacherEmail: r?.newTeacherID?.email || "",
        targetTitle: order.targetTitle || r?.originalCourseID?.title || "Học lại",
        targetType: order.targetType,
        targetId: order.targetId,
      };
    }
    return {
      teacherName: "",
      teacherEmail: "",
      targetTitle: order.targetTitle || "",
      targetType: order.targetType || "",
      targetId: order.targetId,
    };
  };

  const enrichedOrders = orderList.map((o) => {
    const payer = userMap.get(String(o.userId)) || {};
    const targetInfo = resolveTargetInfo(o);
    return {
      ...o,
      payerName: payer.name || "",
      payerEmail: payer.email || "",
      teacherName: targetInfo.teacherName,
      teacherEmail: targetInfo.teacherEmail,
    };
  });

  const enrichedTransactions = txList.map((t) => {
    const ord = t.orderId ? orderById.get(String(t.orderId)) : null;
    const payer = userMap.get(String(t.userId || ord?.userId || "")) || {};
    const targetInfo = resolveTargetInfo(ord);
    return {
      ...t,
      payerName: payer.name || "",
      payerEmail: payer.email || "",
      teacherName: targetInfo.teacherName,
      teacherEmail: targetInfo.teacherEmail,
      targetTitle: targetInfo.targetTitle,
      targetType: targetInfo.targetType,
      targetId: targetInfo.targetId,
    };
  });

  return { orders: enrichedOrders, transactions: enrichedTransactions };
}

async function applyPaidOrderToTarget(order, adminId = null) {
  if (!order || order.appliedToTarget) return;

  const claimed = await PaymentOrder.findOneAndUpdate(
    { _id: order._id, appliedToTarget: false },
    { $set: { appliedToTarget: true } },
    { new: true }
  );
  if (!claimed) return;

  if (order.targetType === "course") {
    const course = await Course.findById(order.targetId);
    if (course) {
      const studentIdStr = String(order.userId);
      const alreadyEnrolled = (course.students || []).some((s) => String(s) === studentIdStr);
      if (!alreadyEnrolled) {
        course.students.push(order.userId);
        await course.save();
        const docs = [];
        for (const l of course.lessons || []) {
          for (let p = l.fromPeriod; p <= l.toPeriod; p += 1) {
            docs.push({
              _id: `student:${studentIdStr}:${l.date}:${p}`,
              courseID: course._id,
              teacherID: course.teacherID,
              room: "",
              date: l.date,
              period: p,
            });
          }
        }
        for (const d of docs) {
          await Room.updateOne({ _id: d._id }, { $setOnInsert: d }, { upsert: true }).catch(() => {});
        }
      }
      await Notification.create({
        recipientId: order.userId,
        recipientRole: "student",
        title: "Thanh toán khóa học thành công",
        message: `Đơn hàng ${order.orderCode} cho khóa học "${course.title}" đã được xác nhận thanh toán (${order.amountVnd.toLocaleString("vi-VN")} VNĐ).`,
        type: "system",
        relatedId: course._id,
      });
    }
  } else if (order.targetType === "retake") {
    const retake = await Retake.findById(order.targetId);
    if (retake) {
      retake.paymentStatus = "paid";
      retake.paymentHistory.push({
        amount: order.baseAmountVnd ?? order.amountVnd,
        method:
          order.paymentMethod === "metamask_token"
            ? `MetaMask (${order.tokenAmount} ${order.tokenSymbol})`
            : order.paymentMethod === "vnd_vietqr"
            ? "VietQR (VNĐ)"
            : "Chuyển khoản ngân hàng (VNĐ)",
        note: `Đơn hàng ${order.orderCode}${order.txHash ? ` · Tx: ${order.txHash}` : ""}`,
        paidAt: new Date(),
      });
      await retake.save();
      await Notification.create({
        recipientId: retake.studentID,
        recipientRole: "student",
        title: "Thanh toán học lại thành công",
        message: `Học phí học lại 15 ngày (${order.amountVnd.toLocaleString("vi-VN")} VNĐ) đã được xác nhận qua đơn ${order.orderCode}.`,
        type: "system",
        relatedId: retake._id,
      });
    }
  } else if (order.targetType === "session") {
    const session = await Session.findById(order.targetId);
    if (session) {
      session.paymentStatus = "paid";
      session.paymentMethod = order.paymentMethod;
      session.paymentOrderId = order._id;
      if (!session.priceVnd || session.priceVnd <= 0) {
        session.priceVnd = order.baseAmountVnd ?? order.amountVnd;
      }
      await session.save();

      const existingEarning = await TutorEarning.findOne({ sourceId: `session:${session._id}` });
      if (!existingEarning && order.amountVnd > 0) {
        const periodKey = new Date().toISOString().slice(0, 7);
        await TutorEarning.create({
          teacherID: session.teacherID,
          sourceType: "session",
          sourceId: `session:${session._id}`,
          periodKey,
          grossAmountVnd: order.baseAmountVnd ?? order.amountVnd,
          bonusAmountVnd: 0,
          deductionAmountVnd: 0,
          netAmountVnd: order.baseAmountVnd ?? order.amountVnd,
          reason: `Học phí buổi dạy 1:1 (${session.subject || "Gia sư"}) - Đơn ${order.orderCode}`,
          status: session.status === "completed" ? "approved" : "pending",
          verifiedByAdminId: adminId,
        });
      }

      await Notification.create({
        recipientId: session.studentID,
        recipientRole: "student",
        title: "Thanh toán lịch hẹn thành công",
        message: `Đơn thanh toán ${order.orderCode} (${order.amountVnd.toLocaleString("vi-VN")} VNĐ) cho buổi học đã được xác nhận.`,
        type: "appointment",
        relatedId: session._id,
      });

      await Notification.create({
        recipientId: session.teacherID,
        recipientRole: "teacher",
        title: "Sinh viên đã thanh toán học phí",
        message: `Lịch hẹn "${session.subject || "1:1"}" (${order.amountVnd.toLocaleString("vi-VN")} VNĐ) đã được thanh toán qua đơn ${order.orderCode}.`,
        type: "appointment",
        relatedId: session._id,
      });
    }
  }

  order.appliedToTarget = true;
}

const getBlockchainConfigController = async (req, res) => {
  try {
    await ensureDefaultExchangeRates();
    const [rates, deployed] = await Promise.all([
      ExchangeRate.find({ isActive: true }).sort({ networkId: 1 }).lean(),
      Promise.resolve(loadDeployedConfig()),
    ]);

    return res.status(200).send({
      success: true,
      data: {
        rates,
        platformFeeBps: await getRateBps(),
        abis: {
          DA4TestUSDC: deployed?.contracts?.DA4TestUSDC?.abi || [],
          DA4TutorPayment: deployed?.contracts?.DA4TutorPayment?.abi || [],
          DA4CertificateRegistry: deployed?.contracts?.DA4CertificateRegistry?.abi || [],
        },
        bankInfo: {
          bankName: process.env.BANK_NAME || "MB Bank (Ngân hàng Quân đội)",
          accountNumber: process.env.BANK_ACCOUNT_NO || "0123456789",
          accountName: process.env.BANK_ACCOUNT_NAME || "HE THONG GIA SU DA4 TUTORBOOKING",
          branch: process.env.BANK_BRANCH || "CN Cần Thơ",
        },
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải cấu hình Blockchain & tỷ giá",
    });
  }
};

const getMyWalletController = async (req, res) => {
  try {
    await ensureDefaultExchangeRates();
    const userId = req.user.id;
    const userRole = req.user.role;

    const [wallet, rawOrders, rawTransactions] = await Promise.all([
      Wallet.findOne({ userId, userRole }).lean(),
      PaymentOrder.find({ userId }).sort({ createdAt: -1 }).limit(100).lean(),
      BlockchainTransaction.find({ userId }).sort({ createdAt: -1 }).limit(100).lean(),
    ]);
    const { orders, transactions } = await enrichOrdersAndTransactions(rawOrders, rawTransactions);

    return res.status(200).send({
      success: true,
      data: {
        wallet: wallet || null,
        orders,
        transactions,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải thông tin ví Blockchain",
    });
  }
};

const requestWalletNonceController = async (req, res) => {
  try {
    const { walletAddress, networkId, networkName } = req.body;
    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      return res.status(400).send({
        success: false,
        message: "Địa chỉ ví MetaMask không hợp lệ",
      });
    }

    const normalizedAddr = String(walletAddress).toLowerCase();
    const conflict = await Wallet.findOne({
      walletAddress: normalizedAddr,
      status: "linked",
      isVerified: true,
      $or: [{ userId: { $ne: req.user.id } }, { userRole: { $ne: req.user.role } }],
    }).lean();

    if (conflict) {
      return res.status(409).send({
        success: false,
        message: "Địa chỉ ví này đã được liên kết với một tài khoản khác trong hệ thống",
      });
    }

    const nonce = crypto.randomBytes(16).toString("hex");
    const issuedAt = new Date().toISOString();
    const chainIdNum = Number(networkId || process.env.BLOCKCHAIN_CHAIN_ID || 31337);
    const domain = req.headers.host || "localhost:3000";
    const message = buildSiweMessage({
      domain,
      address: normalizedAddr,
      chainId: chainIdNum,
      nonce,
      issuedAt,
      role: req.user.role,
    });

    const wallet = await Wallet.findOneAndUpdate(
      { userId: req.user.id, userRole: req.user.role },
      {
        $set: {
          walletAddress: normalizedAddr,
          networkId: chainIdNum,
          networkName: String(networkName || `Chain ${chainIdNum}`),
          nonce,
          nonceExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
          signedMessage: message,
          isVerified: false,
          status: "pending_signature",
        },
      },
      { upsert: true, new: true }
    );

    return res.status(200).send({
      success: true,
      data: {
        nonce,
        message,
        walletAddress: wallet.walletAddress,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tạo mã nonce xác thực ví",
    });
  }
};

const verifyWalletSignatureController = async (req, res) => {
  try {
    const { walletAddress, signature, networkId, networkName } = req.body;
    if (!walletAddress || !signature) {
      return res.status(400).send({
        success: false,
        message: "Thiếu địa chỉ ví hoặc chữ ký xác thực",
      });
    }

    const normalizedAddr = String(walletAddress).toLowerCase();
    const wallet = await Wallet.findOne({ userId: req.user.id, userRole: req.user.role });
    if (!wallet || !wallet.nonce || !wallet.signedMessage) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng yêu cầu mã nonce mới trước khi ký",
      });
    }

    if (wallet.walletAddress !== normalizedAddr) {
      return res.status(400).send({
        success: false,
        message: "Địa chỉ ví không khớp với yêu cầu nonce hiện tại",
      });
    }

    if (!wallet.nonceExpiresAt || wallet.nonceExpiresAt <= new Date()) {
      return res.status(400).send({
        success: false,
        message: "Mã nonce đã hết hạn, vui lòng thử liên kết lại",
      });
    }

    const isValid = verifyWalletSignature(wallet.signedMessage, signature, normalizedAddr);
    if (!isValid) {
      return res.status(401).send({
        success: false,
        message: "Chữ ký ví MetaMask không hợp lệ",
      });
    }

    const duplicate = await Wallet.findOne({
      walletAddress: normalizedAddr,
      status: "linked",
      isVerified: true,
      _id: { $ne: wallet._id },
    }).lean();
    if (duplicate) {
      return res.status(409).send({
        success: false,
        message: "Ví này đã được liên kết với tài khoản khác",
      });
    }

    wallet.signature = signature;
    wallet.isVerified = true;
    wallet.status = "linked";
    wallet.linkedAt = new Date();
    wallet.nonce = "";
    wallet.nonceExpiresAt = null;
    if (networkId) wallet.networkId = Number(networkId);
    if (networkName) wallet.networkName = String(networkName);
    await wallet.save();

    return res.status(200).send({
      success: true,
      message: "Đã xác minh chữ ký và liên kết ví MetaMask thành công",
      data: wallet,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể xác minh chữ ký ví",
    });
  }
};

const disconnectWalletController = async (req, res) => {
  try {
    const wallet = await Wallet.findOneAndUpdate(
      { userId: req.user.id, userRole: req.user.role },
      {
        $set: {
          status: "disconnected",
          isVerified: false,
          nonce: "",
          nonceExpiresAt: null,
          disconnectedAt: new Date(),
        },
      },
      { new: true }
    );
    return res.status(200).send({
      success: true,
      message: "Đã hủy liên kết ví khỏi tài khoản DA4",
      data: wallet,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể hủy liên kết ví",
    });
  }
};

const createPaymentOrderController = async (req, res) => {
  try {
    await ensureDefaultExchangeRates();
    const studentId = String(req.user.id);
    const { targetType, targetId, paymentMethod, networkId } = req.body;

    if (!["course", "session", "retake"].includes(targetType)) {
      return res.status(400).send({ success: false, message: "Loại thanh toán không hợp lệ" });
    }
    if (!["vnd_bank", "vnd_vietqr", "metamask_token"].includes(paymentMethod)) {
      return res.status(400).send({ success: false, message: "Phương thức thanh toán không hợp lệ" });
    }
    if (!targetId || !mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(400).send({ success: false, message: "Mã đối tượng thanh toán không hợp lệ" });
    }

    let amountVnd = 0;
    let targetTitle = "";

    if (targetType === "course") {
      const course = await Course.findById(targetId).lean();
      if (!course || course.status !== "published") {
        return res.status(404).send({ success: false, message: "Khóa học không tồn tại hoặc chưa mở đăng ký" });
      }
      if ((course.students || []).some((s) => String(s) === studentId)) {
        return res.status(409).send({ success: false, message: "Bạn đã đăng ký khóa học này rồi" });
      }
      if ((course.students || []).length >= Number(course.capacity || 0)) {
        return res.status(409).send({ success: false, message: "Khóa học đã đủ sĩ số" });
      }
      amountVnd = resolveVndPrice(course.fee, course.feeVnd);
      targetTitle = `Khóa học: ${course.title}`;
    } else if (targetType === "session") {
      const session = await Session.findById(targetId).populate("teacherID", "name hourlyRate").lean();
      if (!session || String(session.studentID) !== studentId) {
        return res.status(404).send({ success: false, message: "Không tìm thấy lịch hẹn của bạn" });
      }
      if (session.paymentStatus === "paid") {
        return res.status(409).send({ success: false, message: "Lịch hẹn này đã được thanh toán rồi" });
      }
      const periodsCount = Math.max(1, Number(session.payPeriods || 1));
      const unitRate = Number(session.payRatePerPeriod || session.teacherID?.hourlyRate || 0);
      amountVnd =
        Number(session.priceVnd || 0) > 0
          ? Number(session.priceVnd)
          : resolveVndPrice(unitRate * periodsCount, 0);
      targetTitle = `Đặt lịch gia sư ${session.teacherID?.name || ""} (${session.subject || "1:1"})`;
    } else if (targetType === "retake") {
      const retake = await Retake.findById(targetId).populate("originalCourseID", "title fee feeVnd").lean();
      if (!retake || String(retake.studentID) !== studentId) {
        return res.status(404).send({ success: false, message: "Không tìm thấy hồ sơ học lại" });
      }
      if (retake.paymentStatus === "paid" || retake.paymentStatus === "waived") {
        return res.status(409).send({ success: false, message: "Học phí học lại đã được thanh toán" });
      }
      const origVnd = resolveVndPrice(
        retake.originalFee,
        retake.originalCourseID?.feeVnd || 0
      );
      amountVnd = Math.round((origVnd * (100 - Number(retake.discountPercent || 50))) / 100);
      targetTitle = `Học lại 15 ngày (-50%): ${retake.originalCourseID?.title || ""}`;
    }

    if (amountVnd <= 0) {
      return res.status(400).send({
        success: false,
        message: "Khoản thanh toán này có học phí 0 VNĐ (miễn phí), không cần tạo đơn thanh toán",
      });
    }

    const alreadyPaidOrder = await PaymentOrder.findOne({
      userId: studentId,
      targetType,
      targetId,
      status: "paid",
    }).lean();
    if (alreadyPaidOrder) {
      return res.status(409).send({
        success: false,
        message: "Đơn hàng cho mục này đã được thanh toán thành công trước đó",
      });
    }

    const inProgressOrder = await PaymentOrder.findOne({
      userId: studentId,
      targetType,
      targetId,
      status: { $in: ["confirming", "awaiting_verification"] },
    }).lean();
    if (inProgressOrder) {
      return res.status(409).send({
        success: false,
        message: "Mục này đang có đơn hàng chờ xác nhận thanh toán, vui lòng không thanh toán trùng",
        data: inProgressOrder,
      });
    }

    // Hết hạn các đơn pending cũ cho cùng mục để giữ thống nhất 1 đơn hiện hành
    await PaymentOrder.updateMany(
      { userId: studentId, targetType, targetId, status: { $in: ["pending"] } },
      { $set: { status: "cancelled" } }
    );

    const rateFilter = networkId
      ? { networkId: Number(networkId), isActive: true }
      : { isActive: true };
    const rateDoc =
      (await ExchangeRate.findOne(rateFilter).lean()) ||
      (await ExchangeRate.findOne({ isActive: true }).lean());

    if (paymentMethod === "metamask_token") {
      if (!rateDoc || !rateDoc.paymentContractAddress || !rateDoc.tokenAddress) {
        return res.status(400).send({
          success: false,
          message: "Hệ thống chưa cấu hình Smart Contract thanh toán cho mạng Blockchain này",
        });
      }
      const rpcCheck = await verifyContractsDeployedOnRpc(rateDoc);
      if (!rpcCheck.ok) {
        return res.status(503).send({
          success: false,
          message: rpcCheck.reason,
        });
      }
    }

    const fee = splitFee(amountVnd, await getRateBps());
    amountVnd = fee.amountVnd;
    const quote = rateDoc
      ? calculateTokenQuote(amountVnd, rateDoc.vndPerToken, rateDoc.decimals || 6)
      : { tokenAmount: "0", tokenAmountUnits: "0" };

    const linkedWallet = await Wallet.findOne({
      userId: studentId,
      userRole: "student",
      status: "linked",
      isVerified: true,
    }).lean();

    const order = await PaymentOrder.create({
      orderCode: generateOrderCode("DA4"),
      userId: studentId,
      userRole: "student",
      targetType,
      targetId,
      targetTitle,
      paymentMethod,
      ...fee,
      exchangeRateVndPerToken: rateDoc?.vndPerToken || 25000,
      tokenSymbol: rateDoc?.tokenSymbol || "tUSDC",
      tokenAddress: rateDoc?.tokenAddress || "",
      tokenDecimals: rateDoc?.decimals || 6,
      tokenAmount: quote.tokenAmount,
      tokenAmountUnits: quote.tokenAmountUnits,
      networkId: rateDoc?.networkId || 31337,
      networkName: rateDoc?.networkName || "Hardhat Localhost (31337)",
      contractAddress: rateDoc?.paymentContractAddress || "",
      treasuryAddress: rateDoc?.treasuryAddress || "",
      payerWalletAddress: linkedWallet?.walletAddress || "",
      quoteExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      status: "pending",
    });

    return res.status(201).send({
      success: true,
      message: "Đã tạo đơn hàng thanh toán",
      data: order,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tạo đơn hàng thanh toán",
    });
  }
};

const submitVndProofController = async (req, res) => {
  try {
    const order = await PaymentOrder.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });
    if (!order) {
      return res.status(404).send({ success: false, message: "Không tìm thấy đơn hàng" });
    }
    if (order.status === "paid" || order.status === "refunded") {
      return res.status(409).send({ success: false, message: "Đơn hàng này đã hoàn tất thanh toán" });
    }
    if (!["vnd_bank", "vnd_vietqr"].includes(order.paymentMethod)) {
      return res.status(400).send({ success: false, message: "Đơn hàng không sử dụng phương thức VNĐ" });
    }

    const { bankReferenceCode, proofNote, proofImageUrl } = req.body;
    if (!String(bankReferenceCode || "").trim() && !String(proofImageUrl || "").trim()) {
      return res.status(400).send({
        success: false,
        message: "Vui lòng nhập mã giao dịch ngân hàng hoặc tải lên ảnh biên lai chuyển khoản",
      });
    }

    order.bankReferenceCode = String(bankReferenceCode || "").trim();
    order.proofNote = String(proofNote || "").trim();
    order.proofImageUrl = String(proofImageUrl || "").trim();
    order.status = "awaiting_verification";
    await order.save();

    return res.status(200).send({
      success: true,
      message:
        "Đã gửi bằng chứng chuyển khoản. Đơn hàng sẽ chuyển sang Đã thanh toán sau khi Quản trị viên xác minh.",
      data: order,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể gửi thông tin đối soát chuyển khoản",
    });
  }
};

const verifyMetaMaskOrderController = async (req, res) => {
  try {
    const order = await PaymentOrder.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });
    if (!order) {
      return res.status(404).send({ success: false, message: "Không tìm thấy đơn hàng" });
    }
    if (order.status === "paid") {
      return res.status(409).send({
        success: false,
        message: "Đơn hàng này đã được thanh toán thành công, không cho phép thanh toán hai lần",
      });
    }
    if (order.paymentMethod !== "metamask_token") {
      return res.status(400).send({
        success: false,
        message: "Đơn hàng này không phải phương thức MetaMask",
      });
    }

    const txHash = String(req.body.txHash || "").trim().toLowerCase();
    if (!/^0x([a-f0-9]{64})$/.test(txHash)) {
      return res.status(400).send({
        success: false,
        message: "Transaction Hash không hợp lệ",
      });
    }

    const duplicateOrder = await PaymentOrder.findOne({
      txHash,
      _id: { $ne: order._id },
    }).lean();
    if (duplicateOrder) {
      return res.status(409).send({
        success: false,
        message: "Transaction Hash này đã được sử dụng cho một đơn hàng khác",
      });
    }

    const alreadyPaidSameTarget = await PaymentOrder.findOne({
      _id: { $ne: order._id },
      userId: order.userId,
      targetType: order.targetType,
      targetId: order.targetId,
      status: "paid",
    }).lean();
    if (alreadyPaidSameTarget) {
      return res.status(409).send({
        success: false,
        message: "Mục thanh toán này đã được thanh toán thành công ở một đơn hàng khác",
      });
    }

    if (order.quoteExpiresAt && order.quoteExpiresAt < new Date() && !order.txHash) {
      order.status = "expired";
      await order.save();
      return res.status(400).send({
        success: false,
        message: "Báo giá quy đổi token đã hết hạn. Vui lòng tạo đơn hàng mới để cập nhật tỷ giá.",
      });
    }

    const rateDoc = await ExchangeRate.findOne({
      networkId: order.networkId,
      tokenSymbol: order.tokenSymbol,
    }).lean();

    const verification = await verifyPaymentTransaction({
      txHash,
      expectedOrderCode: order.orderCode,
      expectedTokenAddress: order.tokenAddress,
      expectedTokenUnits: order.tokenAmountUnits,
      expectedPayer: order.payerWalletAddress || "",
      expectedContractAddress: order.contractAddress,
      rateDoc: rateDoc || { networkId: order.networkId, confirmationsRequired: 1 },
    });

    const explorerTxUrl = getExplorerTxUrl(order.networkId, txHash, rateDoc?.explorerUrl);

    if (verification.status === "not_found") {
      return res.status(400).send({
        success: false,
        message: verification.reason,
      });
    }

    if (verification.status === "pending") {
      order.txHash = txHash;
      order.status = "confirming";
      order.confirmations = verification.confirmations || 0;
      await order.save();

      await BlockchainTransaction.findOneAndUpdate(
        { txHash },
        {
          $set: {
            txHash,
            orderId: order._id,
            orderCode: order.orderCode,
            userId: order.userId,
            userRole: order.userRole,
            txType: "payment",
            walletAddress: String(req.body.payerWalletAddress || order.payerWalletAddress || "").toLowerCase(),
            toAddress: order.treasuryAddress,
            contractAddress: order.contractAddress,
            tokenAddress: order.tokenAddress,
            tokenSymbol: order.tokenSymbol,
            tokenAmount: order.tokenAmount,
            amountVnd: order.amountVnd,
            networkId: order.networkId,
            networkName: order.networkName,
            explorerTxUrl,
            blockNumber: verification.blockNumber || 0,
            confirmations: verification.confirmations || 0,
            status: "pending",
          },
        },
        { upsert: true, new: true }
      );

      return res.status(202).send({
        success: true,
        message: verification.reason || "Giao dịch đang chờ xác nhận trên Blockchain",
        data: order,
      });
    }

    if (verification.status === "failed") {
      order.txHash = txHash;
      order.status = "failed";
      order.failureReason = verification.reason || "Giao dịch thất bại";
      await order.save();

      await BlockchainTransaction.findOneAndUpdate(
        { txHash },
        {
          $set: {
            txHash,
            orderId: order._id,
            orderCode: order.orderCode,
            userId: order.userId,
            userRole: order.userRole,
            txType: "payment",
            walletAddress: String(req.body.payerWalletAddress || order.payerWalletAddress || "").toLowerCase(),
            toAddress: order.treasuryAddress,
            contractAddress: order.contractAddress,
            tokenAddress: order.tokenAddress,
            tokenSymbol: order.tokenSymbol,
            tokenAmount: order.tokenAmount,
            amountVnd: order.amountVnd,
            networkId: order.networkId,
            networkName: order.networkName,
            explorerTxUrl,
            blockNumber: verification.blockNumber || 0,
            status: "failed",
            errorMessage: verification.reason || "Giao dịch thất bại",
          },
        },
        { upsert: true, new: true }
      );

      return res.status(400).send({
        success: false,
        message: verification.reason || "Xác minh giao dịch Blockchain thất bại",
        data: order,
      });
    }

    // Confirmed! Atomic transition to paid so concurrent calls cannot double-confirm.
    const confirmedOrder = await PaymentOrder.findOneAndUpdate(
      { _id: order._id, status: { $ne: "paid" } },
      {
        $set: {
          txHash,
          payerWalletAddress: verification.payer || order.payerWalletAddress,
          confirmations: verification.confirmations || 1,
          status: "paid",
          verifiedAt: new Date(),
          failureReason: "",
        },
      },
      { new: true }
    );
    if (!confirmedOrder) {
      return res.status(409).send({
        success: false,
        message: "Đơn hàng này đã được xác nhận thanh toán trước đó",
      });
    }

    await BlockchainTransaction.findOneAndUpdate(
      { txHash },
      {
        $set: {
          txHash,
          orderId: confirmedOrder._id,
          orderCode: confirmedOrder.orderCode,
          userId: confirmedOrder.userId,
          userRole: confirmedOrder.userRole,
          txType: "payment",
          walletAddress: verification.payer,
          toAddress: confirmedOrder.treasuryAddress,
          contractAddress: confirmedOrder.contractAddress,
          tokenAddress: confirmedOrder.tokenAddress,
          tokenSymbol: confirmedOrder.tokenSymbol,
          tokenAmount: confirmedOrder.tokenAmount,
          amountVnd: confirmedOrder.amountVnd,
          networkId: confirmedOrder.networkId,
          networkName: confirmedOrder.networkName,
          explorerTxUrl,
          blockNumber: verification.blockNumber || 0,
          gasUsed: verification.gasUsed || "0",
          gasFeeNative: verification.gasFeeNative || "0",
          confirmations: verification.confirmations || 1,
          status: "confirmed",
          verifiedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    await applyPaidOrderToTarget(confirmedOrder);

    return res.status(200).send({
      success: true,
      message: "Đã xác minh giao dịch Blockchain thành công và cập nhật trạng thái đơn hàng!",
      data: confirmedOrder,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: error.message || "Lỗi khi kiểm tra giao dịch trên Blockchain",
    });
  }
};

const requestOrderRefundController = async (req, res) => {
  try {
    const order = await PaymentOrder.findOne({ _id: req.params.id, userId: req.user.id });
    if (!order) {
      return res.status(404).send({ success: false, message: "Không tìm thấy đơn hàng" });
    }
    if (order.status !== "paid") {
      return res.status(400).send({
        success: false,
        message: "Chỉ có thể yêu cầu hoàn tiền cho đơn hàng đã thanh toán",
      });
    }
    order.status = "refund_requested";
    order.refundReason = String(req.body.reason || "Sinh viên yêu cầu hoàn tiền").trim();
    await order.save();

    return res.status(200).send({
      success: true,
      message: "Đã gửi yêu cầu hoàn tiền tới Quản trị viên",
      data: order,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể gửi yêu cầu hoàn tiền",
    });
  }
};

const getMyOrdersController = async (req, res) => {
  try {
    const rawOrders = await PaymentOrder.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .lean();
    const { orders } = await enrichOrdersAndTransactions(rawOrders, []);
    return res.status(200).send({ success: true, data: orders });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể tải danh sách đơn hàng" });
  }
};

const getOrderDetailController = async (req, res) => {
  try {
    const rawOrder = await PaymentOrder.findById(req.params.id).lean();
    if (!rawOrder) {
      return res.status(404).send({ success: false, message: "Không tìm thấy đơn hàng" });
    }
    if (req.user.role !== "admin" && String(rawOrder.userId) !== String(req.user.id)) {
      return res.status(403).send({ success: false, message: "Bạn không có quyền xem đơn hàng này" });
    }
    const rawTx = rawOrder.txHash
      ? await BlockchainTransaction.findOne({ txHash: rawOrder.txHash }).lean()
      : null;

    const enriched = await enrichOrdersAndTransactions([rawOrder], rawTx ? [rawTx] : []);
    const rateDoc = await ExchangeRate.findOne({
      networkId: rawOrder.networkId,
      tokenSymbol: rawOrder.tokenSymbol,
    }).lean();
    const onChainOrder =
      rawOrder.paymentMethod === "metamask_token" && rawOrder.contractAddress
        ? await getOnChainOrderState({
            orderCode: rawOrder.orderCode,
            contractAddress: rawOrder.contractAddress,
            rateDoc,
          })
        : null;

    return res.status(200).send({
      success: true,
      data: {
        order: enriched.orders[0] || rawOrder,
        transaction: enriched.transactions[0] || rawTx,
        onChainOrder,
      },
    });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể tải chi tiết đơn hàng" });
  }
};

const verifyPublicCertificateController = async (req, res) => {
  try {
    const code = String(req.query.code || "").trim();
    if (!code) {
      return res.status(400).send({ success: false, message: "Vui lòng nhập mã chứng chỉ" });
    }

    const teacher = await Teacher.findOne({ "certificates.certCode": code })
      .select("name email degree speciality certificates")
      .lean();
    if (!teacher) {
      return res.status(404).send({ success: false, message: "Không tìm thấy chứng chỉ theo mã này" });
    }

    const cert = (teacher.certificates || []).find((c) => c.certCode === code);
    if (!cert || !validCredential(cert)) return res.status(404).json({success:false,message:"Văn bằng không còn hiệu lực"});
    const computedHash = hashCertificateDocument(teacher._id, cert);
    const rateDoc = await ExchangeRate.findOne({
      networkId: cert.blockchainNetworkId || 31337,
    }).lean();

    const onChainCheck = await verifyCertificateOnChain({
      certCode: cert.certCode,
      documentHash: cert.documentHash || computedHash,
      rateDoc,
    });

    return res.status(200).send({
      success: true,
      data: {
        teacherName: teacher.name,
        certificate: publicCredential(cert),
        computedHash,
        hashMatchesStored: computedHash === cert.documentHash,
        onChainCheck,
      },
    });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể kiểm tra chứng chỉ" });
  }
};

module.exports = {
  applyPaidOrderToTarget,
  enrichOrdersAndTransactions,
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
};
