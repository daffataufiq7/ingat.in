import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { disconnectUserWhatsApp } from "@/server/whatsapp/linking-service";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const result = await disconnectUserWhatsApp(user.id, getClientIp(req));
    return apiSuccess(result);
  } catch (err) {
    return handleApiException(err);
  }
}
