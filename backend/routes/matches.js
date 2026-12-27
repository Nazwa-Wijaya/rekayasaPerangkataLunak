// routes/matches.js — Pencocokan & pembatalan match / verifikasi gagal (transaksional).
const express = require("express");
const db = require("../config/db");
const { sendErr, sendServerErr, parsePagination } = require("../utils/sendErr");
const { audit } = require("../utils/audit");
const { expireStaleReports } = require("../utils/expireReports");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// ==========================================
// 4. MATCH (admin, catat audit)
// ==========================================
router.get("/api/matches", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const pag = parsePagination(req.query);
    if (pag) {
      const [[countRow]] = await db.query("SELECT COUNT(*) AS total FROM matches");
      const total = Number(countRow?.total || 0);
      const [rows] = await db.query(
        "SELECT * FROM matches ORDER BY matched_at DESC LIMIT ? OFFSET ?",
        [pag.limit, pag.offset],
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

    const [rows] = await db.query("SELECT * FROM matches ORDER BY matched_at DESC");
    res.json({ success: true, data: rows });
  } catch (err) {
    return sendServerErr(res, err, "Gagal memuat data pencocokan.");
  }
});

router.post(
  "/api/matches",
  requireAuth,
  requireRole("admin"),
  async (req, res) => {
    const { lost_report_id, found_item_id, notes } = req.body;
    if (!lost_report_id || !found_item_id) {
      return sendErr(res, 400, "Pilih laporan hilang dan barang temuan.");
    }

    let conn;
    try {
      conn = await db.getConnection();
      await conn.beginTransaction();

      // Pastikan status EXPIRED sudah terbaru sebelum validasi
      await expireStaleReports(conn);

      const [repRows] = await conn.query(
        "SELECT id, status FROM lost_reports WHERE id = ? FOR UPDATE",
        [lost_report_id],
      );
      if (!repRows.length) {
        await conn.rollback();
        return sendErr(res, 404, "Laporan kehilangan tidak ditemukan.");
      }
      if (repRows[0].status !== "ACTIVE") {
        await conn.rollback();
        return sendErr(
          res,
          400,
          `Laporan kehilangan berstatus ${repRows[0].status} dan tidak dapat dicocokkan (harus ACTIVE).`,
        );
      }

      const [foundRows] = await conn.query(
        "SELECT id, status FROM found_items WHERE id = ? FOR UPDATE",
        [found_item_id],
      );
      if (!foundRows.length) {
        await conn.rollback();
        return sendErr(res, 404, "Barang temuan tidak ditemukan.");
      }
      if (foundRows[0].status !== "APPROVED") {
        await conn.rollback();
        return sendErr(
          res,
          400,
          `Barang temuan berstatus ${foundRows[0].status} dan tidak dapat dicocokkan (harus APPROVED).`,
        );
      }

      const [r] = await conn.query(
        "INSERT INTO matches (lost_report_id, found_item_id, matched_by_id, notes) VALUES (?, ?, ?, ?)",
        [lost_report_id, found_item_id, req.auth.id, notes || null],
      );
      await conn.query("UPDATE lost_reports SET status = ? WHERE id = ?", [
        "FOUND",
        lost_report_id,
      ]);
      await conn.query("UPDATE found_items SET status = ? WHERE id = ?", [
        "MATCHED",
        found_item_id,
      ]);

      await conn.commit();

      await audit(
        req.auth.id,
        "match.create",
        "matches",
        r.insertId,
        notes || null,
      );
      res.status(201).json({
        success: true,
        message: "Berhasil dicocokkan.",
        id: r.insertId,
      });
    } catch (err) {
      if (conn) {
        try {
          await conn.rollback();
        } catch (_) {}
      }
      return sendServerErr(res, err, "Gagal menyimpan data pencocokan.");
    } finally {
      if (conn) conn.release();
    }
  },
);

// Cabang "Kepemilikan Valid? -> Tidak": batalkan match, kembalikan status barang & laporan
router.post(
  "/api/matches/unmatch",
  requireAuth,
  requireRole("admin"),
  async (req, res) => {
    const { lost_report_id, reason } = req.body;
    const cleanReason = String(reason || "").trim();
    if (!lost_report_id) {
      return sendErr(res, 400, "lost_report_id wajib diisi.");
    }
    if (!cleanReason) {
      return sendErr(res, 400, "Alasan kegagalan verifikasi / pembatalan match wajib diisi.");
    }

    let conn;
    try {
      conn = await db.getConnection();
      await conn.beginTransaction();

      const [repRows] = await conn.query(
        "SELECT id, status, expired_at FROM lost_reports WHERE id = ? FOR UPDATE",
        [lost_report_id],
      );
      if (!repRows.length) {
        await conn.rollback();
        return sendErr(res, 404, "Laporan kehilangan tidak ditemukan.");
      }
      if (repRows[0].status !== "FOUND") {
        await conn.rollback();
        return sendErr(
          res,
          400,
          `Laporan berstatus ${repRows[0].status} tidak dapat dibatalkan match-nya (harus FOUND).`,
        );
      }

      const [matchRows] = await conn.query(
        "SELECT id, found_item_id FROM matches WHERE lost_report_id = ? ORDER BY matched_at DESC LIMIT 1",
        [lost_report_id],
      );

      const rep = repRows[0];
      const nextReportStatus =
        rep.expired_at && new Date(rep.expired_at) < new Date()
          ? "EXPIRED"
          : "ACTIVE";

      await conn.query("UPDATE lost_reports SET status = ? WHERE id = ?", [
        nextReportStatus,
        lost_report_id,
      ]);

      let unmatchedFoundId = null;
      if (matchRows.length) {
        unmatchedFoundId = matchRows[0].found_item_id;
        await conn.query(
          "UPDATE found_items SET status = 'APPROVED' WHERE id = ? AND status = 'MATCHED'",
          [unmatchedFoundId],
        );
        await conn.query("DELETE FROM matches WHERE id = ?", [matchRows[0].id]);
      }

      await conn.commit();

      await audit(
        req.auth.id,
        "return.verification_failed",
        "lost_reports",
        lost_report_id,
        cleanReason,
      );
      res.json({
        success: true,
        message: `Match dibatalkan. Laporan kembali ${nextReportStatus} dan barang temuan kembali APPROVED.`,
        report_status: nextReportStatus,
        found_item_id: unmatchedFoundId,
      });
    } catch (err) {
      if (conn) {
        try {
          await conn.rollback();
        } catch (_) {}
      }
      return sendServerErr(res, err, "Gagal membatalkan pencocokan barang.");
    } finally {
      if (conn) conn.release();
    }
  },
);

module.exports = router;
