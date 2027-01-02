// backend/app.js — Perakitan Express (tanpa listen).
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

// Di belakang reverse proxy (Vercel), percayai 1 hop proxy agar req.ip & rate-limiter akurat
app.set("trust proxy", 1);

// Konfigurasi CORS: gunakan CORS_ORIGIN (dipisah koma) di produksi bila diset
const allowedOrigins = String(process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Izinkan request non-browser (server-to-server / curl) atau bila allowlist belum diset (dev)
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin tidak diizinkan oleh kebijakan CORS."));
    },
  }),
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.use(express.static(path.join(__dirname, "../frontend")));

app.use(require("./routes/prodi"));
app.use(require("./routes/categories"));
app.use(require("./routes/stats"));
app.use(require("./routes/reports"));
app.use(require("./routes/found"));
app.use(require("./routes/matches"));
app.use(require("./routes/returns"));
app.use(require("./routes/auth"));
app.use(require("./routes/users"));
app.use(require("./routes/deletes"));
app.use(require("./routes/messages"));
app.use(require("./routes/uploads"));

// Centralized error handler agar error tak terduga tidak membocorkan detail internal
app.use((err, req, res, next) => {
  if (err && /CORS/i.test(err.message || "")) {
    return res.status(403).json({ success: false, message: err.message });
  }
  console.error("[UNHANDLED ERROR]", err && err.stack ? err.stack : err);
  return res
    .status(500)
    .json({ success: false, message: "Terjadi kesalahan pada server." });
});

module.exports = app;
