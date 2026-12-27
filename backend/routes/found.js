// routes/found.js — Barang temuan (data penemu, loker, handover, arsip 30 hari, alasan tolak).
const express = require("express");
const db = require("../config/db");
const { sendErr, sendServerErr, parsePagination } = require("../utils/sendErr");
const { audit } = require("../utils/audit");
const { archiveStaleFoundItems } = require("../utils/expireReports");
const { requireAuth, optionalAuth, requireRole } = require("../middleware/auth");
const { body, validationResult } = require("express-validator");

const router = express.Router();

const PUBLIC_FOUND_STATUSES = ["APPROVED", "MATCHED", "RETURNED"];

// ==========================================
// 3. ROUTE BARANG TEMUAN (FOUND ITEMS)
// Label admin: "Laporan Barang Ditemukan Masuk"
// ==========================================
router.get("/api/found", optionalAuth, async (req, res) => {
  try {
    // Sinkronkan barang temuan APPROVED yang > 30 hari -> ARCHIVED
    await archiveStaleFoundItems();

    const { status, exclude_photos } = req.query;
    const isAdmin = req.auth && req.auth.role === "admin";
    const isPetugas = req.auth && req.auth.role === "petugas";
    const includePhoto = exclude_photos !== "1" && exclude_photos !== "true";
    const foundCols = includePhoto
      ? "f.*"
      : "f.id, f.category_id, f.item_name, f.color, f.brand, f.building, f.found_location, f.classroom_number, f.found_date, f.description, f.status, f.finder_name, f.finder_contact, f.storage_location, f.handover_status, f.rejected_reason, f.archived_at, f.received_by_id, f.received_by_name, f.approved_by_id, f.approved_at, f.created_at, f.updated_at";

    let where = "WHERE 1=1";
    const params = [];

    // Privasi:
    // - Admin: melihat semua status (termasuk PENDING_APPROVAL, REJECTED, ARCHIVED)
    // - Petugas: melihat barang publik + ARCHIVED + barang PENDING_APPROVAL/REJECTED yang ia input sendiri
    // - Publik / Mahasiswa: hanya melihat status APPROVED, MATCHED, RETURNED
    if (!isAdmin) {
      if (isPetugas) {
        where +=
          " AND (f.status IN ('APPROVED', 'MATCHED', 'RETURNED', 'ARCHIVED') OR f.received_by_id = ?)";
        params.push(req.auth.id);
      } else {
        where += " AND f.status IN ('APPROVED', 'MATCHED', 'RETURNED')";
      }
    }

    if (status) {
      if (!isAdmin && !isPetugas && !PUBLIC_FOUND_STATUSES.includes(status)) {
        return res.json({ success: true, data: [] });
      }
      where += " AND f.status = ?";
      params.push(status);
    }

    const baseFrom = `
      FROM found_items f
      JOIN categories c ON f.category_id = c.id
      ${where}
    `;

    const sanitizeRows = (rows) => {
      if (isAdmin || isPetugas) return rows;
      // Publik/mahasiswa tidak perlu melihat kontak pribadi penemu
      return rows.map((row) => ({
        ...row,
        finder_contact: null,
      }));
    };

    const pag = parsePagination(req.query);
    if (pag) {
      const [[countRow]] = await db.query(`SELECT COUNT(*) AS total ${baseFrom}`, params);
      const total = Number(countRow?.total || 0);
      const [rows] = await db.query(
        `SELECT ${foundCols}, c.name AS category_name
         ${baseFrom}
         ORDER BY f.created_at DESC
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
      `SELECT ${foundCols}, c.name AS category_name
       ${baseFrom}
       ORDER BY f.created_at DESC`,
      params,
    );
    res.json({ success: true, data: sanitizeRows(rows) });
  } catch (err) {
    return sendServerErr(res, err, "Gagal memuat daftar barang temuan.");
  }
});

// Tambah barang temuan (petugas/admin login)
router.post(
  "/api/found",
  requireAuth,
  requireRole("petugas", "admin"),
  [
    body("category_id").isInt({ min: 1 }),
    body("item_name").trim().notEmpty(),
    body("building").isIn(["Gedung A", "Gedung B"]),
    body("found_location").trim().notEmpty(),
    body("found_date").isDate(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return sendErr(
        res,
        400,
        "Data barang temuan belum lengkap / tidak valid.",
      );
    try {
      const {
        category_id,
        item_name,
        color,
        brand,
        building,
        found_location,
        classroom_number,
        found_date,
        description,
        photo,
        finder_name,
        finder_contact,
        storage_location,
      } = req.body;

      const isAdmin = req.auth.role === "admin";
      const status = isAdmin ? "APPROVED" : "PENDING_APPROVAL";
      const handoverStatus = isAdmin ? "AT_ADMIN" : "AT_PETUGAS";

      const [me] = await db.query("SELECT name FROM users WHERE id = ?", [
        req.auth.id,
      ]);
      const myName = (me[0] && me[0].name) || "Staf";

      const [result] = await db.query(
        `INSERT INTO found_items
        (category_id, item_name, color, brand, building, found_location, classroom_number, found_date, description, photo, status, finder_name, finder_contact, storage_location, handover_status, received_by_id, received_by_name, approved_by_id, approved_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          category_id,
          item_name,
          color || "",
          brand || "",
          building,
          found_location,
          classroom_number || null,
          found_date,
          description || "",
          photo || "",
          status,
          String(finder_name || "").trim() || null,
          String(finder_contact || "").trim() || null,
          String(storage_location || "").trim() || null,
          handoverStatus,
          req.auth.id,
          isAdmin ? "Admin Kemahasiswaan" : `Petugas - ${myName}`,
          isAdmin ? req.auth.id : null,
          isAdmin ? new Date() : null,
        ],
      );

      res.status(201).json({
        success: true,
        message: isAdmin
          ? "Barang temuan dicatat (APPROVED)."
          : "Barang temuan dicatat, menunggu ACC Admin.",
        id: result.insertId,
      });
    } catch (err) {
      return sendServerErr(res, err, "Gagal menyimpan data barang temuan.");
    }
  },
);

// ACC / tolak barang temuan (admin) — penolakan wajib menyertakan alasan
router.patch(
  "/api/found/:id/approve",
  requireAuth,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { approve, reason, storage_location, handover_status } = req.body;
      if (approve === false) {
        const cleanReason = String(reason || "").trim();
        if (!cleanReason) {
          return sendErr(res, 400, "Alasan penolakan barang temuan wajib diisi.");
        }
        const [result] = await db.query(
          "UPDATE found_items SET status = ?, rejected_reason = ? WHERE id = ?",
          ["REJECTED", cleanReason, req.params.id],
        );
        if (!result.affectedRows) {
          return sendErr(res, 404, "Barang temuan tidak ditemukan.");
        }
        await audit(
          req.auth.id,
          "found.reject",
          "found_items",
          req.params.id,
          cleanReason,
        );
        return res.json({
          success: true,
          message: "Laporan barang ditemukan ditolak.",
        });
      }

      const validHandover =
        handover_status === "AT_ADMIN" || handover_status === "AT_PETUGAS"
          ? handover_status
          : null;
      const cleanStorage =
        storage_location !== undefined ? String(storage_location || "").trim() || null : undefined;

      const fields = [
        "status = ?",
        "rejected_reason = NULL",
        "approved_by_id = ?",
        "approved_at = ?",
      ];
      const vals = ["APPROVED", req.auth.id, new Date()];
      if (cleanStorage !== undefined) {
        fields.push("storage_location = ?");
        vals.push(cleanStorage);
      }
      if (validHandover) {
        fields.push("handover_status = ?");
        vals.push(validHandover);
      }
      vals.push(req.params.id);

      const [result] = await db.query(
        `UPDATE found_items SET ${fields.join(", ")} WHERE id = ?`,
        vals,
      );
      if (!result.affectedRows) {
        return sendErr(res, 404, "Barang temuan tidak ditemukan.");
      }
      await audit(
        req.auth.id,
        "found.approve",
        "found_items",
        req.params.id,
        cleanStorage || null,
      );
      res.json({
        success: true,
        message: "Laporan barang ditemukan disetujui (ACC).",
      });
    } catch (err) {
      return sendServerErr(res, err, "Gagal memproses persetujuan barang temuan.");
    }
  },
);

// Konfirmasi serah terima fisik barang dari Petugas ke Kantor Admin + kode rak/loker
router.patch(
  "/api/found/:id/handover",
  requireAuth,
  requireRole("admin"),
  async (req, res) => {
    try {
      const storageLocation =
        req.body && req.body.storage_location !== undefined
          ? String(req.body.storage_location || "").trim() || null
          : undefined;

      const sql =
        storageLocation !== undefined
          ? "UPDATE found_items SET handover_status = 'AT_ADMIN', storage_location = ? WHERE id = ?"
          : "UPDATE found_items SET handover_status = 'AT_ADMIN' WHERE id = ?";
      const params =
        storageLocation !== undefined
          ? [storageLocation, req.params.id]
          : [req.params.id];

      const [result] = await db.query(sql, params);
      if (!result.affectedRows) {
        return sendErr(res, 404, "Barang temuan tidak ditemukan.");
      }
      await audit(
        req.auth.id,
        "found.handover",
        "found_items",
        req.params.id,
        storageLocation || null,
      );
      res.json({
        success: true,
        message: "Serah terima fisik dikonfirmasi. Barang kini tersimpan di Kantor Admin.",
      });
    } catch (err) {
      return sendServerErr(res, err, "Gagal mengonfirmasi serah terima fisik barang.");
    }
  },
);

// Arsipkan barang temuan (retensi >30 hari / manual oleh admin)
router.patch(
  "/api/found/:id/archive",
  requireAuth,
  requireRole("admin"),
  async (req, res) => {
    try {
      const [rows] = await db.query(
        "SELECT id, status FROM found_items WHERE id = ?",
        [req.params.id],
      );
      if (!rows.length) {
        return sendErr(res, 404, "Barang temuan tidak ditemukan.");
      }
      if (rows[0].status !== "APPROVED") {
        return sendErr(
          res,
          400,
          `Barang temuan berstatus ${rows[0].status} tidak dapat diarsipkan (harus APPROVED).`,
        );
      }
      await db.query(
        "UPDATE found_items SET status = 'ARCHIVED', archived_at = NOW() WHERE id = ?",
        [req.params.id],
      );
      await audit(
        req.auth.id,
        "found.archive",
        "found_items",
        req.params.id,
        req.body && req.body.reason ? String(req.body.reason).trim() : null,
      );
      res.json({
        success: true,
        message: "Barang temuan dipindahkan ke arsip (ARCHIVED).",
      });
    } catch (err) {
      return sendServerErr(res, err, "Gagal mengarsipkan barang temuan.");
    }
  },
);

module.exports = router;
