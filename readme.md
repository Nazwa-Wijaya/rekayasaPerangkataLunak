# Lost & Found Terintegrasi Kampus

> **Satu tempat resmi untuk melaporkan barang hilang, satu pintu untuk mengelola barang temuan, dan satu sistem untuk mengembalikan barang kepada pemiliknya.**

---

## 1. Ringkasan dalam 1 Menit

**Lost & Found Terintegrasi Kampus** adalah aplikasi web berbasis **Node.js (Express.js)**, **MySQL/MariaDB**, dan **Vanilla JavaScript (SPA)** yang digunakan untuk mengelola laporan barang hilang dan barang temuan di lingkungan kampus.

Mahasiswa dapat membuat laporan kehilangan melalui website setelah akun dan KTM-nya diverifikasi oleh Admin. Barang temuan **tidak dapat langsung diunggah oleh mahasiswa**. Mahasiswa yang menemukan barang wajib menyerahkannya kepada **Petugas atau Admin**. Petugas dapat mencatat dan mengunggah data barang temuan (menunggu ACC Admin), sedangkan Admin dapat menerima barang secara langsung, memverifikasi laporan/temuan, mencocokkan barang, berkomunikasi via chat, serta memvalidasi pengembalian barang kepada pemiliknya.

| Pertanyaan | Jawaban |
|---|---|
| Untuk siapa? | Mahasiswa (`user`), Petugas (`petugas`), dan Admin (`admin`) |
| Apa yang dilakukan User? | Registrasi (upload KTM), login, melihat forum Lost & Found, membuat laporan kehilangan, memantau status, dan chat dengan Admin |
| Bagaimana jika mahasiswa menemukan barang? | Barang diserahkan langsung kepada Petugas atau Admin |
| Apa peran Petugas? | Menerima barang temuan, mencatat detail, dan mengunggah foto barang (menunggu ACC Admin) |
| Apa peran Admin? | Verifikasi akun KTM mahasiswa, ACC/tolak laporan kehilangan & barang temuan, input barang temuan langsung, mencocokkan barang, chat, dan validasi pengembalian |
| Berapa lama laporan aktif? | Maksimal **3 hari** sejak disetujui (`approved_at + 3 hari`) |
| Kenapa lebih baik dari grup WhatsApp? | Data terpusat, terstruktur, terverifikasi KTM & Admin, memiliki status, riwayat pengembalian, serta audit log |

---

## 2. Masalah dan Solusi

| Masalah di Grup Chat | Solusi di Sistem |
|---|---|
| Informasi tertimbun chat baru | Forum Lost & Found terstruktur dengan pencarian dan filter |
| Laporan lama sulit dicari | Database MySQL/MariaDB terpusat |
| Format informasi tidak seragam | Form laporan baku (kategori, warna, merk, gedung, lokasi, ruang kelas, ciri khusus) |
| Siapa saja bisa posting (rawan laporan palsu) | Registrasi wajib upload KTM + verifikasi akun dan laporan oleh Admin |
| Barang temuan tidak jelas keberadaannya | Barang temuan wajib diserahkan ke Petugas/Admin |
| Tidak ada status yang jelas | Sistem status terstruktur (`PENDING`, `ACTIVE`, `FOUND`, `RETURNED`, `REJECTED`, `EXPIRED`) |
| Tidak ada batas waktu laporan | Laporan otomatis `EXPIRED` setelah 3 hari sejak disetujui |
| Admin sulit memantau laporan | Dashboard Admin & Petugas dilengkapi grafik statistik dan antrean verifikasi |
| Sulit mencocokkan barang hilang dan temuan | Fitur pencocokan (`matches`) dan chat langsung Mahasiswa–Admin |
| Tidak ada bukti riwayat pengembalian | Sistem menyimpan berita acara 5 checklist verifikasi, data/foto pengambil, dan `audit_logs` |

---

## 3. Aturan Utama Sistem

1. Sistem memiliki **3 role**, yaitu **User (Mahasiswa)**, **Petugas**, dan **Admin**.
2. Mahasiswa yang mendaftar wajib mengunggah **Foto KTM** dan menunggu verifikasi Admin (`PENDING → ACTIVE`) sebelum dapat menggunakan layanan.
3. User/Mahasiswa hanya dapat melihat informasi Lost & Found, membuat laporan kehilangan, dan berinteraksi melalui fitur chat dengan Admin.
4. User **tidak dapat mengunggah barang temuan** secara langsung.
5. Mahasiswa yang menemukan barang wajib menyerahkan barang kepada **Petugas atau Admin**.
6. Petugas dapat menerima, mencatat, dan mengunggah foto barang temuan ke sistem.
7. Barang temuan yang diinput Petugas harus mendapatkan **ACC Admin** (`PENDING_APPROVAL → APPROVED`) sebelum tampil di forum.
8. Admin dapat menerima dan menginput barang temuan secara langsung.
9. Laporan kehilangan dari User harus mendapatkan **ACC Admin** (`PENDING → ACTIVE`) sebelum tampil di forum, dan aktif maksimal **3 hari**.
10. Barang hanya boleh diserahkan kepada pemilik setelah Admin melakukan **verifikasi kepemilikan** (5 checklist verifikasi + data dan dokumentasi pengambil).

---

## 4. Peran Pengguna & Hak Akses

| Role | Hak Akses & Fitur Utama |
|---|---|
| **User (Mahasiswa)** | Registrasi akun & upload foto KTM, login & reset password via OTP email, membuat laporan barang hilang, melihat daftar & status laporan pribadi, melihat forum barang (cari & filter), melihat detail laporan, serta chat dengan Admin. |
| **Petugas** | Login staf, melihat dashboard petugas, menerima & menginput data barang temuan, mengunggah foto barang temuan (menunggu ACC Admin), melihat riwayat barang temuan yang diterima, serta melihat forum barang. |
| **Admin** | Login staf, dashboard statistik & antrean, verifikasi akun mahasiswa & foto KTM (`ACC`/`Tolak`), verifikasi laporan barang hilang masuk (`ACC`/`Tolak`), verifikasi barang temuan dari petugas (`ACC`/`Tolak`), input barang temuan secara langsung, pencocokan barang hilang & temuan (`matches`), chat dengan mahasiswa, validasi pengambilan & pengembalian barang (`returns`), kelola pengguna, serta audit log sistem. |

---

## 5. Flowchart Sistem

Berikut adalah diagram alur kerja lengkap sistem **Lost & Found Terintegrasi Kampus** yang mencakup alur laporan kehilangan, pengelolaan barang temuan oleh Petugas/Admin, proses pencocokan, hingga verifikasi kepemilikan dan pengembalian barang:

<p align="center">
  <img src="docs/flowchart.png" alt="Flowchart Sistem Lost & Found Terintegrasi Kampus" width="720" />
</p>

> File sumber diagram tersedia di repository ini: [`flow.pdf`](flow.pdf) dan [`Flowchart_LostAndFound (1).drawio`](Flowchart_LostAndFound%20(1).drawio).

### Penjelasan Singkat Alur Flowchart

1. **Alur Laporan Kehilangan (Sisi Kiri)**
   - User membuka website, memilih aktivitas **Laporan Kehilangan**, lalu mengisi form laporan kehilangan.
   - Laporan masuk dengan status **`PENDING`** dan diperiksa oleh Admin.
   - Jika ditolak → status menjadi **`REJECTED`** dan selesai.
   - Jika disetujui → status menjadi **`ACTIVE`** dan laporan tampil di forum selama maksimal **3 hari**.
   - Jika dalam 3 hari barang tidak ditemukan → status otomatis menjadi **`EXPIRED`** dan selesai.
   - Jika barang ditemukan dalam 3 hari → Admin menerima barang temuan dan melanjutkan ke proses pencocokan.

2. **Alur Barang Temuan (Sisi Kanan)**
   - Mahasiswa yang menemukan barang menyerahkannya ke pihak kampus (**Admin** atau **Petugas**).
   - Jika diserahkan ke **Petugas**: Petugas menerima barang, menginput data & mengunggah foto barang, lalu status **Menunggu ACC Admin**.
   - Jika diserahkan ke **Admin**: Admin menerima dan menginput data barang secara langsung.
   - Admin memverifikasi barang temuan:
     - Jika ditolak → status menjadi **`REJECTED`** dan selesai.
     - Jika disetujui → barang temuan berstatus **`APPROVED`** dan tampil di forum.

3. **Alur Pencocokan & Pengembalian (Bagian Bawah)**
   - Admin mencocokkan barang temuan dengan laporan kehilangan yang ada.
   - Jika **belum cocok** → barang disimpan oleh Admin sambil menunggu laporan kehilangan yang sesuai, lalu dicocokkan kembali saat ada laporan baru.
   - Jika **cocok** → Admin menghubungi User (via chat) untuk melakukan **verifikasi kepemilikan**.
   - Jika kepemilikan **tidak valid** → barang tetap disimpan oleh Admin.
   - Jika kepemilikan **valid** → barang dikembalikan kepada pemilik dan status berubah menjadi **`RETURNED`**.

---

## 6. Contoh Skenario

### Kasus: Dompet Kulit Hitam

Rina kehilangan dompet kulit hitam merk Eiger di Gedung A - Ruang Kelas 305.

1. Rina login dan membuat laporan kehilangan melalui website.
2. Status laporan menjadi `PENDING`.
3. Admin memeriksa dan menyetujui laporan tersebut.
4. Status berubah menjadi `ACTIVE` dan laporan tampil di forum selama maksimal 3 hari.
5. Dimas menemukan dompet tersebut di area gedung, lalu menyerahkannya kepada **Petugas**.
6. Petugas mencatat detail dan mengunggah foto dompet ke sistem (`PENDING_APPROVAL`).
7. Admin memeriksa dan melakukan ACC (`APPROVED`), sehingga barang temuan tampil di forum.
8. Admin mencocokkan barang temuan dengan laporan kehilangan milik Rina (`MATCHED` / `FOUND`).
9. Admin menghubungi Rina melalui fitur chat di website.
10. Rina datang ke kampus membawa identitas/bukti kepemilikan.
11. Admin memverifikasi kepemilikan (5 checklist verifikasi + data & foto pengambil).
12. Dompet dikembalikan kepada Rina dan status menjadi `RETURNED`.

*(Jika Dimas menyerahkan barang langsung kepada Admin, Admin dapat langsung menginput dan memverifikasi barang tersebut tanpa melalui Petugas.)*

---

## 7. Fitur Utama

### 7.1 Registrasi, Login, & Reset Password
- **Registrasi Mahasiswa** membutuhkan: Nama Lengkap, NIM (unik, 5–15 digit), Email (untuk pemulihan password), Program Studi (tervalidasi di backend), Foto KTM (disimpan di database untuk verifikasi Admin), dan Password (di-hash menggunakan `bcryptjs`).
- **Verifikasi Akun (Cara B)**: Akun mahasiswa baru berstatus `PENDING` hingga disetujui (`ACTIVE`) atau ditolak (`REJECTED`) oleh Admin.
- **Autentikasi**: Menggunakan JWT (`jsonwebtoken`) dan proteksi rate limiting (`express-rate-limit`).
- **Lupa Password**: Mendukung reset password menggunakan token OTP yang dikirim via email (`nodemailer`) dengan batas percobaan maksimal 5 kali.

### 7.2 Laporan Barang Hilang
Field laporan meliputi: Nama Barang, Kategori, Warna, Merk (opsional), Gedung (`Gedung A` / `Gedung B`), Lokasi Spesifik, Nomor Ruang Kelas (opsional), Tanggal Kehilangan, Deskripsi / Ciri Khusus, dan Foto Barang (opsional). Laporan baru otomatis berstatus `PENDING`.

### 7.3 Verifikasi Laporan & Masa Aktif (3 Hari)
- **Ditolak**: `PENDING → REJECTED` (tidak tampil di forum).
- **Disetujui**: `PENDING → ACTIVE` (tampil di forum selama 3 hari: `expired_at = approved_at + 3 hari`).
- **Kedaluwarsa**: Jika melewati 3 hari tanpa kecocokan, status menjadi `EXPIRED` dan tetap tersimpan sebagai riwayat.

### 7.4 Pengelolaan Barang Temuan
Mahasiswa tidak memiliki fitur upload barang temuan. Barang diserahkan kepada:
- **Petugas**: Terima barang → Input data & upload foto → `PENDING_APPROVAL` → Verifikasi & ACC Admin → `APPROVED`.
- **Admin**: Terima barang → Input data & verifikasi langsung → `APPROVED`.

### 7.5 Forum, Pencarian, & Filter
Menyediakan tampilan forum publik untuk barang hilang dan barang temuan dengan fitur pencarian berdasarkan nama barang, merk, dan deskripsi, serta filter berdasarkan kategori, gedung/lokasi, tanggal, dan status.

### 7.6 Pencocokan Barang, Chat, & Validasi Pengembalian
- **Pencocokan (`matches`)**: Admin menghubungkan laporan kehilangan dengan barang temuan yang sesuai.
- **Chat (`messages`)**: Komunikasi langsung antara Mahasiswa dan Admin terkait laporan kehilangan dan jadwal pengambilan barang.
- **Validasi Pengambilan (`returns`)**: Sebelum barang diserahkan, Admin wajib melengkapi **5 checklist verifikasi** (ciri khusus, isi barang, bukti kepemilikan, identitas sesuai NIM, berita acara ditandatangani) serta mencatat data pengambil (nama, NIM, prodi, nomor HP, foto KTM, foto struk opsional, dan foto diri pengambil).
- **Audit Log (`audit_logs`)**: Mencatat riwayat aksi penting seperti verifikasi registrasi, ACC laporan, pencocokan, dan pengembalian.

---

## 8. Status Sistem

### Status Laporan Kehilangan (`lost_reports`)

| Status | Arti | Terjadi Saat |
|---|---|---|
| `PENDING` | Menunggu verifikasi | Mahasiswa mengirim laporan kehilangan |
| `REJECTED` | Ditolak | Admin menolak laporan |
| `ACTIVE` | Aktif di forum | Admin menyetujui laporan (maks. 3 hari) |
| `FOUND` | Barang ditemukan | Admin mencocokkan laporan dengan barang temuan |
| `RETURNED` | Barang dikembalikan | Pemilik terverifikasi dan barang sudah diserahkan |
| `EXPIRED` | Masa aktif berakhir | Melewati 3 hari tanpa kecocokan |

### Status Barang Temuan (`found_items`)

| Status | Arti |
|---|---|
| `PENDING_APPROVAL` | Diinput Petugas, menunggu ACC Admin |
| `APPROVED` | Disetujui Admin dan tampil di forum |
| `MATCHED` | Sudah dicocokkan dengan laporan kehilangan |
| `RETURNED` | Sudah dikembalikan ke pemilik |
| `REJECTED` | Ditolak oleh Admin |

---

## 9. Desain Database

Struktur database didefinisikan secara terpusat di [`database/database.sql`](database/database.sql) dengan nama database `lost_and_found_kampus` (kompatibel dengan MySQL / MariaDB):

| Tabel | Fungsi | Kolom Utama |
|---|---|---|
| `users` | Akun Mahasiswa, Petugas, dan Admin | `id`, `name`, `nim`, `email`, `prodi`, `username`, `password_hash`, `role`, `verification_status`, `ktm_photo`, `rejected_reason`, `verified_by_id`, `verified_at`, `created_at` |
| `password_reset_tokens` | Token OTP reset password via email | `id`, `user_id`, `token_hash`, `expires_at`, `used_at`, `attempts`, `created_at` |
| `categories` | Master kategori barang | `id`, `name`, `created_at` |
| `lost_reports` | Laporan barang hilang mahasiswa | `id`, `user_id`, `category_id`, `item_name`, `color`, `brand`, `building`, `lost_location`, `classroom_number`, `lost_date`, `description`, `photo`, `status`, `approved_at`, `expired_at`, `created_at` |
| `found_items` | Barang temuan dari Petugas/Admin | `id`, `category_id`, `item_name`, `color`, `brand`, `building`, `found_location`, `classroom_number`, `found_date`, `description`, `photo`, `status`, `received_by_id`, `received_by_name`, `approved_by_id`, `approved_at`, `created_at` |
| `matches` | Pencocokan laporan hilang & barang temuan | `id`, `lost_report_id`, `found_item_id`, `matched_by_id`, `matched_at`, `notes` |
| `returns` | Berita acara & validasi pengembalian barang | `id`, `lost_report_id`, `found_item_id`, `user_id`, `verified_by_id`, `returned_at`, `check_1_details`..`check_5_signed`, `notes`, `taker_name`, `taker_nim`, `taker_prodi`, `taker_phone`, `taker_photo`, `taker_receipt`, `taker_selfie` |
| `messages` | Pesan chat antara Mahasiswa dan Admin | `id`, `user_id`, `sender_role`, `sender_id`, `report_id`, `message`, `is_read`, `created_at` |
| `audit_logs` | Riwayat log aktivitas sistem | `id`, `actor_id`, `action`, `target_type`, `target_id`, `detail`, `created_at` |

---

## 10. Tech Stack

| Lapisan | Teknologi |
|---|---|
| **Frontend** | HTML5, CSS3 (Modular CSS), Vanilla JavaScript (SPA Modular), GSAP + ScrollTrigger |
| **Backend** | Node.js, Express.js (`bcryptjs`, `jsonwebtoken`, `express-validator`, `express-rate-limit`, `multer`, `nodemailer`, `cors`, `dotenv`) |
| **Database** | MySQL / MariaDB (`mysql2`) |
| **Deployment** | Vercel (`vercel.json`) |
| **Version Control** | Git, GitHub |

---

## 11. Struktur Proyek

```text
.
├── backend/
│   ├── config/          # Konfigurasi koneksi DB (db.js) & daftar prodi (prodi.js)
│   ├── middleware/      # Autentikasi JWT, rate limiting, dan upload KTM
│   ├── routes/          # Endpoint API (auth, users, reports, found, matches, returns, messages, categories, prodi, deletes, uploads)
│   ├── utils/           # Helper audit log, sanitasi user, dan error handler
│   ├── app.js           # Perakitan aplikasi Express.js
│   ├── server.js        # Entry point server (default port 5000)
│   └── package.json     # Dependensi & script backend
├── database/
│   └── database.sql     # Skema database (9 tabel) + data seeder awal
├── docs/
│   └── flowchart.png    # Gambar flowchart sistem (hasil ekspor dari flow.pdf)
├── frontend/
│   ├── assets/          # Logo & aset statis
│   ├── css/             # Stylesheet modular (auth, layout, components, chat, theme, dashboard)
│   ├── js/              # Script SPA modular (config, store, api, router, auth, reports, found-match, chat, admin, dashboard, motion)
│   └── index.html       # Halaman utama aplikasi web
├── flow.pdf             # Dokumen PDF flowchart sistem
├── Flowchart_LostAndFound (1).drawio  # File sumber diagram draw.io
├── vercel.json          # Konfigurasi routing deployment Vercel
├── package.json         # Dependensi root (untuk deployment Vercel)
└── readme.md            # Dokumentasi proyek
```

---

## 12. Cara Menjalankan Secara Lokal

### Prasyarat
- **Node.js** (v18+ direkomendasikan)
- **MySQL / MariaDB** (bisa menggunakan Laragon, XAMPP, atau MySQL Server)

### Langkah Instalasi

1. **Clone repository**
   ```bash
   git clone https://github.com/Nazwa-Wijaya/rekayasaPerangkataLunak.git
   cd rekayasaPerangkataLunak
   ```

2. **Import database**
   - Jalankan MySQL/MariaDB.
   - Import file [`database/database.sql`](database/database.sql) melalui phpMyAdmin, HeidiSQL, atau CLI MySQL. Database `lost_and_found_kampus` beserta data seeder awal akan otomatis dibuat.

3. **Konfigurasi environment backend**
   - Buat/sesuaikan file `backend/.env` dengan kredensial database, `JWT_SECRET`, dan konfigurasi SMTP email (opsional untuk reset password).

4. **Install dependensi & jalankan server**
   ```bash
   cd backend
   npm install
   npm start
   ```
   *(Untuk mode development dengan auto-reload, gunakan `npm run dev`.)*

5. **Buka aplikasi di browser**
   - Akses `http://localhost:5000` (atau `http://localhost:5000/index.html`).

### Akun Demo (Data Seeder)

| Role | Login (NIM / Username) | Password |
|---|---|---|
| **Admin** | `admin` | `admin123` |
| **Petugas** | `petugas` | `petugas123` |
| **Mahasiswa** | `2211001` (Rina Marlina) | `mahasiswa123` |

---

## 13. FAQ / Tanya Jawab Presentasi

- **Kenapa mahasiswa tidak bisa upload barang temuan?**
  Agar barang temuan tidak sembarangan dipublikasikan dan keberadaan fisiknya dipastikan berada di bawah pengelolaan pihak kampus (Petugas/Admin).
- **Kenapa ada role Petugas selain Admin?**
  Membantu menerima dan mencatat barang temuan di lapangan sehingga operasional tidak menumpuk pada Admin saja, sementara kontrol publikasi (ACC) tetap terpusat di Admin.
- **Bagaimana cara mencegah laporan palsu?**
  Melalui verifikasi registrasi akun menggunakan Foto KTM oleh Admin serta persetujuan Admin sebelum laporan kehilangan tampil di forum.
- **Apa yang terjadi setelah laporan aktif selama 3 hari?**
  Laporan yang belum menemukan kecocokan otomatis berubah status menjadi `EXPIRED` dan tetap tersimpan sebagai riwayat.

---

## 14. Informasi Project

| Informasi | Detail |
|---|---|
| **Nama** | Lost & Found Terintegrasi Kampus |
| **Platform** | Web-based (SPA) |
| **Target Pengguna** | Mahasiswa, Petugas, dan Admin Kampus |
| **Role** | `user`, `petugas`, `admin` |
| **Backend** | Node.js & Express.js |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript, GSAP |
| **Database** | MySQL / MariaDB |
| **Deployment** | Vercel |
| **Repository** | [GitHub - Nazwa-Wijaya/rekayasaPerangkataLunak](https://github.com/Nazwa-Wijaya/rekayasaPerangkataLunak.git) |
