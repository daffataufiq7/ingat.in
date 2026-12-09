import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckSquare,
  FolderKanban,
  Lock,
  MessageSquareText,
  Repeat,
  Smartphone,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Fitur Unggulan",
  description:
    "Pelajari seluruh fitur Ingat.in: Smart Task Input WhatsApp, Pengingat Otomatis H-2, Kalender Pintar, Kanban, Tugas Berulang, dan Statistik Produktivitas.",
};

const FEATURE_BLOCKS = [
  {
    icon: MessageSquareText,
    badge: "WhatsApp Cloud API",
    title: "Pencatatan & Pengelolaan Tugas via WhatsApp",
    description:
      "Kirim pesan bahasa Indonesia alami untuk mencatat tugas baru, mengecek daftar tugas hari ini, memperbarui deadline, hingga menandai tugas selesai tanpa harus membuka browser.",
  },
  {
    icon: BellRing,
    badge: "Otomatis & Terjadwal",
    title: "Sistem Pengingat Multi-Jadwal (Default H-2)",
    description:
      "Setiap tugas secara otomatis dijadwalkan mendapat pengingat H-2 pada pukul 08.00 waktu lokal. Kamu juga dapat memilih H-7, H-3, H-1, Hari H, atau pengingat segera untuk deadline mendadak.",
  },
  {
    icon: CheckSquare,
    badge: "Manajemen Lengkap",
    title: "CRUD Tugas, Prioritas & Indikator Urgensi",
    description:
      "Kelola status (Belum Dikerjakan, Sedang Dikerjakan, Selesai, Dibatalkan), tingkat prioritas (Rendah hingga Mendesak), duplikasi tugas, pencarian cepat, dan lencana H-7 s.d. Terlambat.",
  },
  {
    icon: FolderKanban,
    badge: "List & Kanban",
    title: "Tampilan Daftar & Papan Kanban",
    description:
      "Beralih antara tampilan daftar terstruktur dengan paginasi atau papan Kanban visual berdasarkan status pengerjaan tugas.",
  },
  {
    icon: CalendarDays,
    badge: "4 Mode Kalender",
    title: "Kalender Pintar & Ekspor ICS",
    description:
      "Tersedia mode Bulanan, Mingguan, Harian, dan Agenda. Klik tanggal untuk menambah tugas baru, filter per kategori/prioritas, dan unduh jadwal dalam format standar .ics.",
  },
  {
    icon: Repeat,
    badge: "Otomasi Rutinitas",
    title: "Tugas Berulang (Recurring Tasks)",
    description:
      "Atur tugas rutin harian, mingguan, dua mingguan, atau bulanan. Saat tugas diselesaikan, jadwal berikutnya otomatis dibuat beserta pengingatnya.",
  },
  {
    icon: TrendingUp,
    badge: "Data Nyata",
    title: "Analitik & Statistik Produktivitas",
    description:
      "Pantau rasio penyelesaian tepat waktu, tren aktivitas mingguan & bulanan, distribusi kategori, serta perbandingan sumber tugas WhatsApp vs Website.",
  },
  {
    icon: Smartphone,
    badge: "Mobile-First PWA",
    title: "Progressive Web App Siap Instal",
    description:
      "Antarmuka adaptif untuk ponsel, tablet, dan desktop dengan navigasi bawah pada layar seluler, mode terang/gelap, serta halaman fallback saat luar jaringan.",
  },
  {
    icon: Lock,
    badge: "Privasi Terjaga",
    title: "Keamanan & Kontrol Data Pribadi",
    description:
      "Isolasi data antar pengguna, verifikasi tanda tangan webhook, pembatasan laju permintaan (rate limiting), ekspor data pribadi JSON, dan penghapusan akun mandiri.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <div className="mx-auto max-w-3xl text-center">
        <Badge variant="default" className="mb-4">
          Fitur Ingat.in
        </Badge>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
          Satu Platform untuk Chat WhatsApp &amp; Dashboard Tugas
        </h1>
        <p className="mt-4 text-base text-muted-foreground sm:text-lg">
          Setiap fitur dirancang untuk memangkas hambatan mencatat tugas sekaligus memastikan kamu menerima pengingat tepat sebelum tenggat waktu.
        </p>
      </div>

      <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURE_BLOCKS.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="flex flex-col justify-between">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand dark:bg-emerald-950 dark:text-emerald-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary">{item.badge}</Badge>
                </div>
                <h2 className="mt-5 text-lg font-bold text-foreground">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-16 text-center">
        <Button size="lg" asChild>
          <Link href="/register">
            Mulai Gunakan Ingat.in
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
