import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { listUserNotifications } from "@/server/services/notification-service";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const data = await listUserNotifications(user.id, {
      unreadOnly: searchParams.get("unreadOnly") === "true",
      type: searchParams.get("type") || undefined,
    });
    return apiSuccess(data);
  } catch (err) {
    return handleApiException(err);
  }
}
