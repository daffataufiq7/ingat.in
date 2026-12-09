import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { markAllNotificationsRead } from "@/server/services/notification-service";

export async function POST() {
  try {
    const user = await requireUser();
    const result = await markAllNotificationsRead(user.id);
    return apiSuccess(result);
  } catch (err) {
    return handleApiException(err);
  }
}
