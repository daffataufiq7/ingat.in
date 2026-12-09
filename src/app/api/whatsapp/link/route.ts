import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { whatsappLinkRequestSchema } from "@/lib/validations";
import { createWhatsAppLinkingCode } from "@/server/whatsapp/linking-service";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = whatsappLinkRequestSchema.parse(body);

    const linkData = await createWhatsAppLinkingCode({
      userId: user.id,
      phoneNumber: parsed.phoneNumber,
      ipAddress: getClientIp(req),
    });

    return apiSuccess(linkData, 201);
  } catch (err) {
    return handleApiException(err);
  }
}
