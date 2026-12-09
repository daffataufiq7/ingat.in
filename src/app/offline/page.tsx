"use client";

import React from "react";
import Link from "next/link";
import { WifiOff, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IngatInLogo } from "@/components/brand/logo";

export default function OfflineFallbackPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <IngatInLogo className="mb-8" />
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
        <WifiOff className="h-7 w-7" />
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
        Kamu Sedang Luar Jaringan (Offline)
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        Koneksi internet tidak terdeteksi. Demi keamanan akunmu, data tugas pribadi tidak disimpan pada cache publik. Periksa sambungan internetmu lalu coba muat ulang halaman.
      </p>
      <div className="mt-6 flex gap-3">
        <Button onClick={() => window.location.reload()}>
          <RotateCcw className="h-4 w-4" />
          Coba Muat Ulang
        </Button>
        <Button variant="outline" asChild>
          <Link href="/">Ke Beranda</Link>
        </Button>
      </div>
    </div>
  );
}
