# DATABASE DOCUMENTATION — Ingat.in

Basis data Ingat.in menggunakan **Neon PostgreSQL** dengan **Prisma ORM v6**. Seluruh kolom waktu disimpan dalam format **UTC (`TIMESTAMP(3)`)** dan dikonversi ke zona waktu pengguna (bawaan `Asia/Jakarta`) saat ditampilkan atau dijadwalkan.

---

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    User ||--o| UserSettings : "memiliki"
    User ||--o{ Account : "oauth"
    User ||--o{ Session : "sesi"
    User ||--o{ Category : "memiliki"
    User ||--o{ Task : "memiliki"
    User ||--o{ RecurringTask : "mengatur"
    User ||--o{ Reminder : "dijadwalkan"
    User ||--o| WhatsAppConnection : "menautkan"
    User ||--o{ WhatsAppLinkCode : "meminta"
    User ||--o{ MessageLog : "riwayat"
    User ||--o{ Notification : "menerima"
    User ||--o{ NotificationConsent : "menyetujui"
    User ||--o{ AuditLog : "mencatat"

    Category ||--o{ Task : "mengelompokkan"
    RecurringTask ||--o{ Task : "menghasilkan"
    Task ||--o{ Reminder : "memicu"
    Task ||--o{ Notification : "terkait"

    User {
        string id PK
        string name
        string email UK
        string passwordHash
        enum role "USER | ADMIN"
        boolean isActive
        datetime createdAt
    }

    UserSettings {
        string id PK
        string userId FK,UK
        string timezone "Asia/Jakarta"
        string defaultCategoryId FK
        enum defaultPriority
        array defaultReminderOffsets
        boolean inAppNotifications
        boolean whatsappNotifications
        json pendingWhatsappAction
    }

    Category {
        string id PK
        string userId FK
        string name
        string color
        boolean isDefault
    }

    Task {
        string id PK
        string userId FK
        string categoryId FK
        string recurringTaskId FK
        string title
        text description
        enum priority "LOW | MEDIUM | HIGH | URGENT"
        enum status "TODO | IN_PROGRESS | COMPLETED | CANCELLED"
        datetime deadline "UTC"
        array reminderOffsets
        enum source "WEBSITE | WHATSAPP"
        datetime completedAt
    }

    RecurringTask {
        string id PK
        string userId FK
        enum pattern "DAILY | WEEKLY | BIWEEKLY | MONTHLY"
        int interval
        datetime endDate
        boolean isActive
    }

    Reminder {
        string id PK
        string taskId FK
        string userId FK
        enum channel "WHATSAPP | IN_APP"
        enum offsetType "H_7 | H_3 | H_2 | H_1 | H_0 | IMMEDIATE | CUSTOM"
        datetime scheduledAt "UTC"
        enum status "PENDING | PROCESSING | SENT | DELIVERED | FAILED | CANCELLED"
        string idempotencyKey UK
        string externalMessageId
        int retryCount
    }

    WhatsAppConnection {
        string id PK
        string userId FK,UK
        string phoneNumber UK
        enum status "PENDING | CONNECTED | DISCONNECTED"
        boolean remindersEnabled
        datetime connectedAt
    }

    WhatsAppLinkCode {
        string id PK
        string userId FK
        string phoneNumber
        string codeHash UK
        datetime expiresAt
        datetime usedAt
        int attempts
    }

    NotificationConsent {
        string id PK
        string userId FK
        enum channel
        boolean consented
        string consentSource
        datetime recordedAt
    }

    WebhookEvent {
        string id PK
        string externalEventId UK
        string provider
        string eventType
        datetime receivedAt
    }
```

---

## 2. Daftar Tabel & Kebijakan Integritas Referensial

| Model | Fungsi Utama | Kebijakan Hapus (`onDelete`) | Indeks Utama |
|---|---|---|---|
| `User` | Identitas akun & peran RBAC | Root entitas | `email` (UK), `[role, isActive]` |
| `Account` / `Session` / `VerificationToken` | Persistensi OAuth & token Auth.js | `Cascade` dari `User` | `[provider, providerAccountId]` (UK) |
| `UserSettings` | Preferensi tema, zona waktu, pengingat bawaan, state konfirmasi WA | `Cascade` dari `User` | `userId` (UK) |
| `Category` | Kategori bawaan (6 kategori) & kategori kustom pengguna | `Cascade` dari `User` | `[userId, name]` (UK), `[userId]` |
| `RecurringTask` | Aturan tugas berulang | `Cascade` dari `User` | `[userId, isActive]` |
| `Task` | Data tugas utama pengguna | `Cascade` dari `User`, `SetNull` pada `Category` | `[userId, status, deadline]`, `[userId, deadline]` |
| `Reminder` | Antrean pengingat persisten multi-saluran | `Cascade` dari `Task` & `User` | `idempotencyKey` (UK), `[status, scheduledAt]` |
| `WhatsAppConnection` | Tautan 1-ke-1 akun pengguna dengan nomor WhatsApp E.164 | `Cascade` dari `User` | `userId` (UK), `phoneNumber` (UK) |
| `WhatsAppLinkCode` | Kode penautan sekali pakai ber-hash SHA-256 | `Cascade` dari `User` | `codeHash` (UK), `[userId, expiresAt]` |
| `MessageLog` | Log pesan tersanitasi & nomor tersamar | `SetNull` (dihapus eksplisit saat hapus akun) | `externalMessageId` (UK), `[userId, createdAt]` |
| `Notification` | Notifikasi pusat aplikasi | `Cascade` dari `User` | `[userId, isRead, createdAt]` |
| `NotificationConsent` | Jejak audit persetujuan (*opt-in/opt-out*) | `Cascade` dari `User` | `[userId, channel, recordedAt]` |
| `WebhookEvent` | Pencegahan pemrosesan ganda webhook Meta | Independen | `externalEventId` (UK) |
| `AuditLog` | Pencatatan aksi keamanan & administrasi | `SetNull` | `[actorUserId, createdAt]`, `[action, createdAt]` |
| `RateLimitBucket` | Pembatasan laju permintaan serverless | Pembersihan otomatis TTL | `key` (PK), `[expiresAt]` |

---

## 3. Konfigurasi Connection Pooling Neon PostgreSQL

Pada deployment serverless (Vercel), gunakan **dua** URL koneksi dari dashboard Neon:
1. `DATABASE_URL`: Hostname **`-pooler`** dengan parameter `?sslmode=require&pgbouncer=true&connection_limit=5`.
2. `DIRECT_URL`: Hostname langsung (tanpa `-pooler`) dengan `?sslmode=require` khusus untuk eksekusi migrasi skema Prisma (`npx prisma migrate deploy`).
