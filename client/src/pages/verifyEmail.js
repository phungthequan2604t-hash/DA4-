import React, { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AuthShell from "../components/AuthShell";
import { apiRequest } from "../utils/api";
import { thongBaoTiengViet } from "../utils/vi";

function getStoredDate(stateValue, storageKey) {
  return stateValue || sessionStorage.getItem(storageKey) || "";
}

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function VerifyEmail() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email] = useState(
    () => location.state?.email || sessionStorage.getItem("pendingVerificationEmail") || ""
  );
  const [code, setCode] = useState(() => location.state?.otpCode || "");
  const [expiresAt, setExpiresAt] = useState(() =>
    getStoredDate(location.state?.expiresAt, "emailVerificationExpiresAt")
  );
  const [resendAvailableAt, setResendAvailableAt] = useState(() =>
    getStoredDate(
      location.state?.resendAvailableAt,
      "emailVerificationResendAvailableAt"
    )
  );
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (!email) {
      navigate("/register", { replace: true });
    } else {
      sessionStorage.setItem("pendingVerificationEmail", email);
    }
  }, [email, navigate]);

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const expiresTimestamp = new Date(expiresAt).getTime();
  const resendTimestamp = new Date(resendAvailableAt).getTime();
  const expiresIn = Number.isFinite(expiresTimestamp)
    ? Math.max(0, Math.ceil((expiresTimestamp - currentTime) / 1000))
    : 0;
  const resendIn = Number.isFinite(resendTimestamp)
    ? Math.max(0, Math.ceil((resendTimestamp - currentTime) / 1000))
    : 0;

  const handleVerify = async (event) => {
    event.preventDefault();
    if (code.length !== 6) {
      toast.error("Vui lòng nhập mã xác thực gồm 6 chữ số.", {
        id: "verification-error",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const responseData = await apiRequest("/api/v1/user/verify-email", {
        method: "POST",
        body: JSON.stringify({ email, code }),
      });
      if (!responseData.success) {
        toast.error(thongBaoTiengViet(responseData.message), {
          id: "verification-error",
        });
        return;
      }

      sessionStorage.removeItem("pendingVerificationEmail");
      sessionStorage.removeItem("emailVerificationExpiresAt");
      sessionStorage.removeItem("emailVerificationResendAvailableAt");
      toast.success(responseData.message || "Xác thực email thành công.", {
        id: "verification-success",
      });
      navigate("/login", { replace: true, state: { email } });
    } catch (error) {
      toast.error("Không thể kết nối máy chủ.", { id: "verification-error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email || resendIn > 0 || isResending) return;
    setIsResending(true);
    try {
      const responseData = await apiRequest("/api/v1/user/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (!responseData.success) {
        const availableAt = responseData.data?.resendAvailableAt;
        if (availableAt) {
          setResendAvailableAt(availableAt);
          sessionStorage.setItem("emailVerificationResendAvailableAt", availableAt);
        }
        toast.error(thongBaoTiengViet(responseData.message), {
          id: "verification-error",
        });
        return;
      }

      const details = responseData.data || {};
      if (details.otpCode || details.devVerificationCode) {
        setCode(details.otpCode || details.devVerificationCode);
      }
      setExpiresAt(details.expiresAt || "");
      setResendAvailableAt(details.resendAvailableAt || "");
      setCurrentTime(Date.now());
      if (details.expiresAt) {
        sessionStorage.setItem("emailVerificationExpiresAt", details.expiresAt);
      }
      if (details.resendAvailableAt) {
        sessionStorage.setItem(
          "emailVerificationResendAvailableAt",
          details.resendAvailableAt
        );
      }
      toast.success(responseData.message, { id: "verification-success" });
    } catch (error) {
      toast.error("Không thể kết nối máy chủ.", { id: "verification-error" });
    } finally {
      setIsResending(false);
    }
  };

  if (!email) return null;

  return (
    <AuthShell>
      <div>
        <h2 className="h3 fw-bold mb-1" style={{ color: "#0b1f3f" }}>
          Xác thực địa chỉ Email
        </h2>
        <p className="text-muted small mb-2">
          Mã xác thực 6 chữ số đã được gửi đến email:
        </p>
        <div className="fw-semibold text-primary mb-3" style={{ wordBreak: "break-word" }}>
          {email}
        </div>

        {expiresAt &&
          (expiresIn > 0 ? (
            <Alert severity="info" className="mb-3">
              Mã hết hạn sau <strong>{formatCountdown(expiresIn)}</strong>
            </Alert>
          ) : (
            <Alert severity="warning" className="mb-3">
              Mã xác thực đã hết hạn hoặc chưa được gửi. Hãy yêu cầu mã mới.
            </Alert>
          ))}

        {location.state?.otpCode && (
          <div className="alert alert-info py-2 px-3 small mb-3">
            Mã xác thực thử nghiệm (Dev Mode): <strong>{location.state.otpCode}</strong>
          </div>
        )}

        <form onSubmit={handleVerify}>
          <div className="mb-3">
            <label htmlFor="verification-code" className="form-label fw-semibold small">
              Mã OTP 6 chữ số *
            </label>
            <input
              id="verification-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              className="form-control form-control-lg text-center fw-bold"
              style={{ letterSpacing: "0.45em" }}
              placeholder="000000"
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || code.length !== 6}
            className="btn btn-primary btn-lg w-100 fw-semibold mb-2"
          >
            {isSubmitting ? "Đang xác nhận..." : "Xác nhận mã OTP"}
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={isResending || resendIn > 0}
            className="btn btn-outline-primary w-100"
          >
            {isResending
              ? "Đang gửi mã..."
              : resendIn > 0
              ? `Gửi lại mã sau ${formatCountdown(resendIn)}`
              : "Gửi lại mã xác thực"}
          </button>
        </form>

        <div className="mt-4 pt-3 border-top text-center small">
          <RouterLink to="/login" className="text-decoration-none">
            Quay lại trang Đăng nhập
          </RouterLink>
        </div>
      </div>
    </AuthShell>
  );
}

export { VerifyEmail };
