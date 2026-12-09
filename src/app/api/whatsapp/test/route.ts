import crypto from "node:crypto";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { apiError, apiSuccess, handleApiException } from "@/lib/api-response";
import { db } from "@/lib/db";
import { getWhatsAppMode } from "@/lib/env";
import { getWhatsAppProvider } from "@/server/whatsapp";
import { handleInboundWhatsAppMessage } from "@/server/whatsapp/message-handler";

const testActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ping"),
  }),
  z.object({
    action: z.literal("simulate_inbound"),
    message: z.string().trim().min(1).max(1000),
    senderPhone: z.string().trim().min(8).max(20).optional(),
  }),
]);

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = testActionSchema.parse(body);

    if (parsed.action === "ping") {
      const conn = await db.whatsAppConnection.findUnique({
        where: { userId: user.id },
      });

      if (!conn || conn.status !== "CONNECTED") {
        return apiError(
          "Hubungkan nomor WhatsApp terlebih dahulu sebelum mengirim pesan uji.",
          400,
          "WHATSAPP_NOT_CONNECTED"
        );
      }

      const provider = getWhatsAppProvider();
      const res = await provider.sendTextMessage({
        to: conn.phoneNumber,
        userId: user.id,
        detectedIntent: "TEST_PING",
        body: `👋 Halo, ${
          user.name.split(" ")[0]
        }! Ini adalah pesan uji dari *Ingat.in* (${
          provider.mode === "mock" ? "Mode Simulasi Lokal" : "Meta Cloud API"
        }). Integrasi WhatsApp-mu berjalan dengan baik!`,
      });

      if (!res.success) {
        return apiError(
          res.errorMessage || "Pengiriman pesan uji gagal.",
          502,
          "WHATSAPP_SEND_FAILED"
        );
      }

      return apiSuccess(res);
    }

    // action === "simulate_inbound"
    if (getWhatsAppMode() !== "mock") {
      return apiError(
        "Simulator pesan masuk hanya diizinkan pada Mode Simulasi (WHATSAPP_PROVIDER=mock).",
        403,
        "SIMULATION_DISABLED_IN_PROD"
      );
    }

    const conn = await db.whatsAppConnection.findUnique({
      where: { userId: user.id },
    });
    const pendingCode = await db.whatsAppLinkCode.findFirst({
      where: {
        userId: user.id,
        usedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    const senderPhone =
      parsed.senderPhone ||
      (conn?.status === "CONNECTED" ? conn.phoneNumber : null) ||
      pendingCode?.phoneNumber;

    if (!senderPhone) {
      return apiError(
        "Masukkan nomor WhatsApp pada langkah penautan terlebih dahulu sebelum memulai simulasi chat.",
        400,
        "MISSING_SIMULATOR_PHONE"
      );
    }

    const inboundResult = await handleInboundWhatsAppMessage({
      senderPhone,
      text: parsed.message,
      externalMessageId: `sim_in_${crypto.randomUUID()}`,
    });

    return apiSuccess(inboundResult);
  } catch (err) {
    return handleApiException(err);
  }
}
