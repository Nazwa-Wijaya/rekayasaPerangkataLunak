// routes/users.js — GET /api/users.
const express = require("express");
const db = require("../config/db");
const { sendServerErr, parsePagination } = require("../utils/sendErr");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// ==========================================
// 4b. USERS (admin: daftar mahasiswa/petugas untuk Data Master + chat)
// ==========================================
router.get("/api/users", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const { role, status, exclude_photos } = req.query;
    const includePhoto = exclude_photos !== "1" && exclude_photos !== "true";
    const cols = includePhoto
      ? "id, name, nim, prodi, username, role, verification_status, ktm_photo, rejected_reason, created_at"
      : "id, name, nim, prodi, username, role, verification_status, rejected_reason, created_at";

    let where = "WHERE 1=1";
    const params = [];
    if (role) {
      where += " AND role = ?";
      params.push(role);
    }
    if (status) {
      where += " AND verification_status = ?";
      params.push(status);
    }

    const pag = parsePagination(req.query);
    if (pag) {
      const [[countRow]] = await db.query(
        `SELECT COUNT(*) AS total FROM users ${where}`,
        params,
      );
      const total = Number(countRow?.total || 0);
      const [rows] = await db.query(
        `SELECT ${cols} FROM users ${where} ORDER BY created_at ASC LIMIT ? OFFSET ?`,
        [...params, pag.limit, pag.offset],
      );
      return res.json({
        success: true,
        data: rows,
        pagination: {
          page: pag.page,
          limit: pag.limit,
          total,
          totalPages: Math.ceil(total / pag.limit),
        },
      });
    }

    const [rows] = await db.query(
      `SELECT ${cols} FROM users ${where} ORDER BY created_at ASC`,
      params,
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    return sendServerErr(res, err, "Gagal memuat daftar pengguna.");
  }
});

module.exports = router;
