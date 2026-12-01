import React from "react";
import TutorLogo, { FACEBOOK_FANPAGE_URL } from "./TutorLogo";

function AuthShell({ children }) {
  const highlights = [
    {
      icon: "ri-price-tag-3-line",
      title: "Gợi ý gia sư chuẩn xác theo Tag",
      desc: "Phân tích khảo sát nhu cầu học tập và xếp hạng gia sư phù hợp nhất.",
    },
    {
      icon: "ri-volume-up-line",
      title: "Nghe thử giọng nói & hồ sơ xác minh",
      desc: "Nghe trực tiếp giọng giảng thử, xem bằng cấp được kiểm duyệt.",
    },
    {
      icon: "ri-calendar-check-line",
      title: "Đặt lịch linh hoạt, chống trùng giờ",
      desc: "Quản lý lịch rảnh theo tuần, nhắc lịch tự động và hỗ trợ đổi lịch.",
    },
    {
      icon: "ri-chat-3-line",
      title: "Chat trực tiếp & Thi cuối khóa",
      desc: "Trao đổi realtime, thi đánh giá năng lực và chính sách học lại 50%.",
    },
  ];

  return (
    <div
      className="min-vh-100 d-flex align-items-stretch"
      style={{ backgroundColor: "#f1f5f9" }}
    >
      <div className="container-fluid p-0">
        <div className="row g-0 min-vh-100">
          <div
            className="col-lg-6 d-none d-lg-flex flex-column justify-content-between p-5 text-white"
            style={{
              background:
                "linear-gradient(145deg, #091936 0%, #0f2957 48%, #1d4ed8 100%)",
            }}
          >
            <div>
              <TutorLogo light size="lg" />
              <div className="mt-4">
                <span
                  className="badge rounded-pill px-3 py-2 mb-3"
                  style={{ background: "rgba(255,255,255,0.16)", fontSize: "12px" }}
                >
                  Kết nối tri thức – Đồng hành cùng thành công
                </span>
                <h1 className="display-6 fw-bold mb-3" style={{ lineHeight: 1.2 }}>
                  Học 1:1 hiệu quả cùng đội ngũ Gia sư đã được kiểm duyệt
                </h1>
                <p className="text-white-50 mb-4" style={{ maxWidth: "520px" }}>
                  TutorBooking giúp sinh viên tìm đúng gia sư theo môn học, giọng nói, lịch
                  rảnh và mục tiêu học tập chỉ trong vài phút.
                </p>
              </div>

              <div className="my-3">
                <svg
                  viewBox="0 0 420 140"
                  width="100%"
                  style={{ maxWidth: "400px" }}
                  aria-label="Minh họa Sinh viên và Gia sư"
                >
                  <rect
                    x="10"
                    y="12"
                    width="400"
                    height="116"
                    rx="18"
                    fill="rgba(255,255,255,0.08)"
                    stroke="rgba(255,255,255,0.18)"
                  />
                  <circle cx="88" cy="58" r="24" fill="#93c5fd" />
                  <path
                    d="M52 114 C52 88, 124 88, 124 114"
                    fill="#3b82f6"
                  />
                  <circle cx="332" cy="58" r="24" fill="#fde68a" />
                  <path
                    d="M296 114 C296 88, 368 88, 368 114"
                    fill="#10b981"
                  />
                  <rect
                    x="150"
                    y="38"
                    width="120"
                    height="62"
                    rx="12"
                    fill="rgba(255,255,255,0.15)"
                  />
                  <line
                    x1="168"
                    y1="58"
                    x2="252"
                    y2="58"
                    stroke="#ffffff"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <line
                    x1="168"
                    y1="74"
                    x2="232"
                    y2="74"
                    stroke="#bfdbfe"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <text
                    x="88"
                    y="124"
                    textAnchor="middle"
                    fill="#e2e8f0"
                    fontSize="11"
                  >
                    Sinh viên
                  </text>
                  <text
                    x="332"
                    y="124"
                    textAnchor="middle"
                    fill="#e2e8f0"
                    fontSize="11"
                  >
                    Gia sư 1:1
                  </text>
                </svg>
              </div>

              <div className="row g-3 mt-1">
                {highlights.map((item) => (
                  <div className="col-6" key={item.title}>
                    <div
                      className="p-3 rounded-3 h-100"
                      style={{
                        background: "rgba(255,255,255,0.09)",
                        border: "1px solid rgba(255,255,255,0.12)",
                      }}
                    >
                      <i className={`${item.icon} fs-5 text-info d-block mb-1`} />
                      <div className="fw-semibold small">{item.title}</div>
                      <div
                        className="text-white-50 mt-1"
                        style={{ fontSize: "12px", lineHeight: 1.4 }}
                      >
                        {item.desc}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="d-flex justify-content-between align-items-center pt-4 border-top border-white border-opacity-10 small">
              <span className="text-white-50">
                © {new Date().getFullYear()} TutorBooking Platform
              </span>
              <a
                href={FACEBOOK_FANPAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-outline-light d-inline-flex align-items-center gap-1"
              >
                <i className="ri-facebook-circle-fill" />
                <span>Fanpage Facebook chính thức</span>
              </a>
            </div>
          </div>

          <div className="col-12 col-lg-6 d-flex flex-column justify-content-center align-items-center p-4 p-sm-5 bg-white">
            <div className="w-100 d-lg-none mb-4 d-flex justify-content-between align-items-center">
              <TutorLogo />
              <a
                href={FACEBOOK_FANPAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-outline-primary"
                aria-label="Fanpage Facebook"
              >
                <i className="ri-facebook-circle-fill" />
              </a>
            </div>
            <div style={{ width: "100%", maxWidth: "460px" }}>{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthShell;
