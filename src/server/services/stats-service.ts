import { subDays, startOfDay, endOfDay } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { id as idLocale } from "date-fns/locale";
import { db } from "@/lib/db";
import { getLocalTodayUtcRange, sanitizeTimezone } from "@/lib/timezone";
import { serializeTaskForClient } from "@/server/services/task-service";
import { maskPhoneNumber } from "@/lib/utils";
import { getPublicSystemCapabilities } from "@/lib/env";

export async function getDashboardOverviewData(userId: string, timezone?: string | null) {
  const tz = sanitizeTimezone(timezone);
  const now = new Date();
  const { startUtc, endUtc } = getLocalTodayUtcRange(tz, now);
  const threeDaysAhead = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  const [
    totalTasks,
    pendingCount,
    completedCount,
    overdueCount,
    nearestDeadlineCount,
    upcomingTasksRaw,
    todayTasksRaw,
    upcomingReminders,
    waConnection,
    unreadNotifications,
    recentTasksRaw,
  ] = await Promise.all([
    db.task.count({ where: { userId } }),
    db.task.count({
      where: { userId, status: { in: ["TODO", "IN_PROGRESS"] } },
    }),
    db.task.count({ where: { userId, status: "COMPLETED" } }),
    db.task.count({
      where: {
        userId,
        status: { in: ["TODO", "IN_PROGRESS"] },
        deadline: { lt: now },
      },
    }),
    db.task.count({
      where: {
        userId,
        status: { in: ["TODO", "IN_PROGRESS"] },
        deadline: { gte: now, lte: threeDaysAhead },
      },
    }),
    db.task.findMany({
      where: {
        userId,
        status: { in: ["TODO", "IN_PROGRESS"] },
      },
      include: {
        category: { select: { id: true, name: true, color: true, icon: true } },
      },
      orderBy: { deadline: "asc" },
      take: 6,
    }),
    db.task.findMany({
      where: {
        userId,
        deadline: { gte: startUtc, lte: endUtc },
      },
      include: {
        category: { select: { id: true, name: true, color: true, icon: true } },
      },
      orderBy: { deadline: "asc" },
      take: 6,
    }),
    db.reminder.findMany({
      where: {
        userId,
        status: "PENDING",
        scheduledAt: { gte: now },
      },
      include: {
        task: { select: { id: true, title: true, deadline: true } },
      },
      orderBy: { scheduledAt: "asc" },
      take: 5,
    }),
    db.whatsAppConnection.findUnique({ where: { userId } }),
    db.notification.count({ where: { userId, isRead: false } }),
    db.task.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: {
        id: true,
        title: true,
        status: true,
        source: true,
        updatedAt: true,
        createdAt: true,
      },
    }),
  ]);

  const completionRate =
    totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  return {
    summary: {
      totalTasks,
      pendingTasks: pendingCount,
      nearestDeadlines: nearestDeadlineCount,
      completedTasks: completedCount,
      overdueTasks: overdueCount,
      completionRate,
    },
    upcomingTasks: upcomingTasksRaw.map((t) => serializeTaskForClient(t, tz)),
    todayTasks: todayTasksRaw.map((t) => serializeTaskForClient(t, tz)),
    upcomingReminders,
    recentActivities: recentTasksRaw,
    unreadNotifications,
    whatsapp: waConnection
      ? {
          connected: waConnection.status === "CONNECTED",
          status: waConnection.status,
          phoneMasked: maskPhoneNumber(waConnection.phoneNumber),
          remindersEnabled: waConnection.remindersEnabled,
        }
      : {
          connected: false,
          status: "DISCONNECTED" as const,
          phoneMasked: null,
          remindersEnabled: false,
        },
    capabilities: getPublicSystemCapabilities(),
    timezone: tz,
  };
}

export async function getProductivityStatistics(
  userId: string,
  params: {
    range?: "7d" | "30d" | "90d" | "custom";
    from?: string;
    to?: string;
    timezone?: string;
  } = {}
) {
  const tz = sanitizeTimezone(params.timezone);
  const now = new Date();

  let startDate: Date;
  let endDate: Date = endOfDay(now);

  if (params.range === "custom" && params.from && params.to) {
    startDate = startOfDay(new Date(params.from));
    endDate = endOfDay(new Date(params.to));
  } else if (params.range === "7d") {
    startDate = startOfDay(subDays(now, 6));
  } else if (params.range === "90d") {
    startDate = startOfDay(subDays(now, 89));
  } else {
    startDate = startOfDay(subDays(now, 29));
  }

  const tasks = await db.task.findMany({
    where: {
      userId,
      OR: [
        { createdAt: { gte: startDate, lte: endDate } },
        { deadline: { gte: startDate, lte: endDate } },
        { completedAt: { gte: startDate, lte: endDate } },
      ],
    },
    include: {
      category: { select: { id: true, name: true, color: true } },
    },
  });

  const allTotal = await db.task.count({ where: { userId } });
  const totalInRange = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "COMPLETED");
  const pendingTasks = tasks.filter(
    (t) => t.status === "TODO" || t.status === "IN_PROGRESS"
  );
  const overdueTasks = pendingTasks.filter((t) => t.deadline < now);

  const onTimeCompleted = completedTasks.filter(
    (t) => t.completedAt && t.completedAt <= t.deadline
  );

  const completionRate =
    totalInRange > 0 ? Math.round((completedTasks.length / totalInRange) * 100) : 0;
  const onTimeRate =
    completedTasks.length > 0
      ? Math.round((onTimeCompleted.length / completedTasks.length) * 100)
      : 0;

  // Daily / Weekly activity timeline buckets
  const spanDays = Math.max(
    1,
    Math.min(
      92,
      Math.ceil((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000))
    )
  );

  const activityMap = new Map<
    string,
    { label: string; created: number; completed: number }
  >();

  for (let i = 0; i < spanDays; i++) {
    const day = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
    const key = formatInTimeZone(day, tz, "yyyy-MM-dd");
    const label = formatInTimeZone(day, tz, spanDays <= 14 ? "EEE, d MMM" : "d MMM", {
      locale: idLocale,
    });
    activityMap.set(key, { label, created: 0, completed: 0 });
  }

  for (const t of tasks) {
    const createdKey = formatInTimeZone(t.createdAt, tz, "yyyy-MM-dd");
    if (activityMap.has(createdKey)) {
      activityMap.get(createdKey)!.created += 1;
    }
    if (t.completedAt) {
      const completedKey = formatInTimeZone(t.completedAt, tz, "yyyy-MM-dd");
      if (activityMap.has(completedKey)) {
        activityMap.get(completedKey)!.completed += 1;
      }
    }
  }

  // Monthly activity buckets (last 6 months)
  const monthlyMap = new Map<
    string,
    { month: string; created: number; completed: number }
  >();
  for (let m = 5; m >= 0; m--) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const key = formatInTimeZone(d, tz, "yyyy-MM");
    const label = formatInTimeZone(d, tz, "MMM yyyy", { locale: idLocale });
    monthlyMap.set(key, { month: label, created: 0, completed: 0 });
  }

  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const sixMonthTasks = await db.task.findMany({
    where: {
      userId,
      createdAt: { gte: sixMonthsAgo },
    },
    select: { createdAt: true, completedAt: true },
  });

  for (const t of sixMonthTasks) {
    const cKey = formatInTimeZone(t.createdAt, tz, "yyyy-MM");
    if (monthlyMap.has(cKey)) monthlyMap.get(cKey)!.created += 1;
    if (t.completedAt) {
      const dKey = formatInTimeZone(t.completedAt, tz, "yyyy-MM");
      if (monthlyMap.has(dKey)) monthlyMap.get(dKey)!.completed += 1;
    }
  }

  // Category distribution
  const catCounter = new Map<
    string,
    { name: string; color: string; count: number }
  >();
  for (const t of tasks) {
    const name = t.category?.name || "Tanpa Kategori";
    const color = t.category?.color || "#64748B";
    const prev = catCounter.get(name) || { name, color, count: 0 };
    prev.count += 1;
    catCounter.set(name, prev);
  }

  // Priority distribution
  const priorityDistribution = [
    {
      priority: "URGENT",
      label: "Mendesak",
      count: tasks.filter((t) => t.priority === "URGENT").length,
      fill: "#EF4444",
    },
    {
      priority: "HIGH",
      label: "Tinggi",
      count: tasks.filter((t) => t.priority === "HIGH").length,
      fill: "#F59E0B",
    },
    {
      priority: "MEDIUM",
      label: "Sedang",
      count: tasks.filter((t) => t.priority === "MEDIUM").length,
      fill: "#3B82F6",
    },
    {
      priority: "LOW",
      label: "Rendah",
      count: tasks.filter((t) => t.priority === "LOW").length,
      fill: "#16A34A",
    },
  ];

  // Source distribution (WhatsApp vs Website)
  const whatsappCount = tasks.filter((t) => t.source === "WHATSAPP").length;
  const websiteCount = tasks.filter((t) => t.source === "WEBSITE").length;

  return {
    range: {
      from: startDate.toISOString(),
      to: endDate.toISOString(),
    },
    overview: {
      allTimeTotal: allTotal,
      totalTasks: totalInRange,
      completedTasks: completedTasks.length,
      pendingTasks: pendingTasks.length,
      overdueTasks: overdueTasks.length,
      completionRate,
      onTimeCompletionRate: onTimeRate,
    },
    dailyActivity: Array.from(activityMap.values()),
    monthlyActivity: Array.from(monthlyMap.values()),
    categoryDistribution: Array.from(catCounter.values()).sort(
      (a, b) => b.count - a.count
    ),
    priorityDistribution,
    sourceDistribution: [
      { source: "WhatsApp", count: whatsappCount, fill: "#16A34A" },
      { source: "Website", count: websiteCount, fill: "#3B82F6" },
    ],
  };
}
