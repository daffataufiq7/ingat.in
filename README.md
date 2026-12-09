# Ingat.in — Smart Task Management & WhatsApp Personal Assistant

> **"Cukup chat, biar kami yang ingat."**

Ingat.in adalah platform manajemen tugas pintar dan asisten produktivitas pribadi berbasis web (PWA) yang terintegrasi dengan **Official Meta WhatsApp Cloud API**. Pengguna dapat mencatat, mencari, mengubah deadline, dan menyelesaikan tugas baik melalui dashboard web modern maupun percakapan WhatsApp berbahasa Indonesia alami, lengkap dengan pengingat otomatis sebelum tenggat waktu (bawaan **H-2 pukul 08.00 waktu lokal**).

---

## Fitur Utama

- **Smart Task Input via WhatsApp**: Catat tugas dengan bahasa Indonesia alami (contoh: *"Catat tugas UAS PPKn membuat esai, deadline tanggal 15 Desember jam 23.59, ingatkan H-2."*), cek jadwal, ubah deadline, dan tandai selesai langsung dari chat.
- **Penautan WhatsApp Aman**: Menggunakan nomor bisnis WhatsApp terpusat dengan kode verifikasi sekali pakai (`INGAT-XXXXXX`, berlaku 10 menit, disimpan dalam bentuk hash SHA-256) serta pencatatan persetujuan notifikasi (*opt-in consent*).
- **Mode Simulasi Lokal Transparan**: Dapat dijalankan dan diuji penuh secara lokal dengan biaya **Rp0** menggunakan `MockWhatsAppProvider` dan simulator chat interaktif tanpa kredensial Meta berbayar.
- **Pengingat Otomatis Terjadwal**: Pengingat bawaan **H-2** ditambah opsi **H-7, H-3, H-1, Hari H**, atau pengingat segera untuk deadline mendadak, diproses secara idempoten melalui Vercel Cron (`0 1 * * *` UTC / ~08.00 WIB).
- **Manajemen Tugas Lengkap**: Tampilan **Daftar (List)** dan **Papan Kanban**, prioritas, status, pencarian, filter multi-dimensi, paginasi, duplikasi tugas, pemulihan tugas selesai, indikator urgensi (`H-7` s.d. `Terlambat`), serta **Tugas Berulang (Recurring Tasks)**.
- **Kalender Pintar 4 Tampilan**: Mode Bulanan, Mingguan, Harian, dan Agenda dengan *drag-and-drop* penjadwalan ulang deadline serta ekspor file kalender `.ics`.
- **Statistik Produktivitas Nyata**: Visualisasi Recharts berbasis data basis data nyata dengan filter 7/30/90 hari dan rentang kustom.
- **Keamanan & Privasi**: Auth.js v5 (`bcryptjs` cost 12 + opsional Google OAuth), RBAC (`USER` / `ADMIN` tanpa eksposur isi tugas pribadi), pembatasan laju permintaan (*rate limiting*) berbasis PostgreSQL, ekspor data pribadi JSON, dan penghapusan akun mandiri.
- **Progressive Web App (PWA)**: Siap diinstal pada Android, iOS, tablet, dan desktop dengan tema Terang/Gelap serta halaman *offline fallback* yang aman.

---

## Tumpukan Teknologi (Tech Stack)

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript 5, Tailwind CSS 3.4, shadcn/ui (Radix UI), Lucide Icons, Framer Motion, Recharts
- **Backend**: Next.js Route Handlers (REST API), Zod Validation, Auth.js v5 (`next-auth`)
- **Database**: Neon PostgreSQL (Free Tier) + Prisma ORM v6 (dilengkapi server PostgreSQL lokal berbasis PGlite untuk pengembangan lokal instan)
- **Integrasi**: Official Meta WhatsApp Cloud API (`MetaWhatsAppProvider` & `MockWhatsAppProvider`), Rule-Based Indonesian NLP + Opsional Google Gemini API
- **Testing**: Vitest (Unit & Database Integration) + Playwright (End-to-End)

---

## Panduan Memulai Cepat (Pengembangan Lokal)

### 1. Instalasi Dependensi
```bash
npm install
```

### 2. Konfigurasi Environment Variables
Salin `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```
- Jika Anda sudah memiliki **Neon PostgreSQL**, masukkan `DATABASE_URL` (pooled `-pooler` dengan `?sslmode=require&pgbouncer=true&connection_limit=5`) dan `DIRECT_URL`.
- Jika ingin mengembangkan secara lokal tanpa akun cloud terlebih dahulu, jalankan server PostgreSQL lokal bawaan:
  ```bash
  npm run db:local
  ```
  Lalu atur `DATABASE_URL` dan `DIRECT_URL` di `.env` ke:
  `postgresql://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable&pgbouncer=true&connection_limit=1`

### 3. Migrasi Basis Data & Seed Opsional
```bash
npx prisma generate
npx prisma migrate deploy
# Opsional (khusus pengembangan lokal):
npm run db:seed
```

### 4. Jalankan Server Pengembangan
```bash
npm run dev
```
Buka `http://localhost:3000`.

---

## Menjalankan Pengujian & Verifikasi Kualitas

```bash
npm run lint          # Pemeriksaan ESLint
npm run typecheck     # Pemeriksaan tipe TypeScript
npm test              # Unit & Integration tests (Vitest)
npm run build         # Production build Next.js
npm run test:e2e      # End-to-End browser tests (Playwright)
```

---

## Daftar Dokumentasi Lengkap

- [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) — Rencana implementasi bertahap & struktur folder
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Arsitektur sistem & diagram urutan (Mermaid)
- [DATABASE.md](./DATABASE.md) — Dokumentasi skema basis data, ERD, dan indeks
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — Referensi endpoint REST API
- [WHATSAPP_SETUP.md](./WHATSAPP_SETUP.md) — Panduan konfigurasi Meta WhatsApp Cloud API & template pesan
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Panduan deployment ke Neon PostgreSQL & Vercel + batas paket gratis
- [TEST_REPORT.md](./TEST_REPORT.md) — Laporan hasil eksekusi pengujian otomatis aktual
- [CHANGELOG.md](./CHANGELOG.md) — Riwayat rilis versi

---

## Catatan Biaya & Batasan Infrastruktur Gratis

- Proyek ini dirancang agar dapat dikembangkan dan diuji dengan anggaran awal **Rp0** menggunakan Vercel Hobby (non-komersial), Neon PostgreSQL Free Tier, Auth.js, pengurai NLP berbasis aturan, dan `MockWhatsAppProvider`.
- Kuota layanan gratis pihak ketiga dapat berubah sewaktu-waktu sesuai kebijakan penyedia.
- Pengiriman template pengingat WhatsApp produksi di luar jendela percakapan 24 jam memerlukan persetujuan template Meta dan dapat dikenakan biaya per pesan oleh Meta.
- Penggunaan komersial berskala publik disarankan menggunakan paket hosting yang mendukung frekuensi cron lebih tinggi dan SLA produksi.
