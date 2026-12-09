import type { UserRole } from "@prisma/client";
import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      image?: string | null;
      role: UserRole;
      timezone: string;
    };
  }

  interface User {
    id: string;
    role?: UserRole;
    timezone?: string;
  }
}
