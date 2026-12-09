import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { duplicateUserTask } from "@/server/services/task-service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const duplicated = await duplicateUserTask(user.id, id);
    return apiSuccess(duplicated, 201);
  } catch (err) {
    return handleApiException(err);
  }
}
