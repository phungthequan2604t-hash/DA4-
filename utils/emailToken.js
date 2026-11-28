const crypto = require("crypto");

function hashToken(rawValue) {
  return crypto.createHash("sha256").update(String(rawValue || "")).digest("hex");
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 999999));
}

function generateResetToken() {
  return crypto.randomBytes(24).toString("hex");
}

module.exports = {
  hashToken,
  generateOtpCode,
  generateResetToken,
};

