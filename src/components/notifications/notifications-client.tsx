"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTimeInTz } from "@/lib/timezone";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  actionUrl: string | null;
  createdAt: string;
}

const TYPE_LABELS: Record<string, string> = {
  UPCOMING_DEADLINE: "Deadline Mendatang",
  OVERDUE_TASK: "Tugas Terlambat",
  REMINDER_SENT: "Pengingat Terkirim",
  REMINDER_FAILED: "Pengingat Gagal",
  WHATSAPP_LINKED: "WhatsApp Tertaut",
  WHATSAPP_DISCONNECTED: "WhatsApp Terputus",
  SYSTEM: "Sistem",
};

export function NotificationsClient({
  initialItems,
  unreadCount,
  timezone,
}: {
  initialItems: NotificationItem[];
  unreadCount: number;
  timezone: string;
}) {
  const router = useRouter();
  const [filterMode, setFilterMode] = useState<"ALL" | "UNREAD">("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = initialItems.filter((item) => {
    if (filterMode === "UNREAD" && item.isRead) return false;
    if (typeFilter !== "ALL" && item.type !== typeFilter) return false;
    return true;
  });

  async function handleMarkRead(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/notifications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRead: true }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAllRead() {
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "POST",
      });
      if (res.ok) {
        toast.success("Seluruh notifikasi ditandai sudah dibaca.");
        router.refresh();
      }
    } catch {
      toast.error("Gagal menghubungi server.");
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/notifications/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("Notifikasi dihapus.");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Pusat Notifikasi
            </h1>
            {unreadCount > 0 && (
              <Badge variant="default">{unreadCount} belum dibaca</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Riwayat pemberitahuan deadline, status pengingat WhatsApp, dan informasi akun.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="h-4 w-4" />
            Tandai Semua Dibaca
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setFilterMode("ALL")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            filterMode === "ALL"
              ? "bg-brand text-white"
              : "bg-muted text-muted-foreground"
          }`}
        >
          Semua ({initialItems.length})
        </button>
        <button
          type="button"
          onClick={() => setFilterMode("UNREAD")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            filterMode === "UNREAD"
              ? "bg-brand text-white"
              : "bg-muted text-muted-foreground"
          }`}
        >
          Belum Dibaca ({unreadCount})
        </button>

        <select
          aria-label="Filter Tipe Notifikasi"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="ml-auto h-9 rounded-xl border border-input bg-card px-3 text-xs font-medium"
        >
          <option value="ALL">Semua Jenis</option>
          {Object.entries(TYPE_LABELS).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Tidak ada notifikasi"
          description="Pemberitahuan mengenai pengingat tugas atau aktivitas WhatsApp akan tampil di sini."
        />
      ) : (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {filtered.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-6 ${
                  !item.isRead ? "bg-brand-soft/25 dark:bg-emerald-950/20" : ""
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.isRead && (
                      <span className="h-2 w-2 rounded-full bg-brand" />
                    )}
                    <Badge variant="secondary" className="text-[10px]">
                      {TYPE_LABELS[item.type] || item.type}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {formatDateTimeInTz(item.createdAt, timezone, true)}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-foreground">
                    {item.title}
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {item.message}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center">
                  {item.actionUrl && (
                    <Button variant="outline" size="sm" asChild>
                      <Link href={item.actionUrl}>
                        Buka
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  )}
                  {!item.isRead && (
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={busyId === item.id}
                      onClick={() => handleMarkRead(item.id)}
                      aria-label="Tandai sudah dibaca"
                    >
                      <Check className="h-4 w-4 text-brand" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={busyId === item.id}
                    onClick={() => handleDelete(item.id)}
                    aria-label="Hapus notifikasi"
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
