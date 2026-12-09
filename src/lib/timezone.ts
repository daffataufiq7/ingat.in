import { fromZonedTime, toZonedTime, formatInTimeZone } from "date-fns-tz";
import { id as idLocale } from "date-fns/locale";
import { differenceInCalendarDays, isBefore } from "date-fns";
import type { ReminderOffset, TaskStatus } from "@prisma/client";

export const DEFAULT_TIMEZONE = "Asia/Jakarta";

export const SUPPORTED_TIMEZONES = [
  { value: "Asia/Jakarta", label: "Asia/Jakarta (WIB - UTC+7)", short: "WIB" },
  { value: "Asia/Makassar", label: "Asia/Makassar (WITA - UTC+8)", short: "WITA" },
  { value: "Asia/Jayapura", label: "Asia/Jayapura (WIT - UTC+9)", short: "WIT" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT - UTC+8)", short: "SGT" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (JST - UTC+9)", short: "JST" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)", short: "GMT" },
  { value: "UTC", label: "UTC (Coordinated Universal Time)", short: "UTC" },
];

export function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function sanitizeTimezone(tz?: string | null): string {
  if (!tz) return DEFAULT_TIMEZONE;
  return isValidTimezone(tz) ? tz : DEFAULT_TIMEZONE;
}

export function getTimezoneShortLabel(tz?: string | null): string {
  const clean = sanitizeTimezone(tz);
  const found = SUPPORTED_TIMEZONES.find((item) => item.value === clean);
  if (found) return found.short;
  return clean;
}

/**
 * Convert a local date ("YYYY-MM-DD") and time ("HH:mm", default "23:59") in a user's timezone into a UTC Date.
 */
export function localDateTimeToUtc(
  dateStr: string,
  timeStr: string | null | undefined,
  timezone?: string | null
): Date {
  const tz = sanitizeTimezone(timezone);
  const safeTime = timeStr && /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : "23:59";
  return fromZonedTime(`${dateStr}T${safeTime}:00`, tz);
}

/**
 * Format a UTC Date into Indonesian display string in the user's timezone.
 */
export function formatDateTimeInTz(
  date: Date | string,
  timezone?: string | null,
  includeTime = true
): string {
  const tz = sanitizeTimezone(timezone);
  const d = typeof date === "string" ? new Date(date) : date;
  const pattern = includeTime ? "d MMMM yyyy, HH.mm" : "d MMMM yyyy";
  const formatted = formatInTimeZone(d, tz, pattern, { locale: idLocale });
  return includeTime ? `${formatted} ${getTimezoneShortLabel(tz)}` : formatted;
}

export function formatDateInputInTz(date: Date | string, timezone?: string | null): string {
  const tz = sanitizeTimezone(timezone);
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, tz, "yyyy-MM-dd");
}

export function formatTimeInputInTz(date: Date | string, timezone?: string | null): string {
  const tz = sanitizeTimezone(timezone);
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, tz, "HH:mm");
}

/**
 * Get UTC boundaries for "today" in the user's configured timezone.
 */
export function getLocalTodayUtcRange(timezone?: string | null, now: Date = new Date()) {
  const tz = sanitizeTimezone(timezone);
  const localTodayStr = formatInTimeZone(now, tz, "yyyy-MM-dd");
  const startUtc = fromZonedTime(`${localTodayStr}T00:00:00.000`, tz);
  const endUtc = fromZonedTime(`${localTodayStr}T23:59:59.999`, tz);
  return { startUtc, endUtc, localTodayStr };
}

export type UrgencyBadgeInfo = {
  code: "OVERDUE" | "TODAY" | "H_1" | "H_2" | "H_3" | "H_7" | "UPCOMING" | "DONE";
  label: string;
  daysLeft: number;
  isOverdue: boolean;
  tone: "danger" | "warning" | "info" | "success" | "neutral";
};

/**
 * Dynamically compute overdue & deadline indicator (Terlambat, Hari Ini, H-1, H-2, H-3, H-7, etc.)
 * relative to the user's timezone.
 */
export function getDeadlineIndicator(
  deadline: Date | string,
  status: TaskStatus,
  timezone?: string | null,
  now: Date = new Date()
): UrgencyBadgeInfo {
  const tz = sanitizeTimezone(timezone);
  const deadlineDate = typeof deadline === "string" ? new Date(deadline) : deadline;

  if (status === "COMPLETED") {
    return {
      code: "DONE",
      label: "Selesai",
      daysLeft: 0,
      isOverdue: false,
      tone: "success",
    };
  }

  if (status === "CANCELLED") {
    return {
      code: "DONE",
      label: "Dibatalkan",
      daysLeft: 0,
      isOverdue: false,
      tone: "neutral",
    };
  }

  const zonedNow = toZonedTime(now, tz);
  const zonedDeadline = toZonedTime(deadlineDate, tz);
  const daysDiff = differenceInCalendarDays(zonedDeadline, zonedNow);

  if (isBefore(deadlineDate, now)) {
    return {
      code: "OVERDUE",
      label: "Terlambat",
      daysLeft: daysDiff,
      isOverdue: true,
      tone: "danger",
    };
  }

  if (daysDiff <= 0) {
    return {
      code: "TODAY",
      label: "Hari Ini",
      daysLeft: 0,
      isOverdue: false,
      tone: "danger",
    };
  }

  if (daysDiff === 1) {
    return {
      code: "H_1",
      label: "H-1",
      daysLeft: 1,
      isOverdue: false,
      tone: "danger",
    };
  }

  if (daysDiff === 2) {
    return {
      code: "H_2",
      label: "H-2",
      daysLeft: 2,
      isOverdue: false,
      tone: "danger",
    };
  }

  if (daysDiff === 3) {
    return {
      code: "H_3",
      label: "H-3",
      daysLeft: 3,
      isOverdue: false,
      tone: "warning",
    };
  }

  if (daysDiff <= 7) {
    return {
      code: "H_7",
      label: daysDiff === 7 ? "H-7" : `H-${daysDiff}`,
      daysLeft: daysDiff,
      isOverdue: false,
      tone: daysDiff <= 4 ? "warning" : "success",
    };
  }

  return {
    code: "UPCOMING",
    label: `H-${daysDiff}`,
    daysLeft: daysDiff,
    isOverdue: false,
    tone: "neutral",
  };
}

/**
 * Compute exact UTC scheduled timestamp for a reminder offset (e.g. H_2 at 08:00 user's local time).
 */
export function calculateReminderScheduledAt(params: {
  deadlineUtc: Date;
  offset: ReminderOffset;
  timezone?: string | null;
  deliveryHour?: number;
  customReminderAt?: Date | null;
  now?: Date;
}): Date | null {
  const {
    deadlineUtc,
    offset,
    timezone,
    deliveryHour = 8,
    customReminderAt,
    now = new Date(),
  } = params;
  const tz = sanitizeTimezone(timezone);

  if (offset === "IMMEDIATE") {
    return new Date(now.getTime() + 5_000);
  }

  if (offset === "CUSTOM") {
    if (!customReminderAt) return null;
    return customReminderAt;
  }

  const offsetDaysMap: Record<string, number> = {
    H_7: 7,
    H_3: 3,
    H_2: 2,
    H_1: 1,
    H_0: 0,
  };

  const daysBefore = offsetDaysMap[offset];
  if (daysBefore === undefined) return null;

  const zonedDeadline = toZonedTime(deadlineUtc, tz);
  const targetLocal = new Date(zonedDeadline);
  targetLocal.setDate(targetLocal.getDate() - daysBefore);

  const yyyy = targetLocal.getFullYear();
  const mm = String(targetLocal.getMonth() + 1).padStart(2, "0");
  const dd = String(targetLocal.getDate()).padStart(2, "0");
  const hh = String(Math.max(0, Math.min(23, deliveryHour))).padStart(2, "0");

  const scheduledUtc = fromZonedTime(`${yyyy}-${mm}-${dd}T${hh}:00:00`, tz);

  // If the scheduled slot is after the task deadline itself, pull back 2 hours before deadline or skip
  if (scheduledUtc >= deadlineUtc) {
    const twoHoursBefore = new Date(deadlineUtc.getTime() - 2 * 60 * 60 * 1000);
    return twoHoursBefore > now ? twoHoursBefore : null;
  }

  return scheduledUtc;
}
