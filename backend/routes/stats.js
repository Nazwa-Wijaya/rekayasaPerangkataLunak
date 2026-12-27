// routes/stats.js — Ringkasan statistik publik (hanya angka agregat, tanpa PII).
const express = require("express");
const db = require("../config/db");
const { sendServerErr } = require("../utils/sendErr");
const { expireStaleReports, archiveStaleFoundItems } = require("../utils/expireReports");

const router = express.Router();

router.get("/api/stats", async (req, res) => {
  try {
    await expireStaleReports();
    await archiveStaleFoundItems();

    const [[repStats]] = await db.query(
      `SELECT
         SUM(CASE WHEN status IN ('ACTIVE', 'FOUND') THEN 1 ELSE 0 END) AS activeReports,
         SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pendingReports,
         SUM(CASE WHEN status = 'RETURNED' THEN 1 ELSE 0 END) AS returnedReports
       FROM lost_reports`,
    );
    const [[foundStats]] = await db.query(
      `SELECT
         SUM(CASE WHEN status IN ('APPROVED', 'MATCHED') THEN 1 ELSE 0 END) AS officialFound,
         SUM(CASE WHEN status = 'PENDING_APPROVAL' THEN 1 ELSE 0 END) AS pendingFound,
         SUM(CASE WHEN status = 'RETURNED' THEN 1 ELSE 0 END) AS returnedFound,
         SUM(CASE WHEN status = 'ARCHIVED' THEN 1 ELSE 0 END) AS archivedFound
       FROM found_items`,
    );
    const [[returnStats]] = await db.query(
      "SELECT COUNT(*) AS totalReturns FROM returns",
    );

    const activeReports = Number(repStats?.activeReports || 0);
    const pendingReports = Number(repStats?.pendingReports || 0);
    const officialFound = Number(foundStats?.officialFound || 0);
    const pendingFound = Number(foundStats?.pendingFound || 0);
    const archivedFound = Number(foundStats?.archivedFound || 0);
    const returnedTotal = Math.max(
      Number(returnStats?.totalReturns || 0),
      Number(repStats?.returnedReports || 0),
    );

    res.json({
      success: true,
      data: {
        activeReports,
        officialFound,
        pendingReports,
        pendingFound,
        returnedTotal,
        archivedFound,
      },
    });
  } catch (err) {
    return sendServerErr(res, err, "Gagal memuat statistik layanan.");
  }
});

module.exports = router;
