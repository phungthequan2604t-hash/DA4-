/**
 * seedDemo.js — Dữ liệu DEMO đa dạng, thực tế cho TutorBooking
 * ==============================================================
 * Chạy  : node scripts/seedDemo.js
 *         (hoặc: npm run seed:demo)
 *
 * - 30 Sinh viên demo  (email: sv01@demo.test … sv30@demo.test)
 * - 20 Gia sư demo     (email: gs01@demo.test … gs20@demo.test)
 * - Mật khẩu chung    : Demo@12345
 *
 * An toàn khi chạy lại — không ghi đè, không xóa dữ liệu thật.
 * ⚠️  CHỈ DÙNG TRONG MÔI TRƯỜNG PHÁT TRIỂN
 */

"use strict";

require("dotenv").config();
const bcrypt = require("bcryptjs");
const { connectDB, mongoose } = require("../config/dbConfig");
const Account = require("../models/accountModel");
const Student = require("../models/studentModel");
const Teacher = require("../models/teacherModel");
const Tag     = require("../models/tagModel");

const DEMO_PASSWORD = "Demo@12345";

/* ================================================================== */
/*  HÀM TIỆN ÍCH                                                       */
/* ================================================================== */
function padNum(n) { return String(n).padStart(2, "0"); }

function randomPhone() {
  const prefixes = ["090","091","093","096","097","098","032","033","034",
                    "035","036","037","038","039","070","076","077","078","079"];
  const p = prefixes[Math.floor(Math.random() * prefixes.length)];
  return p + Array.from({ length: 7 }, () => Math.floor(Math.random() * 10)).join("");
}

function daysAgo(n) {
  return new Date(Date.now() - n * 86400000);
}

/** Trả về mảng lịch rảnh, không trùng thứ+giờ */
function buildAvailability(slots) {
  // slots: [{ dayOfWeek, startTime, endTime }]
  const seen = new Set();
  return slots.filter(s => {
    const key = `${s.dayOfWeek}|${s.startTime}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* ================================================================== */
/*  TAGS MỞ RỘNG — đảm bảo tồn tại trước khi seed                     */
/* ================================================================== */
const ALL_TAGS = [
  // --- Toán / Lý / Hóa / Sinh ---
  { name: "Toán cao cấp",          slug: "toan-cao-cap",          category: "subject",   subject: "Toán học",        description: "Giải tích, Đại số tuyến tính, Xác suất thống kê" },
  { name: "Toán rời rạc",          slug: "toan-roi-rac",          category: "subject",   subject: "Toán học",        description: "Logic, lý thuyết tập hợp, đồ thị" },
  { name: "Vật lý đại cương",      slug: "vat-ly-dai-cuong",      category: "subject",   subject: "Vật lý",          description: "Cơ học, điện từ, quang học" },
  { name: "Hóa đại cương",         slug: "hoa-dai-cuong",         category: "subject",   subject: "Hóa học",         description: "Hóa vô cơ, hữu cơ, phân tích" },
  { name: "Sinh học đại cương",    slug: "sinh-hoc-dai-cuong",    category: "subject",   subject: "Sinh học",        description: "Tế bào, di truyền, sinh thái" },
  // --- Lập trình ---
  { name: "Lập trình Web",         slug: "lap-trinh-web",         category: "subject",   subject: "CNTT",            description: "HTML, CSS, JavaScript, React, Node.js" },
  { name: "ReactJS",               slug: "reactjs",               category: "skill",     subject: "CNTT",            description: "React hooks, state management, TypeScript" },
  { name: "Node.js",               slug: "nodejs",                category: "skill",     subject: "CNTT",            description: "Express, REST API, JWT" },
  { name: "Python",                slug: "python",                category: "skill",     subject: "CNTT",            description: "Lập trình Python cơ bản đến nâng cao" },
  { name: "Java",                  slug: "java",                  category: "skill",     subject: "CNTT",            description: "OOP, Spring Boot, Android cơ bản" },
  { name: "C#",                    slug: "csharp",                category: "skill",     subject: "CNTT",            description: ".NET, WPF, Unity cơ bản" },
  { name: "Lập trình C++",         slug: "lap-trinh-cpp",         category: "skill",     subject: "CNTT",            description: "Thuật toán, lập trình thi đấu" },
  // --- CSDL / Hệ thống ---
  { name: "Cơ sở dữ liệu",        slug: "co-so-du-lieu",         category: "subject",   subject: "CNTT",            description: "SQL, MongoDB, thiết kế lược đồ" },
  { name: "SQL",                   slug: "sql",                   category: "skill",     subject: "CNTT",            description: "MySQL, PostgreSQL, truy vấn tối ưu" },
  { name: "Cấu trúc dữ liệu & Giải thuật", slug: "cau-truc-du-lieu-giai-thuat", category: "subject", subject: "CNTT", description: "Cây, đồ thị, quy hoạch động" },
  // --- AI / Data ---
  { name: "Trí tuệ nhân tạo",     slug: "tri-tue-nhan-tao",      category: "speciality",subject: "CNTT",            description: "Machine Learning, Deep Learning" },
  { name: "Machine Learning",     slug: "machine-learning",      category: "skill",     subject: "CNTT",            description: "Scikit-learn, TensorFlow, dữ liệu" },
  { name: "Data Science",         slug: "data-science",          category: "skill",     subject: "CNTT",            description: "Pandas, phân tích dữ liệu, visualization" },
  // --- Tiếng Anh ---
  { name: "Tiếng Anh học thuật",  slug: "tieng-anh-hoc-thuat",  category: "skill",     subject: "Ngoại ngữ",       description: "IELTS, TOEIC, viết báo cáo khoa học" },
  { name: "IELTS",                slug: "ielts",                 category: "skill",     subject: "Ngoại ngữ",       description: "Luyện 4 kỹ năng IELTS 5.0–8.0" },
  { name: "TOEIC",                slug: "toeic",                 category: "skill",     subject: "Ngoại ngữ",       description: "Luyện TOEIC Listening & Reading 450–900" },
  { name: "Tiếng Anh giao tiếp",  slug: "tieng-anh-giao-tiep",  category: "skill",     subject: "Ngoại ngữ",       description: "Phát âm, hội thoại, từ vựng thực tế" },
  // --- Tiếng Nhật ---
  { name: "Tiếng Nhật",           slug: "tieng-nhat",           category: "subject",   subject: "Ngoại ngữ",       description: "JLPT N5–N1, hội thoại, Hán tự" },
  { name: "JLPT N3",              slug: "jlpt-n3",              category: "skill",     subject: "Ngoại ngữ",       description: "Ngữ pháp, từ vựng, đọc hiểu N3" },
  // --- Tiếng Trung ---
  { name: "Tiếng Trung",          slug: "tieng-trung",          category: "subject",   subject: "Ngoại ngữ",       description: "HSK 1–6, giao tiếp thương mại" },
  { name: "HSK",                  slug: "hsk",                  category: "skill",     subject: "Ngoại ngữ",       description: "Luyện thi HSK các cấp" },
  // --- Kinh tế / Kế toán ---
  { name: "Kế toán tài chính",    slug: "ke-toan-tai-chinh",    category: "subject",   subject: "Kinh tế",         description: "Nguyên lý kế toán, BCTC, kiểm toán" },
  { name: "Phân tích tài chính",  slug: "phan-tich-tai-chinh",  category: "skill",     subject: "Kinh tế",         description: "Đọc BCTC, định giá doanh nghiệp" },
  { name: "Marketing số",         slug: "marketing-so",         category: "subject",   subject: "Kinh tế",         description: "SEO, Google Ads, Social Media" },
  { name: "Quản trị kinh doanh",  slug: "quan-tri-kinh-doanh",  category: "subject",   subject: "Kinh tế",         description: "Chiến lược, quản lý nhân sự, vận hành" },
];

/* ================================================================== */
/*  30 SINH VIÊN — dữ liệu chi tiết từng người                        */
/* ================================================================== */
const SINH_VIEN_DATA = [
  // ── CNTT / Phần mềm / AI ─────────────────────────────────────────
  {
    ho: "Nguyễn", ten: "Minh Khoa",
    major: "Công nghệ thông tin", gradeLevel: "K21", studentCode: "21CNTT001",
    learningGoals: "Nắm vững ReactJS và Node.js để xây dựng dự án thực tế",
    desiredSubjects: ["Lập trình Web", "ReactJS", "Node.js"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 3", "Thứ 5", "Thứ 7"], timeSlot: "Tối" },
    learningTags: ["Lập trình Web", "ReactJS", "Node.js"],
    bio: "Sinh viên CNTT năm 4, đang xây dựng portfolio để xin việc làm web developer.",
  },
  {
    ho: "Trần", ten: "Thúy Linh",
    major: "Kỹ thuật phần mềm", gradeLevel: "K22", studentCode: "22KPM001",
    learningGoals: "Hiểu sâu cấu trúc dữ liệu và thuật toán để vượt phỏng vấn",
    desiredSubjects: ["Cấu trúc dữ liệu & Giải thuật", "Lập trình C++", "SQL"],
    preferredMode: "both",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4", "Thứ 6"], timeSlot: "Chiều" },
    learningTags: ["Cấu trúc dữ liệu & Giải thuật", "SQL"],
    bio: "Sinh viên K22 đang ôn luyện phỏng vấn kỹ thuật tại các công ty công nghệ lớn.",
  },
  {
    ho: "Lê", ten: "Hoàng Nam",
    major: "Khoa học máy tính", gradeLevel: "K23", studentCode: "23KHM001",
    learningGoals: "Học Machine Learning và Python để làm Data Analyst",
    desiredSubjects: ["Python", "Machine Learning", "Data Science"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 7", "Chủ nhật"], timeSlot: "Sáng" },
    learningTags: ["Python", "Machine Learning", "Data Science"],
    bio: "Đang tự học AI, muốn tìm gia sư hướng dẫn thực hành dự án thực tế.",
  },
  {
    ho: "Phạm", ten: "Ngọc Hân",
    major: "An toàn thông tin", gradeLevel: "K22", studentCode: "22ATT001",
    learningGoals: "Nâng cao kiến thức bảo mật và luyện thi chứng chỉ CompTIA Security+",
    desiredSubjects: ["Cơ sở dữ liệu", "Lập trình C++", "Cấu trúc dữ liệu & Giải thuật"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4"], timeSlot: "Tối" },
    learningTags: ["Cấu trúc dữ liệu & Giải thuật", "C#"],
    bio: "Sinh viên An toàn thông tin K22, quan tâm đến ethical hacking và network security.",
  },
  {
    ho: "Hoàng", ten: "Việt Dũng",
    major: "Công nghệ AI", gradeLevel: "K23", studentCode: "23CAI001",
    learningGoals: "Xây dựng mô hình Deep Learning cho đồ án tốt nghiệp",
    desiredSubjects: ["Trí tuệ nhân tạo", "Machine Learning", "Python"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 3", "Thứ 5"], timeSlot: "Tối" },
    learningTags: ["Trí tuệ nhân tạo", "Machine Learning"],
    bio: "Sinh viên AI K23, đang nghiên cứu computer vision cho dự án nhận diện khuôn mặt.",
  },
  // ── Ngoại ngữ — Tiếng Anh ────────────────────────────────────────
  {
    ho: "Phan", ten: "Thị Thu Hà",
    major: "Ngôn ngữ Anh", gradeLevel: "K21", studentCode: "21NNA001",
    learningGoals: "Đạt IELTS 7.0 để apply học bổng du học Úc",
    desiredSubjects: ["IELTS", "Tiếng Anh học thuật"],
    preferredMode: "both",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4", "Thứ 6"], timeSlot: "Sáng" },
    learningTags: ["IELTS", "Tiếng Anh học thuật"],
    bio: "Sinh viên Ngôn ngữ Anh K21, hiện tại IELTS 6.0, cần cải thiện Writing và Speaking.",
  },
  {
    ho: "Vũ", ten: "Thành Long",
    major: "Quản trị kinh doanh", gradeLevel: "K22", studentCode: "22QTK001",
    learningGoals: "Đạt TOEIC 750+ để ứng tuyển công ty nước ngoài",
    desiredSubjects: ["TOEIC", "Tiếng Anh giao tiếp"],
    preferredMode: "offline",
    preferredSchedule: { days: ["Thứ 3", "Thứ 7"], timeSlot: "Chiều" },
    learningTags: ["TOEIC", "Tiếng Anh giao tiếp"],
    bio: "Sinh viên QTKD K22, cần TOEIC 750 để apply vào các tập đoàn đa quốc gia.",
  },
  {
    ho: "Đặng", ten: "Minh Thư",
    major: "Thương mại quốc tế", gradeLevel: "K23", studentCode: "23TMQ001",
    learningGoals: "Cải thiện kỹ năng đọc hiểu và viết email thương mại bằng tiếng Anh",
    desiredSubjects: ["Tiếng Anh giao tiếp", "TOEIC"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 2", "Thứ 5"], timeSlot: "Tối" },
    learningTags: ["Tiếng Anh giao tiếp", "TOEIC"],
    bio: "Chuyên ngành xuất nhập khẩu, cần tiếng Anh thương mại thực tế.",
  },
  // ── Ngoại ngữ — Tiếng Nhật ───────────────────────────────────────
  {
    ho: "Bùi", ten: "Hồng Nhung",
    major: "Ngôn ngữ Nhật", gradeLevel: "K22", studentCode: "22NNJ001",
    learningGoals: "Thi đậu JLPT N3 vào kỳ thi tháng 7",
    desiredSubjects: ["Tiếng Nhật", "JLPT N3"],
    preferredMode: "both",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4", "Thứ 6"], timeSlot: "Chiều" },
    learningTags: ["Tiếng Nhật", "JLPT N3"],
    bio: "Đang học N4, cần gia sư luyện ngữ pháp và từ vựng N3 chuyên sâu.",
  },
  {
    ho: "Đỗ", ten: "Xuân Phú",
    major: "Ngôn ngữ Nhật", gradeLevel: "K24", studentCode: "24NNJ001",
    learningGoals: "Nắm vững Hiragana, Katakana và học giao tiếp cơ bản",
    desiredSubjects: ["Tiếng Nhật"],
    preferredMode: "offline",
    preferredSchedule: { days: ["Thứ 7", "Chủ nhật"], timeSlot: "Sáng" },
    learningTags: ["Tiếng Nhật"],
    bio: "Sinh viên năm nhất, mới bắt đầu học tiếng Nhật, cần người hướng dẫn tận tình.",
  },
  // ── Ngoại ngữ — Tiếng Trung ──────────────────────────────────────
  {
    ho: "Hồ", ten: "Bảo Trân",
    major: "Ngôn ngữ Trung", gradeLevel: "K21", studentCode: "21NNC001",
    learningGoals: "Đạt HSK4 để xin học bổng du học Trung Quốc",
    desiredSubjects: ["Tiếng Trung", "HSK"],
    preferredMode: "both",
    preferredSchedule: { days: ["Thứ 3", "Thứ 5", "Thứ 7"], timeSlot: "Sáng" },
    learningTags: ["Tiếng Trung", "HSK"],
    bio: "Đang ở trình HSK3, mục tiêu thi HSK4 vào học kỳ tới.",
  },
  {
    ho: "Ngô", ten: "Thanh Tâm",
    major: "Quản trị kinh doanh", gradeLevel: "K23", studentCode: "23QTK002",
    learningGoals: "Học tiếng Trung thương mại để giao dịch với đối tác Trung Quốc",
    desiredSubjects: ["Tiếng Trung"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4"], timeSlot: "Tối" },
    learningTags: ["Tiếng Trung"],
    bio: "Thực tập tại công ty xuất nhập khẩu, cần học giao tiếp tiếng Trung thực dụng.",
  },
  // ── Kinh tế / Kế toán / Marketing ────────────────────────────────
  {
    ho: "Dương", ten: "Thị Lan Anh",
    major: "Kế toán", gradeLevel: "K22", studentCode: "22KTO001",
    learningGoals: "Nắm chắc nguyên lý kế toán và ôn thi chứng chỉ kế toán viên",
    desiredSubjects: ["Kế toán tài chính", "Phân tích tài chính"],
    preferredMode: "offline",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4", "Thứ 6"], timeSlot: "Chiều" },
    learningTags: ["Kế toán tài chính"],
    bio: "Sinh viên Kế toán K22, cần hỗ trợ định khoản phức tạp và lập báo cáo tài chính.",
  },
  {
    ho: "Lý", ten: "Minh Tài",
    major: "Tài chính ngân hàng", gradeLevel: "K21", studentCode: "21TCN001",
    learningGoals: "Hiểu phân tích tài chính doanh nghiệp và mô hình định giá cổ phiếu",
    desiredSubjects: ["Phân tích tài chính", "Kế toán tài chính"],
    preferredMode: "both",
    preferredSchedule: { days: ["Thứ 3", "Thứ 5"], timeSlot: "Chiều" },
    learningTags: ["Phân tích tài chính"],
    bio: "Sinh viên Tài chính K21, quan tâm đến đầu tư chứng khoán và phân tích cơ bản.",
  },
  {
    ho: "Đinh", ten: "Hải Yến",
    major: "Marketing", gradeLevel: "K22", studentCode: "22MKT001",
    learningGoals: "Thành thạo Google Ads và Facebook Ads để làm performance marketing",
    desiredSubjects: ["Marketing số", "Quản trị kinh doanh"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4"], timeSlot: "Tối" },
    learningTags: ["Marketing số"],
    bio: "Sinh viên Marketing K22, đang thực tập tại agency digital marketing.",
  },
  {
    ho: "Trịnh", ten: "Quốc Bảo",
    major: "Marketing", gradeLevel: "K23", studentCode: "23MKT001",
    learningGoals: "Học SEO và content marketing để triển khai kênh YouTube cá nhân",
    desiredSubjects: ["Marketing số"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 7", "Chủ nhật"], timeSlot: "Sáng" },
    learningTags: ["Marketing số"],
    bio: "Đang xây dựng kênh YouTube về du lịch, cần học SEO và cách tối ưu content.",
  },
  // ── Kỹ thuật / Công nghệ ─────────────────────────────────────────
  {
    ho: "Lưu", ten: "Đức Thịnh",
    major: "Điện tử viễn thông", gradeLevel: "K22", studentCode: "22DTT001",
    learningGoals: "Nắm vững Vật lý điện từ và ứng dụng vi điều khiển",
    desiredSubjects: ["Vật lý đại cương", "Lập trình C++"],
    preferredMode: "offline",
    preferredSchedule: { days: ["Thứ 2", "Thứ 5"], timeSlot: "Chiều" },
    learningTags: ["Vật lý đại cương", "Lập trình C++"],
    bio: "Đang học module vi điều khiển STM32, cần người giải thích cơ bản.",
  },
  {
    ho: "Tô", ten: "Vân Nhi",
    major: "Cơ khí", gradeLevel: "K23", studentCode: "23CKH001",
    learningGoals: "Hiểu rõ cơ học vật liệu và sức bền vật liệu cho đồ án",
    desiredSubjects: ["Vật lý đại cương", "Toán cao cấp"],
    preferredMode: "offline",
    preferredSchedule: { days: ["Thứ 3", "Thứ 6"], timeSlot: "Chiều" },
    learningTags: ["Vật lý đại cương", "Toán cao cấp"],
    bio: "Sinh viên Cơ khí K23, đang làm đồ án thiết kế hộp giảm tốc.",
  },
  {
    ho: "Võ", ten: "Phương Uyên",
    major: "Xây dựng", gradeLevel: "K21", studentCode: "21XDG001",
    learningGoals: "Nắm vững toán ứng dụng trong kết cấu công trình",
    desiredSubjects: ["Toán cao cấp", "Vật lý đại cương"],
    preferredMode: "both",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4", "Thứ 6"], timeSlot: "Sáng" },
    learningTags: ["Toán cao cấp"],
    bio: "Sinh viên Xây dựng năm 4, cần thầy giỏi toán kỹ thuật để hoàn thành đồ án.",
  },
  // ── Y dược / Sư phạm ──────────────────────────────────────────────
  {
    ho: "Mai", ten: "Thị Kiều Oanh",
    major: "Dược học", gradeLevel: "K21", studentCode: "21DUO001",
    learningGoals: "Ôn tập Hóa hữu cơ và Sinh lý học để chuẩn bị thi lại",
    desiredSubjects: ["Hóa đại cương", "Sinh học đại cương"],
    preferredMode: "offline",
    preferredSchedule: { days: ["Thứ 3", "Thứ 5", "Thứ 7"], timeSlot: "Sáng" },
    learningTags: ["Hóa đại cương", "Sinh học đại cương"],
    bio: "Sinh viên Dược K21, học kỳ trước bị kẹt môn Hóa hữu cơ, cần học lại từ nền.",
  },
  {
    ho: "Hà", ten: "Ngọc Diệp",
    major: "Y khoa", gradeLevel: "K20", studentCode: "20YKH001",
    learningGoals: "Hệ thống lại Sinh lý và Giải phẫu trước kỳ thi lâm sàng",
    desiredSubjects: ["Sinh học đại cương", "Hóa đại cương"],
    preferredMode: "offline",
    preferredSchedule: { days: ["Thứ 7", "Chủ nhật"], timeSlot: "Sáng" },
    learningTags: ["Sinh học đại cương"],
    bio: "Sinh viên Y6 đang ôn thi lâm sàng, cần người ôn cùng hệ thống kiến thức cơ sở.",
  },
  {
    ho: "Cao", ten: "Minh Phương",
    major: "Sư phạm Toán", gradeLevel: "K22", studentCode: "22SPT001",
    learningGoals: "Nắm vững phương pháp dạy học Toán phổ thông và luyện đề tốt nghiệp",
    desiredSubjects: ["Toán cao cấp", "Toán rời rạc"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4", "Thứ 6"], timeSlot: "Tối" },
    learningTags: ["Toán cao cấp"],
    bio: "Sinh viên Sư phạm Toán, đang thực tập giảng dạy, muốn học thêm cách giải nhanh.",
  },
  {
    ho: "Lâm", ten: "Hữu Nghĩa",
    major: "Sư phạm Anh", gradeLevel: "K23", studentCode: "23SPA001",
    learningGoals: "Đạt IELTS 7.5 để đủ điều kiện xin học bổng Fulbright",
    desiredSubjects: ["IELTS", "Tiếng Anh học thuật"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 2", "Thứ 3", "Thứ 5"], timeSlot: "Tối" },
    learningTags: ["IELTS", "Tiếng Anh học thuật"],
    bio: "Sinh viên Sư phạm Anh K23, IELTS hiện tại 6.5, đang luyện nâng Writing lên band 7.",
  },
  // ── Thêm đa dạng ngành ────────────────────────────────────────────
  {
    ho: "Trương", ten: "Thị Bích Ngọc",
    major: "Luật kinh tế", gradeLevel: "K22", studentCode: "22LKT001",
    learningGoals: "Hiểu tiếng Anh pháp lý để đọc hợp đồng quốc tế",
    desiredSubjects: ["Tiếng Anh học thuật", "Tiếng Anh giao tiếp"],
    preferredMode: "offline",
    preferredSchedule: { days: ["Thứ 3", "Thứ 6"], timeSlot: "Chiều" },
    learningTags: ["Tiếng Anh học thuật"],
    bio: "Sinh viên Luật K22, cần đọc được hợp đồng thương mại quốc tế bằng tiếng Anh.",
  },
  {
    ho: "Tạ", ten: "Quang Huy",
    major: "Logistics & Chuỗi cung ứng", gradeLevel: "K23", studentCode: "23LOG001",
    learningGoals: "Hiểu Excel nâng cao và SQL để phân tích dữ liệu chuỗi cung ứng",
    desiredSubjects: ["SQL", "Data Science"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 2", "Thứ 5", "Thứ 7"], timeSlot: "Tối" },
    learningTags: ["SQL", "Data Science"],
    bio: "Thực tập tại công ty logistics, cần học SQL để tự phân tích dữ liệu tồn kho.",
  },
  {
    ho: "Thái", ten: "Thanh Trúc",
    major: "Thiết kế đồ họa", gradeLevel: "K22", studentCode: "22TDH001",
    learningGoals: "Học lập trình cơ bản để hiểu giao tiếp với dev khi làm UI/UX",
    desiredSubjects: ["Lập trình Web", "Python"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 3", "Thứ 5"], timeSlot: "Tối" },
    learningTags: ["Lập trình Web", "Python"],
    bio: "Designer muốn chuyển sang fullstack, bắt đầu từ HTML/CSS/JS cơ bản.",
  },
  {
    ho: "Kiều", ten: "Thanh Hiền",
    major: "Tâm lý học", gradeLevel: "K23", studentCode: "23TLH001",
    learningGoals: "Cải thiện tiếng Anh để đọc tài liệu tâm lý học nguyên bản",
    desiredSubjects: ["Tiếng Anh học thuật", "IELTS"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 4", "Thứ 6"], timeSlot: "Chiều" },
    learningTags: ["Tiếng Anh học thuật", "IELTS"],
    bio: "Nghiên cứu tâm lý học nhận thức, cần đọc paper quốc tế bằng tiếng Anh.",
  },
  {
    ho: "Đinh", ten: "Văn Khải",
    major: "Kỹ thuật phần mềm", gradeLevel: "K24", studentCode: "24KPM001",
    learningGoals: "Học Java và Spring Boot để làm backend developer sau khi ra trường",
    desiredSubjects: ["Java", "Cơ sở dữ liệu", "SQL"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4", "Thứ 7"], timeSlot: "Tối" },
    learningTags: ["Java", "SQL"],
    bio: "Sinh viên K24 mới vào, năng động, muốn đi làm thực tế ngay từ năm 2.",
  },
  {
    ho: "Phan", ten: "Thị Bảo Châu",
    major: "Công nghệ thông tin", gradeLevel: "K23", studentCode: "23CNTT002",
    learningGoals: "Học C# để phát triển ứng dụng desktop và game Unity",
    desiredSubjects: ["C#", "Lập trình Web"],
    preferredMode: "online",
    preferredSchedule: { days: ["Thứ 3", "Thứ 5", "Thứ 7"], timeSlot: "Tối" },
    learningTags: ["C#"],
    bio: "Đam mê phát triển game indie, đang học Unity và cần cải thiện C# nâng cao.",
  },
  {
    ho: "Nguyễn", ten: "Trường Giang",
    major: "Quản trị kinh doanh", gradeLevel: "K24", studentCode: "24QTK001",
    learningGoals: "Nắm vững kiến thức QTKD và học Excel phân tích dữ liệu kinh doanh",
    desiredSubjects: ["Quản trị kinh doanh", "Phân tích tài chính"],
    preferredMode: "both",
    preferredSchedule: { days: ["Thứ 2", "Thứ 4"], timeSlot: "Sáng" },
    learningTags: ["Quản trị kinh doanh"],
    bio: "Sinh viên K24 năng động, thích khởi nghiệp, muốn học tư duy kinh doanh thực chiến.",
  },
  {
    ho: "Lê", ten: "Phương Thảo",
    major: "Kế toán kiểm toán", gradeLevel: "K21", studentCode: "21KKT001",
    learningGoals: "Ôn thi chứng chỉ CPA và nâng cao kỹ năng kiểm toán nội bộ",
    desiredSubjects: ["Kế toán tài chính", "Phân tích tài chính"],
    preferredMode: "offline",
    preferredSchedule: { days: ["Thứ 2", "Thứ 3", "Thứ 5"], timeSlot: "Chiều" },
    learningTags: ["Kế toán tài chính", "Phân tích tài chính"],
    bio: "Đang làm thực tập kiểm toán tại Big4, cần hỗ trợ chuẩn bị thi CPA.",
  },
];

/* ================================================================== */
/*  20 GIA SƯ — dữ liệu chi tiết từng người                           */
/* ================================================================== */
const GIA_SU_DATA = [
  // ── Toán ─────────────────────────────────────────────────────────
  {
    ho: "Nguyễn", ten: "Thành Nhân",
    speciality: "Toán học", degree: "Thạc sĩ",
    experience: "5 năm",
    subjects: ["Toán cao cấp", "Giải tích", "Đại số tuyến tính", "Toán rời rạc"],
    teachingMode: "both", hourlyRate: 200,
    ratingAverage: 4.8, ratingCount: 47,
    tags: ["Toán cao cấp", "Toán rời rạc", "Cấu trúc dữ liệu & Giải thuật"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "18:00", endTime: "20:00" },
      { dayOfWeek: "Thứ 4", startTime: "18:00", endTime: "20:00" },
      { dayOfWeek: "Thứ 6", startTime: "18:00", endTime: "20:00" },
      { dayOfWeek: "Thứ 7", startTime: "09:00", endTime: "11:00" },
    ]),
    bio: "Thạc sĩ Toán học ĐH Bách Khoa TP.HCM. 5 năm kinh nghiệm dạy Toán cao cấp cho sinh viên kỹ thuật. Phương pháp: giải thích trực quan, xây dựng tư duy từ gốc rễ, luyện đề thực tế.",
    certificates: [{ title: "Thạc sĩ Toán học", issuer: "ĐH Bách Khoa TP.HCM", year: "2019" }],
  },
  // ── Vật lý ───────────────────────────────────────────────────────
  {
    ho: "Trần", ten: "Trí Dũng",
    speciality: "Vật lý", degree: "Tiến sĩ",
    experience: "8 năm",
    subjects: ["Vật lý đại cương", "Điện từ học", "Cơ học lượng tử"],
    teachingMode: "both", hourlyRate: 280,
    ratingAverage: 4.9, ratingCount: 63,
    tags: ["Vật lý đại cương", "Toán cao cấp"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 3", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Thứ 5", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Thứ 7", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Chủ nhật", startTime: "14:00", endTime: "16:00" },
    ]),
    bio: "Tiến sĩ Vật lý lý thuyết – ĐH Khoa học Tự nhiên. Giảng viên thỉnh giảng, 8 năm bồi dưỡng sinh viên kỹ thuật và nghiên cứu sinh. Dạy từ cơ bản đến nâng cao.",
    certificates: [{ title: "Tiến sĩ Vật lý", issuer: "ĐH Khoa học Tự nhiên TP.HCM", year: "2016" }],
  },
  // ── Hóa học ──────────────────────────────────────────────────────
  {
    ho: "Lê", ten: "Ngọc Trinh",
    speciality: "Hóa học", degree: "Thạc sĩ",
    experience: "4 năm",
    subjects: ["Hóa đại cương", "Hóa hữu cơ", "Hóa vô cơ", "Hóa phân tích"],
    teachingMode: "offline", hourlyRate: 160,
    ratingAverage: 4.7, ratingCount: 32,
    tags: ["Hóa đại cương", "Sinh học đại cương"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Thứ 4", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Thứ 7", startTime: "13:00", endTime: "15:00" },
      { dayOfWeek: "Chủ nhật", startTime: "09:00", endTime: "11:00" },
    ]),
    bio: "Thạc sĩ Hóa hữu cơ – ĐH Sư Phạm TP.HCM. Chuyên dạy Hóa cho sinh viên Y – Dược – Thực phẩm. Kiên nhẫn, giải thích cơ chế phản ứng bằng hình ảnh minh họa.",
    certificates: [{ title: "Thạc sĩ Hóa học", issuer: "ĐH Sư Phạm TP.HCM", year: "2020" }],
  },
  // ── Lập trình Web / ReactJS ───────────────────────────────────────
  {
    ho: "Phạm", ten: "Minh Quân",
    speciality: "Kỹ thuật phần mềm", degree: "Cử nhân",
    experience: "3 năm",
    subjects: ["Lập trình Web", "ReactJS", "Node.js", "Cơ sở dữ liệu"],
    teachingMode: "online", hourlyRate: 150,
    ratingAverage: 4.6, ratingCount: 28,
    tags: ["Lập trình Web", "ReactJS", "Node.js", "Cơ sở dữ liệu"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "20:00", endTime: "22:00" },
      { dayOfWeek: "Thứ 4", startTime: "20:00", endTime: "22:00" },
      { dayOfWeek: "Thứ 6", startTime: "20:00", endTime: "22:00" },
      { dayOfWeek: "Thứ 7", startTime: "09:00", endTime: "11:00" },
      { dayOfWeek: "Chủ nhật", startTime: "15:00", endTime: "17:00" },
    ]),
    bio: "Fullstack Developer 3 năm kinh nghiệm, hiện làm tại startup fintech. Dạy theo dự án thực tế: từ React Hook đến REST API, deploy lên Vercel/Render. Học viên có portfolio sau khóa học.",
    certificates: [{ title: "Cử nhân CNTT", issuer: "ĐH Khoa học Tự nhiên TP.HCM", year: "2021" }],
  },
  // ── Python / Data Science ─────────────────────────────────────────
  {
    ho: "Hoàng", ten: "Thanh Hương",
    speciality: "Trí tuệ nhân tạo", degree: "Thạc sĩ",
    experience: "4 năm",
    subjects: ["Python", "Machine Learning", "Data Science", "Trí tuệ nhân tạo"],
    teachingMode: "online", hourlyRate: 220,
    ratingAverage: 4.8, ratingCount: 41,
    tags: ["Python", "Machine Learning", "Data Science", "Trí tuệ nhân tạo"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 3", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Thứ 5", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Thứ 7", startTime: "08:00", endTime: "10:00" },
    ]),
    bio: "Thạc sĩ AI – ĐH Quốc gia Hà Nội. Data Scientist tại công ty phân tích dữ liệu. Dạy Python từ cơ bản, Pandas, Matplotlib, scikit-learn đến xây dựng mô hình ML thực chiến.",
    certificates: [{ title: "Thạc sĩ Khoa học Máy tính", issuer: "ĐH Quốc gia Hà Nội", year: "2020" }],
  },
  // ── IELTS / Tiếng Anh ────────────────────────────────────────────
  {
    ho: "Phan", ten: "Phú Lộc",
    speciality: "Tiếng Anh", degree: "Cử nhân",
    experience: "6 năm",
    subjects: ["IELTS", "Tiếng Anh học thuật", "Tiếng Anh giao tiếp"],
    teachingMode: "both", hourlyRate: 180,
    ratingAverage: 4.9, ratingCount: 78,
    tags: ["IELTS", "Tiếng Anh học thuật", "Tiếng Anh giao tiếp", "TOEIC"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "17:00", endTime: "19:00" },
      { dayOfWeek: "Thứ 3", startTime: "17:00", endTime: "19:00" },
      { dayOfWeek: "Thứ 5", startTime: "17:00", endTime: "19:00" },
      { dayOfWeek: "Thứ 7", startTime: "09:00", endTime: "11:00" },
      { dayOfWeek: "Chủ nhật", startTime: "09:00", endTime: "11:00" },
    ]),
    bio: "Cử nhân Ngôn ngữ Anh – ĐH KHXH&NV. IELTS 8.0. 6 năm luyện IELTS, hàng chục học viên đạt 7.0+. Chuyên Writing Task 2 và Speaking band 7–8. Cam kết tăng 0.5 band sau 2 tháng.",
    certificates: [
      { title: "Cử nhân Ngôn ngữ Anh", issuer: "ĐH KHXH&NV TP.HCM", year: "2018" },
      { title: "IELTS 8.0", issuer: "British Council", year: "2022" },
    ],
  },
  // ── TOEIC ────────────────────────────────────────────────────────
  {
    ho: "Vũ", ten: "Bảo Khoa",
    speciality: "Tiếng Anh", degree: "Cử nhân",
    experience: "2 năm",
    subjects: ["TOEIC", "Tiếng Anh giao tiếp", "Tiếng Anh học thuật"],
    teachingMode: "online", hourlyRate: 120,
    ratingAverage: 4.5, ratingCount: 19,
    tags: ["TOEIC", "Tiếng Anh giao tiếp"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "19:30", endTime: "21:30" },
      { dayOfWeek: "Thứ 4", startTime: "19:30", endTime: "21:30" },
      { dayOfWeek: "Thứ 7", startTime: "14:00", endTime: "16:00" },
    ]),
    bio: "Cử nhân Tiếng Anh thương mại, TOEIC 920. Đang dạy ôn thi TOEIC online cho các bạn đi làm. Phương pháp: luyện đề theo thời gian, phân tích lỗi sai, tip làm bài nhanh.",
    certificates: [{ title: "Cử nhân Tiếng Anh Thương mại", issuer: "ĐH Ngoại thương", year: "2022" }],
  },
  // ── Tiếng Nhật ───────────────────────────────────────────────────
  {
    ho: "Đặng", ten: "Thị Vân",
    speciality: "Tiếng Nhật", degree: "Thạc sĩ",
    experience: "5 năm",
    subjects: ["Tiếng Nhật", "JLPT N3", "Hội thoại tiếng Nhật"],
    teachingMode: "both", hourlyRate: 170,
    ratingAverage: 4.8, ratingCount: 54,
    tags: ["Tiếng Nhật", "JLPT N3"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "18:00", endTime: "20:00" },
      { dayOfWeek: "Thứ 4", startTime: "18:00", endTime: "20:00" },
      { dayOfWeek: "Thứ 6", startTime: "18:00", endTime: "20:00" },
      { dayOfWeek: "Chủ nhật", startTime: "09:00", endTime: "11:00" },
    ]),
    bio: "Thạc sĩ Nhật Bản học – ĐH Hà Nội. Từng sống và làm việc 3 năm tại Tokyo. JLPT N1. Dạy từ N5 đến N2, chú trọng ngữ âm chuẩn Nhật và hội thoại thực tế tại doanh nghiệp Nhật.",
    certificates: [
      { title: "Thạc sĩ Nhật Bản học", issuer: "ĐH Hà Nội", year: "2018" },
      { title: "JLPT N1", issuer: "Japan Foundation", year: "2019" },
    ],
  },
  // ── Tiếng Trung ──────────────────────────────────────────────────
  {
    ho: "Bùi", ten: "Hoài Nam",
    speciality: "Tiếng Trung", degree: "Cử nhân",
    experience: "3 năm",
    subjects: ["Tiếng Trung", "HSK", "Tiếng Trung thương mại"],
    teachingMode: "both", hourlyRate: 140,
    ratingAverage: 4.6, ratingCount: 23,
    tags: ["Tiếng Trung", "HSK"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 3", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Thứ 5", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Thứ 7", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Chủ nhật", startTime: "14:00", endTime: "16:00" },
    ]),
    bio: "Cử nhân Tiếng Trung – ĐH Ngoại ngữ Hà Nội. HSK6. Học trao đổi 1 năm tại Thượng Hải. Dạy từ giao tiếp cơ bản đến tiếng Trung thương mại, luyện thi HSK 1–5.",
    certificates: [{ title: "Cử nhân Tiếng Trung", issuer: "ĐH Ngoại ngữ – ĐH Quốc gia Hà Nội", year: "2021" }],
  },
  // ── Kế toán / Tài chính ──────────────────────────────────────────
  {
    ho: "Đỗ", ten: "Kim Phụng",
    speciality: "Kế toán", degree: "Thạc sĩ",
    experience: "7 năm",
    subjects: ["Kế toán tài chính", "Phân tích tài chính", "Kế toán quản trị"],
    teachingMode: "both", hourlyRate: 200,
    ratingAverage: 4.9, ratingCount: 61,
    tags: ["Kế toán tài chính", "Phân tích tài chính"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "17:30", endTime: "19:30" },
      { dayOfWeek: "Thứ 4", startTime: "17:30", endTime: "19:30" },
      { dayOfWeek: "Thứ 6", startTime: "17:30", endTime: "19:30" },
      { dayOfWeek: "Thứ 7", startTime: "08:00", endTime: "10:00" },
    ]),
    bio: "Thạc sĩ Kế toán – ĐH Kinh tế TP.HCM. Chief Accountant 7 năm kinh nghiệm. Dạy kế toán từ nguyên lý đến phần mềm MISA/Excel. Luyện thi chứng chỉ kế toán viên công chứng.",
    certificates: [{ title: "Thạc sĩ Kế toán", issuer: "ĐH Kinh tế TP.HCM", year: "2017" }],
  },
  // ── SQL / CSDL ───────────────────────────────────────────────────
  {
    ho: "Hồ", ten: "Việt Hùng",
    speciality: "Khoa học máy tính", degree: "Cử nhân",
    experience: "2 năm",
    subjects: ["SQL", "Cơ sở dữ liệu", "Cấu trúc dữ liệu & Giải thuật"],
    teachingMode: "online", hourlyRate: 130,
    ratingAverage: 4.5, ratingCount: 17,
    tags: ["SQL", "Cơ sở dữ liệu", "Cấu trúc dữ liệu & Giải thuật"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "20:00", endTime: "22:00" },
      { dayOfWeek: "Thứ 3", startTime: "20:00", endTime: "22:00" },
      { dayOfWeek: "Thứ 5", startTime: "20:00", endTime: "22:00" },
      { dayOfWeek: "Thứ 7", startTime: "15:00", endTime: "17:00" },
    ]),
    bio: "Backend Developer – SQL và PostgreSQL chuyên sâu. Sinh viên năm 4 ĐH Bách Khoa, đang đi làm part-time tại công ty phân tích dữ liệu. Dạy SQL từ SELECT cơ bản đến query tối ưu.",
    certificates: [{ title: "Cử nhân CNTT (đang học)", issuer: "ĐH Bách Khoa TP.HCM", year: "2025" }],
  },
  // ── Java / Spring Boot ───────────────────────────────────────────
  {
    ho: "Ngô", ten: "Xuân Hoa",
    speciality: "Kỹ thuật phần mềm", degree: "Cử nhân",
    experience: "3 năm",
    subjects: ["Java", "Lập trình C++", "Cấu trúc dữ liệu & Giải thuật"],
    teachingMode: "online", hourlyRate: 160,
    ratingAverage: 4.7, ratingCount: 35,
    tags: ["Java", "Lập trình C++", "Cấu trúc dữ liệu & Giải thuật"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Thứ 4", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Thứ 6", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Chủ nhật", startTime: "09:00", endTime: "11:00" },
    ]),
    bio: "Software Engineer 3 năm kinh nghiệm Java, hiện làm tại công ty outsource Nhật. Dạy Java OOP, Collections, Spring Boot REST API. Nhiều học viên đã đi làm sau khóa.",
    certificates: [{ title: "Cử nhân Kỹ thuật Phần mềm", issuer: "ĐH FPT", year: "2021" }],
  },
  // ── C# / .NET ────────────────────────────────────────────────────
  {
    ho: "Dương", ten: "Thế Anh",
    speciality: "Kỹ thuật phần mềm", degree: "Cử nhân",
    experience: "4 năm",
    subjects: ["C#", "Lập trình Web", "Cơ sở dữ liệu"],
    teachingMode: "both", hourlyRate: 170,
    ratingAverage: 4.6, ratingCount: 29,
    tags: ["C#", "Cơ sở dữ liệu", "Lập trình Web"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 3", startTime: "18:30", endTime: "20:30" },
      { dayOfWeek: "Thứ 5", startTime: "18:30", endTime: "20:30" },
      { dayOfWeek: "Thứ 7", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Chủ nhật", startTime: "13:00", endTime: "15:00" },
    ]),
    bio: ".NET Developer 4 năm, từng làm tại tập đoàn bán lẻ lớn. Dạy C# từ cơ bản, WinForms, ASP.NET MVC, Entity Framework. Phù hợp cho SV học .NET stack.",
    certificates: [{ title: "Cử nhân CNTT", issuer: "ĐH Công nghệ TP.HCM – HUTECH", year: "2020" }],
  },
  // ── Marketing số ─────────────────────────────────────────────────
  {
    ho: "Lý", ten: "Mỹ Châu",
    speciality: "Marketing", degree: "Thạc sĩ",
    experience: "5 năm",
    subjects: ["Marketing số", "Quản trị kinh doanh", "Phân tích tài chính"],
    teachingMode: "online", hourlyRate: 190,
    ratingAverage: 4.8, ratingCount: 44,
    tags: ["Marketing số", "Quản trị kinh doanh"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Thứ 4", startTime: "19:00", endTime: "21:00" },
      { dayOfWeek: "Thứ 6", startTime: "19:00", endTime: "21:00" },
    ]),
    bio: "Thạc sĩ Quản trị Marketing – ĐH Kinh tế Quốc dân. Marketing Manager tại tập đoàn FMCG 5 năm. Dạy chiến lược digital marketing, Google/Meta Ads, SEO, case study thực tế.",
    certificates: [{ title: "Thạc sĩ Marketing", issuer: "ĐH Kinh tế Quốc dân", year: "2019" }],
  },
  // ── Sinh học / Y ─────────────────────────────────────────────────
  {
    ho: "Đinh", ten: "Quang Vinh",
    speciality: "Sinh học", degree: "Thạc sĩ",
    experience: "4 năm",
    subjects: ["Sinh học đại cương", "Hóa đại cương", "Hóa hữu cơ"],
    teachingMode: "offline", hourlyRate: 160,
    ratingAverage: 4.7, ratingCount: 26,
    tags: ["Sinh học đại cương", "Hóa đại cương"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Thứ 4", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Thứ 6", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Thứ 7", startTime: "09:00", endTime: "11:00" },
    ]),
    bio: "Thạc sĩ Sinh học phân tử – ĐH Khoa học Tự nhiên. Chuyên dạy cho sinh viên ngành Y – Dược – Sinh. Giải thích cơ chế bằng hình ảnh, học viên nắm chắc lý thuyết trước khi vào lâm sàng.",
    certificates: [{ title: "Thạc sĩ Sinh học", issuer: "ĐH Khoa học Tự nhiên TP.HCM", year: "2020" }],
  },
  // ── Lập trình (SV năm 3–4 truyền đạt) ───────────────────────────
  {
    ho: "Trịnh", ten: "Thu Nga",
    speciality: "Khoa học máy tính", degree: "Cử nhân",
    experience: "1 năm",
    subjects: ["Python", "Lập trình Web", "SQL"],
    teachingMode: "online", hourlyRate: 80,
    ratingAverage: 4.3, ratingCount: 8,
    tags: ["Python", "Lập trình Web", "SQL"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 3", startTime: "20:00", endTime: "22:00" },
      { dayOfWeek: "Thứ 5", startTime: "20:00", endTime: "22:00" },
      { dayOfWeek: "Thứ 7", startTime: "09:00", endTime: "11:00" },
      { dayOfWeek: "Chủ nhật", startTime: "09:00", endTime: "11:00" },
    ]),
    bio: "Sinh viên năm 4 ĐH Khoa học Tự nhiên – ngành CNTT. Mới bắt đầu dạy kèm, giá thân thiện với sinh viên. Dạy Python cơ bản, HTML/CSS, MySQL. Kiên nhẫn với người mới hoàn toàn.",
    certificates: [{ title: "Cử nhân CNTT (đang học)", issuer: "ĐH Khoa học Tự nhiên TP.HCM", year: "2025" }],
  },
  // ── Toán kỹ thuật / Vật lý kỹ thuật ─────────────────────────────
  {
    ho: "Lưu", ten: "Đức Thịnh",
    speciality: "Toán học", degree: "Thạc sĩ",
    experience: "6 năm",
    subjects: ["Toán cao cấp", "Vật lý đại cương", "Phương trình vi phân"],
    teachingMode: "both", hourlyRate: 210,
    ratingAverage: 4.8, ratingCount: 50,
    tags: ["Toán cao cấp", "Vật lý đại cương", "Toán rời rạc"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "17:00", endTime: "19:00" },
      { dayOfWeek: "Thứ 3", startTime: "17:00", endTime: "19:00" },
      { dayOfWeek: "Thứ 5", startTime: "17:00", endTime: "19:00" },
      { dayOfWeek: "Thứ 6", startTime: "17:00", endTime: "19:00" },
    ]),
    bio: "Thạc sĩ Toán ứng dụng – ĐH Cần Thơ. 6 năm dạy kèm Toán cao cấp cho sinh viên kỹ thuật tại TP.HCM. Lớp trực tiếp tại Q.Bình Thạnh hoặc online qua Google Meet.",
    certificates: [{ title: "Thạc sĩ Toán ứng dụng", issuer: "ĐH Cần Thơ", year: "2018" }],
  },
  // ── IELTS Writing chuyên sâu ──────────────────────────────────────
  {
    ho: "Tô", ten: "Lan Nhi",
    speciality: "Tiếng Anh", degree: "Cử nhân",
    experience: "3 năm",
    subjects: ["IELTS", "Tiếng Anh học thuật", "Tiếng Anh giao tiếp"],
    teachingMode: "online", hourlyRate: 150,
    ratingAverage: 4.7, ratingCount: 33,
    tags: ["IELTS", "Tiếng Anh học thuật", "Tiếng Anh giao tiếp"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Thứ 4", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Thứ 6", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Thứ 7", startTime: "14:00", endTime: "16:00" },
    ]),
    bio: "Cử nhân Ngôn ngữ Anh, IELTS 7.5 (Writing 7.0). Chuyên luyện IELTS Writing Task 1 & Task 2 cho học viên mục tiêu 6.5–7.5. Chấm bài và nhận xét chi tiết từng câu.",
    certificates: [{ title: "Cử nhân Ngôn ngữ Anh", issuer: "ĐH Mở TP.HCM", year: "2021" }],
  },
  // ── Tiếng Nhật cho người đi làm ──────────────────────────────────
  {
    ho: "Võ", ten: "Hồng Phúc",
    speciality: "Tiếng Nhật", degree: "Cử nhân",
    experience: "2 năm",
    subjects: ["Tiếng Nhật", "JLPT N3", "Hội thoại tiếng Nhật"],
    teachingMode: "online", hourlyRate: 130,
    ratingAverage: 4.5, ratingCount: 14,
    tags: ["Tiếng Nhật", "JLPT N3"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 3", startTime: "19:30", endTime: "21:30" },
      { dayOfWeek: "Thứ 5", startTime: "19:30", endTime: "21:30" },
      { dayOfWeek: "Thứ 7", startTime: "08:00", endTime: "10:00" },
      { dayOfWeek: "Chủ nhật", startTime: "14:00", endTime: "16:00" },
    ]),
    bio: "Cử nhân Tiếng Nhật – ĐH KHXH&NV. JLPT N2. Đang làm biên dịch tại công ty Nhật. Dạy tiếng Nhật cho người đi làm: lịch linh hoạt, focus vào hội thoại công việc và ngữ pháp N3–N2.",
    certificates: [{ title: "Cử nhân Tiếng Nhật", issuer: "ĐH KHXH&NV TP.HCM", year: "2022" }],
  },
  // ── ReactJS nâng cao ──────────────────────────────────────────────
  {
    ho: "Mai", ten: "Trung Kiên",
    speciality: "Kỹ thuật phần mềm", degree: "Cử nhân",
    experience: "3 năm",
    subjects: ["ReactJS", "Node.js", "Lập trình Web", "Cơ sở dữ liệu"],
    teachingMode: "online", hourlyRate: 180,
    ratingAverage: 4.7, ratingCount: 25,
    tags: ["ReactJS", "Node.js", "Lập trình Web"],
    availability: buildAvailability([
      { dayOfWeek: "Thứ 2", startTime: "21:00", endTime: "23:00" },
      { dayOfWeek: "Thứ 4", startTime: "21:00", endTime: "23:00" },
      { dayOfWeek: "Thứ 6", startTime: "21:00", endTime: "23:00" },
      { dayOfWeek: "Chủ nhật", startTime: "09:00", endTime: "11:00" },
    ]),
    bio: "Frontend Developer 3 năm – ReactJS & TypeScript. Làm tại công ty product Mỹ. Dạy React nâng cao: Context API, Redux Toolkit, React Query, tối ưu performance. Phù hợp cho dev muốn lên mid-level.",
    certificates: [{ title: "Cử nhân Kỹ thuật Phần mềm", issuer: "ĐH Bách Khoa Hà Nội", year: "2021" }],
  },
];

/* ================================================================== */
/*  HÀM SEED CHÍNH                                                     */
/* ================================================================== */
async function seedDemo() {
  await connectDB();

  console.log("\n════════════════════════════════════════════════════════");
  console.log("   🚀  SEED DỮ LIỆU DEMO ĐA DẠNG — TutorBooking");
  console.log("════════════════════════════════════════════════════════\n");

  /* ---- Đảm bảo các Tags cần thiết tồn tại ---- */
  console.log(">>> [0/2] Đồng bộ Tags...");
  let tagsCreated = 0;
  for (const tagData of ALL_TAGS) {
    const existing = await Tag.findOne({ slug: tagData.slug });
    if (!existing) {
      await Tag.create(tagData);
      tagsCreated++;
    }
  }
  console.log(`    Tags: ${tagsCreated} mới, ${ALL_TAGS.length - tagsCreated} đã có\n`);

  /* ---- Hash mật khẩu dùng chung (bcryptjs, salt 10) ---- */
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, salt);

  let createdStudents = 0, skippedStudents = 0;
  let createdTeachers = 0, skippedTeachers = 0;

  /* ============================================================= */
  /*  SINH VIÊN                                                     */
  /* ============================================================= */
  console.log(">>> [1/2] Đang tạo 30 Sinh viên demo...\n");

  for (let i = 0; i < SINH_VIEN_DATA.length; i++) {
    const idx   = i + 1;
    const email = `sv${padNum(idx)}@demo.test`;
    const sv    = SINH_VIEN_DATA[i];
    const name  = `${sv.ho} ${sv.ten}`;

    const existAcc = await Account.findOne({ email });
    if (existAcc) {
      console.log(`  [BỎ QUA] ${email} — đã tồn tại`);
      skippedStudents++;
      continue;
    }

    const studentDoc = await Student.create({
      name,
      email,
      password:         hashedPassword,
      role:             "student",
      phone:            randomPhone(),
      studentCode:      sv.studentCode,
      major:            sv.major,
      gradeLevel:       sv.gradeLevel,
      learningGoals:    sv.learningGoals,
      desiredSubjects:  sv.desiredSubjects,
      preferredMode:    sv.preferredMode,
      preferredSchedule: sv.preferredSchedule,
      learningTags:     sv.learningTags,
      bio:              sv.bio,
      isEmailVerified:  true,
      isBlocked:        false,
    });

    const accountDoc = await Account.create({
      name,
      email,
      password:         hashedPassword,
      phone:            studentDoc.phone,
      roles:            ["student"],
      activeRole:       "student",
      studentProfileId: studentDoc._id,
      teacherProfileId: null,
      adminProfileId:   null,
      isEmailVerified:  true,
      isBlocked:        false,
      tokenVersion:     0,
    });

    await Student.updateOne(
      { _id: studentDoc._id },
      { $set: { accountId: accountDoc._id } }
    );

    console.log(`  ✅ SV #${padNum(idx)}: ${name}  (${sv.major} ${sv.gradeLevel})  <${email}>`);
    createdStudents++;
  }

  /* ============================================================= */
  /*  GIA SƯ                                                        */
  /* ============================================================= */
  console.log(`\n>>> [2/2] Đang tạo 20 Gia sư demo...\n`);

  for (let i = 0; i < GIA_SU_DATA.length; i++) {
    const idx   = i + 1;
    const email = `gs${padNum(idx)}@demo.test`;
    const gs    = GIA_SU_DATA[i];
    const name  = `${gs.ho} ${gs.ten}`;

    const existAcc = await Account.findOne({ email });
    if (existAcc) {
      console.log(`  [BỎ QUA] ${email} — đã tồn tại`);
      skippedTeachers++;
      continue;
    }

    const teacherDoc = await Teacher.create({
      name,
      email,
      password:            hashedPassword,
      role:                "teacher",
      phone:               randomPhone(),
      speciality:          gs.speciality,
      degree:              gs.degree,
      experience:          gs.experience,
      subjects:            gs.subjects,
      tags:                gs.tags,
      teachingMode:        gs.teachingMode,
      hourlyRate:          gs.hourlyRate,
      ratingAverage:       gs.ratingAverage,
      ratingCount:         gs.ratingCount,
      availability:        gs.availability,
      isAcceptingStudents: true,
      bio:                 gs.bio,
      certificates:        gs.certificates,
      approvalStatus:      "approved",
      submittedAt:         daysAgo(Math.floor(Math.random() * 90) + 30),
      reviewedAt:          daysAgo(Math.floor(Math.random() * 29) + 1),
      reviewNote:          "Hồ sơ hợp lệ, đã được xét duyệt.",
      isEmailVerified:     true,
      isBlocked:           false,
    });

    const accountDoc = await Account.create({
      name,
      email,
      password:          hashedPassword,
      phone:             teacherDoc.phone,
      roles:             ["teacher"],
      activeRole:        "teacher",
      studentProfileId:  null,
      teacherProfileId:  teacherDoc._id,
      adminProfileId:    null,
      isEmailVerified:   true,
      isBlocked:         false,
      tokenVersion:      0,
    });

    await Teacher.updateOne(
      { _id: teacherDoc._id },
      { $set: { accountId: accountDoc._id } }
    );

    console.log(`  ✅ GS #${padNum(idx)}: ${name}  (${gs.speciality}, ${gs.degree}, ${gs.experience})  <${email}>`);
    createdTeachers++;
  }

  /* ============================================================= */
  /*  BÁO CÁO                                                       */
  /* ============================================================= */
  const totalNew  = createdStudents + createdTeachers;
  const totalSkip = skippedStudents + skippedTeachers;

  console.log("\n════════════════════════════════════════════════════════");
  console.log("   📊  KẾT QUẢ SEED");
  console.log("════════════════════════════════════════════════════════");
  console.log(`  Sinh viên : đã tạo ${createdStudents}/30, bỏ qua ${skippedStudents}`);
  console.log(`  Gia sư    : đã tạo ${createdTeachers}/20, bỏ qua ${skippedTeachers}`);
  console.log(`  Tags      : ${ALL_TAGS.length} tag được đảm bảo tồn tại`);
  console.log(`  Tổng mới  : ${totalNew} tài khoản`);
  if (totalSkip > 0) console.log(`  Bỏ qua    : ${totalSkip} (đã tồn tại)`);

  console.log("\n════════════════════════════════════════════════════════");
  console.log("   🔑  THÔNG TIN ĐĂNG NHẬP DEMO");
  console.log("════════════════════════════════════════════════════════");
  console.log("  Mật khẩu chung : Demo@12345\n");

  console.log("  SINH VIÊN (role = student):  sv01@demo.test … sv30@demo.test");
  console.log("  GIA SƯ   (role = teacher):   gs01@demo.test … gs20@demo.test");
  console.log("  Gia sư approvalStatus = 'approved' — đăng nhập nhận đặt lịch ngay");

  console.log("\n  Nhận biết tài khoản demo:");
  console.log("    Email dạng svXX@demo.test hoặc gsXX@demo.test");
  console.log("\n  Xóa toàn bộ demo (nếu cần):");
  console.log("    db.accounts.deleteMany({ email: /@demo\\.test$/ })");
  console.log("    db.students.deleteMany({ email: /@demo\\.test$/ })");
  console.log("    db.teachers.deleteMany({ email: /@demo\\.test$/ })");
  console.log("════════════════════════════════════════════════════════\n");
}

/* ================================================================== */
/*  KHỞI CHẠY                                                          */
/* ================================================================== */
seedDemo()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("\n❌  Seed thất bại:", err.message);
    if (err.stack) console.error(err.stack);
    try { await mongoose.disconnect(); } catch (_) {}
    process.exit(1);
  });
