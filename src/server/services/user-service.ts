import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api-response";
import { sanitizeTimezone } from "@/lib/timezone";
import { ensureDefaultCategories } from "@/server/services/category-service";
import { recordAuditLog } from "@/lib/audit";
import { maskPhoneNumber, normalizePhoneNumber } from "@/lib/utils";
import type { ReminderOffset, TaskPriority } from "@prisma/client";

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  timezone?: string;
  ipAddress?: string;
}) {
  const cleanEmail = input.email.trim().toLowerCase();
  const existing = await db.user.findUnique({ where: { email: cleanEmail } });

  if (existing) {
    throw new AppError("Email sudah terdaftar. Silakan masuk ke akun Anda.", 409, "EMAIL_EXISTS");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const timezone = sanitizeTimezone(input.timezone);

  const user = await db.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: input.name.trim(),
        email: cleanEmail,
        passwordHash,
        role: "USER",
      },
    });

    const categories = await ensureDefaultCategories(created.id, tx);
    const defaultCat = categories.find((c) => c.name === "Pribadi") || categories[0];

    await tx.userSettings.create({
      data: {
        userId: created.id,
        timezone,
        defaultCategoryId: defaultCat?.id ?? null,
        defaultPriority: "MEDIUM",
        defaultReminderOffsets: ["H_2"],
        inAppNotifications: true,
        whatsappNotifications: true,
      },
    });

    await tx.notificationConsent.create({
      data: {
        userId: created.id,
        channel: "IN_APP",
        consented: true,
        consentSource: "REGISTRATION",
        ipAddress: input.ipAddress ?? null,
      },
    });

    await tx.notification.create({
      data: {
        userId: created.id,
        type: "SYSTEM",
        title: "Selamat datang di Ingat.in!",
        message:
          "Mulai buat tugas pertamamu atau hubungkan WhatsApp untuk mencatat tugas langsung lewat chat.",
        actionUrl: "/dashboard/whatsapp",
      },
    });

    return created;
  });

  await recordAuditLog({
    actorUserId: user.id,
    targetUserId: user.id,
    action: "USER_REGISTERED",
    entityType: "User",
    entityId: user.id,
    ipAddress: input.ipAddress,
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function ensureUserProvisioned(userId: string) {
  const settings = await db.userSettings.findUnique({ where: { userId } });
  if (!settings) {
    const categories = await ensureDefaultCategories(userId);
    const defaultCat = categories.find((c) => c.name === "Pribadi") || categories[0];
    return db.userSettings.create({
      data: {
        userId,
        timezone: "Asia/Jakarta",
        defaultCategoryId: defaultCat?.id ?? null,
        defaultPriority: "MEDIUM",
        defaultReminderOffsets: ["H_2"],
      },
    });
  }
  return settings;
}

export async function getUserProfileAndSettings(userId: string) {
  await ensureUserProvisioned(userId);
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      settings: true,
      whatsappConnection: true,
    },
  });

  if (!user) {
    throw new AppError("Pengguna tidak ditemukan.", 404, "USER_NOT_FOUND");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    phone: user.phone,
    role: user.role,
    hasPassword: Boolean(user.passwordHash),
    createdAt: user.createdAt,
    settings: user.settings,
    whatsappConnection: user.whatsappConnection
      ? {
          status: user.whatsappConnection.status,
          phoneMasked: maskPhoneNumber(user.whatsappConnection.phoneNumber),
          connectedAt: user.whatsappConnection.connectedAt,
          remindersEnabled: user.whatsappConnection.remindersEnabled,
        }
      : null,
  };
}

export async function updateUserProfile(
  userId: string,
  input: { name?: string; email?: string; phone?: string | null; image?: string | null }
) {
  if (input.email) {
    const cleanEmail = input.email.trim().toLowerCase();
    const conflict = await db.user.findFirst({
      where: { email: cleanEmail, id: { not: userId } },
    });
    if (conflict) {
      throw new AppError("Email sudah digunakan oleh akun lain.", 409, "EMAIL_CONFLICT");
    }
  }

  const normalizedPhone =
    input.phone !== undefined
      ? input.phone
        ? normalizePhoneNumber(input.phone)
        : null
      : undefined;

  return db.user.update({
    where: { id: userId },
    data: {
      ...(input.name ? { name: input.name.trim() } : {}),
      ...(input.email ? { email: input.email.trim().toLowerCase() } : {}),
      ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
      ...(input.image !== undefined ? { image: input.image || null } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      image: true,
      role: true,
    },
  });
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  ipAddress?: string
) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError("Pengguna tidak ditemukan.", 404, "USER_NOT_FOUND");
  }

  if (user.passwordHash) {
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError("Kata sandi saat ini tidak sesuai.", 400, "INVALID_PASSWORD");
    }
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await db.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  await recordAuditLog({
    actorUserId: userId,
    targetUserId: userId,
    action: "USER_PASSWORD_CHANGED",
    entityType: "User",
    entityId: userId,
    ipAddress,
  });

  return { updated: true };
}

export async function updateUserSettings(
  userId: string,
  input: {
    theme?: string;
    language?: string;
    timezone?: string;
    defaultCategoryId?: string | null;
    defaultPriority?: TaskPriority;
    defaultReminderOffsets?: ReminderOffset[];
    defaultReminderHour?: number;
    inAppNotifications?: boolean;
    whatsappNotifications?: boolean;
    deadlineAlertEnabled?: boolean;
    overdueAlertEnabled?: boolean;
  },
  ipAddress?: string
) {
  await ensureUserProvisioned(userId);

  if (input.defaultCategoryId) {
    const ownedCat = await db.category.findFirst({
      where: { id: input.defaultCategoryId, userId },
    });
    if (!ownedCat) {
      throw new AppError("Kategori default tidak valid.", 400, "INVALID_CATEGORY");
    }
  }

  const updated = await db.$transaction(async (tx) => {
    const settings = await tx.userSettings.update({
      where: { userId },
      data: {
        ...(input.theme ? { theme: input.theme } : {}),
        ...(input.language ? { language: input.language } : {}),
        ...(input.timezone ? { timezone: sanitizeTimezone(input.timezone) } : {}),
        ...(input.defaultCategoryId !== undefined
          ? { defaultCategoryId: input.defaultCategoryId }
          : {}),
        ...(input.defaultPriority ? { defaultPriority: input.defaultPriority } : {}),
        ...(input.defaultReminderOffsets
          ? { defaultReminderOffsets: input.defaultReminderOffsets }
          : {}),
        ...(input.defaultReminderHour !== undefined
          ? { defaultReminderHour: input.defaultReminderHour }
          : {}),
        ...(input.inAppNotifications !== undefined
          ? { inAppNotifications: input.inAppNotifications }
          : {}),
        ...(input.whatsappNotifications !== undefined
          ? { whatsappNotifications: input.whatsappNotifications }
          : {}),
        ...(input.deadlineAlertEnabled !== undefined
          ? { deadlineAlertEnabled: input.deadlineAlertEnabled }
          : {}),
        ...(input.overdueAlertEnabled !== undefined
          ? { overdueAlertEnabled: input.overdueAlertEnabled }
          : {}),
      },
    });

    if (input.whatsappNotifications !== undefined) {
      await tx.notificationConsent.create({
        data: {
          userId,
          channel: "WHATSAPP",
          consented: input.whatsappNotifications,
          consentSource: "SETTINGS_TOGGLE",
          ipAddress: ipAddress ?? null,
        },
      });

      await tx.whatsAppConnection.updateMany({
        where: { userId },
        data: { remindersEnabled: input.whatsappNotifications },
      });
    }

    if (input.inAppNotifications !== undefined) {
      await tx.notificationConsent.create({
        data: {
          userId,
          channel: "IN_APP",
          consented: input.inAppNotifications,
          consentSource: "SETTINGS_TOGGLE",
          ipAddress: ipAddress ?? null,
        },
      });
    }

    return settings;
  });

  return updated;
}

export async function exportUserPersonalData(userId: string, ipAddress?: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      createdAt: true,
      updatedAt: true,
      settings: true,
      categories: {
        select: { id: true, name: true, color: true, isDefault: true, createdAt: true },
      },
      tasks: {
        select: {
          id: true,
          title: true,
          description: true,
          priority: true,
          status: true,
          deadline: true,
          reminderOffsets: true,
          source: true,
          completedAt: true,
          createdAt: true,
        },
      },
      reminders: {
        select: {
          id: true,
          channel: true,
          offsetType: true,
          scheduledAt: true,
          status: true,
          sentAt: true,
        },
      },
      whatsappConnection: {
        select: {
          status: true,
          phoneNumber: true,
          connectedAt: true,
          remindersEnabled: true,
        },
      },
      notificationConsent: {
        select: {
          channel: true,
          consented: true,
          consentSource: true,
          recordedAt: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError("Pengguna tidak ditemukan.", 404, "USER_NOT_FOUND");
  }

  await recordAuditLog({
    actorUserId: userId,
    targetUserId: userId,
    action: "USER_DATA_EXPORTED",
    entityType: "User",
    entityId: userId,
    ipAddress,
  });

  return {
    exportedAt: new Date().toISOString(),
    platform: "Ingat.in",
    account: {
      ...user,
      whatsappConnection: user.whatsappConnection
        ? {
            ...user.whatsappConnection,
            phoneNumber: maskPhoneNumber(user.whatsappConnection.phoneNumber),
          }
        : null,
    },
  };
}

export async function deleteUserAccount(userId: string, ipAddress?: string) {
  const existing = await db.user.findUnique({ where: { id: userId } });
  if (!existing) {
    throw new AppError("Pengguna tidak ditemukan.", 404, "USER_NOT_FOUND");
  }

  await db.$transaction(async (tx) => {
    // Anonymize message logs before cascading user deletion
    await tx.messageLog.deleteMany({ where: { userId } });
    await tx.user.delete({ where: { id: userId } });
  });

  await recordAuditLog({
    actorUserId: null,
    targetUserId: null,
    action: "USER_ACCOUNT_DELETED",
    entityType: "User",
    entityId: userId,
    metadata: { deletedAt: new Date().toISOString() },
    ipAddress,
  });

  return { deleted: true };
}
