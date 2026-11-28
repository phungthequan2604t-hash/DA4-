require("dotenv").config();
const { connectDB, mongoose } = require("../config/dbConfig");
const Account = require("../models/accountModel");
const Student = require("../models/studentModel");
const Teacher = require("../models/teacherModel");
const Admin = require("../models/adminModel");
const Review = require("../models/reviewModel");

async function syncAccounts() {
  await connectDB();

  // Drop legacy single-direction unique index on reviews.sessionID if present
  try {
    const indexes = await Review.collection.indexes();
    if (indexes.some((i) => i.name === "sessionID_1")) {
      await Review.collection.dropIndex("sessionID_1");
      console.log("Đã cập nhật index reviews (hỗ trợ đánh giá 2 chiều).");
    }
  } catch (_) {}

  const [students, teachers, admins] = await Promise.all([
    Student.find().lean(),
    Teacher.find().lean(),
    Admin.find().lean(),
  ]);

  let createdCount = 0;
  let mergedCount = 0;

  async function upsertAccountFromProfile({ email, password, name, phone, role, profileId, isBlocked }) {
    const normEmail = String(email || "").trim().toLowerCase();
    if (!normEmail) return null;

    let account = await Account.findOne({ email: normEmail });
    if (!account) {
      account = await Account.create({
        name: name || normEmail,
        email: normEmail,
        password,
        phone: phone || "",
        roles: [role],
        activeRole: role,
        studentProfileId: role === "student" ? profileId : null,
        teacherProfileId: role === "teacher" ? profileId : null,
        adminProfileId: role === "admin" ? profileId : null,
        isEmailVerified: true,
        isBlocked: Boolean(isBlocked),
      });
      createdCount++;
    } else {
      let changed = false;
      if (!account.roles.includes(role)) {
        account.roles.push(role);
        changed = true;
      }
      if (role === "student" && !account.studentProfileId) {
        account.studentProfileId = profileId;
        changed = true;
      }
      if (role === "teacher" && !account.teacherProfileId) {
        account.teacherProfileId = profileId;
        changed = true;
      }
      if (role === "admin" && !account.adminProfileId) {
        account.adminProfileId = profileId;
        changed = true;
      }
      if (!account.isEmailVerified) {
        account.isEmailVerified = true;
        changed = true;
      }
      if (changed) {
        await account.save();
        mergedCount++;
      }
    }
    return account;
  }

  for (const ad of admins) {
    await upsertAccountFromProfile({
      email: ad.email,
      password: ad.password,
      name: ad.name,
      role: "admin",
      profileId: ad._id,
      isBlocked: !ad.isActive,
    });
  }

  for (const st of students) {
    const acc = await upsertAccountFromProfile({
      email: st.email,
      password: st.password,
      name: st.name,
      phone: st.phone,
      role: "student",
      profileId: st._id,
      isBlocked: st.isBlocked,
    });
    if (acc && (!st.accountId || !st.isEmailVerified)) {
      await Student.updateOne(
        { _id: st._id },
        { $set: { email: acc.email, accountId: acc._id, isEmailVerified: true } }
      );
    }
  }

  for (const tc of teachers) {
    const acc = await upsertAccountFromProfile({
      email: tc.email,
      password: tc.password,
      name: tc.name,
      phone: tc.phone,
      role: "teacher",
      profileId: tc._id,
      isBlocked: tc.isBlocked,
    });
    if (acc && (!tc.accountId || !tc.isEmailVerified)) {
      await Teacher.updateOne(
        { _id: tc._id },
        { $set: { email: acc.email, accountId: acc._id, isEmailVerified: true } }
      );
    }
  }

  // Ensure unique index on accounts.email and collection emails where valid
  await Account.syncIndexes();
  try {
    await Student.collection.createIndex({ email: 1 }, { unique: true });
    await Teacher.collection.createIndex({ email: 1 }, { unique: true });
  } catch (idxErr) {
    console.warn("Lưu ý index:", idxErr.message);
  }

  const totalAccounts = await Account.countDocuments();
  console.log(
    `Hoàn tất đối chiếu tài khoản: tổng ${totalAccounts} Account (tạo mới: ${createdCount}, gộp đa vai trò từ email trùng: ${mergedCount}).`
  );
}

syncAccounts()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Lỗi syncAccounts:", err);
    try {
      await mongoose.disconnect();
    } catch (_) {}
    process.exit(1);
  });

