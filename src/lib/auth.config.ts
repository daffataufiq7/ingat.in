import type { NextAuthConfig } from "next-auth";
import type { UserRole } from "@prisma/client";

export const authConfig: NextAuthConfig = {
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = Boolean(auth?.user);
      const pathname = nextUrl.pathname;

      const isProtected =
        pathname.startsWith("/dashboard") || pathname.startsWith("/admin");

      if (isProtected) {
        if (!isLoggedIn) return false;
        if (pathname.startsWith("/admin") && auth?.user?.role !== "ADMIN") {
          return Response.redirect(new URL("/dashboard", nextUrl));
        }
        return true;
      }

      if (isLoggedIn && (pathname === "/login" || pathname === "/register")) {
        return Response.redirect(new URL("/dashboard", nextUrl));
      }

      return true;
    },
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = (user.role as UserRole) || "USER";
        token.timezone = user.timezone || "Asia/Jakarta";
      }
      if (trigger === "update" && session) {
        if (session.name) token.name = session.name;
        if (session.timezone) token.timezone = session.timezone;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id || token.sub || "");
        session.user.role = ((token.role as UserRole) || "USER");
        session.user.timezone = String(token.timezone || "Asia/Jakarta");
      }
      return session;
    },
  },
  providers: [],
};
