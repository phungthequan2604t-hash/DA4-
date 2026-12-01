const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const UPLOAD_DIR = path.join(__dirname, "..", "uploads");

const ALLOWED_MIME_EXT = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/wav": ".wav",
  "audio/wave": ".wav",
  "audio/webm": ".webm",
  "audio/ogg": ".ogg",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
};

function saveBase64Upload(dataUrl, prefix = "file") {
  const match = String(dataUrl || "").match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Định dạng file tải lên không hợp lệ");
  }

  const mime = match[1].toLowerCase().trim();
  const ext = ALLOWED_MIME_EXT[mime];
  if (!ext) {
    throw new Error(
      "Chỉ hỗ trợ ảnh (JPG, PNG, WEBP), PDF hoặc file ghi âm (MP3, WAV, WEBM, OGG, M4A)"
    );
  }

  const buffer = Buffer.from(match[2], "base64");
  const isAudio = mime.startsWith("audio/");
  const maxBytes = isAudio ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new Error(
      `Dung lượng file phải lớn hơn 0 và tối đa ${isAudio ? "10MB" : "5MB"}`
    );
  }

  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }

  const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
  const fullPath = path.join(UPLOAD_DIR, fileName);
  fs.writeFileSync(fullPath, buffer);

  return `/uploads/${fileName}`;
}

module.exports = {
  UPLOAD_DIR,
  saveBase64Upload,
};
