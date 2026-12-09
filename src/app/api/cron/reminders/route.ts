import crypto from "node:crypto";
import { apiError, apiSuccess, handleApiException } from "@/lib/api-response";
import { processDueReminders } from "@/server/services/reminder-processor";

function verifyCronSecret(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.trim() === "") {
    return false;
  }

  const expected = `Bearer ${secret}`;
  if (!authHeader || authHeader.length !== expected.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(authHeader, "utf8"),
    Buffer.from(expected, "utf8")
  );
}

/**
 * GET /api/cron/reminders
 * Triggered daily by Vercel Cron (`0 1 * * *` UTC -> 08:00 WIB) or external scheduler.
 * Protected by CRON_SECRET Bearer token.
 */
export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    if (!verifyCronSecret(authHeader)) {
      return apiError(
        "Akses ditolak. Token CRON_SECRET tidak valid atau tidak disertakan.",
        401,
        "UNAUTHORIZED_CRON"
      );
    }

    const summary = await processDueReminders();
    return apiSuccess(summary);
  } catch (err) {
    return handleApiException(err);
  }
}
