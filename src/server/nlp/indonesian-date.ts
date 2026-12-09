import { addDays, addMonths, addWeeks } from "date-fns";
import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { localDateTimeToUtc, sanitizeTimezone } from "@/lib/timezone";

const INDONESIAN_MONTHS: Record<string, number> = {
  januari: 1,
  jan: 1,
  februari: 2,
  feb: 2,
  pebruari: 2,
  maret: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  agustus: 8,
  agu: 8,
  ags: 8,
  agt: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  november: 11,
  nov: 11,
  nopember: 11,
  desember: 12,
  des: 12,
};

const INDONESIAN_WEEKDAYS: Record<string, number> = {
  minggu: 0,
  ahad: 0,
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  "jum'at": 5,
  sabtu: 6,
};

const WORD_NUMBERS: Record<string, number> = {
  satu: 1,
  se: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  empatbelas: 14,
};

export interface ParsedIndonesianDateTime {
  foundDate: boolean;
  foundTime: boolean;
  dateStr: string; // YYYY-MM-DD in user's timezone
  timeStr: string; // HH:mm in user's timezone
  utcDate: Date;
  matchedFragments: string[];
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseWordOrDigitNumber(raw: string): number | null {
  const clean = raw.trim().toLowerCase();
  if (/^\d+$/.test(clean)) return Number(clean);
  return WORD_NUMBERS[clean] ?? null;
}

/**
 * Parse Indonesian time phrases such as:
 *  - "jam 23.59", "pukul 14:30", "jam 10 pagi", "jam 7 malam", "jam 2 siang", "jam 4 sore"
 */
export function parseIndonesianTime(text: string): {
  found: boolean;
  timeStr: string;
  matchedText?: string;
} {
  const regex =
    /\b(?:jam|pukul|pkl\.?)\s*(\d{1,2})(?:[.:](\d{2}))?\s*(pagi|siang|sore|petang|malam|wib|wita|wit)?\b/i;
  const match = text.match(regex);

  if (!match) {
    return { found: false, timeStr: "23:59" };
  }

  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const meridiem = (match[3] || "").toLowerCase();

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return { found: false, timeStr: "23:59" };
  }

  if (meridiem === "pagi") {
    if (hour === 12) hour = 0;
  } else if (meridiem === "siang") {
    if (hour >= 1 && hour <= 10) hour += 12;
  } else if (meridiem === "sore" || meridiem === "petang") {
    if (hour >= 1 && hour <= 11) hour += 12;
  } else if (meridiem === "malam") {
    if (hour === 12) {
      return { found: true, timeStr: "23:59", matchedText: match[0] };
    }
    if (hour >= 1 && hour <= 11) hour += 12;
  }

  return {
    found: true,
    timeStr: `${pad2(hour)}:${pad2(minute)}`,
    matchedText: match[0],
  };
}

/**
 * Parse Indonesian natural language date + time expressions relative to the user's configured timezone.
 */
export function parseIndonesianDateTime(
  text: string,
  options?: { timezone?: string | null; now?: Date }
): ParsedIndonesianDateTime {
  const tz = sanitizeTimezone(options?.timezone);
  const now = options?.now ?? new Date();
  const zonedNow = toZonedTime(now, tz);

  const matchedFragments: string[] = [];
  const timeParsed = parseIndonesianTime(text);
  if (timeParsed.found && timeParsed.matchedText) {
    matchedFragments.push(timeParsed.matchedText);
  }

  let targetLocalDate: Date | null = null;

  // 1. Explicit ISO date: YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    targetLocalDate = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
      12,
      0,
      0
    );
    matchedFragments.push(isoMatch[0]);
  }

  // 2. Explicit Indonesian day + month (+ optional year): "(tanggal) 15 Desember (2026)"
  if (!targetLocalDate) {
    const monthNamesPattern = Object.keys(INDONESIAN_MONTHS).join("|");
    const explicitRegex = new RegExp(
      `\\b(?:(?:deadline|tenggat)\\s+)?(?:(?:tanggal|tgl\\.?)\\s+)?(\\d{1,2})\\s+(${monthNamesPattern})(?:\\s+(20\\d{2}))?\\b`,
      "i"
    );
    const m = text.match(explicitRegex);
    if (m) {
      const day = Number(m[1]);
      const monthNum = INDONESIAN_MONTHS[m[2].toLowerCase()];
      let year = m[3] ? Number(m[3]) : zonedNow.getFullYear();

      if (day >= 1 && day <= 31 && monthNum) {
        const candidate = new Date(year, monthNum - 1, day, 23, 59, 0);
        // Roll forward to next year if no explicit year was stated and date already passed by > 1 day
        if (!m[3] && candidate.getTime() < zonedNow.getTime() - 24 * 60 * 60 * 1000) {
          year += 1;
        }
        targetLocalDate = new Date(year, monthNum - 1, day, 12, 0, 0);
        matchedFragments.push(m[0]);
      }
    }
  }

  // 3. Relative simple keywords: "hari ini", "besok", "lusa", "seminggu lagi", "sebulan lagi"
  if (!targetLocalDate) {
    if (/\bhari\s+ini\b/i.test(text)) {
      const m = text.match(/\bhari\s+ini\b/i)!;
      targetLocalDate = new Date(zonedNow);
      matchedFragments.push(m[0]);
    } else if (/\bbesok\b/i.test(text)) {
      const m = text.match(/\bbesok\b/i)!;
      targetLocalDate = addDays(zonedNow, 1);
      matchedFragments.push(m[0]);
    } else if (/\blusa\b/i.test(text)) {
      const m = text.match(/\blusa\b/i)!;
      targetLocalDate = addDays(zonedNow, 2);
      matchedFragments.push(m[0]);
    } else if (/\bseminggu\s+lagi\b/i.test(text)) {
      const m = text.match(/\bseminggu\s+lagi\b/i)!;
      targetLocalDate = addWeeks(zonedNow, 1);
      matchedFragments.push(m[0]);
    } else if (/\bsebulan\s+lagi\b/i.test(text)) {
      const m = text.match(/\bsebulan\s+lagi\b/i)!;
      targetLocalDate = addMonths(zonedNow, 1);
      matchedFragments.push(m[0]);
    }
  }

  // 4. Relative N days/weeks/months from now: "dua hari lagi", "3 minggu lagi", "2 bulan lagi"
  if (!targetLocalDate) {
    const numWordsPattern = `\\d+|${Object.keys(WORD_NUMBERS).join("|")}`;
    const relOffsetRegex = new RegExp(
      `\\b(${numWordsPattern})\\s+(hari|minggu|pekan|bulan)\\s+lagi\\b`,
      "i"
    );
    const m = text.match(relOffsetRegex);
    if (m) {
      const amount = parseWordOrDigitNumber(m[1]);
      const unit = m[2].toLowerCase();
      if (amount && amount > 0) {
        if (unit === "hari") targetLocalDate = addDays(zonedNow, amount);
        else if (unit === "minggu" || unit === "pekan")
          targetLocalDate = addWeeks(zonedNow, amount);
        else if (unit === "bulan") targetLocalDate = addMonths(zonedNow, amount);
        matchedFragments.push(m[0]);
      }
    }
  }

  // 5. Named weekdays: "Jumat depan", "hari Jumat", "Senin ini", OR "minggu depan" ("next week")
  if (!targetLocalDate) {
    // Distinguish "minggu depan" / "pekan depan" (next week = +7 days) from "hari Minggu depan" (next Sunday)
    if (/\b(?:minggu|pekan)\s+depan\b/i.test(text) && !/\bhari\s+minggu\s+depan\b/i.test(text)) {
      const m = text.match(/\b(?:minggu|pekan)\s+depan\b/i)!;
      targetLocalDate = addDays(zonedNow, 7);
      matchedFragments.push(m[0]);
    } else {
      const weekdayPattern = Object.keys(INDONESIAN_WEEKDAYS).join("|");
      const weekdayRegex = new RegExp(
        `\\b(?:(hari)\\s+)?(${weekdayPattern})(?:\\s+(depan|ini|besok))?\\b`,
        "i"
      );
      const m = text.match(weekdayRegex);
      if (m && (m[1] || m[3] || !["minggu"].includes(m[2].toLowerCase()))) {
        const targetDow = INDONESIAN_WEEKDAYS[m[2].toLowerCase()];
        const qualifier = (m[3] || "").toLowerCase();
        const currentDow = zonedNow.getDay();

        let diff = (targetDow - currentDow + 7) % 7;
        if (diff === 0) {
          diff = qualifier === "ini" ? 0 : 7;
        } else if (qualifier === "depan" && diff <= 2) {
          // e.g. on Wednesday/Thursday saying "Jumat depan" often refers to next week's Friday or upcoming Friday;
          // standard Indonesian casual usage: upcoming occurrence if later in week, or +7 if same day.
          // Keep upcoming occurrence (diff > 0) so "Jumat depan" on Tuesday/Wednesday lands cleanly on the upcoming Friday,
          // or if today IS Friday, lands +7 days.
        }

        targetLocalDate = addDays(zonedNow, diff);
        matchedFragments.push(m[0]);
      }
    }
  }

  // 6. Day-of-month only: "tanggal 5", "tgl 15"
  if (!targetLocalDate) {
    const domMatch = text.match(/\b(?:tanggal|tgl\.?)\s*(\d{1,2})\b/i);
    if (domMatch) {
      const dayNum = Number(domMatch[1]);
      if (dayNum >= 1 && dayNum <= 31) {
        let year = zonedNow.getFullYear();
        let month = zonedNow.getMonth();
        if (dayNum < zonedNow.getDate()) {
          month += 1;
          if (month > 11) {
            month = 0;
            year += 1;
          }
        }
        targetLocalDate = new Date(year, month, dayNum, 12, 0, 0);
        matchedFragments.push(domMatch[0]);
      }
    }
  }

  const foundDate = Boolean(targetLocalDate);
  const resolvedLocal = targetLocalDate ?? zonedNow;
  const yyyy = resolvedLocal.getFullYear();
  const mm = pad2(resolvedLocal.getMonth() + 1);
  const dd = pad2(resolvedLocal.getDate());
  const dateStr = `${yyyy}-${mm}-${dd}`;
  const fallbackDateStr = formatInTimeZone(now, tz, "yyyy-MM-dd");

  const finalDateStr = foundDate ? dateStr : fallbackDateStr;
  const utcDate = localDateTimeToUtc(finalDateStr, timeParsed.timeStr, tz);

  return {
    foundDate,
    foundTime: timeParsed.found,
    dateStr: finalDateStr,
    timeStr: timeParsed.timeStr,
    utcDate,
    matchedFragments,
  };
}
