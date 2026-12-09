import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/validations";
import { registerUser } from "@/server/services/user-service";
import { apiError, apiSuccess, handleApiException } from "@/lib/api-response";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit({
      key: `auth:register:${ip}`,
      limit: 8,
      windowSeconds: 600,
    });

    if (!rl.allowed) {
      return apiError(
        "Terlalu banyak percobaan pendaftaran. Silakan tunggu beberapa menit.",
        429,
        "RATE_LIMITED"
      );
    }

    const body = await req.json();
    const parsed = registerSchema.parse(body);

    const user = await registerUser({
      ...parsed,
      ipAddress: ip,
    });

    return apiSuccess(user, 201);
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_JSON", message: "Format JSON tidak valid." } },
        { status: 400 }
      );
    }
    return handleApiException(err);
  }
}
