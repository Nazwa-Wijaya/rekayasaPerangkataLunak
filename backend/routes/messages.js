// routes/messages.js — Chat Mahasiswa <-> Admin.
const express = require("express");
const db = require("../config/db");
const { sendErr, sendServerErr, parsePagination } = require("../utils/sendErr");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// ==========================================
// 4d. CHAT / PESAN (hanya Mahasiswa & Admin; Petugas tidak diizinkan mengakses)
// ==========================================
router.get(
  "/api/messages",
  requireAuth,
  requireRole("user", "admin"),
  async (req, res) => {
    try {
      const { user_id } = req.query;
      let where = "WHERE 1=1";
      const params = [];
      if (req.auth.role === "user") {
        where += " AND m.user_id = ?";
        params.push(req.auth.id);
      } else if (user_id) {
        where += " AND m.user_id = ?";
        params.push(user_id);
      }

      const pag = parsePagination(req.query);
      let q = `SELECT m.*, r.item_name AS report_name FROM messages m LEFT JOIN lost_reports r ON m.report_id = r.id ${where} ORDER BY m.created_at ASC`;

      if (pag) {
        const [[countRow]] = await db.query(
          `SELECT COUNT(*) AS total FROM messages m ${where}`,
          params,
        );
        const total = Number(countRow?.total || 0);
        const [rows] = await db.query(`${q} LIMIT ? OFFSET ?`, [
          ...params,
          pag.limit,
          pag.offset,
        ]);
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

      const [rows] = await db.query(q, params);
      res.json({ success: true, data: rows });
    } catch (err) {
      return sendServerErr(res, err, "Gagal memuat pesan chat.");
    }
  },
);

router.post(
  "/api/messages",
  requireAuth,
  requireRole("user", "admin"),
  async (req, res) => {
    try {
      const text = String(req.body.message || req.body.text || "").trim();
      const reportId = req.body.report_id || req.body.rid || null;
      let uid = req.body.user_id || null;
      if (req.auth.role === "user") uid = req.auth.id;
      if (!uid) return sendErr(res, 400, "Pilih mahasiswa tujuan chat.");
      if (!text) return sendErr(res, 400, "Pesan tidak boleh kosong.");
      const [r] = await db.query(
        "INSERT INTO messages (user_id, sender_role, sender_id, report_id, message) VALUES (?, ?, ?, ?, ?)",
        [
          uid,
          req.auth.role === "admin" ? "admin" : "user",
          req.auth.id,
          reportId,
          text,
        ],
      );
      res.status(201).json({ success: true, id: r.insertId });
    } catch (err) {
      return sendServerErr(res, err, "Gagal mengirim pesan.");
    }
  },
);

router.patch(
  "/api/messages/read",
  requireAuth,
  requireRole("user", "admin"),
  async (req, res) => {
    try {
      const { user_id } = req.body;
      const uid = req.auth.role === "admin" ? user_id : req.auth.id;
      if (!uid) return sendErr(res, 400, "user_id wajib diisi.");
      const other = req.auth.role === "admin" ? "user" : "admin";
      await db.query(
        "UPDATE messages SET is_read = TRUE WHERE user_id = ? AND sender_role = ?",
        [uid, other],
      );
      res.json({ success: true });
    } catch (err) {
      return sendServerErr(res, err, "Gagal memperbarui status baca pesan.");
    }
  },
);

module.exports = router;
