import { db } from "@/lib/db";
import { calculateReminderScheduledAt, sanitizeTimezone } from "@/lib/timezone";
import { AppError } from "@/lib/api-response";
import { processDueReminders } from "@/server/services/reminder-processor";
import type { Prisma, ReminderChannel, ReminderOffset } from "@prisma/client";

/**
 * Compute & persist reminder records for a task inside a Prisma transaction.
 * Cancels previously pending reminders for the task and upserts updated schedules.
 * Also handles tasks created < 2 days before deadline by falling back to next available
 * H-1 / H-0 / IMMEDIATE reminder schedule so no urgent deadline slips by silently.
 */
export async function syncTaskRemindersInTx(params: {
  tx: Prisma.TransactionClient;
  taskId: string;
  userId: string;
  deadlineUtc: Date;
  offsets: ReminderOffset[];
  customReminderAt?: Date | null;
  timezone?: string | null;
  deliveryHour?: number;
  channels: ReminderChannel[];
  now?: Date;
}) {
  const {
    tx,
    taskId,
    userId,
    deadlineUtc,
    offsets,
    customReminderAt,
    timezone,
    deliveryHour = 6,
    channels,
    now = new Date(),
  } = params;

  const tz = sanitizeTimezone(timezone);

  // Cancel any existing PENDING reminders before rescheduling
  await tx.reminder.updateMany({
    where: {
      taskId,
      userId,
      status: "PENDING",
    },
    data: {
      status: "CANCELLED",
    },
  });

  if (deadlineUtc <= now || channels.length === 0) {
    return [];
  }

  const effectiveOffsets = offsets.length > 0 ? [...offsets] : (["H_2"] as ReminderOffset[]);
  const plannedSlots: Array<{ offset: ReminderOffset; scheduledAt: Date }> = [];

  for (const offset of effectiveOffsets) {
    const scheduled = calculateReminderScheduledAt({
      deadlineUtc,
      offset,
      timezone: tz,
      deliveryHour,
      customReminderAt,
      now,
    });

    if (scheduled && scheduled > now) {
      plannedSlots.push({ offset, scheduledAt: scheduled });
    }
  }

  // Requirement Section 11: If a task is created less than two days before its deadline
  // and none of the requested offsets (e.g. H-2) lie in the future, schedule the next
  // available slot (H-1 -> H-0 -> 2h before deadline / IMMEDIATE).
  if (plannedSlots.length === 0 && deadlineUtc > now) {
    const fallbackOrder: ReminderOffset[] = ["H_1", "H_0"];
    for (const candidate of fallbackOrder) {
      const candidateTime = calculateReminderScheduledAt({
        deadlineUtc,
        offset: candidate,
        timezone: tz,
        deliveryHour,
        now,
      });
      if (candidateTime && candidateTime > now) {
        plannedSlots.push({ offset: candidate, scheduledAt: candidateTime });
        break;
      }
    }

    if (plannedSlots.length === 0) {
      // Today's 06:00 delivery window already passed — choose a smart same-day lead time:
      // 1) 10h before deadline (if > 15m from now)
      // 2) 3h before deadline (e.g., created at 14:25 for 23:59 -> 20:59 WIB)
      // 3) 1h before deadline (e.g., created at 21:30 for 23:59 -> 22:59 WIB)
      // 4) Immediate (if <= 70m before deadline)
      const tenHoursBefore = new Date(deadlineUtc.getTime() - 10 * 60 * 60 * 1000);
      const threeHoursBefore = new Date(deadlineUtc.getTime() - 3 * 60 * 60 * 1000);
      const oneHourBefore = new Date(deadlineUtc.getTime() - 1 * 60 * 60 * 1000);
      const minLeadMs = now.getTime() + 15 * 60 * 1000;

      if (tenHoursBefore.getTime() > minLeadMs) {
        plannedSlots.push({ offset: "CUSTOM", scheduledAt: tenHoursBefore });
      } else if (threeHoursBefore.getTime() > minLeadMs) {
        plannedSlots.push({ offset: "CUSTOM", scheduledAt: threeHoursBefore });
      } else if (oneHourBefore.getTime() > now.getTime() + 10 * 60 * 1000) {
        plannedSlots.push({ offset: "CUSTOM", scheduledAt: oneHourBefore });
      } else {
        plannedSlots.push({
          offset: "IMMEDIATE",
          scheduledAt: new Date(now.getTime() + 5_000),
        });
      }
    }
  }

  const createdReminders = [];

  for (const slot of plannedSlots) {
    for (const channel of channels) {
      const idempotencyKey = `${taskId}:${channel}:${slot.offset}:${slot.scheduledAt.toISOString()}`;
      const record = await tx.reminder.upsert({
        where: { idempotencyKey },
        create: {
          taskId,
          userId,
          channel,
          offsetType: slot.offset,
          scheduledAt: slot.scheduledAt,
          status: "PENDING",
          idempotencyKey,
        },
        update: {
          status: "PENDING",
          scheduledAt: slot.scheduledAt,
          retryCount: 0,
          lastError: null,
        },
      });
      createdReminders.push(record);
    }
  }

  return createdReminders;
}

export async function resolveActiveChannelsForUser(
  userId: string,
  tx: Prisma.TransactionClient | typeof db = db
): Promise<{ channels: ReminderChannel[]; timezone: string; deliveryHour: number }> {
  const [settings, waConn] = await Promise.all([
    tx.userSettings.findUnique({ where: { userId } }),
    tx.whatsAppConnection.findUnique({ where: { userId } }),
  ]);

  const channels: ReminderChannel[] = [];
  if (settings?.inAppNotifications ?? true) {
    channels.push("IN_APP");
  }
  if (
    (settings?.whatsappNotifications ?? true) &&
    waConn?.status === "CONNECTED" &&
    waConn.remindersEnabled
  ) {
    channels.push("WHATSAPP");
  }

  // Always keep IN_APP if no channel is active yet so reminder tracking works seamlessly,
  // unless user explicitly turned off in-app notifications too
  if (channels.length === 0 && (settings?.inAppNotifications ?? true)) {
    channels.push("IN_APP");
  }

  return {
    channels,
    timezone: sanitizeTimezone(settings?.timezone),
    deliveryHour: settings?.defaultReminderHour ?? 6,
  };
}

export async function cancelTaskRemindersInTx(
  tx: Prisma.TransactionClient,
  taskId: string,
  userId: string
) {
  return tx.reminder.updateMany({
    where: {
      taskId,
      userId,
      status: { in: ["PENDING", "PROCESSING"] },
    },
    data: {
      status: "CANCELLED",
    },
  });
}

export async function listUserReminders(
  userId: string,
  filter?: { status?: string; channel?: string; limit?: number }
) {
  return db.reminder.findMany({
    where: {
      userId,
      ...(filter?.status && filter.status !== "ALL"
        ? { status: filter.status as never }
        : {}),
      ...(filter?.channel && filter.channel !== "ALL"
        ? { channel: filter.channel as never }
        : {}),
    },
    include: {
      task: {
        select: {
          id: true,
          title: true,
          deadline: true,
          status: true,
          priority: true,
          category: { select: { id: true, name: true, color: true } },
        },
      },
    },
    orderBy: [{ scheduledAt: "asc" }],
    take: filter?.limit ?? 100,
  });
}

export async function createManualReminder(
  userId: string,
  input: {
    taskId: string;
    channel: ReminderChannel;
    offsetType: ReminderOffset;
    scheduledAt?: string;
  }
) {
  const task = await db.task.findFirst({
    where: { id: input.taskId, userId },
  });

  if (!task) {
    throw new AppError("Tugas tidak ditemukan.", 404, "TASK_NOT_FOUND");
  }

  if (task.status === "COMPLETED" || task.status === "CANCELLED") {
    throw new AppError(
      "Tidak dapat menjadwalkan pengingat untuk tugas yang sudah selesai atau dibatalkan.",
      400,
      "TASK_CLOSED"
    );
  }

  const { timezone, deliveryHour } = await resolveActiveChannelsForUser(userId);
  const scheduledUtc = input.scheduledAt
    ? new Date(input.scheduledAt)
    : calculateReminderScheduledAt({
        deadlineUtc: task.deadline,
        offset: input.offsetType,
        timezone,
        deliveryHour,
      });

  if (!scheduledUtc || Number.isNaN(scheduledUtc.getTime())) {
    throw new AppError("Waktu pengingat tidak valid.", 400, "INVALID_SCHEDULE");
  }

  const idempotencyKey = `${task.id}:${input.channel}:${input.offsetType}:${scheduledUtc.toISOString()}`;

  const created = await db.reminder.upsert({
    where: { idempotencyKey },
    create: {
      taskId: task.id,
      userId,
      channel: input.channel,
      offsetType: input.offsetType,
      scheduledAt: scheduledUtc,
      status: "PENDING",
      idempotencyKey,
    },
    update: {
      status: "PENDING",
      scheduledAt: scheduledUtc,
      retryCount: 0,
      lastError: null,
    },
    include: {
      task: { select: { id: true, title: true, deadline: true } },
    },
  });

  if (
    input.offsetType === "IMMEDIATE" ||
    scheduledUtc.getTime() <= Date.now() + 60_000
  ) {
    try {
      await processDueReminders({
        reminderIds: [created.id],
        now: new Date(Date.now() + 60_000),
      });
    } catch (err) {
      console.error("[reminder-service] Immediate dispatch error:", err);
    }
  }

  return db.reminder.findUniqueOrThrow({
    where: { id: created.id },
    include: {
      task: { select: { id: true, title: true, deadline: true } },
    },
  });
}

export async function updateManualReminder(
  userId: string,
  reminderId: string,
  input: {
    scheduledAt?: string;
    status?: "PENDING" | "CANCELLED";
    channel?: ReminderChannel;
  }
) {
  const existing = await db.reminder.findFirst({
    where: { id: reminderId, userId },
  });

  if (!existing) {
    throw new AppError("Pengingat tidak ditemukan.", 404, "REMINDER_NOT_FOUND");
  }

  const nextScheduled = input.scheduledAt
    ? new Date(input.scheduledAt)
    : existing.scheduledAt;
  const nextChannel = input.channel ?? existing.channel;

  return db.reminder.update({
    where: { id: reminderId },
    data: {
      scheduledAt: nextScheduled,
      channel: nextChannel,
      ...(input.status ? { status: input.status } : {}),
      idempotencyKey: `${existing.taskId}:${nextChannel}:${existing.offsetType}:${nextScheduled.toISOString()}:${existing.id.slice(-4)}`,
    },
    include: {
      task: { select: { id: true, title: true, deadline: true } },
    },
  });
}

export async function deleteManualReminder(userId: string, reminderId: string) {
  const existing = await db.reminder.findFirst({
    where: { id: reminderId, userId },
  });

  if (!existing) {
    throw new AppError("Pengingat tidak ditemukan.", 404, "REMINDER_NOT_FOUND");
  }

  await db.reminder.delete({ where: { id: reminderId } });
  return { deleted: true, id: reminderId };
}
