import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { deleteAccountSchema, updateProfileSchema } from "@/lib/validations";
import {
  deleteUserAccount,
  getUserProfileAndSettings,
  updateUserProfile,
} from "@/server/services/user-service";
import { getClientIp } from "@/lib/rate-limit";

export async function GET() {
  try {
    const user = await requireUser();
    const data = await getUserProfileAndSettings(user.id);
    return apiSuccess(data);
  } catch (err) {
    return handleApiException(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = updateProfileSchema.parse(body);
    const updated = await updateUserProfile(user.id, parsed);
    return apiSuccess(updated);
  } catch (err) {
    return handleApiException(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    deleteAccountSchema.parse(body);
    const result = await deleteUserAccount(user.id, getClientIp(req));
    return apiSuccess(result);
  } catch (err) {
    return handleApiException(err);
  }
}
