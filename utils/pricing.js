const crypto = require("crypto");

/**
 * Quy đổi giá trị học phí sang VNĐ chuẩn.
 * Hỗ trợ dữ liệu cũ dùng đơn vị Cá (< 10.000 => quy đổi 1 Cá = 1.000 VNĐ)
 * hoặc dữ liệu mới đã nhập trực tiếp bằng VNĐ (>= 10.000 hoặc có explicitVnd).
 */
function resolveVndPrice(rawAmount, explicitVnd = 0) {
  const explicit = Number(explicitVnd || 0);
  if (Number.isFinite(explicit) && explicit > 0) {
    return Math.round(explicit);
  }
  const raw = Number(rawAmount || 0);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  if (raw >= 10000) return Math.round(raw);
  return Math.round(raw * 1000);
}

/**
 * Tính số lượng token phải trả từ VNĐ ở phía Backend.
 * Trả về cả chuỗi hiển thị (vd "40.000000") lẫn đơn vị nhỏ nhất (wei/units) dạng chuỗi integer.
 */
function calculateTokenQuote(amountVnd, vndPerToken, decimals = 6) {
  const vnd = Number(amountVnd || 0);
  const rate = Number(vndPerToken || 25000);
  if (!Number.isFinite(vnd) || vnd <= 0 || !Number.isFinite(rate) || rate <= 0) {
    return { tokenAmount: "0", tokenAmountUnits: "0" };
  }
  const scale = BigInt(10) ** BigInt(decimals);
  // Làm tròn chính xác theo số nguyên: ceil(vnd * 10^decimals / rate)
  const vndScaled = BigInt(Math.round(vnd)) * scale;
  const rateInt = BigInt(Math.round(rate));
  const units = (vndScaled + rateInt - 1n) / rateInt;

  const whole = units / scale;
  const frac = units % scale;
  const fracStr = frac.toString().padStart(decimals, "0").replace(/0+$/, "");
  const tokenAmount = fracStr ? `${whole.toString()}.${fracStr}` : whole.toString();

  return {
    tokenAmount,
    tokenAmountUnits: units.toString(),
  };
}

function generateOrderCode(prefix = "DA4-ORD") {
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `${prefix}-${stamp}-${rand}`;
}

module.exports = {
  resolveVndPrice,
  calculateTokenQuote,
  generateOrderCode,
};
