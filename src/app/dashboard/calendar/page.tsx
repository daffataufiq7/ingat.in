import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { formatDateInputInTz } from "@/lib/timezone";
import { listUserCategories } from "@/server/services/category-service";
import { listUserReminders } from "@/server/services/reminder-service";
import { listUserTasks } from "@/server/services/task-service";
import { SmartCalendarClient } from "@/components/calendar/smart-calendar-client";

export const metadata: Metadata = {
  title: "Kalender Pintar",
};

export default async function CalendarPage() {
  const user = await requireUser();
  const [tasksResult, categories, reminders] = await Promise.all([
    listUserTasks(user.id, { pageSize: 100, timezone: user.timezone }),
    listUserCategories(user.id),
    listUserReminders(user.id, { status: "PENDING", limit: 10 }),
  ]);

  const todayDateLocal = formatDateInputInTz(new Date(), user.timezone);

  return (
    <SmartCalendarClient
      timezone={user.timezone}
      todayDateLocal={todayDateLocal}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
      }))}
      tasks={tasksResult.items.map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description,
        categoryId: t.categoryId,
        category: t.category,
        priority: t.priority,
        status: t.status,
        deadline: t.deadline.toISOString(),
        deadlineDateLocal: t.deadlineDateLocal,
        deadlineTimeLocal: t.deadlineTimeLocal,
        reminderOffsets: t.reminderOffsets,
        urgency: t.urgency,
      }))}
      reminders={reminders.map((r) => ({
        id: r.id,
        offsetType: r.offsetType,
        channel: r.channel,
        scheduledAt: r.scheduledAt.toISOString(),
        taskTitle: r.task.title,
      }))}
    />
  );
}
