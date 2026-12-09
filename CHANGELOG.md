# CHANGELOG — Ingat.in

Seluruh perubahan penting pada proyek **Ingat.in** didokumentasikan pada berkas ini.

## [1.0.0] — 2026-12-09

### Ditambahkan
- **Fondasi & Sistem Desain**: Aplikasi full-stack Next.js 15 (App Router) + TypeScript + Tailwind CSS + shadcn/ui dengan palet warna resmi Ingat.in (`#16A34A`), tipografi Plus Jakarta Sans, logo orisinal (kalender + centang + gelembung chat), serta mode Terang/Gelap.
- **Basis Data & Migrasi**: Skema PostgreSQL ternormalisasi (17 model Prisma v6) mendukung Neon PostgreSQL pooled connections, migrasi SQL penuh, dan skrip seed pengembangan opsional yang terpisah dari produksi.
- **Autentikasi & Keamanan**: Auth.js v5 (Email/Kata Sandi dengan `bcryptjs` cost 12 + Google OAuth opsional), RBAC (`USER` & `ADMIN`), isolasi kepemilikan data per pengguna, rate limiter persisten berbasis PostgreSQL, header keamanan HTTP, dan pencatatan `AuditLog`.
- **Halaman Publik**: Landing page SaaS dengan pratinjau interaktif, Fitur (`/features`), Cara Kerja (`/how-it-works`), FAQ (`/faq`), Kebijakan Privasi (`/privacy`), dan Syarat & Ketentuan (`/terms`).
- **Manajemen Tugas & Kalender**: CRUD tugas lengkap dengan tampilan Daftar & Kanban, pencarian, filter, paginasi, duplikasi, tugas berulang (*recurring tasks*), kategori kustom, serta Kalender Pintar 4 tampilan (Bulanan, Mingguan, Harian, Agenda) dengan *drag-and-drop* deadline dan ekspor `.ics`.
- **Mesin Pengingat Otomatis**: Penjadwalan pengingat bawaan H-2 pukul 08.00 waktu lokal (ditambah H-7, H-3, H-1, Hari H, dan fallback slot terdekat untuk deadline < 2 hari), pemroses antrean idempoten, endpoint `GET /api/cron/reminders` berpelindung `CRON_SECRET`, dan Pusat Notifikasi dalam aplikasi.
- **Integrasi WhatsApp & NLP Bahasa Indonesia**: Abstraksi `MetaWhatsAppProvider` & `MockWhatsAppProvider`, penautan akun kode sekali pakai ber-hash SHA-256, webhook Meta (`GET/POST /api/webhooks/whatsapp`) dengan validasi HMAC-SHA256 `X-Hub-Signature-256`, parser bahasa alami bahasa Indonesia (plus fallback opsional Google Gemini API tervalidasi Zod), klarifikasi perintah ambigu, konfirmasi penghapusan tugas, dan Simulator Chat lokal.
- **Statistik, Privasi & PWA**: Visualisasi produktivitas Recharts (`/dashboard/statistics`), ekspor data pribadi JSON, penghapusan akun terkonfirmasi, panel Admin ramah privasi (`/admin`), serta dukungan Progressive Web App (`manifest.webmanifest`, ikon SVG, `sw.js` aman, `/offline`).
- **Pengujian Otomatis**: Suite pengujian unit, integrasi basis data, dan end-to-end Playwright.
