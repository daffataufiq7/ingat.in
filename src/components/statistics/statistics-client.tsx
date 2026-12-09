"use client";

import React, { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Loader2,
  Target,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export interface StatisticsPayload {
  range: { from: string; to: string };
  overview: {
    allTimeTotal: number;
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    completionRate: number;
    onTimeCompletionRate: number;
  };
  dailyActivity: Array<{ label: string; created: number; completed: number }>;
  monthlyActivity: Array<{ month: string; created: number; completed: number }>;
  categoryDistribution: Array<{ name: string; color: string; count: number }>;
  priorityDistribution: Array<{
    priority: string;
    label: string;
    count: number;
    fill: string;
  }>;
  sourceDistribution: Array<{ source: string; count: number; fill: string }>;
}

export function StatisticsClient({ initialData }: { initialData: StatisticsPayload }) {
  const [stats, setStats] = useState<StatisticsPayload>(initialData);
  const [range, setRange] = useState<"7d" | "30d" | "90d" | "custom">("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadRange(
    nextRange: "7d" | "30d" | "90d" | "custom",
    fromVal?: string,
    toVal?: string
  ) {
    setRange(nextRange);
    if (nextRange === "custom" && (!fromVal || !toVal)) {
      return;
    }

    setLoading(true);
    try {
      const qs = new URLSearchParams({ range: nextRange });
      if (nextRange === "custom" && fromVal && toVal) {
        qs.set("from", fromVal);
        qs.set("to", toVal);
      }

      const res = await fetch(`/api/statistics?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error("Gagal memuat data statistik.");
        return;
      }
      setStats(json.data);
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setLoading(false);
    }
  }

  const { overview } = stats;
  const hasAnyData = overview.totalTasks > 0 || overview.allTimeTotal > 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* HEADER & DATE RANGE FILTERS */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Statistik Produktivitas
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Analisis tingkat penyelesaian tugas, ketepatan deadline, dan aktivitasmu berdasarkan data nyata.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "7d", label: "7 Hari" },
              { id: "30d", label: "30 Hari" },
              { id: "90d", label: "90 Hari" },
              { id: "custom", label: "Kustom" },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => loadRange(btn.id, customFrom, customTo)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                range === btn.id
                  ? "bg-brand text-white shadow-sm"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {btn.label}
            </button>
          ))}
          {loading && <Loader2 className="h-4 w-4 animate-spin text-brand" />}
        </div>
      </div>

      {range === "custom" && (
        <Card>
          <CardContent className="flex flex-wrap items-end gap-3 p-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                Dari Tanggal
              </label>
              <Input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                Sampai Tanggal
              </label>
              <Input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
              />
            </div>
            <Button
              size="sm"
              disabled={!customFrom || !customTo || loading}
              onClick={() => loadRange("custom", customFrom, customTo)}
            >
              Terapkan Rentang
            </Button>
          </CardContent>
        </Card>
      )}

      {/* KPI SUMMARY CARDS */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-muted-foreground">
              Total Tugas
            </p>
            <p className="mt-2 text-2xl font-extrabold text-foreground">
              {overview.totalTasks}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand" />
              Selesai
            </p>
            <p className="mt-2 text-2xl font-extrabold text-brand">
              {overview.completedTasks}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-amber-500" />
              Belum Selesai
            </p>
            <p className="mt-2 text-2xl font-extrabold text-amber-500">
              {overview.pendingTasks}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
              <AlertCircle className="h-3.5 w-3.5 text-red-500" />
              Terlambat
            </p>
            <p className="mt-2 text-2xl font-extrabold text-red-600">
              {overview.overdueTasks}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5 text-brand" />
              Rasio Selesai
            </p>
            <p className="mt-2 text-2xl font-extrabold text-foreground">
              {overview.completionRate}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
              <Target className="h-3.5 w-3.5 text-blue-600" />
              Tepat Waktu
            </p>
            <p className="mt-2 text-2xl font-extrabold text-blue-600">
              {overview.onTimeCompletionRate}%
            </p>
          </CardContent>
        </Card>
      </div>

      {!hasAnyData ? (
        <EmptyState
          icon={BarChart3}
          title="Belum Cukup Data untuk Visualisasi"
          description="Tambahkan dan selesaikan beberapa tugas terlebih dahulu melalui dashboard atau chat WhatsApp agar grafik produktivitasmu terbentuk."
        />
      ) : (
        <>
          {/* DAILY / WEEKLY & MONTHLY CHARTS */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Aktivitas Tugas pada Rentang Terpilih
                </CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.dailyActivity}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="created"
                      name="Tugas Dibuat"
                      stroke="#3B82F6"
                      fill="#3B82F6"
                      fillOpacity={0.16}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="completed"
                      name="Tugas Selesai"
                      stroke="#16A34A"
                      fill="#16A34A"
                      fillOpacity={0.22}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Tren Aktivitas Bulanan (6 Bulan Terakhir)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.monthlyActivity}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="created"
                      name="Dibuat"
                      fill="#94A3B8"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="completed"
                      name="Selesai"
                      fill="#16A34A"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* CATEGORY, PRIORITY & WHATSAPP VS WEBSITE DISTRIBUTIONS */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Distribusi Berdasarkan Kategori
                </CardTitle>
              </CardHeader>
              <CardContent>
                {stats.categoryDistribution.length === 0 ? (
                  <p className="py-12 text-center text-xs text-muted-foreground">
                    Belum ada data kategori pada periode ini.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={stats.categoryDistribution}
                            dataKey="count"
                            nameKey="name"
                            innerRadius={45}
                            outerRadius={72}
                            paddingAngle={3}
                          >
                            {stats.categoryDistribution.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <ul className="space-y-1.5 text-xs">
                      {stats.categoryDistribution.map((c) => (
                        <li key={c.name} className="flex items-center justify-between">
                          <span className="flex items-center gap-2 font-medium">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: c.color }}
                            />
                            {c.name}
                          </span>
                          <span className="font-bold">{c.count}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Distribusi Berdasarkan Prioritas
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.priorityDistribution} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={76}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip />
                    <Bar dataKey="count" name="Jumlah Tugas" radius={[0, 6, 6, 0]}>
                      {stats.priorityDistribution.map((entry) => (
                        <Cell key={entry.priority} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Sumber Tugas: WhatsApp vs Website
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.sourceDistribution}
                        dataKey="count"
                        nameKey="source"
                        innerRadius={42}
                        outerRadius={68}
                        paddingAngle={4}
                      >
                        {stats.sourceDistribution.map((entry) => (
                          <Cell key={entry.source} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-center text-xs">
                  {stats.sourceDistribution.map((s) => (
                    <div
                      key={s.source}
                      className="rounded-xl border border-border bg-muted/40 p-3"
                    >
                      <p className="font-semibold text-muted-foreground">
                        {s.source}
                      </p>
                      <p
                        className="mt-1 text-xl font-extrabold"
                        style={{ color: s.fill }}
                      >
                        {s.count}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
