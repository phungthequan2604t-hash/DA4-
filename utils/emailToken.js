const crypto = require("crypto");

function hashToken(rawValue) {
  return crypto.createHash("sha256").update(String(rawValue || "")).digest("hex");
}

function generateOtpCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, "0");
}

function hashOtp(code) {
  const secret = process.env.OTP_HASH_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("OTP_HASH_SECRET or JWT_SECRET must be configured");
  }
  return crypto.createHmac("sha256", secret).update(String(code)).digest("hex");
}

function verifyOtp(code, expectedHash) {
  if (!/^[a-f0-9]{64}$/i.test(String(expectedHash || ""))) {
    return false;
  }
  const actualHash = Buffer.from(hashOtp(code), "hex");
  const storedHash = Buffer.from(expectedHash, "hex");
  return actualHash.length === storedHash.length &&
    crypto.timingSafeEqual(actualHash, storedHash);
}

function generateResetToken() {
  return crypto.randomBytes(24).toString("hex");
}

module.exports = {
  hashToken,
  generateOtpCode,
  hashOtp,
  verifyOtp,
  generateResetToken,
};

