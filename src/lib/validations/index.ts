import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(80, "Nama lengkap maksimal 80 karakter."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format alamat email tidak valid."),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter.")
    .max(100, "Kata sandi terlalu panjang.")
    .regex(/[A-Za-z]/, "Kata sandi harus mengandung huruf.")
    .regex(/[0-9]/, "Kata sandi harus mengandung angka."),
  timezone: z.string().optional().default("Asia/Jakarta"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export const taskPriorityEnum = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);
export const taskStatusEnum = z.enum(["TODO", "IN_PROGRESS", "COMPLETED", "CANCELLED"]);
export const reminderOffsetEnum = z.enum([
  "H_7",
  "H_3",
  "H_2",
  "H_1",
  "H_0",
  "IMMEDIATE",
  "CUSTOM",
]);
export const recurrencePatternEnum = z.enum(["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY"]);

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Judul tugas wajib diisi.")
    .max(200, "Judul tugas maksimal 200 karakter."),
  description: z
    .string()
    .trim()
    .max(2000, "Deskripsi maksimal 2000 karakter.")
    .optional()
    .nullable(),
  categoryId: z.string().optional().nullable(),
  priority: taskPriorityEnum.optional().default("MEDIUM"),
  status: taskStatusEnum.optional().default("TODO"),
  deadlineDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal deadline harus YYYY-MM-DD."),
  deadlineTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Format waktu deadline harus HH:mm.")
    .optional()
    .default("23:59"),
  reminderOffsets: z.array(reminderOffsetEnum).optional().default(["H_2"]),
  customReminderAt: z.string().datetime().optional().nullable(),
  recurrence: z
    .object({
      pattern: recurrencePatternEnum,
      interval: z.number().int().min(1).max(30).optional().default(1),
      endDate: z.string().optional().nullable(),
    })
    .optional()
    .nullable(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  categoryId: z.string().optional().nullable(),
  priority: taskPriorityEnum.optional(),
  status: taskStatusEnum.optional(),
  deadlineDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal deadline harus YYYY-MM-DD.")
    .optional(),
  deadlineTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Format waktu deadline harus HH:mm.")
    .optional(),
  deadlineIso: z.string().datetime().optional(),
  reminderOffsets: z.array(reminderOffsetEnum).optional(),
  customReminderAt: z.string().datetime().optional().nullable(),
  recurrence: z
    .object({
      pattern: recurrencePatternEnum,
      interval: z.number().int().min(1).max(30).optional().default(1),
      endDate: z.string().optional().nullable(),
    })
    .optional()
    .nullable(),
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi.")
    .max(40, "Nama kategori maksimal 40 karakter."),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Format warna harus hex (contoh: #16A34A).")
    .optional()
    .default("#16A34A"),
  icon: z.string().trim().max(30).optional().default("folder"),
});

export const createReminderSchema = z.object({
  taskId: z.string().min(1, "ID tugas wajib dipilih."),
  channel: z.enum(["WHATSAPP", "IN_APP"]).default("WHATSAPP"),
  offsetType: reminderOffsetEnum.default("H_2"),
  scheduledAt: z.string().datetime().optional(),
});

export const updateReminderSchema = z.object({
  scheduledAt: z.string().datetime().optional(),
  status: z.enum(["PENDING", "CANCELLED"]).optional(),
  channel: z.enum(["WHATSAPP", "IN_APP"]).optional(),
});

export const whatsappLinkRequestSchema = z.object({
  phoneNumber: z
    .string()
    .trim()
    .min(9, "Nomor WhatsApp terlalu pendek.")
    .max(20, "Nomor WhatsApp terlalu panjang.")
    .regex(/^[0-9+\-\s()]+$/, "Nomor WhatsApp hanya boleh berisi angka."),
});

export const whatsappPreferencesSchema = z.object({
  remindersEnabled: z.boolean().optional(),
  commandRepliesEnabled: z.boolean().optional(),
});

export const mockWhatsappInboundSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Pesan tidak boleh kosong.")
    .max(1000, "Pesan maksimal 1000 karakter."),
  senderPhone: z.string().trim().optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80).optional(),
  email: z.string().trim().toLowerCase().email("Email tidak valid.").optional(),
  phone: z.string().trim().max(25).optional().nullable(),
  image: z.string().trim().max(500).optional().nullable(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Kata sandi saat ini wajib diisi."),
  newPassword: z
    .string()
    .min(8, "Kata sandi baru minimal 8 karakter.")
    .max(100)
    .regex(/[A-Za-z]/, "Kata sandi baru harus mengandung huruf.")
    .regex(/[0-9]/, "Kata sandi baru harus mengandung angka."),
});

export const updateSettingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).optional(),
  language: z.enum(["id", "en"]).optional(),
  timezone: z.string().min(2).max(60).optional(),
  defaultCategoryId: z.string().nullable().optional(),
  defaultPriority: taskPriorityEnum.optional(),
  defaultReminderOffsets: z.array(reminderOffsetEnum).min(1).optional(),
  defaultReminderHour: z.number().int().min(0).max(23).optional(),
  inAppNotifications: z.boolean().optional(),
  whatsappNotifications: z.boolean().optional(),
  deadlineAlertEnabled: z.boolean().optional(),
  overdueAlertEnabled: z.boolean().optional(),
});

export const deleteAccountSchema = z.object({
  confirmation: z.literal("HAPUS AKUN", {
    errorMap: () => ({ message: "Ketik 'HAPUS AKUN' untuk mengonfirmasi penghapusan." }),
  }),
});

export const adminUpdateUserSchema = z.object({
  role: z.enum(["USER", "ADMIN"]).optional(),
  isActive: z.boolean().optional(),
});
