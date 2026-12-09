import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Link2,
  MessageSquarePlus,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Cara Kerja",
  description:
    "Panduan langkah demi langkah cara menghubungkan akun WhatsApp, mencatat tugas dengan bahasa Indonesia alami, dan menerima pengingat otomatis di Ingat.in.",
};

const STEPS = [
  {
    icon: UserPlus,
    step: "Langkah 1",
    title: "Daftar Akun & Atur Zona Waktu",
    description:
      "Buat akun menggunakan alamat email dan kata sandi (atau Google OAuth bila diaktifkan). Zona waktu bawaan diatur ke Asia/Jakarta (WIB) dan dapat disesuaikan ke WITA, WIT, maupun zona waktu internasional.",
  },
  {
    icon: Link2,
    step: "Langkah 2",
    title: "Tautkan Nomor WhatsApp dengan Kode Sekali Pakai",
    description:
      "Buka menu Integrasi WhatsApp di dashboard, masukkan nomor WhatsApp-mu, lalu sistem akan membuat kode verifikasi unik berbatas waktu. Kirimkan kode tersebut ke chat resmi Ingat.in untuk memverifikasi kepemilikan nomor dan mencatat persetujuan pengingat.",
  },
  {
    icon: MessageSquarePlus,
    step: "Langkah 3",
    title: "Catat & Kelola Tugas Lewat Chat atau Dashboard",
    description:
      "Kirim kalimat alami seperti 'Catat tugas UAS PPKn membuat esai, deadline tanggal 15 Desember jam 23.59, ingatkan H-2'. Tugas otomatis muncul di dashboard, kalender, dan statistikmu.",
  },
  {
    icon: Bell,
    step: "Langkah 4",
    title: "Terima Pengingat Otomatis & Tandai Selesai",
    description:
      "Mesin pengingat terpusat memeriksa antrean pengingat terjadwal (sekitar pukul 08.00 WIB pada jadwal harian) dan mengirimkan notifikasi ke WhatsApp serta pusat notifikasi aplikasi. Setelah tugas selesai, pengingat tersisa otomatis dibatalkan.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <div className="text-center">
        <Badge variant="default" className="mb-4">
          Alur Penggunaan
        </Badge>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
          Bagaimana Ingat.in Bekerja?
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
          Arsitektur berbasis cloud memastikan pengingat dan pencatatan tugasmu tetap berjalan tanpa perlu perangkat komputer yang selalu menyala.
        </p>
      </div>

      <div className="mt-14 space-y-6">
        {STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.step}>
              <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-start">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand dark:bg-emerald-950 dark:text-emerald-400">
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <Badge variant="secondary" className="mb-2">
                    {item.step}
                  </Badge>
                  <h2 className="text-xl font-bold text-foreground">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-12 rounded-2xl border border-border bg-card p-6">
        <h3 className="text-base font-bold text-foreground">
          Catatan Transparansi Jadwal Pengingat
        </h3>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <span>
              Pengingat harian bawaan (H-7, H-3, H-2, H-1, Hari H) diproses dalam batch harian sekitar pukul 08.00 WIB.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <span>
              Pengingat jam/menit kustom memerlukan pemicu penjadwal (cron) berfrekuensi lebih tinggi apabila di-deploy pada paket hosting dengan batas cron harian.
            </span>
          </li>
        </ul>
      </div>

      <div className="mt-12 text-center">
        <Button size="lg" asChild>
          <Link href="/register">
            Coba Sekarang Gratis
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
