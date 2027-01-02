// js/09-found-match.js — Barang temuan + pencocokan: view ACC/input/cocok/kembali + aksi API.
// Opsi A: script klasik berurutan. Urutan load di frontend/index.html. Jangan load satuan.
V.acc_temuan = function () {
    const list = DB.found.filter((f) => f.status === "PENDING_APPROVAL");
    $("#main").innerHTML =
      head(
        "Laporan Barang Ditemukan Masuk — ACC",
        "Barang temuan yang diserahkan penemu ke petugas/admin. ACC agar tampil di forum sebagai barang temuan resmi.",
      ) +
      tbl(
        [
          "Barang Temuan",
          "Kategori",
          "Lokasi Temuan",
          "Diterima Oleh",
          "Tanggal Diterima",
          "Tindakan Admin",
        ],
        list.map(
          (f) => `
          <tr>
            <td>
              <b>${esc(f.name)}</b>
              <div class="meta">${esc(f.color || "-")} &bull; ${esc(f.brand || "-")}</div>
            </td>
            <td>${esc(f.cat)}</td>
            <td>${esc(f.loc)}</td>
            <td>${esc(f.received_by)}</td>
            <td>${fmt(f.date)}</td>
            <td>
              <div class="act">
                <button class="btn ghost sm detail-action" onclick="detailFound(${f.id})">Detail</button>
                <button class="btn sm" onclick="accFoundItem(${f.id})">Setujui (ACC)</button>
                <button class="btn bad sm" onclick="rejectFoundItem(${f.id})">Tolak</button>
              </div>
            </td>
          </tr>
        `,
        ),
      );
  };

V.input_admin = function () {
    $("#main").innerHTML =
      head(
        "Catat Barang Temuan Langsung (Admin)",
        "Jika mahasiswa penemu menyerahkan barang langsung kepada Admin di kantor kemahasiswaan.",
      ) +
      `
      <form class="card pad form" onsubmit="event.preventDefault();submitFoundDirect(this)">
        <div class="f">
          <label>Nama barang temuan <span style="color:var(--err)">*</span></label>
          <input name="n" required placeholder="Contoh: Kunci motor Honda">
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
          <label>Kode rak / loker penyimpanan</label>
          <input name="rak" maxlength="100" placeholder="Contoh: Rak A-03">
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
          <input type="file" name="foto" accept="image/*" onchange="previewImg(this, '#preview-admin-found')">
          <div class="meta" style="margin-top:4px">Tips privasi: jangan memotret detail rahasia / isi dompet atau kartu identitas secara terbuka.</div>
          <img id="preview-admin-found" class="img-preview" style="display:none">
        </div>
        <div class="f w">
          <label>Deskripsi & kondisi barang saat diterima</label>
          <textarea name="ds" placeholder="Kondisi barang, isi, dan tempat penyimpanan di kantor kemahasiswaan..."></textarea>
        </div>
        <div class="w">
          <button class="btn">Simpan Barang Temuan (Langsung APPROVED)</button>
        </div>
      </form>
    `;
  };

V.cocok = function () {
    const rs = DB.reports.filter((r) => r.status === "ACTIVE");
    const fs = DB.found.filter((f) => f.status === "APPROVED");
    const ok = rs.length && fs.length;

    // Smart recommendations
    const matchesSuggested = [];
    rs.forEach((r) => {
      fs.forEach((f) => {
        let score = 0;
        if (r.cat === f.cat) score += 2;
        if (
          r.color &&
          f.color &&
          r.color.toLowerCase() === f.color.toLowerCase()
        )
          score += 2;
        if (
          r.brand &&
          f.brand &&
          r.brand.toLowerCase() === f.brand.toLowerCase()
        )
          score += 2;
        if (r.loc && f.loc && r.loc.split(" - ")[0] === f.loc.split(" - ")[0])
          score += 1;
        if (score >= 2) {
          matchesSuggested.push({ r, f, score });
        }
      });
    });

    $("#main").innerHTML =
      head(
        "Pencocokan Barang",
        "Hubungkan barang temuan dengan laporan kehilangan yang sesuai.",
      ) +
      `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px">
        <div class="card pad">
          <h3 class="t">Form Hubungkan Manual</h3>
          <form onsubmit="event.preventDefault();doMatch(this)">
            <div class="f">
              <label>Pilih Barang Temuan (Tersimpan / Approved):</label>
              <select name="f" required>
                ${fs.map((f) => `<option value="${f.id}">${esc(f.name)} (${esc(f.loc)})</option>`).join("")}
              </select>
            </div>
            <div class="f">
              <label>Pilih Laporan Kehilangan (Aktif):</label>
              <select name="r" required>
                ${rs.map((r) => `<option value="${r.id}">${esc(r.name)} - ${esc(uname(r.uid))}</option>`).join("")}
              </select>
            </div>
            <button class="btn" ${ok ? "" : "disabled"}>Hubungkan dan Tandai Ditemukan (FOUND)</button>
            ${ok ? "" : `<p class="hint" style="text-align:left">Butuh minimal satu barang temuan tersimpan dan satu laporan aktif.</p>`}
          </form>
        </div>

        <div class="card pad">
          <h3 class="t">Saran Pencocokan Otomatis (${matchesSuggested.length})</h3>
          <p style="font-size:12.5px;color:var(--mute);margin:-4px 0 12px">Berdasarkan kesamaan kategori, merk, warna, dan lokasi.</p>
          ${
            matchesSuggested.length
              ? matchesSuggested
                  .map(
                    (m) => `
                <div class="match-item">
                  <div>
                    <b>${esc(m.r.name)} &harr; ${esc(m.f.name)}</b>
                    <div class="meta">${esc(m.r.cat)} &bull; ${esc(uname(m.r.uid))}</div>
                  </div>
                  <button class="btn sm" onclick="directMatch(${m.r.id}, ${m.f.id})">Cocokkan</button>
                </div>
              `,
                  )
                  .join("")
              : `<div class="empty" style="padding:20px">Belum ada saran pencocokan otomatis.</div>`
          }
        </div>
      </div>
    `;
  };

V.kembali = function () {
    const list = DB.reports.filter((r) => r.status === "FOUND");
    const directList = DB.found.filter((f) => f.status === "APPROVED");
    $("#main").innerHTML =
      head(
        "Pengembalian Barang",
        "Lakukan verifikasi kepemilikan sebelum barang diserahkan resmi kepada pemiliknya.",
      ) +
      `<h3 class="t" style="margin:0 0 10px">1. Laporan Hilang Tercocokkan (${list.length})</h3>` +
      tbl(
        ["Pelapor", "Barang Hilang", "Kontak / Chat", "Tindakan Verifikasi"],
        list.map((r) => {
          const u = uobj(r.uid);
          return `
          <tr>
            <td>
              <b>${esc(u.name)}</b>
              <div class="meta">NIM ${esc(u.nim)} &bull; ${esc(u.prodi)}</div>
            </td>
            <td>
              <b>${esc(r.name)}</b>
              <div class="meta">${esc(r.cat)} &bull; ${esc(r.loc)}</div>
            </td>
            <td>
              <button class="btn ghost sm" onclick="chatAbout(${r.id})">Hubungi Pelapor</button>
            </td>
            <td>
              <button class="btn sm" onclick="verif(${r.id})">Verifikasi & Serahkan</button>
            </td>
          </tr>
        `;
        }),
      ) +
      `<h3 class="t" style="margin:26px 0 10px">2. Klaim Langsung Barang Temuan — Tanpa Laporan Hilang (${directList.length})</h3>` +
      `<p class="meta" style="margin:-4px 0 12px">Gunakan opsi ini jika pemilik langsung datang mengambil barang temuan resmi tanpa membuat laporan kehilangan terlebih dahulu.</p>` +
      tbl(
        ["Barang Temuan", "Lokasi / Penyimpanan", "Status Fisik", "Tindakan Admin"],
        directList.map(
          (f) => `
          <tr>
            <td>
              <b>${esc(f.name)}</b>
              <div class="meta">${esc(f.cat)} &bull; ${esc(f.color || "-")}</div>
            </td>
            <td>
              ${esc(f.loc)}
              ${f.storage_location ? `<div class="meta">Rak: <b>${esc(f.storage_location)}</b></div>` : ""}
            </td>
            <td>${f.handover_status === "AT_PETUGAS" ? `<span class="badge PENDING_APPROVAL">Di Petugas</span>` : `<span class="badge APPROVED">Di Admin</span>`}</td>
            <td>
              <div class="act">
                <button class="btn ghost sm detail-action" onclick="detailFound(${f.id})">Detail</button>
                <button class="btn sm" onclick="verifDirectFound(${f.id})">Serahkan Langsung (Klaim)</button>
              </div>
            </td>
          </tr>
        `,
        ),
      );
  };

async function submitFoundPetugas(f) {
  const btn = f.querySelector("button.btn");
  if (btn) btn.disabled = true;
  try {
    const photoEl = f.foto && f.foto.files[0];
    const photoData = photoEl
      ? await readImageSmall(photoEl, 800, "Foto temuan").catch((e) => {
          toast(e.message);
          return null;
        })
      : "";
    if (photoEl && !photoData) return;
    const catIdx = CATS.indexOf(f.c.value);
    if (catIdx < 0) return toast("Kategori tidak dikenal.");
    const fullLoc = locOf(f);
    await API.req("/api/found", {
      method: "POST",
      body: {
        category_id: catIdx + 1,
        item_name: f.n.value.trim(),
        color: f.w ? f.w.value.trim() : "",
        brand: f.b ? f.b.value.trim() : "",
        building: fullLoc.startsWith("Gedung B") ? "Gedung B" : "Gedung A",
        found_location: fullLoc,
        classroom_number: (f.kn && f.kn.value.trim()) || null,
        found_date: new Date().toISOString().slice(0, 10),
        description: f.ds ? f.ds.value.trim() : "",
        photo: photoData,
        finder_name: f.fn ? f.fn.value.trim() : "",
        finder_contact: f.fc ? f.fc.value.trim() : "",
      },
    });
    toast("Barang temuan dicatat! Menunggu verifikasi ACC Admin.");
    nav("riwayat_petugas");
  } catch (e) {
    toast(e.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

// Catat temuan langsung admin via API (langsung APPROVED). Tanpa localStorage.

async function submitFoundDirect(f) {
  const btn = f.querySelector("button.btn");
  if (btn) btn.disabled = true;
  try {
    const photoEl = f.foto && f.foto.files[0];
    const photoData = photoEl
      ? await readImageSmall(photoEl, 800, "Foto temuan").catch((e) => {
          toast(e.message);
          return null;
        })
      : "";
    if (photoEl && !photoData) return;
    const catIdx = CATS.indexOf(f.c.value);
    if (catIdx < 0) return toast("Kategori tidak dikenal.");
    const fullLoc = locOf(f);
    await API.req("/api/found", {
      method: "POST",
      body: {
        category_id: catIdx + 1,
        item_name: f.n.value.trim(),
        color: f.w ? f.w.value.trim() : "",
        brand: f.b ? f.b.value.trim() : "",
        building: fullLoc.startsWith("Gedung B") ? "Gedung B" : "Gedung A",
        found_location: fullLoc,
        classroom_number: (f.kn && f.kn.value.trim()) || null,
        found_date: new Date().toISOString().slice(0, 10),
        description: f.ds ? f.ds.value.trim() : "",
        photo: photoData,
        finder_name: f.fn ? f.fn.value.trim() : "",
        finder_contact: f.fc ? f.fc.value.trim() : "",
        storage_location: f.rak ? f.rak.value.trim() : "",
      },
    });
    toast("Barang temuan berhasil dicatat dan langsung APPROVED.");
    nav("cocok");
  } catch (e) {
    toast(e.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function accFoundItem(id) {
  const storage = await uiPrompt({
    title: "Setujui (ACC) Barang Temuan",
    message: "Barang akan tampil resmi di forum Lost & Found dan status fisik ditandai di Kantor Admin.",
    label: "Kode rak / loker penyimpanan (opsional)",
    placeholder: "Contoh: Rak A-03",
    required: false,
    multiline: false,
    confirmText: "Setujui (ACC)",
  });
  if (storage === null) return;
  try {
    const r = await API.req(`/api/found/${id}/approve`, {
      method: "PATCH",
      body: {
        approve: true,
        storage_location: storage,
        handover_status: "AT_ADMIN",
      },
    });
    toast(r.message || "Barang temuan disetujui (ACC) dan siap dicocokkan.");
    await refreshStore();
  } catch (e) {
    toast(e.message);
  }
  app();
}

async function rejectFoundItem(id) {
  const reason = await uiPrompt({
    title: "Tolak Barang Temuan",
    message: "Alasan penolakan akan terlihat oleh Petugas pada riwayat barang.",
    label: "Alasan penolakan *",
    placeholder: "Contoh: Foto tidak jelas atau data lokasi belum lengkap...",
    required: true,
    multiline: true,
    confirmText: "Tolak Temuan",
    danger: true,
  });
  if (reason === null) return;
  try {
    const r = await API.req(`/api/found/${id}/approve`, {
      method: "PATCH",
      body: { approve: false, reason },
    });
    toast(r.message || "Barang temuan ditolak.");
    await refreshStore();
  } catch (e) {
    toast(e.message);
  }
  app();
}

async function confirmHandover(id) {
  const storage = await uiPrompt({
    title: "Konfirmasi Serah Terima Fisik",
    message: "Konfirmasi bahwa barang fisik dari Petugas sudah diterima di Kantor Admin Kemahasiswaan.",
    label: "Kode rak / loker penyimpanan (opsional)",
    placeholder: "Contoh: Lemari B - Rak 2",
    required: false,
    multiline: false,
    confirmText: "Konfirmasi Terima",
  });
  if (storage === null) return;
  try {
    const r = await API.req(`/api/found/${id}/handover`, {
      method: "PATCH",
      body: { storage_location: storage },
    });
    toast(r.message || "Serah terima fisik dikonfirmasi.");
    await refreshStore();
  } catch (e) {
    return toast(e.message);
  }
  closeDlg();
  app();
}

async function archiveFoundItem(id) {
  const ok = await uiConfirm({
    title: "Arsipkan Barang Temuan",
    message: "Pindahkan barang temuan ini ke status ARCHIVED? Gunakan untuk barang yang tidak diambil lebih dari 30 hari.",
    confirmText: "Ya, Arsipkan",
    danger: true,
  });
  if (!ok) return;
  try {
    const r = await API.req(`/api/found/${id}/archive`, {
      method: "PATCH",
      body: { reason: "Diarsipkan oleh Admin (retensi >30 hari)" },
    });
    toast(r.message || "Barang temuan diarsipkan.");
    await refreshStore();
  } catch (e) {
    return toast(e.message);
  }
  closeDlg();
  app();
}

// Verifikasi regist mahasiswa Cara B (upload KTM + ACC manual admin) via API.

async function deleteFound(id) {
  const f = DB.found.find((x) => x.id === id);
  if (!f) return;
  if (!canDeleteFound(f))
    return toast("Anda tidak memiliki izin untuk menghapus barang temuan ini.");
  const ok = await uiConfirm({
    title: "Hapus Barang Temuan",
    message: `Hapus barang temuan "${f.name}" secara permanen? Tindakan ini dicatat di audit log.`,
    confirmText: "Ya, Hapus Permanen",
    danger: true,
  });
  if (!ok) return;
  try {
    const res = await API.req(`/api/found/${id}`, { method: "DELETE" });
    toast(res.message || "Barang temuan berhasil dihapus");
    await refreshStore();
  } catch (e) {
    return toast(e.message);
  }
  closeDlg();
  render();
}

function doMatch(f) {
  const r = +f.r.value;
  const i = +f.f.value;
  directMatch(r, i);
}

async function directMatch(rid, fid) {
  try {
    const res = await API.req("/api/matches", {
      method: "POST",
      body: { lost_report_id: rid, found_item_id: fid },
    });
    toast(
      res.message ||
        "Laporan dan temuan berhasil dihubungkan! Silakan hubungi pelapor.",
    );
    await refreshStore();
  } catch (e) {
    return toast(e.message);
  }
  app();
}

async function detailFound(id) {
  const f = DB.found.find((x) => x.id === id);
  if (!f) return;
  const isAdm = ST.user && ST.user.role === "admin";
  const isStaff = isAdm || (ST.user && ST.user.role === "petugas");
  const takerHtml = isAdm && f.status === "RETURNED" ? await takerInfoHtml(null, f.id) : "";
  const handoverLabel =
    f.handover_status === "AT_PETUGAS"
      ? "Masih di Pos Petugas"
      : "Sudah di Kantor Admin";
  const photoHtml = f.photo
    ? `<div class="detail-photo-frame"><img src="${esc(f.photo)}" alt="${esc(f.name)}" onerror="this.parentElement.outerHTML='<div class=detail-no-photo>Foto tidak tersedia</div>'"></div>`
    : `<div class="detail-no-photo" role="img" aria-label="Belum ada foto barang">${ic(IC.photo)}<span>Belum ada foto barang dilampirkan</span></div>`;

  const chatBtn = !ST.user || ST.user.role === "user"
    ? `<button type="button" class="btn ghost sm" onclick="chatAboutFound(${f.id})">Chat Admin</button>`
    : "";

  const primaryActions = [
    isAdm && f.handover_status === "AT_PETUGAS" && f.status !== "REJECTED" && f.status !== "RETURNED"
      ? `<button type="button" class="btn ghost sm" onclick="confirmHandover(${f.id})">Terima Fisik</button>`
      : "",
    isAdm && f.status === "PENDING_APPROVAL"
      ? `<button type="button" class="btn bad sm" onclick="closeDlg();rejectFoundItem(${f.id})">Tolak</button><button type="button" class="btn sm" onclick="closeDlg();accFoundItem(${f.id})">Setujui (ACC)</button>`
      : "",
    isAdm && f.status === "APPROVED"
      ? `<button type="button" class="btn ghost sm" onclick="archiveFoundItem(${f.id})">Arsipkan</button><button type="button" class="btn sm" onclick="closeDlg();verifDirectFound(${f.id})">Serahkan Langsung</button>`
      : "",
  ].filter(Boolean).join("");

  dlg(`
    <div class="detail-topbar">
      <div class="detail-topbar-left">
        <span class="detail-type-pill found">Barang Temuan</span>
        ${badge(f.status)}
      </div>
      <button type="button" class="modal-close-x" aria-label="Tutup" onclick="closeDlg()">&times;</button>
    </div>
    <div class="detail-title-block">
      <h2>${esc(f.name)}</h2>
      <span class="detail-cat-chip">${esc(f.cat)}</span>
    </div>
    ${f.status === "REJECTED" && f.rejected_reason ? `<div class="info-banner detail-reject-banner"><b>Alasan penolakan:</b> ${esc(f.rejected_reason)}</div>` : ""}
    ${photoHtml}
    <div class="detail-specs">
      <div class="detail-spec"><span class="detail-label">Warna</span><b>${esc(f.color || "-")}</b></div>
      <div class="detail-spec"><span class="detail-label">Merk</span><b>${esc(f.brand || "-")}</b></div>
      <div class="detail-spec wide"><span class="detail-label">Lokasi Temuan</span><b>${esc(f.loc || "-")}</b></div>
      <div class="detail-spec"><span class="detail-label">Tanggal Temuan</span><b>${fmt(f.date)}</b></div>
      <div class="detail-spec"><span class="detail-label">Penerima</span><b>${esc(f.received_by || "-")}</b></div>
      ${isStaff ? `<div class="detail-spec"><span class="detail-label">Posisi Fisik</span><b>${handoverLabel}</b></div>` : ""}
      ${f.storage_location ? `<div class="detail-spec"><span class="detail-label">Rak / Loker</span><b>${esc(f.storage_location)}</b></div>` : ""}
      ${isStaff && f.finder_name ? `<div class="detail-spec wide"><span class="detail-label">Penemu</span><b>${esc(f.finder_name)}${f.finder_contact ? ` (${esc(f.finder_contact)})` : ""}</b></div>` : ""}
    </div>
    <div class="detail-desc-box">
      <span class="detail-label">Kondisi &amp; Catatan</span>
      <p>${esc(f.desc || "Disimpan di kantor kemahasiswaan")}</p>
    </div>
    ${takerHtml}
    <div class="foot detail-foot">
      <div class="foot-left">
        ${canDeleteFound(f) ? `<button type="button" class="btn bad sm" onclick="deleteFound(${f.id})">Hapus</button>` : ""}
      </div>
      <div class="foot-right">
        ${chatBtn}
        ${primaryActions}
      </div>
    </div>
  `);
}

// Modal Verifikasi Kepemilikan (Checklist Sesuai README Section 8.7)

