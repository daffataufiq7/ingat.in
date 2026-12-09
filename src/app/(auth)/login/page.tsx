import type { Metadata } from "next";
import { isGoogleOAuthEnabled } from "@/lib/env";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk ke akun Ingat.in Anda.",
};

export default function LoginPage() {
  return <LoginForm googleEnabled={isGoogleOAuthEnabled()} />;
}
