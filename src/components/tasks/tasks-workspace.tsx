"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  Copy,
  Edit3,
  Kanban,
  List,
  MoreHorizontal,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  TaskFormDialog,
  type CategoryOption,
  type EditableTaskData,
} from "@/components/tasks/task-form-dialog";
import { formatDateTimeInTz, type UrgencyBadgeInfo } from "@/lib/timezone";
import {
  PRIORITY_LABELS,
  RECURRENCE_LABELS,
  REMINDER_OFFSET_SHORT,
  STATUS_LABELS,
} from "@/lib/utils";

export interface WorkspaceTaskItem {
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
  source: "WEBSITE" | "WHATSAPP";
  createdAt: string;
  urgency: UrgencyBadgeInfo;
  recurringTask: {
    id: string;
    pattern: "DAILY" | "WEEKLY" | "BIWEEKLY" | "MONTHLY";
    interval: number;
    isActive: boolean;
  } | null;
}

interface TasksWorkspaceProps {
  heading: string;
  subheading: string;
  initialTasks: WorkspaceTaskItem[];
  categories: CategoryOption[];
  timezone: string;
  presetDeadlineFilter?: "all" | "today" | "upcoming" | "overdue" | "week";
}

const KANBAN_COLUMNS: Array<{
  status: WorkspaceTaskItem["status"];
  title: string;
  dotColor: string;
}> = [
  { status: "TODO", title: "Belum Dikerjakan", dotColor: "bg-slate-400" },
  { status: "IN_PROGRESS", title: "Sedang Dikerjakan", dotColor: "bg-blue-500" },
  { status: "COMPLETED", title: "Selesai", dotColor: "bg-emerald-500" },
  { status: "CANCELLED", title: "Dibatalkan", dotColor: "bg-rose-400" },
];

const PRIORITY_RANK: Record<string, number> = {
  URGENT: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

function priorityBadgeVariant(
  priority: WorkspaceTaskItem["priority"]
): "danger" | "warning" | "info" | "secondary" {
  if (priority === "URGENT") return "danger";
  if (priority === "HIGH") return "warning";
  if (priority === "MEDIUM") return "info";
  return "secondary";
}

function urgencyBadgeVariant(
  tone: UrgencyBadgeInfo["tone"]
): "danger" | "warning" | "success" | "info" | "secondary" {
  if (tone === "danger") return "danger";
  if (tone === "warning") return "warning";
  if (tone === "success") return "success";
  if (tone === "info") return "info";
  return "secondary";
}

export function TasksWorkspace({
  heading,
  subheading,
  initialTasks,
  categories,
  timezone,
  presetDeadlineFilter = "all",
}: TasksWorkspaceProps) {
  const router = useRouter();

  const [viewMode, setViewMode] = useState<"list" | "kanban">("list");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [deadlineFilter, setDeadlineFilter] = useState<string>(presetDeadlineFilter);
  const [sortBy, setSortBy] = useState<string>("deadline_asc");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [createOpen, setCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<EditableTaskData | null>(null);
  const [deletingTask, setDeletingTask] = useState<WorkspaceTaskItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredTasks = useMemo(() => {
    const now = Date.now();
    return initialTasks
      .filter((t) => {
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const matchTitle = t.title.toLowerCase().includes(q);
          const matchDesc = (t.description || "").toLowerCase().includes(q);
          if (!matchTitle && !matchDesc) return false;
        }

        if (statusFilter !== "ALL") {
          if (statusFilter === "OVERDUE") {
            if (!t.urgency.isOverdue) return false;
          } else if (t.status !== statusFilter) {
            return false;
          }
        }

        if (priorityFilter !== "ALL" && t.priority !== priorityFilter) {
          return false;
        }

        if (categoryFilter !== "ALL" && t.categoryId !== categoryFilter) {
          return false;
        }

        if (deadlineFilter !== "all") {
          const dMs = new Date(t.deadline).getTime();
          if (deadlineFilter === "overdue" && !t.urgency.isOverdue) return false;
          if (deadlineFilter === "today" && t.urgency.code !== "TODAY") return false;
          if (deadlineFilter === "upcoming" && dMs <= now) return false;
          if (
            deadlineFilter === "week" &&
            (dMs < now - 86400000 || dMs > now + 7 * 86400000)
          ) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "deadline_desc") {
          return new Date(b.deadline).getTime() - new Date(a.deadline).getTime();
        }
        if (sortBy === "priority_desc") {
          return (
            PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] ||
            new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
          );
        }
        if (sortBy === "created_desc") {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      });
  }, [
    initialTasks,
    search,
    statusFilter,
    priorityFilter,
    categoryFilter,
    deadlineFilter,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTasks = filteredTasks.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  async function handleToggleComplete(task: WorkspaceTaskItem, completed: boolean) {
    setBusyId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}/complete`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      });
      if (!res.ok) {
        toast.error("Gagal memperbarui status tugas.");
        return;
      }
      toast.success(
        completed
          ? "Tugas selesai! Pengingat terjadwal otomatis dibatalkan."
          : "Tugas dipulihkan menjadi aktif."
      );
      router.refresh();
    } catch {
      toast.error("Terjadi kendala koneksi.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleChangeStatus(
    taskId: string,
    nextStatus: WorkspaceTaskItem["status"]
  ) {
    setBusyId(taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        toast.error("Gagal memindahkan status tugas.");
        return;
      }
      toast.success(`Status diubah ke ${STATUS_LABELS[nextStatus]}.`);
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDuplicate(taskId: string) {
    setBusyId(taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}/duplicate`, {
        method: "POST",
      });
      if (!res.ok) {
        toast.error("Gagal menduplikasi tugas.");
        return;
      }
      toast.success("Tugas berhasil diduplikasi.");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDeleteTask() {
    if (!deletingTask) return;
    setBusyId(deletingTask.id);
    try {
      const res = await fetch(`/api/tasks/${deletingTask.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Gagal menghapus tugas.");
        return;
      }
      toast.success("Tugas berhasil dihapus.");
      setDeletingTask(null);
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setBusyId(null);
    }
  }

  function openEditDialog(task: WorkspaceTaskItem) {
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
      recurringTask: task.recurringTask
        ? {
            pattern: task.recurringTask.pattern,
            interval: task.recurringTask.interval,
          }
        : null,
    });
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {heading}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "list"
                  ? "bg-brand-soft text-brand-dark dark:bg-emerald-950 dark:text-emerald-300"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="h-4 w-4" />
              Daftar
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "kanban"
                  ? "bg-brand-soft text-brand-dark dark:bg-emerald-950 dark:text-emerald-300"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Kanban className="h-4 w-4" />
              Kanban
            </button>
          </div>

          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Tambah Tugas
          </Button>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cari judul atau deskripsi tugas..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filter Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="ALL">Semua Status</option>
              <option value="TODO">Belum Dikerjakan</option>
              <option value="IN_PROGRESS">Sedang Dikerjakan</option>
              <option value="COMPLETED">Selesai</option>
              <option value="CANCELLED">Dibatalkan</option>
              <option value="OVERDUE">Terlambat</option>
            </select>

            <select
              aria-label="Filter Prioritas"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
              className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="ALL">Semua Prioritas</option>
              <option value="URGENT">Mendesak</option>
              <option value="HIGH">Tinggi</option>
              <option value="MEDIUM">Sedang</option>
              <option value="LOW">Rendah</option>
            </select>

            <select
              aria-label="Filter Kategori"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Urutkan"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="deadline_asc">Deadline Terdekat</option>
              <option value="deadline_desc">Deadline Terjauh</option>
              <option value="priority_desc">Prioritas Tertinggi</option>
              <option value="created_desc">Terbaru Dibuat</option>
            </select>
          </div>

          {/* Quick deadline chips */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {[
              { id: "all", label: "Semua Waktu" },
              { id: "today", label: "Hari Ini" },
              { id: "week", label: "7 Hari Ke Depan" },
              { id: "upcoming", label: "Mendatang" },
              { id: "overdue", label: "Terlambat" },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setDeadlineFilter(chip.id);
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  deadlineFilter === chip.id
                    ? "bg-brand text-white"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {chip.label}
              </button>
            ))}
            <span className="ml-auto text-xs text-muted-foreground">
              Menampilkan <strong>{filteredTasks.length}</strong> tugas
            </span>
          </div>
        </CardContent>
      </Card>

      {/* CONTENT AREA */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="Tidak ada tugas yang cocok"
          description="Coba ubah filter pencarian atau tambahkan tugas baru agar semua aktivitasmu tercatat rapi."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Tambah Tugas Baru
            </Button>
          }
        />
      ) : viewMode === "list" ? (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {paginatedTasks.map((task) => {
              const isDone = task.status === "COMPLETED";
              return (
                <div
                  key={task.id}
                  className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:px-6"
                >
                  <div className="flex items-start gap-3.5">
                    <Checkbox
                      checked={isDone}
                      disabled={busyId === task.id}
                      onCheckedChange={(checked) =>
                        handleToggleComplete(task, Boolean(checked))
                      }
                      aria-label={`Tandai ${task.title} selesai`}
                      className="mt-1"
                    />

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditDialog(task)}
                          className={`text-left text-sm font-bold hover:text-brand sm:text-base ${
                            isDone
                              ? "text-muted-foreground line-through"
                              : "text-foreground"
                          }`}
                        >
                          {task.title}
                        </button>
                        <Badge variant={priorityBadgeVariant(task.priority)}>
                          {PRIORITY_LABELS[task.priority]}
                        </Badge>
                        {task.source === "WHATSAPP" && (
                          <Badge variant="default">WhatsApp</Badge>
                        )}
                        {task.recurringTask?.isActive && (
                          <Badge variant="outline" className="gap-1">
                            <Repeat className="h-3 w-3" />
                            {RECURRENCE_LABELS[task.recurringTask.pattern]}
                          </Badge>
                        )}
                      </div>

                      {task.description && (
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2.5 pt-0.5 text-xs text-muted-foreground">
                        {task.category && (
                          <span
                            className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: `${task.category.color}18`,
                              color: task.category.color,
                            }}
                          >
                            {task.category.name}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {formatDateTimeInTz(task.deadline, timezone, true)}
                        </span>
                        <span>&bull;</span>
                        <span>{STATUS_LABELS[task.status]}</span>
                        {task.reminderOffsets.length > 0 && (
                          <>
                            <span>&bull;</span>
                            <span>
                              Pengingat:{" "}
                              {task.reminderOffsets
                                .map((o) => REMINDER_OFFSET_SHORT[o] || o)
                                .join(", ")}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pl-8 sm:justify-end sm:pl-0">
                    <Badge variant={urgencyBadgeVariant(task.urgency.tone)}>
                      {task.urgency.label}
                    </Badge>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Aksi untuk ${task.title}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEditDialog(task)}>
                          <Edit3 className="h-4 w-4" />
                          Edit Tugas
                        </DropdownMenuItem>
                        {isDone ? (
                          <DropdownMenuItem
                            onClick={() => handleToggleComplete(task, false)}
                          >
                            <RotateCcw className="h-4 w-4" />
                            Pulihkan Tugas Aktif
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            onClick={() => handleToggleComplete(task, true)}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Tandai Selesai
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => handleDuplicate(task.id)}>
                          <Copy className="h-4 w-4" />
                          Duplikasi Tugas
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => setDeletingTask(task)}
                          className="text-red-600 focus:text-red-600 dark:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                          Hapus Tugas
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              );
            })}
          </CardContent>

          {/* PAGINATION */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-5 py-3.5 text-xs text-muted-foreground">
              <span>
                Halaman <strong>{safePage}</strong> dari <strong>{totalPages}</strong>
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          )}
        </Card>
      ) : (
        /* KANBAN VIEW */
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {KANBAN_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.status);
            return (
              <div
                key={col.status}
                className="flex flex-col rounded-2xl border border-border bg-muted/40 p-3.5"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${col.dotColor}`} />
                    <h2 className="text-sm font-extrabold text-foreground">
                      {col.title}
                    </h2>
                  </div>
                  <Badge variant="secondary">{colTasks.length}</Badge>
                </div>

                <div className="space-y-3">
                  {colTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                      Kosong
                    </div>
                  ) : (
                    colTasks.map((task) => (
                      <Card key={task.id} className="shadow-sm">
                        <CardContent className="space-y-3 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => openEditDialog(task)}
                              className="text-left text-sm font-bold text-foreground hover:text-brand"
                            >
                              {task.title}
                            </button>
                            <Badge variant={urgencyBadgeVariant(task.urgency.tone)}>
                              {task.urgency.label}
                            </Badge>
                          </div>

                          {task.description && (
                            <p className="line-clamp-2 text-xs text-muted-foreground">
                              {task.description}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={priorityBadgeVariant(task.priority)}>
                              {PRIORITY_LABELS[task.priority]}
                            </Badge>
                            {task.category && (
                              <span
                                className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                style={{
                                  backgroundColor: `${task.category.color}18`,
                                  color: task.category.color,
                                }}
                              >
                                {task.category.name}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                            <span>
                              {formatDateTimeInTz(task.deadline, timezone, false)}
                            </span>
                            <select
                              aria-label="Pindahkan status"
                              value={task.status}
                              disabled={busyId === task.id}
                              onChange={(e) =>
                                handleChangeStatus(
                                  task.id,
                                  e.target.value as WorkspaceTaskItem["status"]
                                )
                              }
                              className="rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-semibold text-foreground"
                            >
                              <option value="TODO">Belum Dikerjakan</option>
                              <option value="IN_PROGRESS">Sedang Dikerjakan</option>
                              <option value="COMPLETED">Selesai</option>
                              <option value="CANCELLED">Dibatalkan</option>
                            </select>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE DIALOG */}
      <TaskFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        categories={categories}
      />

      {/* EDIT DIALOG */}
      <TaskFormDialog
        open={Boolean(editingTask)}
        onOpenChange={(open) => {
          if (!open) setEditingTask(null);
        }}
        categories={categories}
        initialTask={editingTask}
      />

      {/* DELETE CONFIRMATION DIALOG */}
      <AlertDialog
        open={Boolean(deletingTask)}
        onOpenChange={(open) => {
          if (!open) setDeletingTask(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Tugas Ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Tugas <strong>&ldquo;{deletingTask?.title}&rdquo;</strong> beserta seluruh jadwal pengingatnya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteTask}>
              Ya, Hapus Tugas
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
