import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { DEFAULT_CATEGORIES } from "../src/server/services/category-service";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PROD_SEED !== "true") {
    throw new Error("Refusing to run development seed in production environment.");
  }

  console.log("[seed] Seeding optional development accounts...");

  const adminPasswordHash = await bcrypt.hash("AdminIngat123!", 12);
  const userPasswordHash = await bcrypt.hash("DaffaIngat123!", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@ingat.in" },
    update: { role: "ADMIN" },
    create: {
      name: "Administrator Ingat.in",
      email: "admin@ingat.in",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
  });

  await prisma.userSettings.upsert({
    where: { userId: admin.id },
    update: {},
    create: {
      userId: admin.id,
      timezone: "Asia/Jakarta",
    },
  });

  const demoUser = await prisma.user.upsert({
    where: { email: "daffa@ingat.in" },
    update: {},
    create: {
      name: "Daffa Pratama",
      email: "daffa@ingat.in",
      passwordHash: userPasswordHash,
      role: "USER",
    },
  });

  for (const cat of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: {
        userId_name: {
          userId: demoUser.id,
          name: cat.name,
        },
      },
      update: {},
      create: {
        userId: demoUser.id,
        name: cat.name,
        color: cat.color,
        icon: cat.icon,
        isDefault: true,
      },
    });
  }

  const kuliahCat = await prisma.category.findFirst({
    where: { userId: demoUser.id, name: "Kuliah" },
  });

  await prisma.userSettings.upsert({
    where: { userId: demoUser.id },
    update: {},
    create: {
      userId: demoUser.id,
      timezone: "Asia/Jakarta",
      defaultCategoryId: kuliahCat?.id ?? null,
    },
  });

  const existingTasks = await prisma.task.count({ where: { userId: demoUser.id } });
  if (existingTasks === 0) {
    const now = new Date();
    const inTwoDays = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
    const inFourDays = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);
    const inSixDays = new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000);

    await prisma.task.createMany({
      data: [
        {
          userId: demoUser.id,
          categoryId: kuliahCat?.id,
          title: "Proyek UAS Mobile",
          description: "Finalisasi APK & dokumentasi arsitektur aplikasi.",
          priority: "URGENT",
          status: "IN_PROGRESS",
          deadline: inTwoDays,
          reminderOffsets: ["H_2", "H_1"],
          source: "WEBSITE",
        },
        {
          userId: demoUser.id,
          categoryId: kuliahCat?.id,
          title: "Laporan UAS IMK",
          description: "Evaluasi usability testing dan wireframe high-fidelity.",
          priority: "HIGH",
          status: "TODO",
          deadline: inFourDays,
          reminderOffsets: ["H_2"],
          source: "WHATSAPP",
        },
        {
          userId: demoUser.id,
          categoryId: kuliahCat?.id,
          title: "Esai UAS PPKn",
          description: "Esai analisis etika digital minimal 1.500 kata.",
          priority: "MEDIUM",
          status: "TODO",
          deadline: inSixDays,
          reminderOffsets: ["H_2"],
          source: "WHATSAPP",
        },
      ],
    });
  }

  console.log("[seed] Development seed complete!");
  console.log("  - Demo User : daffa@ingat.in / DaffaIngat123!");
  console.log("  - Admin User: admin@ingat.in / AdminIngat123!");
}

main()
  .catch((err) => {
    console.error("[seed] Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
