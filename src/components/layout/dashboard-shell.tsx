"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ArrowRight,
  BarChart3,
  Bell,
  Calendar,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  ShieldAlert,
  Tags,
  User,
  X,
} from "lucide-react";
import { IngatInLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  TaskFormDialog,
  type CategoryOption,
} from "@/components/tasks/task-form-dialog";
import { cn } from "@/lib/utils";

interface DashboardShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
    role: "USER" | "ADMIN";
  };
  categories: CategoryOption[];
  unreadNotifications: number;
  whatsappConnected: boolean;
  children: React.ReactNode;
}

const SIDEBAR_ITEMS = [
  { href: "/dashboard", label: "Beranda", icon: Home, exact: true },
  { href: "/dashboard/tasks", label: "Semua Tugas", icon: CheckSquare },
  { href: "/dashboard/today", label: "Hari Ini", icon: Clock },
  { href: "/dashboard/upcoming", label: "Mendatang", icon: CalendarClock },
  { href: "/dashboard/calendar", label: "Kalender", icon: Calendar },
  { href: "/dashboard/categories", label: "Kategori", icon: Tags },
  { href: "/dashboard/reminders", label: "Pengingat", icon: Bell },
  { href: "/dashboard/statistics", label: "Statistik", icon: BarChart3 },
  { href: "/dashboard/whatsapp", label: "WhatsApp", icon: MessageSquare },
  { href: "/dashboard/settings", label: "Pengaturan", icon: Settings },
];

const MOBILE_BOTTOM_ITEMS = [
  { href: "/dashboard", label: "Beranda", icon: Home, exact: true },
  { href: "/dashboard/tasks", label: "Tugas", icon: CheckSquare },
  { href: "/dashboard/calendar", label: "Kalender", icon: Calendar },
  { href: "/dashboard/whatsapp", label: "WhatsApp", icon: MessageSquare },
  { href: "/dashboard/statistics", label: "Statistik", icon: BarChart3 },
];

export function DashboardShell({
  user,
  categories,
  unreadNotifications,
  whatsappConnected,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  function isActiveRoute(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* DESKTOP SIDEBAR */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-card transition-all duration-200 lg:flex",
          collapsed ? "w-20" : "w-64"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Link href="/dashboard" className="flex items-center overflow-hidden">
            <IngatInLogo iconOnly={collapsed} size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
          aria-label="Navigasi Dashboard"
        >
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActiveRoute(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-brand-soft font-bold text-brand-dark dark:bg-emerald-950/80 dark:text-emerald-300"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  collapsed && "justify-center px-2"
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5 shrink-0",
                    active && "text-brand dark:text-emerald-400"
                  )}
                />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}

          {user.role === "ADMIN" && (
            <Link
              href="/admin"
              title={collapsed ? "Panel Admin" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                pathname.startsWith("/admin")
                  ? "bg-brand-soft font-bold text-brand-dark dark:bg-emerald-950/80 dark:text-emerald-300"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                collapsed && "justify-center px-2"
              )}
            >
              <ShieldAlert className="h-5 w-5 shrink-0" />
              {!collapsed && <span>Panel Admin</span>}
            </Link>
          )}
        </nav>

        {/* Bottom WhatsApp Promo Card (inspired directly by reference design) */}
        {!collapsed && (
          <div className="p-3.5">
            <div className="rounded-2xl border border-emerald-200/80 bg-brand-soft/65 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
              <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
                <MessageSquare className="h-5 w-5" />
              </div>
              <p className="text-sm font-extrabold leading-snug text-slate-900 dark:text-white">
                Catat tugas lewat WhatsApp
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Cukup chat ke nomor Ingat.in, tugas otomatis tercatat di dashboard.
              </p>
              <Link
                href="/dashboard/whatsapp"
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-brand/40 bg-card px-3 py-1.5 text-xs font-bold text-brand-dark shadow-sm transition-colors hover:bg-brand hover:text-white dark:text-emerald-300"
              >
                {whatsappConnected ? "Kelola WhatsApp" : "Hubungkan WhatsApp"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </aside>

      {/* MOBILE SLIDE-OVER MENU */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-card shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <IngatInLogo size="sm" />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActiveRoute(item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium",
                      active
                        ? "bg-brand-soft font-bold text-brand-dark dark:bg-emerald-950 dark:text-emerald-300"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <ShieldAlert className="h-5 w-5" />
                  <span>Panel Admin</span>
                </Link>
              )}
            </nav>
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE COLUMN */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* TOP HEADER */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka navigasi"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <Link href="/dashboard" className="lg:hidden">
              <IngatInLogo size="sm" />
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              size="sm"
              onClick={() => setCreateDialogOpen(true)}
              className="hidden sm:inline-flex"
            >
              <Plus className="h-4 w-4" />
              Tambah Tugas
            </Button>

            <ThemeToggle />

            <Link
              href="/dashboard/notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
              aria-label="Pusat Notifikasi"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-2.5 w-2.5 rounded-full bg-brand ring-2 ring-card" />
              )}
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus:outline-none"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-xs font-extrabold text-brand-dark dark:bg-emerald-950 dark:text-emerald-300">
                    {initials || "U"}
                  </span>
                  <span className="hidden max-w-[130px] truncate sm:inline">
                    {user.name.split(" ")[0]}
                  </span>
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="truncate text-sm font-bold text-foreground">
                    {user.name}
                  </p>
                  <p className="truncate text-xs font-normal text-muted-foreground">
                    {user.email}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/profile">
                    <User className="h-4 w-4" />
                    Profil Saya
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/notifications">
                    <Bell className="h-4 w-4" />
                    Pusat Notifikasi
                    {unreadNotifications > 0 && (
                      <span className="ml-auto rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {unreadNotifications}
                      </span>
                    )}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/settings">
                    <Settings className="h-4 w-4" />
                    Pengaturan
                  </Link>
                </DropdownMenuItem>
                {user.role === "ADMIN" && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin">
                      <ShieldAlert className="h-4 w-4" />
                      Panel Admin
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="text-red-600 focus:text-red-600 dark:text-red-400"
                >
                  <LogOut className="h-4 w-4" />
                  Keluar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* MOBILE FLOATING ADD-TASK BUTTON */}
      <button
        type="button"
        onClick={() => setCreateDialogOpen(true)}
        aria-label="Tambah Tugas"
        className="fixed bottom-20 right-4 z-40 flex h-13 w-13 items-center justify-center rounded-full bg-brand p-3.5 text-white shadow-lg transition-transform active:scale-95 sm:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav
        aria-label="Navigasi Bawah"
        className="fixed bottom-0 left-0 right-0 z-30 flex h-16 items-center justify-around border-t border-border bg-card/95 px-2 backdrop-blur lg:hidden"
      >
        {MOBILE_BOTTOM_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActiveRoute(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium",
                active
                  ? "font-bold text-brand"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <TaskFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        categories={categories}
      />
    </div>
  );
}
