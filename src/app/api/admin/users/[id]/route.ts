import { requireAdmin } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { adminUpdateUserSchema } from "@/lib/validations";
import { adminUpdateUserAccount } from "@/server/services/admin-service";
import { getClientIp } from "@/lib/rate-limit";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = adminUpdateUserSchema.parse(body);

    const updated = await adminUpdateUserAccount({
      adminUserId: admin.id,
      targetUserId: id,
      role: parsed.role,
      isActive: parsed.isActive,
      ipAddress: getClientIp(req),
    });

    return apiSuccess(updated);
  } catch (err) {
    return handleApiException(err);
  }
}
