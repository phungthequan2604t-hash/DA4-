import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";
import AuthShell from "../components/AuthShell";
import { apiRequest } from "../utils/api";
import { setUser } from "../redux/userSlice";
import { thongBaoTiengViet } from "../utils/vi";

function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [email, setEmail] = useState(
    () => location.state?.email || localStorage.getItem("rememberedLoginEmail") || ""
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() =>
    Boolean(localStorage.getItem("rememberedLoginEmail"))
  );
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      toast.error("Vui lòng nhập đầy đủ email và mật khẩu");
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiRequest("/api/v1/user/login", {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      if (res.requiresEmailVerification) {
        toast.error(res.message || "Tài khoản chưa xác thực email");
        navigate("/verify-email", {
          state: {
            email: res.email || cleanEmail,
          },
        });
        return;
      }

      if (res.success && res.data?.token) {
        if (rememberMe) {
          localStorage.setItem("rememberedLoginEmail", cleanEmail);
        } else {
          localStorage.removeItem("rememberedLoginEmail");
        }
        localStorage.setItem("token", res.data.token);
        dispatch(setUser(null));
        toast.success("Đăng nhập thành công!");

        if (res.data.role === "teacher") {
          if (res.data.teacherApprovalStatus !== "approved") {
            navigate("/teacher/onboarding", { replace: true });
          } else {
            navigate("/teacher/dashboard", { replace: true });
          }
        } else {
          navigate("/home", { replace: true });
        }
      } else {
        toast.error(thongBaoTiengViet(res.message));
      }
    } catch (error) {
      toast.error("Không thể kết nối máy chủ");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell>
      <div>
        <h2 className="h3 fw-bold mb-1" style={{ color: "#0b1f3f" }}>
          Đăng nhập tài khoản
        </h2>
        <p className="text-muted small mb-4">
          Đăng nhập bằng email duy nhất của bạn cho Sinh viên hoặc Gia sư.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="login-email" className="form-label fw-semibold small">
              Địa chỉ email *
            </label>
            <div className="input-group">
              <span className="input-group-text bg-light">
                <i className="ri-mail-line text-primary" />
              </span>
              <input
                id="login-email"
                type="email"
                className="form-control form-control-lg"
                placeholder="nhapemail@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
          </div>

          <div className="mb-3">
            <label htmlFor="login-password" className="form-label fw-semibold small">
              Mật khẩu *
            </label>
            <div className="input-group">
              <span className="input-group-text bg-light">
                <i className="ri-lock-password-line text-primary" />
              </span>
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                className="form-control form-control-lg"
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Hiện hoặc ẩn mật khẩu"
              >
                <i className={showPassword ? "ri-eye-off-line" : "ri-eye-line"} />
              </button>
            </div>
          </div>

          <div className="d-flex justify-content-between align-items-center mb-4">
            <div className="form-check">
              <input
                id="remember-me"
                type="checkbox"
                className="form-check-input"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <label htmlFor="remember-me" className="form-check-label small">
                Ghi nhớ email đăng nhập
              </label>
            </div>
            <Link to="/forgot-password" className="small text-decoration-none fw-medium">
              Quên mật khẩu?
            </Link>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn btn-primary btn-lg w-100 fw-semibold shadow-sm"
          >
            {isLoading ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>

        <div className="mt-4 pt-3 border-top d-flex flex-column gap-2 text-center small">
          <div>
            Chưa có tài khoản?{" "}
            <Link to="/register" className="fw-semibold text-decoration-none">
              Đăng ký ngay
            </Link>
          </div>
          <div>
            <Link to="/admin/login" className="text-secondary text-decoration-none">
              <i className="ri-shield-keyhole-line me-1" />
              Đăng nhập Quản trị viên (riêng biệt)
            </Link>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}

export { Login };
