import React from "react";
import Link from "next/link";
import { IngatInLogo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex h-16 items-center justify-between px-4 sm:px-8">
        <Link href="/" aria-label="Kembali ke Beranda Ingat.in">
          <IngatInLogo />
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        {children}
      </main>
      <footer className="py-6 text-center text-xs text-muted-foreground">
        &ldquo;Cukup chat, biar kami yang ingat.&rdquo; &bull;{" "}
        <Link href="/privacy" className="hover:text-brand underline">
          Privasi
        </Link>{" "}
        &bull;{" "}
        <Link href="/terms" className="hover:text-brand underline">
          Ketentuan
        </Link>
      </footer>
    </div>
  );
}
