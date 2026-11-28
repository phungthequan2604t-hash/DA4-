import React, { useEffect, useState } from "react";
import { Tag } from "antd";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import {
  hinhThucDayTiengViet,
  mauTrangThaiLichHen,
  trangThaiDuyetTiengViet,
  trangThaiTiengViet,
} from "../../utils/vi";

function TeacherDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/api/v1/teacher/dashboard");
      if (res.success) {
        setData(res.data);
      } else {
        toast.error(res.message || "Không thể tải bảng điều khiển");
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

  const teacher = data?.teacher || {};
  const summary = data?.summary || {};
  const upcoming = data?.upcomingAppointments || [];
  const history = data?.recentHistory || [];

  const statCards = [
    { title: "Tổng lịch hẹn", value: summary.total ?? 0, icon: "ri-calendar-line", bg: "#dbeafe", color: "#1d4ed8" },
    { title: "Chờ xác nhận", value: summary.pending ?? 0, icon: "ri-time-line", bg: "#fef3c7", color: "#b45309" },
    { title: "Đã xác nhận", value: summary.accepted ?? 0, icon: "ri-calendar-check-line", bg: "#ccfbf1", color: "#0f766e" },
    { title: "Đã hoàn thành", value: summary.completed ?? 0, icon: "ri-checkbox-circle-line", bg: "#dcfce7", color: "#15803d" },
    { title: "Từ chối / Đã hủy", value: (summary.rejected ?? 0) + (summary.cancelled ?? 0), icon: "ri-close-circle-line", bg: "#fee2e2", color: "#b91c1c" },
  ];

  return (
    <Layout title="Bảng điều khiển Giảng viên / Gia sư">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <div className="container-fluid px-0">
          {teacher.approvalStatus === "rejected" && (
            <div className="alert alert-danger d-flex align-items-center justify-content-between mb-4">
              <div>
                <strong>Hồ sơ gia sư đang bị từ chối.</strong>{" "}
                {teacher.rejectionReason
                  ? `Lý do: ${teacher.rejectionReason}`
                  : "Vui lòng cập nhật lại hồ sơ để quản trị viên xem xét."}
              </div>
              <Link to="/teacher/profile" className="btn btn-sm btn-danger">
                Cập nhật hồ sơ
              </Link>
            </div>
          )}

          {teacher.approvalStatus === "pending" && (
            <div className="alert alert-warning mb-4">
              Hồ sơ của bạn đang chờ quản trị viên duyệt. Bạn vẫn có thể hoàn thiện hồ sơ và lịch rảnh.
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
                  <div
                    className="stat-icon"
                    style={{ backgroundColor: card.bg, color: card.color }}
                  >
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
                    <Tag
                      color={
                        teacher.approvalStatus === "approved"
                          ? "green"
                          : teacher.approvalStatus === "rejected"
                          ? "red"
                          : "gold"
                      }
                    >
                      {trangThaiDuyetTiengViet(teacher.approvalStatus || "approved")}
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
                    <strong>Hình thức dạy:</strong>{" "}
                    {hinhThucDayTiengViet(teacher.teachingMode)}
                  </div>
                  <div>
                    <strong>Môn học:</strong>{" "}
                    {(teacher.subjects || []).length > 0
                      ? teacher.subjects.join(", ")
                      : "Chưa cập nhật"}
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
                              <div className="fw-semibold">
                                {item.studentID?.name || "Sinh viên"}
                              </div>
                              <small className="text-muted">{item.studentID?.email}</small>
                            </td>
                            <td>
                              {dayjs(item.scheduleDateTime).format("DD/MM/YYYY HH:mm")}
                            </td>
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

          <div className="panel-card">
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
      )}
    </Layout>
  );
}

export default TeacherDashboard;
