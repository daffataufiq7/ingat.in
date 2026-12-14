export interface WhatsAppSendResult {
  success: boolean;
  provider: "meta" | "mock";
  externalMessageId: string | null;
  deliveryStatus: "SENT" | "DELIVERED" | "FAILED";
  renderedPreview: string;
  errorMessage?: string;
}

export interface SendTextParams {
  to: string;
  body: string;
  userId?: string | null;
  detectedIntent?: string;
}

export interface SendReminderParams {
  to: string;
  userName: string;
  taskTitle: string;
  deadlineFormatted: string;
  remainingLabel: string;
  offsetLabel: string;
  userId?: string | null;
  within24hWindow?: boolean;
}

export interface WhatsAppProvider {
  readonly mode: "meta" | "mock";
  sendTextMessage(params: SendTextParams): Promise<WhatsAppSendResult>;
  sendReminderMessage(params: SendReminderParams): Promise<WhatsAppSendResult>;
}

export function formatReminderWhatsAppText(params: SendReminderParams): string {
  const firstName = params.userName.split(" ")[0] || params.userName;
  return [
    `🔔 Pengingat Tugas ${params.offsetLabel}`,
    "",
    `Halo, ${firstName}!`,
    "",
    "Kamu memiliki tugas yang akan segera dikumpulkan.",
    "",
    `📝 ${params.taskTitle}`,
    `📅 Deadline: ${params.deadlineFormatted}`,
    `⏳ ${params.remainingLabel}`,
    "",
    "Balas 'selesai' untuk menandai tugas atau 'tunda' untuk mengatur ulang pengingat.",
  ].join("\n");
}
