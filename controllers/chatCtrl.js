const Message = require("../models/messageModel");
const Student = require("../models/studentModel");
const Teacher = require("../models/teacherModel");
const Admin = require("../models/adminModel");
const Session = require("../models/sessionModel");
const Course = require("../models/courseModel");
const Report = require("../models/reportModel");
const Notification = require("../models/notificationModel");
const { ChatViolation, ChatRestriction } = require("../models/chatModerationModel");
const { filterProfanity } = require("../utils/profanityFilter");

function buildDirectConversationKey(roleA, idA, roleB, idB) {
  const p1 = `${roleA}:${String(idA)}`;
  const p2 = `${roleB}:${String(idB)}`;
  return p1 < p2 ? `${p1}__${p2}` : `${p2}__${p1}`;
}

async function resolveUserInfo(role, id) {
  if (role === "student") {
    const s = await Student.findById(id).select("name email avatar").lean();
    return s ? { name: s.name, email: s.email, avatar: s.avatar || "" } : null;
  }
  if (role === "teacher") {
    const t = await Teacher.findById(id).select("name email avatar approvalStatus isBlocked").lean();
    return t
      ? {
          name: t.name,
          email: t.email,
          avatar: t.avatar || "",
          approvalStatus: t.approvalStatus,
          isBlocked: Boolean(t.isBlocked),
        }
      : null;
  }
  if (role === "admin") {
    const a = await Admin.findById(id).select("name email").lean();
    return a ? { name: a.name, email: a.email, avatar: "" } : null;
  }
  return null;
}

async function checkChatAllowed(userId, userRole, channelType) {
  const restriction = await ChatRestriction.findOne({ userId, userRole }).lean();
  if (!restriction) return { allowed: true, restriction: null };

  const now = new Date();
  if (restriction.chatMutedUntil && new Date(restriction.chatMutedUntil) > now) {
    return {
      allowed: false,
      message: `Quyền chat của bạn đang bị tạm khóa đến ${new Date(
        restriction.chatMutedUntil
      ).toLocaleString("vi-VN")}`,
      restriction,
    };
  }
  if (
    channelType === "community" &&
    restriction.communityBannedUntil &&
    new Date(restriction.communityBannedUntil) > now
  ) {
    return {
      allowed: false,
      message: `Bạn đang bị cấm tham gia chat cộng đồng đến ${new Date(
        restriction.communityBannedUntil
      ).toLocaleString("vi-VN")}`,
      restriction,
    };
  }
  return { allowed: true, restriction };
}

const getChatContactsController = async (req, res) => {
  try {
    const myRole = req.user.role;
    const myId = String(req.user.id);

    const contactsMap = new Map();
    const addContact = (role, doc) => {
      if (!doc || !doc._id) return;
      const key = `${role}:${String(doc._id)}`;
      if (key === `${myRole}:${myId}`) return;
      if (!contactsMap.has(key)) {
        contactsMap.set(key, {
          role,
          id: String(doc._id),
          name: doc.name,
          email: doc.email || "",
          avatar: doc.avatar || "",
          speciality: doc.speciality || "",
        });
      }
    };

    if (myRole === "student") {
      const [sessions, courses, admins, existingMsgs] = await Promise.all([
        Session.find({ studentID: myId }).populate("teacherID", "name email avatar speciality").lean(),
        Course.find({ students: myId }).populate("teacherID", "name email avatar speciality").lean(),
        Admin.find({ isActive: true }).select("name email").lean(),
        Message.find({
          channelType: "direct",
          $or: [
            { senderRole: "student", senderId: myId },
            { recipientRole: "student", recipientId: myId },
          ],
        })
          .sort({ createdAt: -1 })
          .lean(),
      ]);
      sessions.forEach((s) => addContact("teacher", s.teacherID));
      courses.forEach((c) => addContact("teacher", c.teacherID));
      admins.forEach((a) => addContact("admin", a));
      for (const m of existingMsgs) {
        const isSenderMe = m.senderRole === myRole && String(m.senderId) === myId;
        const pRole = isSenderMe ? m.recipientRole : m.senderRole;
        const pId = isSenderMe ? m.recipientId : m.senderId;
        if (pRole && pId && !contactsMap.has(`${pRole}:${String(pId)}`)) {
          const info = await resolveUserInfo(pRole, pId);
          if (info) addContact(pRole, { _id: pId, ...info });
        }
      }
    } else if (myRole === "teacher") {
      const [sessions, courses, admins, existingMsgs] = await Promise.all([
        Session.find({ teacherID: myId }).populate("studentID", "name email avatar").lean(),
        Course.find({ teacherID: myId }).populate("students", "name email avatar").lean(),
        Admin.find({ isActive: true }).select("name email").lean(),
        Message.find({
          channelType: "direct",
          $or: [
            { senderRole: "teacher", senderId: myId },
            { recipientRole: "teacher", recipientId: myId },
          ],
        })
          .sort({ createdAt: -1 })
          .lean(),
      ]);
      sessions.forEach((s) => addContact("student", s.studentID));
      courses.forEach((c) => (c.students || []).forEach((st) => addContact("student", st)));
      admins.forEach((a) => addContact("admin", a));
      for (const m of existingMsgs) {
        const isSenderMe = m.senderRole === myRole && String(m.senderId) === myId;
        const pRole = isSenderMe ? m.recipientRole : m.senderRole;
        const pId = isSenderMe ? m.recipientId : m.senderId;
        if (pRole && pId && !contactsMap.has(`${pRole}:${String(pId)}`)) {
          const info = await resolveUserInfo(pRole, pId);
          if (info) addContact(pRole, { _id: pId, ...info });
        }
      }
    } else if (myRole === "admin") {
      const [students, teachers] = await Promise.all([
        Student.find().select("name email avatar").sort({ createdAt: -1 }).limit(30).lean(),
        Teacher.find().select("name email avatar speciality").sort({ createdAt: -1 }).limit(30).lean(),
      ]);
      students.forEach((s) => addContact("student", s));
      teachers.forEach((t) => addContact("teacher", t));
    }

    const contacts = [];
    for (const c of contactsMap.values()) {
      const convKey = buildDirectConversationKey(myRole, myId, c.role, c.id);
      const [lastMsg, unreadCount] = await Promise.all([
        Message.findOne({ conversationKey: convKey, isDeleted: { $ne: true } })
          .sort({ createdAt: -1 })
          .lean(),
        Message.countDocuments({
          conversationKey: convKey,
          recipientRole: myRole,
          recipientId: myId,
          isRead: false,
          isDeleted: { $ne: true },
        }),
      ]);
      contacts.push({
        ...c,
        conversationKey: convKey,
        lastMessage: lastMsg ? lastMsg.content : "",
        lastMessageAt: lastMsg ? lastMsg.createdAt : null,
        unreadCount,
      });
    }

    contacts.sort((a, b) => {
      if (a.lastMessageAt && b.lastMessageAt) {
        return new Date(b.lastMessageAt) - new Date(a.lastMessageAt);
      }
      if (a.lastMessageAt) return -1;
      if (b.lastMessageAt) return 1;
      return a.name.localeCompare(b.name);
    });

    return res.status(200).send({
      success: true,
      data: contacts,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách hội thoại",
    });
  }
};

const getDirectMessagesController = async (req, res) => {
  try {
    const myRole = req.user.role;
    const myId = String(req.user.id);
    const { partnerRole, partnerId } = req.params;

    if (!["student", "teacher", "admin"].includes(partnerRole)) {
      return res.status(400).send({ success: false, message: "Vai trò đối tác không hợp lệ" });
    }

    const partnerInfo = await resolveUserInfo(partnerRole, partnerId);
    if (!partnerInfo) {
      return res.status(404).send({ success: false, message: "Không tìm thấy người dùng" });
    }

    const convKey = buildDirectConversationKey(myRole, myId, partnerRole, partnerId);
    const messages = await Message.find({
      channelType: "direct",
      conversationKey: convKey,
    })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    await Message.updateMany(
      {
        channelType: "direct",
        conversationKey: convKey,
        recipientRole: myRole,
        recipientId: myId,
        isRead: false,
      },
      { $set: { isRead: true, readAt: new Date() } }
    );

    const [myRestriction, partnerRestriction] = await Promise.all([
      ChatRestriction.findOne({ userId: myId, userRole: myRole }).lean(),
      ChatRestriction.findOne({ userId: partnerId, userRole: partnerRole }).lean(),
    ]);

    const isBlockedByMe = Boolean(
      myRestriction?.blockedUsers?.some(
        (b) => b.userRole === partnerRole && String(b.userId) === String(partnerId)
      )
    );
    const hasBlockedMe = Boolean(
      partnerRestriction?.blockedUsers?.some(
        (b) => b.userRole === myRole && String(b.userId) === myId
      )
    );

    return res.status(200).send({
      success: true,
      data: {
        conversationKey: convKey,
        partner: { role: partnerRole, id: partnerId, ...partnerInfo },
        messages: messages.map((m) => ({
          ...m,
          content: m.isDeleted ? "[Tin nhắn đã bị xóa bởi quản trị viên]" : m.content,
        })),
        isBlockedByMe,
        hasBlockedMe,
        myRestriction: myRestriction || null,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải lịch sử tin nhắn",
    });
  }
};

const sendDirectMessageController = async (req, res) => {
  try {
    const myRole = req.user.role;
    const myId = String(req.user.id);
    const { recipientRole, recipientId, content, sessionID } = req.body;

    if (!["student", "teacher", "admin"].includes(recipientRole) || !recipientId) {
      return res.status(400).send({ success: false, message: "Thiếu thông tin người nhận" });
    }
    if (!String(content || "").trim()) {
      return res.status(400).send({ success: false, message: "Nội dung tin nhắn không được trống" });
    }

    const restrictionCheck = await checkChatAllowed(myId, myRole, "direct");
    if (!restrictionCheck.allowed) {
      return res.status(403).send({ success: false, message: restrictionCheck.message });
    }

    const [senderInfo, partnerInfo, myRestriction, partnerRestriction] = await Promise.all([
      resolveUserInfo(myRole, myId),
      resolveUserInfo(recipientRole, recipientId),
      ChatRestriction.findOne({ userId: myId, userRole: myRole }).lean(),
      ChatRestriction.findOne({ userId: recipientId, userRole: recipientRole }).lean(),
    ]);

    if (!senderInfo || !partnerInfo) {
      return res.status(404).send({ success: false, message: "Người dùng không tồn tại" });
    }

    const blockedByMe = myRestriction?.blockedUsers?.some(
      (b) => b.userRole === recipientRole && String(b.userId) === String(recipientId)
    );
    const blockedMe = partnerRestriction?.blockedUsers?.some(
      (b) => b.userRole === myRole && String(b.userId) === myId
    );
    if (blockedByMe || blockedMe) {
      return res.status(403).send({
        success: false,
        message: blockedByMe
          ? "Bạn đã chặn người dùng này. Hãy bỏ chặn để tiếp tục nhắn tin."
          : "Người nhận hiện không nhận tin nhắn từ bạn.",
      });
    }

    const { filteredText, hasBadWords, matchedWords } = await filterProfanity(content);
    const convKey = buildDirectConversationKey(myRole, myId, recipientRole, recipientId);

    const msg = await Message.create({
      channelType: "direct",
      conversationKey: convKey,
      studentID:
        myRole === "student" ? myId : recipientRole === "student" ? recipientId : null,
      teacherID:
        myRole === "teacher" ? myId : recipientRole === "teacher" ? recipientId : null,
      sessionID: sessionID || null,
      senderRole: myRole,
      senderId: myId,
      senderName: senderInfo.name,
      senderAvatar: senderInfo.avatar || "",
      recipientRole,
      recipientId,
      content: filteredText,
      hasBadWords,
      matchedBadWords: matchedWords,
      isRead: false,
    });

    if (hasBadWords) {
      await ChatViolation.create({
        userId: myId,
        userRole: myRole,
        userName: senderInfo.name,
        userEmail: senderInfo.email,
        messageId: msg._id,
        channelType: "direct",
        matchedWords,
        snippet: filteredText.slice(0, 120),
        actionTaken: "filtered",
      });
    }

    await Notification.create({
      recipientId,
      recipientRole,
      title: "Tin nhắn mới",
      message: `${senderInfo.name}: ${filteredText.slice(0, 80)}`,
      type: "message",
      relatedId: msg._id,
    });

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${recipientRole}:${recipientId}`).emit("direct:message", msg);
      io.to(`user:${myRole}:${myId}`).emit("direct:message", msg);
    }

    return res.status(201).send({
      success: true,
      data: msg,
      warning: hasBadWords
        ? "Tin nhắn chứa từ ngữ không phù hợp và đã được tự động che bằng ***"
        : null,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể gửi tin nhắn",
    });
  }
};

const getCommunityMessagesController = async (req, res) => {
  try {
    const myId = String(req.user.id);
    const myRole = req.user.role;
    const [messages, restriction] = await Promise.all([
      Message.find({ channelType: "community", conversationKey: "community:general" })
        .sort({ createdAt: -1 })
        .limit(80)
        .lean(),
      ChatRestriction.findOne({ userId: myId, userRole: myRole }).lean(),
    ]);

    return res.status(200).send({
      success: true,
      data: {
        messages: messages.reverse().map((m) => ({
          ...m,
          content: m.isDeleted ? "[Tin nhắn đã bị xóa bởi quản trị viên]" : m.content,
        })),
        restriction: restriction || null,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải tin nhắn cộng đồng",
    });
  }
};

const sendCommunityMessageController = async (req, res) => {
  try {
    const myRole = req.user.role;
    const myId = String(req.user.id);
    const content = String(req.body.content || "").trim();

    if (!content) {
      return res.status(400).send({ success: false, message: "Vui lòng nhập nội dung tin nhắn" });
    }

    const restrictionCheck = await checkChatAllowed(myId, myRole, "community");
    if (!restrictionCheck.allowed) {
      return res.status(403).send({ success: false, message: restrictionCheck.message });
    }

    const senderInfo = await resolveUserInfo(myRole, myId);
    if (!senderInfo) {
      return res.status(404).send({ success: false, message: "Không tìm thấy người dùng" });
    }

    const { filteredText, hasBadWords, matchedWords } = await filterProfanity(content);

    const msg = await Message.create({
      channelType: "community",
      conversationKey: "community:general",
      senderRole: myRole,
      senderId: myId,
      senderName: senderInfo.name,
      senderAvatar: senderInfo.avatar || "",
      content: filteredText,
      hasBadWords,
      matchedBadWords: matchedWords,
    });

    if (hasBadWords) {
      await ChatViolation.create({
        userId: myId,
        userRole: myRole,
        userName: senderInfo.name,
        userEmail: senderInfo.email,
        messageId: msg._id,
        channelType: "community",
        matchedWords,
        snippet: filteredText.slice(0, 120),
        actionTaken: "filtered",
      });
    }

    const io = req.app.get("io");
    if (io) {
      io.to("community:general").emit("community:message", msg);
    }

    return res.status(201).send({
      success: true,
      data: msg,
      warning: hasBadWords
        ? "Tin nhắn chứa từ ngữ không phù hợp và đã được tự động che bằng ***"
        : null,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể gửi tin nhắn cộng đồng",
    });
  }
};

const reportMessageController = async (req, res) => {
  try {
    const msg = await Message.findById(req.params.id);
    if (!msg) {
      return res.status(404).send({ success: false, message: "Không tìm thấy tin nhắn" });
    }

    const reporterInfo = await resolveUserInfo(req.user.role, req.user.id);
    msg.isReported = true;
    msg.reportCount = (msg.reportCount || 0) + 1;
    await msg.save();

    await Report.create({
      reporterRole: req.user.role === "admin" ? "teacher" : req.user.role,
      reporterId: req.user.id,
      reporterName: reporterInfo?.name || "",
      targetType: "message",
      targetId: msg._id,
      targetName: msg.senderName,
      reason: String(req.body.reason || "Ngôn từ / hành vi không phù hợp").trim(),
      description: String(req.body.description || msg.content).trim(),
    });

    return res.status(200).send({
      success: true,
      message: "Đã gửi báo cáo tin nhắn tới Quản trị viên",
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể báo cáo tin nhắn",
    });
  }
};

const toggleBlockChatUserController = async (req, res) => {
  try {
    const myId = String(req.user.id);
    const myRole = req.user.role;
    const { targetRole, targetId } = req.body;
    if (!targetRole || !targetId) {
      return res.status(400).send({ success: false, message: "Thiếu thông tin người dùng" });
    }

    let restriction = await ChatRestriction.findOne({ userId: myId, userRole: myRole });
    if (!restriction) {
      restriction = new ChatRestriction({ userId: myId, userRole: myRole, blockedUsers: [] });
    }

    const idx = restriction.blockedUsers.findIndex(
      (b) => b.userRole === targetRole && String(b.userId) === String(targetId)
    );
    let blocked = false;
    if (idx >= 0) {
      restriction.blockedUsers.splice(idx, 1);
      blocked = false;
    } else {
      restriction.blockedUsers.push({ userId: String(targetId), userRole: targetRole });
      blocked = true;
    }
    await restriction.save();

    return res.status(200).send({
      success: true,
      message: blocked ? "Đã chặn tin nhắn từ người dùng này" : "Đã bỏ chặn người dùng này",
      data: { blocked },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật trạng thái chặn",
    });
  }
};

module.exports = {
  getChatContactsController,
  getDirectMessagesController,
  sendDirectMessageController,
  getCommunityMessagesController,
  sendCommunityMessageController,
  reportMessageController,
  toggleBlockChatUserController,
};
