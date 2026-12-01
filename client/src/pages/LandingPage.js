import React from "react";
import { Link, Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import TutorLogo, { FACEBOOK_FANPAGE_URL, getBrandHomeTarget } from "../components/TutorLogo";

function LandingPage() {
  const token = localStorage.getItem("token");
  const { user } = useSelector((state) => state.user);

  if (token) {
    return <Navigate to={getBrandHomeTarget(user)} replace />;
  }

  const features = [
    {
      icon: "ri-compass-3-line",
      title: "Gợi ý Gia sư theo Tag thông minh",
      desc: "Khảo sát nhu cầu học tập 5 bước, phân tích thành Tag và chấm điểm mức độ phù hợp từ 0–100.",
    },
    {
      icon: "ri-shield-check-line",
      title: "Kiểm duyệt Gia sư 6 bước",
      desc: "Mọi gia sư đều xác thực email, nộp bằng cấp/chứng chỉ và ghi âm giọng nói trước khi giảng dạy.",
    },
    {
      icon: "ri-chat-smile-3-line",
      title: "Chat Realtime & Cộng đồng học tập",
      desc: "Nhắn tin trực tiếp, trao đổi hỏi đáp cộng đồng với bộ lọc từ ngữ chuẩn mực và nhắc lịch tự động.",
    },
    {
      icon: "ri-award-line",
      title: "Thi cuối khóa & Chính sách học lại 50%",
      desc: "Kiểm tra năng lực cuối khóa chấm điểm tự động và hỗ trợ học lại 15 ngày giảm 50% học phí.",
    },
  ];

  return (
    <div className="min-vh-100 d-flex flex-column" style={{ background: "#f8fafc" }}>
      <header className="bg-white border-bottom sticky-top">
        <div className="container py-3 d-flex justify-content-between align-items-center gap-3">
          <TutorLogo />
          <div className="d-flex align-items-center gap-2">
            <a
              href={FACEBOOK_FANPAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline-primary btn-sm d-none d-sm-inline-flex align-items-center gap-1"
            >
              <i className="ri-facebook-circle-fill" />
              <span>Fanpage</span>
            </a>
            <Link to="/login" className="btn btn-outline-primary">
              Đăng nhập
            </Link>
            <Link to="/register" className="btn btn-primary fw-semibold">
              Đăng ký ngay
            </Link>
          </div>
        </div>
      </header>

      <section
        className="py-5 text-white"
        style={{
          background: "linear-gradient(135deg, #091936 0%, #0f2957 55%, #1d4ed8 100%)",
        }}
      >
        <div className="container py-4">
          <div className="row align-items-center g-4">
            <div className="col-lg-7">
              <span
                className="badge rounded-pill px-3 py-2 mb-3"
                style={{ background: "rgba(255,255,255,0.16)" }}
              >
                Kết nối tri thức – Đồng hành cùng thành công
              </span>
              <h1 className="display-5 fw-bold mb-3">
                Nền tảng Đặt lịch Gia sư & Tư vấn học tập 1:1 chuyên nghiệp
              </h1>
              <p className="lead text-white-50 mb-4">
                Tìm kiếm gia sư phù hợp theo chuyên môn, giọng nói, học phí và lịch rảnh.
                Học tập chủ động, minh bạch và hiệu quả cao.
              </p>
              <div className="d-flex flex-wrap gap-3">
                <Link to="/register" className="btn btn-light btn-lg fw-bold px-4">
                  Bắt đầu miễn phí
                </Link>
                <Link to="/login" className="btn btn-outline-light btn-lg px-4">
                  Đăng nhập hệ thống
                </Link>
                <Link to="/top-tutors" className="btn btn-warning btn-lg fw-semibold px-4">
                  Bảng xếp hạng Top Gia sư
                </Link>
              </div>
            </div>
            <div className="col-lg-5 text-center">
              <div
                className="p-4 rounded-4 text-start"
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "1px solid rgba(255,255,255,0.18)",
                }}
              >
                <div className="fw-bold fs-5 mb-3">Dành cho cả 3 đối tượng</div>
                <div className="d-flex flex-column gap-3 small">
                  <div className="d-flex gap-2">
                    <i className="ri-graduation-cap-line text-info fs-5" />
                    <div>
                      <strong>Sinh viên:</strong> Khảo sát tạo Tag, nghe thử giọng nói gia sư,
                      đặt lịch, làm bài thi và đánh giá 5 tiêu chí.
                    </div>
                  </div>
                  <div className="d-flex gap-2">
                    <i className="ri-user-star-line text-warning fs-5" />
                    <div>
                      <strong>Gia sư:</strong> Xây dựng hồ sơ chuyên môn, upload bằng cấp &
                      ghi âm, quản lý lịch dạy, khóa học và thu nhập.
                    </div>
                  </div>
                  <div className="d-flex gap-2">
                    <i className="ri-shield-user-line text-success fs-5" />
                    <div>
                      <strong>Quản trị viên:</strong> Kiểm duyệt hồ sơ gia sư, kiểm soát
                      từ cấm chat cộng đồng và giám sát hệ thống.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-5 flex-grow-1">
        <div className="container">
          <div className="text-center mb-4">
            <h2 className="h3 fw-bold" style={{ color: "#0b1f3f" }}>
              Tính năng nổi bật của TutorBooking
            </h2>
            <p className="text-muted">
              Thiết kế chuẩn quy trình EdTech với dữ liệu đồng bộ thời gian thực trên MongoDB Atlas
            </p>
          </div>

          <div className="row g-4">
            {features.map((f) => (
              <div className="col-12 col-md-6 col-lg-3" key={f.title}>
                <div className="panel-card h-100">
                  <div
                    className="stat-icon mb-3"
                    style={{ background: "#dbeafe", color: "#1d4ed8" }}
                  >
                    <i className={f.icon} />
                  </div>
                  <h5 className="fw-bold mb-2">{f.title}</h5>
                  <p className="text-muted small mb-0">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-white border-top py-3">
        <div className="container d-flex flex-wrap justify-content-between align-items-center gap-2 small text-muted">
          <span>© {new Date().getFullYear()} TutorBooking — Kết nối tri thức</span>
          <div className="d-flex gap-3">
            <a
              href={FACEBOOK_FANPAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-decoration-none"
            >
              <i className="ri-facebook-circle-fill me-1" />
              Facebook Fanpage
            </a>
            <Link to="/admin/login" className="text-decoration-none text-secondary">
              Cổng Quản trị viên
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
