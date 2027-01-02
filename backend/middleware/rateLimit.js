// middleware/rateLimit.js — Rate-limit login, register, reset password, dan profil.
const rateLimit = require("express-rate-limit");

// Rate-limit login + register (PRD §8)
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Terlalu banyak permintaan. Coba lagi nanti." },
});

const profileLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Terlalu banyak percobaan perubahan profil/sandi. Coba lagi dalam 15 menit.",
  },
});

module.exports = { authLimiter, passwordResetLimiter, profileLimiter };
