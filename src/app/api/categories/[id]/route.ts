import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { categorySchema } from "@/lib/validations";
import {
  deleteUserCategory,
  updateUserCategory,
} from "@/server/services/category-service";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = categorySchema.partial().parse(body);
    const updated = await updateUserCategory(user.id, id, parsed);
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
    const deleted = await deleteUserCategory(user.id, id);
    return apiSuccess(deleted);
  } catch (err) {
    return handleApiException(err);
  }
}
