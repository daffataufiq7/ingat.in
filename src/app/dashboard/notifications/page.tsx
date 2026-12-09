import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listUserNotifications } from "@/server/services/notification-service";
import { NotificationsClient } from "@/components/notifications/notifications-client";

export const metadata: Metadata = {
  title: "Pusat Notifikasi",
};

export default async function NotificationsPage() {
  const user = await requireUser();
  const data = await listUserNotifications(user.id);

  return (
    <NotificationsClient
      timezone={user.timezone}
      unreadCount={data.unreadCount}
      initialItems={data.items.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        isRead: n.isRead,
        actionUrl: n.actionUrl,
        createdAt: n.createdAt.toISOString(),
      }))}
    />
  );
}
