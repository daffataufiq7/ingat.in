# WHATSAPP SETUP GUIDE — Ingat.in

Ingat.in mendukung dua mode penyedia WhatsApp melalui abstraksi `WhatsAppProvider`:
1. **`mock` (Default Pengembangan Lokal — Rp0)**: Berjalan sepenuhnya tanpa kredensial eksternal, dilengkapi Simulator Chat interaktif di `/dashboard/whatsapp`.
2. **`meta` (Produksi — Official Meta WhatsApp Cloud API)**: Menghubungkan nomor bisnis resmi Ingat.in melalui Graph API v21.0.

---

## 1. Pengujian Lokal Tanpa Kredensial (Mock Mode)

Pastikan variabel berikut di `.env`:
```env
WHATSAPP_PROVIDER="mock"
NEXT_PUBLIC_WHATSAPP_BOT_NUMBER="6281200000000"
```
1. Masuk ke dashboard Ingat.in dan buka `/dashboard/whatsapp`.
2. Masukkan nomor telepon (contoh: `081234567890`) lalu klik **Hubungkan WhatsApp**.
3. Klik tombol **Kirim Kode via Simulator Lokal Sekarang** untuk mensimulasikan pengiriman kode `INGAT-XXXXXX`.
4. Gunakan kotak **Simulator Chat WhatsApp** untuk menguji perintah bahasa Indonesia seperti:
   - `Catat tugas UAS PPKn membuat esai, deadline tanggal 15 Desember jam 23.59, ingatkan H-2.`
   - `Daftar tugas`
   - `Selesaikan tugas UAS PPKn`

---

## 2. Konfigurasi Produksi Meta WhatsApp Cloud API

### Langkah A — Buat Aplikasi di Meta for Developers
1. Buka [Meta for Developers](https://developers.facebook.com/) dan buat aplikasi bertipe **Business**.
2. Tambahkan produk **WhatsApp** ke aplikasi Anda.
3. Catat nilai berikut dari panel **API Setup** dan **App Settings > Basic**:
   - **Phone Number ID** (`WHATSAPP_PHONE_NUMBER_ID`)
   - **WhatsApp Business Account ID** (`WHATSAPP_BUSINESS_ACCOUNT_ID`)
   - **App Secret** (`WHATSAPP_APP_SECRET`) — wajib untuk validasi tanda tangan `X-Hub-Signature-256`.
4. Buat **System User Permanent Access Token** melalui Meta Business Settings dengan izin `whatsapp_business_messaging` dan `whatsapp_business_management`, lalu simpan ke `WHATSAPP_ACCESS_TOKEN`.

### Langkah B — Persetujuan Template Pesan Pengingat (Wajib untuk Pengingat Terjadwal)
Sesuai kebijakan Meta, pesan pengingat yang diinisiasi bisnis di luar jendela 24 jam harus menggunakan **Message Template** yang disetujui. Buat template di WhatsApp Manager:
- **Template Name**: `ingatin_task_reminder` (sesuaikan dengan `WHATSAPP_REMINDER_TEMPLATE_NAME`)
- **Category**: `UTILITY`
- **Language**: `Indonesian (id)`
- **Body**:
  ```text
  Halo, {{1}}! Kamu memiliki tugas yang akan segera jatuh tempo.

  Tugas: {{2}}
  Deadline: {{3}}
  Status Waktu: {{4}}

  Balas 'selesai' untuk menandai tugas selesai atau 'tunda' untuk menjadwalkan ulang pengingat.
  ```

### Langkah C — Konfigurasi Webhook Meta
1. Pada Meta App Dashboard > **WhatsApp > Configuration**, atur:
   - **Callback URL**: `https://domain-anda.vercel.app/api/webhooks/whatsapp`
   - **Verify Token**: Nilai rahasia acak yang sama dengan `WHATSAPP_VERIFY_TOKEN` di Vercel.
2. Klik **Verify and Save**, lalu aktifkan (*Subscribe*) field **`messages`**.

### Langkah D — Variabel Environment Produksi
```env
WHATSAPP_PROVIDER="meta"
NEXT_PUBLIC_WHATSAPP_BOT_NUMBER="62812XXXXXXXX"
WHATSAPP_ACCESS_TOKEN="EAAG..."
WHATSAPP_PHONE_NUMBER_ID="109876543210"
WHATSAPP_BUSINESS_ACCOUNT_ID="209876543210"
WHATSAPP_VERIFY_TOKEN="token-verifikasi-rahasia-anda"
WHATSAPP_APP_SECRET="app-secret-meta-anda"
WHATSAPP_REMINDER_TEMPLATE_NAME="ingatin_task_reminder"
WHATSAPP_TEMPLATE_LANGUAGE="id"
```

---

## 3. Catatan Kebijakan & Biaya Pesan
- Jangan pernah melewati aturan persetujuan pengguna (*opt-in*). Ingat.in merekam persetujuan saat penautan kode dan langsung menghentikan pengiriman ketika pengguna mengirim perintah `Stop pengingat` atau memutus koneksi.
- Pengiriman template kategori `UTILITY` pada produksi dapat dikenakan tarif percakapan/per-pesan oleh Meta sesuai daftar harga negara tujuan.
