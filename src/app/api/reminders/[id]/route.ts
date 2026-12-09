import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { updateReminderSchema } from "@/lib/validations";
import {
  deleteManualReminder,
  updateManualReminder,
} from "@/server/services/reminder-service";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateReminderSchema.parse(body);
    const updated = await updateManualReminder(user.id, id, parsed);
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
    const deleted = await deleteManualReminder(user.id, id);
    return apiSuccess(deleted);
  } catch (err) {
    return handleApiException(err);
  }
}
