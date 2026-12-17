import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { formatDateTimeInTz, sanitizeTimezone } from "@/lib/timezone";
import {
  maskPhoneNumber,
  normalizePhoneNumber,
  REMINDER_OFFSET_SHORT,
} from "@/lib/utils";
import { checkRateLimit } from "@/lib/rate-limit";
import { parseIncomingWhatsAppCommand } from "@/server/nlp";
import { ensureDefaultCategories } from "@/server/services/category-service";
import {
  createUserTask,
  deleteUserTask,
  listUserTasks,
  toggleUserTaskCompletion,
  updateUserTask,
} from "@/server/services/task-service";
import { getWhatsAppProvider } from "@/server/whatsapp";
import { verifyAndConsumeWhatsAppLinkCode } from "@/server/whatsapp/linking-service";

interface PendingActionState {
  type:
    | "CONFIRM_DELETE"
    | "SELECT_COMPLETE"
    | "SELECT_DELETE"
    | "SELECT_UPDATE_DEADLINE";
  expiresAt: string;
  taskId?: string;
  taskTitle?: string;
  candidates?: Array<{ id: string; title: string }>;
  newDeadlineDate?: string;
  newDeadlineTime?: string;
}

async function setPendingWhatsappAction(
  userId: string,
  state: PendingActionState | null
) {
  await db.userSettings.update({
    where: { userId },
    data: {
      pendingWhatsappAction: state
        ? (state as unknown as Prisma.InputJsonValue)
        : Prisma.DbNull,
    },
  });
}

function readValidPendingAction(raw: Prisma.JsonValue | null | undefined): PendingActionState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const candidate = raw as unknown as PendingActionState;
  if (!candidate.expiresAt || new Date(candidate.expiresAt) <= new Date()) {
    return null;
  }
  return candidate;
}

function buildHelpReply(): string {
  return [
    "🤖 *Panduan Perintah WhatsApp Ingat.in*",
    "",
    "*1. Mencatat Tugas Baru*",
    "• Catat tugas UAS PPKn membuat esai, deadline tanggal 15 Desember jam 23.59, ingatkan H-2",
    "• Tambahkan tugas laporan magang Jumat depan",
    "• Ingatkan bayar kos tanggal 5",
    "",
    "*2. Melihat Jadwal & Daftar Tugas*",
    "• Daftar tugas",
    "• Tugas hari ini",
    "• Tugas minggu ini",
    "• Deadline terdekat",
    "• Tugas yang belum selesai",
    "• Tugas yang terlambat",
    "",
    "*3. Memperbarui & Menyelesaikan Tugas*",
    "• Selesaikan tugas matematika",
    "• Ubah deadline laporan menjadi hari Jumat",
    "• Hapus tugas matematika",
    "",
    "*4. Pengingat*",
    "• Tunda pengingat",
    "• Stop pengingat",
  ].join("\n");
}

function formatTaskListReply(
  heading: string,
  tasks: Array<{
    id: string;
    title: string;
    deadline: Date;
    urgency: { label: string };
    category?: { name: string } | null;
  }>,
  timezone: string
): string {
  if (tasks.length === 0) {
    return `📋 *${heading}*\n\nTidak ada tugas yang ditemukan pada kategori ini.`;
  }

  const lines = [`📋 *${heading}* (${tasks.length} tugas)`, ""];
  tasks.slice(0, 8).forEach((t, idx) => {
    lines.push(
      `${idx + 1}. *${t.title}* [${t.urgency.label}]`,
      `   📅 ${formatDateTimeInTz(t.deadline, timezone, true)}${
        t.category ? ` • ${t.category.name}` : ""
      }`
    );
  });

  if (tasks.length > 8) {
    lines.push("", `...dan ${tasks.length - 8} tugas lainnya di dashboard Ingat.in.`);
  }

  return lines.join("\n");
}

export interface InboundProcessResult {
  handled: boolean;
  duplicate?: boolean;
  intent: string;
  replyText: string;
  userId?: string | null;
}

/**
 * Core inbound WhatsApp message orchestrator used by both Official Meta Webhook
 * and the Local Development Mock Simulator.
 */
export async function handleInboundWhatsAppMessage(params: {
  senderPhone: string;
  text: string;
  externalMessageId?: string | null;
  waId?: string | null;
  now?: Date;
}): Promise<InboundProcessResult> {
  const provider = getWhatsAppProvider();
  const cleanPhone = normalizePhoneNumber(params.senderPhone);
  const now = params.now ?? new Date();

  // 1. Idempotency / duplicate webhook protection
  if (params.externalMessageId) {
    const existingEvent = await db.webhookEvent.findUnique({
      where: { externalEventId: params.externalMessageId },
    });
    if (existingEvent) {
      return {
        handled: true,
        duplicate: true,
        intent: "DUPLICATE_IGNORED",
        replyText: "",
      };
    }

    await db.webhookEvent.create({
      data: {
        externalEventId: params.externalMessageId,
        provider: provider.mode,
        eventType: "message.inbound",
        status: "PROCESSED",
        processedAt: now,
      },
    });
  }

  // 2. Per-sender rate limiting
  const rl = await checkRateLimit({
    key: `wa:inbound:${cleanPhone}`,
    limit: 30,
    windowSeconds: 60,
  });

  if (!rl.allowed) {
    return {
      handled: false,
      intent: "RATE_LIMITED",
      replyText: "⚠️ Terlalu banyak pesan dalam waktu singkat. Mohon tunggu sebentar.",
    };
  }

  // Lookup existing connection
  const connection = await db.whatsAppConnection.findUnique({
    where: { phoneNumber: cleanPhone },
    include: {
      user: {
        include: { settings: true },
      },
    },
  });

  const userTimezone = sanitizeTimezone(connection?.user?.settings?.timezone);
  const parsed = await parseIncomingWhatsAppCommand(params.text, {
    timezone: userTimezone,
    now,
  });

  // Sanitize inbound summary (never store raw link code in logs)
  const sanitizedInbound =
    parsed.intent === "LINK_ACCOUNT"
      ? "[KODE VERIFIKASI PENAUTAN WHATSAPP]"
      : params.text.trim().slice(0, 280);

  await db.messageLog.create({
    data: {
      userId:
        connection?.status === "CONNECTED" ? connection.userId : null,
      phoneMasked: maskPhoneNumber(cleanPhone),
      direction: "INBOUND",
      provider: provider.mode,
      externalMessageId: params.externalMessageId ?? null,
      messageType:
        parsed.intent === "LINK_ACCOUNT" ? "link_verification" : "text",
      detectedIntent: parsed.intent,
      sanitizedSummary: sanitizedInbound,
      deliveryStatus: "RECEIVED",
    },
  });

  // 3. Handle Account Linking Code first (works even before user is linked!)
  if (parsed.intent === "LINK_ACCOUNT" && parsed.linkCode) {
    const linkRes = await verifyAndConsumeWhatsAppLinkCode({
      senderPhone: cleanPhone,
      code: parsed.linkCode,
      waId: params.waId,
    });

    await provider.sendTextMessage({
      to: cleanPhone,
      body: linkRes.replyMessage,
      userId: linkRes.userId ?? null,
      detectedIntent: "LINK_ACCOUNT_REPLY",
    });

    return {
      handled: true,
      intent: "LINK_ACCOUNT",
      replyText: linkRes.replyMessage,
      userId: linkRes.userId,
    };
  }

  // 4. Require active linked user account for all task commands
  if (!connection || connection.status !== "CONNECTED" || !connection.user.isActive) {
    const unlinkedReply = [
      "👋 Halo! Nomor WhatsApp ini belum terhubung ke akun *Ingat.in*.",
      "",
      "Untuk mulai mencatat tugas lewat WhatsApp:",
      "1. Daftar atau masuk ke website Ingat.in",
      "2. Buka menu *Integrasi WhatsApp*",
      "3. Masukkan nomormu dan kirimkan kode `INGAT-XXXXXX` ke chat ini.",
    ].join("\n");

    await provider.sendTextMessage({
      to: cleanPhone,
      body: unlinkedReply,
      detectedIntent: "UNLINKED_PROMPT",
    });

    return {
      handled: true,
      intent: "UNLINKED",
      replyText: unlinkedReply,
    };
  }

  const user = connection.user;
  await db.whatsAppConnection.update({
    where: { id: connection.id },
    data: { lastInboundAt: now },
  });

  // 5. Handle multi-turn pending confirmation or disambiguation state
  const pendingState = readValidPendingAction(user.settings?.pendingWhatsappAction);

  if (pendingState) {
    if (parsed.intent === "CONFIRM_NO") {
      await setPendingWhatsappAction(user.id, null);
      const cancelReply = "❎ Tindakan dibatalkan. Tidak ada perubahan pada tugasmu.";
      await provider.sendTextMessage({
        to: cleanPhone,
        body: cancelReply,
        userId: user.id,
        detectedIntent: "CONFIRM_CANCELLED",
      });
      return {
        handled: true,
        intent: "CONFIRM_NO",
        replyText: cancelReply,
        userId: user.id,
      };
    }

    if (
      pendingState.type === "CONFIRM_DELETE" &&
      parsed.intent === "CONFIRM_YES" &&
      pendingState.taskId
    ) {
      await deleteUserTask(user.id, pendingState.taskId);
      await setPendingWhatsappAction(user.id, null);
      const delReply = `🗑️ Tugas *${pendingState.taskTitle}* beserta pengingatnya berhasil dihapus.`;
      await provider.sendTextMessage({
        to: cleanPhone,
        body: delReply,
        userId: user.id,
        detectedIntent: "TASK_DELETED",
      });
      return {
        handled: true,
        intent: "DELETE_CONFIRMED",
        replyText: delReply,
        userId: user.id,
      };
    }

    if (
      parsed.intent === "SELECT_OPTION" &&
      parsed.selectionIndex &&
      pendingState.candidates
    ) {
      const chosen = pendingState.candidates[parsed.selectionIndex - 1];
      if (!chosen) {
        const invalidChoice = `Nomor pilihan tidak tersedia. Balas angka 1 s.d. ${pendingState.candidates.length} atau ketik 'batal'.`;
        await provider.sendTextMessage({
          to: cleanPhone,
          body: invalidChoice,
          userId: user.id,
        });
        return {
          handled: true,
          intent: "INVALID_SELECTION",
          replyText: invalidChoice,
          userId: user.id,
        };
      }

      if (pendingState.type === "SELECT_COMPLETE") {
        await toggleUserTaskCompletion(user.id, chosen.id, true);
        await setPendingWhatsappAction(user.id, null);
        const doneReply = `✅ Tugas *${chosen.title}* telah ditandai selesai! Pengingat berikutnya otomatis dibatalkan.`;
        await provider.sendTextMessage({
          to: cleanPhone,
          body: doneReply,
          userId: user.id,
          detectedIntent: "COMPLETE_TASK",
        });
        return {
          handled: true,
          intent: "COMPLETE_TASK",
          replyText: doneReply,
          userId: user.id,
        };
      }

      if (pendingState.type === "SELECT_DELETE") {
        await setPendingWhatsappAction(user.id, {
          type: "CONFIRM_DELETE",
          taskId: chosen.id,
          taskTitle: chosen.title,
          expiresAt: new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
        });
        const askConfirm = `⚠️ Kamu yakin ingin menghapus tugas *${chosen.title}*?\n\nBalas *YA* untuk menghapus permanen atau *BATAL* untuk membatalkan.`;
        await provider.sendTextMessage({
          to: cleanPhone,
          body: askConfirm,
          userId: user.id,
          detectedIntent: "DELETE_CONFIRM_PROMPT",
        });
        return {
          handled: true,
          intent: "DELETE_CONFIRM_PROMPT",
          replyText: askConfirm,
          userId: user.id,
        };
      }

      if (
        pendingState.type === "SELECT_UPDATE_DEADLINE" &&
        pendingState.newDeadlineDate
      ) {
        const updated = await updateUserTask(user.id, chosen.id, {
          deadlineDate: pendingState.newDeadlineDate,
          deadlineTime: pendingState.newDeadlineTime || "23:59",
        });
        await setPendingWhatsappAction(user.id, null);
        const updReply = `📅 Deadline tugas *${updated.title}* berhasil diubah menjadi *${formatDateTimeInTz(
          updated.deadline,
          userTimezone,
          true
        )}*. Pengingat otomatis telah dijadwalkan ulang.`;
        await provider.sendTextMessage({
          to: cleanPhone,
          body: updReply,
          userId: user.id,
          detectedIntent: "UPDATE_DEADLINE",
        });
        return {
          handled: true,
          intent: "UPDATE_DEADLINE",
          replyText: updReply,
          userId: user.id,
        };
      }
    }
  }

  let replyText = "";

  // 6. Execute Primary Intents
  switch (parsed.intent) {
    case "HELP": {
      replyText = buildHelpReply();
      break;
    }

    case "CREATE_TASK": {
      const draft = parsed.taskDraft;
      if (!draft || !draft.title || draft.title.length < 2) {
        replyText =
          "🤔 Judul tugas belum jelas. Contoh format:\n_Catat tugas matematika besok jam 10 pagi_";
        break;
      }

      if (!draft.hasExplicitDate) {
        replyText = `📅 Kapan deadline untuk tugas *${draft.title}*?\n\nKirim ulang perintah beserta tanggalnya, misalnya:\n_Catat tugas ${draft.title} besok jam 17.00_`;
        break;
      }

      const categories = await ensureDefaultCategories(user.id);
      const matchedCat =
        categories.find(
          (c) => c.name.toLowerCase() === draft.inferredCategoryName.toLowerCase()
        ) || categories[0];

      const created = await createUserTask(user.id, {
        title: draft.title,
        categoryId: matchedCat?.id ?? null,
        priority: draft.priority,
        deadlineDate: draft.deadlineDate,
        deadlineTime: draft.deadlineTime,
        hasSpecificTime: draft.hasExplicitTime,
        reminderOffsets: draft.reminderOffsets,
        source: "WHATSAPP",
        recurrence: draft.recurrencePattern
          ? { pattern: draft.recurrencePattern, interval: 1 }
          : null,
      });

      const reminderLabels =
        created.reminders.length > 0
          ? Array.from(
              new Set(
                created.reminders.map((r) =>
                  r.offsetType === "CUSTOM"
                    ? formatDateTimeInTz(r.scheduledAt, userTimezone, true)
                    : REMINDER_OFFSET_SHORT[r.offsetType] || r.offsetType
                )
              )
            ).join(", ")
          : created.reminderOffsets
              .map((r) => REMINDER_OFFSET_SHORT[r] || r)
              .join(", ");

      replyText = [
        "✅ Tugas berhasil ditambahkan!",
        "",
        `📝 ${created.title}`,
        `📅 Deadline: ${formatDateTimeInTz(created.deadline, userTimezone, true)}`,
        `📚 Kategori: ${created.category?.name || "Umum"}`,
        `🔔 Pengingat: ${reminderLabels}`,
        "",
        "Ketik 'daftar tugas' untuk melihat tugasmu.",
      ].join("\n");
      break;
    }

    case "LIST_TASKS":
    case "INCOMPLETE_TASKS": {
      const res = await listUserTasks(user.id, {
        status: "ACTIVE",
        timezone: userTimezone,
        pageSize: 10,
      });
      replyText = formatTaskListReply(
        "Daftar Tugas Belum Selesai",
        res.items,
        userTimezone
      );
      break;
    }

    case "TODAY_TASKS": {
      const res = await listUserTasks(user.id, {
        deadlineFilter: "today",
        status: "ACTIVE",
        timezone: userTimezone,
        pageSize: 10,
      });
      replyText = formatTaskListReply("Tugas Hari Ini", res.items, userTimezone);
      break;
    }

    case "WEEK_TASKS": {
      const res = await listUserTasks(user.id, {
        deadlineFilter: "week",
        status: "ACTIVE",
        timezone: userTimezone,
        pageSize: 10,
      });
      replyText = formatTaskListReply(
        "Tugas 7 Hari Ke Depan",
        res.items,
        userTimezone
      );
      break;
    }

    case "NEAREST_DEADLINE": {
      const res = await listUserTasks(user.id, {
        deadlineFilter: "upcoming",
        status: "ACTIVE",
        sortBy: "deadline_asc",
        timezone: userTimezone,
        pageSize: 3,
      });
      replyText = formatTaskListReply(
        "Deadline Terdekat",
        res.items,
        userTimezone
      );
      break;
    }

    case "OVERDUE_TASKS": {
      const res = await listUserTasks(user.id, {
        deadlineFilter: "overdue",
        timezone: userTimezone,
        pageSize: 10,
      });
      replyText = formatTaskListReply(
        "Tugas yang Terlambat",
        res.items,
        userTimezone
      );
      break;
    }

    case "COMPLETE_TASK": {
      const query = parsed.targetTaskQuery?.trim() || "";
      const activeList = await db.task.findMany({
        where: {
          userId: user.id,
          status: { in: ["TODO", "IN_PROGRESS"] },
          ...(query
            ? { title: { contains: query, mode: "insensitive" } }
            : {}),
        },
        orderBy: { deadline: "asc" },
        take: 5,
      });

      if (activeList.length === 0) {
        replyText = query
          ? `🔍 Tidak ditemukan tugas aktif dengan kata kunci "${query}".`
          : "🎉 Kamu tidak memiliki tugas aktif yang belum selesai saat ini.";
        break;
      }

      if (activeList.length === 1) {
        await toggleUserTaskCompletion(user.id, activeList[0].id, true);
        replyText = `✅ Tugas *${activeList[0].title}* berhasil ditandai selesai! Pengingat otomatis telah dibatalkan.`;
        break;
      }

      await setPendingWhatsappAction(user.id, {
        type: "SELECT_COMPLETE",
        candidates: activeList.map((t) => ({ id: t.id, title: t.title })),
        expiresAt: new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
      });

      replyText = [
        "🤔 Ditemukan beberapa tugas yang cocok. Balas dengan angka tugas yang ingin diselesaikan:",
        "",
        ...activeList.map((t, i) => `${i + 1}. *${t.title}*`),
        "",
        "Atau ketik *BATAL* untuk membatalkan.",
      ].join("\n");
      break;
    }

    case "UPDATE_DEADLINE": {
      const query = parsed.targetTaskQuery?.trim() || "";
      if (!parsed.newDeadline?.hasExplicitDate) {
        replyText =
          "🤔 Tanggal deadline baru belum jelas. Contoh:\n_Ubah deadline laporan menjadi hari Jumat jam 17.00_";
        break;
      }

      const matches = await db.task.findMany({
        where: {
          userId: user.id,
          status: { in: ["TODO", "IN_PROGRESS"] },
          title: { contains: query, mode: "insensitive" },
        },
        orderBy: { deadline: "asc" },
        take: 5,
      });

      if (matches.length === 0) {
        replyText = `🔍 Tidak ditemukan tugas aktif dengan nama "${query}".`;
        break;
      }

      if (matches.length === 1) {
        const updated = await updateUserTask(user.id, matches[0].id, {
          deadlineDate: parsed.newDeadline.deadlineDate,
          deadlineTime: parsed.newDeadline.deadlineTime,
        });
        replyText = `📅 Deadline tugas *${updated.title}* berhasil diperbarui menjadi *${formatDateTimeInTz(
          updated.deadline,
          userTimezone,
          true
        )}*. Jadwal pengingat telah disesuaikan.`;
        break;
      }

      await setPendingWhatsappAction(user.id, {
        type: "SELECT_UPDATE_DEADLINE",
        candidates: matches.map((t) => ({ id: t.id, title: t.title })),
        newDeadlineDate: parsed.newDeadline.deadlineDate,
        newDeadlineTime: parsed.newDeadline.deadlineTime,
        expiresAt: new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
      });

      replyText = [
        "🤔 Ditemukan lebih dari satu tugas. Balas dengan angka tugas yang ingin diubah deadlinenya:",
        "",
        ...matches.map((t, i) => `${i + 1}. *${t.title}*`),
        "",
        "Atau ketik *BATAL*.",
      ].join("\n");
      break;
    }

    case "DELETE_TASK": {
      const query = parsed.targetTaskQuery?.trim() || "";
      const matches = await db.task.findMany({
        where: {
          userId: user.id,
          title: { contains: query, mode: "insensitive" },
        },
        orderBy: { deadline: "asc" },
        take: 5,
      });

      if (matches.length === 0) {
        replyText = `🔍 Tidak ditemukan tugas dengan kata kunci "${query}".`;
        break;
      }

      if (matches.length === 1) {
        // Require explicit confirmation before destructive delete!
        await setPendingWhatsappAction(user.id, {
          type: "CONFIRM_DELETE",
          taskId: matches[0].id,
          taskTitle: matches[0].title,
          expiresAt: new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
        });

        replyText = `⚠️ Konfirmasi penghapusan:\nApakah kamu yakin ingin menghapus tugas *${matches[0].title}* secara permanen?\n\nBalas *YA* untuk menghapus atau *BATAL* untuk membatalkan.`;
        break;
      }

      await setPendingWhatsappAction(user.id, {
        type: "SELECT_DELETE",
        candidates: matches.map((t) => ({ id: t.id, title: t.title })),
        expiresAt: new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
      });

      replyText = [
        "🤔 Ada beberapa tugas yang cocok. Balas angka tugas yang ingin dihapus:",
        "",
        ...matches.map((t, i) => `${i + 1}. *${t.title}*`),
        "",
        "Atau ketik *BATAL*.",
      ].join("\n");
      break;
    }

    case "SNOOZE_REMINDER": {
      const nearestTask = await db.task.findFirst({
        where: {
          userId: user.id,
          status: { in: ["TODO", "IN_PROGRESS"] },
        },
        orderBy: { deadline: "asc" },
      });

      if (!nearestTask) {
        replyText = "Tidak ada tugas aktif yang perlu ditunda pengingatnya.";
        break;
      }

      const nextMorning = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const idempotencyKey = `${nearestTask.id}:WHATSAPP:CUSTOM:${nextMorning
        .toISOString()
        .slice(0, 13)}`;

      await db.reminder.upsert({
        where: { idempotencyKey },
        create: {
          taskId: nearestTask.id,
          userId: user.id,
          channel: "WHATSAPP",
          offsetType: "CUSTOM",
          scheduledAt: nextMorning,
          status: "PENDING",
          idempotencyKey,
        },
        update: {
          scheduledAt: nextMorning,
          status: "PENDING",
        },
      });

      replyText = `⏰ Pengingat untuk tugas *${nearestTask.title}* telah ditunda dan dijadwalkan ulang ke *${formatDateTimeInTz(
        nextMorning,
        userTimezone,
        true
      )}*.`;
      break;
    }

    case "STOP_REMINDERS": {
      await db.$transaction([
        db.whatsAppConnection.update({
          where: { userId: user.id },
          data: { remindersEnabled: false },
        }),
        db.userSettings.update({
          where: { userId: user.id },
          data: { whatsappNotifications: false },
        }),
        db.notificationConsent.create({
          data: {
            userId: user.id,
            channel: "WHATSAPP",
            consented: false,
            consentSource: "WHATSAPP_STOP_COMMAND",
            phoneMasked: maskPhoneNumber(cleanPhone),
          },
        }),
        db.reminder.updateMany({
          where: {
            userId: user.id,
            channel: "WHATSAPP",
            status: "PENDING",
          },
          data: {
            status: "CANCELLED",
            lastError: "Dihentikan melalui perintah Stop Pengingat.",
          },
        }),
      ]);

      replyText =
        "🔕 Pengingat otomatis WhatsApp telah dihentikan sesuai permintaanmu. Kamu dapat mengaktifkannya kembali kapan saja melalui menu Integrasi WhatsApp di dashboard Ingat.in.";
      break;
    }

    default: {
      replyText = [
        "🤔 Maaf, aku belum menangkap maksud pesan tersebut.",
        "",
        "Contoh perintah yang bisa kamu kirim:",
        "• _Catat tugas matematika besok jam 10 pagi_",
        "• _Daftar tugas_",
        "• _Selesaikan tugas matematika_",
        "",
        "Ketik *bantuan* untuk melihat seluruh daftar perintah.",
      ].join("\n");
      break;
    }
  }

  await provider.sendTextMessage({
    to: cleanPhone,
    body: replyText,
    userId: user.id,
    detectedIntent: parsed.intent,
  });

  return {
    handled: true,
    intent: parsed.intent,
    replyText,
    userId: user.id,
  };
}
