const mysql = require('mysql2/promise');
require('dotenv').config();

// Pilih mode database: DB_MODE=local memakai LOCAL_DB_* (Laragon/XAMPP lokal),
// selain itu (default / Vercel) memakai DB_* (cloud/Aiven).
const isLocalMode = String(process.env.DB_MODE || '').trim().toLowerCase() === 'local';

const dbConfig = isLocalMode
  ? {
      host: process.env.LOCAL_DB_HOST || 'localhost',
      user: process.env.LOCAL_DB_USER || 'root',
      password: process.env.LOCAL_DB_PASSWORD ?? '',
      database: process.env.LOCAL_DB_NAME || 'lost_and_found_kampus',
      port: Number(process.env.LOCAL_DB_PORT) || 3306,
      waitForConnections: true,
      enableKeepAlive: true,
      connectionLimit: 10,
      queueLimit: 0,
    }
  : {
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'lost_and_found_kampus',
      port: Number(process.env.DB_PORT) || 3306,
      waitForConnections: true,
      enableKeepAlive: true,
      connectionLimit: 10,
      queueLimit: 0,
    };

// Jika mode cloud terhubung ke provider TLS (Aiven / TiDB Cloud / PlanetScale) atau DB_SSL=true, aktifkan SSL
const hostLower = String(dbConfig.host || '').toLowerCase();
const needsCloudSsl =
  hostLower.includes('aivencloud.com') ||
  hostLower.includes('tidbcloud.com') ||
  hostLower.includes('psdb.cloud') ||
  String(process.env.DB_SSL || '').trim().toLowerCase() === 'true';

if (!isLocalMode && needsCloudSsl) {
  dbConfig.ssl = { rejectUnauthorized: false };
}

const pool = mysql.createPool(dbConfig);

// Uji koneksi awal (lewati saat automated test)
if (process.env.NODE_ENV !== 'test') {
  pool.getConnection()
    .then((conn) => {
      console.log(
        `✓ Terhubung ke database MySQL [${isLocalMode ? 'LOCAL' : 'CLOUD'}] (${dbConfig.host}:${dbConfig.port} / ${dbConfig.database})`,
      );
      conn.release();
    })
    .catch((err) => {
      console.error(
        `✗ Gagal koneksi ke database [${isLocalMode ? 'LOCAL' : 'CLOUD'}]:`,
        err.message,
      );
    });
}

module.exports = pool;
