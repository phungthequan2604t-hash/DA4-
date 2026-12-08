const {validCredential, publicCredential} = require("../utils/credentials");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const Wallet = require("../models/walletModel");
const ExchangeRate = require("../models/exchangeRateModel");
const PaymentOrder = require("../models/paymentOrderModel");
const BlockchainTransaction = require("../models/blockchainTransactionModel");
const Teacher = require("../models/teacherModel");
const Notification = require("../models/notificationModel");
const AdminLog = require("../models/adminLogModel");
const { RankingConfig, WeeklyTopSnapshot } = require("../models/tutorRankingModel");
const { TutorEarning, TutorPayout } = require("../models/tutorEarningModel");
const { applyPaidOrderToTarget, enrichOrdersAndTransactions } = require("./blockchainCtrl");
const {
  computeTutorLeaderboard,
  getOrCreateRankingConfig,
  getCurrentWeekRange,
} = require("./rankingCtrl");
const {
  ensureDefaultExchangeRates,
  hashCertificateDocument,
  registerCertificateOnChain,
} = require("../utils/blockchain");

async function writeAdminLog(req, action, targetType, targetId, summary) {
  try {
    await AdminLog.create({
      adminId: req.user?.id || null,
      adminEmail: req.user?.email || "",
      action,
      targetType,
      targetId: String(targetId || ""),
      summary,
    });
  } catch {
    // ignore log failures
  }
}

const getAdminBlockchainOverviewController = async (req, res) => {
  try {
    await ensureDefaultExchangeRates();
    const [wallets, rawOrders, rawTransactions, rates] = await Promise.all([
      Wallet.find().sort({ updatedAt: -1 }).lean(),
      PaymentOrder.find().sort({ createdAt: -1 }).limit(200).lean(),
      BlockchainTransaction.find().sort({ createdAt: -1 }).limit(200).lean(),
      ExchangeRate.find().sort({ networkId: 1 }).lean(),
    ]);
    const { orders, transactions } = await enrichOrdersAndTransactions(rawOrders, rawTransactions);

    return res.status(200).send({
      success: true,
      data: { wallets, orders, transactions, rates },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải dữ liệu quản trị Blockchain & Thanh toán",
    });
  }
};

const verifyVndOrderAdminController = async (req, res) => {
  try {
    const order = await PaymentOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).send({ success: false, message: "Không tìm thấy đơn hàng" });
    }
    if (order.status === "paid" || order.status === "refunded") {
      return res.status(409).send({ success: false, message: "Đơn hàng đã hoàn tất trước đó" });
    }
    if (!["vnd_bank", "vnd_vietqr"].includes(order.paymentMethod)) {
      return res.status(400).send({
        success: false,
        message: "Chỉ đơn hàng thanh toán VNĐ mới dùng quy trình đối soát chuyển khoản",
      });
    }

    const { approve, note = "" } = req.body;
    if (typeof approve !== "boolean") {
      return res.status(400).send({ success: false, message: "Vui lòng chọn Duyệt hoặc Từ chối" });
    }

    if (approve) {
      if (!order.bankReferenceCode && !order.proofImageUrl) {
        return res.status(400).send({
          success: false,
          message: "Không thể xác nhận đã thanh toán khi chưa có mã giao dịch / bằng chứng chuyển khoản",
        });
      }
      order.status = "paid";
      order.verifiedAt = new Date();
      order.verifiedByAdminId = req.user.id;
      if (note) order.proofNote = `${order.proofNote ? `${order.proofNote} | ` : ""}Admin: ${note}`;
      await order.save();
      await applyPaidOrderToTarget(order, req.user.id);
      await writeAdminLog(req, "VERIFY_VND_ORDER", "PaymentOrder", order._id, `Duyệt đơn ${order.orderCode} (${order.amountVnd} VNĐ)`);
    } else {
      order.status = "failed";
      order.failureReason = String(note || "Bằng chứng chuyển khoản không hợp lệ").trim();
      order.verifiedByAdminId = req.user.id;
      await order.save();
      await writeAdminLog(req, "REJECT_VND_ORDER", "PaymentOrder", order._id, `Từ chối đơn ${order.orderCode}: ${order.failureReason}`);
    }

    return res.status(200).send({
      success: true,
      message: approve ? "Đã xác nhận thanh toán đơn hàng VNĐ" : "Đã từ chối bằng chứng chuyển khoản",
      data: order,
    });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể xử lý đơn hàng VNĐ" });
  }
};

const processOrderRefundAdminController = async (req, res) => {
  try {
    const order = await PaymentOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).send({ success: false, message: "Không tìm thấy đơn hàng" });
    }
    if (!["paid", "refund_requested"].includes(order.status)) {
      return res.status(400).send({ success: false, message: "Trạng thái đơn hàng không hỗ trợ hoàn tiền" });
    }
    const { approve, refundTxHash = "", note = "" } = req.body;
    if (approve) {
      order.status = "refunded";
      order.refundTxHash = String(refundTxHash || "").trim().toLowerCase();
      order.refundedAt = new Date();
      order.verifiedByAdminId = req.user.id;
      if (note) order.refundReason = `${order.refundReason ? `${order.refundReason} | ` : ""}${note}`;
      await order.save();

      if (order.txHash) {
        await BlockchainTransaction.updateOne(
          { txHash: order.txHash },
          { $set: { status: "refunded" } }
        );
      }
      await Notification.create({
        recipientId: order.userId,
        recipientRole: order.userRole,
        title: "Hoàn tiền đơn hàng thành công",
        message: `Đơn hàng ${order.orderCode} (${order.amountVnd.toLocaleString("vi-VN")} VNĐ) đã được Quản trị viên xác nhận hoàn tiền.`,
        type: "system",
        relatedId: order._id,
      });
      await writeAdminLog(req, "REFUND_ORDER", "PaymentOrder", order._id, `Hoàn tiền đơn ${order.orderCode}`);
    } else {
      order.status = "paid";
      order.refundReason = String(note || "Yêu cầu hoàn tiền bị từ chối").trim();
      await order.save();
    }

    return res.status(200).send({
      success: true,
      message: approve ? "Đã xử lý hoàn tiền đơn hàng" : "Đã từ chối yêu cầu hoàn tiền",
      data: order,
    });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể xử lý hoàn tiền" });
  }
};

const upsertExchangeRateAdminController = async (req, res) => {
  try {
    const {
      id,
      tokenSymbol = "tUSDC",
      tokenName = "DA4 Test USD Coin",
      tokenAddress = "",
      decimals = 6,
      vndPerToken = 25000,
      networkId = 31337,
      networkName = "Hardhat Localhost (31337)",
      rpcUrl = "",
      explorerUrl = "",
      paymentContractAddress = "",
      certificateContractAddress = "",
      treasuryAddress = "",
      confirmationsRequired = 1,
      isActive = true,
    } = req.body;

    const payload = {
      tokenSymbol: String(tokenSymbol).trim(),
      tokenName: String(tokenName).trim(),
      tokenAddress: String(tokenAddress).trim().toLowerCase(),
      decimals: Number(decimals || 6),
      vndPerToken: Math.max(1, Number(vndPerToken || 25000)),
      networkId: Number(networkId || 31337),
      networkName: String(networkName).trim(),
      rpcUrl: String(rpcUrl).trim(),
      explorerUrl: String(explorerUrl).trim(),
      paymentContractAddress: String(paymentContractAddress).trim().toLowerCase(),
      certificateContractAddress: String(certificateContractAddress).trim().toLowerCase(),
      treasuryAddress: String(treasuryAddress).trim().toLowerCase(),
      confirmationsRequired: Math.max(1, Number(confirmationsRequired || 1)),
      isActive: Boolean(isActive),
      updatedBy: req.user?.email || "admin",
    };

    let rate;
    if (id) {
      rate = await ExchangeRate.findByIdAndUpdate(id, { $set: payload }, { new: true });
    } else {
      rate = await ExchangeRate.findOneAndUpdate(
        { networkId: payload.networkId, tokenSymbol: payload.tokenSymbol },
        { $set: payload },
        { upsert: true, new: true }
      );
    }

    await writeAdminLog(req, "UPSERT_RATE", "ExchangeRate", rate._id, `Cập nhật tỷ giá ${rate.tokenSymbol} (${rate.vndPerToken} VNĐ) trên mạng ${rate.networkName}`);
    return res.status(200).send({ success: true, message: "Đã lưu cấu hình tỷ giá & mạng Blockchain", data: rate });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể lưu cấu hình tỷ giá" });
  }
};

const verifyTeacherCertificateAdminController = async (req, res) => {
  try {
    const { teacherId, certIndex } = req.params;
    const { approve = true, note = "", recordOnChain = true } = req.body;
    const teacher = await Teacher.findById(teacherId);
    if (!teacher) {
      return res.status(404).send({ success: false, message: "Không tìm thấy gia sư" });
    }
    const idx = teacher.certificates.findIndex(c => String(c._id) === certIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= (teacher.certificates || []).length) {
      return res.status(404).send({ success: false, message: "Không tìm thấy chứng chỉ theo vị trí đã chọn" });
    }

    const cert = teacher.certificates[idx];
    if (approve && cert.expiryDate && cert.expiryDate < new Date().toISOString().slice(0,10)) return res.status(400).json({success:false,message:"Văn bằng đã hết hạn"});
    if (approve && (!cert.fileUrl || !cert.issuer || !cert.year)) return res.status(400).send({success:false,message:"Văn bằng thiếu minh chứng, đơn vị hoặc năm cấp"});
    if (!approve) {
      if (!String(note).trim()) return res.status(400).send({success:false,message:"Nhập lý do từ chối"});
      cert.verificationStatus = "rejected";
      cert.history.push({at:new Date(),action:"rejected",note:String(note),adminId:req.user.id});
      cert.verificationNote = String(note || "Chứng chỉ không hợp lệ hoặc mờ").trim();
      cert.verifiedByAdminId = req.user.id;
      if (teacher.approvalStatus === "approved" && !teacher.certificates.some(validCredential)) teacher.approvalStatus = "requires_update";
      await teacher.save();
      await Notification.create({recipientId:teacher._id,recipientRole:"teacher",title:"Văn bằng bị từ chối",message:cert.verificationNote,type:"approval",relatedId:teacher._id});
      await writeAdminLog(req, "REJECT_CERT", "Teacher", teacher._id, `Từ chối chứng chỉ "${cert.title}" của ${teacher.name}`);
      return res.status(200).send({ success: true, message: "Đã từ chối xác minh chứng chỉ", data: teacher.certificates[idx] });
    }

    const certCode = cert.certCode || `DA4-CERT-${require("crypto").randomUUID()}`;
    const docHash = hashCertificateDocument(teacher._id, cert);

    cert.certCode = certCode;
    cert.documentHash = docHash;
    cert.verificationStatus = "verified";
    cert.history.push({at:new Date(),action:"verified",note:String(note),adminId:req.user.id});
    cert.verifiedAt = new Date();
    cert.verifiedByAdminId = req.user.id;
    cert.verificationNote = String(note || "Đã được Quản trị viên đối chiếu bản gốc và cấp dấu hash xác minh").trim();

    let onChainResult = { onChain: false };
    if (recordOnChain) {
      const rateDoc = await ExchangeRate.findOne({ isActive: true }).lean();
      try {
        onChainResult = await registerCertificateOnChain({ certCode, documentHash: docHash, rateDoc });
        if (onChainResult.onChain) {
          cert.blockchainTxHash = onChainResult.txHash;
          cert.blockchainNetworkId = onChainResult.networkId;
          cert.blockchainNetworkName = onChainResult.networkName;
          cert.explorerTxUrl = onChainResult.explorerTxUrl || "";

          await BlockchainTransaction.create({
            txHash: onChainResult.txHash,
            userId: teacher._id,
            userRole: "teacher",
            txType: "certificate",
            contractAddress: rateDoc?.certificateContractAddress || "",
            networkId: onChainResult.networkId,
            networkName: onChainResult.networkName,
            explorerTxUrl: onChainResult.explorerTxUrl || "",
            blockNumber: onChainResult.blockNumber || 0,
            confirmations: 1,
            status: "confirmed",
            verifiedAt: new Date(),
          });
        }
      } catch (err) {
        onChainResult = { onChain: false, reason: err.message };
      }
    }

    await teacher.save();
    await Notification.create({
      recipientId: teacher._id,
      recipientRole: "teacher",
      title: "Chứng chỉ đã được xác minh",
      message: `Chứng chỉ "${cert.title}" (${certCode}) đã được Admin xác minh${onChainResult.onChain ? " và ghi dấu lên Blockchain" : ""}.`,
      type: "system",
      relatedId: teacher._id,
    });
    await writeAdminLog(req, "VERIFY_CERT", "Teacher", teacher._id, `Xác minh chứng chỉ ${certCode} (${onChainResult.onChain ? "on-chain" : "hash verified"})`);

    return res.status(200).send({
      success: true,
      message: onChainResult.onChain
        ? `Đã xác minh chứng chỉ & ghi dấu Blockchain (${onChainResult.txHash.slice(0, 14)}...)`
        : `Đã xác minh chứng chỉ & lưu mã hash (${onChainResult.reason || "chưa kết nối RPC on-chain"})`,
      data: { certificate: teacher.certificates[idx], onChainResult },
    });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể xác minh chứng chỉ" });
  }
};

function generateTopTutorPosterSvg({ rank, tutorName, subjectsText, score, weekLabel }) {
  const safeName = String(tutorName || "").replace(/[<>&"]/g, "");
  const safeSubj = String(subjectsText || "Gia sư tiêu biểu").replace(/[<>&"]/g, "").slice(0, 48);
  const safeWeek = String(weekLabel || "").replace(/[<>&"]/g, "");
  const badgeColor = rank === 1 ? "#f59e0b" : rank === 2 ? "#94a3b8" : "#b45309";
  const medalLabel = rank === 1 ? "TOP 1 QUÁN QUÂN" : rank === 2 ? "TOP 2 Á QUÂN" : "TOP 3 XUẤT SẮC";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="55%" stop-color="#1e3a8a"/>
      <stop offset="100%" stop-color="#1d4ed8"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1050" cy="120" r="180" fill="#ffffff" fill-opacity="0.06"/>
  <circle cx="140" cy="540" r="220" fill="#38bdf8" fill-opacity="0.08"/>
  <rect x="64" y="56" width="260" height="44" rx="22" fill="#ffffff" fill-opacity="0.14"/>
  <text x="194" y="85" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#ffffff" text-anchor="middle">TUTORBOOKING · DA4</text>
  <rect x="64" y="132" width="280" height="48" rx="10" fill="${badgeColor}"/>
  <text x="204" y="164" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#0f172a" text-anchor="middle">${medalLabel}</text>
  <text x="64" y="248" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="600" fill="#93c5fd">VINH DANH GIA SƯ TUYÊN DƯƠNG</text>
  <text x="64" y="328" font-family="Segoe UI, Arial, sans-serif" font-size="56" font-weight="800" fill="#ffffff">${safeName}</text>
  <text x="64" y="388" font-family="Segoe UI, Arial, sans-serif" font-size="28" fill="#dbeafe">Môn giảng dạy: ${safeSubj}</text>
  <rect x="64" y="444" width="320" height="96" rx="16" fill="#ffffff" fill-opacity="0.12"/>
  <text x="92" y="484" font-family="Segoe UI, Arial, sans-serif" font-size="20" fill="#bfdbfe">Điểm xếp hạng tổng hợp</text>
  <text x="92" y="524" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="800" fill="#fbbf24">${score} / 100 điểm</text>
  <text x="1136" y="566" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="#e2e8f0" text-anchor="end">${safeWeek}</text>
</svg>`;

  return svg;
}

const getRankingConfigAdminController = async (req, res) => {
  try {
    const cfg = await getOrCreateRankingConfig();
    return res.status(200).send({ success: true, data: cfg });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể tải cấu hình xếp hạng" });
  }
};

const updateRankingConfigAdminController = async (req, res) => {
  try {
    const allowed = [
      "ratingWeight",
      "learningOutcomeWeight",
      "completedCoursesWeight",
      "completionRateWeight",
      "responsivenessWeight",
      "minReviewsForFullTrust",
      "bronzeMinScore",
      "silverMinScore",
      "goldMinScore",
      "diamondMinScore",
      "bronzeBonusPercent",
      "silverBonusPercent",
      "goldBonusPercent",
      "diamondBonusPercent",
      "qualityPenaltyPercent",
    ];
    const updates = { updatedBy: req.user?.email || "admin" };
    for (const k of allowed) {
      if (req.body[k] !== undefined) updates[k] = Number(req.body[k]);
    }

    const cfg = await RankingConfig.findOneAndUpdate(
      { key: "default" },
      { $set: updates },
      { upsert: true, new: true }
    );
    await writeAdminLog(req, "UPDATE_RANKING_CONFIG", "RankingConfig", cfg._id, "Cập nhật trọng số xếp hạng & thưởng");
    return res.status(200).send({ success: true, message: "Đã cập nhật cấu hình xếp hạng & cấp thưởng", data: cfg });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể cập nhật cấu hình xếp hạng" });
  }
};

const finalizeWeeklyTopAdminController = async (req, res) => {
  try {
    const { weekKey: customKey, weekLabel: customLabel } = req.body;
    const def = getCurrentWeekRange();
    const weekKey = String(customKey || def.weekKey).trim();
    const weekLabel = String(customLabel || def.weekLabel).trim();

    const existing = await WeeklyTopSnapshot.findOne({ weekKey }).lean();
    if (existing && existing.isLocked) {
      return res.status(409).send({
        success: false,
        message: `Bảng xếp hạng ${weekKey} đã được chốt và khóa lịch sử trước đó, không thể sửa đổi.`,
      });
    }

    const { ranked } = await computeTutorLeaderboard({ tab: "weekly", limit: 10 });
    const top3 = ranked.slice(0, 3);
    if (top3.length === 0) {
      return res.status(400).send({ success: false, message: "Chưa có gia sư nào đủ điều kiện để chốt Top tuần" });
    }

    const postersDir = path.join(__dirname, "..", "uploads", "posters");
    fs.mkdirSync(postersDir, { recursive: true });

    const topRewards = [500000, 300000, 200000];
    const finalizedTutors = [];

    for (let i = 0; i < top3.length; i += 1) {
      const item = top3[i];
      const svg = generateTopTutorPosterSvg({
        rank: i + 1,
        tutorName: item.teacherName,
        subjectsText: (item.subjects || []).join(", ") || item.speciality,
        score: item.score,
        weekLabel,
      });
      const fileName = `top-${weekKey}-rank-${i + 1}-${crypto.randomBytes(3).toString("hex")}.svg`;
      fs.writeFileSync(path.join(postersDir, fileName), svg, "utf8");
      const posterUrl = `/uploads/posters/${fileName}`;

      finalizedTutors.push({
        rank: i + 1,
        teacherID: item.teacherID,
        teacherName: item.teacherName,
        avatar: item.avatar || "",
        subjects: item.subjects || [],
        speciality: item.speciality || "",
        score: item.score,
        tier: item.tier,
        ratingAverage: item.ratingAverage,
        ratingCount: item.ratingCount,
        completedCourses: item.completedCourses,
        completedHours: item.completedHours,
        completionRate: item.completionRate,
        isPublicAllowed: item.isPublicAllowed !== false,
        facebookUrl: item.facebookUrl || "",
        posterUrl,
      });

      const rewardVnd = topRewards[i] || 100000;
      await TutorEarning.create({
        teacherID: item.teacherID,
        sourceType: "weekly_top_reward",
        sourceId: `weekly_top:${weekKey}:${i + 1}`,
        periodKey: weekKey,
        grossAmountVnd: 0,
        bonusAmountVnd: rewardVnd,
        deductionAmountVnd: 0,
        netAmountVnd: rewardVnd,
        tier: item.tier,
        reason: `Thưởng vinh danh Top ${i + 1} Gia sư tuần ${weekLabel}`,
        status: "approved",
        verifiedByAdminId: req.user.id,
      });

      await Notification.create({
        recipientId: item.teacherID,
        recipientRole: "teacher",
        title: `Chúc mừng Top ${i + 1} Gia sư ${weekLabel}!`,
        message: `Bạn đạt Top ${i + 1} (${item.score} điểm) và nhận thưởng ${rewardVnd.toLocaleString("vi-VN")} VNĐ.`,
        type: "system",
      });
    }

    const snapshot = await WeeklyTopSnapshot.create({
      weekKey,
      weekLabel,
      startDate: def.start,
      endDate: def.end,
      isLocked: true,
      finalizedBy: req.user?.email || "admin",
      finalizedAt: new Date(),
      topTutors: finalizedTutors,
    });

    await writeAdminLog(req, "FINALIZE_WEEKLY_TOP", "WeeklyTopSnapshot", snapshot._id, `Chốt Top gia sư ${weekKey} (${top3.map((t) => t.teacherName).join(", ")})`);

    return res.status(201).send({
      success: true,
      message: `Đã chốt Top ${finalizedTutors.length} Gia sư ${weekLabel} & tạo ảnh tuyên dương`,
      data: snapshot,
    });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể chốt Top gia sư tuần" });
  }
};

const getAdminEarningsOverviewController = async (req, res) => {
  try {
    const [earnings, payouts, teachers, wallets] = await Promise.all([
      TutorEarning.find().populate("teacherID", "name email avatar").sort({ createdAt: -1 }).limit(200).lean(),
      TutorPayout.find().populate("teacherID", "name email").sort({ createdAt: -1 }).limit(100).lean(),
      Teacher.find({ approvalStatus: "approved" }).select("name email avatar").lean(),
      Wallet.find({ userRole: "teacher", status: "linked", isVerified: true }).lean(),
    ]);

    return res.status(200).send({
      success: true,
      data: { earnings, payouts, teachers, teacherWallets: wallets },
    });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể tải quản lý thu nhập gia sư" });
  }
};

const adjustTeacherEarningAdminController = async (req, res) => {
  try {
    const { teacherID, type, amountVnd, reason, evidenceNote = "", verified = false } = req.body;
    const numericAmount = Math.round(Number(amountVnd || 0));
    if (!teacherID || !["bonus", "deduction"].includes(type) || numericAmount <= 0) {
      return res.status(400).send({ success: false, message: "Thông tin thưởng/khấu trừ không hợp lệ" });
    }
    if (!String(reason || "").trim()) {
      return res.status(400).send({ success: false, message: "Bắt buộc phải ghi rõ lý do thưởng hoặc khấu trừ" });
    }
    if (type === "deduction" && !verified) {
      return res.status(400).send({
        success: false,
        message: "Khoản khấu trừ phải được Quản trị viên xác minh căn cứ đánh giá trước khi ghi nhận",
      });
    }

    const teacher = await Teacher.findById(teacherID).lean();
    if (!teacher) {
      return res.status(404).send({ success: false, message: "Không tìm thấy gia sư" });
    }

    const doc = await TutorEarning.create({
      teacherID,
      sourceType: type,
      sourceId: `adj:${Date.now()}:${crypto.randomBytes(2).toString("hex")}`,
      periodKey: new Date().toISOString().slice(0, 7),
      grossAmountVnd: 0,
      bonusAmountVnd: type === "bonus" ? numericAmount : 0,
      deductionAmountVnd: type === "deduction" ? numericAmount : 0,
      netAmountVnd: type === "bonus" ? numericAmount : -numericAmount,
      reason: String(reason).trim(),
      evidenceNote: String(evidenceNote).trim(),
      status: "approved",
      verifiedByAdminId: req.user.id,
    });

    await Notification.create({
      recipientId: teacherID,
      recipientRole: "teacher",
      title: type === "bonus" ? "Bạn vừa nhận được khoản thưởng mới" : "Thông báo khấu trừ chất lượng giảng dạy",
      message: `${type === "bonus" ? "+" : "-"}${numericAmount.toLocaleString("vi-VN")} VNĐ — Lý do: ${doc.reason}${
        type === "deduction" ? " (Bạn có thể gửi khiếu nại tại trang Thu nhập nếu cần xem xét lại)" : ""
      }`,
      type: "system",
      relatedId: doc._id,
    });

    await writeAdminLog(req, `EARNING_${type.toUpperCase()}`, "TutorEarning", doc._id, `${teacher.name}: ${type} ${numericAmount} VNĐ - ${doc.reason}`);
    return res.status(201).send({ success: true, message: "Đã ghi nhận điều chỉnh thu nhập", data: doc });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể ghi nhận điều chỉnh thu nhập" });
  }
};

const resolveDeductionDisputeAdminController = async (req, res) => {
  try {
    const earning = await TutorEarning.findById(req.params.id);
    if (!earning || earning.sourceType !== "deduction") {
      return res.status(404).send({ success: false, message: "Không tìm thấy khoản khấu trừ" });
    }
    const { decision, note = "" } = req.body;
    if (!["resolved_waived", "resolved_kept"].includes(decision)) {
      return res.status(400).send({ success: false, message: "Quyết định xử lý không hợp lệ" });
    }
    earning.disputeStatus = decision;
    earning.adminResolutionNote = String(note).trim();
    earning.verifiedByAdminId = req.user.id;
    if (decision === "resolved_waived") {
      earning.status = "waived";
    } else {
      earning.status = "approved";
    }
    await earning.save();

    await Notification.create({
      recipientId: earning.teacherID,
      recipientRole: "teacher",
      title: "Kết quả xử lý khiếu nại khấu trừ",
      message:
        decision === "resolved_waived"
          ? `Khiếu nại của bạn đã được chấp nhận: khoản khấu trừ đã được hủy bỏ.`
          : `Khiếu nại đã được xem xét và giữ nguyên khoản khấu trừ. Ghi chú: ${earning.adminResolutionNote}`,
      type: "system",
      relatedId: earning._id,
    });

    return res.status(200).send({ success: true, message: "Đã xử lý khiếu nại khấu trừ", data: earning });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể xử lý khiếu nại" });
  }
};

const createAndPayTutorPayoutAdminController = async (req, res) => {
  try {
    const { teacherID, amountVnd, method = "vnd_bank", recipientBankInfo = "", txHash = "", note = "", approveAndPay = false } = req.body;
    const amt = Math.round(Number(amountVnd || 0));
    if (!teacherID || amt <= 0) {
      return res.status(400).send({ success: false, message: "Vui lòng chọn gia sư và số tiền chi trả hợp lệ" });
    }
    const teacher = await Teacher.findById(teacherID).lean();
    if (!teacher) {
      return res.status(404).send({ success: false, message: "Không tìm thấy gia sư" });
    }

    const wallet = await Wallet.findOne({ userId: teacherID, userRole: "teacher", status: "linked" }).lean();
    if (method === "metamask_token" && approveAndPay && !/^0x([a-f0-9]{64})$/i.test(String(txHash).trim())) {
      return res.status(400).send({
        success: false,
        message: "Chi trả qua MetaMask cần cung cấp Transaction Hash hợp lệ sau khi chuyển token",
      });
    }

    const payout = await TutorPayout.create({
      payoutCode: `PAY-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      teacherID,
      totalAmountVnd: amt,
      method,
      recipientBankInfo: String(recipientBankInfo).trim(),
      recipientWalletAddress: wallet?.walletAddress || "",
      txHash: String(txHash || "").trim().toLowerCase(),
      status: approveAndPay ? "paid" : "approved",
      approvedBy: req.user.id,
      paidAt: approveAndPay ? new Date() : null,
      note: String(note || "").trim(),
    });

    await Notification.create({
      recipientId: teacherID,
      recipientRole: "teacher",
      title: approveAndPay ? "Đã chi trả thu nhập gia sư" : "Phiếu chi trả thu nhập đã được duyệt",
      message: `Mã phiếu chi ${payout.payoutCode}: ${amt.toLocaleString("vi-VN")} VNĐ (${
        method === "metamask_token" ? "MetaMask Crypto" : "Chuyển khoản VNĐ"
      }).`,
      type: "system",
      relatedId: payout._id,
    });

    await writeAdminLog(req, "CREATE_PAYOUT", "TutorPayout", payout._id, `Phiếu chi ${payout.payoutCode} cho ${teacher.name}: ${amt} VNĐ`);
    return res.status(201).send({ success: true, message: "Đã tạo phiếu chi trả thu nhập gia sư", data: payout });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Không thể tạo phiếu chi trả thu nhập" });
  }
};

module.exports = {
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
};
