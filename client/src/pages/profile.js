import React, { useEffect, useState } from "react";
import { Tag } from "antd";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
import { apiRequest } from "../utils/api";
import { setUser } from "../redux/userSlice";
import { hinhThucDayTiengViet, vaiTroTiengViet } from "../utils/vi";

const DAY_OPTIONS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];

function Profile() {
  const { user } = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [roleSwitching, setRoleSwitching] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "" });
  const [changingPwd, setChangingPwd] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    avatar: "",
    phone: "",
    studentCode: "",
    major: "",
    gradeLevel: "",
    learningGoals: "",
    desiredSubjectsText: "",
    preferredMode: "both",
    preferredDays: [],
    preferredTimeSlot: "",
    bio: "",
    learningTags: [],
  });

  useEffect(() => {
    async function loadProfile() {
      if (!user || user.role !== "student") {
        setLoading(false);
        return;
      }
      setLoading(true);
      const res = await apiRequest("/api/v1/user/student/profile");
      if (res.success && res.data) {
        const s = res.data;
        setForm({
          name: s.name || "",
          email: s.email || "",
          avatar: s.avatar || "",
          phone: s.phone || "",
          studentCode: s.studentCode || "",
          major: s.major || "",
          gradeLevel: s.gradeLevel || "",
          learningGoals: s.learningGoals || "",
          desiredSubjectsText: (s.desiredSubjects || []).join(", "),
          preferredMode: s.preferredMode || "both",
          preferredDays: s.preferredSchedule?.days || [],
          preferredTimeSlot: s.preferredSchedule?.timeSlot || "",
          bio: s.bio || "",
          learningTags: s.learningTags || [],
        });
      } else {
        toast.error(res.message || "Không thể tải hồ sơ cá nhân");
      }
      setLoading(false);
    }
    loadProfile();
  }, [user]);

  const toggleDay = (day) => {
    setForm((prev) => ({
      ...prev,
      preferredDays: prev.preferredDays.includes(day)
        ? prev.preferredDays.filter((d) => d !== day)
        : [...prev.preferredDays, day],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Họ tên và email không được để trống");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        avatar: form.avatar.trim(),
        phone: form.phone.trim(),
        studentCode: form.studentCode.trim(),
        major: form.major.trim(),
        gradeLevel: form.gradeLevel.trim(),
        learningGoals: form.learningGoals.trim(),
        desiredSubjects: form.desiredSubjectsText
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
        preferredMode: form.preferredMode,
        preferredSchedule: {
          days: form.preferredDays,
          timeSlot: form.preferredTimeSlot.trim(),
        },
        bio: form.bio.trim(),
      };

      const res = await apiRequest("/api/v1/user/student/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      });

      if (res.success && res.data) {
        toast.success(res.message || "Cập nhật hồ sơ thành công");
        dispatch(
          setUser({
            ...user,
            name: res.data.name,
            email: res.data.email,
            avatar: res.data.avatar,
            phone: res.data.phone,
            studentCode: res.data.studentCode,
            major: res.data.major,
            gradeLevel: res.data.gradeLevel,
            learningGoals: res.data.learningGoals,
            desiredSubjects: res.data.desiredSubjects,
            preferredMode: res.data.preferredMode,
            preferredSchedule: res.data.preferredSchedule,
            learningTags: res.data.learningTags,
          })
        );
      } else {
        toast.error(res.message || "Không thể lưu hồ sơ");
      }
    } finally {
      setSaving(false);
    }
  };

  if (user?.role === "teacher") {
    return (
      <Layout title="Hồ sơ cá nhân">
        <div className="panel-card" style={{ maxWidth: "680px" }}>
          <h4 className="fw-bold mb-3">Thông tin giảng viên</h4>
          <p className="mb-2">
            <b>Họ và tên:</b> {user?.name}
          </p>
          <p className="mb-2">
            <b>Email:</b> {user?.email}
          </p>
          <p className="mb-3">
            <b>Vai trò:</b> {vaiTroTiengViet(user?.role)}
          </p>
          <Link to="/teacher/profile" className="btn btn-primary">
            Đi tới trang chỉnh sửa Hồ sơ & Lịch rảnh Giảng viên
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Hồ sơ cá nhân & Nhu cầu học tập">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <>
        <form onSubmit={handleSave} className="row g-4">
          <div className="col-12 col-lg-4">
            <div className="panel-card text-center h-100">
              <div
                className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle overflow-hidden bg-primary-subtle text-primary fw-bold"
                style={{ width: 96, height: 96, fontSize: 32, border: "3px solid #dbeafe" }}
              >
                {form.avatar ? (
                  <img
                    src={form.avatar}
                    alt={form.name}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  (form.name || "S").charAt(0).toUpperCase()
                )}
              </div>
              <h5 className="fw-bold mb-1">{form.name}</h5>
              <div className="text-muted small mb-2">{form.email}</div>
              <span className="role-badge role-student mb-3">
                {vaiTroTiengViet("student")}
              </span>

              <div className="text-start mt-3 pt-3 border-top">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <strong className="small">Tag nhu cầu học tập:</strong>
                  <Link to="/survey" className="small text-decoration-none">
                    Làm khảo sát
                  </Link>
                </div>
                {form.learningTags.length === 0 ? (
                  <p className="text-muted small mb-0">
                    Chưa có Tag. Hãy hoàn thành khảo sát nhu cầu học tập để tạo Tag tự động.
                  </p>
                ) : (
                  <div className="d-flex flex-wrap gap-1">
                    {form.learningTags.map((t) => (
                      <Tag color="blue" key={t}>
                        #{t}
                      </Tag>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-8">
            <div className="panel-card">
              <h5 className="fw-bold mb-3">Thông tin cá nhân & Học tập</h5>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Họ và tên *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Email *</label>
                  <input
                    type="email"
                    className="form-control"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Số điện thoại</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="09xx xxx xxx"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">URL ảnh đại diện</label>
                  <input
                    type="url"
                    className="form-control"
                    placeholder="https://..."
                    value={form.avatar}
                    onChange={(e) => setForm((p) => ({ ...p, avatar: e.target.value }))}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-medium">Mã sinh viên</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: 2311059"
                    value={form.studentCode}
                    onChange={(e) => setForm((p) => ({ ...p, studentCode: e.target.value }))}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-medium">Ngành học</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: Công nghệ thông tin"
                    value={form.major}
                    onChange={(e) => setForm((p) => ({ ...p, major: e.target.value }))}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-medium">Trình độ / Năm học</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: Đại học năm 2"
                    value={form.gradeLevel}
                    onChange={(e) => setForm((p) => ({ ...p, gradeLevel: e.target.value }))}
                  />
                </div>

                <hr className="my-2" />
                <h6 className="fw-bold mb-0">Khai báo nhu cầu học tập</h6>

                <div className="col-md-6">
                  <label className="form-label fw-medium">
                    Môn học cần học (cách nhau bởi dấu phẩy)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: Lập trình Web, Cơ sở dữ liệu"
                    value={form.desiredSubjectsText}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, desiredSubjectsText: e.target.value }))
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Hình thức học mong muốn</label>
                  <select
                    className="form-select"
                    value={form.preferredMode}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, preferredMode: e.target.value }))
                    }
                  >
                    <option value="both">{hinhThucDayTiengViet("both")}</option>
                    <option value="online">{hinhThucDayTiengViet("online")}</option>
                    <option value="offline">{hinhThucDayTiengViet("offline")}</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label fw-medium">Mục tiêu học tập</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: Ôn thi cuối kỳ, củng cố kiến thức nền tảng..."
                    value={form.learningGoals}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, learningGoals: e.target.value }))
                    }
                  />
                </div>
                <div className="col-12">
                  <label className="form-label fw-medium">Ngày học mong muốn</label>
                  <div className="d-flex flex-wrap gap-2">
                    {DAY_OPTIONS.map((day) => {
                      const active = form.preferredDays.includes(day);
                      return (
                        <button
                          type="button"
                          key={day}
                          onClick={() => toggleDay(day)}
                          className={`btn btn-sm ${
                            active ? "btn-primary" : "btn-outline-secondary"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Khung giờ mong muốn</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: Buổi tối (18:00 - 21:00)"
                    value={form.preferredTimeSlot}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, preferredTimeSlot: e.target.value }))
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Giới thiệu thêm</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ghi chú ngắn về bản thân..."
                    value={form.bio}
                    onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                  />
                </div>
              </div>

              <div className="mt-4 d-flex flex-wrap gap-2">
                <button type="submit" disabled={saving} className="btn btn-primary px-4">
                  {saving ? "Đang lưu..." : "Lưu thông tin hồ sơ"}
                </button>
                <Link to="/survey" className="btn btn-outline-primary">
                  Chuyển đến Khảo sát phân tích Tag
                </Link>
                <Link to="/blockchain-wallet" className="btn btn-outline-dark">
                  Ví Blockchain & MetaMask
                </Link>
              </div>
            </div>
          </div>
        </form>

        <div className="row g-3 mt-3">
          <div className="col-md-6">
            <div className="panel-card h-100">
              <h6 className="fw-bold mb-2">Tài khoản Đa vai trò (1 Email)</h6>
              <p className="small text-muted">
                Hệ thống cho phép một email sử dụng song song vai trò Sinh viên và Gia sư (hồ sơ gia sư cần được Admin duyệt trước khi giảng dạy).
              </p>
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={roleSwitching}
                  className="btn btn-sm btn-outline-primary"
                  onClick={async () => {
                    setRoleSwitching(true);
                    try {
                      const hasTeacher = (user?.roles || []).includes("teacher");
                      const res = hasTeacher
                        ? await apiRequest("/api/v1/user/switch-role", {
                            method: "POST",
                            body: JSON.stringify({ targetRole: "teacher" }),
                          })
                        : await apiRequest("/api/v1/user/request-role", {
                            method: "POST",
                            body: JSON.stringify({ targetRole: "teacher" }),
                          });
                      if (res.success && res.token) {
                        localStorage.setItem("token", res.token);
                        toast.success(res.message || "Đã chuyển sang vai trò Gia sư");
                        window.location.href = "/teacher/onboarding";
                      } else {
                        toast.error(res.message || "Không thể chuyển vai trò");
                      }
                    } finally {
                      setRoleSwitching(false);
                    }
                  }}
                >
                  {(user?.roles || []).includes("teacher")
                    ? "Chuyển sang chế độ Gia sư"
                    : "Đăng ký thêm vai trò Gia sư"}
                </button>
              </div>
            </div>
          </div>

          <div className="col-md-6">
            <div className="panel-card h-100">
              <h6 className="fw-bold mb-2">Đổi mật khẩu tài khoản</h6>
              <div className="d-flex flex-column gap-2">
                <input
                  type="password"
                  className="form-control form-control-sm"
                  placeholder="Mật khẩu hiện tại"
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
                />
                <input
                  type="password"
                  className="form-control form-control-sm"
                  placeholder="Mật khẩu mới (ít nhất 8 ký tự, chữ hoa, chữ thường, số)"
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                />
                <button
                  type="button"
                  disabled={changingPwd}
                  className="btn btn-sm btn-dark align-self-start"
                  onClick={async () => {
                    setChangingPwd(true);
                    try {
                      const res = await apiRequest("/api/v1/user/change-password", {
                        method: "POST",
                        body: JSON.stringify(pwdForm),
                      });
                      if (res.success) {
                        toast.success(res.message);
                        setPwdForm({ currentPassword: "", newPassword: "" });
                      } else {
                        toast.error(res.message);
                      }
                    } finally {
                      setChangingPwd(false);
                    }
                  }}
                >
                  Cập nhật mật khẩu
                </button>
              </div>
            </div>
          </div>
        </div>
        </>
      )}
    </Layout>
  );
}

export default Profile;