import { db } from "@/lib/db";
import { AppError } from "@/lib/api-response";
import type { Prisma } from "@prisma/client";

export const DEFAULT_CATEGORIES = [
  { name: "Kuliah", color: "#16A34A", icon: "graduation-cap" },
  { name: "Pekerjaan", color: "#2563EB", icon: "briefcase" },
  { name: "Pribadi", color: "#8B5CF6", icon: "user" },
  { name: "Organisasi", color: "#F59E0B", icon: "users" },
  { name: "Keuangan", color: "#0D9488", icon: "wallet" },
  { name: "Lainnya", color: "#64748B", icon: "folder" },
] as const;

export async function ensureDefaultCategories(
  userId: string,
  tx: Prisma.TransactionClient | typeof db = db
) {
  const existing = await tx.category.findMany({
    where: { userId },
    select: { name: true, id: true },
  });

  const existingNames = new Set(existing.map((c) => c.name.toLowerCase()));
  const missing = DEFAULT_CATEGORIES.filter(
    (cat) => !existingNames.has(cat.name.toLowerCase())
  );

  if (missing.length > 0) {
    await tx.category.createMany({
      data: missing.map((cat) => ({
        userId,
        name: cat.name,
        color: cat.color,
        icon: cat.icon,
        isDefault: true,
      })),
      skipDuplicates: true,
    });
  }

  return tx.category.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
}

export async function listUserCategories(userId: string) {
  await ensureDefaultCategories(userId);
  return db.category.findMany({
    where: { userId },
    include: {
      _count: {
        select: { tasks: true },
      },
    },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
}

export async function createUserCategory(
  userId: string,
  input: { name: string; color?: string; icon?: string }
) {
  const duplicate = await db.category.findFirst({
    where: {
      userId,
      name: { equals: input.name.trim(), mode: "insensitive" },
    },
  });

  if (duplicate) {
    throw new AppError("Kategori dengan nama tersebut sudah ada.", 409, "DUPLICATE_CATEGORY");
  }

  return db.category.create({
    data: {
      userId,
      name: input.name.trim(),
      color: input.color || "#16A34A",
      icon: input.icon || "folder",
      isDefault: false,
    },
    include: {
      _count: { select: { tasks: true } },
    },
  });
}

export async function updateUserCategory(
  userId: string,
  categoryId: string,
  input: { name?: string; color?: string; icon?: string }
) {
  const existing = await db.category.findFirst({
    where: { id: categoryId, userId },
  });

  if (!existing) {
    throw new AppError("Kategori tidak ditemukan.", 404, "NOT_FOUND");
  }

  if (input.name && input.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = await db.category.findFirst({
      where: {
        userId,
        name: { equals: input.name.trim(), mode: "insensitive" },
        id: { not: categoryId },
      },
    });
    if (duplicate) {
      throw new AppError("Nama kategori sudah digunakan.", 409, "DUPLICATE_CATEGORY");
    }
  }

  return db.category.update({
    where: { id: categoryId },
    data: {
      ...(input.name ? { name: input.name.trim() } : {}),
      ...(input.color ? { color: input.color } : {}),
      ...(input.icon ? { icon: input.icon } : {}),
    },
    include: {
      _count: { select: { tasks: true } },
    },
  });
}

export async function deleteUserCategory(userId: string, categoryId: string) {
  const existing = await db.category.findFirst({
    where: { id: categoryId, userId },
  });

  if (!existing) {
    throw new AppError("Kategori tidak ditemukan.", 404, "NOT_FOUND");
  }

  await db.category.delete({
    where: { id: categoryId },
  });

  return { deleted: true, id: categoryId };
}
