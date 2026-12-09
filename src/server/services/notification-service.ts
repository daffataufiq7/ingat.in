import { db } from "@/lib/db";
import { AppError } from "@/lib/api-response";
import type { NotificationType } from "@prisma/client";

export async function listUserNotifications(
  userId: string,
  filter?: { unreadOnly?: boolean; type?: string; limit?: number }
) {
  const [unreadCount, items] = await Promise.all([
    db.notification.count({ where: { userId, isRead: false } }),
    db.notification.findMany({
      where: {
        userId,
        ...(filter?.unreadOnly ? { isRead: false } : {}),
        ...(filter?.type && filter.type !== "ALL"
          ? { type: filter.type as NotificationType }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: filter?.limit ?? 60,
    }),
  ]);

  return { unreadCount, items };
}

export async function markNotificationRead(
  userId: string,
  notificationId: string,
  isRead = true
) {
  const existing = await db.notification.findFirst({
    where: { id: notificationId, userId },
  });

  if (!existing) {
    throw new AppError("Notifikasi tidak ditemukan.", 404, "NOT_FOUND");
  }

  return db.notification.update({
    where: { id: notificationId },
    data: {
      isRead,
      readAt: isRead ? new Date() : null,
    },
  });
}

export async function markAllNotificationsRead(userId: string) {
  const result = await db.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return { updatedCount: result.count };
}

export async function deleteUserNotification(userId: string, notificationId: string) {
  const existing = await db.notification.findFirst({
    where: { id: notificationId, userId },
  });

  if (!existing) {
    throw new AppError("Notifikasi tidak ditemukan.", 404, "NOT_FOUND");
  }

  await db.notification.delete({ where: { id: notificationId } });
  return { deleted: true, id: notificationId };
}
