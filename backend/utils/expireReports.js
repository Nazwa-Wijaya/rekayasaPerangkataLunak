// utils/expireReports.js — Sinkronisasi otomatis status EXPIRED (>3 hari) & ARCHIVED (>30 hari).
const db = require("../config/db");

/**
 * Mengubah status laporan kehilangan dari ACTIVE menjadi EXPIRED
 * apabila melewati expired_at (approved_at + 3 hari).
 * Aman dipanggil pada setiap pembacaan/pencocokan (kompatibel serverless Vercel).
 */
async function expireStaleReports(executor = db) {
  try {
    const [res] = await executor.query(
      "UPDATE lost_reports SET status = 'EXPIRED' WHERE status = 'ACTIVE' AND expired_at IS NOT NULL AND expired_at < NOW()",
    );
    return res && res.affectedRows ? res.affectedRows : 0;
  } catch (err) {
    console.warn("[expireStaleReports] gagal:", err.message);
    return 0;
  }
}

/**
 * Mengubah status barang temuan dari APPROVED menjadi ARCHIVED
 * apabila tidak kunjung diambil lebih dari 30 hari sejak disetujui.
 */
async function archiveStaleFoundItems(executor = db) {
  try {
    const [res] = await executor.query(
      "UPDATE found_items SET status = 'ARCHIVED', archived_at = NOW() WHERE status = 'APPROVED' AND approved_at IS NOT NULL AND approved_at < DATE_SUB(NOW(), INTERVAL 30 DAY)",
    );
    return res && res.affectedRows ? res.affectedRows : 0;
  } catch (err) {
    console.warn("[archiveStaleFoundItems] gagal:", err.message);
    return 0;
  }
}

module.exports = { expireStaleReports, archiveStaleFoundItems };
