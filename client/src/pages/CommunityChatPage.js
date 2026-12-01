import React, { useEffect, useRef, useState } from "react";
import { Modal } from "antd";
import { io } from "socket.io-client";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";
import Layout from "../components/Layout";
import { API_BASE_URL, apiRequest } from "../utils/api";
import { vaiTroTiengViet } from "../utils/vi";

function CommunityChatPage() {
  const { user } = useSelector((state) => state.user);
  const [messages, setMessages] = useState([]);
  const [restriction, setRestriction] = useState(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [reportModal, setReportModal] = useState({ open: false, msg: null, reason: "" });
  const bottomRef = useRef(null);

  const loadCommunity = async () => {
    setLoading(true);
    const res = await apiRequest("/api/v1/chat/community");
    if (res.success && res.data) {
      setMessages(res.data.messages || []);
      setRestriction(res.data.restriction || null);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadCommunity();
    const token = localStorage.getItem("token");
    if (!token) return;
    const socket = io(API_BASE_URL || window.location.origin, { auth: { token } });

    socket.on("community:message", (msg) => {
      setMessages((prev) =>
        prev.some((m) => String(m._id) === String(msg._id)) ? prev : [...prev, msg]
      );
    });

    socket.on("chat:message_deleted", ({ messageId }) => {
      setMessages((prev) =>
        prev.map((m) =>
          String(m._id) === String(messageId)
            ? { ...m, isDeleted: true, content: "[Tin nhắn đã bị xóa bởi quản trị viên]" }
            : m
        )
      );
    });

    return () => socket.disconnect();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const res = await apiRequest("/api/v1/chat/community", {
        method: "POST",
        body: JSON.stringify({ content: text.trim() }),
      });
      if (res.success && res.data) {
        setText("");
        setMessages((prev) =>
          prev.some((m) => String(m._id) === String(res.data._id))
            ? prev
            : [...prev, res.data]
        );
        if (res.warning) toast(res.warning, { icon: "⚠️" });
      } else {
        toast.error(res.message || "Không thể gửi tin nhắn cộng đồng");
      }
    } finally {
      setSending(false);
    }
  };

  const handleReport = async () => {
    if (!reportModal.msg) return;
    const res = await apiRequest(`/api/v1/chat/messages/${reportModal.msg._id}/report`, {
      method: "POST",
      body: JSON.stringify({ reason: reportModal.reason || "Vi phạm quy định cộng đồng" }),
    });
    if (res.success) {
      toast.success(res.message);
      setReportModal({ open: false, msg: null, reason: "" });
    } else {
      toast.error(res.message || "Không thể báo cáo");
    }
  };

  const now = new Date();
  const isMuted =
    restriction?.chatMutedUntil && new Date(restriction.chatMutedUntil) > now;
  const isBanned =
    restriction?.communityBannedUntil && new Date(restriction.communityBannedUntil) > now;

  return (
    <Layout title="Kênh Chat Cộng đồng Sinh viên – Gia sư">
      <div className="panel-card p-0 overflow-hidden d-flex flex-column" style={{ minHeight: "72vh" }}>
        <div className="p-3 border-bottom bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h5 className="fw-bold mb-0">Phòng thảo luận học tập chung</h5>
            <small className="text-muted">
              Hỏi đáp kiến thức, chia sẻ kinh nghiệm học tập (tự động lọc từ ngữ không phù hợp)
            </small>
          </div>
          <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
            Realtime Socket.IO
          </span>
        </div>

        <div
          className="p-3 flex-grow-1"
          style={{ height: "450px", overflowY: "auto", background: "#f8fafc" }}
        >
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center text-muted py-5">
              Chưa có tin nhắn cộng đồng nào. Hãy bắt đầu cuộc trò chuyện!
            </div>
          ) : (
            messages.map((msg) => {
              const isMine =
                msg.senderRole === user?.role && String(msg.senderId) === String(user?.id);
              return (
                <div
                  key={msg._id}
                  className={`d-flex gap-2 mb-3 ${isMine ? "flex-row-reverse" : ""}`}
                >
                  <div
                    className="rounded-circle bg-primary-subtle text-primary fw-bold d-flex align-items-center justify-content-center flex-shrink-0 overflow-hidden"
                    style={{ width: 38, height: 38 }}
                  >
                    {msg.senderAvatar ? (
                      <img
                        src={msg.senderAvatar}
                        alt={msg.senderName}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      (msg.senderName || "U").charAt(0).toUpperCase()
                    )}
                  </div>
                  <div
                    className={`d-flex flex-column ${
                      isMine ? "align-items-end" : "align-items-start"
                    }`}
                    style={{ maxWidth: "75%" }}
                  >
                    <div className="d-flex align-items-center gap-2 mb-1 small">
                      <strong className="text-dark">{msg.senderName}</strong>
                      <span className={`role-badge role-${msg.senderRole}`}>
                        {vaiTroTiengViet(msg.senderRole)}
                      </span>
                      <span className="text-muted" style={{ fontSize: "11px" }}>
                        {dayjs(msg.createdAt).format("HH:mm DD/MM")}
                      </span>
                    </div>
                    <div
                      className={`p-2 px-3 rounded-3 shadow-sm ${
                        msg.isDeleted
                          ? "bg-light text-muted fst-italic border"
                          : isMine
                          ? "bg-primary text-white"
                          : "bg-white text-dark border"
                      }`}
                    >
                      {msg.content}
                    </div>
                    {!isMine && !msg.isDeleted && (
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0 text-danger text-decoration-none mt-1"
                        style={{ fontSize: "11px" }}
                        onClick={() => setReportModal({ open: true, msg, reason: "" })}
                      >
                        Báo cáo tin nhắn
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSend} className="p-3 border-top bg-white">
          {isMuted || isBanned ? (
            <div className="alert alert-danger py-2 small mb-0">
              {isBanned
                ? `Bạn đang bị cấm tham gia cộng đồng đến ${dayjs(
                    restriction.communityBannedUntil
                  ).format("DD/MM/YYYY HH:mm")}.`
                : `Quyền chat của bạn đang bị khóa đến ${dayjs(
                    restriction.chatMutedUntil
                  ).format("DD/MM/YYYY HH:mm")}.`}
            </div>
          ) : (
            <div className="input-group">
              <input
                type="text"
                className="form-control"
                placeholder="Đặt câu hỏi hoặc chia sẻ kiến thức cùng cộng đồng..."
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="btn btn-primary px-4"
              >
                <i className="ri-send-plane-fill me-1" />
                Gửi
              </button>
            </div>
          )}
        </form>
      </div>

      <Modal
        title="Báo cáo tin nhắn cộng đồng"
        open={reportModal.open}
        onCancel={() => setReportModal({ open: false, msg: null, reason: "" })}
        onOk={handleReport}
        okText="Gửi báo cáo"
        cancelText="Hủy"
        okButtonProps={{ danger: true }}
      >
        <p className="small text-muted">
          Người gửi: <strong>{reportModal.msg?.senderName}</strong> — "{reportModal.msg?.content}"
        </p>
        <input
          type="text"
          className="form-control"
          placeholder="Nhập lý do vi phạm..."
          value={reportModal.reason}
          onChange={(e) =>
            setReportModal((prev) => ({ ...prev, reason: e.target.value }))
          }
        />
      </Modal>
    </Layout>
  );
}

export default CommunityChatPage;
