const userMenu = [
  { name: "Trang chủ", path: "/home", icon: "ri-home-4-line" },
  { name: "Top Gia sư", path: "/top-tutors", icon: "ri-vip-crown-line" },
  { name: "Khảo sát nhu cầu", path: "/survey", icon: "ri-compass-3-line" },
  { name: "Tìm gia sư & Đặt lịch", path: "/book-appointment", icon: "ri-search-eye-line" },
  { name: "Lịch hẹn của tôi", path: "/user-appointments", icon: "ri-calendar-check-line" },
  { name: "Khóa học của tôi", path: "/my-courses", icon: "ri-book-open-line" },
  { name: "Thi & Học lại", path: "/exams", icon: "ri-file-edit-line" },
  { name: "Chat cá nhân", path: "/chat", icon: "ri-chat-3-line" },
  { name: "Chat cộng đồng", path: "/community-chat", icon: "ri-discuss-line" },
  { name: "Diễn đàn", path: "/forum/community", icon: "ri-article-line" },
  { name: "Ví Blockchain", path: "/blockchain-wallet", icon: "ri-bit-coin-line" },
  { name: "Ví Cá & Nạp Cá", path: "/wallet", icon: "ri-wallet-3-line" },
  { name: "Hồ sơ cá nhân", path: "/profile", icon: "ri-user-settings-line" },
];

const teacherMenu = [
  { name: "Tổng quan giảng viên", path: "/teacher/dashboard", icon: "ri-dashboard-3-line" },
  { name: "Top Gia sư", path: "/top-tutors", icon: "ri-vip-crown-line" },
  { name: "Thu nhập & Thưởng", path: "/teacher/earnings", icon: "ri-money-dollar-circle-line" },
  { name: "Xét duyệt hồ sơ", path: "/teacher/onboarding", icon: "ri-shield-check-line" },
  { name: "Hồ sơ & Giọng nói", path: "/teacher/profile", icon: "ri-user-settings-line" },
  { name: "Tag giảng dạy", path: "/teacher/tags", icon: "ri-price-tag-3-line" },
  { name: "Quản lý lịch hẹn", path: "/teacher/appointments", icon: "ri-calendar-event-line" },
  { name: "Quản lý khóa học", path: "/teacher/courses", icon: "ri-book-open-line" },
  { name: "Bài thi & Học lại", path: "/exams", icon: "ri-file-edit-line" },
  { name: "Chat cá nhân", path: "/chat", icon: "ri-chat-3-line" },
  { name: "Chat cộng đồng", path: "/community-chat", icon: "ri-discuss-line" },
  { name: "Diễn đàn", path: "/forum/community", icon: "ri-article-line" },
  { name: "Ví Blockchain", path: "/blockchain-wallet", icon: "ri-bit-coin-line" },
  { name: "Ví thu nhập Cá", path: "/teacher/wallet", icon: "ri-wallet-3-line" },
];

const adminMenu = [
  { name: "Tổng quan hệ thống", path: "/admin/dashboard", icon: "ri-bar-chart-box-line" },
  { name: "Blockchain, Top & Thu nhập", path: "/admin/blockchain", icon: "ri-bit-coin-line" },
  { name: "Top Gia sư", path: "/top-tutors", icon: "ri-vip-crown-line" },
  { name: "Quản lý sinh viên", path: "/admin/students", icon: "ri-graduation-cap-line" },
  { name: "Quản lý gia sư & Duyệt", path: "/admin/teachers", icon: "ri-user-star-line" },
  { name: "Quản lý lịch hẹn", path: "/admin/appointments", icon: "ri-calendar-todo-line" },
  { name: "Quản lý khóa học", path: "/admin/courses", icon: "ri-book-open-line" },
  { name: "Quản lý Tag & Môn học", path: "/admin/tags", icon: "ri-price-tag-3-line" },
  { name: "Kiểm duyệt Chat & Từ cấm", path: "/admin/moderation", icon: "ri-spam-2-line" },
  { name: "Khiếu nại & Đánh giá", path: "/admin/reports", icon: "ri-flag-line" },
  { name: "Nhật ký & Thông báo", path: "/admin/logs", icon: "ri-notification-badge-line" },
  { name: "Chat hỗ trợ", path: "/chat", icon: "ri-chat-3-line" },
  { name: "Chat cộng đồng", path: "/community-chat", icon: "ri-discuss-line" },
  { name: "Quản lý bài đăng", path: "/forum/community", icon: "ri-article-line" },
  { name: "Quản lý nạp Cá", path: "/admin/wallet", icon: "ri-wallet-3-line" },
];

export { userMenu, teacherMenu, adminMenu };
