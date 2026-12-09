/**
 * Centralized server-side environment capability inspector.
 * Never expose raw secret values to client components.
 */

export type WhatsAppMode = "meta" | "mock";
export type NlpMode = "gemini_with_fallback" | "rule_based";

export function getWhatsAppMode(): WhatsAppMode {
  const configured = (process.env.WHATSAPP_PROVIDER || "mock").toLowerCase();
  const hasMetaCredentials = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN &&
      process.env.WHATSAPP_PHONE_NUMBER_ID &&
      process.env.WHATSAPP_VERIFY_TOKEN
  );

  if (configured === "meta" && hasMetaCredentials) {
    return "meta";
  }
  return "mock";
}

export function isMetaWebhookSignatureConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_APP_SECRET);
}

export function isGeminiEnabled(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

export function getNlpMode(): NlpMode {
  return isGeminiEnabled() ? "gemini_with_fallback" : "rule_based";
}

export function isGoogleOAuthEnabled(): boolean {
  return Boolean(
    process.env.AUTH_GOOGLE_ID &&
      process.env.AUTH_GOOGLE_ID.trim() !== "" &&
      process.env.AUTH_GOOGLE_SECRET &&
      process.env.AUTH_GOOGLE_SECRET.trim() !== ""
  );
}

export function getPublicSystemCapabilities() {
  const waMode = getWhatsAppMode();
  return {
    whatsappMode: waMode,
    isSimulationMode: waMode === "mock",
    metaWebhookSigned: isMetaWebhookSignatureConfigured(),
    nlpMode: getNlpMode(),
    geminiConfigured: isGeminiEnabled(),
    googleOAuthEnabled: isGoogleOAuthEnabled(),
    cronProtected: Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 16),
    officialWhatsAppNumber:
      process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER || "6281200000000",
    defaultTimezone: process.env.DEFAULT_TIMEZONE || "Asia/Jakarta",
  };
}
