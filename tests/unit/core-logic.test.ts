import { describe, expect, it } from "vitest";
import { parseIndonesianDateTime, parseIndonesianTime } from "@/server/nlp/indonesian-date";
import { parseWhatsAppCommandRuleBased } from "@/server/nlp/rule-parser";
import {
  calculateReminderScheduledAt,
  formatDateTimeInTz,
  getDeadlineIndicator,
  localDateTimeToUtc,
} from "@/lib/timezone";
import { computeNextRecurringDeadline } from "@/server/services/task-service";
import {
  createTaskSchema,
  deleteAccountSchema,
  registerSchema,
  whatsappLinkRequestSchema,
} from "@/lib/validations";
import { maskPhoneNumber, normalizePhoneNumber } from "@/lib/utils";

describe("Unit Tests — Indonesian Date & Time NLP, Timezone, Reminders, Recurrence & Validation", () => {
  // Reference local time: Wednesday, 9 Dec 2026 10:00 WIB (03:00 UTC)
  const refNow = new Date("2026-12-09T03:00:00.000Z");

  it("parses Indonesian time expressions accurately (pagi, siang, sore, malam, 24h)", () => {
    expect(parseIndonesianTime("besok jam 10 pagi").timeStr).toBe("10:00");
    expect(parseIndonesianTime("rapat jam 2 siang").timeStr).toBe("14:00");
    expect(parseIndonesianTime("kumpul pukul 4 sore").timeStr).toBe("16:00");
    expect(parseIndonesianTime("ingatkan jam 7 malam").timeStr).toBe("19:00");
    expect(parseIndonesianTime("deadline jam 23.59").timeStr).toBe("23:59");
    expect(parseIndonesianTime("tanpa jam").found).toBe(false);
  });

  it("parses Indonesian relative and explicit dates in user's timezone", () => {
    const hariIni = parseIndonesianDateTime("kumpul hari ini jam 15.00", {
      timezone: "Asia/Jakarta",
      now: refNow,
    });
    expect(hariIni.dateStr).toBe("2026-12-09");
    expect(hariIni.timeStr).toBe("15:00");

    const besok = parseIndonesianDateTime("tugas matematika besok jam 10 pagi", {
      timezone: "Asia/Jakarta",
      now: refNow,
    });
    expect(besok.dateStr).toBe("2026-12-10");
    expect(besok.timeStr).toBe("10:00");

    const lusa = parseIndonesianDateTime("presentasi lusa", {
      timezone: "Asia/Jakarta",
      now: refNow,
    });
    expect(lusa.dateStr).toBe("2026-12-11");

    const jumatDepan = parseIndonesianDateTime("laporan magang Jumat depan", {
      timezone: "Asia/Jakarta",
      now: refNow,
    });
    expect(jumatDepan.dateStr).toBe("2026-12-11");

    const mingguDepan = parseIndonesianDateTime("kuis minggu depan", {
      timezone: "Asia/Jakarta",
      now: refNow,
    });
    expect(mingguDepan.dateStr).toBe("2026-12-16");

    const duaHariLagi = parseIndonesianDateTime("kumpul dua hari lagi", {
      timezone: "Asia/Jakarta",
      now: refNow,
    });
    expect(duaHariLagi.dateStr).toBe("2026-12-11");

    const tigaMingguLagi = parseIndonesianDateTime("proyek tiga minggu lagi", {
      timezone: "Asia/Jakarta",
      now: refNow,
    });
    expect(tigaMingguLagi.dateStr).toBe("2026-12-30");

    // Day-of-month rollover: on Dec 9, "tanggal 5" rolls to Jan 5, 2027
    const tanggal5 = parseIndonesianDateTime("bayar kos tanggal 5", {
      timezone: "Asia/Jakarta",
      now: refNow,
    });
    expect(tanggal5.dateStr).toBe("2027-01-05");
  });

  it("parses the exact Master Prompt WhatsApp benchmark message", () => {
    const msg =
      "Catat tugas UAS PPKn membuat esai, deadline tanggal 15 Desember jam 23.59, ingatkan H-2.";
    const parsed = parseWhatsAppCommandRuleBased(msg, {
      timezone: "Asia/Jakarta",
      now: refNow,
    });

    expect(parsed.intent).toBe("CREATE_TASK");
    expect(parsed.taskDraft).toBeDefined();
    expect(parsed.taskDraft?.title).toBe("UAS PPKn membuat esai");
    expect(parsed.taskDraft?.inferredCategoryName).toBe("Kuliah");
    expect(parsed.taskDraft?.deadlineDate).toBe("2026-12-15");
    expect(parsed.taskDraft?.deadlineTime).toBe("23:59");
    expect(parsed.taskDraft?.reminderOffsets).toEqual(["H_2"]);
  });

  it("parses all required WhatsApp command intents (list, complete, update, delete, snooze, stop, link)", () => {
    expect(parseWhatsAppCommandRuleBased("INGAT-A9B8C7").intent).toBe("LINK_ACCOUNT");
    expect(parseWhatsAppCommandRuleBased("Daftar tugas").intent).toBe("LIST_TASKS");
    expect(parseWhatsAppCommandRuleBased("Tugas hari ini").intent).toBe("TODAY_TASKS");
    expect(parseWhatsAppCommandRuleBased("Tugas minggu ini").intent).toBe("WEEK_TASKS");
    expect(parseWhatsAppCommandRuleBased("Deadline terdekat").intent).toBe("NEAREST_DEADLINE");
    expect(parseWhatsAppCommandRuleBased("Tugas yang belum selesai").intent).toBe(
      "INCOMPLETE_TASKS"
    );
    expect(parseWhatsAppCommandRuleBased("Tugas yang terlambat").intent).toBe("OVERDUE_TASKS");

    const completeCmd = parseWhatsAppCommandRuleBased("Selesaikan tugas matematika");
    expect(completeCmd.intent).toBe("COMPLETE_TASK");
    expect(completeCmd.targetTaskQuery).toBe("matematika");

    const updateCmd = parseWhatsAppCommandRuleBased(
      "Ubah deadline laporan menjadi hari Jumat",
      { timezone: "Asia/Jakarta", now: refNow }
    );
    expect(updateCmd.intent).toBe("UPDATE_DEADLINE");
    expect(updateCmd.targetTaskQuery).toBe("laporan");
    expect(updateCmd.newDeadline?.deadlineDate).toBe("2026-12-11");

    const deleteCmd = parseWhatsAppCommandRuleBased("Hapus tugas matematika");
    expect(deleteCmd.intent).toBe("DELETE_TASK");
    expect(deleteCmd.targetTaskQuery).toBe("matematika");

    expect(parseWhatsAppCommandRuleBased("Tunda pengingat").intent).toBe("SNOOZE_REMINDER");
    expect(parseWhatsAppCommandRuleBased("Stop pengingat").intent).toBe("STOP_REMINDERS");
    expect(parseWhatsAppCommandRuleBased("Bantuan").intent).toBe("HELP");
  });

  it("converts timezones accurately across WIB, WITA, and WIT and calculates urgency badges", () => {
    const utcFromWib = localDateTimeToUtc("2026-12-15", "23:59", "Asia/Jakarta");
    expect(utcFromWib.toISOString()).toBe("2026-12-15T16:59:00.000Z");

    // 16:59 UTC is 00:59 next day in WITA (UTC+8) and 01:59 next day in WIT (UTC+9)
    expect(formatDateTimeInTz(utcFromWib, "Asia/Jakarta", true)).toContain("23.59 WIB");
    expect(formatDateTimeInTz(utcFromWib, "Asia/Makassar", true)).toContain("00.59 WITA");
    expect(formatDateTimeInTz(utcFromWib, "Asia/Jayapura", true)).toContain("01.59 WIT");

    // Urgency indicators relative to Dec 9, 2026
    const h2Deadline = localDateTimeToUtc("2026-12-11", "23:59", "Asia/Jakarta");
    expect(getDeadlineIndicator(h2Deadline, "TODO", "Asia/Jakarta", refNow).label).toBe("H-2");

    const overdueDeadline = localDateTimeToUtc("2026-12-08", "20:00", "Asia/Jakarta");
    const overdueBadge = getDeadlineIndicator(overdueDeadline, "TODO", "Asia/Jakarta", refNow);
    expect(overdueBadge.isOverdue).toBe(true);
    expect(overdueBadge.label).toBe("Terlambat");
  });

  it("calculates H-2 reminder schedule at 08:00 local time in UTC", () => {
    const deadlineUtc = localDateTimeToUtc("2026-12-15", "23:59", "Asia/Jakarta");
    const scheduled = calculateReminderScheduledAt({
      deadlineUtc,
      offset: "H_2",
      timezone: "Asia/Jakarta",
      deliveryHour: 8,
      now: refNow,
    });

    // Dec 13, 2026 08:00 WIB === Dec 13, 2026 01:00 UTC
    expect(scheduled?.toISOString()).toBe("2026-12-13T01:00:00.000Z");
  });

  it("generates recurring task deadlines accurately", () => {
    const base = new Date("2026-12-10T10:00:00.000Z");
    expect(computeNextRecurringDeadline(base, "DAILY", 1).toISOString()).toBe(
      "2026-12-11T10:00:00.000Z"
    );
    expect(computeNextRecurringDeadline(base, "WEEKLY", 1).toISOString()).toBe(
      "2026-12-17T10:00:00.000Z"
    );
    expect(computeNextRecurringDeadline(base, "BIWEEKLY", 1).toISOString()).toBe(
      "2026-12-24T10:00:00.000Z"
    );
  });

  it("validates schemas and masks/normalizes Indonesian phone numbers securely", () => {
    expect(normalizePhoneNumber("0812-3456-7890")).toBe("6281234567890");
    expect(normalizePhoneNumber("+62 812 3456 7890")).toBe("6281234567890");
    expect(maskPhoneNumber("081234567890")).toBe("+62 812-****-7890");

    expect(
      registerSchema.safeParse({
        name: "Daffa",
        email: "daffa@example.com",
        password: "weak",
      }).success
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        title: "Tugas Valid",
        deadlineDate: "2026-12-20",
        deadlineTime: "18:00",
      }).success
    ).toBe(true);

    expect(whatsappLinkRequestSchema.safeParse({ phoneNumber: "081234567890" }).success).toBe(
      true
    );
    expect(deleteAccountSchema.safeParse({ confirmation: "SALAH" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirmation: "HAPUS AKUN" }).success).toBe(true);
  });
});
