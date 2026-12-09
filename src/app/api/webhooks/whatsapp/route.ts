import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getWhatsAppMode, isMetaWebhookSignatureConfigured } from "@/lib/env";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyMetaWebhookSignature } from "@/server/whatsapp/meta-provider";
import { handleInboundWhatsAppMessage } from "@/server/whatsapp/message-handler";

/**
 * GET /api/webhooks/whatsapp
 * Official Meta WhatsApp Cloud API Webhook Challenge Verification
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedVerifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (
    mode === "subscribe" &&
    expectedVerifyToken &&
    token === expectedVerifyToken &&
    challenge
  ) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json(
    {
      success: false,
      error: {
        code: "WEBHOOK_VERIFICATION_FAILED",
        message: "Token verifikasi webhook Meta tidak cocok.",
      },
    },
    { status: 403 }
  );
}

interface MetaWebhookPayload {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        contacts?: Array<{ wa_id?: string }>;
        messages?: Array<{
          id?: string;
          from?: string;
          timestamp?: string;
          type?: string;
          text?: { body?: string };
        }>;
        statuses?: Array<{
          id?: string;
          status?: "sent" | "delivered" | "read" | "failed";
          timestamp?: string;
          errors?: Array<{ code?: number; title?: string }>;
        }>;
      };
    }>;
  }>;
}

/**
 * POST /api/webhooks/whatsapp
 * Processes incoming Meta WhatsApp Cloud API messages & delivery status updates.
 */
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit({
    key: `webhook:wa:${ip}`,
    limit: 120,
    windowSeconds: 60,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: { code: "RATE_LIMITED", message: "Too many requests" } },
      { status: 429 }
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  // Enforce HMAC-SHA256 verification whenever WHATSAPP_APP_SECRET is configured or in production meta mode
  if (isMetaWebhookSignatureConfigured() || getWhatsAppMode() === "meta") {
    const validSig = verifyMetaWebhookSignature(rawBody, signature);
    if (!validSig) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_SIGNATURE",
            message: "Tanda tangan webhook X-Hub-Signature-256 tidak valid.",
          },
        },
        { status: 401 }
      );
    }
  }

  let payload: MetaWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as MetaWebhookPayload;
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_JSON", message: "Invalid JSON payload" } },
      { status: 400 }
    );
  }

  const processedMessages: Array<{ id?: string; intent: string; duplicate?: boolean }> = [];
  let processedStatuses = 0;

  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      const val = change.value;
      if (!val) continue;

      // 1. Handle Incoming User Messages
      for (const msg of val.messages || []) {
        if (!msg.from) continue;

        // Replay attack guard: ignore messages older than 15 minutes if timestamp present
        if (msg.timestamp) {
          const msgEpochMs = Number(msg.timestamp) * 1000;
          if (!Number.isNaN(msgEpochMs) && Date.now() - msgEpochMs > 15 * 60 * 1000) {
            continue;
          }
        }

        if (msg.type === "text" && msg.text?.body) {
          const waId = val.contacts?.[0]?.wa_id ?? msg.from;
          const res = await handleInboundWhatsAppMessage({
            senderPhone: msg.from,
            text: msg.text.body,
            externalMessageId: msg.id ?? null,
            waId,
          });
          processedMessages.push({
            id: msg.id,
            intent: res.intent,
            duplicate: res.duplicate,
          });
        }
      }

      // 2. Handle Outbound Message & Reminder Delivery Status Callbacks
      for (const st of val.statuses || []) {
        if (!st.id || !st.status) continue;
        const eventKey = `status:${st.id}:${st.status}`;
        const seen = await db.webhookEvent.findUnique({
          where: { externalEventId: eventKey },
        });
        if (seen) continue;

        await db.webhookEvent.create({
          data: {
            externalEventId: eventKey,
            provider: "meta",
            eventType: `status.${st.status}`,
            status: "PROCESSED",
            processedAt: new Date(),
          },
        });

        const normalizedStatus = st.status.toUpperCase();
        const errTitle = st.errors?.[0]?.title ?? null;

        await db.messageLog.updateMany({
          where: { externalMessageId: st.id },
          data: {
            deliveryStatus: normalizedStatus,
            ...(errTitle ? { errorMessage: errTitle } : {}),
          },
        });

        if (st.status === "delivered" || st.status === "read") {
          await db.reminder.updateMany({
            where: { externalMessageId: st.id },
            data: {
              status: "DELIVERED",
              deliveredAt: new Date(),
            },
          });
        } else if (st.status === "failed") {
          await db.reminder.updateMany({
            where: { externalMessageId: st.id },
            data: {
              status: "FAILED",
              lastError: errTitle || "Meta melaporkan pengiriman gagal.",
            },
          });
        }

        processedStatuses += 1;
      }
    }
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        processedMessages,
        processedStatuses,
      },
    },
    { status: 200 }
  );
}
