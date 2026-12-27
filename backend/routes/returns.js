// routes/returns.js — Pengembalian (mendukung matched return & klaim langsung barang temuan).
const express = require("express");
const db = require("../config/db");
const { sendErr, sendServerErr, parsePagination } = require("../utils/sendErr");
const { audit } = require("../utils/audit");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// ==========================================
// 4e. RETURNS (lengkap: cek 5 poin + data pengambil + direct claim)
// ==========================================
router.get("/api/returns", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const { lost_report_id, found_item_id, exclude_photos } = req.query;
    const includePhoto = exclude_photos !== "1" && exclude_photos !== "true";
    const cols = includePhoto
      ? "*"
      : "id, lost_report_id, found_item_id, user_id, verified_by_id, returned_at, check_1_details, check_2_contents, check_3_proof, check_4_identity, check_5_signed, notes, taker_name, taker_nim, taker_prodi, taker_phone";

    let where = "WHERE 1=1";
    const params = [];
    if (lost_report_id) {
      where += " AND lost_report_id = ?";
      params.push(lost_report_id);
    }
    if (found_item_id) {
      where += " AND found_item_id = ?";
      params.push(found_item_id);
    }

    const pag = parsePagination(req.query);
    if (pag) {
      const [[countRow]] = await db.query(
        `SELECT COUNT(*) AS total FROM returns ${where}`,
        params,
      );
      const total = Number(countRow?.total || 0);
      const [rows] = await db.query(
        `SELECT ${cols} FROM returns ${where} ORDER BY returned_at DESC LIMIT ? OFFSET ?`,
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
      `SELECT ${cols} FROM returns ${where} ORDER BY returned_at DESC`,
      params,
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    return sendServerErr(res, err, "Gagal memuat riwayat pengembalian.");
  }
});

router.post(
  "/api/returns",
  requireAuth,
  requireRole("admin"),
  async (req, res) => {
    const {
      lost_report_id,
      found_item_id,
      user_id,
      notes,
      taker_name,
      taker_nim,
      taker_prodi,
      taker_phone,
      taker_photo,
      taker_receipt,
      taker_selfie,
      check_1_details,
      check_2_contents,
      check_3_proof,
      check_4_identity,
      check_5_signed,
    } = req.body;

    const isDirectClaim = !lost_report_id;
    if (!lost_report_id && !found_item_id) {
      return sendErr(
        res,
        400,
        "Data pengembalian belum lengkap (sertakan laporan hilang atau barang temuan).",
      );
    }

    if (
      isDirectClaim &&
      (!String(taker_name || "").trim() ||
        !String(taker_nim || "").trim() ||
        !String(taker_prodi || "").trim() ||
        !String(taker_phone || "").trim())
    ) {
      return sendErr(
        res,
        400,
        "Klaim langsung wajib melengkapi nama, NIM, program studi, dan nomor HP pengambil.",
      );
    }

    if (!isDirectClaim && !user_id) {
      return sendErr(res, 400, "Data pengembalian belum lengkap (user_id wajib diisi).");
    }

    // Validasi ketat: seluruh 5 poin verifikasi WAJIB eksplisit true
    const allChecked =
      check_1_details === true &&
      check_2_contents === true &&
      check_3_proof === true &&
      check_4_identity === true &&
      check_5_signed === true;
    if (!allChecked) {
      return sendErr(
        res,
        400,
        "Semua 5 poin verifikasi kepemilikan wajib dicentang (true) sebelum barang diserahkan.",
      );
    }

    let conn;
    try {
      conn = await db.getConnection();
      await conn.beginTransaction();

      if (lost_report_id) {
        const [repRows] = await conn.query(
          "SELECT id, status FROM lost_reports WHERE id = ? FOR UPDATE",
          [lost_report_id],
        );
        if (!repRows.length) {
          await conn.rollback();
          return sendErr(res, 404, "Laporan kehilangan tidak ditemukan.");
        }
        if (!["ACTIVE", "FOUND"].includes(repRows[0].status)) {
          await conn.rollback();
          return sendErr(
            res,
            400,
            `Laporan berstatus ${repRows[0].status} tidak dapat diproses pengembaliannya.`,
          );
        }
      }

      if (found_item_id) {
        const [foundRows] = await conn.query(
          "SELECT id, status FROM found_items WHERE id = ? FOR UPDATE",
          [found_item_id],
        );
        if (!foundRows.length) {
          await conn.rollback();
          return sendErr(res, 404, "Barang temuan tidak ditemukan.");
        }
        if (!["APPROVED", "MATCHED"].includes(foundRows[0].status)) {
          await conn.rollback();
          return sendErr(
            res,
            400,
            `Barang temuan berstatus ${foundRows[0].status} tidak dapat diserahkan.`,
          );
        }
      }

      const [r] = await conn.query(
        `INSERT INTO returns
        (lost_report_id, found_item_id, user_id, verified_by_id, notes,
         taker_name, taker_nim, taker_prodi, taker_phone, taker_photo, taker_receipt, taker_selfie,
         check_1_details, check_2_contents, check_3_proof, check_4_identity, check_5_signed)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          lost_report_id || null,
          found_item_id || null,
          user_id || null,
          req.auth.id,
          notes || null,
          String(taker_name || "").trim() || null,
          String(taker_nim || "").trim() || null,
          String(taker_prodi || "").trim() || null,
          String(taker_phone || "").trim() || null,
          taker_photo || null,
          taker_receipt || null,
          taker_selfie || null,
          true,
          true,
          true,
          true,
          true,
        ],
      );
      if (lost_report_id) {
        await conn.query("UPDATE lost_reports SET status = ? WHERE id = ?", [
          "RETURNED",
          lost_report_id,
        ]);
      }
      if (found_item_id) {
        await conn.query("UPDATE found_items SET status = ? WHERE id = ?", [
          "RETURNED",
          found_item_id,
        ]);
      }

      await conn.commit();

      await audit(
        req.auth.id,
        isDirectClaim ? "return.direct_claim" : "return.create",
        "returns",
        r.insertId,
        notes || null,
      );
      res.status(201).json({
        success: true,
        message: isDirectClaim
          ? "Barang temuan diserahkan melalui klaim langsung (RETURNED)."
          : "Barang diserahkan (RETURNED).",
        id: r.insertId,
      });
    } catch (err) {
      if (conn) {
        try {
          await conn.rollback();
        } catch (_) {}
      }
      return sendServerErr(res, err, "Gagal menyimpan berita acara pengembalian.");
    } finally {
      if (conn) conn.release();
    }
  },
);

module.exports = router;
