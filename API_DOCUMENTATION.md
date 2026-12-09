# API DOCUMENTATION — Ingat.in

Seluruh endpoint REST API mengembalikan format JSON terstandarisasi:

**Respons Sukses:**
```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

**Respons Kesalahan:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Pesan kesalahan yang ramah pengguna."
  }
}
```

---

## 1. Autentikasi
- `POST /api/auth/register` — Pendaftaran akun baru (`name`, `email`, `password`, `timezone`). Dilindungi rate limiter.
- `GET|POST /api/auth/[...nextauth]` — Handler sesi Auth.js v5 (Credentials & Google OAuth opsional).

## 2. Tugas (Tasks) — *Wajib Autentikasi*
- `GET /api/tasks` — Daftar tugas pengguna dengan parameter query: `search`, `status`, `priority`, `categoryId`, `deadlineFilter` (`all|today|week|upcoming|overdue`), `sortBy`, `page`, `pageSize`.
- `POST /api/tasks` — Membuat tugas baru secara transaksional beserta jadwal pengingatnya.
- `GET /api/tasks/[id]` — Detail satu tugas milik pengguna.
- `PATCH /api/tasks/[id]` — Memperbarui atribut tugas. Perubahan deadline otomatis menjadwalkan ulang pengingat; status selesai membatalkan pengingat tertunda.
- `DELETE /api/tasks/[id]` — Menghapus tugas beserta pengingatnya.
- `PATCH /api/tasks/[id]/complete` — Menandai tugas selesai (`{ "completed": true }`) atau memulihkannya (`{ "completed": false }`), serta membangkitkan tugas berulang berikutnya bila aktif.
- `POST /api/tasks/[id]/duplicate` — Menduplikasi tugas.
- `GET /api/tasks/export/ics` — Mengunduh jadwal tugas dalam format kalender standar `.ics`.

## 3. Kategori — *Wajib Autentikasi*
- `GET /api/categories` — Daftar kategori bawaan dan kustom pengguna beserta jumlah tugas.
- `POST /api/categories` — Membuat kategori kustom (`name`, `color`, `icon`).
- `PATCH /api/categories/[id]` — Memperbarui kategori milik pengguna.
- `DELETE /api/categories/[id]` — Menghapus kategori milik pengguna.

## 4. Pengingat (Reminders) — *Wajib Autentikasi*
- `GET /api/reminders` — Daftar pengingat pengguna (`status`, `channel`).
- `POST /api/reminders` — Menambahkan pengingat manual untuk tugas aktif (`taskId`, `channel`, `offsetType`, `scheduledAt`).
- `PATCH /api/reminders/[id]` — Mengubah jadwal atau membatalkan pengingat.
- `DELETE /api/reminders/[id]` — Menghapus catatan pengingat.

## 5. Integrasi WhatsApp & Webhook
- `POST /api/whatsapp/link` — *(Auth)* Membuat kode penautan satu kali pakai `INGAT-XXXXXX` (TTL 10 menit).
- `GET /api/whatsapp/status` — *(Auth)* Membaca status koneksi, log pesan tersanitasi, dan status pengiriman pengingat.
- `PATCH /api/whatsapp/status` — *(Auth)* Mengubah preferensi pengingat WhatsApp & merekam persetujuan.
- `POST /api/whatsapp/disconnect` — *(Auth)* Memutus tautan WhatsApp & membatalkan pengingat WA tertunda.
- `POST /api/whatsapp/test` — *(Auth)* Mengirim pesan uji (`action: "ping"`) atau menjalankan simulasi pesan masuk pada mode pengembangan (`action: "simulate_inbound"`).
- `GET /api/webhooks/whatsapp` — *(Publik / Meta)* Verifikasi tantangan `hub.verify_token` Meta Cloud API.
- `POST /api/webhooks/whatsapp` — *(Publik / Meta)* Penerima event pesan masuk & pembaruan status pengiriman dengan validasi HMAC-SHA256 `X-Hub-Signature-256` dan proteksi duplikasi `WebhookEvent`.

## 6. Pusat Notifikasi — *Wajib Autentikasi*
- `GET /api/notifications` — Daftar notifikasi beserta `unreadCount`.
- `PATCH /api/notifications/[id]` — Menandai notifikasi sudah dibaca.
- `DELETE /api/notifications/[id]` — Menghapus notifikasi.
- `POST /api/notifications/read-all` — Menandai seluruh notifikasi pengguna sudah dibaca.

## 7. Statistik, Profil, Pengaturan & Privasi — *Wajib Autentikasi*
- `GET /api/statistics` — Data analitik produktivitas (`range=7d|30d|90d|custom`, `from`, `to`).
- `GET|PATCH|DELETE /api/user/profile` — Membaca/memperbarui profil atau menghapus akun permanen (`{ "confirmation": "HAPUS AKUN" }`).
- `POST /api/user/password` — Mengganti kata sandi akun.
- `GET|PATCH /api/user/settings` — Membaca/memperbarui pengaturan aplikasi & persetujuan notifikasi.
- `GET /api/user/export` — Mengunduh seluruh data pribadi pengguna dalam format JSON.

## 8. Administrator & Penjadwal Cron
- `GET /api/admin/overview` — *(RBAC: ADMIN)* Statistik agregat sistem tanpa konten tugas/chat pribadi.
- `PATCH /api/admin/users/[id]` — *(RBAC: ADMIN)* Mengelola peran atau status aktif pengguna (tercatat di `AuditLog`).
- `GET /api/cron/reminders` — *(Header `Authorization: Bearer <CRON_SECRET>`)* Memproses antrean pengingat jatuh tempo secara idempoten.
