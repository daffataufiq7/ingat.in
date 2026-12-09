import { GoogleGenerativeAI } from "@google/generative-ai";
import { z } from "zod";
import { isGeminiEnabled } from "@/lib/env";
import { sanitizeTimezone } from "@/lib/timezone";
import { formatInTimeZone } from "date-fns-tz";
import type { ParsedWhatsAppCommand } from "@/server/nlp/rule-parser";

const geminiStructuredSchema = z.object({
  intent: z.enum([
    "CREATE_TASK",
    "LIST_TASKS",
    "TODAY_TASKS",
    "WEEK_TASKS",
    "NEAREST_DEADLINE",
    "INCOMPLETE_TASKS",
    "OVERDUE_TASKS",
    "COMPLETE_TASK",
    "UPDATE_DEADLINE",
    "DELETE_TASK",
    "SNOOZE_REMINDER",
    "STOP_REMINDERS",
    "HELP",
    "UNKNOWN",
  ]),
  targetTaskQuery: z.string().optional().nullable(),
  taskDraft: z
    .object({
      title: z.string().min(1).max(200),
      inferredCategoryName: z
        .enum(["Kuliah", "Pekerjaan", "Pribadi", "Organisasi", "Keuangan", "Lainnya"])
        .default("Pribadi"),
      priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
      deadlineDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      deadlineTime: z
        .string()
        .regex(/^\d{2}:\d{2}$/)
        .default("23:59"),
      hasExplicitDate: z.boolean().default(true),
      hasExplicitTime: z.boolean().default(false),
      reminderOffsets: z
        .array(z.enum(["H_7", "H_3", "H_2", "H_1", "H_0"]))
        .default(["H_2"]),
      recurrencePattern: z
        .enum(["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY"])
        .nullable()
        .optional(),
    })
    .optional()
    .nullable(),
  newDeadline: z
    .object({
      deadlineDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      deadlineTime: z
        .string()
        .regex(/^\d{2}:\d{2}$/)
        .default("23:59"),
      hasExplicitDate: z.boolean().default(true),
      hasExplicitTime: z.boolean().default(false),
    })
    .optional()
    .nullable(),
});

/**
 * Optional Google Gemini NLP enhancement with strict Zod output validation.
 * Never executes DB queries directly; returns a validated command DTO or null on quota/network error.
 */
export async function parseWhatsAppCommandWithGemini(
  rawMessage: string,
  options?: { timezone?: string | null; now?: Date }
): Promise<ParsedWhatsAppCommand | null> {
  if (!isGeminiEnabled()) {
    return null;
  }

  try {
    const tz = sanitizeTimezone(options?.timezone);
    const now = options?.now ?? new Date();
    const currentLocalTime = formatInTimeZone(now, tz, "yyyy-MM-dd HH:mm (EEEE)");

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });

    const systemInstruction = `Kamu adalah parser JSON untuk aplikasi manajemen tugas berbahasa Indonesia "Ingat.in".
Waktu lokal pengguna saat ini: ${currentLocalTime}, Zona Waktu: ${tz}.
Kembalikan HANYA objek JSON valid sesuai skema berikut:
{
  "intent": "CREATE_TASK" | "LIST_TASKS" | "TODAY_TASKS" | "WEEK_TASKS" | "NEAREST_DEADLINE" | "INCOMPLETE_TASKS" | "OVERDUE_TASKS" | "COMPLETE_TASK" | "UPDATE_DEADLINE" | "DELETE_TASK" | "SNOOZE_REMINDER" | "STOP_REMINDERS" | "HELP" | "UNKNOWN",
  "targetTaskQuery": string | null,
  "taskDraft": {
    "title": string,
    "inferredCategoryName": "Kuliah" | "Pekerjaan" | "Pribadi" | "Organisasi" | "Keuangan" | "Lainnya",
    "priority": "LOW" | "MEDIUM" | "HIGH" | "URGENT",
    "deadlineDate": "YYYY-MM-DD",
    "deadlineTime": "HH:mm",
    "hasExplicitDate": boolean,
    "hasExplicitTime": boolean,
    "reminderOffsets": ["H_2"],
    "recurrencePattern": "DAILY" | "WEEKLY" | "BIWEEKLY" | "MONTHLY" | null
  } | null,
  "newDeadline": {
    "deadlineDate": "YYYY-MM-DD",
    "deadlineTime": "HH:mm",
    "hasExplicitDate": boolean,
    "hasExplicitTime": boolean
  } | null
}
Pesan pengguna: ${JSON.stringify(rawMessage.slice(0, 500))}`;

    const response = await model.generateContent(systemInstruction);
    const rawJson = response.response.text();
    const parsedJson = JSON.parse(rawJson);
    const validated = geminiStructuredSchema.parse(parsedJson);

    return {
      intent: validated.intent,
      confidence: "high",
      parserSource: "gemini",
      targetTaskQuery: validated.targetTaskQuery ?? undefined,
      taskDraft: validated.taskDraft
        ? {
            ...validated.taskDraft,
            recurrencePattern: validated.taskDraft.recurrencePattern ?? null,
          }
        : undefined,
      newDeadline: validated.newDeadline ?? undefined,
    };
  } catch (err) {
    console.warn("[nlp-gemini] Fallback to rule-based parser due to:", err);
    return null;
  }
}
