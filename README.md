# LaporJalan — Starter Struktur Proyek

Wadah folder dan file awal untuk aplikasi web pelaporan jalan rusak **LaporJalan**
menggunakan stack **React (Vite) + Supabase (PostgreSQL, Auth, Storage) + Leaflet.js**.

## Struktur Folder & File

```text
lapor-jalan/
├── .gitignore                 # Mencegah node_modules, dist, dan .env.local ikut ter-upload ke Git
├── .env.example               # Template variabel environment (aman di-upload ke Git)
├── .env.local                 # Kunci lokal Supabase milikmu (rahasia, diabaikan Git)
├── index.html                 # File HTML tunggal tempat React dirender (#root)
├── package.json               # Daftar library & perintah terminal (dev, build, preview)
├── vite.config.js             # Pengaturan Vite + plugin React
├── README.md                  # Panduan proyek yang sedang kamu baca
├── public/
│   └── favicon.svg            # Ikon tab browser (file statis tanpa proses bundling)
├── supabase/
│   └── schema.sql             # Script SQL tabel, trigger, RLS, dan aturan Storage
└── src/
    ├── main.jsx               # Jembatan yang memuat App.jsx ke dalam index.html
    ├── index.css              # Gaya dasar global aplikasi
    ├── App.jsx                # Wadah kodingan awal satu file (TODO Bagian 0–6)
    ├── lib/
    │   └── supabase.js        # Koneksi tunggal frontend ke backend Supabase
    ├── context/
    │   └── AuthContext.jsx    # Wadah state login & role global (untuk tahap pemecahan file)
    ├── components/
    │   ├── Navbar.jsx         # Komponen navigasi sesuai role
    │   ├── MapView.jsx        # Komponen peta interaktif Leaflet.js
    │   └── LaporanCard.jsx    # Komponen kartu satu laporan
    └── pages/
        ├── PetaPublikPage.jsx # Halaman publik: peta & daftar laporan warga
        ├── AuthPage.jsx       # Halaman Login & Daftar akun
        ├── LaporPage.jsx      # Halaman Form Lapor + GPS + Foto (POV Warga)
        ├── PetugasPage.jsx    # Panel lapangan: ubah status & foto selesai (POV Petugas)
        └── AdminPage.jsx      # Panel admin: kelola, verifikasi, dan hapus laporan (POV Admin)
```

## Cara Menjalankan Pertama Kali

1. Pastikan **Node.js** sudah terpasang (`node -v`).
2. Buka terminal di dalam folder `lapor-jalan/`.
3. Pasang seluruh library yang terdaftar di `package.json`:
   ```bash
   npm install
   ```
4. Buat proyek di Supabase, lalu jalankan isi `supabase/schema.sql` di menu **SQL Editor**.
5. Buat bucket Storage bernama **`foto-laporan`** dengan opsi **Public**, batasi tipe file gambar (`image/jpeg`, `image/png`, `image/webp`) dan ukuran file (maks 2–5 MB).
6. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di file `.env.local`.
7. Jalankan server lokal:
   ```bash
   npm run dev
   ```
8. Buka alamat lokal yang muncul di terminal (biasanya `http://localhost:5173`).

## Catatan Belajar

- Saat baru mulai, fokus isi dulu di **`src/App.jsx`** (TODO Bagian 0–6) agar seluruh alur mudah diikuti dalam satu tempat.
- Folder `context/`, `components/`, dan `pages/` sudah disiapkan sebagai wadah ketika nanti kodenya mulai membesar dan siap dipecah agar rapi.
- Jangan pernah menghapus `.env.local` dari `.gitignore` atau menaruh `service_role` key di sisi frontend.
