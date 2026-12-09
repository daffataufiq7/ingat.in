import crypto from "node:crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api-response";
import { maskPhoneNumber, normalizePhoneNumber } from "@/lib/utils";
import { getPublicSystemCapabilities } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import { recordAuditLog } from "@/lib/audit";
import {
  resolveActiveChannelsForUser,
  syncTaskRemindersInTx,
} from "@/server/services/reminder-service";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function hashLinkCode(code: string): string {
  return crypto
    .createHash("sha256")
    .update(code.trim().toUpperCase(), "utf8")
    .digest("hex");
}

function generateRandomCodeString(): string {
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `INGAT-${suffix}`;
}

export async function createWhatsAppLinkingCode(params: {
  userId: string;
  phoneNumber: string;
  ipAddress?: string;
}) {
  const normalizedPhone = normalizePhoneNumber(params.phoneNumber);
  if (normalizedPhone.length < 10 || normalizedPhone.length > 16) {
    throw new AppError(
      "Format nomor WhatsApp tidak valid. Gunakan nomor aktif seperti 081234567890.",
      400,
      "INVALID_PHONE"
    );
  }

  const rl = await checkRateLimit({
    key: `wa:link-gen:${params.userId}`,
    limit: 6,
    windowSeconds: 600,
  });

  if (!rl.allowed) {
    throw new AppError(
      "Terlalu banyak permintaan kode penautan. Silakan tunggu beberapa menit.",
      429,
      "RATE_LIMITED"
    );
  }

  // Prevent duplicate linking across different accounts
  const existingOwner = await db.whatsAppConnection.findUnique({
    where: { phoneNumber: normalizedPhone },
  });

  if (
    existingOwner &&
    existingOwner.userId !== params.userId &&
    existingOwner.status === "CONNECTED"
  ) {
    throw new AppError(
      "Nomor WhatsApp ini sudah tertaut ke akun Ingat.in lain.",
      409,
      "PHONE_ALREADY_LINKED"
    );
  }

  const plainCode = generateRandomCodeString();
  const codeHash = hashLinkCode(plainCode);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes TTL

  await db.$transaction([
    db.whatsAppLinkCode.updateMany({
      where: {
        userId: params.userId,
        usedAt: null,
        invalidatedAt: null,
      },
      data: {
        invalidatedAt: new Date(),
      },
    }),
    db.whatsAppLinkCode.create({
      data: {
        userId: params.userId,
        phoneNumber: normalizedPhone,
        codeHash,
        expiresAt,
      },
    }),
  ]);

  const capabilities = getPublicSystemCapabilities();

  return {
    code: plainCode,
    expiresAt: expiresAt.toISOString(),
    phoneMasked: maskPhoneNumber(normalizedPhone),
    normalizedPhone,
    officialBotNumber: capabilities.officialWhatsAppNumber,
    whatsappMode: capabilities.whatsappMode,
    isSimulationMode: capabilities.isSimulationMode,
  };
}

export async function verifyAndConsumeWhatsAppLinkCode(params: {
  senderPhone: string;
  code: string;
  waId?: string | null;
}): Promise<{
  linked: boolean;
  userId?: string;
  replyMessage: string;
}> {
  const cleanSender = normalizePhoneNumber(params.senderPhone);

  const rl = await checkRateLimit({
    key: `wa:link-verify:${cleanSender}`,
    limit: 6,
    windowSeconds: 600,
  });

  if (!rl.allowed) {
    return {
      linked: false,
      replyMessage:
        "⚠️ Terlalu banyak percobaan kode verifikasi dari nomor ini. Silakan tunggu 10 menit sebelum mencoba lagi.",
    };
  }

  const codeHash = hashLinkCode(params.code);
  const linkRecord = await db.whatsAppLinkCode.findUnique({
    where: { codeHash },
    include: { user: true },
  });

  if (!linkRecord) {
    // Increment attempts on any active code for this phone number to stop brute-force
    await db.whatsAppLinkCode.updateMany({
      where: {
        phoneNumber: cleanSender,
        usedAt: null,
        invalidatedAt: null,
      },
      data: {
        attempts: { increment: 1 },
      },
    });
    return {
      linked: false,
      replyMessage:
        "❌ Kode penautan tidak valid. Buka halaman Integrasi WhatsApp di dashboard Ingat.in untuk membuat kode baru.",
    };
  }

  if (
    linkRecord.usedAt ||
    linkRecord.invalidatedAt ||
    linkRecord.attempts >= 5 ||
    linkRecord.expiresAt <= new Date()
  ) {
    return {
      linked: false,
      replyMessage:
        "⌛ Kode penautan sudah kedaluwarsa atau pernah digunakan. Silakan buat kode baru dari dashboard Ingat.in.",
    };
  }

  if (linkRecord.phoneNumber !== cleanSender) {
    await db.whatsAppLinkCode.update({
      where: { id: linkRecord.id },
      data: { attempts: { increment: 1 } },
    });
    return {
      linked: false,
      replyMessage:
        "❌ Nomor pengirim WhatsApp tidak sesuai dengan nomor yang didaftarkan saat meminta kode penautan.",
    };
  }

  const existingOther = await db.whatsAppConnection.findUnique({
    where: { phoneNumber: cleanSender },
  });
  if (
    existingOther &&
    existingOther.userId !== linkRecord.userId &&
    existingOther.status === "CONNECTED"
  ) {
    return {
      linked: false,
      replyMessage:
        "❌ Nomor WhatsApp ini masih tertaut pada akun lain. Putuskan koneksi dari akun sebelumnya terlebih dahulu.",
    };
  }

  const now = new Date();
  const masked = maskPhoneNumber(cleanSender);

  await db.$transaction(async (tx) => {
    await tx.whatsAppLinkCode.update({
      where: { id: linkRecord.id },
      data: { usedAt: now },
    });

    await tx.whatsAppConnection.upsert({
      where: { userId: linkRecord.userId },
      create: {
        userId: linkRecord.userId,
        phoneNumber: cleanSender,
        waId: params.waId ?? cleanSender,
        status: "CONNECTED",
        remindersEnabled: true,
        commandRepliesEnabled: true,
        connectedAt: now,
        disconnectedAt: null,
        lastInboundAt: now,
      },
      update: {
        phoneNumber: cleanSender,
        waId: params.waId ?? cleanSender,
        status: "CONNECTED",
        remindersEnabled: true,
        commandRepliesEnabled: true,
        connectedAt: now,
        disconnectedAt: null,
        lastInboundAt: now,
      },
    });

    await tx.notificationConsent.create({
      data: {
        userId: linkRecord.userId,
        channel: "WHATSAPP",
        consented: true,
        consentSource: "WHATSAPP_LINK_CODE",
        phoneMasked: masked,
      },
    });

    await tx.notification.create({
      data: {
        userId: linkRecord.userId,
        type: "WHATSAPP_LINKED",
        title: "WhatsApp Berhasil Terhubung!",
        message: `Nomor ${masked} kini terhubung untuk mencatat tugas dan menerima pengingat otomatis.`,
        actionUrl: "/dashboard/whatsapp",
      },
    });

    // Provision WhatsApp reminders for existing active tasks
    const activeTasks = await tx.task.findMany({
      where: {
        userId: linkRecord.userId,
        status: { in: ["TODO", "IN_PROGRESS"] },
        deadline: { gt: now },
      },
    });

    const { channels, timezone, deliveryHour } =
      await resolveActiveChannelsForUser(linkRecord.userId, tx);

    for (const task of activeTasks) {
      await syncTaskRemindersInTx({
        tx,
        taskId: task.id,
        userId: linkRecord.userId,
        deadlineUtc: task.deadline,
        offsets: task.reminderOffsets,
        customReminderAt: task.customReminderAt,
        timezone,
        deliveryHour,
        channels,
        now,
      });
    }
  });

  await recordAuditLog({
    actorUserId: linkRecord.userId,
    targetUserId: linkRecord.userId,
    action: "WHATSAPP_LINKED",
    entityType: "WhatsAppConnection",
    metadata: { phoneMasked: masked },
  });

  const firstName = linkRecord.user.name.split(" ")[0] || linkRecord.user.name;

  return {
    linked: true,
    userId: linkRecord.userId,
    replyMessage: [
      `✅ Halo, ${firstName}! Nomor WhatsApp kamu berhasil dihubungkan ke akun Ingat.in.`,
      "",
      "Sekarang kamu bisa langsung mencatat tugas lewat chat, contohnya:",
      "• Catat tugas UAS PPKn membuat esai, deadline tanggal 15 Desember jam 23.59, ingatkan H-2.",
      "• Daftar tugas",
      "• Tugas hari ini",
      "",
      "Ketik 'bantuan' kapan saja untuk melihat panduan perintah.",
    ].join("\n"),
  };
}

export async function disconnectUserWhatsApp(userId: string, ipAddress?: string) {
  const existing = await db.whatsAppConnection.findUnique({ where: { userId } });
  if (!existing || existing.status === "DISCONNECTED") {
    return { disconnected: true };
  }

  const masked = maskPhoneNumber(existing.phoneNumber);
  const now = new Date();

  await db.$transaction([
    db.whatsAppConnection.update({
      where: { userId },
      data: {
        status: "DISCONNECTED",
        remindersEnabled: false,
        disconnectedAt: now,
      },
    }),
    db.reminder.updateMany({
      where: {
        userId,
        channel: "WHATSAPP",
        status: "PENDING",
      },
      data: {
        status: "CANCELLED",
        lastError: "Koneksi WhatsApp diputuskan oleh pengguna.",
      },
    }),
    db.notificationConsent.create({
      data: {
        userId,
        channel: "WHATSAPP",
        consented: false,
        consentSource: "ACCOUNT_DISCONNECT",
        phoneMasked: masked,
        ipAddress: ipAddress ?? null,
      },
    }),
    db.notification.create({
      data: {
        userId,
        type: "WHATSAPP_DISCONNECTED",
        title: "Koneksi WhatsApp Diputuskan",
        message: `Tautan nomor ${masked} telah diputuskan dan pengingat WhatsApp dihentikan.`,
        actionUrl: "/dashboard/whatsapp",
      },
    }),
  ]);

  await recordAuditLog({
    actorUserId: userId,
    targetUserId: userId,
    action: "WHATSAPP_DISCONNECTED",
    entityType: "WhatsAppConnection",
    metadata: { phoneMasked: masked },
    ipAddress,
  });

  return { disconnected: true };
}

export async function getWhatsAppIntegrationStatus(userId: string) {
  const [connection, activeCode, messageLogs, whatsappReminders] =
    await Promise.all([
      db.whatsAppConnection.findUnique({ where: { userId } }),
      db.whatsAppLinkCode.findFirst({
        where: {
          userId,
          usedAt: null,
          invalidatedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.messageLog.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      db.reminder.findMany({
        where: { userId, channel: "WHATSAPP" },
        include: {
          task: { select: { id: true, title: true, deadline: true } },
        },
        orderBy: { scheduledAt: "desc" },
        take: 15,
      }),
    ]);

  const capabilities = getPublicSystemCapabilities();

  return {
    capabilities,
    connection: connection
      ? {
          status: connection.status,
          connected: connection.status === "CONNECTED",
          phoneMasked: maskPhoneNumber(connection.phoneNumber),
          rawPhoneForSimulator:
            capabilities.isSimulationMode && connection.status === "CONNECTED"
              ? connection.phoneNumber
              : null,
          connectedAt: connection.connectedAt.toISOString(),
          remindersEnabled: connection.remindersEnabled,
          commandRepliesEnabled: connection.commandRepliesEnabled,
        }
      : null,
    hasActivePendingCode: Boolean(activeCode),
    pendingCodeExpiresAt: activeCode ? activeCode.expiresAt.toISOString() : null,
    messageLogs: messageLogs.map((m) => ({
      id: m.id,
      direction: m.direction,
      provider: m.provider,
      messageType: m.messageType,
      detectedIntent: m.detectedIntent,
      sanitizedSummary: m.sanitizedSummary,
      deliveryStatus: m.deliveryStatus,
      errorMessage: m.errorMessage,
      createdAt: m.createdAt.toISOString(),
    })),
    reminderDeliveries: whatsappReminders.map((r) => ({
      id: r.id,
      offsetType: r.offsetType,
      scheduledAt: r.scheduledAt.toISOString(),
      status: r.status,
      sentAt: r.sentAt ? r.sentAt.toISOString() : null,
      lastError: r.lastError,
      taskTitle: r.task.title,
    })),
  };
}
