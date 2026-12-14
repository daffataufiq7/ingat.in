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

export class MetaWhatsAppProvider implements WhatsAppProvider {
  readonly mode = "meta" as const;

  private get credentials() {
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || "";
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || "";
    const templateName =
      process.env.WHATSAPP_REMINDER_TEMPLATE_NAME || "ingatin_task_reminder";
    const templateLanguage = process.env.WHATSAPP_TEMPLATE_LANGUAGE || "id";

    return { accessToken, phoneNumberId, templateName, templateLanguage };
  }

  async sendTextMessage(params: SendTextParams): Promise<WhatsAppSendResult> {
    const { accessToken, phoneNumberId } = this.credentials;
    const cleanPhone = normalizePhoneNumber(params.to);

    if (!accessToken || !phoneNumberId) {
      return {
        success: false,
        provider: "meta",
        externalMessageId: null,
        deliveryStatus: "FAILED",
        renderedPreview: params.body,
        errorMessage: "Kredensial Meta WhatsApp Cloud API belum dikonfigurasi.",
      };
    }

    try {
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: cleanPhone,
            type: "text",
            text: {
              preview_url: false,
              body: params.body,
            },
          }),
        }
      );

      const payload = await response.json();
      if (!response.ok) {
        const errMsg =
          payload?.error?.message || `Meta API HTTP ${response.status}`;
        await db.messageLog.create({
          data: {
            userId: params.userId ?? null,
            phoneMasked: maskPhoneNumber(cleanPhone),
            direction: "OUTBOUND",
            provider: "meta",
            messageType: "text",
            detectedIntent: params.detectedIntent ?? "BOT_REPLY",
            sanitizedSummary: params.body.slice(0, 240),
            deliveryStatus: "FAILED",
            errorMessage: errMsg,
          },
        });
        return {
          success: false,
          provider: "meta",
          externalMessageId: null,
          deliveryStatus: "FAILED",
          renderedPreview: params.body,
          errorMessage: errMsg,
        };
      }

      const extId: string | null = payload?.messages?.[0]?.id ?? null;

      await db.messageLog.create({
        data: {
          userId: params.userId ?? null,
          phoneMasked: maskPhoneNumber(cleanPhone),
          direction: "OUTBOUND",
          provider: "meta",
          externalMessageId: extId,
          messageType: "text",
          detectedIntent: params.detectedIntent ?? "BOT_REPLY",
          sanitizedSummary: params.body.slice(0, 240),
          deliveryStatus: "SENT",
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
        provider: "meta",
        externalMessageId: extId,
        deliveryStatus: "SENT",
        renderedPreview: params.body,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error";
      return {
        success: false,
        provider: "meta",
        externalMessageId: null,
        deliveryStatus: "FAILED",
        renderedPreview: params.body,
        errorMessage: msg,
      };
    }
  }

  /**
   * Sends business-initiated reminder using an approved Meta WhatsApp Message Template
   * in compliance with Meta WhatsApp Business Messaging Policy.
   */
  async sendReminderMessage(
    params: SendReminderParams
  ): Promise<WhatsAppSendResult> {
    const { accessToken, phoneNumberId, templateName, templateLanguage } =
      this.credentials;
    const cleanPhone = normalizePhoneNumber(params.to);
    const rendered = formatReminderWhatsAppText(params);

    if (!accessToken || !phoneNumberId) {
      return {
        success: false,
        provider: "meta",
        externalMessageId: null,
        deliveryStatus: "FAILED",
        renderedPreview: rendered,
        errorMessage: "Kredensial Meta WhatsApp Cloud API belum tersedia.",
      };
    }

    try {
      const firstName = params.userName.split(" ")[0] || params.userName;
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: cleanPhone,
            type: "template",
            template: {
              name: templateName,
              language: { code: templateLanguage },
              components: [
                {
                  type: "body",
                  parameters: [
                    { type: "text", text: firstName },
                    { type: "text", text: params.taskTitle },
                    { type: "text", text: params.deadlineFormatted },
                    { type: "text", text: params.remainingLabel },
                  ],
                },
              ],
            },
          }),
        }
      );

      const payload = await response.json();
      if (!response.ok) {
        const errCode = payload?.error?.code;
        const errMsg =
          payload?.error?.message || `Meta Template HTTP ${response.status}`;

        // Within Meta's official 24-hour customer service window, free-form text messages
        // are permitted if the custom utility template has not been created/approved yet.
        if (
          params.within24hWindow &&
          (errCode === 132001 || errCode === 132012 || errCode === 132000)
        ) {
          return this.sendTextMessage({
            to: cleanPhone,
            body: rendered,
            userId: params.userId,
            detectedIntent: "TASK_REMINDER_24H_WINDOW",
          });
        }

        const friendlyError =
          errCode === 132001
            ? `(#132001) Template '${templateName}' (${templateLanguage}) belum dibuat/disetujui di Meta WhatsApp Manager.`
            : errMsg;

        await db.messageLog.create({
          data: {
            userId: params.userId ?? null,
            phoneMasked: maskPhoneNumber(cleanPhone),
            direction: "OUTBOUND",
            provider: "meta",
            messageType: "template",
            detectedIntent: "TASK_REMINDER",
            sanitizedSummary: `Template ${templateName}: ${params.offsetLabel}`,
            deliveryStatus: "FAILED",
            errorMessage: friendlyError,
          },
        });
        return {
          success: false,
          provider: "meta",
          externalMessageId: null,
          deliveryStatus: "FAILED",
          renderedPreview: rendered,
          errorMessage: friendlyError,
        };
      }

      const extId: string | null = payload?.messages?.[0]?.id ?? null;

      await db.messageLog.create({
        data: {
          userId: params.userId ?? null,
          phoneMasked: maskPhoneNumber(cleanPhone),
          direction: "OUTBOUND",
          provider: "meta",
          externalMessageId: extId,
          messageType: "template",
          detectedIntent: "TASK_REMINDER",
          sanitizedSummary: `Template ${templateName}: ${params.offsetLabel}`,
          deliveryStatus: "SENT",
        },
      });

      return {
        success: true,
        provider: "meta",
        externalMessageId: extId,
        deliveryStatus: "SENT",
        renderedPreview: rendered,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error";
      return {
        success: false,
        provider: "meta",
        externalMessageId: null,
        deliveryStatus: "FAILED",
        renderedPreview: rendered,
        errorMessage: msg,
      };
    }
  }
}

/**
 * Verify Meta X-Hub-Signature-256 HMAC-SHA256 webhook signature using constant-time comparison.
 */
export function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret?: string
): boolean {
  const secret = appSecret ?? process.env.WHATSAPP_APP_SECRET;
  if (!secret || !signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const actualHex = signatureHeader.slice("sha256=".length);
  if (expectedHex.length !== actualHex.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(expectedHex, "utf8"),
    Buffer.from(actualHex, "utf8")
  );
}
