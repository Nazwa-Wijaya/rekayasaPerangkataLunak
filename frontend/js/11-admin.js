// js/11-admin.js — View admin & petugas: dash, masuk, users, petugas_data, riwayat, dash_petugas, input/riwayat temuan, profil.
// Opsi A: script klasik berurutan. Urutan load di frontend/index.html. Jangan load satuan.
V.dash = function () {
    fvAdminDashboard(); // tampilan baru: dashboard-ui.js
  };

V.masuk = function () {
    const list = DB.reports.filter((r) => r.status === "PENDING");
    $("#main").innerHTML =
      head(
        "Laporan Barang Hilang Masuk — Verifikasi",
        "Laporan kehilangan yang dikirim mahasiswa. Periksa validitasnya sebelum disetujui tayang di forum (maksimal aktif 3 hari).",
      ) +
      tbl(
        [
          "Barang Hilang",
          "Pelapor",
          "Lokasi Hilang",
          "Status",
          "Tindakan Admin",
        ],
        list.map(
          (r) => `
          <tr>
            <td>
              <b>${esc(r.name)}</b>
              <div class="meta">${esc(r.cat)} &bull; ${esc(r.color)}</div>
            </td>
            <td>${esc(uname(r.uid))}</td>
            <td>${esc(r.loc)}</td>
            <td>${badge(r.status)}</td>
            <td>
              <div class="act">
                <button class="btn ghost sm detail-action" onclick="detail(${r.id})">Detail</button>
                <button class="btn sm" onclick="setR(${r.id}, 'ACTIVE')">Setujui (ACC)</button>
                <button class="btn bad sm" onclick="rejectReportPrompt(${r.id})">Tolak</button>
                <button class="btn ghost sm" onclick="chatAbout(${r.id})">Chat</button>
              </div>
            </td>
          </tr>
        `,
        ),
      );
  };

V.users = async function () {
    $("#main").innerHTML = head(
      "Data Mahasiswa + Verifikasi Regist",
      "Memuat data mahasiswa dari server…",
    );
    try {
      const [p, a, rj] = await Promise.all([
        API.req("/api/users?role=user&status=PENDING").catch(() => ({
          data: [],
        })),
        API.req("/api/users?role=user&status=ACTIVE").catch(() => ({
          data: [],
        })),
        API.req("/api/users?role=user&status=REJECTED").catch(() => ({
          data: [],
        })),
      ]);
      DB.users = [...(p.data || []), ...(a.data || []), ...(rj.data || [])];
    } catch (e) {
      $("#main").innerHTML = head(
        "Data Mahasiswa + Verifikasi Regist",
        "Gagal memuat: " + e.message,
      );
      return;
    }
    const tab = ST.userTab || "pending";
    const pending = DB.users.filter(
      (u) => u.role === "user" && u.verification_status === "PENDING",
    );
    const active = DB.users.filter(
      (u) => u.role === "user" && u.verification_status === "ACTIVE",
    );
    const rejected = DB.users.filter(
      (u) => u.role === "user" && u.verification_status === "REJECTED",
    );
    // KTM: base64 langsung dari DB, atau path lama -> endpoint /uploads/ktm/<file>?token=...
    // (img/link tidak bisa kirim header Authorization, jadi token lewat query)
    const ktmSrc = (u) => {
      if (!u.ktm_photo) return "";
      if (/^data:image\//.test(u.ktm_photo)) return u.ktm_photo;
      if (/^(blob:|https?:)/.test(u.ktm_photo)) return u.ktm_photo;
      const file = String(u.ktm_photo).split("/").pop();
      return `/uploads/ktm/${encodeURIComponent(file)}?token=${encodeURIComponent(ST.token || "")}`;
    };
    const ktmCell = (u) =>
      u.ktm_photo
        ? `<a href="${ktmSrc(u)}" target="_blank" rel="noopener"><img src="${ktmSrc(u)}" alt="KTM ${esc(u.name)}" style="width:72px;height:48px;object-fit:cover;border-radius:6px;border:1px solid var(--line)" onerror="this.outerHTML='<span class=meta>Foto rusak</span>'"></a>`
        : `<span class="meta">Tanpa KTM</span>`;

    const pendingTbl = tbl(
      ["Mahasiswa + KTM", "NIM", "Program Studi", "Tindakan Admin"],
      pending.map(
        (u) => `
        <tr>
          <td><div style="display:flex;gap:10px;align-items:center">${ktmCell(u)}<div><b>${esc(u.name)}</b><div class="meta">Daftar: ${u.created_at ? fmt(u.created_at) : "-"}</div></div></div></td>
          <td>${esc(u.nim)}</td>
          <td>${esc(u.prodi)}</td>
          <td><div class="act">
            <button class="btn ghost sm detail-action" onclick="detailKtm(${u.id})">Lihat KTM</button>
            <button class="btn sm" onclick="verifyReg(${u.id}, true)">Setujui</button>
            <button class="btn bad sm" onclick="verifyReg(${u.id}, false)">Tolak</button>
          </div></td>
        </tr>`,
      ),
    );
    const activeTbl = tbl(
      ["Nama Lengkap", "NIM", "Program Studi", "Total Laporan", "Aksi"],
      active.map(
        (u) => `
        <tr>
          <td><b>${esc(u.name)}</b></td>
          <td>${esc(u.nim)}</td>
          <td>${esc(u.prodi)}</td>
          <td>${DB.reports.filter((r) => r.uid === u.id).length} laporan</td>
          <td><button class="btn ghost sm" onclick="ST.chat=${u.id};ST.chatReportId=null;nav('pesan')">Chat Mahasiswa</button></td>
        </tr>`,
      ),
    );
    const rejectedTbl = tbl(
      ["Nama", "NIM", "Alasan Ditolak", "Aksi"],
      rejected.map(
        (u) => `
        <tr>
          <td><b>${esc(u.name)}</b><div class="meta">${esc(u.prodi)}</div></td>
          <td>${esc(u.nim)}</td>
          <td>${esc(u.rejected_reason || "-")}</td>
          <td><button class="btn sm" onclick="verifyReg(${u.id}, true)">Setujui</button></td>
        </tr>`,
      ),
    );

    $("#main").innerHTML =
      head(
        "Data Mahasiswa + Verifikasi Regist",
        "Pendaftar baru wajib upload KTM. Setujui agar bisa masuk, atau tolak dengan alasan.",
      ) +
      `<div class="tabs" style="max-width:560px;margin-bottom:18px">
        <button class="${tab === "pending" ? "on" : ""}" onclick="ST.userTab='pending';app()">Perlu Verifikasi (${pending.length})</button>
        <button class="${tab === "active" ? "on" : ""}" onclick="ST.userTab='active';app()">Aktif (${active.length})</button>
        <button class="${tab === "rejected" ? "on" : ""}" onclick="ST.userTab='rejected';app()">Ditolak (${rejected.length})</button>
      </div>` +
      (tab === "pending"
        ? pendingTbl
        : tab === "rejected"
          ? rejectedTbl
          : activeTbl);
  };

V.petugas_data = async function () {
    $("#main").innerHTML = head("Data Petugas Kampus", "Memuat…");
    try {
      const r = await API.req("/api/users?role=petugas");
      DB.users = [
        ...DB.users.filter((u) => u.role !== "petugas"),
        ...(r.data || []),
      ];
    } catch (e) {
      $("#main").innerHTML = head(
        "Data Petugas Kampus",
        "Gagal memuat: " + e.message,
      );
      return;
    }
    const list = DB.users.filter((u) => u.role === "petugas");
    $("#main").innerHTML =
      head(
        "Data Petugas Kampus",
        "Petugas yang berwenang menerima barang temuan di lapangan.",
      ) +
      tbl(
        ["Nama Petugas", "Peran / Bagian", "Barang Diterima"],
        list.map(
          (p) => `
          <tr>
            <td><b>${esc(p.name)}</b></td>
            <td>${esc(p.prodi)}</td>
            <td>${DB.found.filter((f) => f.received_by_id === p.id || String(f.received_by || "").includes(p.name)).length} barang</td>
          </tr>
        `,
        ),
      );
  };

V.riwayat = function () {
    const tab = ST.riwayatTab || "lost";
    const lostTbl = tbl(
      ["Barang", "Pelapor", "Tanggal Lapor", "Status", "Aksi"],
      DB.reports.map(
        (r) => `
          <tr>
            <td>
              <b>${esc(r.name)}</b>
              <div class="meta">${esc(r.cat)}</div>
            </td>
            <td>${esc(r.user_name || uname(r.uid))}</td>
            <td>${fmt(r.date)}</td>
            <td>${badge(r.status)}${r.status === "REJECTED" && r.rejected_reason ? `<div class="meta" style="color:var(--err);margin-top:4px">${esc(r.rejected_reason)}</div>` : ""}${r.extension_count ? `<div class="meta" style="margin-top:4px">Perpanjangan: ${r.extension_count}/2</div>` : ""}</td>
            <td>
              <button class="btn ghost sm detail-action" onclick="detail(${r.id})">Detail</button>
            </td>
          </tr>
        `,
      ),
    );
    const foundTbl = tbl(
      ["Barang Temuan", "Lokasi / Rak", "Posisi Fisik", "Tanggal", "Status", "Aksi"],
      DB.found.map(
        (f) => `
          <tr>
            <td>
              <b>${esc(f.name)}</b>
              <div class="meta">${esc(f.cat)}</div>
            </td>
            <td>${esc(f.loc)}${f.storage_location ? `<div class="meta">Rak: <b>${esc(f.storage_location)}</b></div>` : ""}</td>
            <td>${f.handover_status === "AT_PETUGAS" ? "Di Petugas" : "Di Admin"}</td>
            <td>${fmt(f.date)}</td>
            <td>${badge(f.status)}${f.status === "REJECTED" && f.rejected_reason ? `<div class="meta" style="color:var(--err);margin-top:4px">${esc(f.rejected_reason)}</div>` : ""}</td>
            <td>
              <button class="btn ghost sm detail-action" onclick="detailFound(${f.id})">Detail</button>
            </td>
          </tr>
        `,
      ),
    );
    $("#main").innerHTML =
      head(
        "Riwayat & Arsip",
        "Seluruh arsip laporan kehilangan, barang temuan, retensi >30 hari (ARCHIVED), penolakan, dan barang yang sudah kembali.",
      ) +
      `<div class="tabs" style="max-width:520px;margin-bottom:18px">
        <button class="${tab === "lost" ? "on" : ""}" onclick="ST.riwayatTab='lost';app()">Laporan Kehilangan (${DB.reports.length})</button>
        <button class="${tab === "found" ? "on" : ""}" onclick="ST.riwayatTab='found';app()">Barang Temuan &amp; Arsip (${DB.found.length})</button>
      </div>` +
      (tab === "found" ? foundTbl : lostTbl);
  };

V.dash_petugas = function () {
    fvPetugasDashboard(); // tampilan baru: dashboard-ui.js
  };

V.input_temuan = function () {
    $("#main").innerHTML =
      head(
        "Catat Barang Temuan",
        "Barang temuan yang diserahkan mahasiswa penemu kepada petugas keamanan / kampus.",
      ) +
      `
      <form class="card pad form" onsubmit="event.preventDefault();submitFoundPetugas(this)">
        <div class="f">
          <label>Nama barang <span style="color:var(--err)">*</span></label>
          <input name="n" required placeholder="Contoh: Kunci motor Beat">
        </div>
        <div class="f">
          <label>Kategori <span style="color:var(--err)">*</span></label>
          <select name="c">${opts(CATS)}</select>
        </div>
        <div class="f">
          <label>Warna</label>
          <input name="w" placeholder="Contoh: Hitam">
        </div>
        <div class="f">
          <label>Merk</label>
          <input name="b" placeholder="Contoh: Honda">
        </div>
        <div class="f">
          <label>Gedung <span style="color:var(--err)">*</span></label>
          <select name="g" onchange="gdg(this)">
            <option>Gedung A</option>
            <option>Gedung B</option>
          </select>
        </div>
        <div class="f">
          <label>Lokasi ditemukan <span style="color:var(--err)">*</span></label>
          <select name="l" onchange="kls(this)">${locOpts("Gedung A")}</select>
        </div>
        <div class="f kn">
          <label>Nomor ruang kelas (4 digit)</label>
          <input name="kn" inputmode="numeric" autocomplete="off" required maxlength="4" minlength="4" pattern="[0-9]{4}" title="Isi 4 digit angka" placeholder="Contoh: 1305" oninput="this.value=this.value.replace(/[^0-9]/g,'')">
        </div>
        <div class="f">
          <label>Nama penemu (opsional)</label>
          <input name="fn" maxlength="100" placeholder="Contoh: Dimas Prakoso">
        </div>
        <div class="f">
          <label>NIM / kontak penemu (opsional)</label>
          <input name="fc" maxlength="50" placeholder="Contoh: 2211014 / 0812...">
        </div>
        <div class="f w">
          <label>Foto barang temuan</label>
          <input type="file" name="foto" accept="image/*" onchange="previewImg(this, '#preview-petugas-found')">
          <div class="meta" style="margin-top:4px">Tips privasi: jangan memotret detail rahasia / isi dompet atau kartu identitas secara terbuka.</div>
          <img id="preview-petugas-found" class="img-preview" style="display:none">
        </div>
        <div class="f w">
          <label>Deskripsi & kondisi saat diserahkan</label>
          <textarea name="ds" placeholder="Kondisi barang dan nama penemu yang menyerahkan..."></textarea>
        </div>
        <div class="w" style="margin-top:10px">
          <button class="btn">Simpan Barang Temuan (Kirim ke Admin untuk ACC)</button>
        </div>
      </form>
    `;
  };

V.riwayat_petugas = function () {
    const list = DB.found.filter(
      (f) =>
        f.received_by_id === ST.user.id ||
        String(f.received_by || "").includes(ST.user.name),
    );
    $("#main").innerHTML =
      head(
        "Riwayat Barang Diterima",
        "Seluruh barang temuan yang pernah Anda terima.",
      ) +
      tbl(
        ["Barang", "Kategori", "Lokasi", "Tanggal", "Posisi Fisik", "Status", ""],
        list.map(
          (f) => `
          <tr>
            <td><b>${esc(f.name)}</b></td>
            <td>${esc(f.cat)}</td>
            <td>${esc(f.loc)}</td>
            <td>${fmt(f.date)}</td>
            <td>${f.handover_status === "AT_PETUGAS" ? "Di Petugas" : "Diterima Admin"}</td>
            <td>${badge(f.status)}${f.status === "REJECTED" && f.rejected_reason ? `<div class="meta" style="color:var(--err);margin-top:4px">Alasan: ${esc(f.rejected_reason)}</div>` : ""}</td>
            <td><button class="btn ghost sm detail-action" onclick="detailFound(${f.id})">Detail</button></td>
          </tr>
        `,
        ),
      );
  };

function pwFieldHtml(name, label, placeholder, autocomplete, extraAttrs = "") {
  return `<div class="f">
    <label>${label}</label>
    <div class="pw-wrap">
      <input type="password" name="${name}" required autocomplete="${autocomplete}" placeholder="${esc(placeholder)}" ${extraAttrs}>
      <button type="button" class="pw-toggle" aria-label="Tampilkan atau sembunyikan kata sandi" onclick="togglePwField(this)">${ic(IC.eye)}</button>
    </div>
  </div>`;
}

function togglePwField(btn) {
  const input = btn.previousElementSibling;
  if (!input) return;
  const showing = input.type === "text";
  input.type = showing ? "password" : "text";
  btn.innerHTML = ic(showing ? IC.eye : IC.off);
}

function updatePwStrength(val) {
  const v = String(val || "");
  const hasLen = v.length >= 8;
  const hasAlpha = /[A-Za-z]/.test(v);
  const hasNum = /[0-9]/.test(v);
  const hasSpecial = /[^A-Za-z0-9]/.test(v);
  const score = [hasLen, hasAlpha, hasNum, hasSpecial && v.length >= 10].filter(Boolean).length;

  const meter = document.getElementById("pw-meter-fill");
  const label = document.getElementById("pw-meter-label");
  if (meter && label) {
    if (!v) {
      meter.style.width = "0%";
      meter.dataset.lvl = "";
      label.textContent = "Belum diisi";
    } else if (score <= 2 || !hasLen) {
      meter.style.width = "34%";
      meter.dataset.lvl = "weak";
      label.textContent = "Lemah";
    } else if (score === 3) {
      meter.style.width = "68%";
      meter.dataset.lvl = "mid";
      label.textContent = "Sedang";
    } else {
      meter.style.width = "100%";
      meter.dataset.lvl = "strong";
      label.textContent = "Kuat";
    }
  }
  const setChk = (id, ok) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle("ok", ok);
  };
  setChk("pw-chk-len", hasLen);
  setChk("pw-chk-alpha", hasAlpha);
  setChk("pw-chk-num", hasNum);
}

V.profil = function () {
    const u = ST.user;
    if (!u) return;
    const isUser = u.role === "user";
    const isPetugas = u.role === "petugas";
    const isAdmin = u.role === "admin";
    const roleLabel = isAdmin ? "ADMIN" : isPetugas ? "PETUGAS" : "MAHASISWA";
    const initial = esc((u.name || "?").trim().charAt(0).toUpperCase());

    const ktmSrc = isUser && u.ktm_photo
      ? /^data:image\//.test(u.ktm_photo) || /^(blob:|https?:)/.test(u.ktm_photo)
        ? u.ktm_photo
        : `/uploads/ktm/${encodeURIComponent(String(u.ktm_photo).split("/").pop())}?token=${encodeURIComponent(ST.token || "")}`
      : "";

    let statsHtml = "";
    if (isUser) {
      const mine = DB.reports.filter((r) => Number(r.uid) === Number(u.id));
      const ret = mine.filter((r) => r.status === "RETURNED").length;
      statsHtml = `<div class="profile-stats">
        <div class="profile-stat"><b>${mine.length}</b><span>Laporan Saya</span></div>
        <div class="profile-stat"><b>${ret}</b><span>Sudah Kembali</span></div>
      </div>`;
    } else if (isPetugas) {
      const mine = DB.found.filter(
        (f) => Number(f.received_by_id) === Number(u.id) || String(f.received_by || "").includes(u.name),
      );
      const appr = mine.filter((f) => ["APPROVED", "MATCHED", "RETURNED"].includes(f.status)).length;
      statsHtml = `<div class="profile-stats">
        <div class="profile-stat"><b>${mine.length}</b><span>Barang Diterima</span></div>
        <div class="profile-stat"><b>${appr}</b><span>Disetujui Admin</span></div>
      </div>`;
    } else {
      const ret = DB.reports.filter((r) => r.status === "RETURNED").length;
      statsHtml = `<div class="profile-stats">
        <div class="profile-stat"><b>${DB.reports.length}</b><span>Laporan Masuk</span></div>
        <div class="profile-stat"><b>${ret}</b><span>Sudah Kembali</span></div>
      </div>`;
    }

    const specsHtml = isUser
      ? `<div class="detail-specs">
          <div class="detail-spec"><span class="detail-label">NIM</span><b>${esc(u.nim || "-")}</b></div>
          <div class="detail-spec"><span class="detail-label">Status Akun</span><b>${esc(u.verification_status || "ACTIVE")}</b></div>
          <div class="detail-spec wide"><span class="detail-label">Program Studi</span><b>${esc(u.prodi || "-")}</b></div>
          <div class="detail-spec wide"><span class="detail-label">Email Pemulihan</span><b>${esc(u.email || "Belum diatur")}</b></div>
        </div>`
      : `<div class="detail-specs">
          <div class="detail-spec"><span class="detail-label">Username</span><b>${esc(u.username || "-")}</b></div>
          <div class="detail-spec"><span class="detail-label">Hak Akses</span><b>${roleLabel}</b></div>
          <div class="detail-spec wide"><span class="detail-label">Divisi / Bagian</span><b>${esc(u.prodi || "-")}</b></div>
          <div class="detail-spec wide"><span class="detail-label">Email Pemulihan</span><b>${esc(u.email || "Belum diatur")}</b></div>
        </div>`;

    $("#main").innerHTML =
      head(
        "Profil Akun",
        isUser
          ? "Kelola email pemulihan dan kata sandi akun mahasiswa Anda."
          : "Kelola informasi akun staf dan kata sandi Anda.",
      ) +
      `<div class="profile-grid">
        <div class="card pad profile-card">
          <div class="profile-top">
            <span class="profile-av" aria-hidden="true">${initial}</span>
            <div style="min-width:0">
              <h2 class="profile-name">${esc(u.name)}</h2>
              <div class="profile-badges">
                <span class="badge FOUND">${roleLabel}</span>
                ${u.verification_status === "ACTIVE" ? `<span class="badge ACTIVE">Terverifikasi</span>` : ""}
              </div>
            </div>
          </div>
          ${specsHtml}
          ${statsHtml}
          ${isUser ? `
            ${ktmSrc ? `<div class="profile-ktm"><span class="detail-label">Foto KTM Terverifikasi</span><a href="${ktmSrc}" target="_blank" rel="noopener"><img src="${ktmSrc}" alt="KTM ${esc(u.name)}" onerror="this.parentElement.parentElement.style.display='none'"></a></div>` : ""}
            <p class="profile-lock-note">Nama, NIM, Program Studi, dan Foto KTM terkunci karena telah diverifikasi Admin.</p>
          ` : `
            <p class="profile-lock-note">Username dan hak akses (role) dikunci untuk menjaga keamanan sistem.</p>
          `}
          <div style="margin-top:16px">
            <button type="button" class="btn bad sm" onclick="logout()">Keluar Akun</button>
          </div>
        </div>

        <div class="profile-col">
          <div class="profile-sec-banner">
            ${ic(IC.shield)}
            <div><b>Perlindungan Akun Aktif</b><span>Setiap perubahan profil &amp; kata sandi wajib konfirmasi kata sandi saat ini, dibatasi rate-limit, dan dicatat di Audit Log.</span></div>
          </div>

          <form class="card pad" onsubmit="event.preventDefault();submitProfileUpdate(this)">
            <h3 class="t" style="margin:0 0 4px">Kelola Informasi Akun</h3>
            <p class="meta" style="margin:0 0 14px">${isUser ? "Tambahkan atau perbarui email untuk login & OTP lupa kata sandi." : "Perbarui nama tampilan, divisi, atau email pemulihan Anda."}</p>
            ${isUser ? "" : `
              <div class="f">
                <label>Nama lengkap <span style="color:var(--err)">*</span></label>
                <input name="name" required minlength="2" maxlength="100" value="${esc(u.name || "")}">
              </div>
              <div class="f">
                <label>Divisi / Bagian</label>
                <input name="prodi" maxlength="100" value="${esc(u.prodi || "")}" placeholder="Contoh: Keamanan & Logistik">
              </div>
            `}
            <div class="f">
              <label>Email pemulihan (untuk login &amp; OTP)</label>
              <input type="email" name="email" maxlength="254" value="${esc(u.email || "")}" placeholder="contoh@kampus.ac.id">
            </div>
            ${pwFieldHtml("current_password", 'Konfirmasi kata sandi saat ini <span style="color:var(--err)">*</span>', "Wajib diisi untuk menyimpan perubahan", "current-password")}
            <div style="margin-top:12px">
              <button class="btn sm" type="submit">Simpan Perubahan</button>
            </div>
          </form>

          <form class="card pad" onsubmit="event.preventDefault();submitPasswordChange(this)">
            <h3 class="t" style="margin:0 0 4px">Ganti Kata Sandi</h3>
            <p class="meta" style="margin:0 0 14px">Setelah diganti, semua sesi login lama akan dicabut otomatis dan Anda perlu masuk ulang.</p>
            ${pwFieldHtml("current_password", 'Kata sandi lama <span style="color:var(--err)">*</span>', "Masukkan kata sandi saat ini", "current-password")}
            ${pwFieldHtml("new_password", 'Kata sandi baru <span style="color:var(--err)">*</span>', "Min. 8 karakter (huruf & angka)", "new-password", 'minlength="8" maxlength="72" oninput="updatePwStrength(this.value)"')}
            <div class="pw-meter" aria-live="polite">
              <div class="pw-meter-bar"><span id="pw-meter-fill"></span></div>
              <div class="pw-meter-meta"><span>Kekuatan sandi: <b id="pw-meter-label">Belum diisi</b></span></div>
              <ul class="pw-checks">
                <li id="pw-chk-len">Min. 8 karakter</li>
                <li id="pw-chk-alpha">Ada huruf</li>
                <li id="pw-chk-num">Ada angka</li>
              </ul>
            </div>
            ${pwFieldHtml("confirm_password", 'Konfirmasi kata sandi baru <span style="color:var(--err)">*</span>', "Ulangi kata sandi baru", "new-password", 'minlength="8" maxlength="72"')}
            <div style="margin-top:12px">
              <button class="btn sm" type="submit">Perbarui Kata Sandi</button>
            </div>
          </form>
        </div>
      </div>`;
  };

async function submitProfileUpdate(f) {
  const current_password = f.current_password ? f.current_password.value : "";
  if (!current_password) {
    return toast("Masukkan kata sandi saat ini untuk mengonfirmasi perubahan.");
  }
  const ok = await uiConfirm({
    title: "Simpan Perubahan Profil?",
    message: "Pastikan data yang dimasukkan benar. Perubahan akan dicatat di audit log.",
    confirmText: "Ya, Simpan",
  });
  if (!ok) return;
  const btn = f.querySelector("button[type=submit]");
  if (btn) btn.disabled = true;
  try {
    const body = {
      email: f.email ? f.email.value.trim() : "",
      current_password,
    };
    if (f.name) body.name = f.name.value.trim();
    if (f.prodi) body.prodi = f.prodi.value.trim();
    const res = await API.req("/api/auth/profile", {
      method: "PATCH",
      body,
    });
    if (res.user) ST.user = res.user;
    if (f.current_password) f.current_password.value = "";
    toast(res.message || "Profil berhasil diperbarui.");
    app();
  } catch (e) {
    toast(e.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function submitPasswordChange(f) {
  const current_password = f.current_password.value;
  const new_password = f.new_password.value;
  const confirm_password = f.confirm_password.value;
  if (!current_password) return toast("Kata sandi lama wajib diisi.");
  if (new_password.length < 8 || new_password.length > 72)
    return toast("Kata sandi baru harus 8-72 karakter.");
  if (!/[A-Za-z]/.test(new_password) || !/[0-9]/.test(new_password))
    return toast("Kata sandi baru wajib mengandung kombinasi huruf dan angka.");
  if (new_password !== confirm_password)
    return toast("Konfirmasi kata sandi baru tidak sama.");
  const ok = await uiConfirm({
    title: "Ganti Kata Sandi?",
    message: "Setelah kata sandi diganti, sesi saat ini akan diakhiri secara otomatis dan Anda perlu login ulang dengan kata sandi baru.",
    confirmText: "Ya, Ganti Sandi",
    danger: true,
  });
  if (!ok) return;
  const btn = f.querySelector("button[type=submit]");
  if (btn) btn.disabled = true;
  try {
    const res = await API.req("/api/auth/password", {
      method: "PATCH",
      body: { current_password, new_password, confirm_password },
    });
    f.reset();
    toast(res.message || "Kata sandi berhasil diperbarui. Silakan masuk ulang.");
    if (res.require_relogin) {
      setTimeout(() => logout(), 400);
    }
  } catch (e) {
    toast(e.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

