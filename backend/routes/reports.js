// routes/reports.js — Laporan hilang (alasan penolakan + perpanjangan maks 2x).
const express = require("express");
const db = require("../config/db");
const { sendErr, sendServerErr, parsePagination } = require("../utils/sendErr");
const { audit } = require("../utils/audit");
const { expireStaleReports } = require("../utils/expireReports");
const { requireAuth, optionalAuth, requireRole } = require("../middleware/auth");
const { body, validationResult } = require("express-validator");

const router = express.Router();

const PUBLIC_REPORT_STATUSES = ["ACTIVE", "FOUND", "RETURNED", "EXPIRED"];
const REDACTED_DESC_NOTICE =
  "Dirahasiakan untuk verifikasi kepemilikan (hanya tampil untuk pemilik & admin).";
const MAX_REPORT_EXTENSIONS = 2;

// ==========================================
// 2. ROUTE LAPORAN KEHILANGAN (LOST REPORTS)
// Label admin: "Laporan Barang Hilang Masuk"
// ==========================================
router.get("/api/reports", optionalAuth, async (req, res) => {
  try {
    // Sinkronkan laporan ACTIVE yang sudah melewati batas 3 hari -> EXPIRED
    await expireStaleReports();

    const { status, user_id, exclude_photos } = req.query;
    const isAdmin = req.auth && req.auth.role === "admin";
    const authUserId = req.auth ? Number(req.auth.id) : null;
    const requestedOwnReports =
      req.auth &&
      req.auth.role === "user" &&
      user_id !== undefined &&
      Number(user_id) === authUserId;

    const includePhoto = exclude_photos !== "1" && exclude_photos !== "true";
    const reportCols = includePhoto
      ? "r.*"
      : "r.id, r.user_id, r.category_id, r.item_name, r.color, r.brand, r.building, r.lost_location, r.classroom_number, r.lost_date, r.description, r.status, r.rejected_reason, r.extension_count, r.approved_at, r.expired_at, r.created_at, r.updated_at";

    let where = "WHERE 1=1";
    const params = [];

    // Privasi: publik & non-pemilik hanya boleh melihat status forum publik (bukan PENDING/REJECTED)
    if (!isAdmin && !requestedOwnReports) {
      where += " AND r.status IN ('ACTIVE', 'FOUND', 'RETURNED', 'EXPIRED')";
    }

    if (status) {
      if (!isAdmin && !requestedOwnReports && !PUBLIC_REPORT_STATUSES.includes(status)) {
        return res.json({ success: true, data: [] });
      }
      where += " AND r.status = ?";
      params.push(status);
    }

    if (user_id) {
      // Non-admin hanya boleh memfilter user_id miliknya sendiri
      if (!isAdmin && Number(user_id) !== authUserId) {
        return sendErr(res, 403, "Anda tidak memiliki izin melihat laporan milik pengguna lain.");
      }
      where += " AND r.user_id = ?";
      params.push(user_id);
    }

    const baseFrom = `
      FROM lost_reports r
      JOIN categories c ON r.category_id = c.id
      JOIN users u ON r.user_id = u.id
      ${where}
    `;

    const sanitizeRows = (rows) =>
      rows.map((row) => {
        const isOwner = authUserId !== null && Number(row.user_id) === authUserId;
        if (isAdmin || isOwner) return row;
        // Sembunyikan ciri khusus rahasia & NIM untuk mencegah penyalahgunaan klaim
        return {
          ...row,
          nim: null,
          description: REDACTED_DESC_NOTICE,
        };
      });

    const pag = parsePagination(req.query);
    if (pag) {
      const [[countRow]] = await db.query(`SELECT COUNT(*) AS total ${baseFrom}`, params);
      const total = Number(countRow?.total || 0);
      const [rows] = await db.query(
        `SELECT ${reportCols}, c.name AS category_name, u.name AS user_name, u.nim, u.prodi
         ${baseFrom}
         ORDER BY r.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, pag.limit, pag.offset],
      );
      return res.json({
        success: true,
        data: sanitizeRows(rows),
        pagination: {
          page: pag.page,
          limit: pag.limit,
          total,
          totalPages: Math.ceil(total / pag.limit),
        },
      });
    }

    const [rows] = await db.query(
      `SELECT ${reportCols}, c.name AS category_name, u.name AS user_name, u.nim, u.prodi
       ${baseFrom}
       ORDER BY r.created_at DESC`,
      params,
    );
    res.json({ success: true, data: sanitizeRows(rows) });
  } catch (err) {
    return sendServerErr(res, err, "Gagal memuat daftar laporan kehilangan.");
  }
});

// Tambah laporan kehilangan baru (mahasiswa login)
router.post(
  "/api/reports",
  requireAuth,
  requireRole("user"),
  [
    body("category_id").isInt({ min: 1 }),
    body("item_name").trim().notEmpty(),
    body("color").trim().notEmpty(),
    body("building").isIn(["Gedung A", "Gedung B"]),
    body("lost_location").trim().notEmpty(),
    body("lost_date").isDate(),
    body("description").trim().notEmpty(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return sendErr(res, 400, "Data laporan belum lengkap / tidak valid.");

    try {
      const {
        category_id,
        item_name,
        color,
        brand,
        building,
        lost_location,
        classroom_number,
        lost_date,
        description,
        photo,
      } = req.body;

      const [result] = await db.query(
        `INSERT INTO lost_reports
        (user_id, category_id, item_name, color, brand, building, lost_location, classroom_number, lost_date, description, photo, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
        [
          req.auth.id,
          category_id,
          item_name,
          color,
          brand || "",
          building,
          lost_location,
          classroom_number || null,
          lost_date,
          description,
          photo || "",
        ],
      );

      res.status(201).json({
        success: true,
        message: "Laporan barang hilang diterima, menunggu verifikasi Admin.",
        id: result.insertId,
      });
    } catch (err) {
      return sendServerErr(res, err, "Gagal menyimpan laporan kehilangan.");
    }
  },
);

// ACC / tolak laporan hilang (admin) — penolakan wajib menyertakan alasan
router.patch(
  "/api/reports/:id/approve",
  requireAuth,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { approve, reason } = req.body;
      const isReject = approve === false;
      const cleanReason = String(reason || "").trim();

      if (isReject && !cleanReason) {
        return sendErr(res, 400, "Alasan penolakan laporan wajib diisi.");
      }

      const status = isReject ? "REJECTED" : "ACTIVE";
      const now = new Date();
      const expired = new Date(now);
      expired.setDate(expired.getDate() + 3);

      const [result] = await db.query(
        "UPDATE lost_reports SET status = ?, rejected_reason = ?, approved_at = ?, expired_at = ? WHERE id = ?",
        isReject
          ? [status, cleanReason, null, null, req.params.id]
          : [status, null, now, expired, req.params.id],
      );

      if (!result.affectedRows) {
        return sendErr(res, 404, "Laporan kehilangan tidak ditemukan.");
      }

      await audit(
        req.auth.id,
        isReject ? "report.reject" : "report.approve",
        "lost_reports",
        req.params.id,
        isReject ? cleanReason : null,
      );
      res.json({
        success: true,
        message: isReject
          ? "Laporan barang hilang ditolak."
          : "Laporan barang hilang disetujui, aktif 3 hari di forum.",
      });
    } catch (err) {
      return sendServerErr(res, err, "Gagal memproses persetujuan laporan.");
    }
  },
);

// Perpanjang masa aktif laporan +3 hari (pemilik atau admin, maks 2x)
router.patch(
  "/api/reports/:id/extend",
  requireAuth,
  requireRole("user", "admin"),
  async (req, res) => {
    try {
      const [rows] = await db.query(
        "SELECT id, user_id, status, extension_count FROM lost_reports WHERE id = ?",
        [req.params.id],
      );
      if (!rows.length) {
        return sendErr(res, 404, "Laporan kehilangan tidak ditemukan.");
      }
      const row = rows[0];
      if (req.auth.role === "user" && Number(row.user_id) !== Number(req.auth.id)) {
        return sendErr(res, 403, "Anda hanya dapat memperpanjang laporan milik sendiri.");
      }
      if (!["EXPIRED", "ACTIVE"].includes(row.status)) {
        return sendErr(
          res,
          400,
          `Laporan berstatus ${row.status} tidak dapat diperpanjang.`,
        );
      }
      const currentCount = Number(row.extension_count || 0);
      if (currentCount >= MAX_REPORT_EXTENSIONS) {
        return sendErr(
          res,
          400,
          "Batas maksimal perpanjangan laporan (2 kali) sudah tercapai.",
        );
      }

      const nextCount = currentCount + 1;
      await db.query(
        "UPDATE lost_reports SET status = 'ACTIVE', expired_at = DATE_ADD(NOW(), INTERVAL 3 DAY), extension_count = ? WHERE id = ?",
        [nextCount, req.params.id],
      );
      await audit(
        req.auth.id,
        "report.extend",
        "lost_reports",
        req.params.id,
        `Perpanjangan ke-${nextCount}`,
      );
      res.json({
        success: true,
        message: `Masa aktif laporan diperpanjang +3 hari (${nextCount}/${MAX_REPORT_EXTENSIONS}).`,
        extension_count: nextCount,
      });
    } catch (err) {
      return sendServerErr(res, err, "Gagal memperpanjang masa aktif laporan.");
    }
  },
);

module.exports = router;
