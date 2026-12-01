import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AuthShell from "../components/AuthShell";
import { apiRequest } from "../utils/api";

function ResetPassword() {
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState(location.state?.email || "");
  const [code, setCode] = useState(location.state?.devResetCode || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !code.trim() || !newPassword) {
      toast.error("Vui lòng nhập đầy đủ thông tin");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Mật khẩu mới phải có ít nhất 6 ký tự");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp");
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest("/api/v1/user/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          code: code.trim(),
          newPassword,
          confirmPassword,
        }),
      });
      if (res.success) {
        toast.success(res.message || "Đặt lại mật khẩu thành công");
        navigate("/login", { state: { email: email.trim() } });
      } else {
        toast.error(res.message || "Không thể đặt lại mật khẩu");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <div>
        <h2 className="h3 fw-bold mb-1" style={{ color: "#0b1f3f" }}>
          Đặt lại mật khẩu
        </h2>
        <p className="text-muted small mb-4">
          Nhập mã xác nhận đã gửi về email và mật khẩu mới cho tài khoản của bạn.
        </p>

        {location.state?.devResetCode && (
          <div className="alert alert-info py-2 px-3 small mb-3">
            Mã khôi phục (Dev Mode): <strong>{location.state.devResetCode}</strong>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold small">Email *</label>
            <input
              type="email"
              className="form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold small">Mã xác nhận 6 chữ số *</label>
            <input
              type="text"
              className="form-control"
              placeholder="Nhập mã xác nhận"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold small">Mật khẩu mới *</label>
            <input
              type="password"
              className="form-control"
              placeholder="Ít nhất 6 ký tự"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div className="mb-4">
            <label className="form-label fw-semibold small">Xác nhận mật khẩu mới *</label>
            <input
              type="password"
              className="form-control"
              placeholder="Nhập lại mật khẩu mới"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-lg w-100 fw-semibold"
          >
            {loading ? "Đang cập nhật..." : "Xác nhận đặt lại mật khẩu"}
          </button>
        </form>

        <div className="mt-4 pt-3 border-top text-center small">
          <Link to="/login" className="text-decoration-none">
            Quay lại Đăng nhập
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

export default ResetPassword;
