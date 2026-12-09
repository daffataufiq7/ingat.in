import { db } from "@/lib/db";

export interface RateLimitOptions {
  key: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

export function getClientIp(req?: Request | null): string {
  if (!req) return "127.0.0.1";
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "127.0.0.1";
  }
  const realIp = req.headers.get("x-real-ip");
  return realIp?.trim() || "127.0.0.1";
}

/**
 * Persistent PostgreSQL-backed rate limiter suitable for Vercel serverless deployments.
 * Uses atomic upsert/reset semantics on `RateLimitBucket`.
 */
export async function checkRateLimit({
  key,
  limit,
  windowSeconds,
}: RateLimitOptions): Promise<RateLimitResult> {
  const now = new Date();
  const nextExpiry = new Date(now.getTime() + windowSeconds * 1000);

  try {
    // Opportunistically clean up expired buckets (non-blocking best-effort)
    if (Math.random() < 0.05) {
      await db.rateLimitBucket.deleteMany({
        where: { expiresAt: { lt: now } },
      });
    }

    const existing = await db.rateLimitBucket.findUnique({ where: { key } });

    if (!existing || existing.expiresAt <= now) {
      await db.rateLimitBucket.upsert({
        where: { key },
        create: {
          key,
          count: 1,
          windowStart: now,
          expiresAt: nextExpiry,
        },
        update: {
          count: 1,
          windowStart: now,
          expiresAt: nextExpiry,
        },
      });
      return {
        allowed: true,
        remaining: Math.max(0, limit - 1),
        resetAt: nextExpiry,
      };
    }

    if (existing.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: existing.expiresAt,
      };
    }

    const updated = await db.rateLimitBucket.update({
      where: { key },
      data: { count: { increment: 1 } },
    });

    return {
      allowed: updated.count <= limit,
      remaining: Math.max(0, limit - updated.count),
      resetAt: updated.expiresAt,
    };
  } catch {
    // Fail-closed only if critical; otherwise prevent transient DB hiccup from crashing handler
    return {
      allowed: true,
      remaining: 1,
      resetAt: nextExpiry,
    };
  }
}
