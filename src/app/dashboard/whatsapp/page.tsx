import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getWhatsAppIntegrationStatus } from "@/server/whatsapp/linking-service";
import { WhatsAppIntegrationClient } from "@/components/whatsapp/whatsapp-integration-client";

export const metadata: Metadata = {
  title: "Integrasi WhatsApp",
};

export default async function WhatsAppIntegrationPage() {
  const user = await requireUser();
  const statusData = await getWhatsAppIntegrationStatus(user.id);

  return (
    <WhatsAppIntegrationClient
      timezone={user.timezone}
      data={statusData}
    />
  );
}
