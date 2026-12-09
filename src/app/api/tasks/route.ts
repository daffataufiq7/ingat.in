import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { createTaskSchema } from "@/lib/validations";
import { createUserTask, listUserTasks } from "@/server/services/task-service";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);

    const result = await listUserTasks(user.id, {
      search: searchParams.get("search") || undefined,
      status: searchParams.get("status") || undefined,
      priority: searchParams.get("priority") || undefined,
      categoryId: searchParams.get("categoryId") || undefined,
      deadlineFilter:
        (searchParams.get("deadlineFilter") as
          | "all"
          | "today"
          | "upcoming"
          | "overdue"
          | "week"
          | null) || undefined,
      from: searchParams.get("from") || undefined,
      to: searchParams.get("to") || undefined,
      sortBy:
        (searchParams.get("sortBy") as
          | "deadline_asc"
          | "deadline_desc"
          | "priority_desc"
          | "created_desc"
          | null) || undefined,
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 25),
      timezone: user.timezone,
    });

    return apiSuccess(result.items, 200, { pagination: result.pagination });
  } catch (err) {
    return handleApiException(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = createTaskSchema.parse(body);

    const created = await createUserTask(user.id, {
      title: parsed.title,
      description: parsed.description,
      categoryId: parsed.categoryId,
      priority: parsed.priority,
      status: parsed.status,
      deadlineDate: parsed.deadlineDate,
      deadlineTime: parsed.deadlineTime,
      reminderOffsets: parsed.reminderOffsets,
      customReminderAt: parsed.customReminderAt
        ? new Date(parsed.customReminderAt)
        : null,
      source: "WEBSITE",
      recurrence: parsed.recurrence ?? null,
    });

    return apiSuccess(created, 201);
  } catch (err) {
    return handleApiException(err);
  }
}
