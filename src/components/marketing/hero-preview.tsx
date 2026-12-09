"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  GraduationCap,
  MessageSquareText,
  Sparkles,
  Briefcase,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const DEMO_SCENARIOS = [
  {
    id: "kuliah",
    label: "Tugas Kuliah",
    userChat:
      "Catat tugas UAS PPKn membuat esai, deadline tanggal 15 Desember jam 23.59, ingatkan H-2.",
    botReply:
      "✅ Tugas berhasil ditambahkan!\n\n📝 UAS PPKn membuat esai\n📅 Deadline: 15 Desember, 23.59 WIB\n📚 Kategori: Kuliah\n🔔 Pengingat: H-2",
    taskTitle: "UAS PPKn membuat esai",
    category: "Kuliah",
    deadline: "15 Desember, 23.59 WIB",
    urgency: "H-2",
  },
  {
    id: "kerja",
    label: "Pekerjaan",
    userChat:
      "Tambahkan tugas presentasi laporan kuartal Jumat depan jam 14.00 prioritas tinggi",
    botReply:
      "✅ Tugas berhasil ditambahkan!\n\n📝 Presentasi laporan kuartal\n📅 Deadline: Jumat, 14.00 WIB\n💼 Kategori: Pekerjaan\n⚡ Prioritas: Tinggi",
    taskTitle: "Presentasi laporan kuartal",
    category: "Pekerjaan",
    deadline: "Jumat, 14.00 WIB",
    urgency: "H-3",
  },
  {
    id: "keuangan",
    label: "Pengingat Tagihan",
    userChat: "Ingatkan bayar kos tanggal 5 jam 09.00 pagi",
    botReply:
      "✅ Tugas berhasil ditambahkan!\n\n📝 Bayar kos\n📅 Deadline: 5 Januari, 09.00 WIB\n💳 Kategori: Keuangan\n🔔 Pengingat: H-2",
    taskTitle: "Bayar kos",
    category: "Keuangan",
    deadline: "5 Januari, 09.00 WIB",
    urgency: "H-7",
  },
];

export function HeroProductPreview() {
  const [activeScenario, setActiveScenario] = useState(DEMO_SCENARIOS[0]);

  return (
    <div className="mx-auto mt-12 max-w-6xl">
      <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground">
          Coba simulasi contoh pesan:
        </span>
        {DEMO_SCENARIOS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveScenario(item)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
              activeScenario.id === item.id
                ? "bg-brand text-white shadow-sm"
                : "border border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="grid gap-6 rounded-3xl border border-border bg-card p-4 shadow-soft sm:p-6 lg:grid-cols-12"
      >
        {/* Left: Dashboard Preview */}
        <div className="rounded-2xl border border-border bg-background p-4 sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Pratinjau Dashboard Ingat.in
              </p>
              <h3 className="text-base font-extrabold text-foreground">
                Deadline Terdekat
              </h3>
            </div>
            <Badge variant="default" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Sinkron Otomatis
            </Badge>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="text-xs text-muted-foreground">Pengingat Aktif</p>
              <p className="mt-1 text-xl font-extrabold text-brand">H-2</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="text-xs text-muted-foreground">Zona Waktu</p>
              <p className="mt-1 text-xl font-extrabold text-foreground">WIB</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="text-xs text-muted-foreground">Integrasi</p>
              <p className="mt-1 text-sm font-bold text-emerald-600">WhatsApp Aktif</p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {/* Highlighted synced task */}
            <motion.div
              key={activeScenario.id}
              initial={{ opacity: 0.4, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-brand/40 bg-card p-3.5 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 h-5 w-5 rounded-md border-2 border-brand bg-brand-soft/40" />
                <div>
                  <p className="text-sm font-bold text-foreground">
                    {activeScenario.taskTitle}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Badge variant="default" className="text-[11px]">
                      {activeScenario.category === "Kuliah" ? (
                        <GraduationCap className="h-3 w-3" />
                      ) : (
                        <Briefcase className="h-3 w-3" />
                      )}
                      {activeScenario.category}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {activeScenario.deadline}
                    </span>
                  </div>
                </div>
              </div>
              <Badge
                variant={activeScenario.urgency === "H-2" ? "danger" : "warning"}
              >
                {activeScenario.urgency}
              </Badge>
            </motion.div>

            {/* Static example rows */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card/80 p-3.5">
              <div className="flex items-center gap-3">
                <div className="h-5 w-5 rounded-md border-2 border-slate-300 dark:border-slate-600" />
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Proyek UAS Pemrograman Web
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    Pengingat terjadwal pukul 08.00 WIB
                  </p>
                </div>
              </div>
              <Badge variant="warning">H-3</Badge>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card/60 p-3.5 opacity-75">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-brand" />
                <div>
                  <p className="text-sm font-medium text-muted-foreground line-through">
                    Revisi proposal kegiatan himpunan
                  </p>
                </div>
              </div>
              <Badge variant="success">Selesai</Badge>
            </div>
          </div>
        </div>

        {/* Right: WhatsApp Conversation Preview */}
        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20 sm:p-5 lg:col-span-5">
          <div>
            <div className="flex items-center gap-2.5 border-b border-emerald-200/70 pb-3 dark:border-emerald-900/50">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white">
                <MessageSquareText className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">Asisten Ingat.in</p>
                <p className="text-xs text-brand dark:text-emerald-400">
                  WhatsApp Bot Resmi &bull; Bahasa Indonesia
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {/* User outgoing bubble */}
              <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm bg-brand px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-sm">
                {activeScenario.userChat}
              </div>

              {/* Bot reply bubble */}
              <motion.div
                key={activeScenario.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="mr-auto max-w-[92%] whitespace-pre-line rounded-2xl rounded-tl-sm border border-border bg-card px-3.5 py-3 text-xs leading-relaxed text-foreground shadow-sm"
              >
                {activeScenario.botReply}
              </motion.div>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200/80 bg-card/90 px-3 py-2 text-xs text-muted-foreground dark:border-emerald-900/50">
            <BellRing className="h-4 w-4 shrink-0 text-brand" />
            <span>
              Pengingat H-2 otomatis dikirim ke WhatsApp &amp; dashboard sebelum deadline.
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
