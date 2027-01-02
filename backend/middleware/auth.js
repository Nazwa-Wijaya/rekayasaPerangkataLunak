const jwt = require("jsonwebtoken");

const isProd = process.env.NODE_ENV === "production";
const JWT_SECRET =
  process.env.JWT_SECRET ||
  (isProd
    ? (() => {
        throw new Error(
          "JWT_SECRET wajib diset di environment variable pada mode production.",
        );
      })()
    : "lost-found-dev-secret-GANTI-DI-PRODUKSI");

if (!process.env.JWT_SECRET && !isProd) {
  console.warn(
    "[WARN] JWT_SECRET belum diset di .env — menggunakan fallback development. WAJIB set JWT_SECRET di produksi.",
  );
}

const JWT_EXPIRES = process.env.JWT_EXPIRES || "12h";

// Peta pencabutan token in-memory per user (presisi milidetik via claim iat_ms)
const revokedBeforeByUser = new Map();

function revokeUserTokens(userId) {
  revokedBeforeByUser.set(Number(userId), Date.now());
}

function clearRevokedUserTokens(userId) {
  revokedBeforeByUser.delete(Number(userId));
}

const signToken = (user) =>
  jwt.sign(
    {
      id: user.id,
      role: user.role,
      nim: user.nim || null,
      username: user.username || null,
      iat_ms: Date.now(),
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES },
  );

// Ekstrak token dari Authorization: Bearer <token>.
// Query string ?token=... HANYA diizinkan pada route gambar /uploads/ (untuk tag <img>).
function extractToken(req, allowQuery = false) {
  const hdr = req.headers.authorization || "";
  if (hdr.startsWith("Bearer ")) return hdr.slice(7);
  if (allowQuery && req.query && req.query.token) {
    return String(req.query.token);
  }
  return null;
}

// Wajib login
function requireAuth(req, res, next) {
  const isUploadRoute =
    typeof req.path === "string" &&
    (req.path.startsWith("/uploads/") || req.path.startsWith("/backend/uploads/"));
  const token = extractToken(req, isUploadRoute);
  if (!token) {
    return res
      .status(401)
      .json({ success: false, message: "Token tidak ditemukan. Silakan masuk." });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const revokedBefore = revokedBeforeByUser.get(Number(payload.id));
    if (revokedBefore) {
      const issuedMs = payload.iat_ms || (payload.iat ? payload.iat * 1000 : 0);
      if (issuedMs < revokedBefore) {
        return res.status(401).json({
          success: false,
          message: "Kata sandi baru saja diubah. Silakan masuk ulang.",
        });
      }
    }
    req.auth = payload;
    return next();
  } catch (err) {
    return res
      .status(401)
      .json({ success: false, message: "Sesi kedaluwarsa. Silakan masuk ulang." });
  }
}

// Opsional login: jika ada token valid, isi req.auth; jika tidak ada/invalid, lanjut sebagai publik
function optionalAuth(req, res, next) {
  const token = extractToken(req, false);
  if (!token) {
    req.auth = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const revokedBefore = revokedBeforeByUser.get(Number(payload.id));
    const issuedMs = payload.iat_ms || (payload.iat ? payload.iat * 1000 : 0);
    req.auth = revokedBefore && issuedMs < revokedBefore ? null : payload;
  } catch (_) {
    req.auth = null;
  }
  return next();
}

// Batasi peran, contoh: requireRole('admin')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return res
        .status(403)
        .json({ success: false, message: "Anda tidak memiliki izin untuk aksi ini." });
    }
    return next();
  };
}

module.exports = {
  signToken,
  requireAuth,
  optionalAuth,
  requireRole,
  revokeUserTokens,
  clearRevokedUserTokens,
};
