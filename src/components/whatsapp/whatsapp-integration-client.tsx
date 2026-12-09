"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  FlaskConical,
  Link2,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateTimeInTz } from "@/lib/timezone";
import { REMINDER_OFFSET_SHORT } from "@/lib/utils";

interface WhatsAppPageProps {
  timezone: string;
  data: {
    capabilities: {
      whatsappMode: "meta" | "mock";
      isSimulationMode: boolean;
      nlpMode: string;
      geminiConfigured: boolean;
      officialWhatsAppNumber: string;
    };
    connection: {
      status: string;
      connected: boolean;
      phoneMasked: string;
      rawPhoneForSimulator: string | null;
      connectedAt: string;
      remindersEnabled: boolean;
      commandRepliesEnabled: boolean;
    } | null;
    messageLogs: Array<{
      id: string;
      direction: "INBOUND" | "OUTBOUND";
      provider: string;
      detectedIntent: string | null;
      sanitizedSummary: string;
      deliveryStatus: string;
      errorMessage: string | null;
      createdAt: string;
    }>;
    reminderDeliveries: Array<{
      id: string;
      offsetType: string;
      scheduledAt: string;
      status: string;
      sentAt: string | null;
      lastError: string | null;
      taskTitle: string;
    }>;
  };
}

const EXAMPLE_COMMANDS = [
  "Catat tugas UAS PPKn membuat esai, deadline tanggal 15 Desember jam 23.59, ingatkan H-2.",
  "Catat tugas matematika besok jam 10 pagi",
  "Tambahkan tugas laporan magang Jumat depan",
  "Ingatkan bayar kos tanggal 5",
  "Daftar tugas",
  "Tugas hari ini",
  "Deadline terdekat",
  "Selesaikan tugas matematika",
  "Ubah deadline laporan menjadi hari Jumat",
  "Hapus tugas matematika",
  "Tunda pengingat",
  "Bantuan",
];

export function WhatsAppIntegrationClient({ timezone, data }: WhatsAppPageProps) {
  const router = useRouter();
  const { capabilities, connection } = data;

  const [phoneInput, setPhoneInput] = useState("");
  const [generatingCode, setGeneratingCode] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<{
    code: string;
    expiresAt: string;
    normalizedPhone: string;
    phoneMasked: string;
  } | null>(null);

  const [remindersEnabled, setRemindersEnabled] = useState(
    connection?.remindersEnabled ?? true
  );
  const [testingPing, setTestingPing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  // Local Mock Simulator state
  const [simMessage, setSimMessage] = useState("");
  const [simSending, setSimSending] = useState(false);
  const [lastBotReply, setLastBotReply] = useState<string | null>(null);

  async function handleGenerateLinkCode(e: React.FormEvent) {
    e.preventDefault();
    if (!phoneInput.trim()) return;
    setGeneratingCode(true);

    try {
      const res = await fetch("/api/whatsapp/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: phoneInput.trim() }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error?.message || "Gagal membuat kode penautan.");
        return;
      }

      setGeneratedLink({
        code: json.data.code,
        expiresAt: json.data.expiresAt,
        normalizedPhone: json.data.normalizedPhone,
        phoneMasked: json.data.phoneMasked,
      });
      toast.success("Kode penautan sekali pakai berhasil dibuat!");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setGeneratingCode(false);
    }
  }

  async function handleTogglePreference(enabled: boolean) {
    setRemindersEnabled(enabled);
    try {
      const res = await fetch("/api/whatsapp/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ remindersEnabled: enabled }),
      });
      if (!res.ok) {
        setRemindersEnabled(!enabled);
        toast.error("Gagal menyimpan preferensi notifikasi.");
        return;
      }
      toast.success(
        enabled
          ? "Pengingat WhatsApp diaktifkan."
          : "Pengingat WhatsApp dinonaktifkan."
      );
      router.refresh();
    } catch {
      setRemindersEnabled(!enabled);
      toast.error("Gagal menghubungi server.");
    }
  }

  async function handleSendTestPing() {
    setTestingPing(true);
    try {
      const res = await fetch("/api/whatsapp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ping" }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error?.message || "Gagal mengirim pesan uji.");
        return;
      }
      setLastBotReply(json.data.renderedPreview);
      toast.success("Pesan uji berhasil dikirim!");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setTestingPing(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      const res = await fetch("/api/whatsapp/disconnect", { method: "POST" });
      if (!res.ok) {
        toast.error("Gagal memutus koneksi WhatsApp.");
        return;
      }
      setGeneratedLink(null);
      setLastBotReply(null);
      toast.success("Koneksi WhatsApp berhasil diputuskan.");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setDisconnecting(false);
    }
  }

  async function handleSendSimulatedChat(customText?: string) {
    const textToSend = (customText ?? simMessage).trim();
    if (!textToSend) return;

    setSimSending(true);
    try {
      const res = await fetch("/api/whatsapp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "simulate_inbound",
          message: textToSend,
          senderPhone:
            generatedLink?.normalizedPhone ||
            connection?.rawPhoneForSimulator ||
            undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error?.message || "Simulasi pesan gagal.");
        return;
      }

      setLastBotReply(json.data.replyText);
      if (!customText) setSimMessage("");
      if (json.data.intent === "LINK_ACCOUNT") {
        setGeneratedLink(null);
      }
      toast.success("Pesan diproses oleh Asisten WhatsApp Ingat.in!");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSimSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* PAGE HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Integrasi WhatsApp
            </h1>
            <Badge variant={capabilities.isSimulationMode ? "warning" : "success"}>
              {capabilities.isSimulationMode
                ? "Mode Simulasi Lokal (Mock Provider)"
                : "Meta WhatsApp Cloud API (Produksi)"}
            </Badge>
            <Badge variant="info">
              {capabilities.geminiConfigured
                ? "NLP: Rule-Based + Gemini AI"
                : "NLP: Rule-Based Bahasa Indonesia"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Hubungkan nomor WhatsApp-mu untuk mencatat tugas langsung lewat chat dan menerima pengingat otomatis H-2.
          </p>
        </div>
      </div>

      {/* CLEAR SIMULATION VS PRODUCTION BANNER */}
      {capabilities.isSimulationMode && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/75 p-4 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1">
            <p className="font-bold">
              Mode Simulasi Pengembangan Aktif (Tanpa Biaya / Tanpa Kredensial Meta)
            </p>
            <p className="leading-relaxed opacity-90">
              Kredensial Meta WhatsApp Cloud API belum dikonfigurasi pada environment server. Seluruh alur penautan kode sekali pakai, pemrosesan bahasa alami bahasa Indonesia, pembuatan tugas, dan pengiriman pengingat dapat diuji langsung melalui <strong>Simulator Chat WhatsApp</strong> di halaman ini.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: CONNECTION STATUS & LINKING FLOW */}
        <div className="space-y-6 lg:col-span-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-lg">
                <span className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-brand" />
                  Status Koneksi WhatsApp
                </span>
                <Badge variant={connection?.connected ? "success" : "secondary"}>
                  {connection?.connected ? "Terhubung" : "Belum Terhubung"}
                </Badge>
              </CardTitle>
              <CardDescription>
                Kamu tidak perlu menjadikan akun pribadimu sebagai sesi bot. Cukup tautkan nomormu ke nomor resmi Ingat.in.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {connection?.connected ? (
                <>
                  <div className="rounded-2xl border border-emerald-200 bg-brand-soft/45 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-brand-dark dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      Nomor Tertaut: {connection.phoneMasked}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Terhubung sejak{" "}
                      {formatDateTimeInTz(connection.connectedAt, timezone, true)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-border p-3.5">
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        Terima Pengingat Tugas di WhatsApp
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Kirim pengingat terjadwal (H-2, H-1, dst.) ke nomor ini.
                      </p>
                    </div>
                    <Switch
                      checked={remindersEnabled}
                      onCheckedChange={handleTogglePreference}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSendTestPing}
                      disabled={testingPing}
                    >
                      {testingPing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      Kirim Pesan Uji
                    </Button>

                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleDisconnect}
                      disabled={disconnecting}
                    >
                      {disconnecting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Unlink className="h-4 w-4" />
                      )}
                      Putuskan Koneksi
                    </Button>
                  </div>
                </>
              ) : (
                <form onSubmit={handleGenerateLinkCode} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="wa-phone">Nomor WhatsApp Kamu</Label>
                    <Input
                      id="wa-phone"
                      placeholder="Contoh: 081234567890"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      required
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Sistem akan menghasilkan kode verifikasi satu kali pakai yang berlaku selama 10 menit.
                    </p>
                  </div>

                  <Button type="submit" disabled={generatingCode} className="w-full">
                    {generatingCode ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Link2 className="h-4 w-4" />
                    )}
                    Hubungkan WhatsApp
                  </Button>
                </form>
              )}

              {generatedLink && !connection?.connected && (
                <div className="space-y-3 rounded-2xl border-2 border-brand/50 bg-brand-soft/40 p-4 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-brand-dark dark:text-emerald-300">
                      Kode Verifikasi Sekali Pakai ({generatedLink.phoneMasked})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(generatedLink.code);
                        toast.success("Kode disalin!");
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Salin
                    </button>
                  </div>

                  <div className="rounded-xl bg-card py-3 text-center font-mono text-2xl font-extrabold tracking-widest text-foreground shadow-sm">
                    {generatedLink.code}
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Kirimkan kode di atas melalui WhatsApp ke nomor resmi Ingat.in (
                    <strong>+{capabilities.officialWhatsAppNumber}</strong>) sebelum{" "}
                    {formatDateTimeInTz(generatedLink.expiresAt, timezone, true)}.
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {capabilities.isSimulationMode ? (
                      <Button
                        type="button"
                        size="sm"
                        className="w-full"
                        disabled={simSending}
                        onClick={() => handleSendSimulatedChat(generatedLink.code)}
                      >
                        {simSending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                        Kirim Kode via Simulator Lokal Sekarang
                      </Button>
                    ) : (
                      <Button asChild size="sm" className="w-full">
                        <a
                          href={`https://wa.me/${
                            capabilities.officialWhatsAppNumber
                          }?text=${encodeURIComponent(generatedLink.code)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Buka Chat WhatsApp Resmi
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 rounded-xl bg-muted/50 p-3 text-[11px] text-muted-foreground">
                <ShieldCheck className="h-4 w-4 shrink-0 text-brand" />
                <span>
                  Dengan mengirim kode penautan, persetujuan penerimaan pengingat WhatsApp dicatat secara resmi dan dapat dicabut kapan saja.
                </span>
              </div>
            </CardContent>
          </Card>

          {/* EXAMPLE COMMANDS */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Contoh Perintah Bahasa Indonesia
              </CardTitle>
              <CardDescription>
                {capabilities.isSimulationMode
                  ? "Klik salah satu contoh perintah di bawah untuk mengujinya langsung di simulator."
                  : "Kirimkan perintah berikut ke nomor WhatsApp resmi Ingat.in."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {EXAMPLE_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => {
                    if (capabilities.isSimulationMode) {
                      setSimMessage(cmd);
                    } else {
                      navigator.clipboard.writeText(cmd);
                      toast.success("Contoh perintah disalin!");
                    }
                  }}
                  className="rounded-xl border border-border bg-background px-3 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:border-brand hover:bg-brand-soft/30"
                >
                  &ldquo;{cmd}&rdquo;
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT: SIMULATOR CONSOLE (IN MOCK MODE) + MESSAGE & DELIVERY LOGS */}
        <div className="space-y-6 lg:col-span-6">
          {capabilities.isSimulationMode && (
            <Card className="border-brand/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FlaskConical className="h-5 w-5 text-brand" />
                  Simulator Chat WhatsApp (Pengujian Lokal)
                </CardTitle>
                <CardDescription>
                  Uji pembuatan tugas bahasa alami, konfirmasi penghapusan, dan daftar tugas menggunakan pipeline webhook &amp; NLP yang sama persis dengan produksi.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {lastBotReply && (
                  <div className="whitespace-pre-line rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs leading-relaxed text-foreground dark:border-emerald-900/60 dark:bg-emerald-950/30">
                    <p className="mb-1.5 text-[11px] font-extrabold text-brand">
                      Balasan Asisten Ingat.in:
                    </p>
                    {lastBotReply}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendSimulatedChat();
                  }}
                  className="flex gap-2"
                >
                  <Input
                    aria-label="Pesan simulasi WhatsApp"
                    placeholder={
                      connection?.connected
                        ? "Ketik pesan, misal: Catat tugas matematika besok jam 10 pagi"
                        : "Buat kode penautan di panel kiri terlebih dahulu..."
                    }
                    value={simMessage}
                    onChange={(e) => setSimMessage(e.target.value)}
                    disabled={!connection?.connected && !generatedLink}
                  />
                  <Button
                    type="submit"
                    disabled={
                      simSending ||
                      !simMessage.trim() ||
                      (!connection?.connected && !generatedLink)
                    }
                  >
                    {simSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Kirim
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {/* REMINDER DELIVERY STATUS */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Status Pengiriman Pengingat WhatsApp
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.reminderDeliveries.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada pengingat saluran WhatsApp yang dijadwalkan.
                </p>
              ) : (
                <ul className="divide-y divide-border text-xs">
                  {data.reminderDeliveries.map((rem) => (
                    <li
                      key={rem.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-foreground">
                          {rem.taskTitle}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {REMINDER_OFFSET_SHORT[rem.offsetType] || rem.offsetType} &bull;{" "}
                          {formatDateTimeInTz(rem.scheduledAt, timezone, true)}
                        </p>
                      </div>
                      <Badge
                        variant={
                          rem.status === "DELIVERED" || rem.status === "SENT"
                            ? "success"
                            : rem.status === "FAILED"
                            ? "danger"
                            : rem.status === "CANCELLED"
                            ? "secondary"
                            : "info"
                        }
                      >
                        {rem.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* MESSAGE HISTORY */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Riwayat Pesan WhatsApp</CardTitle>
              <CardDescription>
                Log pesan masuk dan balasan bot yang telah disanitasi demi privasi.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.messageLogs.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada riwayat interaksi pesan WhatsApp.
                </p>
              ) : (
                <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {data.messageLogs.map((log) => (
                    <div
                      key={log.id}
                      className={`rounded-xl border p-3 text-xs ${
                        log.direction === "INBOUND"
                          ? "border-border bg-muted/40"
                          : "border-emerald-200/70 bg-brand-soft/30 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span className="font-bold uppercase">
                          {log.direction === "INBOUND" ? "Pesan Masuk" : "Balasan Ingat.in"}{" "}
                          ({log.provider})
                        </span>
                        <span>
                          {formatDateTimeInTz(log.createdAt, timezone, true)} &bull;{" "}
                          {log.deliveryStatus}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-line text-foreground">
                        {log.sanitizedSummary}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
