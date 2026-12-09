"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { signOut } from "next-auth/react";
import {
  Download,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { SUPPORTED_TIMEZONES } from "@/lib/timezone";
import type { CategoryOption } from "@/components/tasks/task-form-dialog";

interface SettingsClientProps {
  categories: CategoryOption[];
  whatsappConnected: boolean;
  whatsappPhoneMasked: string | null;
  settings: {
    theme: string;
    language: string;
    timezone: string;
    defaultCategoryId: string | null;
    defaultPriority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    defaultReminderOffsets: string[];
    defaultReminderHour: number;
    inAppNotifications: boolean;
    whatsappNotifications: boolean;
  };
}

export function SettingsClient({
  categories,
  whatsappConnected,
  whatsappPhoneMasked,
  settings,
}: SettingsClientProps) {
  const router = useRouter();
  const { setTheme } = useTheme();

  const [themeChoice, setThemeChoice] = useState(settings.theme || "system");
  const [language, setLanguage] = useState(settings.language || "id");
  const [timezone, setTimezone] = useState(settings.timezone || "Asia/Jakarta");
  const [defaultCategoryId, setDefaultCategoryId] = useState(
    settings.defaultCategoryId || categories[0]?.id || ""
  );
  const [defaultPriority, setDefaultPriority] = useState(settings.defaultPriority);
  const [reminderOffsets, setReminderOffsets] = useState<string[]>(
    settings.defaultReminderOffsets?.length ? settings.defaultReminderOffsets : ["H_2"]
  );
  const [inAppNotifications, setInAppNotifications] = useState(
    settings.inAppNotifications
  );
  const [whatsappNotifications, setWhatsappNotifications] = useState(
    settings.whatsappNotifications
  );
  const [saving, setSaving] = useState(false);

  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  function toggleOffset(code: string) {
    setReminderOffsets((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (reminderOffsets.length === 0) {
      toast.error("Pilih minimal satu jadwal pengingat bawaan.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/user/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme: themeChoice,
          language,
          timezone,
          defaultCategoryId: defaultCategoryId || null,
          defaultPriority,
          defaultReminderOffsets: reminderOffsets,
          inAppNotifications,
          whatsappNotifications,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error?.message || "Gagal menyimpan pengaturan.");
        return;
      }

      setTheme(themeChoice);
      toast.success("Pengaturan aplikasi & persetujuan notifikasi disimpan!");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnectWhatsApp() {
    setDisconnecting(true);
    try {
      const res = await fetch("/api/whatsapp/disconnect", { method: "POST" });
      if (!res.ok) {
        toast.error("Gagal memutus koneksi WhatsApp.");
        return;
      }
      toast.success("Koneksi WhatsApp berhasil diputuskan.");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setDisconnecting(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmText !== "HAPUS AKUN") {
      toast.error("Ketik 'HAPUS AKUN' secara persis untuk mengonfirmasi.");
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "HAPUS AKUN" }),
      });

      if (!res.ok) {
        toast.error("Gagal menghapus akun.");
        setDeleting(false);
        return;
      }

      toast.success("Akun Anda telah dihapus permanen.");
      await signOut({ callbackUrl: "/" });
    } catch {
      toast.error("Gagal menghubungi server.");
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          Pengaturan Aplikasi &amp; Privasi
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Sesuaikan tampilan, zona waktu, preferensi pengingat bawaan, dan kendali privasi akunmu.
        </p>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Preferensi Tampilan &amp; Tugas Bawaan</CardTitle>
            <CardDescription>
              Pengaturan ini digunakan setiap kali kamu membuat tugas baru lewat web maupun WhatsApp.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="set-theme">Tema Aplikasi</Label>
                <select
                  id="set-theme"
                  value={themeChoice}
                  onChange={(e) => setThemeChoice(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="light">Mode Terang</option>
                  <option value="dark">Mode Gelap</option>
                  <option value="system">Ikuti Sistem Perangkat</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-lang">Bahasa Aplikasi</Label>
                <select
                  id="set-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="id">Bahasa Indonesia (Default)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-tz">Zona Waktu</Label>
                <select
                  id="set-tz"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground"
                >
                  {SUPPORTED_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-cat">Kategori Bawaan</Label>
                <select
                  id="set-cat"
                  value={defaultCategoryId}
                  onChange={(e) => setDefaultCategoryId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-prio">Prioritas Bawaan</Label>
                <select
                  id="set-prio"
                  value={defaultPriority}
                  onChange={(e) =>
                    setDefaultPriority(
                      e.target.value as "LOW" | "MEDIUM" | "HIGH" | "URGENT"
                    )
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="LOW">Rendah</option>
                  <option value="MEDIUM">Sedang</option>
                  <option value="HIGH">Tinggi</option>
                  <option value="URGENT">Mendesak</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Label>Jadwal Pengingat Otomatis Bawaan</Label>
              <div className="flex flex-wrap gap-4 pt-1">
                {[
                  { id: "H_7", label: "H-7" },
                  { id: "H_3", label: "H-3" },
                  { id: "H_2", label: "H-2 (Rekomendasi)" },
                  { id: "H_1", label: "H-1" },
                  { id: "H_0", label: "Hari H" },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium"
                  >
                    <Checkbox
                      checked={reminderOffsets.includes(opt.id)}
                      onCheckedChange={() => toggleOffset(opt.id)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-brand" />
              Persetujuan &amp; Saluran Notifikasi
            </CardTitle>
            <CardDescription>
              Kelola izin pengiriman pengingat tugas ke akunmu. Setiap perubahan persetujuan dicatat secara transparan.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-border p-4">
              <div>
                <p className="text-sm font-bold text-foreground">
                  Notifikasi Dalam Aplikasi (In-App)
                </p>
                <p className="text-xs text-muted-foreground">
                  Tampilkan pengingat deadline di Pusat Notifikasi dashboard.
                </p>
              </div>
              <Switch
                checked={inAppNotifications}
                onCheckedChange={setInAppNotifications}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border p-4">
              <div>
                <p className="text-sm font-bold text-foreground">
                  Pengingat Pesan WhatsApp
                </p>
                <p className="text-xs text-muted-foreground">
                  Kirim pengingat tugas terjadwal ke nomor WhatsApp yang tertaut.
                </p>
              </div>
              <Switch
                checked={whatsappNotifications}
                onCheckedChange={setWhatsappNotifications}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Simpan Pengaturan
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* PRIVACY & DATA CONTROL */}
      <Card>
        <CardHeader>
          <CardTitle>Privasi, Ekspor Data &amp; Penghapusan Akun</CardTitle>
          <CardDescription>
            Kamu memegang kendali penuh atas data pribadi dan integrasi WhatsApp-mu.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-bold text-foreground">
                Ekspor Data Pribadi (JSON)
              </p>
              <p className="text-xs text-muted-foreground">
                Unduh salinan seluruh profil, tugas, kategori, pengingat, dan riwayat persetujuanmu.
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <a href="/api/user/export" download>
                <Download className="h-4 w-4" />
                Unduh Data Saya
              </a>
            </Button>
          </div>

          {whatsappConnected && (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-bold text-foreground">
                  Putuskan Tautan WhatsApp ({whatsappPhoneMasked})
                </p>
                <p className="text-xs text-muted-foreground">
                  Hentikan seluruh pengingat dan interaksi bot pada nomor WhatsApp ini.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDisconnectWhatsApp}
                disabled={disconnecting}
              >
                <Unlink className="h-4 w-4" />
                Putuskan WhatsApp
              </Button>
            </div>
          )}

          <div className="flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50/50 p-4 dark:border-red-900/50 dark:bg-red-950/20 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-bold text-red-700 dark:text-red-400">
                Hapus Akun Permanen
              </p>
              <p className="text-xs text-muted-foreground">
                Menghapus seluruh akun, tugas, pengingat, dan tautan WhatsApp secara permanen sesuai kebijakan retensi data.
              </p>
            </div>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  <Trash2 className="h-4 w-4" />
                  Hapus Akun
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Konfirmasi Penghapusan Akun</AlertDialogTitle>
                  <AlertDialogDescription>
                    Tindakan ini bersifat permanen. Ketik{" "}
                    <strong className="text-foreground">HAPUS AKUN</strong> di bawah ini untuk melanjutkan.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <Input
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="Ketik HAPUS AKUN"
                />
                <AlertDialogFooter>
                  <AlertDialogCancel>Batal</AlertDialogCancel>
                  <Button
                    variant="destructive"
                    disabled={deleteConfirmText !== "HAPUS AKUN" || deleting}
                    onClick={handleDeleteAccount}
                  >
                    {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Hapus Permanen
                  </Button>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
