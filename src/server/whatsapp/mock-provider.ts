import crypto from "node:crypto";
import { db } from "@/lib/db";
import { maskPhoneNumber, normalizePhoneNumber } from "@/lib/utils";
import {
  formatReminderWhatsAppText,
  type SendReminderParams,
  type SendTextParams,
  type WhatsAppProvider,
  type WhatsAppSendResult,
} from "@/server/whatsapp/types";

export class MockWhatsAppProvider implements WhatsAppProvider {
  readonly mode = "mock" as const;

  async sendTextMessage(params: SendTextParams): Promise<WhatsAppSendResult> {
    const cleanPhone = normalizePhoneNumber(params.to);
    const externalMessageId = `mock_${crypto.randomUUID()}`;
    const summary = params.body.slice(0, 500);

    await db.messageLog.create({
      data: {
        userId: params.userId ?? null,
        phoneMasked: maskPhoneNumber(cleanPhone),
        direction: "OUTBOUND",
        provider: "mock",
        externalMessageId,
        messageType: "text",
        detectedIntent: params.detectedIntent ?? "BOT_REPLY",
        sanitizedSummary: summary,
        deliveryStatus: "DELIVERED",
      },
    });

    if (params.userId) {
      await db.whatsAppConnection.updateMany({
        where: { userId: params.userId },
        data: { lastOutboundAt: new Date() },
      });
    }

    return {
      success: true,
      provider: "mock",
      externalMessageId,
      deliveryStatus: "DELIVERED",
      renderedPreview: params.body,
    };
  }

  async sendReminderMessage(
    params: SendReminderParams
  ): Promise<WhatsAppSendResult> {
    const rendered = formatReminderWhatsAppText(params);
    const cleanPhone = normalizePhoneNumber(params.to);
    const externalMessageId = `mock_rem_${crypto.randomUUID()}`;

    await db.messageLog.create({
      data: {
        userId: params.userId ?? null,
        phoneMasked: maskPhoneNumber(cleanPhone),
        direction: "OUTBOUND",
        provider: "mock",
        externalMessageId,
        messageType: "template",
        detectedIntent: "TASK_REMINDER",
        sanitizedSummary: rendered.slice(0, 500),
        deliveryStatus: "DELIVERED",
      },
    });

    if (params.userId) {
      await db.whatsAppConnection.updateMany({
        where: { userId: params.userId },
        data: { lastOutboundAt: new Date() },
      });
    }

    return {
      success: true,
      provider: "mock",
      externalMessageId,
      deliveryStatus: "DELIVERED",
      renderedPreview: rendered,
    };
  }
}
