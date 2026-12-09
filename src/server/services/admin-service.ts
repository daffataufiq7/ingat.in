import { subDays } from "date-fns";
import { db } from "@/lib/db";
import { getPublicSystemCapabilities } from "@/lib/env";
import { recordAuditLog } from "@/lib/audit";
import { AppError } from "@/lib/api-response";
import type { UserRole } from "@prisma/client";

/**
 * Privacy-preserving Admin Dashboard metrics:
 * Aggregates platform health, delivery rates, and user account status WITHOUT exposing
 * private task titles, descriptions, or personal WhatsApp chat contents.
 */
export async function getAdminDashboardMetrics() {
  const now = new Date();
  const sevenDaysAgo = subDays(now, 7);
  const twentyFourHoursAgo = subDays(now, 1);

  const [
    totalUsers,
    activeUsersCount,
    totalTasks,
    completedTasks,
    connectedWhatsAppCount,
    pendingReminders,
    sentReminders,
    deliveredReminders,
    failedReminders,
    failedRemindersList,
    inboundMessages24h,
    outboundMessages24h,
    webhookEvents24h,
    usersList,
    recentAudits,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({
      where: {
        isActive: true,
        OR: [
          { updatedAt: { gte: sevenDaysAgo } },
          { tasks: { some: { updatedAt: { gte: sevenDaysAgo } } } },
        ],
      },
    }),
    db.task.count(),
    db.task.count({ where: { status: "COMPLETED" } }),
    db.whatsAppConnection.count({ where: { status: "CONNECTED" } }),
    db.reminder.count({ where: { status: "PENDING" } }),
    db.reminder.count({ where: { status: "SENT" } }),
    db.reminder.count({ where: { status: "DELIVERED" } }),
    db.reminder.count({ where: { status: "FAILED" } }),
    db.reminder.findMany({
      where: { status: "FAILED" },
      select: {
        id: true,
        channel: true,
        offsetType: true,
        scheduledAt: true,
        retryCount: true,
        lastError: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 15,
    }),
    db.messageLog.count({
      where: { direction: "INBOUND", createdAt: { gte: twentyFourHoursAgo } },
    }),
    db.messageLog.count({
      where: { direction: "OUTBOUND", createdAt: { gte: twentyFourHoursAgo } },
    }),
    db.webhookEvent.count({
      where: { receivedAt: { gte: twentyFourHoursAgo } },
    }),
    db.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        whatsappConnection: {
          select: { status: true },
        },
        _count: {
          select: { tasks: true, reminders: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.auditLog.findMany({
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        createdAt: true,
        actor: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  let dbHealthy = false;
  try {
    await db.$queryRaw`SELECT 1`;
    dbHealthy = true;
  } catch {
    dbHealthy = false;
  }

  return {
    metrics: {
      totalUsers,
      activeUsers: activeUsersCount,
      totalTasks,
      completedTasks,
      connectedWhatsAppAccounts: connectedWhatsAppCount,
      reminders: {
        pending: pendingReminders,
        sent: sentReminders,
        delivered: deliveredReminders,
        failed: failedReminders,
      },
      apiUsage24h: {
        inboundWhatsApp: inboundMessages24h,
        outboundWhatsApp: outboundMessages24h,
        webhookEvents: webhookEvents24h,
      },
    },
    systemHealth: {
      databaseConnected: dbHealthy,
      serverTimestampUtc: now.toISOString(),
      capabilities: getPublicSystemCapabilities(),
    },
    failedReminders: failedRemindersList,
    users: usersList,
    recentAuditLogs: recentAudits,
  };
}

export async function adminUpdateUserAccount(params: {
  adminUserId: string;
  targetUserId: string;
  role?: UserRole;
  isActive?: boolean;
  ipAddress?: string;
}) {
  const { adminUserId, targetUserId, role, isActive, ipAddress } = params;

  if (adminUserId === targetUserId && (isActive === false || role === "USER")) {
    throw new AppError(
      "Anda tidak dapat menonaktifkan atau menurunkan peran akun Administrator Anda sendiri.",
      400,
      "SELF_LOCKOUT_PREVENTED"
    );
  }

  const target = await db.user.findUnique({ where: { id: targetUserId } });
  if (!target) {
    throw new AppError("Pengguna tidak ditemukan.", 404, "USER_NOT_FOUND");
  }

  const updated = await db.user.update({
    where: { id: targetUserId },
    data: {
      ...(role ? { role } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  await recordAuditLog({
    actorUserId: adminUserId,
    targetUserId,
    action: "ADMIN_USER_UPDATED",
    entityType: "User",
    entityId: targetUserId,
    metadata: { role: updated.role, isActive: updated.isActive },
    ipAddress,
  });

  return updated;
}
