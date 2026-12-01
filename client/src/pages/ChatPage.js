import React, { useEffect, useRef, useState } from "react";
import { Badge, Modal } from "antd";
import { io } from "socket.io-client";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import { API_BASE_URL, apiRequest } from "../utils/api";
import { vaiTroTiengViet } from "../utils/vi";

function ChatPage() {
  const { user } = useSelector((state) => state.user);
  const [searchParams] = useSearchParams();
  const [contacts, setContacts] = useState([]);
  const [activePartner, setActivePartner] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [isBlockedByMe, setIsBlockedByMe] = useState(false);
  const [hasBlockedMe, setHasBlockedMe] = useState(false);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [sending, setSending] = useState(false);
  const [reportModal, setReportModal] = useState({ open: false, msg: null, reason: "" });
  const bottomRef = useRef(null);

  const loadContacts = async () => {
    setLoadingContacts(true);
    const res = await apiRequest("/api/v1/chat/contacts");
    if (res.success && Array.isArray(res.data)) {
      setContacts(res.data);
      const qRole = searchParams.get("role");
      const qId = searchParams.get("id");
      if (qRole && qId) {
        const found = res.data.find(
          (c) => c.role === qRole && String(c.id) === String(qId)
        );
        if (found) {
          setActivePartner(found);
        } else {
          setActivePartner({ role: qRole, id: qId, name: searchParams.get("name") || "Người dùng" });
        }
      } else if (!activePartner && res.data.length > 0) {
        setActivePartner(res.data[0]);
      }
    }
    setLoadingContacts(false);
  };

  const loadDirectMessages = async (partner) => {
    if (!partner) return;
    const res = await apiRequest(`/api/v1/chat/direct/${partner.role}/${partner.id}`);
    if (res.success && res.data) {
      setMessages(res.data.messages || []);
      setIsBlockedByMe(Boolean(res.data.isBlockedByMe));
      setHasBlockedMe(Boolean(res.data.hasBlockedMe));
      setContacts((prev) =>
        prev.map((c) =>
          c.role === partner.role && String(c.id) === String(partner.id)
            ? { ...c, unreadCount: 0 }
            : c
        )
      );
    }
  };

  useEffect(() => {
    loadContacts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activePartner) {
      loadDirectMessages(activePartner);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePartner?.role, activePartner?.id]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    const socket = io(API_BASE_URL || window.location.origin, {
      auth: { token },
    });

    socket.on("direct:message", (msg) => {
      if (
        activePartner &&
        ((msg.senderRole === activePartner.role && String(msg.senderId) === String(activePartner.id)) ||
          (msg.recipientRole === activePartner.role && String(msg.recipientId) === String(activePartner.id)))
      ) {
        setMessages((prev) =>
          prev.some((m) => String(m._id) === String(msg._id)) ? prev : [...prev, msg]
        );
      } else {
        loadContacts();
      }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePartner?.role, activePartner?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activePartner || !text.trim()) return;
    setSending(true);
    try {
      const res = await apiRequest("/api/v1/chat/direct", {
        method: "POST",
        body: JSON.stringify({
          recipientRole: activePartner.role,
          recipientId: activePartner.id,
          content: text.trim(),
        }),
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
        toast.error(res.message || "Không thể gửi tin nhắn");
      }
    } finally {
      setSending(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!activePartner) return;
    const res = await apiRequest("/api/v1/chat/block", {
      method: "POST",
      body: JSON.stringify({
        targetRole: activePartner.role,
        targetId: activePartner.id,
      }),
    });
    if (res.success) {
      toast.success(res.message);
      setIsBlockedByMe(Boolean(res.data?.blocked));
    } else {
      toast.error(res.message || "Không thể thay đổi trạng thái chặn");
    }
  };

  const handleReportMessage = async () => {
    if (!reportModal.msg) return;
    const res = await apiRequest(`/api/v1/chat/messages/${reportModal.msg._id}/report`, {
      method: "POST",
      body: JSON.stringify({ reason: reportModal.reason || "Nội dung không phù hợp" }),
    });
    if (res.success) {
      toast.success(res.message);
      setReportModal({ open: false, msg: null, reason: "" });
    } else {
      toast.error(res.message || "Không thể gửi báo cáo");
    }
  };

  return (
    <Layout title="Chat cá nhân 1:1 (Realtime)">
      <div className="row g-3" style={{ minHeight: "72vh" }}>
        <div className="col-12 col-md-4 col-lg-3">
          <div className="panel-card h-100 p-3">
            <h6 className="fw-bold mb-3">Danh sách hội thoại</h6>
            {loadingContacts ? (
              <div className="text-center py-4">
                <div className="spinner-border spinner-border-sm text-primary" />
              </div>
            ) : contacts.length === 0 ? (
              <p className="text-muted small mb-0">
                Chưa có hội thoại nào. Hãy đặt lịch với gia sư hoặc nhắn tin hỗ trợ Admin.
              </p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {contacts.map((c) => {
                  const active =
                    activePartner?.role === c.role &&
                    String(activePartner?.id) === String(c.id);
                  return (
                    <button
                      type="button"
                      key={`${c.role}-${c.id}`}
                      onClick={() => setActivePartner(c)}
                      className={`btn text-start p-2 rounded-3 border ${
                        active ? "btn-primary text-white" : "btn-light"
                      }`}
                    >
                      <div className="d-flex justify-content-between align-items-center">
                        <strong className="small text-truncate">{c.name}</strong>
                        {c.unreadCount > 0 && <Badge count={c.unreadCount} size="small" />}
                      </div>
                      <div
                        className={`small ${active ? "text-white-50" : "text-muted"}`}
                        style={{ fontSize: "11px" }}
                      >
                        {vaiTroTiengViet(c.role)}
                      </div>
                      {c.lastMessage && (
                        <div
                          className={`small text-truncate mt-1 ${
                            active ? "text-white-50" : "text-secondary"
                          }`}
                          style={{ fontSize: "12px" }}
                        >
                          {c.lastMessage}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-md-8 col-lg-9">
          <div className="panel-card h-100 d-flex flex-column p-0 overflow-hidden">
            {!activePartner ? (
              <div className="d-flex flex-column justify-content-center align-items-center flex-grow-1 p-5 text-muted">
                <i className="ri-chat-3-line fs-1 mb-2 text-primary" />
                Chọn một hội thoại bên trái để bắt đầu trò chuyện.
              </div>
            ) : (
              <>
                <div className="p-3 border-bottom bg-white d-flex justify-content-between align-items-center">
                  <div>
                    <div className="fw-bold">{activePartner.name}</div>
                    <small className="text-muted">{vaiTroTiengViet(activePartner.role)}</small>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleBlock}
                    className={`btn btn-sm ${
                      isBlockedByMe ? "btn-success" : "btn-outline-danger"
                    }`}
                  >
                    <i className="ri-forbid-line me-1" />
                    {isBlockedByMe ? "Bỏ chặn" : "Chặn người dùng"}
                  </button>
                </div>

                <div
                  className="p-3 flex-grow-1"
                  style={{ height: "420px", overflowY: "auto", background: "#f8fafc" }}
                >
                  {messages.length === 0 ? (
                    <div className="text-center text-muted small mt-5">
                      Chưa có tin nhắn nào. Hãy gửi lời chào đầu tiên!
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine =
                        msg.senderRole === user?.role &&
                        String(msg.senderId) === String(user?.id);
                      return (
                        <div
                          key={msg._id}
                          className={`d-flex flex-column mb-3 ${
                            isMine ? "align-items-end" : "align-items-start"
                          }`}
                        >
                          <div
                            className={`p-2 px-3 rounded-3 shadow-sm ${
                              isMine ? "bg-primary text-white" : "bg-white text-dark border"
                            }`}
                            style={{ maxWidth: "75%" }}
                          >
                            <div className="small" style={{ whiteSpace: "pre-wrap" }}>
                              {msg.content}
                            </div>
                          </div>
                          <div
                            className="d-flex align-items-center gap-2 mt-1 text-muted"
                            style={{ fontSize: "11px" }}
                          >
                            <span>{dayjs(msg.createdAt).format("HH:mm DD/MM")}</span>
                            {isMine && <span>{msg.isRead ? "• Đã xem" : "• Đã gửi"}</span>}
                            {!isMine && !msg.isDeleted && (
                              <button
                                type="button"
                                className="btn btn-link btn-sm p-0 text-danger text-decoration-none"
                                style={{ fontSize: "11px" }}
                                onClick={() =>
                                  setReportModal({ open: true, msg, reason: "" })
                                }
                              >
                                Báo cáo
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
                  {isBlockedByMe || hasBlockedMe ? (
                    <div className="alert alert-warning py-2 small mb-0">
                      {isBlockedByMe
                        ? "Bạn đang chặn người dùng này."
                        : "Người nhận hiện không tiếp nhận tin nhắn từ bạn."}
                    </div>
                  ) : (
                    <div className="input-group">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Nhập tin nhắn..."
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
              </>
            )}
          </div>
        </div>
      </div>

      <Modal
        title="Báo cáo tin nhắn vi phạm"
        open={reportModal.open}
        onCancel={() => setReportModal({ open: false, msg: null, reason: "" })}
        onOk={handleReportMessage}
        okText="Gửi báo cáo"
        cancelText="Hủy"
        okButtonProps={{ danger: true }}
      >
        <p className="small text-muted">Nội dung: "{reportModal.msg?.content}"</p>
        <input
          type="text"
          className="form-control"
          placeholder="Nhập lý do báo cáo..."
          value={reportModal.reason}
          onChange={(e) =>
            setReportModal((prev) => ({ ...prev, reason: e.target.value }))
          }
        />
      </Modal>
    </Layout>
  );
}

export default ChatPage;
