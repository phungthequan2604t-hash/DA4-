import React, { useEffect, useState } from "react";
import { Tag } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";

export default function AdminLogsNotifications() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [broadcast, setBroadcast] = useState({
    targetRole: "all",
    title: "",
    message: "",
  });
  const [sending, setSending] = useState(false);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/api/v1/admin/logs");
      if (res.success) setLogs(res.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcast.title.trim() || !broadcast.message.trim()) {
      toast.error("Vui lòng nhập tiêu đề và nội dung thông báo");
      return;
    }
    setSending(true);
    try {
      const res = await apiRequest("/api/v1/admin/notifications/broadcast", {
        method: "POST",
        body: JSON.stringify(broadcast),
      });
      if (res.success) {
        toast.success(res.message || "Đã gửi thông báo hệ thống");
        setBroadcast({ targetRole: "all", title: "", message: "" });
        loadLogs();
      } else {
        toast.error(res.message);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <Layout title="Nhật ký Quản trị & Gửi thông báo hệ thống">
      <div className="d-flex flex-column gap-4">
        <div className="panel-card">
          <h5 className="fw-bold mb-3">Phát thông báo toàn hệ thống</h5>
          <form onSubmit={handleBroadcast} className="row g-3 small">
            <div className="col-md-4">
              <label className="form-label fw-medium">Đối tượng nhận</label>
              <select
                className="form-select"
                value={broadcast.targetRole}
                onChange={(e) => setBroadcast((p) => ({ ...p, targetRole: e.target.value }))}
              >
                <option value="all">Tất cả Sinh viên & Gia sư</option>
                <option value="student">Chỉ Sinh viên</option>
                <option value="teacher">Chỉ Gia sư</option>
              </select>
            </div>
            <div className="col-md-8">
              <label className="form-label fw-medium">Tiêu đề thông báo *</label>
              <input
                className="form-control"
                placeholder="Thông báo bảo trì / sự kiện mới..."
                value={broadcast.title}
                onChange={(e) => setBroadcast((p) => ({ ...p, title: e.target.value }))}
              />
            </div>
            <div className="col-12">
              <label className="form-label fw-medium">Nội dung chi tiết *</label>
              <textarea
                className="form-control"
                rows={2}
                value={broadcast.message}
                onChange={(e) => setBroadcast((p) => ({ ...p, message: e.target.value }))}
              />
            </div>
            <div className="col-12">
              <button type="submit" disabled={sending} className="btn btn-primary">
                {sending ? "Đang gửi..." : "Gửi thông báo"}
              </button>
            </div>
          </form>
        </div>

        <div className="panel-card">
          <h5 className="fw-bold mb-3">Nhật ký thao tác Quản trị viên ({logs.length})</h5>
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" />
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle small">
                <thead className="table-light">
                  <tr>
                    <th>Thời gian</th>
                    <th>Admin</th>
                    <th>Hành động</th>
                    <th>Đối tượng</th>
                    <th>Mô tả</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log._id}>
                      <td>{dayjs(log.createdAt).format("DD/MM/YYYY HH:mm:ss")}</td>
                      <td>{log.adminEmail || "Admin"}</td>
                      <td><Tag color="blue">{log.action}</Tag></td>
                      <td>{log.targetType}</td>
                      <td>{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
