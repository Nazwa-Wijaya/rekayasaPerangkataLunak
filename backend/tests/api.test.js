const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-minimal-32-karakter-aman";

// Mock DB sebelum require app agar test berjalan cepat & tanpa MySQL aktif
const db = require("../config/db");

let queryHandler = async () => [[]];
let txCalls = [];

db.query = async (sql, params = []) => queryHandler(sql, params, "pool");
db.getConnection = async () => {
  const conn = {
    async beginTransaction() {
      txCalls.push("BEGIN");
    },
    async query(sql, params = []) {
      txCalls.push(sql.trim().split(/\s+/).slice(0, 3).join(" "));
      return queryHandler(sql, params, "tx");
    },
    async commit() {
      txCalls.push("COMMIT");
    },
    async rollback() {
      txCalls.push("ROLLBACK");
    },
    release() {
      txCalls.push("RELEASE");
    },
  };
  return conn;
};

const app = require("../app");
const { signToken } = require("../middleware/auth");

let server;
let baseUrl;

function request(path, { method = "GET", token, body } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload;
    if (body !== undefined) {
      payload = JSON.stringify(body);
      headers["Content-Type"] = "application/json";
      headers["Content-Length"] = Buffer.byteLength(payload);
    }
    const req = http.request(url, { method, headers }, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

const adminToken = signToken({ id: 5, role: "admin", username: "admin" });
const petugasToken = signToken({ id: 4, role: "petugas", username: "petugas" });
const userToken = signToken({ id: 1, role: "user", nim: "2211001" });

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

beforeEach(() => {
  txCalls = [];
  queryHandler = async () => [[]];
});

describe("Keamanan & Privasi Endpoint", () => {
  it("GET /api/reports publik memicu auto-expire dan menyembunyikan NIM & deskripsi rahasia", async () => {
    let expireTriggered = false;
    let statusFiltered = false;

    queryHandler = async (sql) => {
      if (sql.includes("UPDATE lost_reports SET status = 'EXPIRED'")) {
        expireTriggered = true;
        return [{ affectedRows: 1 }];
      }
      if (sql.includes("r.status IN ('ACTIVE', 'FOUND', 'RETURNED', 'EXPIRED')")) {
        statusFiltered = true;
      }
      return [[
        {
          id: 1,
          user_id: 2,
          item_name: "Dompet Hitam",
          status: "ACTIVE",
          nim: "2211014",
          description: "Ada stiker rahasia di dalam",
        },
      ]];
    };

    const res = await request("/api/reports");
    assert.equal(res.status, 200);
    assert.equal(expireTriggered, true);
    assert.equal(statusFiltered, true);
    assert.equal(res.body.data[0].nim, null);
    assert.match(res.body.data[0].description, /Dirahasiakan/);
  });

  it("GET /api/reports admin tetap melihat NIM & deskripsi asli", async () => {
    queryHandler = async (sql) => {
      if (sql.includes("UPDATE lost_reports SET status = 'EXPIRED'")) {
        return [{ affectedRows: 0 }];
      }
      return [[
        {
          id: 1,
          user_id: 2,
          item_name: "Dompet Hitam",
          status: "PENDING",
          nim: "2211014",
          description: "Ada stiker rahasia di dalam",
        },
      ]];
    };

    const res = await request("/api/reports", { token: adminToken });
    assert.equal(res.status, 200);
    assert.equal(res.body.data[0].nim, "2211014");
    assert.equal(res.body.data[0].description, "Ada stiker rahasia di dalam");
  });

  it("GET /api/found publik hanya menampilkan status APPROVED/MATCHED/RETURNED dan menyembunyikan kontak penemu", async () => {
    let sawPublicFilter = false;
    queryHandler = async (sql) => {
      if (sql.includes("UPDATE found_items SET status = 'ARCHIVED'")) {
        return [{ affectedRows: 0 }];
      }
      if (sql.includes("f.status IN ('APPROVED', 'MATCHED', 'RETURNED')")) {
        sawPublicFilter = true;
      }
      return [[{ id: 102, item_name: "Tumbler", status: "APPROVED", finder_contact: "081234567890" }]];
    };

    const res = await request("/api/found");
    assert.equal(res.status, 200);
    assert.equal(sawPublicFilter, true);
    assert.equal(res.body.data[0].finder_contact, null);
  });

  it("GET /api/messages menolak role petugas (403)", async () => {
    const res = await request("/api/messages", { token: petugasToken });
    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  it("Query string ?token=... ditolak pada endpoint API biasa (401)", async () => {
    const res = await request(`/api/users?token=${encodeURIComponent(adminToken)}`);
    assert.equal(res.status, 401);
  });
});

describe("Validasi Status, Transaksi DB, & Pagination", () => {
  it("POST /api/matches menolak laporan yang bukan ACTIVE dan melakukan rollback", async () => {
    queryHandler = async (sql) => {
      if (sql.includes("UPDATE lost_reports SET status = 'EXPIRED'")) {
        return [{ affectedRows: 0 }];
      }
      if (sql.includes("FROM lost_reports WHERE id = ?")) {
        return [[{ id: 10, status: "EXPIRED" }]];
      }
      return [[]];
    };

    const res = await request("/api/matches", {
      method: "POST",
      token: adminToken,
      body: { lost_report_id: 10, found_item_id: 101 },
    });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /EXPIRED/);
    assert.ok(txCalls.includes("BEGIN"));
    assert.ok(txCalls.includes("ROLLBACK"));
    assert.ok(txCalls.includes("RELEASE"));
  });

  it("POST /api/matches sukses dengan transaksi COMMIT jika ACTIVE + APPROVED", async () => {
    queryHandler = async (sql) => {
      if (sql.includes("UPDATE lost_reports SET status = 'EXPIRED'")) {
        return [{ affectedRows: 0 }];
      }
      if (sql.includes("FROM lost_reports WHERE id = ?")) {
        return [[{ id: 1, status: "ACTIVE" }]];
      }
      if (sql.includes("FROM found_items WHERE id = ?")) {
        return [[{ id: 102, status: "APPROVED" }]];
      }
      if (sql.includes("INSERT INTO matches")) {
        return [{ insertId: 77 }];
      }
      return [{ affectedRows: 1 }];
    };

    const res = await request("/api/matches", {
      method: "POST",
      token: adminToken,
      body: { lost_report_id: 1, found_item_id: 102, notes: "Cocok" },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.id, 77);
    assert.ok(txCalls.includes("BEGIN"));
    assert.ok(txCalls.includes("COMMIT"));
    assert.ok(txCalls.includes("RELEASE"));
  });

  it("POST /api/returns menolak jika 5 checklist verifikasi tidak lengkap", async () => {
    const res = await request("/api/returns", {
      method: "POST",
      token: adminToken,
      body: {
        lost_report_id: 1,
        user_id: 1,
        check_1_details: true,
        check_2_contents: true,
      },
    });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /5 poin verifikasi/);
  });

  it("PATCH /api/reports/:id/approve mengembalikan 404 bila ID tidak ditemukan", async () => {
    queryHandler = async () => [{ affectedRows: 0 }];
    const res = await request("/api/reports/9999/approve", {
      method: "PATCH",
      token: adminToken,
      body: { approve: true },
    });
    assert.equal(res.status, 404);
  });

  it("GET /api/reports?page=1&limit=2 mengembalikan metadata pagination", async () => {
    queryHandler = async (sql) => {
      if (sql.includes("UPDATE lost_reports SET status = 'EXPIRED'")) {
        return [{ affectedRows: 0 }];
      }
      if (sql.includes("SELECT COUNT(*) AS total")) {
        return [[{ total: 5 }]];
      }
      return [[{ id: 1, user_id: 1, item_name: "Kunci", status: "ACTIVE", nim: "2211001", description: "Biru" }]];
    };

    const res = await request("/api/reports?page=1&limit=2", { token: userToken });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.pagination, {
      page: 1,
      limit: 2,
      total: 5,
      totalPages: 3,
    });
  });

  it("Error SQL internal tidak bocor ke response JSON", async () => {
    queryHandler = async () => {
      throw new Error("ER_NO_SUCH_TABLE: Table 'lost_and_found_kampus.categories' doesn't exist");
    };
    const res = await request("/api/categories");
    assert.equal(res.status, 500);
    assert.equal(res.body.success, false);
    assert.doesNotMatch(res.body.message, /ER_NO_SUCH_TABLE|lost_and_found_kampus/);
  });
});

describe("Alur Kerja v2 (Stats, Alasan Tolak, Perpanjang, Handover, Arsip, Unmatch, Klaim Langsung)", () => {
  it("GET /api/stats mengembalikan ringkasan agregat tanpa PII", async () => {
    let expiredChecked = false;
    let archiveChecked = false;
    queryHandler = async (sql) => {
      if (sql.includes("UPDATE lost_reports SET status = 'EXPIRED'")) {
        expiredChecked = true;
        return [{ affectedRows: 0 }];
      }
      if (sql.includes("UPDATE found_items SET status = 'ARCHIVED'")) {
        archiveChecked = true;
        return [{ affectedRows: 0 }];
      }
      if (sql.includes("FROM lost_reports")) {
        return [[{ activeReports: 3, pendingReports: 2, returnedReports: 4 }]];
      }
      if (sql.includes("FROM found_items")) {
        return [[{ officialFound: 5, pendingFound: 1, returnedFound: 2, archivedFound: 1 }]];
      }
      if (sql.includes("FROM returns")) {
        return [[{ totalReturns: 6 }]];
      }
      return [[]];
    };

    const res = await request("/api/stats");
    assert.equal(res.status, 200);
    assert.equal(expiredChecked, true);
    assert.equal(archiveChecked, true);
    assert.deepEqual(res.body.data, {
      activeReports: 3,
      officialFound: 5,
      pendingReports: 2,
      pendingFound: 1,
      returnedTotal: 6,
      archivedFound: 1,
    });
  });

  it("PATCH /api/reports/:id/approve menolak approve=false tanpa alasan (400) dan menyimpan rejected_reason bila diisi", async () => {
    const bad = await request("/api/reports/1/approve", {
      method: "PATCH",
      token: adminToken,
      body: { approve: false },
    });
    assert.equal(bad.status, 400);
    assert.match(bad.body.message, /Alasan penolakan/);

    let savedParams = null;
    queryHandler = async (sql, params) => {
      if (sql.includes("UPDATE lost_reports SET status = ?, rejected_reason = ?")) {
        savedParams = params;
        return [{ affectedRows: 1 }];
      }
      return [{ insertId: 1 }];
    };

    const ok = await request("/api/reports/1/approve", {
      method: "PATCH",
      token: adminToken,
      body: { approve: false, reason: "Data barang tidak jelas" },
    });
    assert.equal(ok.status, 200);
    assert.equal(savedParams[0], "REJECTED");
    assert.equal(savedParams[1], "Data barang tidak jelas");
  });

  it("PATCH /api/reports/:id/extend memperpanjang EXPIRED +3 hari dan menolak bila sudah 2x", async () => {
    queryHandler = async (sql) => {
      if (sql.includes("SELECT id, user_id, status, extension_count")) {
        return [[{ id: 1, user_id: 1, status: "EXPIRED", extension_count: 1 }]];
      }
      return [{ affectedRows: 1 }];
    };

    const ok = await request("/api/reports/1/extend", {
      method: "PATCH",
      token: userToken,
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.extension_count, 2);

    queryHandler = async (sql) => {
      if (sql.includes("SELECT id, user_id, status, extension_count")) {
        return [[{ id: 1, user_id: 1, status: "EXPIRED", extension_count: 2 }]];
      }
      return [[]];
    };

    const maxed = await request("/api/reports/1/extend", {
      method: "PATCH",
      token: userToken,
    });
    assert.equal(maxed.status, 400);
    assert.match(maxed.body.message, /2 kali/);
  });

  it("PATCH /api/found/:id/handover dan PATCH /api/found/:id/archive bekerja dengan benar", async () => {
    queryHandler = async (sql) => {
      if (sql.includes("UPDATE found_items SET handover_status = 'AT_ADMIN'")) {
        return [{ affectedRows: 1 }];
      }
      if (sql.includes("SELECT id, status FROM found_items")) {
        return [[{ id: 103, status: "APPROVED" }]];
      }
      return [{ affectedRows: 1 }];
    };

    const ho = await request("/api/found/103/handover", {
      method: "PATCH",
      token: adminToken,
      body: { storage_location: "Rak B-02" },
    });
    assert.equal(ho.status, 200);

    const ar = await request("/api/found/103/archive", {
      method: "PATCH",
      token: adminToken,
      body: { reason: "Retensi >30 hari" },
    });
    assert.equal(ar.status, 200);
  });

  it("POST /api/matches/unmatch mengembalikan status laporan & barang secara transaksional", async () => {
    let updatedReportStatus = null;
    let updatedFoundStatus = false;
    let deletedMatch = false;

    queryHandler = async (sql, params) => {
      if (sql.includes("SELECT id, status, expired_at FROM lost_reports")) {
        return [[{ id: 3, status: "FOUND", expired_at: new Date(Date.now() + 86400000).toISOString() }]];
      }
      if (sql.includes("SELECT id, found_item_id FROM matches")) {
        return [[{ id: 1, found_item_id: 101 }]];
      }
      if (sql.includes("UPDATE lost_reports SET status = ?")) {
        updatedReportStatus = params[0];
        return [{ affectedRows: 1 }];
      }
      if (sql.includes("UPDATE found_items SET status = 'APPROVED'")) {
        updatedFoundStatus = true;
        return [{ affectedRows: 1 }];
      }
      if (sql.includes("DELETE FROM matches")) {
        deletedMatch = true;
        return [{ affectedRows: 1 }];
      }
      return [{ insertId: 99 }];
    };

    const res = await request("/api/matches/unmatch", {
      method: "POST",
      token: adminToken,
      body: { lost_report_id: 3, reason: "Ciri khusus tidak cocok saat verifikasi" },
    });
    assert.equal(res.status, 200);
    assert.equal(updatedReportStatus, "ACTIVE");
    assert.equal(updatedFoundStatus, true);
    assert.equal(deletedMatch, true);
    assert.ok(txCalls.includes("BEGIN"));
    assert.ok(txCalls.includes("COMMIT"));
    assert.ok(txCalls.includes("RELEASE"));
  });

  it("POST /api/returns mendukung klaim langsung tanpa lost_report_id", async () => {
    let insertedParams = null;
    let updatedFound = false;

    queryHandler = async (sql, params) => {
      if (sql.includes("SELECT id, status FROM found_items")) {
        return [[{ id: 102, status: "APPROVED" }]];
      }
      if (sql.includes("INSERT INTO returns")) {
        insertedParams = params;
        return [{ insertId: 55 }];
      }
      if (sql.includes("UPDATE found_items SET status = ?")) {
        updatedFound = true;
        return [{ affectedRows: 1 }];
      }
      return [{ insertId: 1 }];
    };

    const res = await request("/api/returns", {
      method: "POST",
      token: adminToken,
      body: {
        lost_report_id: null,
        found_item_id: 102,
        user_id: null,
        taker_name: "Budi Santoso",
        taker_nim: "2211999",
        taker_prodi: "S-1 Informatika",
        taker_phone: "081234567890",
        notes: "Klaim langsung di kantor admin",
        check_1_details: true,
        check_2_contents: true,
        check_3_proof: true,
        check_4_identity: true,
        check_5_signed: true,
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.id, 55);
    assert.equal(insertedParams[0], null);
    assert.equal(insertedParams[1], 102);
    assert.equal(updatedFound, true);
    assert.ok(txCalls.includes("COMMIT"));
  });
});

describe("Manajemen Profil & Ganti Password (Hardened)", () => {
  it("PATCH /api/auth/profile menolak manipulasi field terlarang (403) + catat audit log", async () => {
    let auditAction = null;
    queryHandler = async (sql, params) => {
      if (sql.includes("INSERT INTO audit_logs")) {
        auditAction = params[1];
        return [{ insertId: 1 }];
      }
      return [[]];
    };

    const res = await request("/api/auth/profile", {
      method: "PATCH",
      token: userToken,
      body: { email: "rina@kampus.ac.id", name: "Hacker", nim: "9999999", role: "admin" },
    });
    assert.equal(res.status, 403);
    assert.equal(auditAction, "profile.tamper_attempt");
  });

  it("PATCH /api/auth/profile wajib current_password, menolak yang salah (401), dan menolak email duplikat (400)", async () => {
    const bcrypt = require("bcryptjs");
    const pwHash = await bcrypt.hash("PassAwal123", 10);
    let updateSql = "";
    let updateParams = null;

    queryHandler = async (sql, params) => {
      if (sql.includes("SELECT * FROM users WHERE id = ?")) {
        return [[{ id: 1, role: "user", name: "Rina Marlina", nim: "2211001", prodi: "S-1 Teknik Informatika", email: "rina@kampus.ac.id", password_hash: pwHash }]];
      }
      if (sql.includes("SELECT id FROM users WHERE LOWER(email) = ? AND id != ?")) {
        return params[0] === "dup@kampus.ac.id" ? [[{ id: 2 }]] : [[]];
      }
      if (sql.includes("UPDATE users SET")) {
        updateSql = sql;
        updateParams = params;
        return [{ affectedRows: 1 }];
      }
      return [{ insertId: 1 }];
    };

    const missingPw = await request("/api/auth/profile", {
      method: "PATCH",
      token: userToken,
      body: { email: "rina.baru@kampus.ac.id" },
    });
    assert.equal(missingPw.status, 400);

    const wrongPw = await request("/api/auth/profile", {
      method: "PATCH",
      token: userToken,
      body: { email: "rina.baru@kampus.ac.id", current_password: "salah" },
    });
    assert.equal(wrongPw.status, 401);

    const dupRes = await request("/api/auth/profile", {
      method: "PATCH",
      token: userToken,
      body: { email: "dup@kampus.ac.id", current_password: "PassAwal123" },
    });
    assert.equal(dupRes.status, 400);
    assert.match(dupRes.body.message, /sudah digunakan/);

    const okRes = await request("/api/auth/profile", {
      method: "PATCH",
      token: userToken,
      body: { email: "rina.baru@kampus.ac.id", current_password: "PassAwal123" },
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.success, true);
    assert.doesNotMatch(updateSql, /\bname\s*=|\bnim\s*=/);
    assert.equal(updateParams[0], "rina.baru@kampus.ac.id");
  });

  it("PATCH /api/auth/profile staf (petugas) dapat memperbarui name, prodi, dan email dengan password benar", async () => {
    const bcrypt = require("bcryptjs");
    const pwHash = await bcrypt.hash("Petugas123", 10);
    let updateSql = "";
    queryHandler = async (sql) => {
      if (sql.includes("SELECT * FROM users WHERE id = ?")) {
        return [[{ id: 4, role: "petugas", name: "Budi Santoso", prodi: "Keamanan", username: "petugas", email: null, password_hash: pwHash }]];
      }
      if (sql.includes("SELECT id FROM users WHERE LOWER(email) = ? AND id != ?")) {
        return [[]];
      }
      if (sql.includes("UPDATE users SET")) {
        updateSql = sql;
        return [{ affectedRows: 1 }];
      }
      return [{ insertId: 1 }];
    };

    const res = await request("/api/auth/profile", {
      method: "PATCH",
      token: petugasToken,
      body: { name: "Budi S.", prodi: "Keamanan & Logistik", email: "budi@kampus.ac.id", current_password: "Petugas123" },
    });
    assert.equal(res.status, 200);
    assert.match(updateSql, /email = \?/);
    assert.match(updateSql, /name = \?/);
    assert.match(updateSql, /prodi = \?/);
  });

  it("PATCH /api/auth/password menegakkan sandi kuat, hapus token OTP, dan mencabut JWT lama seketika", async () => {
    const bcrypt = require("bcryptjs");
    const { clearRevokedUserTokens } = require("../middleware/auth");
    const tempUserToken = signToken({ id: 99, role: "user", nim: "2299001" });
    const oldHash = await bcrypt.hash("Rahasia123", 10);
    let resetTokensDeleted = false;

    queryHandler = async (sql) => {
      if (sql.includes("SELECT id, password_hash, nim, username, email FROM users WHERE id = ?")) {
        return [[{ id: 99, password_hash: oldHash, nim: "2299001", username: null, email: "test99@kampus.ac.id" }]];
      }
      if (sql.includes("DELETE FROM password_reset_tokens")) {
        resetTokensDeleted = true;
        return [{ affectedRows: 1 }];
      }
      if (sql.includes("UPDATE users SET password_hash = ?")) {
        return [{ affectedRows: 1 }];
      }
      return [{ insertId: 1 }];
    };

    const tooShort = await request("/api/auth/password", {
      method: "PATCH",
      token: tempUserToken,
      body: { current_password: "Rahasia123", new_password: "ab12", confirm_password: "ab12" },
    });
    assert.equal(tooShort.status, 400);

    const noDigit = await request("/api/auth/password", {
      method: "PATCH",
      token: tempUserToken,
      body: { current_password: "Rahasia123", new_password: "PasswordOnly", confirm_password: "PasswordOnly" },
    });
    assert.equal(noDigit.status, 400);

    const mismatch = await request("/api/auth/password", {
      method: "PATCH",
      token: tempUserToken,
      body: { current_password: "Rahasia123", new_password: "BaruPassword99", confirm_password: "bedaPassword99" },
    });
    assert.equal(mismatch.status, 400);

    const wrongOld = await request("/api/auth/password", {
      method: "PATCH",
      token: tempUserToken,
      body: { current_password: "salah", new_password: "BaruPassword99", confirm_password: "BaruPassword99" },
    });
    assert.equal(wrongOld.status, 400);
    assert.match(wrongOld.body.message, /lama salah/);

    const ok = await request("/api/auth/password", {
      method: "PATCH",
      token: tempUserToken,
      body: { current_password: "Rahasia123", new_password: "BaruPassword99", confirm_password: "BaruPassword99" },
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.success, true);
    assert.equal(ok.body.require_relogin, true);
    assert.equal(resetTokensDeleted, true);

    // Token lama harus langsung ditolak (401)
    const afterRevoke = await request("/api/auth/me", { token: tempUserToken });
    assert.equal(afterRevoke.status, 401);
    assert.match(afterRevoke.body.message, /baru saja diubah/);

    clearRevokedUserTokens(99);
  });
});
