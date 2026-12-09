# ARCHITECTURE — Ingat.in

Dokumen ini menjelaskan arsitektur perangkat lunak, pemisahan komponen, alur komunikasi antar layanan, dan desain keamanan **Ingat.in**.

---

## 1. Diagram Arsitektur Sistem

```mermaid
flowchart TD
    subgraph UserChannels["Saluran Pengguna"]
        Browser["Browser Desktop & Mobile PWA"]
        WAApp["Aplikasi WhatsApp Pengguna"]
        CronTrigger["Vercel Cron (Harian 01:00 UTC / 08:00 WIB)"]
    end

    subgraph AppLayer["Ingat.in Serverless Application (Next.js 15 App Router)"]
        MW["Edge Middleware (Auth.js JWT Session & RBAC Guard)"]
        Pages["Server Components & Interactive Client Islands"]
        APIRoutes["Validated REST Route Handlers (/api/*)"]
        WebhookRoute["Meta Webhook Endpoint (/api/webhooks/whatsapp)"]
        CronRoute["Cron Reminder Endpoint (/api/cron/reminders)"]

        subgraph DomainServices["Lapisan Layanan Domain (src/server)"]
            TaskSvc["Task & Recurring Service"]
            RemSvc["Timezone-Aware Reminder Engine"]
            NLPSvc["Indonesian NLP (Rule-Based + Optional Gemini)"]
            LinkSvc["Single-Use Hash Linking & Consent Service"]
            WAAbstraction["WhatsAppProvider Interface"]
        end
    end

    subgraph DataAndExternal["Penyimpanan & Layanan Eksternal"]
        Neon[("Neon PostgreSQL (Prisma v6 Pooled)")]
        MetaCloud["Official Meta WhatsApp Cloud API"]
        MockSim["MockWhatsAppProvider (Simulasi Lokal)"]
        Gemini["Google Gemini API (Opsional)"]
    end

    Browser --> MW --> Pages
    Browser --> APIRoutes
    APIRoutes --> TaskSvc
    APIRoutes --> RemSvc
    APIRoutes --> LinkSvc

    WAApp <--> MetaCloud
    MetaCloud --> WebhookRoute
    WebhookRoute --> NLPSvc
    NLPSvc -. "Fallback / Enhancement" .-> Gemini
    WebhookRoute --> LinkSvc
    WebhookRoute --> TaskSvc
    TaskSvc --> RemSvc

    CronTrigger --> CronRoute --> RemSvc --> WAAbstraction
    WAAbstraction --> MetaCloud
    WAAbstraction --> MockSim

    TaskSvc --> Neon
    RemSvc --> Neon
    LinkSvc --> Neon
    WebhookRoute --> Neon
```

---

## 2. Urutan Penautan Akun WhatsApp (Account Linking Sequence)

```mermaid
sequenceDiagram
    actor User as Pengguna
    participant Web as Dashboard Ingat.in
    participant API as POST /api/whatsapp/link
    participant DB as Neon PostgreSQL
    participant WA as WhatsApp Resmi Ingat.in
    participant WH as POST /api/webhooks/whatsapp

    User->>Web: Masukkan nomor WhatsApp & klik Hubungkan
    Web->>API: POST { phoneNumber }
    API->>DB: Cek duplikasi pemilik & batalkan kode lama
    API->>DB: Simpan SHA-256(INGAT-XXXXXX), TTL 10 menit
    API-->>Web: Tampilkan kode sekali pakai INGAT-XXXXXX
    User->>WA: Kirim chat "INGAT-XXXXXX"
    WA->>WH: Webhook event + X-Hub-Signature-256
    WH->>DB: Cek idempotensi WebhookEvent & cocokkan pengirim + hash kode
    WH->>DB: Tandai kode terpakai, aktifkan WhatsAppConnection & rekam NotificationConsent
    WH->>DB: Sinkronkan jadwal pengingat WhatsApp untuk tugas aktif
    WH-->>WA: Balas konfirmasi penautan berhasil
```

---

## 3. Urutan Pembuatan Tugas Lewat WhatsApp (Task Creation Sequence)

```mermaid
sequenceDiagram
    actor User as Pengguna (WhatsApp)
    participant Meta as Meta Cloud API / Simulator
    participant WH as Webhook Handler
    participant NLP as Indonesian NLP Engine
    participant TaskSvc as Task & Reminder Service
    participant DB as Neon PostgreSQL

    User->>Meta: "Catat tugas UAS PPKn membuat esai, deadline tanggal 15 Desember jam 23.59, ingatkan H-2."
    Meta->>WH: Pesan teks masuk
    WH->>DB: Verifikasi WebhookEvent unik & cari WhatsAppConnection aktif
    WH->>NLP: parseIncomingWhatsAppCommand(text, timezone)
    NLP-->>WH: Intent=CREATE_TASK, Title="UAS PPKn membuat esai", Cat="Kuliah", Date=15 Des 23:59, Offset=[H_2]
    WH->>TaskSvc: createUserTask() dalam transaksi Prisma
    TaskSvc->>DB: INSERT Task (UTC) + INSERT Reminder (H-2 pukul 08:00 waktu lokal -> UTC)
    WH-->>Meta: Kirim ringkasan konfirmasi tugas baru
    Meta-->>User: "✅ Tugas berhasil ditambahkan!..."
```

---

## 4. Urutan Pengiriman Pengingat Otomatis (Reminder Delivery Sequence)

```mermaid
sequenceDiagram
    participant Cron as Vercel Cron (01:00 UTC / 08:00 WIB)
    participant Endpoint as GET /api/cron/reminders
    participant Engine as processDueReminders()
    participant DB as Neon PostgreSQL
    participant Provider as WhatsAppProvider

    Cron->>Endpoint: GET dengan Authorization: Bearer CRON_SECRET
    Endpoint->>Engine: Validasi token waktu-konstan & mulai batch
    Engine->>DB: Ambil Reminder berstatus PENDING & scheduledAt <= now
    loop Setiap Reminder dalam Batch
        Engine->>DB: Klaim atomik (UPDATE status=PROCESSING WHERE status=PENDING)
        alt Tugas sudah Selesai/Dibatalkan atau Consent dicabut
            Engine->>DB: UPDATE status=CANCELLED
        else Tugas aktif & Consent valid
            Engine->>Provider: sendReminderMessage() (Template Meta / Mock)
            alt Pengiriman Berhasil
                Engine->>DB: UPDATE status=SENT/DELIVERED + Buat Notification In-App
            else Pengiriman Gagal
                Engine->>DB: Increment retryCount (jadwalkan ulang +30m atau tandai FAILED)
            end
        end
    end
    Endpoint-->>Cron: JSON ringkasan batch (processed, sent, cancelled, retried, failed)
```

---

## 5. Prinsip Desain & Keamanan Serverless

1. **Tanpa Ketergantungan Laptop Pengembang**: Seluruh proses aplikasi, basis data cloud (Neon), webhook masuk, dan pemrosesan cron berjalan mandiri di lingkungan serverless.
2. **Isolasi Multi-Pengguna Ketat**: Setiap layanan (`task-service`, `category-service`, `reminder-service`, `notification-service`) mewajibkan klausa kepemilikan `where: { id, userId }`.
3. **Pembatasan Laju Persisten (`RateLimitBucket`)**: Tidak bergantung semata-mata pada memori lokal serverless yang mudah ter-reset, melainkan menyimpan penghitung jendela waktu di PostgreSQL.
4. **Pemisahan Mode Simulasi vs Produksi**: `src/lib/env.ts` mendeteksi ketersediaan kredensial secara jujur; antarmuka menandai **Mode Simulasi Lokal** apabila kredensial Meta belum diatur.
