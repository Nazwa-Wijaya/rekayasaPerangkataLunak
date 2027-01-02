# Lost & Found Terintegrasi Kampus

> **Satu tempat resmi untuk melaporkan barang hilang, satu pintu untuk mengelola barang temuan, dan satu sistem untuk mengembalikan barang kepada pemiliknya.**

---

## 1. Ringkasan dalam 1 Menit

**Lost & Found Terintegrasi Kampus** adalah aplikasi web berbasis **Node.js (Express.js)**, **MySQL/MariaDB**, dan **Vanilla JavaScript (SPA)** yang digunakan untuk mengelola laporan barang hilang dan barang temuan di lingkungan kampus.

Mahasiswa dapat membuat laporan kehilangan melalui website setelah akun dan KTM-nya diverifikasi oleh Admin. Barang temuan **tidak dapat langsung diunggah oleh mahasiswa**—penemu wajib menyerahkannya kepada **Petugas atau Admin**. Sistem mendukung pencocokan laporan hilang dengan barang temuan, **klaim langsung barang temuan** (tanpa perlu membuat laporan kehilangan terlebih dahulu), pembatalan match bila verifikasi gagal, perpanjangan masa aktif laporan (maks. 2×), retensi barang temuan **30 hari (`ARCHIVED`)**, pelacakan serah terima fisik Petugas → Admin + kode rak/loker, serta **cetak Berita Acara Serah Terima (PDF)**.

| Pertanyaan | Jawaban |
|---|---|
| Untuk siapa? | Mahasiswa (`user`), Petugas (`petugas`), dan Admin (`admin`) |
| Apa yang dilakukan User? | Registrasi (upload KTM), login, melihat forum Lost & Found, membuat & memperpanjang laporan kehilangan, memantau status/alasan penolakan, dan chat dengan Admin |
| Bagaimana jika mahasiswa menemukan barang? | Barang diserahkan langsung kepada Petugas atau Admin |
| Apa peran Petugas? | Menerima barang temuan, mencatat detail & data penemu (opsional), dan mengunggah foto barang (`PENDING_APPROVAL`, posisi fisik `AT_PETUGAS`) |
| Apa peran Admin? | Verifikasi akun KTM mahasiswa, ACC/tolak laporan & temuan (wajib alasan bila ditolak), konfirmasi serah terima fisik + kode rak, input temuan langsung, mencocokkan/membatalkan match, melayani klaim langsung, chat, validasi pengembalian & cetak Berita Acara PDF, serta pengarsipan >30 hari |
| Berapa lama laporan aktif? | Maksimal **3 hari** sejak disetujui (dapat diperpanjang +3 hari, maks. **2×**) |
| Berapa lama barang temuan disimpan? | Hingga **30 hari** di status `APPROVED`, lalu otomatis diarsipkan (`ARCHIVED`) bila tidak diambil |
| Kenapa lebih baik dari grup WhatsApp? | Data terpusat, terstruktur, terverifikasi KTM & Admin, ciri rahasia terjaga, memiliki status, riwayat pengembalian/berita acara, serta audit log |

---

## 2. Masalah dan Solusi

| Masalah di Grup Chat | Solusi di Sistem |
|---|---|
| Informasi tertimbun chat baru | Forum Lost & Found terstruktur dengan pencarian dan filter |
| Laporan lama sulit dicari | Database MySQL/MariaDB terpusat |
| Format informasi tidak seragam | Form laporan baku (kategori, warna, merk, gedung, lokasi, ruang kelas, ciri khusus) |
| Siapa saja bisa posting (rawan laporan palsu) | Registrasi wajib upload KTM + verifikasi akun dan laporan oleh Admin |
| Ciri rahasia barang terbaca orang lain | Deskripsi ciri khusus & NIM disembunyikan dari publik/non-pemilik |
| Barang temuan tidak jelas keberadaannya | Diserahkan ke Petugas/Admin, ada status posisi fisik (`AT_PETUGAS`/`AT_ADMIN`) & kode rak/loker |
| Tidak ada status & batas waktu jelas | Status terstruktur (`PENDING`, `ACTIVE`, `FOUND`, `RETURNED`, `REJECTED`, `EXPIRED`, `ARCHIVED`) |
| Tidak ada kepastian barang temuan lama | Retensi otomatis **30 hari** → `ARCHIVED` |
| Sulit mencocokkan atau membatalkan klaim | Fitur pencocokan (`matches`), **batalkan match** bila verifikasi gagal, dan **klaim langsung** |
| Tidak ada bukti riwayat pengembalian | 5 checklist verifikasi, data/foto pengambil, **cetak Berita Acara PDF**, dan `audit_logs` |

---

## 3. Aturan Utama Sistem

1. Sistem memiliki **3 role**: **User (Mahasiswa)**, **Petugas**, dan **Admin**.
2. Mahasiswa yang mendaftar wajib mengunggah **Foto KTM** dan menunggu verifikasi Admin (`PENDING → ACTIVE`) sebelum dapat login.
3. User **tidak dapat mengunggah barang temuan** secara langsung; barang temuan wajib diserahkan kepada **Petugas atau Admin**.
4. Barang temuan yang diinput **Petugas** berstatus `PENDING_APPROVAL` (`AT_PETUGAS`) sampai di-ACC Admin (`APPROVED`) dan dikonfirmasi serah terima fisiknya (`AT_ADMIN`) beserta kode rak/loker.
5. Barang temuan yang diinput **Admin** langsung berstatus `APPROVED` (`AT_ADMIN`).
6. Setiap penolakan akun, laporan kehilangan, atau barang temuan **wajib menyertakan alasan penolakan (`rejected_reason`)**.
7. Laporan kehilangan aktif maksimal **3 hari** (`expired_at = approved_at + 3 hari`), otomatis berubah ke `EXPIRED`, dan dapat diperpanjang +3 hari hingga **2 kali** oleh pemilik atau Admin.
8. Barang temuan `APPROVED` yang tidak diambil lebih dari **30 hari** otomatis diarsipkan (`ARCHIVED`).
9. Pengembalian barang (baik dari hasil pencocokan maupun **klaim langsung** tanpa laporan kehilangan) wajib lolos seluruh **5 checklist verifikasi** + data & dokumentasi pengambil, dan dapat dicetak sebagai **Berita Acara Serah Terima (PDF)**.
10. Jika verifikasi kepemilikan **gagal**, Admin dapat membatalkan match (**Verifikasi Gagal**): barang temuan kembali `APPROVED`, laporan kembali `ACTIVE`/`EXPIRED`, dan insiden tercatat di `audit_logs`.

---

## 4. Peran Pengguna & Hak Akses

| Role | Hak Akses & Fitur Utama |
|---|---|
| **User (Mahasiswa)** | Registrasi akun & upload foto KTM, login & reset password via OTP email, membuat laporan barang hilang (tanggal default hari ini), memperpanjang laporan `EXPIRED` (maks. 2×), melihat alasan bila ditolak, melihat forum publik (cari & filter), serta chat dengan Admin. |
| **Petugas** | Login staf, dashboard petugas, menerima & menginput data barang temuan + data penemu opsional (posisi fisik `AT_PETUGAS`), mengunggah foto barang temuan (menunggu ACC Admin), melihat riwayat barang diterima beserta posisi fisik & alasan penolakan jika ditolak, serta forum barang. |
| **Admin** | Login staf, dashboard statistik & antrean, verifikasi akun KTM, ACC/tolak laporan hilang & barang temuan (wajib alasan), konfirmasi serah terima fisik & kode rak/loker, input barang temuan langsung, pencocokan barang & pembatalan match (`unmatch`), **klaim langsung barang temuan**, verifikasi 5 checklist & **cetak Berita Acara PDF**, arsip barang >30 hari, chat mahasiswa, data master, serta audit log. |

---

## 5. Flowchart Sistem (v2)

Berikut adalah diagram alur kerja lengkap sistem **Lost & Found Terintegrasi Kampus (v2)** yang mencakup registrasi & verifikasi KTM, alur laporan kehilangan (+ perpanjangan), barang temuan & serah terima fisik, pencocokan/klaim langsung, retensi 30 hari, pembatalan match, hingga cetak Berita Acara Serah Terima:

<p align="center">
  <img src="docs/flowchart.png" alt="Flowchart Sistem Lost & Found Terintegrasi Kampus (v2)" width="760" />
</p>

> File sumber diagram vektor PDF tersedia di repository ini: [`flow.pdf`](flow.pdf).

### Ringkasan Alur Flowchart

1. **Autentikasi & Registrasi KTM** — User baru wajib mendaftar dengan foto KTM (`PENDING`) → Admin memverifikasi (ditolak + alasan atau `ACTIVE`) → Login menggunakan JWT.
2. **Alur 1: Laporan Barang Hilang** — Form laporan (tgl default hari ini) → `PENDING` → Verifikasi Admin (ditolak + alasan → `REJECTED`; ACC → `ACTIVE` selama 3 hari, ciri rahasia disembunyikan dari publik) → Bila lewat 3 hari menjadi `EXPIRED`, dapat diperpanjang +3 hari maks. **2×**.
3. **Alur 2: Barang Temuan** — Mahasiswa menyerahkan barang ke:
   - **Admin**: Input barang + kode rak/loker → langsung **`APPROVED` (`AT_ADMIN`)**.
   - **Petugas**: Input barang + data penemu opsional → `PENDING_APPROVAL` (`AT_PETUGAS`) → Admin verifikasi, ACC & terima fisik + kode rak (ditolak + alasan → `REJECTED`; disetujui → **`APPROVED` / `AT_ADMIN`**).
4. **Alur 3: Pencocokan, Klaim Langsung, Retensi 30 Hari, & Pengembalian** — Admin mencocokkan laporan atau memproses klaim langsung pemilik. Bila belum cocok/diklaim, barang disimpan di rak Admin dan diarsipkan (`ARCHIVED`) jika >30 hari. Bila cocok/diklaim → chat & verifikasi 5 checklist + foto pengambil:
   - **Tidak valid**: Batalkan match (`unmatch`), barang kembali `APPROVED`, laporan kembali `ACTIVE`/`EXPIRED`, tercatat di `audit_logs`.
   - **Valid**: Serahkan barang, **cetak Berita Acara Serah Terima (PDF)**, status menjadi **`RETURNED`**.

---

## 6. Contoh Skenario

### A. Skenario Normal (Laporan Hilang & Barang Temuan)
Rina kehilangan dompet kulit hitam merk Eiger di Gedung A - Ruang Kelas 305.
1. Rina login dan membuat laporan kehilangan (`PENDING`).
2. Admin menyetujui laporan (`ACTIVE`, aktif 3 hari; ciri rahasia hanya tampil ke Rina & Admin).
3. Dimas menemukan dompet dan menyerahkannya kepada **Petugas** (data penemu dicatat opsional).
4. Petugas mencatat & mengunggah foto (`PENDING_APPROVAL`, posisi `AT_PETUGAS`).
5. Admin menerima barang fisik di kantor (`AT_ADMIN`), mengisi kode rak `Rak A-03`, dan ACC (`APPROVED`).
6. Admin mencocokkan laporan Rina dengan temuan tersebut (`FOUND` / `MATCHED`).
7. Admin menghubungi Rina via chat, memverifikasi 5 checklist + data/foto pengambil, lalu menyerahkan barang dan mencetak **Berita Acara Serah Terima (PDF)** (`RETURNED`).

### B. Skenario Klaim Langsung (Tanpa Laporan Hilang)
Budi kehilangan tumbler namun belum membuat laporan. Ia melihat tumblernya sudah tampil di forum barang temuan (`APPROVED`), menghubungi Admin via chat, datang untuk verifikasi 5 checklist, dan Admin langsung menyerahkannya lewat menu **Pengembalian → Klaim Langsung Barang Temuan** (`RETURNED`).

---

## 7. Status Sistem

### Status Laporan Kehilangan (`lost_reports`)

| Status | Arti |
|---|---|
| `PENDING` | Menunggu verifikasi Admin |
| `REJECTED` | Ditolak Admin (disertai `rejected_reason`) |
| `ACTIVE` | Aktif di forum (3 hari, dapat diperpanjang maks. 2×) |
| `FOUND` | Sudah dicocokkan dengan barang temuan |
| `RETURNED` | Sudah dikembalikan ke pemilik |
| `EXPIRED` | Masa aktif 3 hari berakhir tanpa kecocokan |

### Status Barang Temuan (`found_items`)

| Status | Arti |
|---|---|
| `PENDING_APPROVAL` | Diinput Petugas, menunggu ACC Admin |
| `APPROVED` | Disetujui Admin & tampil di forum |
| `MATCHED` | Sudah dicocokkan dengan laporan kehilangan |
| `RETURNED` | Sudah dikembalikan ke pemilik |
| `REJECTED` | Ditolak Admin (disertai `rejected_reason`) |
| `ARCHIVED` | Diarsipkan (tidak diambil >30 hari / arsip manual Admin) |

---

## 8. Desain Database

Skema terpusat di [`database/database.sql`](database/database.sql) (database `lost_and_found_kampus`, kompatibel MySQL/MariaDB):

| Tabel | Fungsi | Kolom Baru / Utama |
|---|---|---|
| `users` | Akun Mahasiswa, Petugas, Admin | `id`, `name`, `nim`, `email`, `prodi`, `username`, `password_hash`, `role`, `verification_status`, `ktm_photo`, `rejected_reason`, `verified_by_id`, `verified_at` |
| `password_reset_tokens` | Token OTP reset password | `id`, `user_id`, `token_hash`, `expires_at`, `used_at`, `attempts` |
| `categories` | Master kategori barang | `id`, `name` |
| `lost_reports` | Laporan barang hilang | `id`, `user_id`, `category_id`, `item_name`, `color`, `brand`, `building`, `lost_location`, `classroom_number`, `lost_date`, `description`, `photo`, `status`, `rejected_reason`, `extension_count`, `approved_at`, `expired_at` |
| `found_items` | Barang temuan | `id`, `category_id`, `item_name`, `color`, `brand`, `building`, `found_location`, `classroom_number`, `found_date`, `description`, `photo`, `status`, `finder_name`, `finder_contact`, `storage_location`, `handover_status`, `rejected_reason`, `archived_at`, `received_by_id`, `received_by_name`, `approved_by_id`, `approved_at` |
| `matches` | Pencocokan laporan & temuan | `id`, `lost_report_id`, `found_item_id`, `matched_by_id`, `matched_at`, `notes` |
| `returns` | Berita acara pengembalian | `id`, `lost_report_id` *(nullable)*, `found_item_id`, `user_id` *(nullable)*, `verified_by_id`, `returned_at`, `check_1_details`..`check_5_signed`, `notes`, `taker_name`, `taker_nim`, `taker_prodi`, `taker_phone`, `taker_photo`, `taker_receipt`, `taker_selfie` |
| `messages` | Chat Mahasiswa–Admin | `id`, `user_id`, `sender_role`, `sender_id`, `report_id`, `message`, `is_read`, `created_at` |
| `audit_logs` | Log aktivitas & audit sistem | `id`, `actor_id`, `action`, `target_type`, `target_id`, `detail`, `created_at` |

> Untuk database lama yang sudah memiliki data, jalankan migrasi idempoten: `node backend/migrate-workflow-v2.js`.

---

## 9. Ringkasan Endpoint API Utama

| Method & Endpoint | Akses | Keterangan |
|---|---|---|
| `GET /api/stats` | Publik | Statistik agregat beranda (tanpa PII) |
| `GET /api/reports` | Opsional Auth | Daftar laporan (publik hanya lihat forum & ciri rahasia disembunyikan); dukung `?page=&limit=` dan `?exclude_photos=1` |
| `POST /api/reports` | User | Buat laporan kehilangan baru |
| `PATCH /api/reports/:id/approve` | Admin | ACC / tolak laporan (tolak wajib `reason`) |
| `PATCH /api/reports/:id/extend` | User / Admin | Perpanjang masa aktif +3 hari (maks. 2×) |
| `GET /api/found` | Opsional Auth | Daftar barang temuan (auto-archive >30 hari); kontak penemu hanya untuk staf |
| `POST /api/found` | Petugas / Admin | Catat barang temuan (+ penemu opsional & kode rak) |
| `PATCH /api/found/:id/approve` | Admin | ACC / tolak barang temuan (tolak wajib `reason`) |
| `PATCH /api/found/:id/handover` | Admin | Konfirmasi serah terima fisik `AT_PETUGAS → AT_ADMIN` + kode rak |
| `PATCH /api/found/:id/archive` | Admin | Arsipkan barang temuan `APPROVED → ARCHIVED` |
| `POST /api/matches` | Admin | Cocokkan `ACTIVE` + `APPROVED` secara transaksional |
| `POST /api/matches/unmatch` | Admin | Batalkan match (verifikasi gagal) + catat audit log |
| `GET /api/returns` | Admin | Riwayat pengembalian (filter `?lost_report_id=` / `?found_item_id=`) |
| `POST /api/returns` | Admin | Pengembalian hasil match **atau** klaim langsung (wajib 5 checklist `true`) |
| `GET /api/messages` | User / Admin | Chat Mahasiswa–Admin dengan pencarian nama/NIM di panel Admin (Petugas ditolak `403`) |
| `PATCH /api/auth/profile` | Auth | Ubah profil sendiri (wajib `current_password`, proteksi anti-tamper field sensitif `403` + audit log, rate limited) |
| `PATCH /api/auth/password` | Auth | Ganti password sendiri (wajib `current_password`, kebijakan password kuat, hapus OTP lama & cabut JWT aktif) |

---

## 10. Tech Stack & Struktur Proyek

| Lapisan | Teknologi |
|---|---|
| **Frontend** | HTML5, CSS3 (Modular CSS), Vanilla JavaScript (SPA Modular), GSAP + ScrollTrigger |
| **Backend** | Node.js, Express.js (`bcryptjs`, `jsonwebtoken`, `express-validator`, `express-rate-limit`, `multer`, `nodemailer`, `cors`, `dotenv`) |
| **Database** | MySQL / MariaDB (`mysql2`) |
| **Testing** | Node.js built-in test runner (`node --test`) |
| **Deployment** | Vercel (`vercel.json`) |

```text
.
├── backend/
│   ├── config/          # Koneksi DB (DB_MODE=local/cloud) & daftar prodi
│   ├── middleware/      # JWT auth (requireAuth, optionalAuth), rate limiter, upload KTM
│   ├── routes/          # API routes (auth, stats, reports, found, matches, returns, messages, users, categories, prodi, deletes, uploads)
│   ├── tests/           # Automated backend tests (api.test.js)
│   ├── utils/           # Audit log, auto-expire/archive, sanitized error & pagination helpers
│   ├── .env.example     # Template variabel environment
│   ├── migrate-workflow-v2.js  # Migrasi idempoten ke skema v2
│   ├── app.js           # Konfigurasi Express & CORS allowlist
│   └── server.js        # Entry point server (default port 5000)
├── database/
│   └── database.sql     # Skema database lengkap (9 tabel) + seeder awal
├── docs/
│   └── flowchart.png    # Gambar flowchart sistem v2 (hasil ekspor dari flow.pdf)
├── frontend/            # Aplikasi SPA (HTML, modular CSS, modular JS)
├── flow.pdf             # Flowchart vektor PDF (v2)
├── vercel.json          # Routing deployment Vercel
├── package.json         # Dependensi root (untuk Vercel)
└── readme.md            # Dokumentasi proyek
```

---

## 11. Cara Menjalankan Secara Lokal & Testing

### Prasyarat
- **Node.js** (v18+ direkomendasikan)
- **MySQL / MariaDB** (Docker Desktop via `docker compose`, Laragon, XAMPP, atau Cloud MySQL)

### Langkah Menjalankan (Lokal dengan Docker)
1. **Clone repository**
   ```bash
   git clone https://github.com/Nazwa-Wijaya/rekayasaPerangkataLunak.git
   cd rekayasaPerangkataLunak
   ```
2. **Jalankan MySQL & phpMyAdmin lokal via Docker**
   ```bash
   docker compose up -d
   ```
   Skema bersih [`database/database.sql`](database/database.sql) otomatis ter-import saat container MySQL pertama kali dibuat. *(Akses phpMyAdmin di `http://localhost:8080`. Jika memakai Laragon/XAMPP atau database lama, import manual `database/database.sql` atau jalankan `node backend/migrate-workflow-v2.js`.)*
3. **Konfigurasi environment**
   - Salin [`backend/.env.example`](backend/.env.example) menjadi `backend/.env`.
   - Atur `DB_MODE=local` untuk memakai `LOCAL_DB_*` (Docker/Laragon/XAMPP), atau `DB_MODE=cloud` untuk memakai `DB_*` (cloud MySQL seperti TiDB Cloud / Aiven).
4. **Install dependensi & jalankan server**
   ```bash
   cd backend
   npm install
   npm start
   ```
   Akses aplikasi di `http://localhost:5000`.
5. **Menjalankan automated test**
   ```bash
   cd backend
   npm test
   ```

### Data Awal & Keamanan Akun Staf (Siap Deploy)
- Database awal ([`database/database.sql`](database/database.sql)) **sudah bersih**: tidak berisi data dummy mahasiswa, laporan, barang temuan, match, pengembalian, maupun pesan.
- Hanya memuat **7 kategori master** dan **2 akun staf** (`admin` & `petugas`) dengan **password kuat acak** (hash `bcrypt` cost 12 — **tidak** memakai password default dan **tidak** disimpan plaintext di repository).
- Simpan kredensial staf di password manager/brankas tim, dan ganti kapan saja melalui menu **Profil** (`PATCH /api/auth/password`).

### Checklist Environment Variables Vercel (Produksi)
Atur variabel berikut di **Project Settings → Environment Variables** pada Vercel sebelum deploy:

| Variable | Contoh / Keterangan |
|---|---|
| `NODE_ENV` | `production` |
| `DB_MODE` | `cloud` *(atau kosongkan)* |
| `DB_HOST` | Host Cloud MySQL (TiDB Cloud Serverless / Aiven / dll.) |
| `DB_PORT` | `4000` (TiDB Cloud) atau port sesuai provider |
| `DB_USER` | User database produksi |
| `DB_PASSWORD` | Password database produksi |
| `DB_NAME` | `lost_and_found_kampus` |
| `DB_SSL` | `true` *(otomatis aktif untuk `aivencloud.com`, `tidbcloud.com`, `psdb.cloud`)* |
| `JWT_SECRET` | String acak minimal 32 karakter |
| `JWT_EXPIRES` | `12h` |
| `CORS_ORIGIN` | Domain produksi Vercel Anda (mis. `https://nama-project.vercel.app`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | *(Opsional)* Untuk fitur lupa password / OTP email |

> **Catatan keamanan profil & JWT:** Perubahan profil dan password diwajibkan menyertakan password saat ini (`current_password`), dilindungi rate limiter, dan mencabut token JWT aktif di instance server setelah pergantian password. Pada arsitektur serverless (cold start), pencabutan JWT bersifat best-effort; pertimbangkan kolom `token_version` di DB bila dibutuhkan pencabutan lintas-instance secara ketat.

---

## 12. Informasi Project

| Informasi | Detail |
|---|---|
| **Nama** | Lost & Found Terintegrasi Kampus |
| **Platform** | Web-based (SPA) |
| **Role** | `user`, `petugas`, `admin` |
| **Backend** | Node.js & Express.js |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript, GSAP |
| **Database** | MySQL / MariaDB |
| **Deployment** | Vercel |
| **Repository** | [GitHub - Nazwa-Wijaya/rekayasaPerangkataLunak](https://github.com/Nazwa-Wijaya/rekayasaPerangkataLunak.git) |
