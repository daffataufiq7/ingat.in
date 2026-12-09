import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Briefcase,
  Calendar,
  CheckCircle2,
  GraduationCap,
  Layers,
  Laptop,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { HeroProductPreview } from "@/components/marketing/hero-preview";

const MAIN_BENEFITS = [
  {
    icon: MessageSquare,
    title: "Catat Tanpa Buka Website",
    description:
      "Sedang di kelas, rapat, atau perjalanan? Cukup kirim pesan WhatsApp ke nomor resmi Ingat.in dan tugas langsung tersimpan rapi.",
  },
  {
    icon: BellRing,
    title: "Pengingat Otomatis H-2",
    description:
      "Secara bawaan, sistem menjadwalkan pengingat H-2 pukul 08.00 waktu lokalmu—ditambah opsi H-7, H-3, H-1, hingga Hari H.",
  },
  {
    icon: Sparkles,
    title: "Paham Bahasa Sehari-hari",
    description:
      "Tulis tanggal alami seperti 'besok jam 10 pagi', 'Jumat depan', atau 'tanggal 15 Desember'. Sistem mengenali maksud dan detailnya.",
  },
];

const CORE_FEATURES = [
  {
    icon: MessageSquare,
    title: "Smart Task Input via WhatsApp",
    description:
      "Tambah, cek daftar tugas, tandai selesai, ubah deadline, hingga hapus tugas dengan konfirmasi aman langsung dari percakapan WhatsApp.",
  },
  {
    icon: Calendar,
    title: "Kalender Pintar Multi-Tampilan",
    description:
      "Pantau seluruh deadline dalam tampilan Bulanan, Mingguan, Harian, maupun Agenda, lengkap dengan ekspor file kalender (.ics).",
  },
  {
    icon: Layers,
    title: "Kategori, Prioritas & Kanban",
    description:
      "Kelompokkan tugas Kuliah, Pekerjaan, Pribadi, Organisasi, atau Keuangan dengan tampilan List maupun papan Kanban interaktif.",
  },
  {
    icon: TrendingUp,
    title: "Statistik Produktivitas Nyata",
    description:
      "Visualisasikan tingkat penyelesaian tepat waktu, distribusi prioritas, serta perbandingan tugas dari WhatsApp dan Website.",
  },
  {
    icon: ShieldCheck,
    title: "Privasi & Isolasi Data Ketat",
    description:
      "Tautan akun WhatsApp menggunakan kode sekali pakai berbatas waktu, pencatatan persetujuan notifikasi, dan kontrol penuh atas datamu.",
  },
  {
    icon: Laptop,
    title: "Responsif & Siap Diinstal (PWA)",
    description:
      "Nyaman diakses melalui smartphone Android, iOS, tablet, maupun desktop dan dapat dipasang ke layar utama layaknya aplikasi.",
  },
];

const TARGET_USERS = [
  {
    icon: GraduationCap,
    title: "Pelajar & Mahasiswa",
    description: "Kelola tugas kuliah, kuis, laporan praktikum, proyek UAS, dan jadwal bimbingan.",
  },
  {
    icon: Briefcase,
    title: "Karyawan Profesional",
    description: "Pantau tenggat laporan, tindak lanjut rapat, dan target kerja mingguan.",
  },
  {
    icon: Laptop,
    title: "Freelancer",
    description: "Jaga ketepatan revisi klien, pengiriman proyek, dan pengingat tagihan invoice.",
  },
  {
    icon: Users,
    title: "Pengurus Organisasi",
    description: "Koordinasikan persiapan acara, proposal kepanitiaan, dan agenda rapat rutin.",
  },
  {
    icon: UserCheck,
    title: "Masyarakat Umum",
    description: "Ingat pembayaran bulanan, jadwal pemeriksaan, hingga daftar urusan pribadi.",
  },
];

const FAQ_PREVIEW = [
  {
    q: "Apakah saya perlu menjadikan nomor WhatsApp pribadi saya sebagai bot?",
    a: "Tidak. Ingat.in menggunakan sistem nomor WhatsApp terpusat. Kamu hanya perlu menautkan nomor WhatsApp-mu menggunakan kode verifikasi sekali pakai untuk mulai mencatat tugas dan menerima pengingat.",
  },
  {
    q: "Bagaimana jika saya lupa mengatur waktu pengingat saat membuat tugas?",
    a: "Setiap tugas baru secara otomatis mendapatkan pengingat bawaan H-2 sebelum deadline pada pukul 08.00 sesuai zona waktumu (default WIB). Jika deadline kurang dari 2 hari lagi, sistem otomatis menjadwalkan slot pengingat terdekat.",
  },
  {
    q: "Apakah Ingat.in dapat digunakan secara gratis?",
    a: "Ya, akun Ingat.in dapat didaftarkan dan digunakan secara gratis melalui dashboard web maupun fitur manajemen tugas terintegrasi.",
  },
  {
    q: "Bagaimana keamanan data tugas dan nomor WhatsApp saya?",
    a: "Seluruh data tugas diisolasi ketat per akun pengguna. Nomor telepon disamarkan pada tampilan log, kata sandi dienkripsi dengan bcrypt, dan kamu dapat memutus tautan WhatsApp atau menghapus akun kapan saja.",
  },
];

export default function LandingPage() {
  return (
    <div className="overflow-x-hidden">
      {/* HERO SECTION */}
      <section className="relative border-b border-border bg-gradient-to-b from-brand-soft/40 via-background to-background pb-20 pt-14 dark:from-emerald-950/20 sm:pt-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="default" className="mb-5 px-3.5 py-1 text-xs">
              Cukup chat, biar kami yang ingat.
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Jangan Biarkan Deadline{" "}
              <span className="text-brand">Terlewat Lagi.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Catat tugas langsung melalui WhatsApp, kelola aktivitas dalam satu
              dashboard, dan dapatkan pengingat otomatis sebelum deadline.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild className="w-full sm:w-auto">
                <Link href="/register">
                  Mulai Gratis
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="w-full sm:w-auto">
                <Link href="/how-it-works">Lihat Cara Kerja</Link>
              </Button>
            </div>
          </div>

          <HeroProductPreview />
        </div>
      </section>

      {/* MAIN BENEFITS */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Mengapa Mengelola Tugas dengan Ingat.in?
            </h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              Dirancang agar pencatatan tugas terasa secepat membalas pesan teman,
              namun tetap terstruktur layaknya aplikasi produktivitas profesional.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {MAIN_BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <Card key={benefit.title} className="border-border/90">
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand dark:bg-emerald-950 dark:text-emerald-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-bold text-foreground">
                      {benefit.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {benefit.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS IN 3 STEPS */}
      <section className="border-y border-border bg-card py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="default" className="mb-3">
              3 Langkah Mudah
            </Badge>
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Cara Kerja Ingat.in
            </h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              Siap digunakan dalam hitungan menit tanpa instalasi rumit.
            </p>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Buat Akun & Tautkan WhatsApp",
                desc: "Daftar dengan email, buka menu Integrasi WhatsApp, lalu kirimkan kode verifikasi sekali pakai ke nomor resmi Ingat.in.",
              },
              {
                step: "02",
                title: "Catat Tugas dari Chat atau Web",
                desc: "Kirim pesan bahasa Indonesia seperti 'Catat tugas laporan Jumat depan jam 17.00' atau tambahkan langsung dari dashboard.",
              },
              {
                step: "03",
                title: "Terima Pengingat Sebelum Deadline",
                desc: "Sistem otomatis mengirim pengingat H-2 dan notifikasi dalam aplikasi agar kamu menyelesaikan tugas tepat waktu.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="relative rounded-2xl border border-border bg-background p-6"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-sm font-extrabold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 text-lg font-bold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURE OVERVIEW */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                Fitur Lengkap untuk Produktivitas Harian
              </h2>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                Semua yang kamu butuhkan untuk merencanakan, memantau, dan menuntaskan tanggung jawab.
              </p>
            </div>
            <Button variant="outline" asChild>
              <Link href="/features">
                Jelajahi Semua Fitur
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {CORE_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <Card key={feat.title}>
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand dark:bg-emerald-950 dark:text-emerald-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-bold text-foreground">
                      {feat.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {feat.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* WHATSAPP COMMANDS SHOWCASE */}
      <section className="border-y border-border bg-card py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Badge variant="default" className="mb-3">
                Natural Language Bahasa Indonesia
              </Badge>
              <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                Cukup Ketik Seperti Chat Biasa
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Tidak perlu menghafal format kaku. Pemroses bahasa alami Ingat.in
                mengenali maksud perintah, judul tugas, kategori, tanggal relatif,
                jam, hingga preferensi pengingat.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-foreground">
                {[
                  "Mengenali tanggal relatif: hari ini, besok, lusa, Jumat depan, dua hari lagi",
                  "Meminta klarifikasi apabila pesan ambigu atau cocok dengan lebih dari satu tugas",
                  "Wajib konfirmasi sebelum menghapus tugas agar aman dari salah ketik",
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6">
              {[
                {
                  cmd: "Catat tugas matematika besok jam 10 pagi",
                  tag: "Tambah Tugas",
                },
                {
                  cmd: "Tambahkan tugas laporan magang Jumat depan",
                  tag: "Tanggal Relatif",
                },
                {
                  cmd: "Daftar tugas / Deadline terdekat",
                  tag: "Cek Jadwal",
                },
                {
                  cmd: "Selesaikan tugas matematika",
                  tag: "Tandai Selesai",
                },
                {
                  cmd: "Ubah deadline laporan menjadi hari Jumat",
                  tag: "Reschedule",
                },
                {
                  cmd: "Tunda pengingat / Stop pengingat",
                  tag: "Kontrol Pengingat",
                },
              ].map((sample) => (
                <div
                  key={sample.cmd}
                  className="rounded-2xl border border-border bg-background p-4"
                >
                  <Badge variant="secondary" className="mb-2 text-[11px]">
                    {sample.tag}
                  </Badge>
                  <p className="text-sm font-semibold text-foreground">
                    &ldquo;{sample.cmd}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TARGET USERS */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Dirancang untuk Berbagai Kebutuhan Aktivitas
            </h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              Fleksibel digunakan untuk akademik, karier, proyek lepas, organisasi, maupun kehidupan sehari-hari.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {TARGET_USERS.map((target) => {
              const Icon = target.icon;
              return (
                <Card key={target.title}>
                  <CardContent className="p-5">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand dark:bg-emerald-950 dark:text-emerald-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-bold text-foreground">
                      {target.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {target.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section className="border-t border-border bg-card py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Pertanyaan yang Sering Diajukan
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Jawaban singkat mengenai cara kerja, keamanan, dan integrasi WhatsApp Ingat.in.
            </p>
          </div>

          <div className="mt-10 space-y-4">
            {FAQ_PREVIEW.map((item) => (
              <div
                key={item.q}
                className="rounded-2xl border border-border bg-background p-5"
              >
                <h3 className="text-base font-bold text-foreground">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.a}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 text-center">
            <Button variant="outline" asChild>
              <Link href="/faq">Lihat Semua FAQ</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-brand/30 bg-brand-soft/60 px-6 py-12 text-center dark:bg-emerald-950/40 sm:px-12">
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Siap Mengelola Tugas Tanpa Takut Lupa?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
              Buat akun Ingat.in sekarang, atur tugas pertamamu, dan hubungkan WhatsApp kapan saja kamu siap.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link href="/register">
                  Mulai Gratis Sekarang
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/login">Sudah Punya Akun? Masuk</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
