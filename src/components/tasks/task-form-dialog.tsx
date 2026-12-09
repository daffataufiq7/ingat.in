"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export interface CategoryOption {
  id: string;
  name: string;
  color: string;
}

export interface EditableTaskData {
  id: string;
  title: string;
  description?: string | null;
  categoryId?: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "TODO" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  deadlineDateLocal: string;
  deadlineTimeLocal: string;
  reminderOffsets: string[];
  recurringTask?: {
    pattern: "DAILY" | "WEEKLY" | "BIWEEKLY" | "MONTHLY";
    interval?: number;
  } | null;
}

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: CategoryOption[];
  initialTask?: EditableTaskData | null;
  defaultDate?: string;
  onSuccess?: () => void;
}

const REMINDER_CHOICES = [
  { id: "H_7", label: "H-7" },
  { id: "H_3", label: "H-3" },
  { id: "H_2", label: "H-2 (Default)" },
  { id: "H_1", label: "H-1" },
  { id: "H_0", label: "Hari H" },
];

function getDefaultDeadlineDate(): string {
  const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function TaskFormDialog({
  open,
  onOpenChange,
  categories,
  initialTask,
  defaultDate,
  onSuccess,
}: TaskFormDialogProps) {
  const router = useRouter();
  const isEditing = Boolean(initialTask?.id);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH" | "URGENT">("MEDIUM");
  const [status, setStatus] = useState<"TODO" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED">("TODO");
  const [deadlineDate, setDeadlineDate] = useState(getDefaultDeadlineDate());
  const [deadlineTime, setDeadlineTime] = useState("23:59");
  const [reminderOffsets, setReminderOffsets] = useState<string[]>(["H_2"]);
  const [recurrencePattern, setRecurrencePattern] = useState<string>("NONE");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialTask) {
      setTitle(initialTask.title);
      setDescription(initialTask.description || "");
      setCategoryId(initialTask.categoryId || categories[0]?.id || "");
      setPriority(initialTask.priority);
      setStatus(initialTask.status);
      setDeadlineDate(initialTask.deadlineDateLocal);
      setDeadlineTime(initialTask.deadlineTimeLocal || "23:59");
      setReminderOffsets(
        initialTask.reminderOffsets?.length ? initialTask.reminderOffsets : ["H_2"]
      );
      setRecurrencePattern(initialTask.recurringTask?.pattern || "NONE");
    } else {
      setTitle("");
      setDescription("");
      setCategoryId(categories[0]?.id || "");
      setPriority("MEDIUM");
      setStatus("TODO");
      setDeadlineDate(defaultDate || getDefaultDeadlineDate());
      setDeadlineTime("23:59");
      setReminderOffsets(["H_2"]);
      setRecurrencePattern("NONE");
    }
  }, [open, initialTask, defaultDate, categories]);

  function toggleReminder(code: string) {
    setReminderOffsets((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Judul tugas wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        categoryId: categoryId || null,
        priority,
        status,
        deadlineDate,
        deadlineTime,
        reminderOffsets: reminderOffsets.length > 0 ? reminderOffsets : ["H_2"],
        recurrence:
          recurrencePattern !== "NONE"
            ? {
                pattern: recurrencePattern,
                interval: 1,
              }
            : null,
      };

      const url = isEditing ? `/api/tasks/${initialTask!.id}` : "/api/tasks";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error?.message || "Gagal menyimpan tugas.");
        setSubmitting(false);
        return;
      }

      toast.success(
        isEditing ? "Tugas berhasil diperbarui!" : "Tugas baru berhasil ditambahkan!"
      );
      onOpenChange(false);
      router.refresh();
      onSuccess?.();
    } catch {
      toast.error("Terjadi kesalahan koneksi saat menyimpan tugas.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Detail Tugas" : "Tambah Tugas Baru"}
          </DialogTitle>
          <DialogDescription>
            Pengingat otomatis akan disesuaikan berdasarkan deadline dan zona waktumu.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Judul Tugas *</Label>
            <Input
              id="task-title"
              placeholder="Contoh: UAS PPKn membuat esai"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Deskripsi (Opsional)</Label>
            <Textarea
              id="task-desc"
              placeholder="Tambahkan catatan, tautan referensi, atau rincian pengerjaan..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-category">Kategori</Label>
              <select
                id="task-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-priority">Prioritas</Label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as "LOW" | "MEDIUM" | "HIGH" | "URGENT")
                }
                className="flex h-10 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="LOW">Rendah</option>
                <option value="MEDIUM">Sedang</option>
                <option value="HIGH">Tinggi</option>
                <option value="URGENT">Mendesak</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-status">Status</Label>
              <select
                id="task-status"
                value={status}
                onChange={(e) =>
                  setStatus(
                    e.target.value as
                      | "TODO"
                      | "IN_PROGRESS"
                      | "COMPLETED"
                      | "CANCELLED"
                  )
                }
                className="flex h-10 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="TODO">Belum Dikerjakan</option>
                <option value="IN_PROGRESS">Sedang Dikerjakan</option>
                <option value="COMPLETED">Selesai</option>
                <option value="CANCELLED">Dibatalkan</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-date">Tanggal Deadline *</Label>
              <Input
                id="task-date"
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-time">Jam Deadline</Label>
              <Input
                id="task-time"
                type="time"
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-recurrence">Perulangan</Label>
              <select
                id="task-recurrence"
                value={recurrencePattern}
                onChange={(e) => setRecurrencePattern(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="NONE">Tidak Berulang</option>
                <option value="DAILY">Harian</option>
                <option value="WEEKLY">Mingguan</option>
                <option value="BIWEEKLY">Dua Mingguan</option>
                <option value="MONTHLY">Bulanan</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3.5">
            <Label className="text-xs font-semibold">
              Jadwal Pengingat Otomatis (dikirim sekitar pukul 08.00 waktu lokal)
            </Label>
            <div className="flex flex-wrap gap-3 pt-1">
              {REMINDER_CHOICES.map((choice) => {
                const checked = reminderOffsets.includes(choice.id);
                return (
                  <label
                    key={choice.id}
                    className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleReminder(choice.id)}
                    />
                    <span>{choice.label}</span>
                  </label>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Jika deadline kurang dari 2 hari lagi, sistem otomatis menjadwalkan slot pengingat terdekat yang masih tersedia.
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : isEditing ? (
                <>
                  <Save className="h-4 w-4" />
                  Simpan Perubahan
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Tambah Tugas
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
