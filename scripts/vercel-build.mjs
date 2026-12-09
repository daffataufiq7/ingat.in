import { execSync } from "node:child_process";

function run(cmd, env = process.env) {
  execSync(cmd, { stdio: "inherit", env });
}

const resolvedDbUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  process.env.STORAGE_PRISMA_URL ||
  process.env.STORAGE_URL ||
  "";

const buildEnv = {
  ...process.env,
  ...(resolvedDbUrl ? { DATABASE_URL: resolvedDbUrl } : {}),
};

console.log("[vercel-build] Generating Prisma Client...");
run("npx prisma generate", buildEnv);

if (resolvedDbUrl) {
  console.log("[vercel-build] Database URL detected. Applying Prisma migrations...");
  run("npx prisma migrate deploy", buildEnv);
} else {
  console.warn(
    "[vercel-build] WARNING: DATABASE_URL is not configured yet. Skipping `prisma migrate deploy` for this build. Attach Vercel Storage (Postgres/Neon) and redeploy to create database tables."
  );
}

console.log("[vercel-build] Building Next.js production bundle...");
run("npx next build", buildEnv);
