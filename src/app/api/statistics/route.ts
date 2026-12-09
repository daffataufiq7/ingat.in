import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { getProductivityStatistics } from "@/server/services/stats-service";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const range = (searchParams.get("range") || "30d") as
      | "7d"
      | "30d"
      | "90d"
      | "custom";

    const stats = await getProductivityStatistics(user.id, {
      range,
      from: searchParams.get("from") || undefined,
      to: searchParams.get("to") || undefined,
      timezone: user.timezone,
    });

    return apiSuccess(stats);
  } catch (err) {
    return handleApiException(err);
  }
}
