// utils/sendErr.js — Respons error JSON & helper pagination.
const sendErr = (res, code, message) =>
  res.status(code).json({ success: false, message });

// Log error detail di server, tapi kirim pesan aman ke client (tidak bocor nama tabel/SQL)
const sendServerErr = (res, err, fallbackMessage = "Terjadi kesalahan pada server.") => {
  console.error("[SERVER ERROR]", err && err.stack ? err.stack : err);
  return res.status(500).json({ success: false, message: fallbackMessage });
};

// Parse query ?page=&limit= secara opsional (backward-compatible jika tidak dikirim)
const parsePagination = (query = {}, maxLimit = 200) => {
  const hasPagination = query.page !== undefined || query.limit !== undefined;
  if (!hasPagination) return null;
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || 20));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

module.exports = { sendErr, sendServerErr, parsePagination };
