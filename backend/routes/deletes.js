// routes/deletes.js — Hapus per-item.
const express = require("express");
const db = require("../config/db");
const { sendErr, sendServerErr } = require("../utils/sendErr");
const { audit } = require("../utils/audit");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// ==========================================
// 4c. HAPUS LAPORAN / TEMUAN (hapus per-item + audit)
// ==========================================
router.delete(
  "/api/reports/:id",
  requireAuth,
  requireRole("admin"),
  async (req, res) => {
    try {
      const [result] = await db.query("DELETE FROM lost_reports WHERE id = ?", [
        req.params.id,
      ]);
      if (!result.affectedRows) {
        return sendErr(res, 404, "Laporan kehilangan tidak ditemukan.");
      }
      await audit(
        req.auth.id,
        "report.delete",
        "lost_reports",
        req.params.id,
        null,
      );
      res.json({ success: true, message: "Laporan kehilangan dihapus." });
    } catch (err) {
      return sendServerErr(res, err, "Gagal menghapus laporan kehilangan.");
    }
  },
);

router.delete(
  "/api/found/:id",
  requireAuth,
  requireRole("admin", "petugas"),
  async (req, res) => {
    try {
      if (req.auth.role === "petugas") {
        const [rows] = await db.query(
          "SELECT received_by_id FROM found_items WHERE id = ?",
          [req.params.id],
        );
        if (!rows.length) return sendErr(res, 404, "Data tidak ditemukan.");
        if (rows[0].received_by_id !== req.auth.id)
          return sendErr(
            res,
            403,
            "Anda hanya boleh menghapus barang yang Anda terima.",
          );
      }
      const [result] = await db.query("DELETE FROM found_items WHERE id = ?", [
        req.params.id,
      ]);
      if (!result.affectedRows) {
        return sendErr(res, 404, "Barang temuan tidak ditemukan.");
      }
      await audit(
        req.auth.id,
        "found.delete",
        "found_items",
        req.params.id,
        null,
      );
      res.json({ success: true, message: "Barang temuan dihapus." });
    } catch (err) {
      return sendServerErr(res, err, "Gagal menghapus barang temuan.");
    }
  },
);

module.exports = router;
