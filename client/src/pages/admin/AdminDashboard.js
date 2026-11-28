import React, { useEffect, useState } from "react";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import { mauTrangThaiLichHen, trangThaiTiengViet } from "../../utils/vi";

function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/api/v1/admin/dashboard");
      if (res.success) {
        setData(res.data);
      } else {
        toast.error(res.message || "Không thể tải dữ liệu tổng quan");
      }
    } catch (error) {
      toast.error("Lỗi khi tải bảng điều khiển quản trị");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const summary = data?.summary || {};
  const growthChart = data?.growthChart || [];
  const appointmentChart = data?.appointmentStatusChart || [];
  const recentActivities = data?.recentActivities || [];

  const maxGrowth = Math.max(
    1,
    ...growthChart.map((d) => Math.max(d.students, d.teachers, d.appointments))
  );

  const totalUserBase = Math.max(1, (summary.totalStudents || 0) + (summary.totalTeachers || 0));
  const studentPct = Math.round(((summary.totalStudents || 0) / totalUserBase) * 100);
  const teacherPct = 100 - studentPct;

  const statCards = [
    {
      title: "Tổng số sinh viên",
      value: summary.totalStudents ?? 0,
      sub: `${summary.blockedStudents ?? 0} tài khoản bị khóa`,
      icon: "ri-graduation-cap-line",
      bg: "#dbeafe",
      color: "#1d4ed8",
    },
    {
      title: "Tổng số gia sư",
      value: summary.totalTeachers ?? 0,
      sub: `${summary.pendingTeachers ?? 0} chờ duyệt • ${summary.blockedTeachers ?? 0} bị khóa`,
      icon: "ri-user-star-line",
      bg: "#ccfbf1",
      color: "#0f766e",
    },
    {
      title: "Tổng số lịch hẹn",
      value: summary.totalAppointments ?? 0,
      sub: `${summary.acceptedAppointments ?? 0} đã xác nhận`,
      icon: "ri-calendar-todo-line",
      bg: "#ede9fe",
      color: "#6d28d9",
    },
    {
      title: "Lịch hẹn chờ xác nhận",
      value: summary.pendingAppointments ?? 0,
      sub: "Cần gia sư phản hồi",
      icon: "ri-time-line",
      bg: "#fef3c7",
      color: "#b45309",
    },
    {
      title: "Lịch hẹn đã hoàn thành",
      value: summary.completedAppointments ?? 0,
      sub: `${summary.totalTags ?? 0} Tag môn học`,
      icon: "ri-checkbox-circle-line",
      bg: "#dcfce7",
      color: "#15803d",
    },
  ];

  return (
    <Layout title="Bảng điều khiển Quản trị viên">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="mt-2 text-muted">Đang tải dữ liệu tổng quan...</p>
        </div>
      ) : (
        <div className="container-fluid px-0">
          <div className="row g-3 mb-4">
            {statCards.map((card) => (
              <div className="col-12 col-sm-6 col-xl" key={card.title}>
                <div className="stat-card d-flex align-items-start justify-content-between">
                  <div>
                    <div className="text-muted small fw-medium mb-1">{card.title}</div>
                    <div className="h3 fw-bold mb-1 text-dark">{card.value}</div>
                    <div className="text-muted" style={{ fontSize: "12px" }}>
                      {card.sub}
                    </div>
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
            <div className="col-12 col-lg-7">
              <div className="panel-card h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h5 className="fw-bold mb-0">Biểu đồ tăng trưởng 7 ngày gần đây</h5>
                    <small className="text-muted">
                      Sinh viên mới, Gia sư mới và Lịch hẹn phát sinh theo ngày
                    </small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={fetchDashboard}
                  >
                    <i className="ri-refresh-line me-1" />
                    Làm mới
                  </button>
                </div>

                <div className="d-flex gap-3 mb-3 small">
                  <span className="d-inline-flex align-items-center gap-1">
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2,
                        background: "#2563eb",
                        display: "inline-block",
                      }}
                    />
                    Sinh viên
                  </span>
                  <span className="d-inline-flex align-items-center gap-1">
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2,
                        background: "#0d9488",
                        display: "inline-block",
                      }}
                    />
                    Gia sư
                  </span>
                  <span className="d-inline-flex align-items-center gap-1">
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2,
                        background: "#7c3aed",
                        display: "inline-block",
                      }}
                    />
                    Lịch hẹn
                  </span>
                </div>

                <div style={{ overflowX: "auto" }}>
                  <svg viewBox="0 0 560 210" width="100%" height="210">
                    <line x1="30" y1="170" x2="545" y2="170" stroke="#cbd5e1" strokeWidth="1" />
                    {growthChart.map((item, idx) => {
                      const baseX = 45 + idx * 72;
                      const hStudent = Math.round((item.students / maxGrowth) * 130);
                      const hTeacher = Math.round((item.teachers / maxGrowth) * 130);
                      const hApp = Math.round((item.appointments / maxGrowth) * 130);
                      return (
                        <g key={item.date}>
                          <rect
                            x={baseX}
                            y={170 - hStudent}
                            width="13"
                            height={Math.max(hStudent, 2)}
                            rx="3"
                            fill="#2563eb"
                          />
                          <rect
                            x={baseX + 16}
                            y={170 - hTeacher}
                            width="13"
                            height={Math.max(hTeacher, 2)}
                            rx="3"
                            fill="#0d9488"
                          />
                          <rect
                            x={baseX + 32}
                            y={170 - hApp}
                            width="13"
                            height={Math.max(hApp, 2)}
                            rx="3"
                            fill="#7c3aed"
                          />
                          <text
                            x={baseX + 22}
                            y="190"
                            textAnchor="middle"
                            fontSize="11"
                            fill="#475569"
                          >
                            {item.date}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-5">
              <div className="panel-card h-100">
                <h5 className="fw-bold mb-1">Thống kê người dùng & lịch hẹn</h5>
                <small className="text-muted d-block mb-3">
                  Tỷ lệ tài khoản và phân bố trạng thái lịch hẹn
                </small>

                <div className="mb-4">
                  <div className="d-flex justify-content-between small fw-medium mb-1">
                    <span>Sinh viên ({summary.totalStudents ?? 0})</span>
                    <span>Gia sư ({summary.totalTeachers ?? 0})</span>
                  </div>
                  <div className="progress" style={{ height: "14px", borderRadius: "999px" }}>
                    <div
                      className="progress-bar bg-primary"
                      style={{ width: `${studentPct}%` }}
                    >
                      {studentPct}%
                    </div>
                    <div
                      className="progress-bar bg-success"
                      style={{ width: `${teacherPct}%` }}
                    >
                      {teacherPct}%
                    </div>
                  </div>
                </div>

                <div className="d-flex flex-column gap-2">
                  {appointmentChart.map((row) => {
                    const pct = summary.totalAppointments
                      ? Math.round((row.count / summary.totalAppointments) * 100)
                      : 0;
                    return (
                      <div key={row.status}>
                        <div className="d-flex justify-content-between small mb-1">
                          <span className="fw-medium">{row.label}</span>
                          <span className="text-muted">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="progress" style={{ height: "8px" }}>
                          <div
                            className="progress-bar"
                            style={{ width: `${pct}%`, backgroundColor: row.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="panel-card">
            <h5 className="fw-bold mb-3">Hoạt động gần đây</h5>
            {recentActivities.length === 0 ? (
              <p className="text-muted mb-0">Chưa có hoạt động nào được ghi nhận.</p>
            ) : (
              <div className="list-group list-group-flush">
                {recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="list-group-item px-0 d-flex flex-wrap justify-content-between align-items-center gap-2"
                  >
                    <div>
                      <div className="fw-semibold text-dark">{act.title}</div>
                      <div className="small text-muted">{act.detail}</div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {act.type === "appointment" ? (
                        <span className={`badge bg-${mauTrangThaiLichHen(act.status)}`}>
                          {trangThaiTiengViet(act.status)}
                        </span>
                      ) : (
                        <span className="badge bg-light text-dark border">
                          {act.type === "student" ? "Sinh viên" : "Gia sư"}
                        </span>
                      )}
                      <small className="text-muted">
                        {dayjs(act.createdAt).format("DD/MM/YYYY HH:mm")}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}

export default AdminDashboard;
