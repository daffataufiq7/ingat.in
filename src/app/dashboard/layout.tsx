import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { listUserCategories } from "@/server/services/category-service";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [dbUser, categories, unreadNotifications, waConnection] =
    await Promise.all([
      db.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, name: true, email: true, image: true, role: true, isActive: true },
      }),
      listUserCategories(session.user.id),
      db.notification.count({
        where: { userId: session.user.id, isRead: false },
      }),
      db.whatsAppConnection.findUnique({
        where: { userId: session.user.id },
        select: { status: true },
      }),
    ]);

  if (!dbUser || !dbUser.isActive) {
    redirect("/login");
  }

  return (
    <DashboardShell
      user={dbUser}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
      }))}
      unreadNotifications={unreadNotifications}
      whatsappConnected={waConnection?.status === "CONNECTED"}
    >
      {children}
    </DashboardShell>
  );
}
