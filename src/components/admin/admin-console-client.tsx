"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckSquare,
  MessageSquare,
  Shield,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface AdminConsoleProps {
  currentAdminId: string;
  data: {
    metrics: {
      totalUsers: number;
      activeUsers: number;
      totalTasks: number;
      completedTasks: number;
      connectedWhatsAppAccounts: number;
      reminders: {
        pending: number;
        sent: number;
        delivered: number;
        failed: number;
      };
      apiUsage24h: {
        inboundWhatsApp: number;
        outboundWhatsApp: number;
        webhookEvents: number;
      };
    };
    systemHealth: {
      databaseConnected: boolean;
      serverTimestampUtc: string;
      capabilities: {
        whatsappMode: string;
        isSimulationMode: boolean;
        nlpMode: string;
        geminiConfigured: boolean;
        googleOAuthEnabled: boolean;
        cronProtected: boolean;
      };
    };
    failedReminders: Array<{
      id: string;
      channel: string;
      offsetType: string;
      scheduledAt: string;
      retryCount: number;
      lastError: string | null;
    }>;
    users: Array<{
      id: string;
      name: string;
      email: string;
      role: "USER" | "ADMIN";
      isActive: boolean;
      createdAt: string;
      whatsappConnected: boolean;
      taskCount: number;
    }>;
    recentAuditLogs: Array<{
      id: string;
      action: string;
      entityType: string;
      createdAt: string;
      actorEmail: string;
    }>;
  };
}

export function AdminConsoleClient({ currentAdminId, data }: AdminConsoleProps) {
  const router = useRouter();
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  async function handleToggleUserStatus(userId: string, isActive: boolean) {
    setBusyUserId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error?.message || "Gagal memperbarui status pengguna.");
        return;
      }
      toast.success("Status akun pengguna berhasil diperbarui & dicatat ke Audit Log.");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleChangeRole(userId: string, role: "USER" | "ADMIN") {
    setBusyUserId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error?.message || "Gagal mengubah peran pengguna.");
        return;
      }
      toast.success("Peran pengguna diperbarui.");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setBusyUserId(null);
    }
  }

  const { metrics, systemHealth } = data;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="default">RBAC: ADMIN</Badge>
            <span className="text-xs text-muted-foreground">
              Mode Privasi Aktif: Konten tugas &amp; chat pribadi tidak ditampilkan
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Panel Administrator Ingat.in
          </h1>
        </div>

        <Button variant="outline" asChild>
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Dashboard
          </Link>
        </Button>
      </div>

      {/* TOP METRICS */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                Total Pengguna
              </span>
              <Users className="h-4 w-4 text-brand" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground">
              {metrics.totalUsers}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {metrics.activeUsers} aktif dalam 7 hari terakhir
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                Total Tugas Sistem
              </span>
              <CheckSquare className="h-4 w-4 text-blue-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground">
              {metrics.totalTasks}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {metrics.completedTasks} selesai
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                Akun WhatsApp Tertaut
              </span>
              <MessageSquare className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground">
              {metrics.connectedWhatsAppAccounts}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {metrics.apiUsage24h.inboundWhatsApp} pesan masuk (24 jam)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                Pengiriman Pengingat
              </span>
              <Bell className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground">
              {metrics.reminders.sent + metrics.reminders.delivered}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {metrics.reminders.pending} antrean &bull; {metrics.reminders.failed} gagal
            </p>
          </CardContent>
        </Card>
      </div>

      {/* SYSTEM HEALTH & INTEGRATION STATUS */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-5 w-5 text-brand" />
              Kesehatan Sistem &amp; Status Integrasi
            </CardTitle>
            <CardDescription>
              Pemisahan transparan antara integrasi produksi aktif dan mode simulasi.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
              <span>Koneksi Basis Data PostgreSQL</span>
              <Badge variant={systemHealth.databaseConnected ? "success" : "danger"}>
                {systemHealth.databaseConnected ? "Terhubung" : "Gangguan"}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
              <span>Provider WhatsApp</span>
              <Badge
                variant={
                  systemHealth.capabilities.isSimulationMode ? "warning" : "success"
                }
              >
                {systemHealth.capabilities.isSimulationMode
                  ? "Mock / Mode Simulasi"
                  : "Meta WhatsApp Cloud API"}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
              <span>Mesin Pemroses Bahasa Alami (NLP)</span>
              <Badge variant="info">
                {systemHealth.capabilities.geminiConfigured
                  ? "Gemini AI + Rule-Based Fallback"
                  : "Rule-Based Bahasa Indonesia"}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
              <span>Keamanan Endpoint Cron (CRON_SECRET)</span>
              <Badge
                variant={
                  systemHealth.capabilities.cronProtected ? "success" : "warning"
                }
              >
                {systemHealth.capabilities.cronProtected ? "Terlindungi" : "Periksa Env"}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
              <span>Aktivitas API &amp; Webhook (24 Jam)</span>
              <span className="text-xs font-semibold text-muted-foreground">
                Webhook: {metrics.apiUsage24h.webhookEvents} &bull; Outbound:{" "}
                {metrics.apiUsage24h.outboundWhatsApp}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* FAILED REMINDER MONITORING */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Pemantauan Pengingat Gagal
            </CardTitle>
            <CardDescription>
              Hanya menampilkan metadata teknis pengiriman tanpa judul tugas pribadi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.failedReminders.length === 0 ? (
              <p className="rounded-xl bg-muted/50 p-4 text-xs text-muted-foreground">
                Tidak ada pengingat berstatus gagal. Seluruh antrean sehat.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.failedReminders.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-red-200 bg-red-50/40 p-3 text-xs dark:border-red-900/50 dark:bg-red-950/20"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>
                        {item.channel} &bull; {item.offsetType}
                      </span>
                      <span>Percobaan: {item.retryCount}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      {item.lastError || "Kegagalan pengiriman eksternal"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* USER ACCOUNT MANAGEMENT */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Manajemen Akun Pengguna</CardTitle>
          <CardDescription>
            Setiap tindakan perubahan peran atau status akun dicatat secara otomatis pada Audit Log.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="pb-3 pr-4">Nama &amp; Email</th>
                <th className="pb-3 pr-4">Peran</th>
                <th className="pb-3 pr-4">WhatsApp</th>
                <th className="pb-3 pr-4">Jumlah Tugas</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.users.map((u) => {
                const isSelf = u.id === currentAdminId;
                return (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <p className="font-bold text-foreground">{u.name}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        aria-label={`Peran ${u.email}`}
                        disabled={isSelf || busyUserId === u.id}
                        value={u.role}
                        onChange={(e) =>
                          handleChangeRole(u.id, e.target.value as "USER" | "ADMIN")
                        }
                        className="rounded-lg border border-border bg-card px-2 py-1 text-xs font-semibold"
                      >
                        <option value="USER">USER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant={u.whatsappConnected ? "success" : "secondary"}>
                        {u.whatsappConnected ? "Tertaut" : "Tidak"}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-xs font-semibold">{u.taskCount}</td>
                    <td className="py-3 pr-4">
                      <Badge variant={u.isActive ? "success" : "danger"}>
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSelf || busyUserId === u.id}
                        onClick={() => handleToggleUserStatus(u.id, !u.isActive)}
                      >
                        {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* AUDIT LOGS */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-5 w-5 text-brand" />
            Log Audit Keamanan &amp; Administrasi Terbaru
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.recentAuditLogs.length === 0 ? (
            <p className="text-xs text-muted-foreground">Belum ada log audit.</p>
          ) : (
            <ul className="divide-y divide-border text-xs">
              {data.recentAuditLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <span className="font-bold text-foreground">{log.action}</span>{" "}
                    <span className="text-muted-foreground">
                      ({log.entityType}) oleh {log.actorEmail}
                    </span>
                  </div>
                  <span className="text-muted-foreground">
                    {new Date(log.createdAt).toLocaleString("id-ID")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
