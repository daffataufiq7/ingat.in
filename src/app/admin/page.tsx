import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getAdminDashboardMetrics } from "@/server/services/admin-service";
import { AdminConsoleClient } from "@/components/admin/admin-console-client";
import { PublicNavbar } from "@/components/layout/public-navbar";

export const metadata: Metadata = {
  title: "Panel Administrator",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminDashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  if (session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const raw = await getAdminDashboardMetrics();

  return (
    <div className="min-h-screen bg-background">
      <PublicNavbar />
      <AdminConsoleClient
        currentAdminId={session.user.id}
        data={{
          metrics: raw.metrics,
          systemHealth: raw.systemHealth,
          failedReminders: raw.failedReminders.map((r) => ({
            ...r,
            scheduledAt: r.scheduledAt.toISOString(),
          })),
          users: raw.users.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            isActive: u.isActive,
            createdAt: u.createdAt.toISOString(),
            whatsappConnected: u.whatsappConnection?.status === "CONNECTED",
            taskCount: u._count.tasks,
          })),
          recentAuditLogs: raw.recentAuditLogs.map((l) => ({
            id: l.id,
            action: l.action,
            entityType: l.entityType,
            createdAt: l.createdAt.toISOString(),
            actorEmail: l.actor?.email || "system",
          })),
        }}
      />
    </div>
  );
}
