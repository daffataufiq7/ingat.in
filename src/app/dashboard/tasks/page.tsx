import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listUserCategories } from "@/server/services/category-service";
import { listUserTasks } from "@/server/services/task-service";
import { TasksWorkspace } from "@/components/tasks/tasks-workspace";

export const metadata: Metadata = {
  title: "Semua Tugas",
};

export default async function AllTasksPage() {
  const user = await requireUser();
  const [tasksResult, categories] = await Promise.all([
    listUserTasks(user.id, { pageSize: 100, timezone: user.timezone }),
    listUserCategories(user.id),
  ]);

  return (
    <TasksWorkspace
      heading="Semua Tugas"
      subheading="Kelola, filter, cari, dan pantau seluruh daftar tugasmu dalam tampilan Daftar maupun Kanban."
      timezone={user.timezone}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
      }))}
      initialTasks={tasksResult.items.map((t) => ({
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
        source: t.source,
        createdAt: t.createdAt.toISOString(),
        urgency: t.urgency,
        recurringTask: t.recurringTask,
      }))}
    />
  );
}
