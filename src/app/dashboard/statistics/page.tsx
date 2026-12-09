import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getProductivityStatistics } from "@/server/services/stats-service";
import { StatisticsClient } from "@/components/statistics/statistics-client";

export const metadata: Metadata = {
  title: "Statistik Produktivitas",
};

export default async function StatisticsPage() {
  const user = await requireUser();
  const initialData = await getProductivityStatistics(user.id, {
    range: "30d",
    timezone: user.timezone,
  });

  return <StatisticsClient initialData={initialData} />;
}
