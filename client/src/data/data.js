const userMenu = [
{name:"Ví Cá & Nạp Cá",path:"/wallet",icon:"ri-wallet-3-line"},
{name:"Diễn đàn",path:"/forum/community",icon:"ri-book-open-line"},
{name:"Khóa học của tôi",path:"/my-courses",icon:"ri-book-open-line"},

  {
    name: "Trang chủ",
    path: "/home",
    icon: "ri-home-4-line",
  },
  {
    name: "Khảo sát nhu cầu",
    path: "/survey",
    icon: "ri-compass-3-line",
  },
  {
    name: "Tìm gia sư & Đặt lịch",
    path: "/book-appointment",
    icon: "ri-search-eye-line",
  },
  {
    name: "Lịch hẹn của tôi",
    path: "/user-appointments",
    icon: "ri-calendar-check-line",
  },
  {
    name: "Hồ sơ cá nhân",
    path: "/profile",
    icon: "ri-user-settings-line",
  },
];

const teacherMenu = [
{name:"Diễn đàn",path:"/forum/community",icon:"ri-book-open-line"},
{name:"Ví thu nhập",path:"/teacher/wallet",icon:"ri-wallet-3-line"},
{name:"Quản lý khóa học",path:"/teacher/courses",icon:"ri-book-open-line"},

  {
    name: "Tổng quan giảng viên",
    path: "/teacher/dashboard",
    icon: "ri-dashboard-3-line",
  },
  {
    name: "Quản lý lịch hẹn",
    path: "/teacher/appointments",
    icon: "ri-calendar-event-line",
  },
  {
    name: "Hồ sơ & Lịch rảnh",
    path: "/teacher/profile",
    icon: "ri-user-settings-line",
  },
  {
    name: "Tag giảng dạy",
    path: "/teacher/tags",
    icon: "ri-price-tag-3-line",
  },
];

const adminMenu = [
{name:"Quản lý nạp Cá",path:"/admin/wallet",icon:"ri-wallet-3-line"},
{name:"Quản lý bài đăng",path:"/forum/community",
icon:"ri-article-line"},
{name:"Quản lý khóa học",path:"/admin/courses",icon:"ri-article-line"},

  {
    name: "Tổng quan hệ thống",
    path: "/admin/dashboard",
    icon: "ri-bar-chart-box-line",
  },
  {
    name: "Quản lý sinh viên",
    path: "/admin/students",
    icon: "ri-graduation-cap-line",
  },
  {
    name: "Quản lý gia sư",
    path: "/admin/teachers",
    icon: "ri-user-star-line",
  },
  {
    name: "Quản lý lịch hẹn",
    path: "/admin/appointments",
    icon: "ri-calendar-todo-line",
  },
  {
    name: "Quản lý Tag & Môn học",
    path: "/admin/tags",
    icon: "ri-price-tag-3-line",
  },
];

export { userMenu, teacherMenu, adminMenu };
