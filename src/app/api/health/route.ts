import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getWhatsAppMode } from "@/lib/env";

export async function GET() {
  const hasDbUrl = Boolean(
    process.env.DATABASE_URL ||
      process.env.POSTGRES_PRISMA_URL ||
      process.env.POSTGRES_URL ||
      process.env.STORAGE_PRISMA_URL ||
      process.env.STORAGE_URL
  );
  const hasAuthSecret = Boolean(
    process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  );

  let dbConnected = false;
  let tablesReady = false;
  let dbErrorCode: string | null = null;

  try {
    await db.$queryRaw`SELECT 1`;
    dbConnected = true;
    await db.user.count();
    tablesReady = true;
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: unknown }).code)
        : "DB_ERROR";
    dbErrorCode = code;
  }

  const healthy = hasDbUrl && hasAuthSecret && dbConnected && tablesReady;

  return NextResponse.json(
    {
      ok: healthy,
      checks: {
        databaseUrlConfigured: hasDbUrl,
        databaseConnected: dbConnected,
        databaseTablesReady: tablesReady,
        authSecretConfigured: hasAuthSecret,
        whatsappMode: getWhatsAppMode(),
        ...(dbErrorCode ? { dbErrorCode } : {}),
      },
    },
    { status: healthy ? 200 : 503 }
  );
}
