import { requireUser } from "@/lib/auth";
import { apiError, apiSuccess, handleApiException } from "@/lib/api-response";
import { whatsappPreferencesSchema } from "@/lib/validations";
import { getWhatsAppIntegrationStatus } from "@/server/whatsapp/linking-service";
import { db } from "@/lib/db";
import { getClientIp } from "@/lib/rate-limit";

export async function GET() {
  try {
    const user = await requireUser();
    const status = await getWhatsAppIntegrationStatus(user.id);
    return apiSuccess(status);
  } catch (err) {
    return handleApiException(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = whatsappPreferencesSchema.parse(body);

    const existing = await db.whatsAppConnection.findUnique({
      where: { userId: user.id },
    });

    if (!existing || existing.status !== "CONNECTED") {
      return apiError(
        "Belum ada nomor WhatsApp yang terhubung.",
        400,
        "NOT_CONNECTED"
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const conn = await tx.whatsAppConnection.update({
        where: { userId: user.id },
        data: {
          ...(parsed.remindersEnabled !== undefined
            ? { remindersEnabled: parsed.remindersEnabled }
            : {}),
          ...(parsed.commandRepliesEnabled !== undefined
            ? { commandRepliesEnabled: parsed.commandRepliesEnabled }
            : {}),
        },
      });

      if (parsed.remindersEnabled !== undefined) {
        await tx.userSettings.updateMany({
          where: { userId: user.id },
          data: { whatsappNotifications: parsed.remindersEnabled },
        });
        await tx.notificationConsent.create({
          data: {
            userId: user.id,
            channel: "WHATSAPP",
            consented: parsed.remindersEnabled,
            consentSource: "WHATSAPP_PAGE_TOGGLE",
            ipAddress: getClientIp(req),
          },
        });
      }

      return conn;
    });

    return apiSuccess({
      remindersEnabled: updated.remindersEnabled,
      commandRepliesEnabled: updated.commandRepliesEnabled,
    });
  } catch (err) {
    return handleApiException(err);
  }
}
