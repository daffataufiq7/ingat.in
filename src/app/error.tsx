"use client";

import React, { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app-error]", error);
  }, [error]);

  return (
    <div className="flex min-h-[75vh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
        Terjadi Kendala Teknis
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Maaf, halaman tidak dapat dimuat saat ini. Silakan muat ulang halaman atau kembali beberapa saat lagi.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button onClick={reset}>
          <RotateCcw className="h-4 w-4" />
          Coba Lagi
        </Button>
      </div>
    </div>
  );
}
