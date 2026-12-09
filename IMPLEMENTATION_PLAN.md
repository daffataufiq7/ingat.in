# IMPLEMENTATION PLAN — Ingat.in

> **"Cukup chat, biar kami yang ingat."**  
> Smart Task Management & WhatsApp Personal Assistant

---

## 1. Executive Summary & Objectives

**Ingat.in** is a full-stack, multi-tenant, production-ready task management and productivity platform integrated with the Official Meta WhatsApp Cloud API. Users can capture, update, query, and complete tasks either from a responsive SaaS web dashboard (PWA-enabled) or directly through natural-language Indonesian WhatsApp messages, while receiving automated timezone-aware reminders (default **H-2 at 08:00 local time**).

### Key Architectural Principles
1. **Zero-Cost Initial Footprint**: Built specifically for **Vercel Hobby** + **Neon PostgreSQL Free Tier** + **Auth.js** + **Rule-Based Indonesian NLP** (with optional **Gemini API** enhancement and explicit **Mock WhatsApp Provider** when Meta Cloud API credentials are absent).
2. **Strict Multi-User Isolation**: Every query, mutation, reminder job, and API route enforces authenticated `userId` ownership checks and RBAC (`USER` vs `ADMIN`), with privacy-preserving admin telemetry (no private task/message exposure to admins).
3. **Serverless-Safe Persistence & Rate Limiting**: Database-backed persistent rate limiting, webhook replay/idempotency protection (`WebhookEvent`), transactional task + reminder scheduling, and pooled PostgreSQL connections compatible with Neon serverless deployment.
4. **Explicit Simulation vs Production Separation**: When Meta WhatsApp credentials or Gemini API keys are unconfigured, the UI and APIs explicitly label **Simulasi / Mock Mode** and **Rule-Based Parser Mode**—never faking live external connectivity.

---

## 2. Verified Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Framework** | Next.js 15 (App Router) + React 19 + TypeScript 5 | Server Components, Route Handlers, strongly typed full-stack architecture |
| **Styling & UI** | Tailwind CSS 3.4 + shadcn/ui (Radix Primitives) + Lucide Icons | Clean SaaS visual language, accessible forms/dialogs, dark/light themes |
| **Motion & Charts** | Framer Motion + Recharts | Restrained micro-interactions & database-driven productivity visualizations |
| **Database & ORM** | Neon PostgreSQL + Prisma ORM v6 | Pooled serverless connections (`DATABASE_URL` / `DIRECT_URL`), strict migrations |
| **Authentication** | Auth.js v5 (`next-auth`) + `bcryptjs` | Credentials (email/password) + optional Google OAuth, JWT/database sessions |
| **Validation** | Zod | Shared request/response, webhook payload, env, and AI structured output schemas |
| **WhatsApp Layer** | `WhatsAppProvider` (`MetaWhatsAppProvider` / `MockWhatsAppProvider`) | Clean provider abstraction over Meta Graph API v21.0 + local interactive simulator |
| **NLP / AI Layer** | Indonesian Rule-Based Parser + Optional `@google/generative-ai` | Deterministic zero-cost Indonesian command/date parser with validated Gemini fallback |
| **Scheduler** | Vercel Cron (`GET /api/cron/reminders` at `0 1 * * *` UTC / `08:00 WIB`) | Idempotent batch queue processor protected by `CRON_SECRET` |
| **Testing** | Vitest (Unit & API Integration) + Playwright (End-to-End) | Automated verification across NLP, reminders, data isolation, and UI flows |

---

## 3. System Architecture

```mermaid
flowchart TD
    subgraph Clients["Client Channels"]
        Web["Web & Mobile PWA (Next.js App Router)"]
        WAUser["User WhatsApp App"]
        VercelCron["Vercel Cron Scheduler (01:00 UTC / 08:00 WIB)"]
    end

    subgraph NextApp["Ingat.in Application (Vercel Serverless)"]
        AuthLayer["Auth.js v5 + RBAC + Rate Limiter"]
        WebAPI["REST Route Handlers (/api/*)"]
        WebhookAPI["WhatsApp Webhook (/api/webhooks/whatsapp)"]
        CronAPI["Reminder Processor (/api/cron/reminders)"]
        TaskService["Task & Recurrence Service"]
        ReminderService["Timezone-Aware Reminder Engine"]
        NLPService["Indonesian NLP Engine (Rule-Based + Optional Gemini)"]
        WAProvider["WhatsAppProvider Abstraction"]
    end

    subgraph External["External & Persistence Layer"]
        NeonDB[("Neon PostgreSQL (Prisma ORM)")]
        MetaAPI["Meta WhatsApp Cloud API"]
        MockWA["Mock WhatsApp Simulator & Message Log"]
        GeminiAPI["Google Gemini API (Optional)"]
    end

    Web --> AuthLayer --> WebAPI
    WebAPI --> TaskService
    WebAPI --> ReminderService

    WAUser <--> MetaAPI
    MetaAPI --> WebhookAPI
    WebhookAPI --> NLPService
    NLPService -. "Optional Enhancement" .-> GeminiAPI
    WebhookAPI --> TaskService
    TaskService --> ReminderService

    VercelCron --> CronAPI --> ReminderService
    ReminderService --> WAProvider
    WAProvider --> MetaAPI
    WAProvider --> MockWA

    TaskService --> NeonDB
    ReminderService --> NeonDB
    AuthLayer --> NeonDB
    WebhookAPI --> NeonDB
```

---

## 4. Relational Database Schema Overview

Normalized PostgreSQL schema managed via Prisma ORM (`prisma/schema.prisma`):

1. **`User`**: Core identity (`id`, `name`, `email`, `passwordHash`, `image`, `phone`, `role` [`USER` | `ADMIN`], timestamps).
2. **`Account` / `Session` / `VerificationToken`**: Auth.js OAuth & verification persistence.
3. **`UserSettings`**: Per-user preferences (`theme`, `language`, `timezone` default `Asia/Jakarta`, `defaultCategoryId`, `defaultPriority`, `defaultReminderOffsets`, `inAppNotifications`, `whatsappNotifications`).
4. **`Category`**: Default & custom per-user categories (`name`, `slug`, `color`, `icon`, `isDefault`, unique `[userId, name]`).
5. **`RecurringTask`**: Recurrence definition (`pattern` [`DAILY`, `WEEKLY`, `BIWEEKLY`, `MONTHLY`, `CUSTOM`], `interval`, `daysOfWeek`, `nextOccurrence`, `active`).
6. **`Task`**: Core task record (`title`, `description`, `categoryId`, `priority` [`LOW`, `MEDIUM`, `HIGH`, `URGENT`], `status` [`TODO`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`], `deadline` UTC, `hasSpecificTime`, `reminderOffsets`, `source` [`WEBSITE`, `WHATSAPP`], `recurringTaskId`, `completedAt`, indexed on `[userId, status, deadline]`).
7. **`Reminder`**: Persistent reminder queue (`taskId`, `userId`, `channel` [`WHATSAPP`, `IN_APP`], `offsetType` [`H_7`, `H_3`, `H_2`, `H_1`, `H_0`, `IMMEDIATE`, `CUSTOM`], `scheduledAt` UTC, `status` [`PENDING`, `PROCESSING`, `SENT`, `DELIVERED`, `FAILED`, `CANCELLED`], `retryCount`, `idempotencyKey` unique, `externalMessageId`, `lastError`).
8. **`WhatsAppConnection`**: 1-to-1 user WhatsApp link (`userId` unique, `phoneNumber` unique normalized E.164, `waId` unique, `status`, `connectedAt`, `disconnectedAt`, `lastInboundAt`).
9. **`WhatsAppLinkCode`**: Short-lived single-use verification tokens (`userId`, `phoneNumber`, `codeHash`, `codePreview`, `expiresAt`, `usedAt`, `attempts`).
10. **`NotificationConsent`**: Explicit opt-in/opt-out audit record for WhatsApp & in-app notifications (`userId`, `channel`, `consented`, `source`, `ipAddress`, `consentedAt`, `revokedAt`).
11. **`MessageLog`**: Sanitized inbound/outbound WhatsApp metadata & simulation messages (`userId`, `direction`, `provider`, `externalMessageId` unique, `messageType`, `intent`, `preview`, `deliveryStatus`, `errorCode`).
12. **`WebhookEvent`**: Replay & duplicate delivery shield (`externalEventId` unique, `provider`, `eventType`, `processedAt`, `status`).
13. **`Notification`**: In-app notification center items (`userId`, `taskId`, `type`, `title`, `message`, `isRead`, `readAt`, `actionUrl`).
14. **`AuditLog`**: Security & admin telemetry log (`actorUserId`, `targetUserId`, `action`, `entityType`, `entityId`, `metadata`, `ipAddress`).
15. **`RateLimitBucket`**: Serverless-compatible database rate limiting (`key` PK, `count`, `windowStart`, `expiresAt`).

---

## 5. Project Folder Structure

```text
ingat.in/
├── prisma/
│   ├── schema.prisma              # Normalized PostgreSQL schema
│   ├── migrations/                # SQL migration history
│   └── seed.ts                    # Optional dev-only seed script
├── public/
│   ├── manifest.webmanifest       # PWA manifest
│   ├── sw.js                      # Safe offline fallback service worker
│   └── icons/                     # Original Ingat.in SVG/PNG app icons
├── scripts/
│   └── local-pg.mjs               # Local PostgreSQL wire server (PGlite) for zero-setup dev/CI
├── src/
│   ├── app/
│   │   ├── (marketing)/           # Public SEO pages (/, /features, /how-it-works, /faq, /privacy, /terms)
│   │   ├── (auth)/                # /login, /register
│   │   ├── dashboard/             # Authenticated workspace (/dashboard, /tasks, /today, /upcoming, /calendar, /categories, /reminders, /statistics, /whatsapp, /notifications, /profile, /settings)
│   │   ├── admin/                 # RBAC ADMIN console (/admin)
│   │   ├── offline/               # PWA offline fallback route
│   │   ├── api/                   # Validated REST API Route Handlers, Auth, Webhooks, Cron
│   │   ├── robots.ts              # Search engine indexing rules
│   │   └── sitemap.ts             # Dynamic public sitemap
│   ├── components/
│   │   ├── brand/                 # Original Ingat.in logo & visual marks
│   │   ├── ui/                    # shadcn/ui design system components
│   │   ├── layout/                # Navbar, Footer, Collapsible Sidebar, Mobile Bottom Nav
│   │   ├── dashboard/             # Summary cards, widgets, right context panel
│   │   ├── tasks/                 # Task dialog, list view, Kanban board, filters, urgency pills
│   │   ├── calendar/              # Monthly, Weekly, Daily, Agenda views + ICS export
│   │   ├── statistics/            # Recharts visualizations & date-range selectors
│   │   └── whatsapp/              # Account linking flow, mock chat simulator, message history
│   ├── lib/
│   │   ├── auth.ts                # Auth.js configuration & session helpers
│   │   ├── db.ts                  # Pooled Prisma / Neon singleton
│   │   ├── env.ts                 # Runtime environment capability detection
│   │   ├── timezone.ts            # UTC <-> IANA timezone (Asia/Jakarta default) utilities
│   │   ├── rate-limit.ts          # Persistent PostgreSQL rate limiter
│   │   ├── audit.ts               # Security & admin audit logger
│   │   └── validations/           # Shared Zod schemas
│   └── server/
│       ├── services/
│       │   ├── task-service.ts    # Transactional Task CRUD, recurrence & overdue calculation
│       │   ├── reminder-service.ts# H-7..H-0 scheduling, rescheduling, cancellation & cron batching
│       │   ├── category-service.ts# Default category provisioning & custom CRUD
│       │   ├── stats-service.ts   # Aggregated productivity metrics
│       │   └── user-service.ts    # Registration, settings, GDPR/privacy export & account deletion
│       ├── nlp/
│       │   ├── indonesian-date.ts # Relative & explicit Indonesian date/time parser
│       │   ├── rule-parser.ts     # Deterministic WhatsApp command & task intent parser
│       │   ├── gemini-parser.ts   # Optional structured Gemini parser with Zod guardrails
│       │   └── index.ts           # Orchestrator with automatic fallback
│       └── whatsapp/
│           ├── types.ts           # WhatsAppProvider contract
│           ├── meta-provider.ts   # Official Meta Cloud API + HMAC-SHA256 verification + templates
│           ├── mock-provider.ts   # Local simulation provider
│           ├── linking-service.ts # Single-use hashed linking codes & consent recording
│           └── message-handler.ts # Conversational bot state, ambiguity & destructive confirmation
├── tests/
│   ├── unit/                      # Vitest unit suites (NLP, dates, timezone, reminders, recurrence)
│   ├── integration/               # Vitest DB-backed API & security isolation suites
│   └── e2e/                       # Playwright full-browser desktop & mobile verification
├── vercel.json                    # Daily Vercel Hobby Cron configuration (0 1 * * *)
└── .env.example                   # Complete documented placeholder environment variables
```

---

## 6. Phased Implementation Roadmap & Progress

- [x] **Phase 0 — Requirements & Architecture Blueprint**
  - Create `IMPLEMENTATION_PLAN.md`, verify stack versions, define database & service contracts.
- [x] **Phase 1 — Foundation**
  - Initialize Next.js + TypeScript + Tailwind + shadcn/ui design system (`#16A34A` Ingat.in palette, Plus Jakarta Sans, dark/light themes, original logo).
  - Configure Prisma v6 + PostgreSQL schema, initial SQL migration, connection pooling, Auth.js v5 (Credentials + optional Google OAuth), persistent rate limiting, and security headers.
- [x] **Phase 2 — Core Application**
  - Build public marketing pages (`/`, `/features`, `/how-it-works`, `/faq`, `/privacy`, `/terms`) and auth pages (`/login`, `/register`).
  - Build authenticated shell & core modules: `/dashboard`, `/dashboard/tasks` (List + Kanban + CRUD + filters + duplicate + restore), `/dashboard/today`, `/dashboard/upcoming`, `/dashboard/categories`, `/dashboard/calendar` (Month/Week/Day/Agenda + ICS export), `/dashboard/profile`, `/dashboard/settings`, and `/admin` RBAC console.
- [x] **Phase 3 — Reminder Engine & Notification Center**
  - Implement automatic H-2 (08:00 local time) + configurable H-7/H-3/H-1/Hari-H/Immediate reminder scheduling, transactional rescheduling/cancellation, `/dashboard/reminders`, `/dashboard/notifications`, and `GET /api/cron/reminders` with `CRON_SECRET`, idempotency, and retry handling.
- [x] **Phase 4 — WhatsApp Integration & Smart Task Input**
  - Implement `WhatsAppProvider` (`MetaWhatsAppProvider` + `MockWhatsAppProvider`), secure single-use account linking, `GET/POST /api/webhooks/whatsapp` (challenge verification, `X-Hub-Signature-256`, replay protection), Indonesian NLP command processor (ambiguity clarification + destructive confirmations), and `/dashboard/whatsapp` with live mock test console when in simulation mode.
- [x] **Phase 5 — Smart Features, Analytics & PWA**
  - Add optional Gemini structured parser with automatic rule-based fallback, recurring task auto-generation upon completion, Recharts `/dashboard/statistics` with 7d/30d/90d/custom filters, and installable PWA (`manifest.webmanifest`, icons, safe offline fallback).
- [x] **Phase 6 — Production Readiness, Testing & Documentation**
  - Execute ESLint, TypeScript typecheck, Vitest unit & integration suites, Playwright E2E workflows, `next build`, and produce complete documentation (`README.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API_DOCUMENTATION.md`, `WHATSAPP_SETUP.md`, `DEPLOYMENT.md`, `TEST_REPORT.md`, `CHANGELOG.md`).
