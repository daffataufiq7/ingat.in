import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IngatInLogo } from "@/components/brand/logo";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <IngatInLogo className="mb-8" />
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
        <SearchX className="h-7 w-7" />
      </div>
      <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
        Halaman Tidak Ditemukan
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Tautan yang kamu buka mungkin sudah dipindahkan atau tidak tersedia.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/dashboard">Buka Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
