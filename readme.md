# Lost & Found Terintegrasi Kampus
> **Satu tempat resmi untuk melaporkan barang hilang, satu pintu untuk mengelola barang temuan, dan satu sistem untuk mengembalikan barang kepada pemiliknya.**

---

## 1. Ringkasan dalam 1 Menit

**Lost & Found Terintegrasi Kampus** adalah aplikasi web yang digunakan untuk mengelola barang hilang dan barang temuan di lingkungan kampus.

Mahasiswa dapat membuat laporan kehilangan melalui website. Barang temuan tidak dapat langsung diunggah oleh mahasiswa. Mahasiswa yang menemukan barang harus menyerahkannya kepada **Petugas atau Admin**. Petugas dapat mencatat dan mengunggah data barang temuan, sedangkan Admin melakukan verifikasi dan persetujuan sebelum barang ditampilkan di website.

| Pertanyaan | Jawaban |
|---|---|
| Untuk siapa? | Mahasiswa, Petugas, dan Admin |
| Apa yang dilakukan User? | Melihat informasi Lost & Found dan membuat laporan kehilangan |
| Bagaimana jika mahasiswa menemukan barang? | Barang diserahkan langsung kepada Petugas atau Admin |
| Apa peran Petugas? | Menerima barang temuan dan menginput/upload data barang |
| Apa peran Admin? | Menerima barang, memverifikasi, menyetujui laporan, mencocokkan, dan mengelola pengembalian |
| Berapa lama laporan aktif? | Maksimal 3 hari sejak disetujui |
| Kenapa lebih baik dari grup WhatsApp? | Data terpusat, terstruktur, terverifikasi, memiliki status dan riwayat |

---

# 2. Masalah dan Solusi

| Masalah di grup chat | Solusi di sistem |
|---|---|
| Informasi tertimbun chat baru | Forum terstruktur |
| Laporan lama sulit dicari | Database terpusat |
| Format informasi tidak seragam | Form laporan baku |
| Siapa saja bisa posting | Laporan harus diverifikasi Admin |
| Barang temuan bisa tidak jelas keberadaannya | Barang diserahkan ke Petugas/Admin |
| Tidak ada status yang jelas | Sistem status terstruktur |
| Tidak ada batas waktu | Laporan otomatis EXPIRED setelah 3 hari |
| Admin sulit memantau laporan | Dashboard Admin |
| Sulit mencocokkan barang hilang dan temuan | Fitur matching |
| Tidak ada bukti riwayat pengembalian | Sistem menyimpan riwayat |

---

# 3. Aturan Utama Sistem

1. Sistem memiliki **3 role**, yaitu User (Mahasiswa), Petugas, dan Admin.
2. User/Mahasiswa hanya dapat melihat informasi Lost & Found dan membuat laporan kehilangan.
3. User **tidak dapat mengupload barang temuan**.
4. Mahasiswa yang menemukan barang wajib menyerahkan barang kepada **Petugas atau Admin**.
5. Petugas dapat menerima dan menginput barang temuan ke sistem.
6. Admin dapat menerima dan menginput barang temuan secara langsung.
7. Barang temuan yang diinput Petugas harus mendapatkan **ACC Admin** sebelum dipublikasikan.
8. Laporan kehilangan User harus mendapatkan **ACC Admin** sebelum tampil di forum.
9. Laporan yang telah disetujui aktif maksimal **3 hari**.
10. Barang hanya boleh diserahkan kepada seseorang setelah Admin memverifikasi kepemilikannya.

---

# 4. Peran Pengguna & Use Case (UML 5G)

Berdasarkan pemodelan sistem **UML_LostAndFound(5G)**, berikut adalah rincian fungsionalitas dan hak akses setiap aktor dalam sistem:

```mermaid
graph TD
    subgraph Aktor["Aktor Sistem"]
        U([User / Mahasiswa])
        P([Petugas])
        AD([Admin])
    end

    subgraph Modul["Modul & Fitur Utama"]
        subgraph FiturUser["Fitur User"]
            F1[Registrasi Akun & Upload KTM]
            F2[Login Sistem]
            F3[Lapor Barang Hilang]
            F4[Lihat Laporan & Status Saya]
        end

        subgraph FiturBersama["Fitur Bersama (User, Petugas, Admin)"]
            FB1[Lihat Forum Barang]
            FB2[Cari & Filter Barang]
            FB3[Lihat Detail Laporan]
            FB4[Chat dengan Admin & Template Pesan]
        end

        subgraph FiturPetugas["Fitur Petugas"]
            P1[Terima & Input Barang Temuan]
            P2[Upload Foto Barang Temuan]
            P3[Lihat Riwayat Barang Diterima]
        end

        subgraph FiturAdmin["Fitur Admin"]
            A1[Verifikasi Akun Mahasiswa & KTM]
            A2[Verifikasi Laporan Hilang ACC/Tolak]
            A3[Verifikasi Barang Temuan ACC/Tolak]
            A4[Catat Barang Temuan Langsung]
            A5[Pencocokan Barang & Saran Otomatis]
            A6[Verifikasi Kepemilikan & Pengembalian]
            A7[Kelola Dashboard & Riwayat Sistem]
            A8[Kedaluwarsa Otomatis 3 Hari]
        end
    end

    %% Relasi User
    U --> F1
    U --> F2
    U --> F3
    U --> F4
    U --> FB1
    U --> FB2
    U --> FB3
    U --> FB4

    %% Relasi Petugas
    P --> F2
    P --> P1
    P --> P2
    P --> P3
    P --> FB1
    P --> FB2
    P --> FB3
    P --> FB4

    %% Relasi Admin
    AD --> F2
    AD --> FB1
    AD --> FB2
    AD --> FB3
    AD --> FB4
    AD --> A1
    AD --> A2
    AD --> A3
    AD --> A4
    AD --> A5
    AD --> A6
    AD --> A7
    AD --> A8
```

---

# 5. Alur Kerja Sistem (Flowchart)

## 5.1 Alur Laporan Barang Hilang

```mermaid
flowchart TD
    Start([Start]) --> Login[User Login]
    Login --> Input[Mengisi Form Laporan Kehilangan & Foto KTM]
    Input --> StatusPending[Status: PENDING]
    StatusPending --> CheckAdmin{Admin Memeriksa Laporan}
    
    CheckAdmin -->|Ditolak| StatusReject[Status: REJECTED] --> End([End])
    CheckAdmin -->|Disetujui| StatusActive[Status: ACTIVE]
    
    StatusActive --> Forum[Tampil di Forum Lost & Found]
    Forum --> Timer{Maksimal 3 Hari?}
    
    Timer -->|Lewat 3 Hari Tanpa Temuan| StatusExpired[Status: EXPIRED] --> End
    Timer -->|Barang Ditemukan| Match[Admin Mencocokkan dengan Barang Temuan]
    
    Match --> Valid{Kepemilikan Valid?}
    Valid -->|Tidak Valid| Keep[Barang Disimpan Kembali] --> End
    Valid -->|Valid| Return[Barang Dikembalikan ke Pemilik]
    Return --> StatusReturned[Status: RETURNED] --> End
```

---

## 5.2 Alur Barang Temuan

> **Catatan Penting:** Mahasiswa **tidak dapat mengupload barang temuan secara langsung**. Barang wajib diserahkan kepada Petugas atau Admin kampus.

```mermaid
flowchart TD
    Start([Mahasiswa Menemukan Barang]) --> Submit[Menyerahkan Barang ke Kampus]
    Submit --> Target{Diserahkan Kepada?}
    
    Target -->|Petugas| PInput[Petugas Menerima & Input Data Barang]
    Target -->|Admin| AInput[Admin Menerima & Input Data Barang]
    
    PInput --> Upload[Petugas Upload Foto & Detail Barang]
    Upload --> WaitAcc[Menunggu ACC Admin]
    WaitAcc --> AdminVerify[Admin Memverifikasi & Validasi]
    
    AInput --> AdminVerify
    
    AdminVerify --> AccCheck{Disetujui Admin?}
    AccCheck -->|Ditolak| Reject[Status: REJECTED] --> End([End])
    AccCheck -->|Disetujui| Approved[Status: APPROVED / Tampil di Forum]
    
    Approved --> MatchSystem[Sistem / Admin Mencocokkan dengan Laporan Kehilangan]
    MatchSystem --> FoundMatch{Ada Laporan Cocok?}
    
    FoundMatch -->|Belum Ada| Storage[Barang Disimpan di Ruang Lost & Found] --> End
    FoundMatch -->|Ditemukan Cocok| Contact[Admin Menghubungi Pemilik via Chat/Template]
    
    Contact --> CheckOwner[Verifikasi Kepemilikan & Ciri Khusus]
    CheckOwner --> Valid{Valid?}
    
    Valid -->|Tidak| Storage --> End
    Valid -->|Ya| Handover[Penyerahan Barang ke Pemilik]
    Handover --> StatusReturned[Status: RETURNED] --> End
```

---

# 6. Flowchart Utama Sistem (UML & Integrasi Alur Lengkap)

Berikut adalah ringkasan flowchart menyeluruh yang menggabungkan seluruh proses interaksi pengguna, verifikasi admin, pengelolaan barang temuan, hingga pengembalian:

```mermaid
flowchart TD
    A([START]) --> B[User membuka website & Login]
    B --> C{Pilih Aktivitas}

    C -->|Laporan Kehilangan| D[User isi form laporan & upload KTM]
    D --> E[Status PENDING]
    E --> F[Admin verifikasi laporan]
    F --> G{Laporan Disetujui?}

    G -->|Tidak| H[Status REJECTED] --> Z([END])
    G -->|Ya| I[Status ACTIVE]
    I --> J[Tampil di Forum Lost & Found]
    J --> K{Ditemukan dalam 3 Hari?}

    K -->|Tidak| L[Status EXPIRED] --> Z
    K -->|Ya| M[Barang dicocokkan dengan database temuan]
    M --> O{Data Cocok?}

    O -->|Tidak| P[Barang disimpan aman di Admin/Petugas] --> Q[Menunggu laporan / pencocokan ulang] --> M
    O -->|Ya| R[Admin menghubungi User]
    R --> S[Verifikasi kepemilikan]
    S --> T{Valid?}

    T -->|Tidak| U[Barang tetap disimpan] --> Z
    T -->|Ya| V[Barang dikembalikan]
    V --> W[Status RETURNED] --> Z

    C -->|Menemukan Barang| X[Mahasiswa menyerahkan barang]
    X --> Y{Diserahkan ke?}

    Y -->|Petugas| AA[Petugas terima & input data]
    AA --> AB[Petugas upload foto barang]
    AB --> AC[Menunggu ACC Admin]

    Y -->|Admin| AD[Admin terima & input data langsung]

    AC --> AF[Admin verifikasi barang temuan]
    AE[Admin Input Langsung] --> AF
    AD --> AF

    AF --> AG{Disetujui Admin?}
    AG -->|Tidak| AH[Status REJECTED] --> Z
    AG -->|Ya| AI[Status APPROVED / Tampil di Forum]
    AI --> M
```

---

# 7. Contoh Skenario

### Kasus: Dompet Hitam

Rina kehilangan dompet hitam merk Eiger di Fakultas Teknik.

1. Rina membuat laporan kehilangan melalui website dan melampirkan foto KTM.
2. Status laporan menjadi `PENDING`.
3. Admin memeriksa dan menyetujui laporan.
4. Status berubah menjadi `ACTIVE`.
5. Laporan tampil di forum selama maksimal 3 hari.
6. Dimas menemukan dompet tersebut di area fakultas.
7. Dimas menyerahkan dompet kepada Petugas.
8. Petugas mencatat dan mengupload data dompet ke sistem.
9. Admin memeriksa dan melakukan ACC.
10. Sistem menampilkan barang temuan.
11. Admin mencocokkan barang dengan laporan Rina.
12. Data cocok.
13. Admin menghubungi Rina.
14. Rina datang ke kampus.
15. Admin memverifikasi kepemilikan.
16. Dompet dikembalikan kepada Rina.
17. Status menjadi `RETURNED`.

Jika Dimas menyerahkan barang langsung kepada Admin, Admin dapat langsung mencatat barang tersebut tanpa melalui Petugas.

---

# 8. Fitur Utama

## 8.1 Registrasi dan Login

Registrasi User membutuhkan:

| Data | Keterangan |
|---|---|
| Nama Lengkap | Nama mahasiswa |
| NIM | Nomor Induk Mahasiswa |
| Program Studi | Program studi |
| Foto KTM | Wajib diupload untuk verifikasi |
| Password | Disimpan dalam bentuk hash |

NIM harus unik. Petugas dan Admin memiliki akun dengan hak akses sesuai role.

---

## 8.2 Laporan Barang Hilang

| Field | Keterangan |
|---|---|
| Nama Barang | Nama barang |
| Kategori | Kategori barang |
| Foto | Foto barang (opsional) |
| Warna | Warna barang |
| Merk | Merk barang jika ada |
| Tanggal Kehilangan | Tanggal kehilangan |
| Lokasi | Lokasi terakhir barang |
| Deskripsi | Ciri-ciri barang |

Setelah dikirim, status menjadi `PENDING`.

---

## 8.3 Verifikasi Laporan

Admin memeriksa laporan sebelum dipublikasikan.

- **Jika ditolak**: `PENDING → REJECTED` (Tidak ditampilkan di forum).
- **Jika disetujui**: `PENDING → ACTIVE` (Ditampilkan di forum, aktif maksimal 3 hari).

---

## 8.4 Barang Temuan

User tidak memiliki fitur upload barang temuan. Barang temuan harus diserahkan secara langsung kepada **Petugas** atau **Admin**.

- **Jika diterima Petugas**: Petugas menerima → Input data → Upload foto → Menunggu ACC Admin → Verifikasi Admin.
- **Jika diterima Admin**: Admin menerima → Input data → Verifikasi Admin → ACC.

---

## 8.5 Pencarian dan Filter

Forum menyediakan pencarian berdasarkan nama barang, merk, dan deskripsi, serta filter berdasarkan kategori, lokasi, tanggal, dan status.

---

## 8.6 Pencocokan Barang & Verifikasi Kepemilikan

Admin mencocokkan barang temuan dengan laporan kehilangan berdasarkan kategori, warna, merk, lokasi, dan ciri khusus. Sebelum dikembalikan, Admin memverifikasi kepemilikan secara ketat.

---

# 9. Masa Aktif Laporan

Laporan yang telah disetujui aktif selama **3 hari**.

```text
approved_at + 3 hari = expired_at
```

Jika tidak ditemukan kecocokan: `ACTIVE → EXPIRED` (Data tersimpan sebagai riwayat).

---

# 10. Status Sistem

| Status | Arti | Terjadi Saat |
|---|---|---|
| `PENDING` | Menunggu verifikasi | User mengirim laporan |
| `REJECTED` | Ditolak | Admin menolak laporan |
| `ACTIVE` | Aktif di forum | Admin menyetujui laporan |
| `FOUND` | Barang ditemukan | Barang cocok dengan laporan |
| `RETURNED` | Barang dikembalikan | Pemilik telah diverifikasi |
| `EXPIRED` | Masa aktif berakhir | 3 hari tanpa kecocokan |

Status tambahan untuk barang temuan:
- `PENDING_APPROVAL`: Menunggu ACC Admin
- `APPROVED`: Disetujui Admin
- `MATCHED`: Cocok dengan laporan kehilangan
- `RETURNED`: Sudah dikembalikan

---

# 11. Desain Database

| Tabel | Fungsi | Kolom Utama |
|---|---|---|
| `users` | Akun User, Petugas, Admin | id, name, nim, prodi, ktm_photo, password, role, created_at |
| `categories` | Kategori barang | id, name |
| `lost_reports` | Laporan kehilangan | id, user_id, category_id, item_name, photo, color, brand, description, lost_location, lost_date, status, approved_at, expired_at, created_at |
| `found_items` | Barang temuan | id, category_id, item_name, photo, color, brand, description, found_location, found_date, status, received_by, created_at |
| `matches` | Hubungan laporan dan barang | id, lost_report_id, found_item_id, matched_by, matched_at |
| `returns` | Riwayat pengembalian | id, lost_report_id, found_item_id, user_id, verified_by, returned_at, notes |

---

# 12. Halaman Aplikasi

- **User**: Beranda, Forum, Cari Barang, Buat Laporan Kehilangan, Laporan Saya, Detail Laporan, Profil, Login/Register.
- **Petugas**: Dashboard Petugas, Barang Temuan, Tambah Barang Temuan, Upload Foto Barang, Riwayat Barang.
- **Admin**: Dashboard Admin, Verifikasi Laporan, Verifikasi Barang Temuan, Pencocokan Barang, Pengembalian Barang, Data User, Data Petugas, Riwayat.

---

# 13. Tech Stack

| Lapisan | Teknologi |
|---|---|
| Frontend | HTML5, CSS3, JavaScript, Bootstrap |
| Backend | Python, Flask |
| Database | MySQL / SQLite |
| Version Control | Git, GitHub |

---

# 14. MVP (Minimum Viable Product)

- **User**: Register (with KTM), Login, Melihat forum, Search & filter, Membuat laporan kehilangan, Melihat status laporan.
- **Petugas**: Login, Menerima barang temuan, Input barang temuan, Upload foto barang, Melihat riwayat.
- **Admin**: Login, Dashboard, Verifikasi laporan kehilangan, ACC barang temuan, Input barang temuan, Pencocokan barang, Verifikasi kepemilikan, Kelola pengembalian, Kelola User & Petugas, Lihat riwayat.

---

# 15. Pengembangan Selanjutnya

- Notifikasi otomatis & Email
- Peta lokasi kehilangan
- Statistik Lost & Found
- QR Code laporan & Smart matching
- Integrasi sistem akademik kampus

---

# 16. FAQ / Tanya Jawab Presentasi

- **Kenapa mahasiswa tidak bisa upload barang temuan?** Agar barang temuan tidak sembarangan dipublikasikan dan keberadaannya dipastikan di bawah pengelolaan kampus.
- **Kenapa ada Petugas?** Membantu menerima dan mencatat barang temuan sehingga proses tidak hanya bergantung pada Admin.
- **Apakah laporan palsu bisa dicegah?** Ya, melalui verifikasi KTM dan persetujuan Admin.
- **Apa yang terjadi setelah 3 hari?** Laporan berubah menjadi `EXPIRED` dan tersimpan sebagai riwayat.

---

# 17. Informasi Project

| Informasi | Detail |
|---|---|
| Nama | Lost & Found Terintegrasi Kampus |
| Platform | Web-based |
| Target Pengguna | Mahasiswa dan pihak kampus |
| Role | User, Petugas, Admin |
| Status | Development |
| Backend | Flask |
| Database | MySQL / SQLite |
| Repository | [GitHub - Nazwa-Wijaya/rekayasaPerangkataLunak](https://github.com/Nazwa-Wijaya/rekayasaPerangkataLunak.git) |
