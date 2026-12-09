import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalize Indonesian or international phone numbers into digit-only E.164 (without '+').
 * Examples:
 *  - "0812-3456-7890" -> "6281234567890"
 *  - "+62 812 3456 7890" -> "6281234567890"
 *  - "81234567890" -> "6281234567890"
 */
export function normalizePhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

/**
 * Mask a phone number for privacy display & logs:
 * "6281234567890" -> "+62 812-****-7890"
 */
export function maskPhoneNumber(raw: string | null | undefined): string {
  if (!raw) return "-";
  const normalized = normalizePhoneNumber(raw);
  if (normalized.length < 8) return "****";
  if (normalized.startsWith("62")) {
    const prefix = normalized.slice(2, 5);
    const suffix = normalized.slice(-4);
    return `+62 ${prefix}-****-${suffix}`;
  }
  return `+${normalized.slice(0, 3)}-****-${normalized.slice(-4)}`;
}

export const PRIORITY_LABELS: Record<string, string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
  URGENT: "Mendesak",
};

export const STATUS_LABELS: Record<string, string> = {
  TODO: "Belum Dikerjakan",
  IN_PROGRESS: "Sedang Dikerjakan",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const SOURCE_LABELS: Record<string, string> = {
  WEBSITE: "Website",
  WHATSAPP: "WhatsApp",
};

export const REMINDER_OFFSET_LABELS: Record<string, string> = {
  H_7: "H-7 (7 hari sebelum)",
  H_3: "H-3 (3 hari sebelum)",
  H_2: "H-2 (2 hari sebelum)",
  H_1: "H-1 (1 hari sebelum)",
  H_0: "Hari H",
  IMMEDIATE: "Segera",
  CUSTOM: "Kustom",
};

export const REMINDER_OFFSET_SHORT: Record<string, string> = {
  H_7: "H-7",
  H_3: "H-3",
  H_2: "H-2",
  H_1: "H-1",
  H_0: "Hari H",
  IMMEDIATE: "Segera",
  CUSTOM: "Kustom",
};

export const RECURRENCE_LABELS: Record<string, string> = {
  DAILY: "Harian",
  WEEKLY: "Mingguan",
  BIWEEKLY: "Dua Mingguan",
  MONTHLY: "Bulanan",
};
