"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  AlertCircle,
  ArrowRight,
  BarChart3,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Layers,
  ListTodo,
  MessageSquare,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import {
  TaskFormDialog,
  type CategoryOption,
} from "@/components/tasks/task-form-dialog";
import { formatDateTimeInTz, type UrgencyBadgeInfo } from "@/lib/timezone";
import { REMINDER_OFFSET_SHORT, SOURCE_LABELS, STATUS_LABELS } from "@/lib/utils";

interface OverviewTask {
  id: string;
  title: string;
  deadline: string;
  status: "TODO" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  source: "WEBSITE" | "WHATSAPP";
  category: { id: string; name: string; color: string } | null;
  urgency: UrgencyBadgeInfo;
}

interface DashboardOverviewClientProps {
  firstName: string;
  timezone: string;
  categories: CategoryOption[];
  summary: {
    totalTasks: number;
    pendingTasks: number;
    nearestDeadlines: number;
    completedTasks: number;
    overdueTasks: number;
    completionRate: number;
  };
  upcomingTasks: OverviewTask[];
  todayTasks: OverviewTask[];
  upcomingReminders: Array<{
    id: string;
    channel: "WHATSAPP" | "IN_APP";
    offsetType: string;
    scheduledAt: string;
    task: { id: string; title: string };
  }>;
  recentActivities: Array<{
    id: string;
    title: string;
    status: string;
    source: string;
    updatedAt: string;
  }>;
  whatsapp: {
    connected: boolean;
    phoneMasked: string | null;
    isSimulationMode: boolean;
  };
  weekDays: Array<{
    dateKey: string;
    dayShort: string;
    dayNum: string;
    isToday: boolean;
    taskCount: number;
  }>;
}

function urgencyToBadgeVariant(
  tone: UrgencyBadgeInfo["tone"]
): "danger" | "warning" | "success" | "info" | "secondary" {
  if (tone === "danger") return "danger";
  if (tone === "warning") return "warning";
  if (tone === "success") return "success";
  if (tone === "info") return "info";
  return "secondary";
}

export function DashboardOverviewClient({
  firstName,
  timezone,
  categories,
  summary,
  upcomingTasks,
  todayTasks,
  upcomingReminders,
  recentActivities,
  whatsapp,
  weekDays,
}: DashboardOverviewClientProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  async function handleQuickComplete(taskId: string, completed: boolean) {
    setBusyTaskId(taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}/complete`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      });
      if (!res.ok) {
        toast.error("Gagal memperbarui status tugas.");
        return;
      }
      toast.success(
        completed ? "Tugas ditandai selesai! Pengingat dibatalkan." : "Tugas dikembalikan aktif."
      );
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setBusyTaskId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* GREETING HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Halo, {firstName}!
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola tugasmu dan jangan lewatkan deadline.
          </p>
        </div>

        <Button onClick={() => setDialogOpen(true)} className="self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          Tambah Tugas
        </Button>
      </div>

      {/* 5 SUMMARY STATISTIC CARDS */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-5">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand dark:bg-emerald-950 dark:text-emerald-400">
                <ListTodo className="h-5 w-5" />
              </div>
              <span className="text-2xl font-extrabold text-brand sm:text-3xl">
                {summary.totalTasks}
              </span>
            </div>
            <p className="mt-2.5 text-xs font-semibold text-muted-foreground sm:text-sm">
              Total Tugas
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
                <Clock className="h-5 w-5" />
              </div>
              <span className="text-2xl font-extrabold text-amber-500 sm:text-3xl">
                {summary.pendingTasks}
              </span>
            </div>
            <p className="mt-2.5 text-xs font-semibold text-muted-foreground sm:text-sm">
              Belum Selesai
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400">
                <AlarmClock className="h-5 w-5" />
              </div>
              <span className="text-2xl font-extrabold text-rose-600 sm:text-3xl">
                {summary.nearestDeadlines}
              </span>
            </div>
            <p className="mt-2.5 text-xs font-semibold text-muted-foreground sm:text-sm">
              Deadline Terdekat
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <span className="text-2xl font-extrabold text-emerald-600 sm:text-3xl">
                {summary.completedTasks}
              </span>
            </div>
            <p className="mt-2.5 text-xs font-semibold text-muted-foreground sm:text-sm">
              Tugas Selesai
            </p>
          </CardContent>
        </Card>

        <Card className="col-span-2 sm:col-span-1">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/70 dark:text-red-400">
                <AlertCircle className="h-5 w-5" />
              </div>
              <span className="text-2xl font-extrabold text-red-600 sm:text-3xl">
                {summary.overdueTasks}
              </span>
            </div>
            <p className="mt-2.5 text-xs font-semibold text-muted-foreground sm:text-sm">
              Tugas Terlambat
            </p>
          </CardContent>
        </Card>
      </div>

      {/* MAIN GRID: CENTER WORKSPACE + RIGHT SUPPORTING PANEL */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* CENTER COLUMN */}
        <div className="space-y-6 xl:col-span-8">
          {/* UPCOMING DEADLINES CARD (Reference layout centerpiece) */}
          <Card>
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-foreground">
                  Deadline Terdekat
                </h2>
                <Link
                  href="/dashboard/tasks"
                  className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline sm:text-sm"
                >
                  Lihat semua
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {upcomingTasks.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    icon={CheckCircle2}
                    title="Belum ada tugas aktif"
                    description="Tambahkan tugas baru dari dashboard atau kirim pesan lewat WhatsApp untuk mulai memantau deadline-mu."
                    action={
                      <Button size="sm" onClick={() => setDialogOpen(true)}>
                        <Plus className="h-4 w-4" />
                        Buat Tugas Pertama
                      </Button>
                    }
                  />
                </div>
              ) : (
                <div className="mt-4 divide-y divide-border">
                  {upcomingTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col justify-between gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-start gap-3.5">
                        <Checkbox
                          checked={task.status === "COMPLETED"}
                          disabled={busyTaskId === task.id}
                          onCheckedChange={(checked) =>
                            handleQuickComplete(task.id, Boolean(checked))
                          }
                          aria-label={`Tandai ${task.title} selesai`}
                          className="mt-0.5"
                        />
                        <div>
                          <Link
                            href="/dashboard/tasks"
                            className="text-sm font-bold text-foreground hover:text-brand"
                          >
                            {task.title}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            {task.category && (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                style={{
                                  backgroundColor: `${task.category.color}18`,
                                  color: task.category.color,
                                }}
                              >
                                {task.category.name}
                              </span>
                            )}
                            {task.source === "WHATSAPP" && (
                              <Badge variant="default" className="text-[10px]">
                                via WhatsApp
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 pl-8 sm:justify-end sm:pl-0">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {formatDateTimeInTz(task.deadline, timezone, false)}
                        </span>
                        <Badge variant={urgencyToBadgeVariant(task.urgency.tone)}>
                          {task.urgency.label}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* TODAY'S TASKS + WEEKLY MINI CALENDAR */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-foreground">
                    Tugas Hari Ini
                  </h3>
                  <Link
                    href="/dashboard/today"
                    className="text-xs font-bold text-brand hover:underline"
                  >
                    Detail
                  </Link>
                </div>

                {todayTasks.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-muted/50 p-4 text-xs text-muted-foreground">
                    Tidak ada deadline yang jatuh pada hari ini. Tetap jaga ritme produktivitasmu!
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {todayTasks.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p
                            className={`truncate text-xs font-bold ${
                              t.status === "COMPLETED"
                                ? "text-muted-foreground line-through"
                                : "text-foreground"
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatDateTimeInTz(t.deadline, timezone, true)}
                          </p>
                        </div>
                        <Badge
                          variant={
                            t.status === "COMPLETED" ? "success" : "danger"
                          }
                        >
                          {t.status === "COMPLETED" ? "Selesai" : "Hari Ini"}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-foreground">
                    Kalender Minggu Ini
                  </h3>
                  <Link
                    href="/dashboard/calendar"
                    className="text-xs font-bold text-brand hover:underline"
                  >
                    Buka Kalender
                  </Link>
                </div>

                <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
                  {weekDays.map((day) => (
                    <Link
                      key={day.dateKey}
                      href="/dashboard/calendar"
                      className={`flex flex-col items-center rounded-xl border py-2.5 transition-colors ${
                        day.isToday
                          ? "border-brand bg-brand text-white shadow-sm"
                          : "border-border bg-background hover:bg-muted"
                      }`}
                    >
                      <span
                        className={`text-[10px] font-medium ${
                          day.isToday ? "text-emerald-100" : "text-muted-foreground"
                        }`}
                      >
                        {day.dayShort}
                      </span>
                      <span className="mt-0.5 text-sm font-extrabold">
                        {day.dayNum}
                      </span>
                      <span
                        className={`mt-1 h-1.5 w-1.5 rounded-full ${
                          day.taskCount > 0
                            ? day.isToday
                              ? "bg-white"
                              : "bg-brand"
                            : "bg-transparent"
                        }`}
                      />
                    </Link>
                  ))}
                </div>

                {/* Progress Completion Bar */}
                <div className="mt-5 rounded-xl bg-muted/50 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">
                      Progres Penyelesaian Tugas
                    </span>
                    <span className="font-extrabold text-brand">
                      {summary.completionRate}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-brand transition-all duration-500"
                      style={{ width: `${summary.completionRate}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* WHATSAPP CONNECTION STATUS BANNER (Bottom card in reference UI) */}
          <Link href="/dashboard/whatsapp" className="block">
            <Card className="transition-colors hover:border-brand/50">
              <CardContent className="flex items-center justify-between gap-4 p-4 sm:p-5">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand dark:bg-emerald-950 dark:text-emerald-400">
                    <MessageSquare className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-foreground sm:text-base">
                      Integrasi WhatsApp
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {whatsapp.connected
                        ? `Nomor WhatsApp terhubung (${whatsapp.phoneMasked})${
                            whatsapp.isSimulationMode ? " • Mode Simulasi" : ""
                          }`
                        : "Belum ada nomor WhatsApp terhubung • Klik untuk menghubungkan"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant={whatsapp.connected ? "success" : "secondary"}>
                    {whatsapp.connected ? "Aktif" : "Belum Aktif"}
                  </Badge>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* RIGHT SUPPORTING PANEL */}
        <div className="space-y-6 xl:col-span-4">
          {/* UPCOMING REMINDERS WIDGET */}
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-foreground">
                  Pengingat Mendatang
                </h2>
                <Link
                  href="/dashboard/reminders"
                  className="text-xs font-bold text-brand hover:underline"
                >
                  Kelola
                </Link>
              </div>

              {upcomingReminders.length === 0 ? (
                <p className="mt-3 rounded-xl bg-muted/50 p-3.5 text-xs text-muted-foreground">
                  Belum ada pengingat terjadwal dalam antrean aktif.
                </p>
              ) : (
                <ul className="mt-3.5 space-y-2.5">
                  {upcomingReminders.map((rem) => (
                    <li
                      key={rem.id}
                      className="flex items-start justify-between gap-2.5 rounded-xl border border-border p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-foreground">
                          {rem.task.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {formatDateTimeInTz(rem.scheduledAt, timezone, true)}
                        </p>
                      </div>
                      <Badge variant="default" className="shrink-0 text-[10px]">
                        {REMINDER_OFFSET_SHORT[rem.offsetType] || rem.offsetType} &bull;{" "}
                        {rem.channel === "WHATSAPP" ? "WA" : "App"}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* FEATURE SHORTCUTS PANEL (Inspired by reference image right panel) */}
          <Card>
            <CardContent className="p-5">
              <h2 className="text-base font-extrabold text-foreground">
                Fitur Pintar Ingat.in
              </h2>
              <div className="mt-3.5 divide-y divide-border">
                {[
                  {
                    href: "/dashboard/whatsapp",
                    icon: MessageSquare,
                    title: "Smart Task Input",
                    desc: "Catat tugas langsung lewat WhatsApp.",
                  },
                  {
                    href: "/dashboard/reminders",
                    icon: BellRing,
                    title: "Automatic Reminder H-2",
                    desc: "Pengingat otomatis minimal 2 hari sebelum deadline.",
                  },
                  {
                    href: "/dashboard/whatsapp",
                    icon: Sparkles,
                    title: "Natural Language",
                    desc: "Tulis dengan bahasa sehari-hari, sistem memahami datanya.",
                  },
                  {
                    href: "/dashboard/calendar",
                    icon: CalendarDays,
                    title: "Kalender Pintar",
                    desc: "Lihat semua tugas dalam tampilan kalender.",
                  },
                  {
                    href: "/dashboard/categories",
                    icon: Layers,
                    title: "Prioritas & Kategori",
                    desc: "Kelompokkan tugas sesuai kebutuhanmu.",
                  },
                  {
                    href: "/dashboard/statistics",
                    icon: BarChart3,
                    title: "Laporan Produktivitas",
                    desc: "Pantau progres dan penyelesaian tepat waktu.",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.title}
                      href={item.href}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 transition-colors hover:opacity-85"
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand dark:bg-emerald-950 dark:text-emerald-400">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-foreground sm:text-sm">
                            {item.title}
                          </p>
                          <p className="text-[11px] leading-snug text-muted-foreground">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* RECENT ACTIVITIES */}
          <Card>
            <CardContent className="p-5">
              <h2 className="text-base font-extrabold text-foreground">
                Aktivitas Terbaru
              </h2>
              {recentActivities.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Belum ada riwayat aktivitas tugas.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {recentActivities.map((act) => (
                    <li
                      key={act.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {act.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {STATUS_LABELS[act.status] || act.status} &bull;{" "}
                          {SOURCE_LABELS[act.source] || act.source}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <TaskFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        categories={categories}
      />
    </div>
  );
}
