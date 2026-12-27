// Migrasi idempoten: upgrade skema database ke alur v2 tanpa menghapus data lama.
require("dotenv").config();
const db = require("./config/db");

async function addColumnIfMissing(sql) {
  try {
    await db.query(sql);
  } catch (e) {
    if (e.code === "ER_DUP_FIELDNAME") return;
    throw e;
  }
}

(async () => {
  try {
    // 1. lost_reports: alasan penolakan + jumlah perpanjangan masa aktif
    await addColumnIfMissing(
      "ALTER TABLE lost_reports ADD COLUMN rejected_reason TEXT NULL COMMENT 'Alasan penolakan laporan oleh admin' AFTER status",
    );
    await addColumnIfMissing(
      "ALTER TABLE lost_reports ADD COLUMN extension_count TINYINT NOT NULL DEFAULT 0 COMMENT 'Jumlah perpanjangan masa aktif (maks 2x)' AFTER rejected_reason",
    );

    // 2. found_items: tambah status ARCHIVED + data penemu + loker + handover + alasan tolak + arsip
    await db.query(
      "ALTER TABLE found_items MODIFY COLUMN status ENUM('PENDING_APPROVAL', 'APPROVED', 'MATCHED', 'RETURNED', 'REJECTED', 'ARCHIVED') NOT NULL DEFAULT 'PENDING_APPROVAL' COMMENT 'Status barang temuan'",
    );
    await addColumnIfMissing(
      "ALTER TABLE found_items ADD COLUMN finder_name VARCHAR(100) NULL COMMENT 'Nama penemu barang (opsional)' AFTER status",
    );
    await addColumnIfMissing(
      "ALTER TABLE found_items ADD COLUMN finder_contact VARCHAR(50) NULL COMMENT 'NIM / kontak penemu (opsional)' AFTER finder_name",
    );
    await addColumnIfMissing(
      "ALTER TABLE found_items ADD COLUMN storage_location VARCHAR(100) NULL COMMENT 'Lokasi rak/loker penyimpanan fisik' AFTER finder_contact",
    );
    await addColumnIfMissing(
      "ALTER TABLE found_items ADD COLUMN handover_status ENUM('AT_PETUGAS', 'AT_ADMIN') NOT NULL DEFAULT 'AT_ADMIN' COMMENT 'Posisi fisik barang' AFTER storage_location",
    );
    await addColumnIfMissing(
      "ALTER TABLE found_items ADD COLUMN rejected_reason TEXT NULL COMMENT 'Alasan penolakan barang temuan oleh admin' AFTER handover_status",
    );
    await addColumnIfMissing(
      "ALTER TABLE found_items ADD COLUMN archived_at DATETIME NULL COMMENT 'Waktu diarsipkan (>30 hari tidak diambil)' AFTER rejected_reason",
    );

    // 3. returns: dukung klaim langsung barang temuan tanpa laporan kehilangan
    await db.query(
      "ALTER TABLE returns MODIFY COLUMN lost_report_id INT NULL COMMENT 'ID laporan kehilangan yang dikembalikan (NULL jika klaim langsung barang temuan)'",
    );
    await db.query(
      "ALTER TABLE returns MODIFY COLUMN user_id INT NULL COMMENT 'ID mahasiswa pemilik barang (NULL jika klaim langsung tanpa akun pelapor)'",
    );

    console.log("Migrasi workflow v2 selesai.");
  } catch (e) {
    console.error("Migrasi workflow v2 gagal:", e.message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
})();
