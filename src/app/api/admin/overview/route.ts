import { requireAdmin } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { getAdminDashboardMetrics } from "@/server/services/admin-service";

export async function GET() {
  try {
    await requireAdmin();
    const data = await getAdminDashboardMetrics();
    return apiSuccess(data);
  } catch (err) {
    return handleApiException(err);
  }
}
