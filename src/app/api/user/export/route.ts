import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiException } from "@/lib/api-response";
import { exportUserPersonalData } from "@/server/services/user-service";
import { getClientIp } from "@/lib/rate-limit";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const payload = await exportUserPersonalData(user.id, getClientIp(req));
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="ingatin-personal-data.json"',
      },
    });
  } catch (err) {
    return handleApiException(err);
  }
}
