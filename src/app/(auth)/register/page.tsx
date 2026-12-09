import type { Metadata } from "next";
import { isGoogleOAuthEnabled } from "@/lib/env";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Daftar Gratis",
  description: "Daftar akun gratis di Ingat.in untuk mulai mencatat tugas dan pengingat WhatsApp.",
};

export default function RegisterPage() {
  return <RegisterForm googleEnabled={isGoogleOAuthEnabled()} />;
}
