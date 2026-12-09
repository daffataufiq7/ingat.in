import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "FAQ — Pertanyaan Umum",
  description: "Jawaban lengkap seputar penggunaan Ingat.in, integrasi WhatsApp, pengingat H-2, dan keamanan data.",
};

const FAQS = [
  {
    q: "Apa itu Ingat.in?",
    a: "Ingat.in adalah aplikasi web manajemen tugas dan asisten produktivitas pribadi yang terintegrasi dengan WhatsApp. Kamu bisa membuat, mengubah, melihat, dan menyelesaikan tugas baik lewat dashboard web maupun chat WhatsApp.",
  },
  {
    q: "Apakah nomor WhatsApp pribadi saya aman saat dihubungkan?",
    a: "Sangat aman. Kamu tidak perlu memindai QR WhatsApp Web atau menyerahkan sesi akun pribadimu. Ingat.in hanya menautkan identitas nomormu melalui kode verifikasi satu kali pakai (single-use code) ke nomor bisnis resmi Ingat.in.",
  },
  {
    q: "Perintah bahasa Indonesia apa saja yang didukung di WhatsApp?",
    a: "Kamu bisa mengirim perintah alami seperti 'Catat tugas matematika besok jam 10 pagi', 'Tambahkan tugas laporan magang Jumat depan', 'Daftar tugas', 'Tugas hari ini', 'Deadline terdekat', 'Selesaikan tugas matematika', 'Ubah deadline laporan menjadi hari Jumat', 'Hapus tugas matematika', 'Tunda pengingat', 'Stop pengingat', atau 'Bantuan'.",
  },
  {
    q: "Bagaimana jika perintah WhatsApp saya cocok dengan beberapa tugas sekaligus?",
    a: "Ingat.in tidak akan menebak secara sembarangan. Bot akan menampilkan daftar tugas yang cocok beserta nomor urutnya dan meminta klarifikasi darimu. Untuk perintah penghapusan, bot juga selalu meminta konfirmasi terlebih dahulu.",
  },
  {
    q: "Bagaimana cara kerja pengingat otomatis jika deadline kurang dari 2 hari lagi?",
    a: "Pengingat standar adalah H-2 pukul 08.00 waktu lokal. Apabila kamu membuat tugas yang tenggatnya kurang dari 2 hari lagi, sistem secara otomatis menjadwalkan pengingat pada slot terdekat berikutnya (H-1, Hari H, atau pengingat segera sebelum deadline).",
  },
  {
    q: "Apakah saya masih menerima pengingat jika tugas sudah selesai?",
    a: "Tidak. Begitu tugas ditandai Selesai atau Dibatalkan—baik melalui website maupun balasan WhatsApp—seluruh antrean pengingat yang belum terkirim untuk tugas tersebut otomatis dibatalkan.",
  },
  {
    q: "Bisakah saya menggunakan Ingat.in tanpa menghubungkan WhatsApp?",
    a: "Bisa. Seluruh fitur dashboard web, kalender pintar, papan Kanban, pengingat dalam aplikasi (in-app notification), kategori kustom, dan statistik produktivitas tetap berfungsi penuh meskipun WhatsApp belum ditautkan.",
  },
  {
    q: "Bagaimana cara memutus koneksi WhatsApp atau menghapus akun saya?",
    a: "Kamu dapat menekan tombol Putuskan Koneksi kapan saja di halaman Integrasi WhatsApp atau Pengaturan. Kamu juga dapat mengunduh salinan data pribadimu (format JSON) atau menghapus akun secara permanen melalui halaman Pengaturan.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <div className="text-center">
        <Badge variant="default" className="mb-4">
          Pusat Informasi
        </Badge>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
          Pertanyaan yang Sering Diajukan
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          Temukan penjelasan lengkap mengenai fitur, pengingat, dan privasi di Ingat.in.
        </p>
      </div>

      <div className="mt-12 space-y-4">
        {FAQS.map((item) => (
          <div
            key={item.q}
            className="rounded-2xl border border-border bg-card p-6 shadow-soft"
          >
            <h2 className="text-base font-bold text-foreground sm:text-lg">
              {item.q}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {item.a}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-12 rounded-2xl border border-border bg-brand-soft/50 p-6 text-center dark:bg-emerald-950/30">
        <p className="text-sm font-semibold text-foreground">
          Siap mencoba pengalaman mencatat tugas yang lebih praktis?
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <Button asChild>
            <Link href="/register">Daftar Gratis</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/how-it-works">Pelajari Cara Kerja</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
