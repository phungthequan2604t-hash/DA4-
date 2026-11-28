require("dotenv").config();
const bcrypt = require("bcryptjs");
const { connectDB, mongoose } = require("../config/dbConfig");
const Admin = require("../models/adminModel");
const Account = require("../models/accountModel");
const Tag = require("../models/tagModel");

const DEFAULT_TAGS = [
  { name: "Toán cao cấp", slug: "toan-cao-cap", category: "subject", subject: "Toán học", description: "Giải tích, Đại số tuyến tính, Xác suất thống kê" },
  { name: "Lập trình Web", slug: "lap-trinh-web", category: "subject", subject: "Công nghệ thông tin", description: "HTML, CSS, JavaScript, React, Node.js" },
  { name: "Cấu trúc dữ liệu & Giải thuật", slug: "cau-truc-du-lieu-giai-thuat", category: "subject", subject: "Công nghệ thông tin", description: "Cây, đồ thị, quy hoạch động, tối ưu thuật toán" },
  { name: "Cơ sở dữ liệu", slug: "co-so-du-lieu", category: "subject", subject: "Công nghệ thông tin", description: "SQL, MongoDB, thiết kế lược đồ dữ liệu" },
  { name: "Tiếng Anh học thuật", slug: "tieng-anh-hoc-thuat", category: "skill", subject: "Ngoại ngữ", description: "IELTS, TOEIC, viết báo cáo khoa học" },
  { name: "Trí tuệ nhân tạo", slug: "tri-tue-nhan-tao", category: "speciality", subject: "Khoa học máy tính", description: "Machine Learning, Deep Learning, xử lý dữ liệu" },
];

async function seedAdmin() {
  const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || "");
  const name = String(process.env.ADMIN_NAME || "Quản trị viên hệ thống").trim();

  if (!email || !password) {
    throw new Error(
      "Thiếu ADMIN_EMAIL hoặc ADMIN_PASSWORD trong file .env. Vui lòng cấu hình trước khi chạy seed."
    );
  }

  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD phải có ít nhất 8 ký tự để đảm bảo bảo mật.");
  }

  await connectDB();

  const existingAdmin = await Admin.findOne({ email });
  let adminDoc = existingAdmin;
  if (existingAdmin) {
    console.log(`Admin đã tồn tại (${existingAdmin.email}), bỏ qua tạo trùng.`);
  } else {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    adminDoc = await Admin.create({
      name,
      email,
      password: hashedPassword,
      role: "admin",
      isActive: true,
    });
    console.log(`Đã khởi tạo tài khoản Admin thành công: ${email}`);
  }

  if (adminDoc) {
    const existingAccount = await Account.findOne({ email });
    if (!existingAccount) {
      await Account.create({
        name: adminDoc.name,
        email,
        password: adminDoc.password,
        roles: ["admin"],
        activeRole: "admin",
        adminProfileId: adminDoc._id,
        isEmailVerified: true,
        isBlocked: !adminDoc.isActive,
      });
    } else if (!existingAccount.roles.includes("admin")) {
      existingAccount.roles.push("admin");
      existingAccount.adminProfileId = adminDoc._id;
      existingAccount.isEmailVerified = true;
      await existingAccount.save();
    }
  }

  const existingTagCount = await Tag.countDocuments();
  if (existingTagCount === 0) {
    await Tag.insertMany(DEFAULT_TAGS);
    console.log(`Đã khởi tạo ${DEFAULT_TAGS.length} Tag môn học mặc định.`);
  }
}

seedAdmin()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error("Seed Admin thất bại:", error.message);
    try {
      await mongoose.disconnect();
    } catch (_) {}
    process.exit(1);
  });
