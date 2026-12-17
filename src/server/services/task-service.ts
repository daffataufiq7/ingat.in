import { addDays, addMonths, addWeeks } from "date-fns";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api-response";
import {
  formatDateInputInTz,
  formatTimeInputInTz,
  getDeadlineIndicator,
  getLocalTodayUtcRange,
  localDateTimeToUtc,
  sanitizeTimezone,
} from "@/lib/timezone";
import {
  cancelTaskRemindersInTx,
  resolveActiveChannelsForUser,
  syncTaskRemindersInTx,
} from "@/server/services/reminder-service";
import { processDueReminders } from "@/server/services/reminder-processor";
import type {
  Prisma,
  RecurrencePattern,
  ReminderOffset,
  TaskPriority,
  TaskSource,
  TaskStatus,
} from "@prisma/client";

export interface TaskQueryOptions {
  search?: string;
  status?: string;
  priority?: string;
  categoryId?: string;
  deadlineFilter?: "all" | "today" | "upcoming" | "overdue" | "week";
  from?: string;
  to?: string;
  sortBy?: "deadline_asc" | "deadline_desc" | "priority_desc" | "created_desc";
  page?: number;
  pageSize?: number;
  timezone?: string;
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  URGENT: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

export function computeNextRecurringDeadline(
  currentDeadline: Date,
  pattern: RecurrencePattern,
  interval = 1
): Date {
  const safeInterval = Math.max(1, interval);
  switch (pattern) {
    case "DAILY":
      return addDays(currentDeadline, safeInterval);
    case "WEEKLY":
      return addWeeks(currentDeadline, safeInterval);
    case "BIWEEKLY":
      return addWeeks(currentDeadline, 2 * safeInterval);
    case "MONTHLY":
      return addMonths(currentDeadline, safeInterval);
    default:
      return addWeeks(currentDeadline, 1);
  }
}

export function serializeTaskForClient<
  T extends {
    id: string;
    deadline: Date;
    status: TaskStatus;
    priority: TaskPriority;
  },
>(task: T, timezone?: string | null) {
  const tz = sanitizeTimezone(timezone);
  const urgency = getDeadlineIndicator(task.deadline, task.status, tz);
  return {
    ...task,
    isOverdue: urgency.isOverdue,
    urgency,
    deadlineDateLocal: formatDateInputInTz(task.deadline, tz),
    deadlineTimeLocal: formatTimeInputInTz(task.deadline, tz),
  };
}

export async function listUserTasks(userId: string, opts: TaskQueryOptions = {}) {
  const tz = sanitizeTimezone(opts.timezone);
  const now = new Date();
  const page = Math.max(1, opts.page || 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize || 20));

  const where: Prisma.TaskWhereInput = { userId };

  if (opts.search && opts.search.trim() !== "") {
    const q = opts.search.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
    ];
  }

  if (opts.status && opts.status !== "ALL") {
    if (opts.status === "OVERDUE") {
      where.status = { in: ["TODO", "IN_PROGRESS"] };
      where.deadline = { lt: now };
    } else if (opts.status === "ACTIVE") {
      where.status = { in: ["TODO", "IN_PROGRESS"] };
    } else {
      where.status = opts.status as TaskStatus;
    }
  }

  if (opts.priority && opts.priority !== "ALL") {
    where.priority = opts.priority as TaskPriority;
  }

  if (opts.categoryId && opts.categoryId !== "ALL") {
    where.categoryId = opts.categoryId;
  }

  if (opts.deadlineFilter && opts.deadlineFilter !== "all") {
    const { startUtc, endUtc } = getLocalTodayUtcRange(tz, now);
    if (opts.deadlineFilter === "today") {
      where.deadline = { gte: startUtc, lte: endUtc };
    } else if (opts.deadlineFilter === "upcoming") {
      where.deadline = { gt: now };
      if (!where.status) {
        where.status = { in: ["TODO", "IN_PROGRESS"] };
      }
    } else if (opts.deadlineFilter === "overdue") {
      where.deadline = { lt: now };
      where.status = { in: ["TODO", "IN_PROGRESS"] };
    } else if (opts.deadlineFilter === "week") {
      where.deadline = { gte: startUtc, lte: addDays(endUtc, 7) };
    }
  }

  if (opts.from || opts.to) {
    where.deadline = {
      ...(typeof where.deadline === "object" ? where.deadline : {}),
      ...(opts.from ? { gte: new Date(opts.from) } : {}),
      ...(opts.to ? { lte: new Date(opts.to) } : {}),
    };
  }

  let orderBy: Prisma.TaskOrderByWithRelationInput[] = [{ deadline: "asc" }];
  if (opts.sortBy === "deadline_desc") {
    orderBy = [{ deadline: "desc" }];
  } else if (opts.sortBy === "created_desc") {
    orderBy = [{ createdAt: "desc" }];
  } else if (opts.sortBy === "priority_desc") {
    orderBy = [{ priority: "desc" }, { deadline: "asc" }];
  }

  const [total, rawTasks] = await Promise.all([
    db.task.count({ where }),
    db.task.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, color: true, icon: true } },
        recurringTask: { select: { id: true, pattern: true, interval: true, isActive: true } },
        reminders: {
          where: { status: { in: ["PENDING", "SENT", "DELIVERED"] } },
          select: { id: true, channel: true, offsetType: true, scheduledAt: true, status: true },
          orderBy: { scheduledAt: "asc" },
        },
      },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  let items = rawTasks.map((t) => serializeTaskForClient(t, tz));
  if (opts.sortBy === "priority_desc") {
    items = items.sort(
      (a, b) =>
        PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] ||
        a.deadline.getTime() - b.deadline.getTime()
    );
  }

  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function getUserTaskById(userId: string, taskId: string, timezone?: string) {
  const task = await db.task.findFirst({
    where: { id: taskId, userId },
    include: {
      category: { select: { id: true, name: true, color: true, icon: true } },
      recurringTask: true,
      reminders: {
        orderBy: { scheduledAt: "asc" },
      },
    },
  });

  if (!task) {
    throw new AppError("Tugas tidak ditemukan.", 404, "TASK_NOT_FOUND");
  }

  return serializeTaskForClient(task, timezone);
}

export async function createUserTask(
  userId: string,
  input: {
    title: string;
    description?: string | null;
    categoryId?: string | null;
    priority?: TaskPriority;
    status?: TaskStatus;
    deadlineDate?: string;
    deadlineTime?: string;
    deadlineUtc?: Date;
    hasSpecificTime?: boolean;
    reminderOffsets?: ReminderOffset[];
    customReminderAt?: Date | null;
    source?: TaskSource;
    recurrence?: {
      pattern: RecurrencePattern;
      interval?: number;
      endDate?: string | null;
    } | null;
  }
) {
  const { channels, timezone, deliveryHour } = await resolveActiveChannelsForUser(userId);

  let resolvedCategoryId = input.categoryId ?? null;
  if (resolvedCategoryId) {
    const ownedCat = await db.category.findFirst({
      where: { id: resolvedCategoryId, userId },
    });
    if (!ownedCat) {
      throw new AppError("Kategori tidak ditemukan atau bukan milik Anda.", 400, "INVALID_CATEGORY");
    }
  } else {
    const settings = await db.userSettings.findUnique({ where: { userId } });
    resolvedCategoryId = settings?.defaultCategoryId ?? null;
  }

  const deadlineUtc =
    input.deadlineUtc ??
    localDateTimeToUtc(
      input.deadlineDate!,
      input.deadlineTime || "23:59",
      timezone
    );

  const offsets =
    input.reminderOffsets && input.reminderOffsets.length > 0
      ? input.reminderOffsets
      : (["H_2"] as ReminderOffset[]);

  const created = await db.$transaction(async (tx) => {
    let recurringTaskId: string | null = null;
    if (input.recurrence) {
      const rec = await tx.recurringTask.create({
        data: {
          userId,
          pattern: input.recurrence.pattern,
          interval: input.recurrence.interval ?? 1,
          endDate: input.recurrence.endDate ? new Date(input.recurrence.endDate) : null,
          isActive: true,
          lastGeneratedAt: new Date(),
        },
      });
      recurringTaskId = rec.id;
    }

    const status = input.status ?? "TODO";
    const task = await tx.task.create({
      data: {
        userId,
        categoryId: resolvedCategoryId,
        recurringTaskId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        priority: input.priority ?? "MEDIUM",
        status,
        deadline: deadlineUtc,
        hasSpecificTime: input.hasSpecificTime ?? true,
        reminderOffsets: offsets,
        customReminderAt: input.customReminderAt ?? null,
        source: input.source ?? "WEBSITE",
        completedAt: status === "COMPLETED" ? new Date() : null,
      },
      include: {
        category: { select: { id: true, name: true, color: true, icon: true } },
        recurringTask: true,
      },
    });

    if (status !== "COMPLETED" && status !== "CANCELLED") {
      await syncTaskRemindersInTx({
        tx,
        taskId: task.id,
        userId,
        deadlineUtc,
        offsets,
        customReminderAt: input.customReminderAt,
        timezone,
        deliveryHour,
        channels,
      });
    }

    return tx.task.findUniqueOrThrow({
      where: { id: task.id },
      include: {
        category: { select: { id: true, name: true, color: true, icon: true } },
        recurringTask: true,
        reminders: { orderBy: { scheduledAt: "asc" } },
      },
    });
  });

  const immediateIds = created.reminders
    .filter(
      (r) =>
        r.status === "PENDING" &&
        r.scheduledAt.getTime() <= Date.now() + 60_000
    )
    .map((r) => r.id);

  if (immediateIds.length > 0) {
    try {
      await processDueReminders({
        reminderIds: immediateIds,
        now: new Date(Date.now() + 60_000),
      });
    } catch (err) {
      console.error("[task-service] Immediate reminder dispatch failed:", err);
    }
    const refreshed = await db.task.findUniqueOrThrow({
      where: { id: created.id },
      include: {
        category: { select: { id: true, name: true, color: true, icon: true } },
        recurringTask: true,
        reminders: { orderBy: { scheduledAt: "asc" } },
      },
    });
    return serializeTaskForClient(refreshed, timezone);
  }

  return serializeTaskForClient(created, timezone);
}

export async function updateUserTask(
  userId: string,
  taskId: string,
  input: {
    title?: string;
    description?: string | null;
    categoryId?: string | null;
    priority?: TaskPriority;
    status?: TaskStatus;
    deadlineDate?: string;
    deadlineTime?: string;
    deadlineUtc?: Date;
    reminderOffsets?: ReminderOffset[];
    customReminderAt?: Date | null;
    recurrence?: {
      pattern: RecurrencePattern;
      interval?: number;
      endDate?: string | null;
    } | null;
  }
) {
  const existing = await db.task.findFirst({
    where: { id: taskId, userId },
    include: { recurringTask: true },
  });

  if (!existing) {
    throw new AppError("Tugas tidak ditemukan.", 404, "TASK_NOT_FOUND");
  }

  if (input.categoryId) {
    const ownedCat = await db.category.findFirst({
      where: { id: input.categoryId, userId },
    });
    if (!ownedCat) {
      throw new AppError("Kategori tidak valid.", 400, "INVALID_CATEGORY");
    }
  }

  const { channels, timezone, deliveryHour } = await resolveActiveChannelsForUser(userId);

  let nextDeadline = existing.deadline;
  let deadlineChanged = false;

  if (input.deadlineUtc) {
    nextDeadline = input.deadlineUtc;
    deadlineChanged = nextDeadline.getTime() !== existing.deadline.getTime();
  } else if (input.deadlineDate || input.deadlineTime) {
    const datePart = input.deadlineDate ?? formatDateInputInTz(existing.deadline, timezone);
    const timePart = input.deadlineTime ?? formatTimeInputInTz(existing.deadline, timezone);
    nextDeadline = localDateTimeToUtc(datePart, timePart, timezone);
    deadlineChanged = nextDeadline.getTime() !== existing.deadline.getTime();
  }

  const nextStatus = input.status ?? existing.status;
  const nextOffsets = input.reminderOffsets ?? existing.reminderOffsets;
  const offsetsChanged =
    input.reminderOffsets !== undefined &&
    JSON.stringify(input.reminderOffsets) !== JSON.stringify(existing.reminderOffsets);

  const updated = await db.$transaction(async (tx) => {
    let recurringTaskId = existing.recurringTaskId;
    if (input.recurrence !== undefined) {
      if (input.recurrence === null) {
        if (recurringTaskId) {
          await tx.recurringTask.update({
            where: { id: recurringTaskId },
            data: { isActive: false },
          });
          recurringTaskId = null;
        }
      } else if (recurringTaskId) {
        await tx.recurringTask.update({
          where: { id: recurringTaskId },
          data: {
            pattern: input.recurrence.pattern,
            interval: input.recurrence.interval ?? 1,
            endDate: input.recurrence.endDate ? new Date(input.recurrence.endDate) : null,
            isActive: true,
          },
        });
      } else {
        const rec = await tx.recurringTask.create({
          data: {
            userId,
            pattern: input.recurrence.pattern,
            interval: input.recurrence.interval ?? 1,
            endDate: input.recurrence.endDate ? new Date(input.recurrence.endDate) : null,
            isActive: true,
          },
        });
        recurringTaskId = rec.id;
      }
    }

    const completedAt =
      nextStatus === "COMPLETED"
        ? existing.completedAt ?? new Date()
        : nextStatus !== existing.status
        ? null
        : existing.completedAt;

    await tx.task.update({
      where: { id: taskId },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined
          ? { description: input.description?.trim() || null }
          : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        status: nextStatus,
        deadline: nextDeadline,
        reminderOffsets: nextOffsets,
        recurringTaskId,
        ...(input.customReminderAt !== undefined
          ? { customReminderAt: input.customReminderAt }
          : {}),
        completedAt,
      },
    });

    if (nextStatus === "COMPLETED" || nextStatus === "CANCELLED") {
      await cancelTaskRemindersInTx(tx, taskId, userId);
    } else if (
      deadlineChanged ||
      offsetsChanged ||
      existing.status === "COMPLETED" ||
      existing.status === "CANCELLED"
    ) {
      await syncTaskRemindersInTx({
        tx,
        taskId,
        userId,
        deadlineUtc: nextDeadline,
        offsets: nextOffsets,
        customReminderAt:
          input.customReminderAt !== undefined
            ? input.customReminderAt
            : existing.customReminderAt,
        timezone,
        deliveryHour,
        channels,
      });
    }

    return tx.task.findUniqueOrThrow({
      where: { id: taskId },
      include: {
        category: { select: { id: true, name: true, color: true, icon: true } },
        recurringTask: true,
        reminders: { orderBy: { scheduledAt: "asc" } },
      },
    });
  });

  const immediateIds = updated.reminders
    .filter(
      (r) =>
        r.status === "PENDING" &&
        r.scheduledAt.getTime() <= Date.now() + 60_000
    )
    .map((r) => r.id);

  if (immediateIds.length > 0) {
    try {
      await processDueReminders({
        reminderIds: immediateIds,
        now: new Date(Date.now() + 60_000),
      });
    } catch (err) {
      console.error("[task-service] Immediate reminder dispatch failed:", err);
    }
    const refreshed = await db.task.findUniqueOrThrow({
      where: { id: updated.id },
      include: {
        category: { select: { id: true, name: true, color: true, icon: true } },
        recurringTask: true,
        reminders: { orderBy: { scheduledAt: "asc" } },
      },
    });
    return serializeTaskForClient(refreshed, timezone);
  }

  return serializeTaskForClient(updated, timezone);
}

/**
 * Mark a task as completed (or restore it to TODO when `completed === false`).
 * Cancels pending reminders on completion, and automatically generates the next occurrence
 * if the task belongs to an active RecurringTask!
 */
export async function toggleUserTaskCompletion(
  userId: string,
  taskId: string,
  completed = true
) {
  const existing = await db.task.findFirst({
    where: { id: taskId, userId },
    include: { recurringTask: true },
  });

  if (!existing) {
    throw new AppError("Tugas tidak ditemukan.", 404, "TASK_NOT_FOUND");
  }

  const { channels, timezone, deliveryHour } = await resolveActiveChannelsForUser(userId);
  const nextStatus: TaskStatus = completed ? "COMPLETED" : "TODO";

  const result = await db.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: taskId },
      data: {
        status: nextStatus,
        completedAt: completed ? new Date() : null,
      },
    });

    if (completed) {
      await cancelTaskRemindersInTx(tx, taskId, userId);

      // Generate next recurring task occurrence if applicable and not already generated
      if (
        existing.recurringTask &&
        existing.recurringTask.isActive &&
        existing.status !== "COMPLETED"
      ) {
        const nextDeadline = computeNextRecurringDeadline(
          existing.deadline,
          existing.recurringTask.pattern,
          existing.recurringTask.interval
        );

        const withinEndDate =
          !existing.recurringTask.endDate || nextDeadline <= existing.recurringTask.endDate;

        if (withinEndDate) {
          const nextTask = await tx.task.create({
            data: {
              userId,
              categoryId: existing.categoryId,
              recurringTaskId: existing.recurringTaskId,
              title: existing.title,
              description: existing.description,
              priority: existing.priority,
              status: "TODO",
              deadline: nextDeadline,
              hasSpecificTime: existing.hasSpecificTime,
              reminderOffsets: existing.reminderOffsets,
              source: existing.source,
            },
          });

          await tx.recurringTask.update({
            where: { id: existing.recurringTask.id },
            data: { lastGeneratedAt: new Date() },
          });

          await syncTaskRemindersInTx({
            tx,
            taskId: nextTask.id,
            userId,
            deadlineUtc: nextDeadline,
            offsets: existing.reminderOffsets,
            timezone,
            deliveryHour,
            channels,
          });
        }
      }
    } else {
      await syncTaskRemindersInTx({
        tx,
        taskId,
        userId,
        deadlineUtc: existing.deadline,
        offsets: existing.reminderOffsets,
        customReminderAt: existing.customReminderAt,
        timezone,
        deliveryHour,
        channels,
      });
    }

    return tx.task.findUniqueOrThrow({
      where: { id: taskId },
      include: {
        category: { select: { id: true, name: true, color: true, icon: true } },
        recurringTask: true,
        reminders: { orderBy: { scheduledAt: "asc" } },
      },
    });
  });

  return serializeTaskForClient(result, timezone);
}

export async function duplicateUserTask(userId: string, taskId: string) {
  const existing = await db.task.findFirst({
    where: { id: taskId, userId },
  });

  if (!existing) {
    throw new AppError("Tugas tidak ditemukan.", 404, "TASK_NOT_FOUND");
  }

  return createUserTask(userId, {
    title: `${existing.title} (Salinan)`,
    description: existing.description,
    categoryId: existing.categoryId,
    priority: existing.priority,
    status: "TODO",
    deadlineUtc: existing.deadline > new Date() ? existing.deadline : addDays(new Date(), 2),
    reminderOffsets: existing.reminderOffsets,
    source: "WEBSITE",
  });
}

export async function deleteUserTask(userId: string, taskId: string) {
  const existing = await db.task.findFirst({
    where: { id: taskId, userId },
  });

  if (!existing) {
    throw new AppError("Tugas tidak ditemukan.", 404, "TASK_NOT_FOUND");
  }

  await db.task.delete({ where: { id: taskId } });
  return { deleted: true, id: taskId };
}
