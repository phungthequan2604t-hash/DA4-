import { thongBaoTiengViet } from "../utils/vi";
import { apiRequest } from "../utils/api";
import * as React from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import CssBaseline from "@mui/material/CssBaseline";
import TextField from "@mui/material/TextField";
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
import { useNavigate, Link as RouterLink } from "react-router-dom";
import toast from "react-hot-toast";
import { useState } from "react";

function Copyright(props) {
  return (
    <Typography variant="body2" color="text.secondary" align="center" {...props}>
      {'Copyright © '}
      <Link color="inherit" href="https://mui.com/">
        Hệ thống đặt lịch hẹn giảng viên
      </Link>{' '}
      {new Date().getFullYear()}
      {'.'}
    </Typography>
  );
}

// TODO remove, this demo shouldn't need to reset the theme.

const defaultTheme = createTheme();

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("student");
  const [speciality, setSpeciality] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (event) => {
    setRole(event.target.value);
    if (event.target.value !== "teacher") {
      setSpeciality("");
    }
  };

  const navigate = useNavigate();
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      toast.error("Vui lòng nhập đầy đủ họ tên, email và mật khẩu", {
        id: "register-error",
      });
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp", { id: "register-error" });
      return;
    }
    if (!role) {
      toast.error("Vui lòng chọn vai trò", { id: "register-error" });
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
        role,
        ...(role === "teacher" && speciality.trim()
          ? { speciality: speciality.trim() }
          : {}),
      };
      const responseData = await apiRequest("/api/v1/user/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (responseData.success) {
        const verificationData = responseData.data || {};
        sessionStorage.setItem("pendingVerificationEmail", verificationData.email || email.trim());
        if (verificationData.expiresAt) {
          sessionStorage.setItem("emailVerificationExpiresAt", verificationData.expiresAt);
        }
        if (verificationData.resendAvailableAt) {
          sessionStorage.setItem("emailVerificationResendAvailableAt", verificationData.resendAvailableAt);
        }
        toast.success(responseData.message || "Mã xác thực đã được gửi đến email của bạn.", {
          id: "register-success",
        });
        navigate("/verify-email", {
          replace: true,
          state: {
            email: verificationData.email || email.trim(),
            expiresAt: verificationData.expiresAt,
            resendAvailableAt: verificationData.resendAvailableAt,
            otpCode: verificationData.otpCode,
          },
        });
      } else {
        toast.error(thongBaoTiengViet(responseData.message), {
          id: "register-error",
        });
      }
    } catch (error) {
      toast.error("Không thể kết nối đến máy chủ (cổng 5000). Vui lòng kiểm tra backend.", {
        id: "register-error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ThemeProvider theme={defaultTheme}>
      <Container component="main" maxWidth="xs">
        <CssBaseline />
        <Box
          sx={{
            marginTop: "20px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <Avatar sx={{ m: 1, bgcolor: "secondary.main" }}>
            <LockOutlinedIcon />
          </Avatar>
          <Typography component="h1" variant="h5">
            Đăng ký
          </Typography>
          <Box component="form" onSubmit={handleSubmit} noValidate>
            <TextField
              margin="dense"
              required
              fullWidth
              id="name"
              label="Họ và tên"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="Name"
              autoFocus
            />
            <TextField
              margin="dense"
              required
              fullWidth
              id="email"
              label="Địa chỉ email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
            <TextField
              margin="dense"
              required
              fullWidth
              name="password"
              label="Mật khẩu"
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
            <TextField
              margin="dense"
              required
              fullWidth
              name="confirmPassword"
              label="Xác nhận mật khẩu"
              type="password"
              id="confirmPassword"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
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

            {role === "teacher" && (
              <TextField
                margin="dense"
                fullWidth
                id="speciality"
                label="Chuyên môn"
                name="speciality"
                value={speciality}
                onChange={(e) => setSpeciality(e.target.value)}
                sx={{ mt: 2 }}
              />
            )}
            <Button
              type="submit"
              fullWidth
              variant="contained"
              disabled={isLoading}
              sx={{ mt: 3, mb: 2 }}
            >
              {isLoading ? "Đang đăng ký..." : "Đăng ký"}
            </Button>
            <Grid item>
              <RouterLink to="/login" style={{ fontSize: "0.875rem" }}>
                Đã có tài khoản? Đăng nhập
              </RouterLink>
            </Grid>
          </Box>
        </Box>
        <Copyright sx={{ mt: 8, mb: 4 }} />
      </Container>
    </ThemeProvider>
  );
}


export {Register}

// function Login(){
//   return (
//       <div>
//           Login page
//       </div>
//   )
// }

// export { Login }

// function Register(){
//     return (
//         <div>
//             Register Now
//         </div>
//     )
// }

// export {Register}


