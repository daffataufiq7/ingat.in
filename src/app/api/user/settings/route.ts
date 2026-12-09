import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { updateSettingsSchema } from "@/lib/validations";
import {
  getUserProfileAndSettings,
  updateUserSettings,
} from "@/server/services/user-service";
import { getClientIp } from "@/lib/rate-limit";

export async function GET() {
  try {
    const user = await requireUser();
    const data = await getUserProfileAndSettings(user.id);
    return apiSuccess(data.settings);
  } catch (err) {
    return handleApiException(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = updateSettingsSchema.parse(body);
    const updated = await updateUserSettings(user.id, parsed, getClientIp(req));
    return apiSuccess(updated);
  } catch (err) {
    return handleApiException(err);
  }
}
