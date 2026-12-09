import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listUserCategories } from "@/server/services/category-service";
import { getUserProfileAndSettings } from "@/server/services/user-service";
import { SettingsClient } from "@/components/settings/settings-client";

export const metadata: Metadata = {
  title: "Pengaturan",
};

export default async function SettingsPage() {
  const user = await requireUser();
  const [profileData, categories] = await Promise.all([
    getUserProfileAndSettings(user.id),
    listUserCategories(user.id),
  ]);

  const s = profileData.settings!;

  return (
    <SettingsClient
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
      }))}
      whatsappConnected={profileData.whatsappConnection?.status === "CONNECTED"}
      whatsappPhoneMasked={profileData.whatsappConnection?.phoneMasked ?? null}
      settings={{
        theme: s.theme,
        language: s.language,
        timezone: s.timezone,
        defaultCategoryId: s.defaultCategoryId,
        defaultPriority: s.defaultPriority,
        defaultReminderOffsets: s.defaultReminderOffsets,
        defaultReminderHour: s.defaultReminderHour,
        inAppNotifications: s.inAppNotifications,
        whatsappNotifications: s.whatsappNotifications,
      }}
    />
  );
}
