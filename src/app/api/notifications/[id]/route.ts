import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import {
  deleteUserNotification,
  markNotificationRead,
} from "@/server/services/notification-service";

const patchBody = z
  .object({
    isRead: z.boolean().optional().default(true),
  })
  .optional();

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    let isRead = true;
    try {
      const raw = await req.json();
      const parsed = patchBody.parse(raw);
      if (parsed && typeof parsed.isRead === "boolean") {
        isRead = parsed.isRead;
      }
    } catch {
      isRead = true;
    }
    const updated = await markNotificationRead(user.id, id, isRead);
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
    const deleted = await deleteUserNotification(user.id, id);
    return apiSuccess(deleted);
  } catch (err) {
    return handleApiException(err);
  }
}
