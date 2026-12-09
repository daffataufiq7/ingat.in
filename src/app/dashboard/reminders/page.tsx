import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWhatsAppMode } from "@/lib/env";
import { listUserReminders } from "@/server/services/reminder-service";
import { RemindersClient } from "@/components/reminders/reminders-client";

export const metadata: Metadata = {
  title: "Pengingat Otomatis",
};

export default async function RemindersPage() {
  const user = await requireUser();
  const [reminders, activeTasks] = await Promise.all([
    listUserReminders(user.id),
    db.task.findMany({
      where: {
        userId: user.id,
        status: { in: ["TODO", "IN_PROGRESS"] },
      },
      select: { id: true, title: true },
      orderBy: { deadline: "asc" },
    }),
  ]);

  return (
    <RemindersClient
      timezone={user.timezone}
      isSimulationMode={getWhatsAppMode() === "mock"}
      activeTasks={activeTasks}
      reminders={reminders.map((r) => ({
        id: r.id,
        taskId: r.taskId,
        channel: r.channel,
        offsetType: r.offsetType,
        scheduledAt: r.scheduledAt.toISOString(),
        status: r.status,
        sentAt: r.sentAt ? r.sentAt.toISOString() : null,
        lastError: r.lastError,
        task: {
          id: r.task.id,
          title: r.task.title,
          deadline: r.task.deadline.toISOString(),
          status: r.task.status,
        },
      }))}
    />
  );
}
