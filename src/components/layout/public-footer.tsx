import React from "react";
import Link from "next/link";
import { IngatInLogo } from "@/components/brand/logo";

export function PublicFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <IngatInLogo />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              &ldquo;Cukup chat, biar kami yang ingat.&rdquo; — Platform manajemen tugas
              pintar dan asisten pribadi WhatsApp untuk membantumu mengelola jadwal
              tanpa melewatkan satu pun deadline.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-foreground">Produk</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              <li>
                <Link href="/features" className="hover:text-brand transition-colors">
                  Fitur Unggulan
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-brand transition-colors">
                  Cara Kerja
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-brand transition-colors">
                  Pertanyaan Umum (FAQ)
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-brand transition-colors">
                  Daftar Akun Gratis
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-foreground">Legal &amp; Privasi</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              <li>
                <Link href="/privacy" className="hover:text-brand transition-colors">
                  Kebijakan Privasi
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-brand transition-colors">
                  Syarat &amp; Ketentuan
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-brand transition-colors">
                  Masuk ke Dashboard
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row">
          <p>&copy; {year} Ingat.in. Hak cipta dilindungi undang-undang.</p>
          <p>Zona waktu bawaan: Asia/Jakarta (WIB)</p>
        </div>
      </div>
    </footer>
  );
}
