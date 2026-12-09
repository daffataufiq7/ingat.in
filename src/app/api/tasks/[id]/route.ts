import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { updateTaskSchema } from "@/lib/validations";
import {
  deleteUserTask,
  getUserTaskById,
  updateUserTask,
} from "@/server/services/task-service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const task = await getUserTaskById(user.id, id, user.timezone);
    return apiSuccess(task);
  } catch (err) {
    return handleApiException(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateTaskSchema.parse(body);

    const updated = await updateUserTask(user.id, id, {
      title: parsed.title,
      description: parsed.description,
      categoryId: parsed.categoryId,
      priority: parsed.priority,
      status: parsed.status,
      deadlineDate: parsed.deadlineDate,
      deadlineTime: parsed.deadlineTime,
      deadlineUtc: parsed.deadlineIso ? new Date(parsed.deadlineIso) : undefined,
      reminderOffsets: parsed.reminderOffsets,
      customReminderAt:
        parsed.customReminderAt !== undefined
          ? parsed.customReminderAt
            ? new Date(parsed.customReminderAt)
            : null
          : undefined,
      recurrence: parsed.recurrence,
    });

    return apiSuccess(updated);
  } catch (err) {
    return handleApiException(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const result = await deleteUserTask(user.id, id);
    return apiSuccess(result);
  } catch (err) {
    return handleApiException(err);
  }
}
