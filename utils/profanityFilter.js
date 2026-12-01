const BadWord = require("../models/badWordModel");

const DEFAULT_BAD_WORDS = [
  { word: "đụ", severity: "high" },
  { word: "địt", severity: "high" },
  { word: "lồn", severity: "high" },
  { word: "cặc", severity: "high" },
  { word: "buồi", severity: "high" },
  { word: "đéo", severity: "medium" },
  { word: "vãi lồn", severity: "high" },
  { word: "đm", severity: "medium" },
  { word: "vcl", severity: "medium" },
  { word: "ngu ngốc", severity: "low" },
  { word: "óc chó", severity: "high" },
  { word: "khốn nạn", severity: "medium" },
  { word: "fuck", severity: "high" },
  { word: "shit", severity: "medium" },
  { word: "bitch", severity: "high" },
];

function stripVietnameseTones(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function normalizeProfanityText(str) {
  return stripVietnameseTones(str)
    .replace(/[@4]/g, "a")
    .replace(/[3€]/g, "e")
    .replace(/[1!|]/g, "i")
    .replace(/[0]/g, "o")
    .replace(/[$5]/g, "s")
    .replace(/([a-z0-9])\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

let cachedWords = null;
let cacheLoadedAt = 0;

function invalidateBadWordCache() {
  cachedWords = null;
  cacheLoadedAt = 0;
}

async function ensureDefaultBadWords() {
  const count = await BadWord.countDocuments();
  if (count === 0) {
    const docs = DEFAULT_BAD_WORDS.map((item) => ({
      word: item.word,
      normalizedWord: normalizeProfanityText(item.word),
      severity: item.severity,
      isActive: true,
    }));
    await BadWord.insertMany(docs, { ordered: false }).catch(() => {});
  }
}

async function getActiveBadWords() {
  const now = Date.now();
  if (cachedWords && now - cacheLoadedAt < 15000) {
    return cachedWords;
  }

  await ensureDefaultBadWords();
  const rows = await BadWord.find({ isActive: true }).lean();
  cachedWords = rows.map((row) => ({
    word: row.word,
    normalized: normalizeProfanityText(row.word),
    severity: row.severity,
  }));
  cacheLoadedAt = now;
  return cachedWords;
}

function buildFlexiblePattern(normalizedWord) {
  const letters = normalizedWord.replace(/\s+/g, "").split("");
  if (letters.length === 0) return null;

  // Match spaced-out characters like "d . m" or repeated characters like "duuuu"
  const escapedParts = letters.map((ch) => {
    const esc = ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const variants = {
      a: "[aáàảãạăắằẳẵặâấầẩẫậ@4]+",
      d: "[dđ]+",
      e: "[eéèẻẽẹêếềểễệ3]+",
      i: "[iíìỉĩị1!|]+",
      o: "[oóòỏõọôốồổỗộơớờởỡợ0]+",
      u: "[uúùủũụưứừửữự]+",
      y: "[yýỳỷỹỵ]+",
      s: "[s$5]+",
    };
    return variants[ch] || `${esc}+`;
  });

  // Require word boundary around the whole match to avoid false positives in normal words
  const sep = "[\\s._*-]{0,2}";
  const body = escapedParts.join(sep);
  return new RegExp(`(^|[^\\p{L}\\p{N}])(${body})(?=[^\\p{L}\\p{N}]|$)`, "giu");
}

async function filterProfanity(rawText) {
  const original = String(rawText || "");
  if (!original.trim()) {
    return { filteredText: original, hasBadWords: false, matchedWords: [] };
  }

  const badWords = await getActiveBadWords();
  let filtered = original;
  const matched = [];

  for (const item of badWords) {
    if (!item.normalized) continue;
    const regex = buildFlexiblePattern(item.normalized);
    if (!regex) continue;

    let hit = false;
    filtered = filtered.replace(regex, (full, prefix) => {
      hit = true;
      return `${prefix}***`;
    });

    if (hit) {
      matched.push(item.word);
    }
  }

  return {
    filteredText: filtered,
    hasBadWords: matched.length > 0,
    matchedWords: [...new Set(matched)],
  };
}

module.exports = {
  stripVietnameseTones,
  normalizeProfanityText,
  invalidateBadWordCache,
  ensureDefaultBadWords,
  filterProfanity,
};
