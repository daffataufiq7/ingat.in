"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Clock,
  Info,
  Loader2,
  MessageSquare,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateTimeInTz } from "@/lib/timezone";
import { REMINDER_OFFSET_SHORT } from "@/lib/utils";

interface ReminderItem {
  id: string;
  taskId: string;
  channel: "WHATSAPP" | "IN_APP";
  offsetType: string;
  scheduledAt: string;
  status: "PENDING" | "PROCESSING" | "SENT" | "DELIVERED" | "FAILED" | "CANCELLED";
  sentAt: string | null;
  lastError: string | null;
  task: {
    id: string;
    title: string;
    deadline: string;
    status: string;
  };
}

interface RemindersClientProps {
  reminders: ReminderItem[];
  activeTasks: Array<{ id: string; title: string }>;
  timezone: string;
  isSimulationMode: boolean;
}

const STATUS_DISPLAY: Record<
  ReminderItem["status"],
  { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" | "info" }
> = {
  PENDING: { label: "Menunggu Jadwal", variant: "info" },
  PROCESSING: { label: "Sedang Diproses", variant: "warning" },
  SENT: { label: "Terkirim", variant: "success" },
  DELIVERED: { label: "Tersampaikan", variant: "success" },
  FAILED: { label: "Gagal", variant: "danger" },
  CANCELLED: { label: "Dibatalkan", variant: "secondary" },
};

export function RemindersClient({
  reminders,
  activeTasks,
  timezone,
  isSimulationMode,
}: RemindersClientProps) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [channelFilter, setChannelFilter] = useState<string>("ALL");
  const [createOpen, setCreateOpen] = useState(false);

  const [selectedTaskId, setSelectedTaskId] = useState(activeTasks[0]?.id || "");
  const [channel, setChannel] = useState<"WHATSAPP" | "IN_APP">("WHATSAPP");
  const [offsetType, setOffsetType] = useState<string>("H_2");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = reminders.filter((r) => {
    if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
    if (channelFilter !== "ALL" && r.channel !== channelFilter) return false;
    return true;
  });

  async function handleCreateReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTaskId) {
      toast.error("Pilih tugas terlebih dahulu.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: selectedTaskId,
          channel,
          offsetType,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error?.message || "Gagal menambah pengingat.");
        return;
      }
      toast.success("Pengingat berhasil dijadwalkan!");
      setCreateOpen(false);
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelReminder(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/reminders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CANCELLED" }),
      });
      if (!res.ok) {
        toast.error("Gagal membatalkan pengingat.");
        return;
      }
      toast.success("Pengingat dibatalkan.");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteReminder(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/reminders/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Gagal menghapus catatan pengingat.");
        return;
      }
      toast.success("Pengingat dihapus.");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Manajemen Pengingat Otomatis
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pantau antrean pengingat H-7 s.d. Hari H, status pengiriman WhatsApp, dan riwayat pengingat.
          </p>
        </div>

        <Button
          onClick={() => setCreateOpen(true)}
          disabled={activeTasks.length === 0}
        >
          <Plus className="h-4 w-4" />
          Jadwalkan Pengingat
        </Button>
      </div>

      {/* TRANSPARENCY NOTICE ABOUT VERCEL DAILY CRON */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
        <div className="space-y-1">
          <p className="font-bold">
            Informasi Penjadwalan Pengingat Harian (08.00 WIB)
          </p>
          <p className="leading-relaxed opacity-90">
            Pada arsitektur gratis Vercel Hobby, antrean pengingat diproses dalam batch harian sekitar pukul <strong>08.00 WIB</strong> (<code>0 1 * * *</code> UTC). Pengingat kustom pada jam/menit spesifik membutuhkan pemicu penjadwal (cron) dengan frekuensi lebih rapat.
            {isSimulationMode &&
              " Saat ini provider WhatsApp berada dalam Mode Simulasi Lokal."}
          </p>
        </div>
      </div>

      {/* FILTERS */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter Status Pengingat"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
        >
          <option value="ALL">Semua Status</option>
          <option value="PENDING">Menunggu Jadwal</option>
          <option value="SENT">Terkirim</option>
          <option value="DELIVERED">Tersampaikan</option>
          <option value="FAILED">Gagal</option>
          <option value="CANCELLED">Dibatalkan</option>
        </select>

        <select
          aria-label="Filter Saluran"
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
        >
          <option value="ALL">Semua Saluran</option>
          <option value="WHATSAPP">WhatsApp</option>
          <option value="IN_APP">Notifikasi Aplikasi</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Belum ada pengingat pada filter ini"
          description="Setiap tugas baru otomatis menjadwalkan pengingat H-2. Kamu juga bisa menambahkan pengingat tambahan seperti H-7, H-3, atau H-1."
        />
      ) : (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {filtered.map((rem) => {
              const st = STATUS_DISPLAY[rem.status];
              return (
                <div
                  key={rem.id}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-6"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand dark:bg-emerald-950 dark:text-emerald-400">
                      {rem.channel === "WHATSAPP" ? (
                        <MessageSquare className="h-5 w-5" />
                      ) : (
                        <Bell className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-foreground">
                          {rem.task.title}
                        </p>
                        <Badge variant="outline">
                          {REMINDER_OFFSET_SHORT[rem.offsetType] || rem.offsetType}
                        </Badge>
                        <Badge variant="secondary">
                          {rem.channel === "WHATSAPP" ? "WhatsApp" : "In-App"}
                        </Badge>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        Dijadwalkan:{" "}
                        {formatDateTimeInTz(rem.scheduledAt, timezone, true)}
                      </p>
                      {rem.lastError && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                          Catatan: {rem.lastError}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pl-12 sm:justify-end sm:pl-0">
                    <Badge variant={st.variant}>{st.label}</Badge>
                    {rem.status === "PENDING" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busyId === rem.id}
                        onClick={() => handleCancelReminder(rem.id)}
                        aria-label="Batalkan pengingat"
                        title="Batalkan pengingat"
                      >
                        <XCircle className="h-4 w-4 text-amber-600" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={busyId === rem.id}
                      onClick={() => handleDeleteReminder(rem.id)}
                      aria-label="Hapus pengingat"
                      title="Hapus pengingat"
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Jadwal Pengingat</DialogTitle>
            <DialogDescription>
              Tambahkan pengingat ekstra untuk tugas yang masih aktif.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateReminder} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rem-task">Pilih Tugas</Label>
              <select
                id="rem-task"
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
              >
                {activeTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="rem-channel">Saluran</Label>
                <select
                  id="rem-channel"
                  value={channel}
                  onChange={(e) =>
                    setChannel(e.target.value as "WHATSAPP" | "IN_APP")
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="IN_APP">Notifikasi Aplikasi</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rem-offset">Waktu Pengingat</Label>
                <select
                  id="rem-offset"
                  value={offsetType}
                  onChange={(e) => setOffsetType(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="H_7">H-7</option>
                  <option value="H_3">H-3</option>
                  <option value="H_2">H-2</option>
                  <option value="H_1">H-1</option>
                  <option value="H_0">Hari H</option>
                  <option value="IMMEDIATE">Segera</option>
                </select>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Simpan Pengingat
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
