import { db } from "@/lib/db";
import { formatDateTimeInTz, getDeadlineIndicator, sanitizeTimezone } from "@/lib/timezone";
import { REMINDER_OFFSET_SHORT } from "@/lib/utils";
import { getWhatsAppProvider } from "@/server/whatsapp";

export interface ReminderBatchResult {
  processed: number;
  sent: number;
  cancelled: number;
  retried: number;
  failed: number;
  skippedConcurrent: number;
  providerMode: "meta" | "mock";
  executedAt: string;
}

/**
 * Idempotent, concurrency-safe batch reminder queue processor.
 * Designed for daily Vercel Hobby Cron (01:00 UTC / 08:00 WIB) or higher-frequency triggers.
 */
export async function processDueReminders(options?: {
  now?: Date;
  batchSize?: number;
  reminderIds?: string[];
  lookaheadMinutes?: number;
}): Promise<ReminderBatchResult> {
  const now = options?.now ?? new Date();
  const batchSize = options?.batchSize ?? 50;
  const lookaheadMinutes = options?.lookaheadMinutes ?? 15;
  const cutoff = new Date(now.getTime() + lookaheadMinutes * 60 * 1000);
  const provider = getWhatsAppProvider();

  // Recover any stale PROCESSING jobs stuck > 15 minutes due to serverless timeout
  const staleCutoff = new Date(now.getTime() - 15 * 60 * 1000);
  await db.reminder.updateMany({
    where: {
      status: "PROCESSING",
      updatedAt: { lt: staleCutoff },
    },
    data: {
      status: "PENDING",
    },
  });

  // Include reminders scheduled up to +15 min ahead so slight cron clock drift never delays a day's batch by 24h
  const candidates = await db.reminder.findMany({
    where: {
      status: "PENDING",
      scheduledAt: { lte: cutoff },
      ...(options?.reminderIds?.length ? { id: { in: options.reminderIds } } : {}),
    },
    include: {
      task: true,
      user: {
        include: {
          settings: true,
          whatsappConnection: true,
        },
      },
    },
    orderBy: { scheduledAt: "asc" },
    take: batchSize,
  });

  const stats: ReminderBatchResult = {
    processed: 0,
    sent: 0,
    cancelled: 0,
    retried: 0,
    failed: 0,
    skippedConcurrent: 0,
    providerMode: provider.mode,
    executedAt: now.toISOString(),
  };

  for (const rem of candidates) {
    // Atomic claim to prevent duplicate processing under concurrent cron invocations
    const claim = await db.reminder.updateMany({
      where: {
        id: rem.id,
        status: "PENDING",
      },
      data: {
        status: "PROCESSING",
      },
    });

    if (claim.count === 0) {
      stats.skippedConcurrent += 1;
      continue;
    }

    stats.processed += 1;

    // 1. Cancel if task is completed/cancelled or user disabled
    if (
      !rem.user.isActive ||
      rem.task.status === "COMPLETED" ||
      rem.task.status === "CANCELLED"
    ) {
      await db.reminder.update({
        where: { id: rem.id },
        data: {
          status: "CANCELLED",
          lastError: "Tugas telah selesai atau dibatalkan.",
        },
      });
      stats.cancelled += 1;
      continue;
    }

    const tz = sanitizeTimezone(rem.user.settings?.timezone);
    const deadlineFormatted = formatDateTimeInTz(rem.task.deadline, tz, true);
    const urgency = getDeadlineIndicator(rem.task.deadline, rem.task.status, tz, now);
    const offsetLabel = REMINDER_OFFSET_SHORT[rem.offsetType] || rem.offsetType;
    const remainingLabel = urgency.isOverdue
      ? "Melewati batas waktu"
      : urgency.daysLeft === 0
      ? "Jatuh tempo hari ini"
      : `Tersisa ${urgency.daysLeft} hari`;

    // 2. IN_APP Channel Processing
    if (rem.channel === "IN_APP") {
      if (!(rem.user.settings?.inAppNotifications ?? true)) {
        await db.reminder.update({
          where: { id: rem.id },
          data: {
            status: "CANCELLED",
            lastError: "Notifikasi aplikasi dinonaktifkan pengguna.",
          },
        });
        stats.cancelled += 1;
        continue;
      }

      await db.$transaction([
        db.notification.create({
          data: {
            userId: rem.userId,
            taskId: rem.taskId,
            type: urgency.isOverdue ? "OVERDUE_TASK" : "UPCOMING_DEADLINE",
            title: `Pengingat Tugas (${offsetLabel}): ${rem.task.title}`,
            message: `Deadline: ${deadlineFormatted} (${remainingLabel}).`,
            actionUrl: "/dashboard/tasks",
          },
        }),
        db.reminder.update({
          where: { id: rem.id },
          data: {
            status: "DELIVERED",
            sentAt: now,
            deliveredAt: now,
            lastError: null,
          },
        }),
      ]);

      stats.sent += 1;
      continue;
    }

    // 3. WHATSAPP Channel Processing (Consent & Connection Verification)
    const waConn = rem.user.whatsappConnection;
    const waPrefEnabled = rem.user.settings?.whatsappNotifications ?? true;

    if (
      !waPrefEnabled ||
      !waConn ||
      waConn.status !== "CONNECTED" ||
      !waConn.remindersEnabled
    ) {
      await db.reminder.update({
        where: { id: rem.id },
        data: {
          status: "CANCELLED",
          lastError: "WhatsApp tidak terhubung atau persetujuan pengingat dicabut.",
        },
      });
      stats.cancelled += 1;
      continue;
    }

    const within24hWindow = Boolean(
      waConn.lastInboundAt &&
        now.getTime() - waConn.lastInboundAt.getTime() < 23 * 60 * 60 * 1000
    );

    const sendRes = await provider.sendReminderMessage({
      to: waConn.phoneNumber,
      userName: rem.user.name,
      taskTitle: rem.task.title,
      deadlineFormatted,
      remainingLabel,
      offsetLabel,
      userId: rem.userId,
      within24hWindow,
    });

    if (sendRes.success) {
      await db.$transaction([
        db.reminder.update({
          where: { id: rem.id },
          data: {
            status: sendRes.deliveryStatus === "DELIVERED" ? "DELIVERED" : "SENT",
            externalMessageId: sendRes.externalMessageId,
            sentAt: now,
            deliveredAt: sendRes.deliveryStatus === "DELIVERED" ? now : null,
            lastError: null,
          },
        }),
        db.notification.create({
          data: {
            userId: rem.userId,
            taskId: rem.taskId,
            type: "REMINDER_SENT",
            title: `Pengingat WhatsApp Terkirim (${offsetLabel})`,
            message: `Pengingat untuk "${rem.task.title}" telah dikirim ke nomor WhatsApp tertaut.`,
            actionUrl: "/dashboard/reminders",
          },
        }),
      ]);
      stats.sent += 1;
    } else {
      const nextRetryCount = rem.retryCount + 1;
      const canRetry = nextRetryCount < rem.maxRetries;

      if (canRetry) {
        const retryAt = new Date(now.getTime() + 30 * 60 * 1000);
        await db.reminder.update({
          where: { id: rem.id },
          data: {
            status: "PENDING",
            retryCount: nextRetryCount,
            scheduledAt: retryAt,
            lastError: sendRes.errorMessage || "Pengiriman WhatsApp gagal, dijadwalkan ulang.",
          },
        });
        stats.retried += 1;
      } else {
        await db.$transaction([
          db.reminder.update({
            where: { id: rem.id },
            data: {
              status: "FAILED",
              retryCount: nextRetryCount,
              lastError: sendRes.errorMessage || "Melebihi batas percobaan pengiriman.",
            },
          }),
          db.notification.create({
            data: {
              userId: rem.userId,
              taskId: rem.taskId,
              type: "REMINDER_FAILED",
              title: `Pengingat WhatsApp Gagal: ${rem.task.title}`,
              message:
                sendRes.errorMessage ||
                "Pengingat WhatsApp tidak dapat dikirim setelah beberapa percobaan.",
              actionUrl: "/dashboard/whatsapp",
            },
          }),
        ]);
        stats.failed += 1;
      }
    }
  }

  return stats;
}
