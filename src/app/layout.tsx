import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Ingat.in — Cukup chat, biar kami yang ingat.",
    template: "%s | Ingat.in",
  },
  description:
    "Platform manajemen tugas pintar dan asisten pribadi WhatsApp. Catat tugas langsung lewat chat WhatsApp, kelola jadwal dalam satu dashboard, dan terima pengingat otomatis sebelum deadline.",
  keywords: [
    "Ingat.in",
    "manajemen tugas",
    "pengingat tugas WhatsApp",
    "task manager Indonesia",
    "produktivitas mahasiswa",
    "asisten pribadi WhatsApp",
  ],
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: appUrl,
    siteName: "Ingat.in",
    title: "Ingat.in — Jangan Biarkan Deadline Terlewat Lagi",
    description:
      "Catat tugas langsung melalui WhatsApp, kelola aktivitas dalam satu dashboard, dan dapatkan pengingat otomatis sebelum deadline.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Ingat.in — Cukup chat, biar kami yang ingat.",
    description:
      "Manajemen tugas pintar terintegrasi WhatsApp dengan pengingat otomatis H-2.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Ingat.in",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#16A34A" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1120" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className={`${plusJakarta.variable} font-sans min-h-screen flex flex-col`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
