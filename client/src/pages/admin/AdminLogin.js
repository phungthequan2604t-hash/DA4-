import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";
import { setUser } from "../../redux/userSlice";
import { apiRequest } from "../../utils/api";

function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Vui lòng nhập đầy đủ email và mật khẩu");
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiRequest("/api/v1/admin/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (res.success && res.data?.token) {
        localStorage.setItem("token", res.data.token);
        dispatch(setUser(res.data.admin));
        toast.success(res.message || "Đăng nhập quản trị thành công");
        navigate("/admin/dashboard", { replace: true });
      } else {
        toast.error(res.message || "Đăng nhập quản trị thất bại");
      }
    } catch (error) {
      toast.error("Không thể kết nối đến máy chủ");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center p-3"
      style={{
        background: "linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)",
      }}
    >
      <div
        className="card border-0 shadow-lg"
        style={{ width: "100%", maxWidth: "430px", borderRadius: "16px" }}
      >
        <div className="card-body p-4 p-sm-5">
          <div className="text-center mb-4">
            <div
              className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
              style={{
                width: "56px",
                height: "56px",
                background: "#0f172a",
                color: "#ffffff",
                fontSize: "24px",
              }}
            >
              <i className="ri-shield-keyhole-line" />
            </div>
            <h2 className="h4 fw-bold text-dark mb-1">Đăng nhập Quản trị viên</h2>
            <p className="text-muted small mb-0">
              Khu vực quản trị hệ thống Đặt lịch hẹn Sinh viên – Giảng viên
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label htmlFor="admin-email" className="form-label fw-medium">
                Email quản trị
              </label>
              <input
                id="admin-email"
                type="email"
                className="form-control form-control-lg"
                placeholder="admin@tutorbooking.vn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="mb-4">
              <label htmlFor="admin-password" className="form-label fw-medium">
                Mật khẩu
              </label>
              <input
                id="admin-password"
                type="password"
                className="form-control form-control-lg"
                placeholder="Nhập mật khẩu quản trị"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn btn-dark btn-lg w-100 fw-semibold"
            >
              {isLoading ? "Đang xác thực..." : "Đăng nhập Quản trị"}
            </button>
          </form>

          <div className="text-center mt-4 pt-3 border-top">
            <Link to="/login" className="text-decoration-none small text-secondary">
              <i className="ri-arrow-left-line me-1" />
              Quay lại đăng nhập Sinh viên / Giảng viên
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminLogin;
