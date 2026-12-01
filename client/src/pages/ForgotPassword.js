import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AuthShell from "../components/AuthShell";
import { apiRequest } from "../utils/api";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Vui lòng nhập email tài khoản của bạn");
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest("/api/v1/user/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.success) {
        toast.success(res.message || "Đã gửi mã khôi phục mật khẩu");
        navigate("/reset-password", {
          state: {
            email: res.data?.email || email.trim().toLowerCase(),
            devResetCode: res.data?.devResetCode || "",
          },
        });
      } else {
        toast.error(res.message || "Không thể gửi mã khôi phục");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <div>
        <h2 className="h3 fw-bold mb-1" style={{ color: "#0b1f3f" }}>
          Quên mật khẩu
        </h2>
        <p className="text-muted small mb-4">
          Nhập địa chỉ email đã đăng ký để nhận mã khôi phục mật khẩu (hiệu lực 15 phút).
        </p>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="form-label fw-semibold small">Địa chỉ email *</label>
            <div className="input-group">
              <span className="input-group-text bg-light">
                <i className="ri-mail-send-line text-primary" />
              </span>
              <input
                type="email"
                className="form-control form-control-lg"
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-lg w-100 fw-semibold"
          >
            {loading ? "Đang xử lý..." : "Gửi mã khôi phục mật khẩu"}
          </button>
        </form>

        <div className="mt-4 pt-3 border-top text-center small">
          <Link to="/login" className="text-decoration-none">
            <i className="ri-arrow-left-line me-1" />
            Quay lại trang Đăng nhập
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

export default ForgotPassword;
