import { thongBaoTiengViet } from "../utils/vi";
import { apiRequest } from "../utils/api";
import * as React from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import CssBaseline from "@mui/material/CssBaseline";
import TextField from "@mui/material/TextField";
import Alert from "@mui/material/Alert";
import Select from "@material-ui/core/Select";
import MenuItem from "@material-ui/core/MenuItem";
import InputLabel from "@material-ui/core/InputLabel";
import Link from "@mui/material/Link";
import Grid from "@mui/material/Grid";
import Box from "@mui/material/Box";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { useNavigate, useLocation, Link as RouterLink } from "react-router-dom";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";
import { useState } from "react";
import { setUser } from "../redux/userSlice";

function Copyright(props) {
  return (
    <Typography variant="body2" color="text.secondary" align="center" {...props}>
      {"Copyright © "}
      <Link color="inherit" href="https://mui.com/">
        Hệ thống đặt lịch hẹn giảng viên
      </Link>{" "}
      {new Date().getFullYear()}
      {"."}
    </Typography>
  );
}

const defaultTheme = createTheme();

function Login() {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || "");
  const [isLoading, setIsLoading] = useState(false);
  const [isValid, setIsValid] = useState(true);
  const [role, setRole] = useState("");
  const [verificationEmail, setVerificationEmail] = useState("");
  const [isResending, setIsResending] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleChange = (event) => {
    setRole(event.target.value);
  };

  const validateEmail = (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);

  const handleEmailChange = (event) => {
    const newEmail = event.target.value;
    setEmail(newEmail);
    if (newEmail.trim().toLowerCase() !== verificationEmail.toLowerCase()) {
      setVerificationEmail("");
    }
    setIsValid(validateEmail(newEmail));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const data = Object.fromEntries(formData.entries());
    if (!data.role) {
      toast.error("Vui lòng chọn vai trò", { id: "login-error" });
      return;
    }

    setIsLoading(true);
    try {
      const responseData = await apiRequest("/api/v1/user/login", {
        method: "POST",
        body: JSON.stringify(data),
      });
      if (responseData.success && responseData.data?.token) {
        localStorage.setItem("token", responseData.data.token);
        dispatch(setUser(null));
        toast.dismiss("login-error");
        toast.success("Đăng nhập thành công", { id: "login-success" });
        navigate(data.role === "teacher" ? "/teacher/dashboard" : "/home", {
          replace: true,
        });
      } else if (responseData.requiresEmailVerification) {
        const targetEmail = responseData.email || data.email;
        const details = responseData.data || null;
        setVerificationEmail(targetEmail);
        sessionStorage.setItem("pendingVerificationEmail", targetEmail);
        if (details?.expiresAt) {
          sessionStorage.setItem("emailVerificationExpiresAt", details.expiresAt);
        }
        if (details?.resendAvailableAt) {
          sessionStorage.setItem(
            "emailVerificationResendAvailableAt",
            details.resendAvailableAt
          );
        }
        toast.dismiss("login-error");
      } else {
        toast.error(thongBaoTiengViet(responseData.message), {
          id: "login-error",
        });
      }
    } catch (error) {
      toast.error("Không thể kết nối máy chủ", { id: "login-error" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!verificationEmail || isResending) return;
    setIsResending(true);
    try {
      const responseData = await apiRequest("/api/v1/user/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email: verificationEmail }),
      });
      if (!responseData.success) {
        toast.error(thongBaoTiengViet(responseData.message), {
          id: "login-error",
        });
        return;
      }

      const details = responseData.data || {};
      if (details.expiresAt) {
        sessionStorage.setItem("emailVerificationExpiresAt", details.expiresAt);
      }
      if (details.resendAvailableAt) {
        sessionStorage.setItem(
          "emailVerificationResendAvailableAt",
          details.resendAvailableAt
        );
      }
      toast.success(responseData.message, { id: "login-success" });
      navigate("/verify-email", {
        state: {
          email: verificationEmail,
          expiresAt: details.expiresAt,
          resendAvailableAt: details.resendAvailableAt,
        },
      });
    } catch (error) {
      toast.error("Không thể kết nối máy chủ", { id: "login-error" });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <ThemeProvider theme={defaultTheme}>
      <Container component="main" maxWidth="xs">
        <CssBaseline />
        <Box
          sx={{
            marginTop: 8,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <Avatar sx={{ m: 1, bgcolor: "secondary.main" }}>
            <LockOutlinedIcon />
          </Avatar>
          <Typography component="h1" variant="h5">
            Đăng nhập
          </Typography>
          {verificationEmail && (
            <Alert
              severity="warning"
              sx={{ mt: 2, width: "100%", alignItems: "center" }}
              action={
                <Button
                  color="inherit"
                  size="small"
                  onClick={handleResendVerification}
                  disabled={isResending}
                >
                  {isResending ? "Đang gửi..." : "Gửi lại mã"}
                </Button>
              }
            >
              Tài khoản chưa xác thực email. Hãy gửi mã đến{" "}
              <strong>{verificationEmail}</strong> để tiếp tục.
            </Alert>
          )}
          <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: 1 }}>
            <TextField
              margin="normal"
              required
              fullWidth
              id="email"
              label="Địa chỉ email"
              name="email"
              type="email"
              value={email}
              autoComplete="email"
              autoFocus
              onChange={handleEmailChange}
              error={!isValid}
              helperText={!isValid ? "Vui lòng nhập địa chỉ email hợp lệ" : ""}
            />
            <TextField
              margin="normal"
              required
              fullWidth
              name="password"
              label="Mật khẩu"
              type="password"
              id="password"
              autoComplete="current-password"
            />
            <InputLabel id="role-select-label" required className="mt-3">
              Vai trò
            </InputLabel>
            <Select
              labelId="role-select-label"
              id="role-select"
              name="role"
              value={role}
              required
              fullWidth
              onChange={handleChange}
              sx={{ height: "40px" }}
            >
              <MenuItem value="student">Sinh viên</MenuItem>
              <MenuItem value="teacher">Giảng viên</MenuItem>
            </Select>

            <Button
              type="submit"
              fullWidth
              variant="contained"
              disabled={isLoading}
              sx={{ mt: 3, mb: 2 }}
            >
              {isLoading ? "Đang đăng nhập..." : "Đăng nhập"}
            </Button>
            <Grid container justifyContent="space-between">
              <Grid item>
                <RouterLink
                  to="/admin/login"
                  style={{ fontSize: "0.85rem", textDecoration: "none", color: "#475569" }}
                >
                  Đăng nhập Quản trị viên
                </RouterLink>
              </Grid>
              <Grid item>
                <RouterLink to="/register" style={{ fontSize: "0.875rem" }}>
                  Chưa có tài khoản? Đăng ký
                </RouterLink>
              </Grid>
            </Grid>
          </Box>
        </Box>
        <Copyright sx={{ mt: 8, mb: 4 }} />
      </Container>
    </ThemeProvider>
  );
}

export { Login };