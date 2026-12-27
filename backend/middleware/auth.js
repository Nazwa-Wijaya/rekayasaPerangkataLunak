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

const signToken = (user) =>
  jwt.sign(
    {
      id: user.id,
      role: user.role,
      nim: user.nim || null,
      username: user.username || null,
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
    req.auth = jwt.verify(token, JWT_SECRET);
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
    req.auth = jwt.verify(token, JWT_SECRET);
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

module.exports = { signToken, requireAuth, optionalAuth, requireRole };
