const nodemailer = require("nodemailer");

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function getTransporter() {
  const user = process.env.EMAIL_USER ? process.env.EMAIL_USER.trim() : "";
  const pass = process.env.EMAIL_PASS ? process.env.EMAIL_PASS.trim() : "";

  if (!user || !pass) {
    const error = new Error("EMAIL_USER và EMAIL_PASS chưa được cấu hình trong file .env");
    error.code = "EMAIL_NOT_CONFIGURED";
    throw error;
  }

  // Cấu hình transporter với host/port rõ ràng hoặc service gmail
  return nodemailer.createTransport({
    service: "gmail",
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user,
      pass: pass.replace(/\s+/g, ""), // Xóa khoảng trắng nếu người dùng dán mật khẩu ứng dụng có dấu cách
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

async function sendVerificationEmail({ to, name, code }) {
  const user = process.env.EMAIL_USER ? process.env.EMAIL_USER.trim() : "";
  const pass = process.env.EMAIL_PASS ? process.env.EMAIL_PASS.trim() : "";
  const safeName = escapeHtml(name || "bạn");

  // Nếu chưa cấu hình Gmail, bật chế độ DEV in OTP ra terminal
  if (!user || !pass) {
    console.log("\n=======================================================");
    console.log(" [DEV MODE] CHƯA CẤU HÌNH GMAIL SMTP (EMAIL_USER / EMAIL_PASS)");
    console.log(` Gửi mã OTP xác thực email đến: ${to}`);
    console.log(` Tên người nhận: ${name || "Người dùng"}`);
    console.log(` MÃ XÁC THỰC OTP: >>> ${code} <<< (Hiệu lực: 5 phút)`);
    console.log("=======================================================\n");
    return { devMode: true, messageId: "dev-mock-id", code };
  }

  const transporter = getTransporter();

  try {
    const info = await transporter.sendMail({
      from: `"Hệ thống đặt lịch hẹn" <${user}>`,
      to,
      subject: "Xác thực tài khoản – Hệ thống đặt lịch hẹn",
      text: `Xin chào ${name || "bạn"}, mã xác thực tài khoản của bạn là ${code}. Mã có hiệu lực trong 5 phút. Nếu bạn không yêu cầu đăng ký, hãy bỏ qua email này.`,
      html: `<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:32px 16px;background:#f1f5f9;font-family:Arial,sans-serif;color:#0f172a">
    <table role="presentation" style="width:100%;max-width:560px;margin:0 auto;border-collapse:collapse;background:#fff;border-radius:16px;overflow:hidden">
      <tr><td style="padding:28px 32px;background:#2563eb;color:#fff">
        <div style="font-size:13px;letter-spacing:1px;text-transform:uppercase;opacity:.9">Hệ thống đặt lịch hẹn</div>
        <h1 style="margin:10px 0 0;font-size:23px">Xác thực tài khoản</h1>
      </td></tr>
      <tr><td style="padding:32px">
        <p style="margin:0 0 12px;font-size:16px">Xin chào ${safeName},</p>
        <p style="margin:0 0 24px;line-height:1.6;color:#475569">Vui lòng nhập mã bên dưới để xác thực địa chỉ email và hoàn tất đăng ký.</p>
        <div style="padding:18px;text-align:center;border-radius:12px;background:#eff6ff;color:#1d4ed8;font-size:34px;font-weight:700;letter-spacing:10px">${code}</div>
        <p style="margin:20px 0 0;line-height:1.6;color:#475569">Mã xác thực có hiệu lực trong <strong>5 phút</strong> và chỉ sử dụng được một lần.</p>
        <p style="margin:24px 0 0;font-size:13px;color:#64748b">Nếu bạn không yêu cầu đăng ký, vui lòng bỏ qua email này.</p>
      </td></tr>
      <tr><td style="padding:18px 32px;background:#f8fafc;color:#64748b;font-size:12px">Email tự động từ Hệ thống đặt lịch hẹn. Vui lòng không trả lời email này.</td></tr>
    </table>
  </body>
</html>`,
    });
    console.log(`[EmailService] OTP email sent successfully to ${to}. MessageId: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error(`[EmailService] Error sending email to ${to}:`, error.message);
    throw error;
  }
}

module.exports = { sendVerificationEmail, getTransporter };
