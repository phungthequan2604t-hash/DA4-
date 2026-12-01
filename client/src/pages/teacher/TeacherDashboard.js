import React, { useEffect, useState } from "react";
import { Modal, Rate, Tag } from "antd";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import {
  hinhThucDayTiengViet,
  mauTrangThaiDuyet,
  mauTrangThaiLichHen,
  trangThaiDuyetTiengViet,
  trangThaiTiengViet,
} from "../../utils/vi";

function TeacherDashboard() {
  const [data, setData] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [replying, setReplying] = useState(false);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const [dashRes, revRes] = await Promise.all([
        apiRequest("/api/v1/teacher/dashboard"),
        apiRequest("/api/v1/teacher/reviews"),
      ]);
      if (dashRes.success) {
        setData(dashRes.data);
      } else {
        toast.error(dashRes.message || "Không thể tải bảng điều khiển");
      }
      if (revRes.success) {
        setReviews(revRes.data || []);
      }
    } catch (error) {
      toast.error("Lỗi khi tải dữ liệu giảng viên");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleReplySubmit = async () => {
    if (!replyTarget || !replyText.trim()) {
      toast.error("Vui lòng nhập nội dung phản hồi");
      return;
    }
    setReplying(true);
    try {
      const res = await apiRequest(`/api/v1/teacher/reviews/${replyTarget._id}/reply`, {
        method: "POST",
        body: JSON.stringify({ reply: replyText.trim() }),
      });
      if (res.success) {
        toast.success(res.message || "Đã phản hồi đánh giá");
        setReplyTarget(null);
        setReplyText("");
        fetchDashboard();
      } else {
        toast.error(res.message || "Không thể gửi phản hồi");
      }
    } finally {
      setReplying(false);
    }
  };

  const teacher = data?.teacher || {};
  const summary = data?.summary || {};
  const upcoming = data?.upcomingAppointments || [];
  const history = data?.recentHistory || [];
  const approvalStatus = teacher.approvalStatus || "approved";

  const statCards = [
    { title: "Tổng lịch hẹn", value: summary.total ?? 0, icon: "ri-calendar-line", bg: "#dbeafe", color: "#1d4ed8" },
    { title: "Chờ xác nhận", value: summary.pending ?? 0, icon: "ri-time-line", bg: "#fef3c7", color: "#b45309" },
    { title: "Đã xác nhận", value: summary.accepted ?? 0, icon: "ri-calendar-check-line", bg: "#ccfbf1", color: "#0f766e" },
    { title: "Đã hoàn thành", value: summary.completed ?? 0, icon: "ri-checkbox-circle-line", bg: "#dcfce7", color: "#15803d" },
    { title: "Điểm đánh giá", value: teacher.rating ? `${teacher.rating}/5` : "Chưa có", icon: "ri-star-line", bg: "#fef9c3", color: "#ca8a04" },
  ];

  return (
    <Layout title="Bảng điều khiển Giảng viên / Gia sư">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <div className="container-fluid px-0">
          {approvalStatus !== "approved" && (
            <div
              className={`alert ${
                approvalStatus === "rejected" || approvalStatus === "suspended"
                  ? "alert-danger"
                  : "alert-warning"
              } d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4`}
            >
              <div>
                <strong>Trạng thái hồ sơ: {trangThaiDuyetTiengViet(approvalStatus)}.</strong>{" "}
                {teacher.rejectionReason && `Lý do: ${teacher.rejectionReason}. `}
                {teacher.reviewNote && `Ghi chú: ${teacher.reviewNote}. `}
                Bạn chỉ có thể xuất hiện trong tìm kiếm và nhận lịch khi hồ sơ được Admin phê duyệt.
              </div>
              <div className="d-flex gap-2">
                <Link to="/teacher/onboarding" className="btn btn-sm btn-outline-dark">
                  Quy trình xét duyệt
                </Link>
                <Link to="/teacher/profile" className="btn btn-sm btn-primary">
                  Hoàn thiện hồ sơ
                </Link>
              </div>
            </div>
          )}

          <div className="row g-3 mb-4">
            {statCards.map((card) => (
              <div className="col-6 col-md-4 col-xl" key={card.title}>
                <div className="stat-card d-flex align-items-center justify-content-between">
                  <div>
                    <div className="text-muted small fw-medium">{card.title}</div>
                    <div className="h3 fw-bold mb-0 mt-1">{card.value}</div>
                  </div>
                  <div className="stat-icon" style={{ backgroundColor: card.bg, color: card.color }}>
                    <i className={card.icon} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="row g-3 mb-4">
            <div className="col-12 col-lg-5">
              <div className="panel-card h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h5 className="fw-bold mb-0">Hồ sơ giảng dạy</h5>
                  <Link to="/teacher/profile" className="btn btn-sm btn-outline-primary">
                    Chỉnh sửa
                  </Link>
                </div>

                <div className="d-flex flex-column gap-2 small">
                  <div>
                    <strong>Trạng thái hồ sơ:</strong>{" "}
                    <Tag color={mauTrangThaiDuyet(approvalStatus)}>
                      {trangThaiDuyetTiengViet(approvalStatus)}
                    </Tag>
                  </div>
                  <div>
                    <strong>Chuyên môn:</strong> {teacher.speciality || "Chưa cập nhật"}
                  </div>
                  <div>
                    <strong>Trình độ:</strong> {teacher.degree || "Chưa cập nhật"}
                  </div>
                  <div>
                    <strong>Kinh nghiệm:</strong> {teacher.experience || "Chưa cập nhật"}
                  </div>
                  <div>
                    <strong>Hình thức dạy:</strong> {hinhThucDayTiengViet(teacher.teachingMode)}
                  </div>
                  <div>
                    <strong>Môn học:</strong>{" "}
                    {(teacher.subjects || []).length > 0 ? teacher.subjects.join(", ") : "Chưa cập nhật"}
                  </div>
                  <div>
                    <strong>Giọng nói / Ghi âm:</strong>{" "}
                    {teacher.voiceIntroUrl ? "Đã tải đoạn giới thiệu" : "Chưa tải đoạn giới thiệu"}
                  </div>
                  <div>
                    <strong>Khung giờ rảnh:</strong> {(teacher.availability || []).length} khung giờ
                  </div>
                  <div className="mt-1">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <strong>Tag đang gắn:</strong>
                      <Link to="/teacher/tags" className="small text-decoration-none">
                        Quản lý Tag
                      </Link>
                    </div>
                    <div className="d-flex flex-wrap gap-1">
                      {(teacher.tags || []).length > 0 ? (
                        teacher.tags.map((tag) => (
                          <Tag color="cyan" key={tag}>
                            {tag}
                          </Tag>
                        ))
                      ) : (
                        <span className="text-muted">Chưa gắn Tag nào</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-7">
              <div className="panel-card h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h5 className="fw-bold mb-0">Lịch hẹn sắp tới & cần xử lý</h5>
                  <Link to="/teacher/appointments" className="btn btn-sm btn-primary">
                    Xem tất cả
                  </Link>
                </div>

                {upcoming.length === 0 ? (
                  <p className="text-muted mb-0">Hiện chưa có lịch hẹn sắp tới.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm align-middle">
                      <thead>
                        <tr>
                          <th>Sinh viên</th>
                          <th>Thời gian</th>
                          <th>Môn học</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {upcoming.map((item) => (
                          <tr key={item._id}>
                            <td>
                              <div className="fw-semibold">{item.studentID?.name || "Sinh viên"}</div>
                              <small className="text-muted">{item.studentID?.email}</small>
                            </td>
                            <td>{dayjs(item.scheduleDateTime).format("DD/MM/YYYY HH:mm")}</td>
                            <td>{item.subject || "—"}</td>
                            <td>
                              <span className={`badge bg-${mauTrangThaiLichHen(item.status)}`}>
                                {trangThaiTiengViet(item.status)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="row g-3">
            <div className="col-12 col-lg-6">
              <div className="panel-card h-100">
                <h5 className="fw-bold mb-3">Đánh giá từ sinh viên ({reviews.length})</h5>
                {reviews.length === 0 ? (
                  <p className="text-muted mb-0">Chưa có đánh giá nào từ sinh viên.</p>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {reviews.slice(0, 6).map((rev) => (
                      <div key={rev._id} className="border rounded p-3">
                        <div className="d-flex justify-content-between align-items-start">
                          <div>
                            <div className="fw-semibold">{rev.studentID?.name || "Sinh viên"}</div>
                            <Rate disabled value={rev.rating} style={{ fontSize: 14 }} />
                          </div>
                          <small className="text-muted">
                            {dayjs(rev.createdAt).format("DD/MM/YYYY")}
                          </small>
                        </div>
                        {rev.comment && <p className="small mt-2 mb-2">{rev.comment}</p>}
                        {rev.teacherReply ? (
                          <div className="bg-light rounded p-2 small">
                            <strong>Phản hồi của bạn:</strong> {rev.teacherReply}
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => {
                              setReplyTarget(rev);
                              setReplyText("");
                            }}
                          >
                            Phản hồi đánh giá
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="panel-card h-100">
                <h5 className="fw-bold mb-3">Lịch sử lịch hẹn gần đây</h5>
                {history.length === 0 ? (
                  <p className="text-muted mb-0">Chưa có lịch sử lịch hẹn.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle">
                      <thead className="table-light">
                        <tr>
                          <th>Sinh viên</th>
                          <th>Thời gian hẹn</th>
                          <th>Ghi chú</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map((item) => (
                          <tr key={item._id}>
                            <td>{item.studentID?.name || "Không rõ"}</td>
                            <td>{dayjs(item.scheduleDateTime).format("DD/MM/YYYY HH:mm")}</td>
                            <td>{item.note || "—"}</td>
                            <td>
                              <span className={`badge bg-${mauTrangThaiLichHen(item.status)}`}>
                                {trangThaiTiengViet(item.status)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal
        title="Phản hồi đánh giá của sinh viên"
        open={Boolean(replyTarget)}
        onCancel={() => setReplyTarget(null)}
        onOk={handleReplySubmit}
        confirmLoading={replying}
        okText="Gửi phản hồi"
        cancelText="Hủy"
      >
        <p className="small text-muted mb-2">
          Sinh viên: <strong>{replyTarget?.studentID?.name}</strong> — &ldquo;{replyTarget?.comment}&rdquo;
        </p>
        <textarea
          className="form-control"
          rows={3}
          placeholder="Cảm ơn bạn đã tham gia buổi học..."
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
        />
      </Modal>
    </Layout>
  );
}

export default TeacherDashboard;
