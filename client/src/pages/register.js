import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AuthShell from "../components/AuthShell";
import { apiRequest } from "../utils/api";
import { thongBaoTiengViet } from "../utils/vi";

function Register() {
  const navigate = useNavigate();
  const [role, setRole] = useState("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      toast.error("Vui lòng điền đầy đủ họ tên, email, mật khẩu và xác nhận mật khẩu");
      return;
    }
    if (password.length < 6) {
      toast.error("Mật khẩu phải có ít nhất 6 ký tự");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp");
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiRequest("/api/v1/user/register", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          confirmPassword,
          role,
        }),
      });

      if (res.success) {
        const info = res.data || {};
        if (info.email) {
          sessionStorage.setItem("pendingVerificationEmail", info.email);
        }
        if (info.expiresAt) {
          sessionStorage.setItem("emailVerificationExpiresAt", info.expiresAt);
        }
        if (info.resendAvailableAt) {
          sessionStorage.setItem(
            "emailVerificationResendAvailableAt",
            info.resendAvailableAt
          );
        }
        toast.success(
          res.message || "Đăng ký thành công! Vui lòng xác thực email để tiếp tục."
        );
        navigate("/verify-email", {
          state: {
            email: info.email || email.trim().toLowerCase(),
            otpCode: info.devVerificationCode || info.otpCode || "",
            expiresAt: info.expiresAt || "",
            resendAvailableAt: info.resendAvailableAt || "",
          },
        });
      } else {
        toast.error(thongBaoTiengViet(res.message));
      }
    } catch (error) {
      toast.error("Không thể kết nối đến máy chủ");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell>
      <div>
        <h2 className="h3 fw-bold mb-1" style={{ color: "#0b1f3f" }}>
          Tạo tài khoản mới
        </h2>
        <p className="text-muted small mb-3">
          Mỗi email chỉ tạo một tài khoản duy nhất trên hệ thống TutorBooking.
        </p>

        <div className="row g-2 mb-3">
          <div className="col-6">
            <button
              type="button"
              onClick={() => setRole("student")}
              className={`btn w-100 py-2 d-flex align-items-center justify-content-center gap-2 ${
                role === "student" ? "btn-primary fw-semibold" : "btn-outline-secondary"
              }`}
            >
              <i className="ri-graduation-cap-line" />
              <span>Sinh viên</span>
            </button>
          </div>
          <div className="col-6">
            <button
              type="button"
              onClick={() => setRole("teacher")}
              className={`btn w-100 py-2 d-flex align-items-center justify-content-center gap-2 ${
                role === "teacher" ? "btn-primary fw-semibold" : "btn-outline-secondary"
              }`}
            >
              <i className="ri-user-star-line" />
              <span>Gia sư</span>
            </button>
          </div>
        </div>

        {role === "teacher" && (
          <div className="alert alert-info py-2 px-3 small mb-3">
            Sau khi đăng ký & xác thực email, Gia sư cần hoàn thiện hồ sơ chuyên môn,
            tải lên bằng cấp và chờ Quản trị viên phê duyệt trước khi nhận học viên.
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-2">
            <label className="form-label fw-semibold small mb-1">Họ và tên *</label>
            <div className="input-group">
              <span className="input-group-text bg-light">
                <i className="ri-user-line text-primary" />
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Nguyễn Văn A"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="mb-2">
            <label className="form-label fw-semibold small mb-1">Địa chỉ email *</label>
            <div className="input-group">
              <span className="input-group-text bg-light">
                <i className="ri-mail-line text-primary" />
              </span>
              <input
                type="email"
                className="form-control"
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="mb-2">
            <label className="form-label fw-semibold small mb-1">
              Số điện thoại {role === "teacher" ? "*" : "(tùy chọn)"}
            </label>
            <div className="input-group">
              <span className="input-group-text bg-light">
                <i className="ri-phone-line text-primary" />
              </span>
              <input
                type="tel"
                className="form-control"
                placeholder="09xx xxx xxx"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required={role === "teacher"}
              />
            </div>
          </div>

          <div className="row g-2 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold small mb-1">Mật khẩu *</label>
              <div className="input-group">
                <input
                  type={showPassword ? "text" : "password"}
                  className="form-control"
                  placeholder="Ít nhất 6 ký tự"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowPassword((p) => !p)}
                >
                  <i className={showPassword ? "ri-eye-off-line" : "ri-eye-line"} />
                </button>
              </div>
            </div>
            <div className="col-sm-6">
              <label className="form-label fw-semibold small mb-1">
                Xác nhận mật khẩu *
              </label>
              <input
                type={showPassword ? "text" : "password"}
                className="form-control"
                placeholder="Nhập lại mật khẩu"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn btn-primary btn-lg w-100 fw-semibold shadow-sm"
          >
            {isLoading
              ? "Đang tạo tài khoản..."
              : role === "teacher"
              ? "Đăng ký tài khoản Gia sư"
              : "Đăng ký tài khoản Sinh viên"}
          </button>
        </form>

        <div className="mt-4 pt-3 border-top text-center small">
          Đã có tài khoản?{" "}
          <Link to="/login" className="fw-semibold text-decoration-none">
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

export { Register };
