import React, { useEffect, useState } from "react";
import Avatar from "@mui/material/Avatar";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import CssBaseline from "@mui/material/CssBaseline";
import Grid from "@mui/material/Grid";
import Link from "@mui/material/Link";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { apiRequest } from "../utils/api";
import { thongBaoTiengViet } from "../utils/vi";

const defaultTheme = createTheme();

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
      if (details.otpCode) {
        setCode(details.otpCode);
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
    <ThemeProvider theme={defaultTheme}>
      <Container component="main" maxWidth="xs">
        <CssBaseline />
        <Box
          sx={{
            mt: { xs: 5, sm: 8 },
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <Avatar sx={{ m: 1, bgcolor: "secondary.main" }}>
            <LockOutlinedIcon />
          </Avatar>
          <Typography component="h1" variant="h5" fontWeight={700}>
            XÁC THỰC EMAIL
          </Typography>
          <Typography color="text.secondary" textAlign="center" sx={{ mt: 1 }}>
            Mã xác thực đã được gửi đến email của bạn.
          </Typography>
          <Typography fontWeight={600} sx={{ mt: 0.5, wordBreak: "break-word" }}>
            {email}
          </Typography>
          <Box
            component="form"
            onSubmit={handleVerify}
            noValidate
            sx={{ mt: 2, width: "100%" }}
          >
            {expiresIn > 0 ? (
              <Alert severity="info" sx={{ mb: 2 }}>
                Mã hết hạn sau <strong>{formatCountdown(expiresIn)}</strong>
              </Alert>
            ) : (
              <Alert severity="warning" sx={{ mb: 2 }}>
                Mã xác thực đã hết hạn hoặc chưa được gửi. Hãy yêu cầu mã mới.
              </Alert>
            )}
            <TextField
              autoFocus
              required
              fullWidth
              id="verification-code"
              label="Mã OTP 6 chữ số"
              name="code"
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              inputProps={{
                inputMode: "numeric",
                pattern: "[0-9]{6}",
                maxLength: 6,
                autoComplete: "one-time-code",
                style: { letterSpacing: "0.45em", textAlign: "center" },
              }}
            />
            <Button
              type="submit"
              fullWidth
              variant="contained"
              disabled={isSubmitting || code.length !== 6}
              sx={{ mt: 2, mb: 1 }}
            >
              {isSubmitting ? "Đang xác nhận..." : "Xác nhận"}
            </Button>
            <Button
              fullWidth
              variant="outlined"
              onClick={handleResend}
              disabled={isResending || resendIn > 0}
            >
              {isResending
                ? "Đang gửi mã..."
                : resendIn > 0
                  ? `Gửi lại mã sau ${formatCountdown(resendIn)}`
                  : "Gửi lại mã xác thực"}
            </Button>
            <Grid container justifyContent="center" sx={{ mt: 2 }}>
              <Grid item>
                <RouterLink to="/login" style={{ fontSize: "0.875rem" }}>
                  Quay lại đăng nhập
                </RouterLink>
              </Grid>
            </Grid>
          </Box>
        </Box>
        <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 8 }}>
          {"Copyright © "}
          <Link color="inherit" href="https://mui.com/">
            Hệ thống đặt lịch hẹn giảng viên
          </Link>{" "}
          {new Date().getFullYear()}.
        </Typography>
      </Container>
    </ThemeProvider>
  );
}

export { VerifyEmail };
