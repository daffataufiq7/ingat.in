import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { authConfig } from "@/lib/auth.config";
import { db } from "@/lib/db";
import { loginSchema } from "@/lib/validations";
import { isGoogleOAuthEnabled } from "@/lib/env";
import { ensureDefaultCategories } from "@/server/services/category-service";
import { ensureUserProvisioned } from "@/server/services/user-service";
import { AppError } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/rate-limit";

const providers = [
  Credentials({
    name: "Email & Kata Sandi",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Kata Sandi", type: "password" },
    },
    async authorize(credentials) {
      const parsed = loginSchema.safeParse(credentials);
      if (!parsed.success) return null;

      const { email, password } = parsed.data;
      const rl = await checkRateLimit({
        key: `auth:login:${email}`,
        limit: 10,
        windowSeconds: 300,
      });
      if (!rl.allowed) {
        return null;
      }

      const user = await db.user.findUnique({
        where: { email },
        include: { settings: true },
      });

      if (!user || !user.passwordHash || !user.isActive) {
        return null;
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        return null;
      }

      await ensureUserProvisioned(user.id);

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        role: user.role,
        timezone: user.settings?.timezone || "Asia/Jakarta",
      };
    },
  }),
  ...(isGoogleOAuthEnabled()
    ? [
        Google({
          clientId: process.env.AUTH_GOOGLE_ID!,
          clientSecret: process.env.AUTH_GOOGLE_SECRET!,
        }),
      ]
    : []),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers,
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account }) {
      if (account?.provider === "google" && user.email) {
        const cleanEmail = user.email.trim().toLowerCase();
        let dbUser = await db.user.findUnique({
          where: { email: cleanEmail },
          include: { settings: true },
        });

        if (!dbUser) {
          dbUser = await db.user.create({
            data: {
              name: user.name || cleanEmail.split("@")[0] || "Pengguna",
              email: cleanEmail,
              image: user.image,
              emailVerified: new Date(),
              role: "USER",
            },
            include: { settings: true },
          });
          await ensureDefaultCategories(dbUser.id);
          await ensureUserProvisioned(dbUser.id);
        } else if (!dbUser.isActive) {
          return false;
        }

        await db.account.upsert({
          where: {
            provider_providerAccountId: {
              provider: account.provider,
              providerAccountId: account.providerAccountId,
            },
          },
          create: {
            userId: dbUser.id,
            type: account.type,
            provider: account.provider,
            providerAccountId: account.providerAccountId,
            access_token: account.access_token,
            refresh_token: account.refresh_token,
            expires_at: account.expires_at,
            token_type: account.token_type,
            scope: account.scope,
            id_token: account.id_token,
          },
          update: {
            access_token: account.access_token,
            expires_at: account.expires_at,
          },
        });

        user.id = dbUser.id;
        user.role = dbUser.role;
        user.timezone = dbUser.settings?.timezone || "Asia/Jakarta";
      }
      return true;
    },
  },
});

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new AppError("Sesi Anda telah berakhir. Silakan masuk kembali.", 401, "UNAUTHORIZED");
  }
  const dbUser = await db.user.findUnique({
    where: { id: session.user.id },
    include: { settings: true },
  });
  if (!dbUser || !dbUser.isActive) {
    throw new AppError("Akun tidak aktif atau tidak ditemukan.", 401, "UNAUTHORIZED");
  }
  return {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    image: dbUser.image,
    role: dbUser.role,
    timezone: dbUser.settings?.timezone || "Asia/Jakarta",
    settings: dbUser.settings,
  };
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") {
    throw new AppError("Akses ditolak. Halaman ini khusus Administrator.", 403, "FORBIDDEN");
  }
  return user;
}
