import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { changePasswordSchema } from "@/lib/validations";
import { changeUserPassword } from "@/server/services/user-service";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = changePasswordSchema.parse(body);
    const result = await changeUserPassword(
      user.id,
      parsed.currentPassword,
      parsed.newPassword,
      getClientIp(req)
    );
    return apiSuccess(result);
  } catch (err) {
    return handleApiException(err);
  }
}
