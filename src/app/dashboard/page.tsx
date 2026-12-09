import type { Metadata } from "next";
import { addDays, startOfWeek } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { id as idLocale } from "date-fns/locale";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { listUserCategories } from "@/server/services/category-service";
import { getDashboardOverviewData } from "@/server/services/stats-service";
import { DashboardOverviewClient } from "@/components/dashboard/dashboard-overview-client";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardHomePage() {
  const user = await requireUser();
  const [overview, categories] = await Promise.all([
    getDashboardOverviewData(user.id, user.timezone),
    listUserCategories(user.id),
  ]);

  const now = new Date();
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const weekEnd = addDays(weekStart, 7);

  const weekTasks = await db.task.findMany({
    where: {
      userId: user.id,
      deadline: { gte: weekStart, lt: weekEnd },
      status: { not: "CANCELLED" },
    },
    select: { deadline: true },
  });

  const todayKey = formatInTimeZone(now, overview.timezone, "yyyy-MM-dd");
  const countByDate = new Map<string, number>();
  for (const t of weekTasks) {
    const key = formatInTimeZone(t.deadline, overview.timezone, "yyyy-MM-dd");
    countByDate.set(key, (countByDate.get(key) || 0) + 1);
  }

  const weekDays = Array.from({ length: 7 }).map((_, idx) => {
    const d = addDays(weekStart, idx);
    const dateKey = formatInTimeZone(d, overview.timezone, "yyyy-MM-dd");
    return {
      dateKey,
      dayShort: formatInTimeZone(d, overview.timezone, "EEE", { locale: idLocale }),
      dayNum: formatInTimeZone(d, overview.timezone, "d"),
      isToday: dateKey === todayKey,
      taskCount: countByDate.get(dateKey) || 0,
    };
  });

  return (
    <DashboardOverviewClient
      firstName={user.name.split(" ")[0] || user.name}
      timezone={overview.timezone}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
      }))}
      summary={overview.summary}
      upcomingTasks={overview.upcomingTasks.map((t) => ({
        id: t.id,
        title: t.title,
        deadline: t.deadline.toISOString(),
        status: t.status,
        priority: t.priority,
        source: t.source,
        category: t.category,
        urgency: t.urgency,
      }))}
      todayTasks={overview.todayTasks.map((t) => ({
        id: t.id,
        title: t.title,
        deadline: t.deadline.toISOString(),
        status: t.status,
        priority: t.priority,
        source: t.source,
        category: t.category,
        urgency: t.urgency,
      }))}
      upcomingReminders={overview.upcomingReminders.map((r) => ({
        id: r.id,
        channel: r.channel,
        offsetType: r.offsetType,
        scheduledAt: r.scheduledAt.toISOString(),
        task: { id: r.task.id, title: r.task.title },
      }))}
      recentActivities={overview.recentActivities.map((a) => ({
        id: a.id,
        title: a.title,
        status: a.status,
        source: a.source,
        updatedAt: a.updatedAt.toISOString(),
      }))}
      whatsapp={{
        connected: overview.whatsapp.connected,
        phoneMasked: overview.whatsapp.phoneMasked,
        isSimulationMode: overview.capabilities.isSimulationMode,
      }}
      weekDays={weekDays}
    />
  );
}
