"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from "date-fns";
import { id as idLocale } from "date-fns/locale";
import {
  BellRing,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  TaskFormDialog,
  type CategoryOption,
  type EditableTaskData,
} from "@/components/tasks/task-form-dialog";
import { formatDateTimeInTz, type UrgencyBadgeInfo } from "@/lib/timezone";
import { PRIORITY_LABELS, REMINDER_OFFSET_SHORT } from "@/lib/utils";

interface CalendarTask {
  id: string;
  title: string;
  description: string | null;
  categoryId: string | null;
  category: { id: string; name: string; color: string } | null;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "TODO" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  deadline: string;
  deadlineDateLocal: string;
  deadlineTimeLocal: string;
  reminderOffsets: string[];
  urgency: UrgencyBadgeInfo;
}

interface CalendarReminder {
  id: string;
  offsetType: string;
  channel: string;
  scheduledAt: string;
  taskTitle: string;
}

interface SmartCalendarClientProps {
  tasks: CalendarTask[];
  reminders: CalendarReminder[];
  categories: CategoryOption[];
  timezone: string;
  todayDateLocal: string;
}

type CalendarView = "month" | "week" | "day" | "agenda";

const DAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function SmartCalendarClient({
  tasks,
  reminders,
  categories,
  timezone,
  todayDateLocal,
}: SmartCalendarClientProps) {
  const router = useRouter();
  const [view, setView] = useState<CalendarView>("month");
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date(`${todayDateLocal}T12:00:00`));
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedDateStr, setSelectedDateStr] = useState<string>(todayDateLocal);
  const [editingTask, setEditingTask] = useState<EditableTaskData | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (categoryFilter !== "ALL" && t.categoryId !== categoryFilter) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      return true;
    });
  }, [tasks, categoryFilter, priorityFilter]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, CalendarTask[]>();
    for (const t of filteredTasks) {
      const list = map.get(t.deadlineDateLocal) || [];
      list.push(t);
      map.set(t.deadlineDateLocal, list);
    }
    return map;
  }, [filteredTasks]);

  function navigatePrev() {
    if (view === "month") setCursorDate((d) => subMonths(d, 1));
    else if (view === "week") setCursorDate((d) => subWeeks(d, 1));
    else setCursorDate((d) => subDays(d, 1));
  }

  function navigateNext() {
    if (view === "month") setCursorDate((d) => addMonths(d, 1));
    else if (view === "week") setCursorDate((d) => addWeeks(d, 1));
    else setCursorDate((d) => addDays(d, 1));
  }

  function jumpToToday() {
    setCursorDate(new Date(`${todayDateLocal}T12:00:00`));
  }

  function handleDateCellClick(dateStr: string) {
    setSelectedDateStr(dateStr);
    setCreateOpen(true);
  }

  function handleTaskChipClick(e: React.MouseEvent, task: CalendarTask) {
    e.stopPropagation();
    setEditingTask({
      id: task.id,
      title: task.title,
      description: task.description,
      categoryId: task.categoryId,
      priority: task.priority,
      status: task.status,
      deadlineDateLocal: task.deadlineDateLocal,
      deadlineTimeLocal: task.deadlineTimeLocal,
      reminderOffsets: task.reminderOffsets,
    });
  }

  async function handleDropOnDate(targetDateStr: string) {
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.deadlineDateLocal === targetDateStr) return;

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deadlineDate: targetDateStr,
          deadlineTime: task.deadlineTimeLocal,
        }),
      });

      if (!res.ok) {
        toast.error("Gagal menjadwalkan ulang deadline.");
        return;
      }

      toast.success(
        `Deadline "${task.title}" dipindahkan ke ${targetDateStr} & jadwal pengingat diperbarui.`
      );
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    }
  }

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursorDate), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursorDate, { weekStartsOn: 1 });
    const end = endOfWeek(cursorDate, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursorDate]);

  const cursorDateStr = format(cursorDate, "yyyy-MM-dd");

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Kalender Pintar
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Klik tanggal untuk menambah tugas, klik tugas untuk detail, atau geser tugas untuk mengubah deadline &amp; pengingat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href="/api/tasks/export/ics" download>
              <Download className="h-4 w-4" />
              Ekspor .ICS
            </a>
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setSelectedDateStr(todayDateLocal);
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Tambah Tugas
          </Button>
        </div>
      </div>

      {/* CONTROLS BAR */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-3 p-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="icon" onClick={navigatePrev} aria-label="Sebelumnya">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={jumpToToday}>
              Hari Ini
            </Button>
            <Button variant="outline" size="icon" onClick={navigateNext} aria-label="Berikutnya">
              <ChevronRight className="h-4 w-4" />
            </Button>
            <h2 className="ml-2 text-base font-extrabold capitalize text-foreground sm:text-lg">
              {format(
                cursorDate,
                view === "day" ? "EEEE, d MMMM yyyy" : "MMMM yyyy",
                { locale: idLocale }
              )}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter Kategori Kalender"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Prioritas Kalender"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground"
            >
              <option value="ALL">Semua Prioritas</option>
              <option value="URGENT">Mendesak</option>
              <option value="HIGH">Tinggi</option>
              <option value="MEDIUM">Sedang</option>
              <option value="LOW">Rendah</option>
            </select>

            <div className="inline-flex rounded-xl border border-border bg-muted/60 p-1">
              {(
                [
                  { id: "month", label: "Bulanan" },
                  { id: "week", label: "Mingguan" },
                  { id: "day", label: "Harian" },
                  { id: "agenda", label: "Agenda" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    view === tab.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* CALENDAR VIEWPORT */}
        <div className="xl:col-span-9">
          {view === "month" && (
            <Card>
              <CardContent className="p-3 sm:p-4">
                <div className="grid grid-cols-7 gap-1 pb-2 text-center text-xs font-bold text-muted-foreground">
                  {DAY_HEADERS.map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {monthDays.map((day) => {
                    const dateStr = format(day, "yyyy-MM-dd");
                    const dayTasks = tasksByDate.get(dateStr) || [];
                    const isCurrentMonth = isSameMonth(day, cursorDate);
                    const isToday = dateStr === todayDateLocal;

                    return (
                      <div
                        key={dateStr}
                        onClick={() => handleDateCellClick(dateStr)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropOnDate(dateStr)}
                        className={`min-h-[96px] cursor-pointer rounded-xl border p-1.5 transition-colors sm:min-h-[116px] sm:p-2 ${
                          isToday
                            ? "border-brand bg-brand-soft/30 dark:bg-emerald-950/30"
                            : isCurrentMonth
                            ? "border-border bg-card hover:bg-muted/40"
                            : "border-border/50 bg-muted/25 opacity-55"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                              isToday
                                ? "bg-brand text-white"
                                : "text-foreground"
                            }`}
                          >
                            {format(day, "d")}
                          </span>
                          {dayTasks.length > 0 && (
                            <span className="text-[10px] font-semibold text-muted-foreground">
                              {dayTasks.length}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 space-y-1">
                          {dayTasks.slice(0, 3).map((t) => {
                            const bg = t.category?.color || "#16A34A";
                            return (
                              <button
                                key={t.id}
                                type="button"
                                draggable
                                onDragStart={() => setDraggedTaskId(t.id)}
                                onClick={(e) => handleTaskChipClick(e, t)}
                                className={`block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-semibold transition-opacity hover:opacity-85 ${
                                  t.status === "COMPLETED" ? "line-through opacity-60" : ""
                                }`}
                                style={{
                                  backgroundColor: `${bg}22`,
                                  color: bg,
                                }}
                                title={`${t.title} (${t.deadlineTimeLocal})`}
                              >
                                {t.title}
                              </button>
                            );
                          })}
                          {dayTasks.length > 3 && (
                            <p className="px-1 text-[10px] font-semibold text-muted-foreground">
                              +{dayTasks.length - 3} lainnya
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {view === "week" && (
            <div className="grid gap-3 sm:grid-cols-7">
              {weekDays.map((day) => {
                const dateStr = format(day, "yyyy-MM-dd");
                const dayTasks = tasksByDate.get(dateStr) || [];
                const isToday = dateStr === todayDateLocal;

                return (
                  <Card
                    key={dateStr}
                    onClick={() => handleDateCellClick(dateStr)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOnDate(dateStr)}
                    className={`cursor-pointer ${
                      isToday ? "border-brand" : ""
                    }`}
                  >
                    <CardContent className="min-h-[260px] p-3">
                      <div className="border-b border-border pb-2 text-center">
                        <p className="text-xs font-semibold capitalize text-muted-foreground">
                          {format(day, "EEE", { locale: idLocale })}
                        </p>
                        <p
                          className={`mx-auto mt-1 flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold ${
                            isToday ? "bg-brand text-white" : "text-foreground"
                          }`}
                        >
                          {format(day, "d")}
                        </p>
                      </div>
                      <div className="mt-3 space-y-2">
                        {dayTasks.map((t) => {
                          const bg = t.category?.color || "#16A34A";
                          return (
                            <button
                              key={t.id}
                              type="button"
                              draggable
                              onDragStart={() => setDraggedTaskId(t.id)}
                              onClick={(e) => handleTaskChipClick(e, t)}
                              className="w-full rounded-lg border border-border bg-background p-2 text-left text-xs shadow-sm hover:border-brand"
                            >
                              <p className="truncate font-bold text-foreground">
                                {t.title}
                              </p>
                              <p
                                className="mt-0.5 text-[10px] font-semibold"
                                style={{ color: bg }}
                              >
                                {t.deadlineTimeLocal} &bull; {t.category?.name || "Umum"}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {view === "day" && (
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <h3 className="text-base font-extrabold capitalize text-foreground">
                    Jadwal {format(cursorDate, "EEEE, d MMMM yyyy", { locale: idLocale })}
                  </h3>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDateCellClick(cursorDateStr)}
                  >
                    <Plus className="h-4 w-4" />
                    Tambah di Tanggal Ini
                  </Button>
                </div>
                <div className="mt-4 space-y-3">
                  {(tasksByDate.get(cursorDateStr) || []).length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      Tidak ada tugas pada tanggal ini.
                    </p>
                  ) : (
                    (tasksByDate.get(cursorDateStr) || []).map((t) => (
                      <div
                        key={t.id}
                        onClick={(e) => handleTaskChipClick(e, t)}
                        className="flex cursor-pointer items-center justify-between rounded-xl border border-border p-4 hover:bg-muted/40"
                      >
                        <div>
                          <p className="text-sm font-bold text-foreground">
                            {t.title}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Pukul {t.deadlineTimeLocal} &bull; Prioritas{" "}
                            {PRIORITY_LABELS[t.priority]}
                          </p>
                        </div>
                        <Badge variant="default">{t.urgency.label}</Badge>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {view === "agenda" && (
            <Card>
              <CardContent className="divide-y divide-border p-5">
                {filteredTasks.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada agenda tugas yang terjadwal.
                  </p>
                ) : (
                  filteredTasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={(e) => handleTaskChipClick(e, t)}
                      className="flex cursor-pointer flex-col justify-between gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-bold text-foreground">
                          {t.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatDateTimeInTz(t.deadline, timezone, true)} &bull;{" "}
                          {t.category?.name || "Umum"}
                        </p>
                      </div>
                      <Badge variant="outline">{t.urgency.label}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* RIGHT: UPCOMING REMINDERS IN CALENDAR */}
        <div className="space-y-4 xl:col-span-3">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-brand" />
                <h3 className="text-sm font-extrabold text-foreground">
                  Pengingat Terjadwal
                </h3>
              </div>

              {reminders.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Belum ada pengingat aktif dalam antrean.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {reminders.map((r) => (
                    <li
                      key={r.id}
                      className="rounded-xl border border-border bg-background p-3 text-xs"
                    >
                      <p className="truncate font-bold text-foreground">
                        {r.taskTitle}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {formatDateTimeInTz(r.scheduledAt, timezone, true)}
                      </p>
                      <Badge variant="default" className="mt-1.5 text-[10px]">
                        {REMINDER_OFFSET_SHORT[r.offsetType] || r.offsetType} &bull;{" "}
                        {r.channel === "WHATSAPP" ? "WhatsApp" : "Aplikasi"}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 text-xs text-muted-foreground">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <CalendarIcon className="h-4 w-4 text-brand" />
                Tips Kalender
              </div>
              <p className="mt-2 leading-relaxed">
                Geser (drag &amp; drop) kartu tugas antar tanggal pada tampilan Bulanan atau Mingguan untuk memindahkan deadline. Seluruh jadwal pengingat H-2 akan disesuaikan otomatis.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <TaskFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        categories={categories}
        defaultDate={selectedDateStr}
      />

      <TaskFormDialog
        open={Boolean(editingTask)}
        onOpenChange={(open) => {
          if (!open) setEditingTask(null);
        }}
        categories={categories}
        initialTask={editingTask}
      />
    </div>
  );
}
