// js/08-reports.js — Laporan hilang: V.lapor/saya + kirim, detail, ACC, verifikasi & serah terima.
// Opsi A: script klasik berurutan. Urutan load di frontend/index.html. Jangan load satuan.
V.lapor = function () {
    $("#main").innerHTML =
      head(
        "Laporkan Barang Hilang",
        "Laporan akan diperiksa Admin terlebih dahulu sebelum dipublikasikan ke forum (Maksimal aktif 3 hari).",
      ) +
      `
      <div class="info-banner">
        <b>Catatan Penting:</b> Mahasiswa hanya dapat mengunggah <b>Laporan Barang Hilang</b>. Apabila Anda menemukan barang milik orang lain, harap serahkan langsung kepada <b>Petugas Satpam / Admin Kemahasiswaan</b> di kampus.
      </div>
      <form class="card pad form" onsubmit="event.preventDefault();sendR(this)">
        <div class="f">
          <label>Nama barang <span style="color:var(--err)">*</span></label>
          <input name="n" required placeholder="Contoh: Dompet kulit hitam">
        </div>
        <div class="f">
          <label>Kategori <span style="color:var(--err)">*</span></label>
          <select name="c">${opts(CATS)}</select>
        </div>
        <div class="f">
          <label>Warna <span style="color:var(--err)">*</span></label>
          <input name="w" required placeholder="Contoh: Hitam pekat">
        </div>
        <div class="f">
          <label>Merk / Brand (jika ada)</label>
          <input name="b" placeholder="Contoh: Eiger, Casio, Xiaomi">
        </div>
        <div class="f">
          <label>Tanggal perkiraan hilang <span style="color:var(--err)">*</span></label>
          <input type="date" name="d" required value="${new Date().toISOString().slice(0, 10)}">
        </div>
        <div class="f">
          <label>Gedung <span style="color:var(--err)">*</span></label>
          <select name="g" onchange="gdg(this)">
            <option>Gedung A</option>
            <option>Gedung B</option>
          </select>
        </div>
        <div class="f">
          <label>Lokasi terakhir terlihat <span style="color:var(--err)">*</span></label>
          <select name="l" onchange="kls(this)">${locOpts("Gedung A")}</select>
        </div>
        <div class="f kn">
          <label>Nomor ruang kelas (4 digit)</label>
          <input name="kn" inputmode="numeric" autocomplete="off" required maxlength="4" minlength="4" pattern="[0-9]{4}" title="Isi 4 digit angka" placeholder="Contoh: 1305" oninput="this.value=this.value.replace(/[^0-9]/g,'')">
        </div>
        <div class="f w">
          <label>Foto barang (opsional)</label>
          <input type="file" name="foto" accept="image/*" onchange="previewImg(this, '#preview-lapor')">
          <img id="preview-lapor" class="img-preview" style="display:none">
        </div>
        <div class="f w">
          <label>Deskripsi & ciri khusus yang hanya diketahui pemilik <span style="color:var(--err)">*</span></label>
          <textarea name="ds" required placeholder="Contoh: Di dalam dompet ada KTM atas nama Rina Marlina, stiker kecil bintang perak di pojok resleting."></textarea>
        </div>
        <div class="w" style="display:flex;gap:12px;align-items:center;margin-top:12px">
          <button class="btn">Kirim Laporan Kehilangan</button>
          <span style="font-size:12.5px;color:var(--mute)">Status laporan akan langsung diset menjadi <b>PENDING</b>.</span>
        </div>
      </form>
    `;
  };

V.saya = function () {
    const l = DB.reports.filter((r) => r.uid === ST.user.id);
    $("#main").innerHTML =
      head(
        "Laporan Saya",
        "Pantau status verifikasi, kecocokan temuan, dan konsultasikan via chat ke Admin.",
        `<button class='btn' onclick="nav('lapor')">Buat Laporan Baru</button>`,
      ) +
      tbl(
        ["Barang", "Lokasi", "Tanggal Lapor", "Status", "Aksi"],
        l.map(
          (r) =>
            `<tr>
              <td>
                <b>${esc(r.name)}</b>
                <div class="meta">${esc(r.cat)} &bull; ${esc(r.color)}</div>
              </td>
              <td>${esc(r.loc)}</td>
              <td>${fmt(r.date)}</td>
              <td>${badge(r.status)}${r.status === "REJECTED" && r.rejected_reason ? `<div class="meta" style="color:var(--err);margin-top:4px">Alasan: ${esc(r.rejected_reason)}</div>` : ""}${r.status === "EXPIRED" ? `<div class="meta" style="margin-top:4px">Perpanjangan: ${r.extension_count || 0}/2</div>` : ""}</td>
              <td>
                <div class="act">
                  <button class="btn ghost sm detail-action" onclick="detail(${r.id})">Detail</button>
                  ${r.status === "EXPIRED" && (r.extension_count || 0) < 2 ? `<button class="btn sm" onclick="extendReport(${r.id})">Perpanjang +3 Hari</button>` : ""}
                  <button class="btn sm" onclick="chatAbout(${r.id})" title="Chat dengan admin mengenai laporan ini">Chat Admin</button>
                </div>
              </td>
            </tr>`,
        ),
      );
  };

async function sendR(f) {
  const btn = f.querySelector("button.btn");
  if (btn) btn.disabled = true;
  try {
    const photoEl = f.foto && f.foto.files[0];
    const photoData = photoEl
      ? await readImageSmall(photoEl, 800, "Foto barang").catch((e) => {
          toast(e.message);
          return null;
        })
      : "";
    if (photoEl && !photoData) return;
    const catName = f.c.value;
    const catIdx = CATS.indexOf(catName);
    if (catIdx < 0) return toast("Kategori tidak dikenal.");
    const fullLoc = locOf(f);
    const building = fullLoc.startsWith("Gedung B") ? "Gedung B" : "Gedung A";
    await API.req("/api/reports", {
      method: "POST",
      body: {
        category_id: catIdx + 1,
        item_name: f.n.value.trim(),
        color: f.w.value.trim(),
        brand: f.b ? f.b.value.trim() : "",
        building,
        lost_location: fullLoc,
        classroom_number: (f.kn && f.kn.value.trim()) || null,
        lost_date: f.d.value,
        description: f.ds.value.trim(),
        photo: photoData,
      },
    });
    toast("Laporan terkirim! Menunggu verifikasi Admin.");
    nav("saya");
  } catch (e) {
    toast(e.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

// Catat temuan petugas via API (PENDING_APPROVAL). Tanpa localStorage.

async function deleteReport(id) {
  if (!canDelete())
    return toast("Anda tidak memiliki izin untuk menghapus Laporan.");
  const r = DB.reports.find((x) => x.id === id);
  const ok = await uiConfirm({
    title: "Hapus Laporan Kehilangan",
    message: `Hapus laporan "${r ? r.name : id}" secara permanen? Tindakan ini dicatat di audit log.`,
    confirmText: "Ya, Hapus Permanen",
    danger: true,
  });
  if (!ok) return;
  try {
    const res = await API.req(`/api/reports/${id}`, { method: "DELETE" });
    toast(res.message || "Laporan Kehilangan berhasil dihapus");
    if (ST.chatReportId === id) ST.chatReportId = null;
    await refreshStore();
  } catch (e) {
    return toast(e.message);
  }
  closeDlg();
  render();
}

async function extendReport(id) {
  try {
    const res = await API.req(`/api/reports/${id}/extend`, { method: "PATCH" });
    toast(res.message || "Masa aktif laporan diperpanjang +3 hari.");
    await refreshStore();
  } catch (e) {
    return toast(e.message);
  }
  closeDlg();
  app();
}

window._returnCache = window._returnCache || {};

async function takerInfoHtml(reportId, foundId = null) {
  try {
    const qs = reportId
      ? `lost_report_id=${encodeURIComponent(reportId)}`
      : `found_item_id=${encodeURIComponent(foundId)}`;
    const r = await API.req(`/api/returns?${qs}`);
    const t = (r.data || [])[0];
    if (!t) return "";
    window._returnCache[t.id] = t;
    return `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin:16px 0 8px">
      <h3 class="t" style="margin:0">Data Pengambil Barang</h3>
      <button type="button" class="btn sm ghost" onclick="printBeritaAcara(${t.id})">Cetak Berita Acara (PDF)</button>
    </div>
    <dl class="dl">
      <dt>Nama</dt><dd>${esc(t.taker_name)}</dd>
      <dt>NIM</dt><dd>${esc(t.taker_nim)}</dd>
      <dt>Program studi</dt><dd>${esc(t.taker_prodi)}</dd>
      <dt>No. HP</dt><dd>${esc(t.taker_phone)}</dd>
      ${t.returned_at ? `<dt>Waktu serah terima</dt><dd>${fmtT(t.returned_at)}</dd>` : ""}
      ${t.notes ? `<dt>Catatan</dt><dd>${esc(t.notes)}</dd>` : ""}
    </dl>
    ${[
      [t.taker_photo, "Foto KTM"],
      [t.taker_receipt, "Struk pembelian"],
      [t.taker_selfie, "Foto diri pengambil"],
    ]
      .filter((x) => x[0])
      .map(
        ([src, cap]) => `
      <figure style="margin:12px 0 0">
        <a href="${src}" target="_blank" rel="noopener"><img src="${src}" style="display:block;width:100%;max-height:320px;object-fit:contain;background:var(--soft);border-radius:8px;border:1px solid var(--line)"></a>
        <figcaption class="meta" style="margin-top:4px">${cap}</figcaption>
      </figure>`,
      )
      .join("")}`;
  } catch (_) {
    return "";
  }
}

function printBeritaAcara(returnId) {
  const t = (window._returnCache || {})[returnId];
  if (!t) return toast("Data berita acara tidak tersedia.");
  const rep = t.lost_report_id ? DB.reports.find((x) => x.id === t.lost_report_id) : null;
  const fnd = t.found_item_id ? DB.found.find((x) => x.id === t.found_item_id) : null;
  const item = rep || fnd || {};
  const adminName = t.verified_by_id ? uname(t.verified_by_id) : (ST.user ? ST.user.name : "Admin Kemahasiswaan");
  const w = window.open("", "_blank", "width=820,height=900");
  if (!w) return toast("Popup diblokir browser. Izinkan popup untuk mencetak.");
  w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Berita Acara Serah Terima #${t.id}</title>
    <style>
      body{font-family:Arial,Helvetica,sans-serif;color:#111;max-width:720px;margin:24px auto;padding:0 16px;line-height:1.5}
      header{border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:18px;text-align:center}
      h1{font-size:18px;margin:0}h2{font-size:14px;margin:18px 0 8px;border-bottom:1px solid #ddd;padding-bottom:4px}
      table{width:100%;border-collapse:collapse;font-size:13px}
      th,td{padding:6px 8px;border:1px solid #ccc;text-align:left;vertical-align:top}
      th{width:34%;background:#f5f5f5}
      ul{font-size:13px;padding-left:20px}
      .photos{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-top:10px}
      .photos figure{margin:0;border:1px solid #ddd;padding:6px;text-align:center}
      .photos img{max-width:100%;max-height:180px;object-fit:contain}
      .sig{display:flex;justify-content:space-between;margin-top:40px;font-size:13px;text-align:center}
      .sig div{width:42%}.sig .space{height:64px}
      @media print{body{margin:0}.no-print{display:none}}
    </style></head><body>
    <header>
      <h1>BERITA ACARA SERAH TERIMA BARANG</h1>
      <div style="font-size:12px;color:#555">Layanan Lost &amp; Found Terintegrasi Kampus • No. BA-${String(t.id).padStart(4, "0")}</div>
    </header>
    <p style="font-size:13px">Pada waktu <b>${esc(t.returned_at ? fmtT(t.returned_at) : fmtT(new Date()))}</b>, telah dilakukan verifikasi kepemilikan dan penyerahan barang dengan rincian berikut:</p>
    <h2>1. Data Barang</h2>
    <table>
      <tr><th>Jenis Pengembalian</th><td>${rep ? "Laporan Kehilangan Tercocokkan" : "Klaim Langsung Barang Temuan"}</td></tr>
      <tr><th>Nama Barang</th><td>${esc(item.name || "-")}</td></tr>
      <tr><th>Kategori / Warna / Merk</th><td>${esc(item.cat || "-")} / ${esc(item.color || "-")} / ${esc(item.brand || "-")}</td></tr>
      <tr><th>Lokasi</th><td>${esc(item.loc || "-")}</td></tr>
      <tr><th>Kode Rak/Loker</th><td>${esc((fnd && fnd.storage_location) || "-")}</td></tr>
    </table>
    <h2>2. Data Pengambil Barang</h2>
    <table>
      <tr><th>Nama Lengkap</th><td>${esc(t.taker_name || "-")}</td></tr>
      <tr><th>NIM</th><td>${esc(t.taker_nim || "-")}</td></tr>
      <tr><th>Program Studi</th><td>${esc(t.taker_prodi || "-")}</td></tr>
      <tr><th>Nomor HP / WhatsApp</th><td>${esc(t.taker_phone || "-")}</td></tr>
    </table>
    <h2>3. Checklist Verifikasi Kepemilikan (5/5 Terpenuhi)</h2>
    <ul>
      <li>[${t.check_1_details ? "✓" : " "}] Detail ciri khusus barang sesuai dengan keterangan pemilik</li>
      <li>[${t.check_2_contents ? "✓" : " "}] Isi dalam barang (jika ada) sesuai dengan keterangan pemilik</li>
      <li>[${t.check_3_proof ? "✓" : " "}] Bukti kepemilikan diperlihatkan (KTM, foto lama, struk, atau kunci)</li>
      <li>[${t.check_4_identity ? "✓" : " "}] Identitas mahasiswa sesuai dengan data pengambil</li>
      <li>[${t.check_5_signed ? "✓" : " "}] Pemilik/pengambil menandatangani berita acara penyerahan</li>
    </ul>
    <h2>4. Catatan Penyerahan</h2>
    <p style="font-size:13px">${esc(t.notes || "-")}</p>
    ${(t.taker_photo || t.taker_receipt || t.taker_selfie) ? `<h2>5. Dokumentasi</h2><div class="photos">
      ${t.taker_photo ? `<figure><img src="${t.taker_photo}"><figcaption style="font-size:11px">Foto KTM</figcaption></figure>` : ""}
      ${t.taker_receipt ? `<figure><img src="${t.taker_receipt}"><figcaption style="font-size:11px">Foto Struk</figcaption></figure>` : ""}
      ${t.taker_selfie ? `<figure><img src="${t.taker_selfie}"><figcaption style="font-size:11px">Foto Diri Pengambil</figcaption></figure>` : ""}
    </div>` : ""}
    <div class="sig">
      <div><div>Petugas / Admin Verifikator</div><div class="space"></div><b>( ${esc(adminName)} )</b></div>
      <div><div>Penerima / Pemilik Barang</div><div class="space"></div><b>( ${esc(t.taker_name || "Pengambil")} )</b></div>
    </div>
    <script>window.onload=function(){setTimeout(function(){window.print()},250)}</script>
    </body></html>`);
  w.document.close();
}

// Galeri laporan: kompatibel dengan photo tunggal dan format photos lama/baru.
function reportImages(r) {
  const raw = Array.isArray(r.photos) && r.photos.length ? r.photos : [r.photo];
  return raw
    .map((item) => {
      const image = typeof item === "string" ? { src: item } : (item || {});
      return image.src
        ? { src: image.src, alt: image.alt || r.name || "Foto barang", title: image.title || r.name || "Foto barang", caption: image.caption || image.title || r.name || "Foto barang", location: image.location || "" }
        : null;
    })
    .filter(Boolean)
    .filter((image, i, all) => all.findIndex((x) => x.src === image.src) === i);
}

let reportGalleryIndex = 0;
let reportGalleryImages = [];

function reportGalleryHtml(r) {
  reportGalleryImages = reportImages(r);
  reportGalleryIndex = 0;
  const count = reportGalleryImages.length;
  if (!count) {
    return `<div class="detail-no-photo" role="img" aria-label="Belum ada foto barang">${ic(IC.photo)}<span>Belum ada foto barang dilampirkan</span></div>`;
  }
  const first = reportGalleryImages[0];
  const showCaption = first.caption && first.caption.trim() !== String(r.name || "").trim();
  return `<section class="report-gallery has-photo" aria-label="Galeri foto ${esc(r.name)}">
    <div class="report-gallery-main">
      <img id="report-gallery-image" src="${esc(first.src)}" alt="${esc(first.alt)}" onerror="this.hidden=true;this.nextElementSibling.hidden=false">
      <div class="report-gallery-empty" hidden>${ic(IC.photo)}<span>Foto tidak tersedia</span></div>
      ${count > 1 ? `<button type="button" class="report-gallery-nav prev" aria-label="Foto sebelumnya" onclick="reportGalleryMove(-1)">‹</button><button type="button" class="report-gallery-nav next" aria-label="Foto berikutnya" onclick="reportGalleryMove(1)">›</button><span class="report-gallery-count" aria-live="polite">01 / ${String(count).padStart(2, "0")}</span>` : ""}
    </div>
    ${count > 1 ? `<div class="report-gallery-thumbs" role="list" aria-label="Pilih foto">${reportGalleryImages.map((image, i) => `<button type="button" class="report-gallery-thumb${i === 0 ? " is-active" : ""}" role="listitem" aria-label="Pilih foto ${i + 1}: ${esc(image.title)}" aria-pressed="${i === 0}" onclick="reportGallerySet(${i})"><img src="${esc(image.src)}" alt="${esc(image.alt)}"></button>`).join("")}</div>` : ""}
    ${showCaption || first.location ? `<p class="report-gallery-caption" id="report-gallery-caption">${showCaption ? esc(first.caption) : ""}${first.location ? `${showCaption ? " · " : ""}${esc(first.location)}` : ""}</p>` : ""}
  </section>`;
}

function reportGallerySet(index) {
  if (!reportGalleryImages.length) return;
  reportGalleryIndex = (index + reportGalleryImages.length) % reportGalleryImages.length;
  const image = reportGalleryImages[reportGalleryIndex];
  const main = $("#report-gallery-image");
  if (main) { main.src = image.src; main.alt = image.alt; main.hidden = false; }
  document.querySelector(".report-gallery-empty[hidden]")?.setAttribute("hidden", "");
  const count = document.querySelector(".report-gallery-count");
  if (count) count.textContent = `${String(reportGalleryIndex + 1).padStart(2, "0")} / ${String(reportGalleryImages.length).padStart(2, "0")}`;
  const caption = $("#report-gallery-caption");
  if (caption) caption.textContent = `${image.caption}${image.location ? ` · ${image.location}` : ""}`;
  document.querySelectorAll(".report-gallery-thumb").forEach((thumb, i) => { thumb.classList.toggle("is-active", i === reportGalleryIndex); thumb.setAttribute("aria-pressed", String(i === reportGalleryIndex)); });
}
function reportGalleryMove(step) { reportGallerySet(reportGalleryIndex + step); }
document.addEventListener("keydown", (event) => {
  if (!$("dialog")?.open || !reportGalleryImages.length) return;
  if (event.key === "ArrowLeft") { event.preventDefault(); reportGalleryMove(-1); }
  if (event.key === "ArrowRight") { event.preventDefault(); reportGalleryMove(1); }
});

// Modal Detail Laporan Kehilangan

async function detail(id) {
  const r = DB.reports.find((x) => x.id === id);
  if (!r) return;
  const isAdm = ST.user && ST.user.role === "admin";
  const isPetugas = ST.user && ST.user.role === "petugas";
  const isOwner = ST.user && Number(ST.user.id) === Number(r.uid);
  const expireDate = exp(r);
  const showExpiry = expireDate && (r.status === "ACTIVE" || r.status === "EXPIRED");
  const reporterName = r.user_name || uname(r.uid) || "Pelapor";
  const takerHtml = isAdm ? await takerInfoHtml(r.id) : "";

  let matchBoxHtml = "";
  if (isAdm && r.status === "FOUND" && Array.isArray(DB.matches)) {
    const match = DB.matches.find((m) => Number(m.lost_report_id) === Number(r.id));
    const mf = match ? DB.found.find((f) => Number(f.id) === Number(match.found_item_id)) : null;
    if (mf) {
      matchBoxHtml = `<div class="detail-match-box">
        <div>
          <span class="detail-label">Barang Temuan Tercocokkan</span>
          <b>${esc(mf.name)}</b>
          <div class="meta">${esc(mf.loc)}${mf.storage_location ? ` • Rak ${esc(mf.storage_location)}` : ""}</div>
        </div>
        <button type="button" class="btn ghost sm" onclick="detailFound(${mf.id})">Lihat Temuan</button>
      </div>`;
    }
  }

  const chatBtn = !isPetugas
    ? `<button type="button" class="btn ghost sm" onclick="chatAbout(${r.id})">${isAdm ? "Chat Pelapor" : "Chat Admin"}</button>`
    : "";

  const canExtend = (isOwner || isAdm) && r.status === "EXPIRED" && (r.extension_count || 0) < 2;
  const primaryActions = [
    canExtend ? `<button type="button" class="btn sm" onclick="extendReport(${r.id})">Perpanjang +3 Hari</button>` : "",
    isAdm && r.status === "PENDING" ? `<button type="button" class="btn bad sm" onclick="closeDlg();rejectReportPrompt(${r.id})">Tolak</button><button type="button" class="btn sm" onclick="setR(${r.id},'ACTIVE');closeDlg()">Setujui (ACC)</button>` : "",
    isAdm && r.status === "FOUND" ? `<button type="button" class="btn sm" onclick="closeDlg();verif(${r.id})">Verifikasi Kepemilikan</button>` : "",
  ].filter(Boolean).join("");

  dlg(`
    <div class="detail-topbar">
      <div class="detail-topbar-left">
        <span class="detail-type-pill lost">Laporan Hilang</span>
        ${badge(r.status)}
      </div>
      <button type="button" class="modal-close-x" aria-label="Tutup" onclick="closeDlg()">&times;</button>
    </div>
    <div class="detail-title-block">
      <h2>${esc(r.name)}</h2>
      <span class="detail-cat-chip">${esc(r.cat)}</span>
    </div>
    ${r.status === "REJECTED" && r.rejected_reason ? `<div class="info-banner detail-reject-banner"><b>Alasan penolakan:</b> ${esc(r.rejected_reason)}</div>` : ""}
    ${reportGalleryHtml(r)}
    <div class="detail-specs">
      <div class="detail-spec"><span class="detail-label">Warna</span><b>${esc(r.color || "-")}</b></div>
      <div class="detail-spec"><span class="detail-label">Merk</span><b>${esc(r.brand || "-")}</b></div>
      <div class="detail-spec wide"><span class="detail-label">Lokasi Hilang</span><b>${esc(r.loc || "-")}</b></div>
      <div class="detail-spec"><span class="detail-label">Tanggal Hilang</span><b>${fmt(r.date)}</b></div>
      ${isAdm ? `<div class="detail-spec"><span class="detail-label">Pelapor</span><b>${esc(reporterName)}</b></div>` : ""}
      ${showExpiry ? `<div class="detail-spec${isAdm ? " wide" : ""}"><span class="detail-label">Masa Aktif s/d</span><b>${fmt(expireDate)} <span class="detail-sub-note">(Perpanjangan ${r.extension_count || 0}/2)</span></b></div>` : ""}
    </div>
    <div class="detail-desc-box">
      <span class="detail-label">Ciri &amp; Deskripsi</span>
      <p>${esc(r.desc || "-")}</p>
    </div>
    ${matchBoxHtml}
    ${takerHtml}
    <div class="foot detail-foot">
      <div class="foot-left">
        ${canDelete() ? `<button type="button" class="btn bad sm" onclick="deleteReport(${r.id})">Hapus</button>` : ""}
      </div>
      <div class="foot-right">
        ${chatBtn}
        ${primaryActions}
      </div>
    </div>
  `);
}

// Modal Detail Barang Temuan

function verif(id) {
  const r = DB.reports.find((x) => x.id === id);
  if (!r) return;
  const u = uobj(r.uid);

  dlg(`
    <h2>Verifikasi Kepemilikan Barang</h2>
    <p class="meta">${esc(r.name)} &bull; Pemilik: ${esc(u.name)} (NIM: ${esc(u.nim)})</p>
    <div class="info-banner" style="margin:12px 0">
      Admin wajib memeriksa kecocokan fisik barang dan identitas sebelum barang diserahkan.
    </div>
    <div class="f"><label>Nama pengambil <span style="color:var(--err)">*</span></label>
      <input id="vnama" required maxlength="100" value="${esc(u.name)}"></div>
    <div class="f"><label>NIM pengambil <span style="color:var(--err)">*</span></label>
      <input id="vnim" required maxlength="30" value="${esc(u.nim)}"></div>
    <div class="f"><label>Program studi <span style="color:var(--err)">*</span></label>
      <input id="vprodi" required maxlength="80" value="${esc(u.prodi)}"></div>
    <div class="f"><label>Nomor HP / WhatsApp pengambil <span style="color:var(--err)">*</span></label>
      <input id="vhp" required inputmode="tel" maxlength="16" placeholder="Contoh: 081234567890"></div>
    <div class="f"><label>Foto KTM <span style="color:var(--err)">*</span></label>
      <input id="vfoto" type="file" accept="image/jpeg,image/png,image/webp" onchange="previewImg(this,'#pv-verif')">
      <img id="pv-verif" class="img-preview" style="display:none;max-width:100%;max-height:200px;object-fit:contain;margin-top:8px;border-radius:8px"></div>
    <div class="f"><label>Foto struk pembelian <span style="color:var(--mute);font-weight:400">(opsional)</span></label>
      <input id="vstruk" type="file" accept="image/jpeg,image/png,image/webp" onchange="previewImg(this,'#pv-struk')">
      <img id="pv-struk" class="img-preview" style="display:none;max-width:100%;max-height:200px;object-fit:contain;margin-top:8px;border-radius:8px"></div>
    <div class="f"><label>Foto diri pengambil <span style="color:var(--err)">*</span></label>
      <input id="vselfie" type="file" accept="image/jpeg,image/png,image/webp" onchange="previewImg(this,'#pv-selfie')">
      <img id="pv-selfie" class="img-preview" style="display:none;max-width:100%;max-height:200px;object-fit:contain;margin-top:8px;border-radius:8px"></div>
    <div class="chk">
      <label><input type="checkbox"> 1. Detail ciri khusus barang sesuai dengan keterangan pelapor</label>
      <label><input type="checkbox"> 2. Isi dalam barang (jika ada) sesuai dengan keterangan pemilik</label>
      <label><input type="checkbox"> 3. Bukti kepemilikan diperlihatkan (KTM, foto lama, struk, atau pola kunci)</label>
      <label><input type="checkbox"> 4. Identitas mahasiswa sesuai dengan akun pelapor</label>
      <label><input type="checkbox"> 5. Pemilik menandatangani bukti penyerahan barang</label>
    </div>
    <div class="f">
      <label>Catatan penyerahan / nomor bukti</label>
      <textarea id="vnotes" placeholder="Tuliskan catatan verifikasi barang dan tanggal serah terima..."></textarea>
    </div>
    <div class="foot">
      <button class="btn ghost" onclick="$('dialog').close()">Batal</button>
      <button class="btn bad" type="button" onclick="failVerifMatch(${id})">Verifikasi Gagal (Batalkan Match)</button>
      <button class="btn" onclick="submitVerifReturn(${id})">Serahkan Barang (RETURNED)</button>
    </div>
  `);
}

async function failVerifMatch(id) {
  const reason = await uiPrompt({
    title: "Verifikasi Gagal — Batalkan Match",
    message: "Laporan akan dikembalikan ke status ACTIVE/EXPIRED dan barang temuan kembali ke status APPROVED untuk dicocokkan ulang.",
    label: "Alasan kegagalan verifikasi *",
    placeholder: "Contoh: Pengklaim tidak dapat menyebutkan ciri khusus barang...",
    required: true,
    multiline: true,
    confirmText: "Batalkan Match",
    danger: true,
  });
  if (reason === null) return;
  try {
    const res = await API.req("/api/matches/unmatch", {
      method: "POST",
      body: { lost_report_id: id, reason },
    });
    toast(res.message || "Match dibatalkan. Barang dikembalikan ke status APPROVED.");
    await refreshStore();
  } catch (e) {
    return toast(e.message);
  }
  const appDlg = document.querySelector("dialog.app-modal");
  if (appDlg) appDlg.close();
  app();
}

function verifDirectFound(foundId) {
  const f = DB.found.find((x) => x.id === foundId);
  if (!f) return toast("Barang temuan tidak ditemukan.");
  dlg(`
    <h2>Klaim Langsung Barang Temuan</h2>
    <p class="meta">${esc(f.name)} &bull; Lokasi temuan: ${esc(f.loc)}${f.storage_location ? ` &bull; Rak: ${esc(f.storage_location)}` : ""}</p>
    <div class="info-banner" style="margin:12px 0">
      Pengembalian langsung tanpa laporan kehilangan. Admin wajib memverifikasi seluruh 5 poin kepemilikan sebelum barang diserahkan.
    </div>
    <div class="f"><label>Nama pengambil <span style="color:var(--err)">*</span></label>
      <input id="vnama" required maxlength="100" placeholder="Nama lengkap mahasiswa"></div>
    <div class="f"><label>NIM pengambil <span style="color:var(--err)">*</span></label>
      <input id="vnim" required maxlength="30" placeholder="Contoh: 2211001"></div>
    <div class="f"><label>Program studi <span style="color:var(--err)">*</span></label>
      <input id="vprodi" required maxlength="80" placeholder="Contoh: S-1 Teknik Informatika"></div>
    <div class="f"><label>Nomor HP / WhatsApp pengambil <span style="color:var(--err)">*</span></label>
      <input id="vhp" required inputmode="tel" maxlength="16" placeholder="Contoh: 081234567890"></div>
    <div class="f"><label>Foto KTM <span style="color:var(--err)">*</span></label>
      <input id="vfoto" type="file" accept="image/jpeg,image/png,image/webp" onchange="previewImg(this,'#pv-verif')">
      <img id="pv-verif" class="img-preview" style="display:none;max-width:100%;max-height:200px;object-fit:contain;margin-top:8px;border-radius:8px"></div>
    <div class="f"><label>Foto struk pembelian <span style="color:var(--mute);font-weight:400">(opsional)</span></label>
      <input id="vstruk" type="file" accept="image/jpeg,image/png,image/webp" onchange="previewImg(this,'#pv-struk')">
      <img id="pv-struk" class="img-preview" style="display:none;max-width:100%;max-height:200px;object-fit:contain;margin-top:8px;border-radius:8px"></div>
    <div class="f"><label>Foto diri pengambil <span style="color:var(--err)">*</span></label>
      <input id="vselfie" type="file" accept="image/jpeg,image/png,image/webp" onchange="previewImg(this,'#pv-selfie')">
      <img id="pv-selfie" class="img-preview" style="display:none;max-width:100%;max-height:200px;object-fit:contain;margin-top:8px;border-radius:8px"></div>
    <div class="chk">
      <label><input type="checkbox"> 1. Detail ciri khusus barang sesuai dengan keterangan pengambil</label>
      <label><input type="checkbox"> 2. Isi dalam barang (jika ada) sesuai dengan keterangan pemilik</label>
      <label><input type="checkbox"> 3. Bukti kepemilikan diperlihatkan (KTM, foto lama, struk, atau pola kunci)</label>
      <label><input type="checkbox"> 4. Identitas mahasiswa sesuai dengan KTM yang ditunjukkan</label>
      <label><input type="checkbox"> 5. Pemilik menandatangani bukti penyerahan barang</label>
    </div>
    <div class="f">
      <label>Catatan penyerahan / nomor bukti</label>
      <textarea id="vnotes" placeholder="Tuliskan catatan verifikasi barang dan tanggal serah terima..."></textarea>
    </div>
    <div class="foot">
      <button class="btn ghost" onclick="$('dialog').close()">Batal</button>
      <button class="btn" onclick="submitDirectFoundReturn(${foundId})">Serahkan Langsung (RETURNED)</button>
    </div>
  `);
}

async function submitDirectFoundReturn(foundId) {
  const takerName = $("#vnama").value.trim();
  const takerNim = $("#vnim").value.trim();
  const takerProdi = $("#vprodi").value.trim();
  const takerHp = $("#vhp").value.trim().replace(/[\s-]/g, "");
  if (!takerName || !takerNim || !takerProdi)
    return toast("Lengkapi data diri pengambil (nama, NIM, program studi).");
  if (!/^(\+62|62|0)8[0-9]{8,12}$/.test(takerHp))
    return toast("Nomor HP pengambil tidak valid.");
  let takerPhoto,
    takerReceipt = "",
    takerSelfie;
  try {
    takerPhoto = await readImageSmall($("#vfoto").files[0], 800, "Foto KTM");
    const struk = $("#vstruk").files[0];
    if (struk) takerReceipt = await readImageSmall(struk, 800, "Foto struk");
    takerSelfie = await readImageSmall($("#vselfie").files[0], 800, "Foto diri");
  } catch (err) {
    return toast(err.message);
  }
  const chks = [...document.querySelectorAll("dialog input[type=checkbox]")];
  if (!chks.every((c) => c.checked)) {
    return toast("Harap centang semua 5 poin verifikasi kepemilikan terlebih dahulu.");
  }
  const notes = $("#vnotes") ? $("#vnotes").value.trim() : "";
  try {
    const res = await API.req("/api/returns", {
      method: "POST",
      body: {
        lost_report_id: null,
        found_item_id: foundId,
        user_id: null,
        notes: notes || "Klaim langsung barang temuan setelah verifikasi 5 poin lengkap.",
        taker_name: takerName,
        taker_nim: takerNim,
        taker_prodi: takerProdi,
        taker_phone: takerHp,
        taker_photo: takerPhoto,
        taker_receipt: takerReceipt,
        taker_selfie: takerSelfie,
        check_1_details: true,
        check_2_contents: true,
        check_3_proof: true,
        check_4_identity: true,
        check_5_signed: true,
      },
    });
    toast(res.message || "Barang temuan diserahkan melalui klaim langsung!");
    await refreshStore();
  } catch (e) {
    return toast(e.message);
  }
  closeDlg();
  app();
}

async function submitVerifReturn(id) {
  const takerName = $("#vnama").value.trim();
  const takerNim = $("#vnim").value.trim();
  const takerProdi = $("#vprodi").value.trim();
  const takerHp = $("#vhp").value.trim().replace(/[\s-]/g, "");
  if (!takerName || !takerNim || !takerProdi)
    return toast("Lengkapi data diri pengambil (nama, NIM, program studi).");
  if (!/^(\+62|62|0)8[0-9]{8,12}$/.test(takerHp))
    return toast("Nomor HP pengambil tidak valid.");
  let takerPhoto,
    takerReceipt = "",
    takerSelfie;
  try {
    takerPhoto = await readImageSmall($("#vfoto").files[0], 800, "Foto KTM");
    const struk = $("#vstruk").files[0];
    if (struk) takerReceipt = await readImageSmall(struk, 800, "Foto struk");
    takerSelfie = await readImageSmall(
      $("#vselfie").files[0],
      800,
      "Foto diri",
    );
  } catch (err) {
    return toast(err.message);
  }
  const chks = [...document.querySelectorAll("dialog input[type=checkbox]")];
  if (!chks.every((c) => c.checked)) {
    return toast(
      "Harap centang semua 5 poin verifikasi kepemilikan terlebih dahulu.",
    );
  }
  const notes = $("#vnotes") ? $("#vnotes").value.trim() : "";
  const r = DB.reports.find((x) => x.id === id);
  if (!r) return toast("Laporan tidak ditemukan.");
  const match = DB.matches
    ? DB.matches.find((m) => m.lost_report_id === id)
    : null;
  const foundId = match ? match.found_item_id : null;
  try {
    const res = await API.req("/api/returns", {
      method: "POST",
      body: {
        lost_report_id: id,
        found_item_id: foundId,
        user_id: r.uid,
        notes: notes || "Barang diserahkan setelah verifikasi 5 poin lengkap.",
        taker_name: takerName,
        taker_nim: takerNim,
        taker_prodi: takerProdi,
        taker_phone: takerHp,
        taker_photo: takerPhoto,
        taker_receipt: takerReceipt,
        taker_selfie: takerSelfie,
        check_1_details: true,
        check_2_contents: true,
        check_3_proof: true,
        check_4_identity: true,
        check_5_signed: true,
      },
    });
    toast(res.message || "Barang telah berhasil diverifikasi dan diserahkan!");
    await refreshStore();
  } catch (e) {
    return toast(e.message);
  }
  closeDlg();
  app();
}
