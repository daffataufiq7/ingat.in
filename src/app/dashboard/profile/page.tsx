import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getUserProfileAndSettings } from "@/server/services/user-service";
import { ProfileClient } from "@/components/settings/profile-client";

export const metadata: Metadata = {
  title: "Profil Saya",
};

export default async function ProfilePage() {
  const user = await requireUser();
  const data = await getUserProfileAndSettings(user.id);

  return (
    <ProfileClient
      profile={{
        id: data.id,
        name: data.name,
        email: data.email,
        phone: data.phone,
        image: data.image,
        role: data.role,
        hasPassword: data.hasPassword,
        createdAt: data.createdAt.toISOString(),
      }}
    />
  );
}
