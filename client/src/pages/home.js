import React, { useEffect, useState } from "react";
import { Tag } from "antd";
import { Link, Navigate, useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
import { apiRequest } from "../utils/api";
import {
  hinhThucDayTiengViet,
  mauTrangThaiLichHen,
  trangThaiTiengViet,
} from "../utils/vi";

function Home() {
  const { user } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [weeklyTop, setWeeklyTop] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user || user.role !== "student") {
      setIsLoading(false);
      return;
    }

    let active = true;
    async function loadDashboard() {
      setIsLoading(true);
      try {
        const [res, topRes] = await Promise.all([
          apiRequest("/api/v1/user/student/dashboard"),
          apiRequest("/api/v1/rankings/weekly-snapshots"),
        ]);
        if (!active) return;
        if (res.success && res.data) {
          setDashboard(res.data);
        } else {
          toast.error(res.message || "Không thể tải bảng điều khiển");
        }
        if (topRes.success && Array.isArray(topRes.data) && topRes.data[0]) {
          setWeeklyTop(topRes.data[0]);
        }
      } catch (error) {
        if (active) toast.error("Lỗi kết nối khi tải trang chủ");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [user]);

  if (user?.role === "admin") {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (user?.role === "teacher") {
    return <Navigate to="/teacher/dashboard" replace />;
  }

  const summary = dashboard?.summary || {};
  const recommendedTeachers = dashboard?.recommendedTeachers || [];
  const upcomingAppointments = dashboard?.upcomingAppointments || [];
  const recentActivities = dashboard?.recentActivities || [];
  const student = dashboard?.student || user || {};

  const statCards = [
    {
      title: "Tổng số lịch hẹn",
      value: summary.total ?? 0,
      icon: "ri-calendar-todo-line",
      bg: "#dbeafe",
      color: "#1d4ed8",
    },
    {
      title: "Lịch hẹn sắp tới",
      value: summary.upcoming ?? 0,
      icon: "ri-calendar-event-line",
      bg: "#e0f2fe",
      color: "#0369a1",
    },
    {
      title: "Đang chờ xác nhận",
      value: summary.pending ?? 0,
      icon: "ri-time-line",
      bg: "#fef3c7",
      color: "#b45309",
    },
    {
      title: "Buổi học hoàn thành",
      value: summary.completed ?? 0,
      icon: "ri-award-line",
      bg: "#dcfce7",
      color: "#15803d",
    },
  ];

  return (
    <Layout title="Trang chủ Sinh viên">
      {isLoading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="text-muted mt-2">Đang tải không gian học tập...</p>
        </div>
      ) : (
        <div className="container-fluid px-0">
          <div className="hero-banner mb-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <div className="small text-white-50 mb-1">Chào mừng trở lại</div>
              <h2 className="h4 fw-bold mb-2">Xin chào, {student?.name}</h2>
              <p className="mb-0 text-white-50" style={{ maxWidth: "600px" }}>
                {dashboard?.hasSurvey
                  ? "Hệ thống đã phân tích nhu cầu học tập của bạn và xếp hạng những gia sư phù hợp nhất."
                  : "Hãy làm khảo sát nhu cầu học tập ngắn để hệ thống tự động gợi ý gia sư phù hợp nhất cho bạn."}
              </p>
              {(student?.learningTags || []).length > 0 && (
                <div className="d-flex flex-wrap gap-1 mt-3">
                  {student.learningTags.map((tag) => (
                    <span
                      key={tag}
                      className="badge rounded-pill"
                      style={{ background: "rgba(255,255,255,0.2)", color: "#fff" }}
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-light fw-semibold"
                onClick={() => navigate("/book-appointment")}
              >
                <i className="ri-search-eye-line me-1" />
                Tìm gia sư
              </button>
              <button
                type="button"
                className="btn btn-outline-light fw-semibold"
                onClick={() => navigate("/survey")}
              >
                <i className="ri-compass-3-line me-1" />
                {dashboard?.hasSurvey ? "Cập nhật khảo sát" : "Đặt lịch học theo nhu cầu"}
              </button>
            </div>
          </div>

          <div className="row g-3 mb-4">
            {statCards.map((card) => (
              <div className="col-6 col-lg-3" key={card.title}>
                <div className="stat-card d-flex align-items-center justify-content-between">
                  <div>
                    <div className="text-muted small fw-medium">{card.title}</div>
                    <div className="h3 fw-bold mb-0 mt-1 text-dark">{card.value}</div>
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

          <div className="panel-card mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h5 className="fw-bold mb-0">Gia sư được đề xuất cho bạn</h5>
                <small className="text-muted">
                  Xếp hạng tự động theo Tag nhu cầu, hình thức học, lịch rảnh và đánh giá
                </small>
              </div>
              <Link to="/book-appointment" className="btn btn-sm btn-outline-primary">
                Xem tất cả gia sư
              </Link>
            </div>

            {recommendedTeachers.length === 0 ? (
              <p className="text-muted mb-0">Hiện chưa có gia sư khả dụng trên hệ thống.</p>
            ) : (
              <div className="row g-3">
                {recommendedTeachers.map((tc) => (
                  <div className="col-12 col-sm-6 col-xl-3" key={tc.id}>
                    <div className="tutor-card">
                      <div>
                        <div className="d-flex justify-content-between align-items-start mb-2">
                          <img
                            src={tc.avatar || "/assets/teacherDP.png"}
                            alt={tc.name}
                            style={{
                              width: 52,
                              height: 52,
                              borderRadius: "50%",
                              objectFit: "cover",
                              border: "2px solid #e2e8f0",
                            }}
                          />
                          <span className="match-pill">
                            <i className="ri-sparkling-line" />
                            Phù hợp {tc.matchScore}%
                          </span>
                        </div>
                        <h6 className="fw-bold mb-1">{tc.name}</h6>
                        <div className="small text-muted mb-2">
                          {tc.speciality || "Gia sư tư vấn học tập"}
                        </div>
                        <div className="small text-dark mb-2">
                          <i className="ri-star-fill text-warning me-1" />
                          {tc.ratingAverage ? tc.ratingAverage.toFixed(1) : "Chưa có"} (
                          {tc.ratingCount || 0} đánh giá)
                        </div>
                        <div className="small text-muted mb-2">
                          {tc.hourlyRate > 0
                            ? `${Number(tc.hourlyRate).toLocaleString("vi-VN")} đ/tiết`
                            : "Học phí: Thỏa thuận"}{" "}
                          • {hinhThucDayTiengViet(tc.teachingMode)}
                        </div>
                        <div className="d-flex flex-wrap gap-1 mb-3">
                          {(tc.tags || []).slice(0, 3).map((tag) => (
                            <Tag color="blue" key={tag}>
                              {tag}
                            </Tag>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary btn-sm w-100"
                        onClick={() => navigate(`/teacher/book-appointment/${tc.id}`)}
                      >
                        Xem hồ sơ & Đặt lịch
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="row g-3">
            <div className="col-12 col-lg-6">
              <div className="panel-card h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h5 className="fw-bold mb-0">Lịch học sắp tới</h5>
                  <Link to="/user-appointments" className="small text-decoration-none">
                    Quản lý lịch hẹn
                  </Link>
                </div>

                {upcomingAppointments.length === 0 ? (
                  <div className="text-center py-4">
                    <p className="text-muted mb-3">Bạn chưa có lịch học sắp tới nào.</p>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => navigate("/book-appointment")}
                    >
                      Đặt lịch học ngay
                    </button>
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {upcomingAppointments.map((item) => (
                      <div
                        key={item._id}
                        className="p-3 rounded border d-flex justify-content-between align-items-center gap-2"
                      >
                        <div>
                          <div className="fw-semibold">
                            {item.teacherID?.name || "Giảng viên"}
                          </div>
                          <div className="small text-muted">
                            {item.subject || item.teacherID?.speciality || "Buổi học 1:1"} •{" "}
                            {dayjs(item.scheduleDateTime).format("DD/MM/YYYY HH:mm")}
                          </div>
                        </div>
                        <span className={`badge bg-${mauTrangThaiLichHen(item.status)}`}>
                          {trangThaiTiengViet(item.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="panel-card h-100">
                <h5 className="fw-bold mb-3">Hoạt động gần đây</h5>
                {weeklyTop && (
                  <div className="alert alert-primary d-flex justify-content-between align-items-center py-2 mb-3 small">
                    <div>
                      <strong>🏆 Top Gia sư {weeklyTop.weekLabel}:</strong>{" "}
                      {(weeklyTop.topTutors || []).map((t) => `#${t.rank} ${t.teacherName}`).join(" • ")}
                    </div>
                    <Link to="/top-tutors" className="btn btn-sm btn-primary flex-shrink-0 ms-2">
                      Xem BXH
                    </Link>
                  </div>
                )}
                {recentActivities.length === 0 ? (
                  <p className="text-muted mb-0">Chưa có hoạt động đặt lịch nào.</p>
                ) : (
                  <div className="list-group list-group-flush">
                    {recentActivities.map((act) => (
                      <div
                        key={act.id}
                        className="list-group-item px-0 d-flex justify-content-between align-items-center gap-2"
                      >
                        <div>
                          <div className="fw-medium">
                            {act.subject} — {act.teacherName}
                          </div>
                          <small className="text-muted">
                            Thời gian hẹn: {dayjs(act.scheduleDateTime).format("DD/MM/YYYY HH:mm")}
                          </small>
                        </div>
                        <span className={`badge bg-${mauTrangThaiLichHen(act.status)}`}>
                          {trangThaiTiengViet(act.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

export { Home };
