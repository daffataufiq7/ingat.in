import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listUserCategories } from "@/server/services/category-service";
import { CategoriesClient } from "@/components/categories/categories-client";

export const metadata: Metadata = {
  title: "Kategori Tugas",
};

export default async function CategoriesPage() {
  const user = await requireUser();
  const categories = await listUserCategories(user.id);

  return (
    <CategoriesClient
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
        isDefault: c.isDefault,
        taskCount: c._count.tasks,
      }))}
    />
  );
}
