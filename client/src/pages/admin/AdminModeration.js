import React, { useEffect, useState } from "react";
import { Modal, Tabs, Tag } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";

export default function AdminModeration() {
  const [loading, setLoading] = useState(true);
  const [badWords, setBadWords] = useState([]);
  const [messages, setMessages] = useState([]);
  const [violations, setViolations] = useState([]);
  const [restrictions, setRestrictions] = useState([]);
  const [newWord, setNewWord] = useState({ word: "", severity: "medium", category: "chung" });
  const [modModal, setModModal] = useState(null);
  const [modForm, setModForm] = useState({ action: "warn", durationHours: 24, reason: "" });

  const loadData = async () => {
    setLoading(true);
    try {
      const [bwRes, modRes] = await Promise.all([
        apiRequest("/api/v1/admin/bad-words"),
        apiRequest("/api/v1/admin/chat-moderation"),
      ]);
      if (bwRes.success) setBadWords(bwRes.data || []);
      if (modRes.success && modRes.data) {
        setMessages(modRes.data.flaggedMessages || []);
        setViolations(modRes.data.violations || []);
        setRestrictions(modRes.data.restrictions || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddBadWord = async (e) => {
    e.preventDefault();
    if (!newWord.word.trim()) return;
    const res = await apiRequest("/api/v1/admin/bad-words", {
      method: "POST",
      body: JSON.stringify(newWord),
    });
    if (res.success) {
      toast.success("Đã thêm từ cấm");
      setNewWord({ word: "", severity: "medium", category: "chung" });
      loadData();
    } else {
      toast.error(res.message);
    }
  };

  const handleDeleteBadWord = async (id) => {
    const res = await apiRequest(`/api/v1/admin/bad-words/${id}`, { method: "DELETE" });
    if (res.success) {
      toast.success("Đã xóa từ cấm");
      loadData();
    } else {
      toast.error(res.message);
    }
  };

  const handleDeleteMessage = async (id) => {
    const res = await apiRequest(`/api/v1/admin/chat-moderation/messages/${id}`, {
      method: "DELETE",
    });
    if (res.success) {
      toast.success("Đã gỡ tin nhắn vi phạm");
      loadData();
    } else {
      toast.error(res.message);
    }
  };

  const handleModerateUser = async () => {
    if (!modModal) return;
    const res = await apiRequest("/api/v1/admin/chat-moderation/users", {
      method: "POST",
      body: JSON.stringify({
        userId: modModal.userId,
        userRole: modModal.userRole,
        action: modForm.action,
        durationHours: Number(modForm.durationHours || 24),
        reason: modForm.reason,
      }),
    });
    if (res.success) {
      toast.success(res.message);
      setModModal(null);
      loadData();
    } else {
      toast.error(res.message);
    }
  };

  return (
    <Layout title="Kiểm duyệt Chat & Bộ lọc từ cấm">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <div className="panel-card">
          <Tabs
            items={[
              {
                key: "messages",
                label: `Tin nhắn bị gắn cờ / báo cáo (${messages.length})`,
                children: (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle small">
                      <thead className="table-light">
                        <tr>
                          <th>Người gửi</th>
                          <th>Phạm vi</th>
                          <th>Nội dung đã lọc</th>
                          <th>Bản gốc</th>
                          <th>Thời gian</th>
                          <th className="text-end">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {messages.map((m) => (
                          <tr key={m._id}>
                            <td>
                              <strong>{m.senderName}</strong> ({m.senderRole})
                            </td>
                            <td>{m.scope}</td>
                            <td>{m.content}</td>
                            <td className="text-danger">{m.rawContent || "—"}</td>
                            <td>{dayjs(m.createdAt).format("DD/MM HH:mm")}</td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-warning"
                                  onClick={() => {
                                    setModModal({ userId: m.senderId, userRole: m.senderRole, name: m.senderName });
                                    setModForm({ action: "mute_chat", durationHours: 24, reason: "Vi phạm ngôn từ chat" });
                                  }}
                                >
                                  Xử lý tài khoản
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger"
                                  onClick={() => handleDeleteMessage(m._id)}
                                >
                                  Gỡ tin nhắn
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ),
              },
              {
                key: "violations",
                label: `Lịch sử vi phạm (${violations.length})`,
                children: (
                  <div className="table-responsive">
                    <table className="table table-sm align-middle small">
                      <thead className="table-light">
                        <tr>
                          <th>Người dùng</th>
                          <th>Từ khóa khớp</th>
                          <th>Nội dung gốc</th>
                          <th>Thời gian</th>
                          <th className="text-end">Xử phạt</th>
                        </tr>
                      </thead>
                      <tbody>
                        {violations.map((v) => (
                          <tr key={v._id}>
                            <td>{v.userName} ({v.userRole})</td>
                            <td>{(v.matchedWords || []).map((w) => <Tag color="red" key={w}>{w}</Tag>)}</td>
                            <td>{v.originalText}</td>
                            <td>{dayjs(v.createdAt).format("DD/MM/YYYY HH:mm")}</td>
                            <td className="text-end">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-dark"
                                onClick={() => {
                                  setModModal({ userId: v.userId, userRole: v.userRole, name: v.userName });
                                  setModForm({ action: "ban_community", durationHours: 48, reason: "Tái phạm từ ngữ cấm" });
                                }}
                              >
                                Khóa / Cảnh cáo
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ),
              },
              {
                key: "restrictions",
                label: `Tài khoản đang hạn chế (${restrictions.length})`,
                children: (
                  <div className="table-responsive">
                    <table className="table table-sm align-middle small">
                      <thead className="table-light">
                        <tr>
                          <th>User ID</th>
                          <th>Vai trò</th>
                          <th>Khóa Chat 1:1</th>
                          <th>Cấm Chat Cộng đồng</th>
                          <th>Lý do</th>
                          <th className="text-end">Gỡ hạn chế</th>
                        </tr>
                      </thead>
                      <tbody>
                        {restrictions.map((r) => (
                          <tr key={r._id}>
                            <td><code>{r.userId}</code></td>
                            <td>{r.userRole}</td>
                            <td>{r.mutedUntil ? dayjs(r.mutedUntil).format("DD/MM HH:mm") : "Không"}</td>
                            <td>{r.bannedCommunityUntil ? dayjs(r.bannedCommunityUntil).format("DD/MM HH:mm") : "Không"}</td>
                            <td>{r.reason || "—"}</td>
                            <td className="text-end">
                              <button
                                type="button"
                                className="btn btn-sm btn-success"
                                onClick={async () => {
                                  await apiRequest("/api/v1/admin/chat-moderation/users", {
                                    method: "POST",
                                    body: JSON.stringify({ userId: r.userId, userRole: r.userRole, action: "unrestrict", reason: "Admin gỡ hạn chế" }),
                                  });
                                  loadData();
                                }}
                              >
                                Gỡ phạt
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ),
              },
              {
                key: "badwords",
                label: `Danh sách từ cấm (${badWords.length})`,
                children: (
                  <div>
                    <form onSubmit={handleAddBadWord} className="row g-2 mb-3 small">
                      <div className="col-md-5">
                        <input
                          className="form-control"
                          placeholder="Thêm từ hoặc cụm từ cấm..."
                          value={newWord.word}
                          onChange={(e) => setNewWord((p) => ({ ...p, word: e.target.value }))}
                        />
                      </div>
                      <div className="col-md-3">
                        <select
                          className="form-select"
                          value={newWord.severity}
                          onChange={(e) => setNewWord((p) => ({ ...p, severity: e.target.value }))}
                        >
                          <option value="low">Mức nhẹ</option>
                          <option value="medium">Mức trung bình</option>
                          <option value="high">Mức nghiêm trọng</option>
                        </select>
                      </div>
                      <div className="col-md-2">
                        <input
                          className="form-control"
                          placeholder="Nhóm"
                          value={newWord.category}
                          onChange={(e) => setNewWord((p) => ({ ...p, category: e.target.value }))}
                        />
                      </div>
                      <div className="col-md-2">
                        <button type="submit" className="btn btn-primary w-100">
                          + Thêm
                        </button>
                      </div>
                    </form>
                    <div className="d-flex flex-wrap gap-2">
                      {badWords.map((bw) => (
                        <Tag
                          key={bw._id}
                          color={bw.severity === "high" ? "red" : "orange"}
                          closable
                          onClose={(e) => {
                            e.preventDefault();
                            handleDeleteBadWord(bw._id);
                          }}
                        >
                          {bw.word} ({bw.severity})
                        </Tag>
                      ))}
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}

      <Modal
        title={`Xử lý tài khoản: ${modModal?.name || ""}`}
        open={Boolean(modModal)}
        onCancel={() => setModModal(null)}
        onOk={handleModerateUser}
        okText="Áp dụng"
        cancelText="Đóng"
      >
        <div className="d-flex flex-column gap-2 small">
          <select
            className="form-select"
            value={modForm.action}
            onChange={(e) => setModForm((p) => ({ ...p, action: e.target.value }))}
          >
            <option value="warn">Cảnh cáo</option>
            <option value="mute_chat">Khóa nhắn tin tạm thời</option>
            <option value="ban_community">Cấm Chat Cộng đồng có thời hạn</option>
            <option value="unrestrict">Gỡ toàn bộ hạn chế</option>
          </select>
          <input
            type="number"
            min={1}
            className="form-control"
            placeholder="Số giờ áp dụng"
            value={modForm.durationHours}
            onChange={(e) => setModForm((p) => ({ ...p, durationHours: e.target.value }))}
          />
          <input
            className="form-control"
            placeholder="Lý do xử phạt"
            value={modForm.reason}
            onChange={(e) => setModForm((p) => ({ ...p, reason: e.target.value }))}
          />
        </div>
      </Modal>
    </Layout>
  );
}
