import { getWhatsAppMode } from "@/lib/env";
import type { WhatsAppProvider } from "@/server/whatsapp/types";
import { MetaWhatsAppProvider } from "@/server/whatsapp/meta-provider";
import { MockWhatsAppProvider } from "@/server/whatsapp/mock-provider";

const mockInstance = new MockWhatsAppProvider();
const metaInstance = new MetaWhatsAppProvider();

export function getWhatsAppProvider(): WhatsAppProvider {
  return getWhatsAppMode() === "meta" ? metaInstance : mockInstance;
}
