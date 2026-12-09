import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { toggleUserTaskCompletion } from "@/server/services/task-service";

const completeBodySchema = z
  .object({
    completed: z.boolean().optional().default(true),
  })
  .optional();

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    let completed = true;
    try {
      const raw = await req.json();
      const parsed = completeBodySchema.parse(raw);
      if (parsed && typeof parsed.completed === "boolean") {
        completed = parsed.completed;
      }
    } catch {
      completed = true;
    }

    const updated = await toggleUserTaskCompletion(user.id, id, completed);
    return apiSuccess(updated);
  } catch (err) {
    return handleApiException(err);
  }
}
