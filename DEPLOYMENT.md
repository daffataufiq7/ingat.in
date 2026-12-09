# DEPLOYMENT GUIDE — Ingat.in

Ingat.in dirancang untuk di-deploy secara instan ke **Vercel** menggunakan **Vercel Storage (Postgres / Neon Integration)** langsung dari dalam dashboard Vercel—tanpa perlu membuat akun database eksternal terpisah, tanpa menyalin API key database secara manual, dan tanpa VPS.

---

## 1. Deploy ke Vercel (Cara Paling Mudah — 1 Klik Database di Dalam Vercel)

1. Pastikan repositori GitHub `https://github.com/daffataufiq7/ingat.in` sudah terbaru.
2. Buka **[Vercel Dashboard](https://vercel.com/new)** → pilih **Import** pada repositori **`ingat.in`**.
3. Isi **Environment Variables** minimal berikut sebelum/sesudah deploy:
   - `AUTH_SECRET` — string acak 32+ karakter (bisa dibuat lewat `openssl rand -base64 32` atau generator acak)
   - `AUTH_TRUST_HOST` = `true`
   - `CRON_SECRET` — string acak 16+ karakter
   - `WHATSAPP_PROVIDER` = `mock` *(default agar langsung jalan; ubah ke `meta` saat ingin menyambungkan WhatsApp asli)*
   - `NEXT_PUBLIC_APP_URL` = `https://nama-project-kamu.vercel.app`
4. Klik **Deploy**.

### Menambahkan Database Langsung di Dalam Vercel (Tanpa Login Eksternal)
1. Buka proyekmu di **Vercel Dashboard** → klik tab **Storage** → **Create Database** → pilih **Neon (Serverless Postgres)** atau **Prisma Postgres** (tersedia langsung di Marketplace bawaan Vercel dengan satu akun Vercel-mu).
2. Hubungkan database tersebut ke proyek **`ingat.in`** → Vercel otomatis menyuntikkan variabel **`DATABASE_URL`** ke proyekmu tanpa perlu menyalin API key atau URL secara manual.
3. Lakukan **Redeploy** satu kali agar skrip `vercel-build` (`prisma generate && prisma migrate deploy && next build`) otomatis membuat seluruh 17 tabel PostgreSQL dan mengaktifkan aplikasi!

---

## 2. Menyambungkan WhatsApp Asli Setelah Deploy
Setelah URL Vercel aktif (misalnya `https://ingat-in.vercel.app`):
1. Ikuti panduan [WHATSAPP_SETUP.md](./WHATSAPP_SETUP.md) dengan Callback URL:
   `https://ingat-in.vercel.app/api/webhooks/whatsapp`
2. Tambahkan kredensial Meta (`WHATSAPP_PROVIDER="meta"`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`) di **Vercel Settings → Environment Variables** lalu Redeploy.

---

## 3. Penjadwal Pengingat Otomatis (Vercel Cron)
Berkas `vercel.json` telah dikonfigurasi untuk paket **Vercel Hobby** gratis:
```json
{
  "crons": [
    {
      "path": "/api/cron/reminders",
      "schedule": "0 1 * * *"
    }
  ]
}
```
- `0 1 * * *` (01:00 UTC) berjalan setiap hari sekitar pukul **08.00 WIB (`Asia/Jakarta`)** dan diamankan oleh `CRON_SECRET`.
- Pengingat jam/menit kustom memerlukan pemicu cron dengan frekuensi lebih tinggi pada paket Vercel Pro atau scheduler HTTP eksternal.
