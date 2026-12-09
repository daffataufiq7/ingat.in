# DEPLOYMENT GUIDE — Ingat.in

Ingat.in dirancang untuk di-deploy secara serverless menggunakan **Neon PostgreSQL (Free Tier)** + **GitHub** + **Vercel** tanpa memerlukan VPS atau laptop pengembang yang terus menyala.

---

## 1. Persiapan Basis Data Neon PostgreSQL (Free Tier)

1. Buat akun gratis di [Neon](https://neon.tech/) dan buat proyek baru di region terdekat (misal: `AWS Asia Pacific (Singapore) - ap-southeast-1`).
2. Buat database bernama `ingatin`.
3. Salin dua jenis connection string dari dashboard Neon:
   - **Pooled Connection** (aktifkan toggle *Connection pooling*):
     ```text
     postgresql://neondb_owner:PASSWORD@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/ingatin?sslmode=require&pgbouncer=true&connection_limit=5
     ```
     Gunakan nilai ini sebagai `DATABASE_URL`.
   - **Direct Connection** (tanpa `-pooler`):
     ```text
     postgresql://neondb_owner:PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/ingatin?sslmode=require
     ```
     Gunakan nilai ini sebagai `DIRECT_URL`.

---

## 2. Deployment ke Vercel melalui GitHub

1. Push repositori kode Ingat.in ke GitHub (pastikan `.env` **tidak** ikut ter-commit; hanya `.env.example` yang di-commit).
2. Buka [Vercel](https://vercel.com/), pilih **Add New Project**, dan impor repositori GitHub tersebut.
3. Tambahkan seluruh Environment Variables di pengaturan proyek Vercel:
   - `DATABASE_URL` & `DIRECT_URL` (dari Neon)
   - `AUTH_SECRET` (minimal 32 karakter acak, misal hasil `openssl rand -base64 32`)
   - `AUTH_TRUST_HOST="true"`
   - `NEXT_PUBLIC_APP_URL="https://nama-proyek-anda.vercel.app"`
   - `CRON_SECRET` (token rahasia kuat; Vercel otomatis mengirimkannya sebagai header `Authorization: Bearer <CRON_SECRET>` saat mengeksekusi Cron Job!)
   - `WHATSAPP_PROVIDER` (`"mock"` untuk mode simulasi awal, atau `"meta"` beserta kredensial Meta Cloud API bila sudah siap)
   - Opsional: `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `GEMINI_API_KEY`
4. Pada pengaturan **Build Command** Vercel (atau jalankan sekali sebelum rilis), jalankan migrasi produksi:
   ```bash
   npx prisma migrate deploy && npm run build
   ```
5. Klik **Deploy**.

---

## 3. Konfigurasi Penjadwal Pengingat (Vercel Cron)

Berkas `vercel.json` telah dikonfigurasi agar kompatibel dengan batas paket **Vercel Hobby** (maksimal 1 eksekusi harian per job):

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
- `0 1 * * *` (01:00 UTC) setara dengan **pukul 08:00 WIB (`Asia/Jakarta`)**.
- Vercel secara otomatis menyertakan header `Authorization: Bearer <CRON_SECRET>` saat memanggil `/api/cron/reminders`.
- **Keterbatasan Cron Harian**: Jadwal harian memproses pengingat berbasis hari (H-7, H-3, H-2, H-1, Hari H) setiap pagi. Apabila Anda membutuhkan akurasi pengiriman pengingat kustom per menit/jam, tingkatkan ke paket Vercel Pro atau gunakan pemicu HTTP terjadwal eksternal yang memanggil `GET /api/cron/reminders` dengan header `Authorization: Bearer <CRON_SECRET>`.

---

## 4. Pemecahan Masalah Umum (Troubleshooting)

- **Error `prepared statement "s0" already exists` (`42P05`)**: Pastikan `DATABASE_URL` menyertakan parameter `?pgbouncer=true` saat terhubung melalui connection pooler Neon.
- **Webhook Meta mengembalikan `403`**: Periksa kecocokan nilai `WHATSAPP_VERIFY_TOKEN` di Vercel dengan Verify Token pada dashboard Meta.
- **Webhook Meta mengembalikan `401`**: Pastikan `WHATSAPP_APP_SECRET` berisi App Secret asli dari Meta App Settings > Basic.
- **Batas Paket Gratis**: Vercel Hobby diperuntukkan bagi penggunaan pribadi/non-komersial. Untuk peluncuran publik komersial, tinjau ketentuan lisensi Vercel Pro dan batas compute-hour Neon Free Tier.
