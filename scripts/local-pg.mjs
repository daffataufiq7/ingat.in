import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import path from "node:path";
import fs from "node:fs";

const port = Number(process.env.LOCAL_PG_PORT || 5433);
const host = process.env.LOCAL_PG_HOST || "127.0.0.1";
const dataDir = path.resolve(
  process.cwd(),
  process.env.LOCAL_PG_DATA_DIR || ".pglite-data"
);

fs.mkdirSync(dataDir, { recursive: true });

async function main() {
  console.log(`[local-pg] Initializing persistent PostgreSQL engine at ${dataDir}...`);
  const db = await PGlite.create({ dataDir });
  await db.exec("SELECT 1;");

  const server = new PGLiteSocketServer({
    db,
    port,
    host,
  });

  await server.start();
  console.log(
    `[local-pg] PostgreSQL wire server listening on postgresql://postgres:postgres@${host}:${port}/postgres?sslmode=disable`
  );

  const shutdown = async () => {
    console.log("\n[local-pg] Shutting down...");
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[local-pg] Fatal error:", err);
  process.exit(1);
});
