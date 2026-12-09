import type { RecurrencePattern, ReminderOffset, TaskPriority } from "@prisma/client";
import { parseIndonesianDateTime } from "@/server/nlp/indonesian-date";

export type WhatsAppCommandIntent =
  | "LINK_ACCOUNT"
  | "CONFIRM_YES"
  | "CONFIRM_NO"
  | "SELECT_OPTION"
  | "CREATE_TASK"
  | "LIST_TASKS"
  | "TODAY_TASKS"
  | "WEEK_TASKS"
  | "NEAREST_DEADLINE"
  | "INCOMPLETE_TASKS"
  | "OVERDUE_TASKS"
  | "COMPLETE_TASK"
  | "UPDATE_DEADLINE"
  | "DELETE_TASK"
  | "SNOOZE_REMINDER"
  | "STOP_REMINDERS"
  | "HELP"
  | "UNKNOWN";

export interface ParsedWhatsAppCommand {
  intent: WhatsAppCommandIntent;
  confidence: "high" | "medium" | "low";
  parserSource: "rule_based" | "gemini";
  linkCode?: string;
  selectionIndex?: number;
  targetTaskQuery?: string;
  taskDraft?: {
    title: string;
    description?: string | null;
    inferredCategoryName: string;
    priority: TaskPriority;
    deadlineDate: string;
    deadlineTime: string;
    hasExplicitDate: boolean;
    hasExplicitTime: boolean;
    reminderOffsets: ReminderOffset[];
    recurrencePattern?: RecurrencePattern | null;
  };
  newDeadline?: {
    deadlineDate: string;
    deadlineTime: string;
    hasExplicitDate: boolean;
    hasExplicitTime: boolean;
  };
}

export function inferCategoryFromText(text: string): string {
  const lower = text.toLowerCase();
  if (
    /\b(uas|uts|kuliah|kampus|dosen|makalah|esai|skripsi|praktikum|kuis|matematika|fisika|kimia|pemrograman|semester|kelas|presentasi kuliah)\b/.test(
      lower
    )
  ) {
    return "Kuliah";
  }
  if (
    /\b(bayar|tagihan|kos|listrik|air|internet|cicilan|pajak|gaji|invoice|transfer|uang|tabungan)\b/.test(
      lower
    )
  ) {
    return "Keuangan";
  }
  if (
    /\b(rapatkerja|kantor|klien|client|magang|kerja|meeting|sprint|deploy|laporan kuartal|proyek klien)\b/.test(
      lower
    )
  ) {
    return "Pekerjaan";
  }
  if (
    /\b(organisasi|himpunan|bem|panitia|kepanitiaan|ukm|komunitas|divisi|rapat anggota)\b/.test(
      lower
    )
  ) {
    return "Organisasi";
  }
  if (/\b(rapat|laporan)\b/.test(lower)) {
    return /\bmagang|kantor|kerja\b/.test(lower) ? "Pekerjaan" : "Organisasi";
  }
  return "Pribadi";
}

export function inferPriorityFromText(text: string): TaskPriority {
  const lower = text.toLowerCase();
  if (/\b(mendesak|urgent|darurat|penting sekali|segera)\b/.test(lower)) {
    return "URGENT";
  }
  if (/\b(prioritas\s+tinggi|penting|high)\b/.test(lower)) {
    return "HIGH";
  }
  if (/\b(prioritas\s+rendah|santai|low)\b/.test(lower)) {
    return "LOW";
  }
  return "MEDIUM";
}

export function inferRemindersFromText(text: string): ReminderOffset[] {
  const offsets = new Set<ReminderOffset>();
  if (/\bh\s*-\s*7\b/i.test(text)) offsets.add("H_7");
  if (/\bh\s*-\s*3\b/i.test(text)) offsets.add("H_3");
  if (/\bh\s*-\s*2\b/i.test(text)) offsets.add("H_2");
  if (/\bh\s*-\s*1\b/i.test(text)) offsets.add("H_1");
  if (/\bhari\s*h\b|\bh\s*-\s*0\b/i.test(text)) offsets.add("H_0");

  if (offsets.size === 0) {
    offsets.add("H_2");
  }
  return Array.from(offsets);
}

export function inferRecurrenceFromText(text: string): RecurrencePattern | null {
  const lower = text.toLowerCase();
  if (/\b(setiap\s+hari|tiap\s+hari|rutin\s+harian)\b/.test(lower)) return "DAILY";
  if (/\b(dua\s+minggu\s+sekali|2\s+minggu\s+sekali)\b/.test(lower)) return "BIWEEKLY";
  if (/\b(setiap\s+minggu|tiap\s+minggu|rutin\s+mingguan)\b/.test(lower)) return "WEEKLY";
  if (/\b(setiap\s+bulan|tiap\s+bulan|rutin\s+bulanan)\b/.test(lower)) return "MONTHLY";
  return null;
}

function cleanExtractedTaskTitle(
  raw: string,
  matchedDateFragments: string[]
): string {
  let cleaned = raw.trim();

  // Strip opening command verbs
  cleaned = cleaned.replace(
    /^(?:tolong\s+)?(?:catat\s+tugas|tambahkan\s+tugas|tambah\s+tugas|buat\s+tugas|catat|ingatkan\s+saya|ingatkan\s+aku|ingatkan)\s+/i,
    ""
  );

  // Strip reminder clauses such as ", ingatkan H-2" or "pengingat H-1"
  cleaned = cleaned.replace(
    /[,;]?\s*(?:tolong\s+)?(?:ingatkan|pengingat|reminder)\s+(?:saya\s+)?(?:h\s*-\s*[01237]|hari\s*h)(?:\s*(?:dan|,)\s*(?:h\s*-\s*[01237]|hari\s*h))*/gi,
    ""
  );

  // Strip priority & recurrence clauses
  cleaned = cleaned.replace(
    /[,;]?\s*prioritas\s+(?:rendah|sedang|tinggi|mendesak)/gi,
    ""
  );
  cleaned = cleaned.replace(
    /[,;]?\s*(?:setiap\s+hari|tiap\s+hari|setiap\s+minggu|tiap\s+minggu|setiap\s+bulan|tiap\s+bulan)/gi,
    ""
  );

  // Strip matched date/time fragments along with preceding "deadline" / "tenggat" / "pada"
  for (const frag of matchedDateFragments) {
    const escaped = frag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(
      new RegExp(`[,;]?\\s*(?:deadline|tenggat|pada|di)?\\s*${escaped}`, "gi"),
      ""
    );
  }

  // Clean leftover trailing connectors
  cleaned = cleaned
    .replace(/[,;]?\s*(?:deadline|tenggat)(?:\s+(?:tanggal|tgl\.?))?\s*$/i, "")
    .replace(/^[,;:\-\s]+|[,;.:\-\s]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (cleaned.length > 0) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  return cleaned;
}

/**
 * Deterministic, zero-cost Indonesian Rule-Based WhatsApp Command Parser.
 */
export function parseWhatsAppCommandRuleBased(
  rawMessage: string,
  options?: { timezone?: string | null; now?: Date }
): ParsedWhatsAppCommand {
  const message = rawMessage.trim();
  const lower = message.toLowerCase();

  // 1. Account Linking Code: "INGAT-XXXXXX" or "LINK INGAT-XXXXXX"
  const linkMatch = message.match(/\b(?:LINK\s+)?(INGAT-[A-Z0-9]{6})\b/i);
  if (linkMatch) {
    return {
      intent: "LINK_ACCOUNT",
      confidence: "high",
      parserSource: "rule_based",
      linkCode: linkMatch[1].toUpperCase(),
    };
  }

  // 2. Simple Yes / No / Numeric selection for multi-turn confirmations
  if (/^(ya|y|iya|lanjut|setuju|konfirmasi|hapus sekarang)$/i.test(lower)) {
    return {
      intent: "CONFIRM_YES",
      confidence: "high",
      parserSource: "rule_based",
    };
  }

  if (/^(tidak|batal|jangan|cancel|gak|enggak)$/i.test(lower)) {
    return {
      intent: "CONFIRM_NO",
      confidence: "high",
      parserSource: "rule_based",
    };
  }

  if (/^[1-9]$/.test(lower)) {
    return {
      intent: "SELECT_OPTION",
      confidence: "high",
      parserSource: "rule_based",
      selectionIndex: Number(lower),
    };
  }

  // 3. Help / Greeting
  if (/^(bantuan|help|menu|panduan|halo|hai|hi|ping|mulai|start)$/i.test(lower)) {
    return {
      intent: "HELP",
      confidence: "high",
      parserSource: "rule_based",
    };
  }

  // 4. Stop Reminders / Snooze Reminder
  if (/^(stop\s+pengingat|berhenti\s+pengingat|matikan\s+pengingat|unsubscribe)$/i.test(lower)) {
    return {
      intent: "STOP_REMINDERS",
      confidence: "high",
      parserSource: "rule_based",
    };
  }

  if (/^(tunda|tunda\s+pengingat|snooze)(?:\s+.*)?$/i.test(lower)) {
    return {
      intent: "SNOOZE_REMINDER",
      confidence: "high",
      parserSource: "rule_based",
    };
  }

  // 5. Query / Listing commands
  if (/^(tugas\s+hari\s+ini|jadwal\s+hari\s+ini)$/i.test(lower)) {
    return { intent: "TODAY_TASKS", confidence: "high", parserSource: "rule_based" };
  }

  if (/^(tugas\s+minggu\s+ini|jadwal\s+minggu\s+ini)$/i.test(lower)) {
    return { intent: "WEEK_TASKS", confidence: "high", parserSource: "rule_based" };
  }

  if (/^(deadline\s+terdekat|tenggat\s+terdekat)$/i.test(lower)) {
    return {
      intent: "NEAREST_DEADLINE",
      confidence: "high",
      parserSource: "rule_based",
    };
  }

  if (/^(tugas\s+(?:yang\s+)?terlambat|terlambat|overdue)$/i.test(lower)) {
    return {
      intent: "OVERDUE_TASKS",
      confidence: "high",
      parserSource: "rule_based",
    };
  }

  if (
    /^(tugas\s+(?:yang\s+)?belum\s+selesai|belum\s+selesai)$/i.test(lower)
  ) {
    return {
      intent: "INCOMPLETE_TASKS",
      confidence: "high",
      parserSource: "rule_based",
    };
  }

  if (/^(daftar\s+tugas|semua\s+tugas|lihat\s+tugas|list\s+tugas|cek\s+tugas)$/i.test(lower)) {
    return { intent: "LIST_TASKS", confidence: "high", parserSource: "rule_based" };
  }

  // 6. Complete Task: "Selesaikan tugas matematika" or bare "selesai"
  const completeMatch = message.match(
    /^(?:selesaikan(?:\s+tugas)?|tandai\s+selesai(?:\s+tugas)?|done|selesai)(?:\s+(.+))?$/i
  );
  if (completeMatch) {
    return {
      intent: "COMPLETE_TASK",
      confidence: "high",
      parserSource: "rule_based",
      targetTaskQuery: completeMatch[1]?.trim() || "",
    };
  }

  // 7. Update Deadline: "Ubah deadline laporan menjadi hari Jumat"
  const updateMatch = message.match(
    /^(?:ubah|ganti|geser|undur)\s+(?:deadline|tenggat|jadwal)(?:\s+tugas)?\s+(.+?)\s+(?:menjadi|ke|jadi)\s+(.+)$/i
  );
  if (updateMatch) {
    const queryTitle = updateMatch[1].trim();
    const newDatePhrase = updateMatch[2].trim();
    const dt = parseIndonesianDateTime(newDatePhrase, options);
    return {
      intent: "UPDATE_DEADLINE",
      confidence: dt.foundDate ? "high" : "low",
      parserSource: "rule_based",
      targetTaskQuery: queryTitle,
      newDeadline: {
        deadlineDate: dt.dateStr,
        deadlineTime: dt.timeStr,
        hasExplicitDate: dt.foundDate,
        hasExplicitTime: dt.foundTime,
      },
    };
  }

  // 8. Delete Task: "Hapus tugas matematika"
  const deleteMatch = message.match(
    /^(?:hapus|delete|batalkan)\s+tugas\s+(.+)$/i
  );
  if (deleteMatch) {
    return {
      intent: "DELETE_TASK",
      confidence: "high",
      parserSource: "rule_based",
      targetTaskQuery: deleteMatch[1].trim(),
    };
  }

  // 9. Create Task: "Catat tugas ...", "Tambahkan tugas ...", "Ingatkan ..."
  const isExplicitCreate =
    /^(?:tolong\s+)?(?:catat\s+tugas|tambahkan\s+tugas|tambah\s+tugas|buat\s+tugas|catat|ingatkan)\b/i.test(
      message
    );

  if (isExplicitCreate) {
    const dt = parseIndonesianDateTime(message, options);
    const title = cleanExtractedTaskTitle(message, dt.matchedFragments);

    return {
      intent: "CREATE_TASK",
      confidence: title.length >= 2 && dt.foundDate ? "high" : "medium",
      parserSource: "rule_based",
      taskDraft: {
        title,
        inferredCategoryName: inferCategoryFromText(title || message),
        priority: inferPriorityFromText(message),
        deadlineDate: dt.dateStr,
        deadlineTime: dt.timeStr,
        hasExplicitDate: dt.foundDate,
        hasExplicitTime: dt.foundTime,
        reminderOffsets: inferRemindersFromText(message),
        recurrencePattern: inferRecurrenceFromText(message),
      },
    };
  }

  return {
    intent: "UNKNOWN",
    confidence: "low",
    parserSource: "rule_based",
  };
}
