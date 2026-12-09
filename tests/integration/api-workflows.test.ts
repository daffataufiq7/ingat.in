import crypto from "node:crypto";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { registerUser } from "@/server/services/user-service";
import {
  createUserTask,
  deleteUserTask,
  getUserTaskById,
  toggleUserTaskCompletion,
  updateUserTask,
} from "@/server/services/task-service";
import {
  createWhatsAppLinkingCode,
  disconnectUserWhatsApp,
} from "@/server/whatsapp/linking-service";
import { handleInboundWhatsAppMessage } from "@/server/whatsapp/message-handler";
import { processDueReminders } from "@/server/services/reminder-processor";
import { GET as webhookGet, POST as webhookPost } from "@/app/api/webhooks/whatsapp/route";
import { GET as cronGet } from "@/app/api/cron/reminders/route";

describe("Integration Tests — Auth, Task CRUD, Data Isolation, WhatsApp Linking, Webhooks & Cron", () => {
  const runSuffix = Date.now().toString().slice(-6);
  const userAEmail = `integ_a_${runSuffix}@ingat.in`;
  const userBEmail = `integ_b_${runSuffix}@ingat.in`;
  const userAPhone = `081299${runSuffix}`;
  const userBPhone = `081388${runSuffix}`;

  let userAId = "";
  let userBId = "";
  let taskAId = "";

  beforeAll(async () => {
    process.env.WHATSAPP_PROVIDER = "mock";
    process.env.WHATSAPP_VERIFY_TOKEN = "test-verify-token-123";
    process.env.WHATSAPP_APP_SECRET = "test-meta-app-secret-xyz";
    process.env.CRON_SECRET = "test-cron-secret-secure-2026";
  });

  afterAll(async () => {
    if (userAId) await db.user.deleteMany({ where: { id: userAId } });
    if (userBId) await db.user.deleteMany({ where: { id: userBId } });
  });

  it("registers multiple users with hashed passwords, default categories, settings, and consent", async () => {
    const userA = await registerUser({
      name: "Mahasiswa A",
      email: userAEmail,
      password: "PasswordA123!",
      timezone: "Asia/Jakarta",
    });
    const userB = await registerUser({
      name: "Mahasiswa B",
      email: userBEmail,
      password: "PasswordB123!",
      timezone: "Asia/Jakarta",
    });

    userAId = userA.id;
    userBId = userB.id;

    const storedA = await db.user.findUniqueOrThrow({
      where: { id: userAId },
      include: { categories: true, settings: true, notificationConsent: true },
    });

    expect(storedA.passwordHash).not.toBe("PasswordA123!");
    expect(await bcrypt.compare("PasswordA123!", storedA.passwordHash!)).toBe(true);
    expect(storedA.categories.length).toBe(6);
    expect(storedA.settings?.timezone).toBe("Asia/Jakarta");
    expect(storedA.notificationConsent.length).toBeGreaterThanOrEqual(1);
  });

  it("creates tasks with automatic H-2 reminders and enforces strict multi-user data isolation", async () => {
    const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const yyyy = futureDate.getFullYear();
    const mm = String(futureDate.getMonth() + 1).padStart(2, "0");
    const dd = String(futureDate.getDate()).padStart(2, "0");

    const created = await createUserTask(userAId, {
      title: "Laporan Praktikum Basis Data",
      description: "Normalisasi skema dan ERD",
      priority: "HIGH",
      deadlineDate: `${yyyy}-${mm}-${dd}`,
      deadlineTime: "23:59",
      reminderOffsets: ["H_2"],
    });

    taskAId = created.id;
    expect(created.reminders.length).toBeGreaterThanOrEqual(1);
    expect(created.reminders[0].status).toBe("PENDING");
    expect(created.reminders[0].offsetType).toBe("H_2");

    // User B MUST NOT be able to read, update, complete, or delete User A's task
    await expect(getUserTaskById(userBId, taskAId)).rejects.toThrow();
    await expect(
      updateUserTask(userBId, taskAId, { title: "Percobaan Bajak" })
    ).rejects.toThrow();
    await expect(
      toggleUserTaskCompletion(userBId, taskAId, true)
    ).rejects.toThrow();
    await expect(deleteUserTask(userBId, taskAId)).rejects.toThrow();
  });

  it("reschedules reminders on deadline edit, cancels reminders on completion, and generates recurring tasks", async () => {
    const oldRem = await db.reminder.findFirstOrThrow({
      where: { taskId: taskAId, status: "PENDING" },
    });

    const shiftedDate = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000);
    const nextDateStr = `${shiftedDate.getFullYear()}-${String(
      shiftedDate.getMonth() + 1
    ).padStart(2, "0")}-${String(shiftedDate.getDate()).padStart(2, "0")}`;

    const updated = await updateUserTask(userAId, taskAId, {
      deadlineDate: nextDateStr,
      deadlineTime: "20:00",
      recurrence: { pattern: "WEEKLY", interval: 1 },
    });

    const newRem = updated.reminders.find((r) => r.status === "PENDING");
    expect(newRem).toBeDefined();
    expect(newRem!.scheduledAt.getTime()).not.toBe(oldRem.scheduledAt.getTime());

    // Mark task completed -> cancels pending reminders AND creates next weekly task!
    await toggleUserTaskCompletion(userAId, taskAId, true);

    const activeRemindersAfterComplete = await db.reminder.count({
      where: { taskId: taskAId, status: "PENDING" },
    });
    expect(activeRemindersAfterComplete).toBe(0);

    const recurringOccurrences = await db.task.count({
      where: { userId: userAId, title: "Laporan Praktikum Basis Data" },
    });
    expect(recurringOccurrences).toBe(2);
  });

  it("verifies WhatsApp account linking, rejects wrong sender/duplicate phone, and creates tasks via WhatsApp NLP", async () => {
    const linkPayload = await createWhatsAppLinkingCode({
      userId: userAId,
      phoneNumber: userAPhone,
    });
    expect(linkPayload.code).toMatch(/^INGAT-[A-Z0-9]{6}$/);

    // Attempt from wrong sender phone MUST fail
    const wrongSenderAttempt = await handleInboundWhatsAppMessage({
      senderPhone: userBPhone,
      text: linkPayload.code,
      externalMessageId: `evt_wrong_${runSuffix}`,
    });
    expect(wrongSenderAttempt.replyText).toContain("tidak sesuai");

    // Legitimate sender succeeds
    const validLinkAttempt = await handleInboundWhatsAppMessage({
      senderPhone: userAPhone,
      text: linkPayload.code,
      externalMessageId: `evt_link_${runSuffix}`,
    });
    expect(validLinkAttempt.replyText).toContain("berhasil dihubungkan");

    // Reusing single-use code MUST fail
    const replayCodeAttempt = await handleInboundWhatsAppMessage({
      senderPhone: userAPhone,
      text: linkPayload.code,
      externalMessageId: `evt_replay_code_${runSuffix}`,
    });
    expect(replayCodeAttempt.replyText).toContain("kedaluwarsa atau pernah digunakan");

    // Duplicate phone linking from User B MUST be rejected
    await expect(
      createWhatsAppLinkingCode({
        userId: userBId,
        phoneNumber: userAPhone,
      })
    ).rejects.toThrow();

    // Send natural-language Indonesian task creation via WhatsApp
    const chatCreate = await handleInboundWhatsAppMessage({
      senderPhone: userAPhone,
      text: "Catat tugas matematika besok jam 10 pagi",
      externalMessageId: `evt_create_${runSuffix}`,
    });
    expect(chatCreate.intent).toBe("CREATE_TASK");
    expect(chatCreate.replyText).toContain("Tugas berhasil ditambahkan");

    // Require destructive confirmation before deleting via WhatsApp
    const delPrompt = await handleInboundWhatsAppMessage({
      senderPhone: userAPhone,
      text: "Hapus tugas matematika",
      externalMessageId: `evt_del1_${runSuffix}`,
    });
    expect(delPrompt.replyText).toContain("Balas *YA*");

    const delConfirm = await handleInboundWhatsAppMessage({
      senderPhone: userAPhone,
      text: "YA",
      externalMessageId: `evt_del2_${runSuffix}`,
    });
    expect(delConfirm.replyText).toContain("berhasil dihapus");
  });

  it("verifies Meta Webhook GET challenge, POST X-Hub-Signature-256 HMAC, and duplicate event idempotency", async () => {
    const badVerifyReq = new Request(
      "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=999"
    );
    const badVerifyRes = await webhookGet(badVerifyReq);
    expect(badVerifyRes.status).toBe(403);

    const goodVerifyReq = new Request(
      "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify-token-123&hub.challenge=challenge_ok_777"
    );
    const goodVerifyRes = await webhookGet(goodVerifyReq);
    expect(goodVerifyRes.status).toBe(200);
    expect(await goodVerifyRes.text()).toBe("challenge_ok_777");

    const webhookBody = JSON.stringify({
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba_1",
          changes: [
            {
              field: "messages",
              value: {
                messages: [
                  {
                    id: `wamid_dup_${runSuffix}`,
                    from: `62${userAPhone.slice(1)}`,
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: "text",
                    text: { body: "Catat tugas esai Pancasila lusa jam 20.00" },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    // Unsigned POST MUST be rejected with 401 when WHATSAPP_APP_SECRET is present
    const unsignedRes = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/whatsapp", {
        method: "POST",
        body: webhookBody,
      })
    );
    expect(unsignedRes.status).toBe(401);

    // Valid HMAC-SHA256 signature succeeds
    const validHmac =
      "sha256=" +
      crypto
        .createHmac("sha256", process.env.WHATSAPP_APP_SECRET!)
        .update(webhookBody, "utf8")
        .digest("hex");

    const signedRes1 = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/whatsapp", {
        method: "POST",
        headers: { "x-hub-signature-256": validHmac },
        body: webhookBody,
      })
    );
    expect(signedRes1.status).toBe(200);
    const json1 = await signedRes1.json();
    expect(json1.data.processedMessages[0].intent).toBe("CREATE_TASK");

    // Sending identical webhook event again is idempotently ignored
    const signedRes2 = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/whatsapp", {
        method: "POST",
        headers: { "x-hub-signature-256": validHmac },
        body: webhookBody,
      })
    );
    const json2 = await signedRes2.json();
    expect(json2.data.processedMessages[0].duplicate).toBe(true);
  });

  it("protects GET /api/cron/reminders with CRON_SECRET, processes due reminders, and handles failed deliveries", async () => {
    // Unauthorized cron call rejected
    const unauthCron = await cronGet(
      new Request("http://localhost:3000/api/cron/reminders")
    );
    expect(unauthCron.status).toBe(401);

    // Create a due reminder right now for User A
    const dueTask = await db.task.findFirstOrThrow({
      where: { userId: userAId, status: "TODO" },
    });

    const pastDue = new Date(Date.now() - 60_000);
    const dueReminder = await db.reminder.create({
      data: {
        taskId: dueTask.id,
        userId: userAId,
        channel: "WHATSAPP",
        offsetType: "IMMEDIATE",
        scheduledAt: pastDue,
        status: "PENDING",
        idempotencyKey: `integ_due_${runSuffix}`,
      },
    });

    const authCronRes = await cronGet(
      new Request("http://localhost:3000/api/cron/reminders", {
        headers: {
          authorization: `Bearer ${process.env.CRON_SECRET}`,
        },
      })
    );
    expect(authCronRes.status).toBe(200);

    const updatedRem = await db.reminder.findUniqueOrThrow({
      where: { id: dueReminder.id },
    });
    expect(["SENT", "DELIVERED"]).toContain(updatedRem.status);

    // Test failed delivery retry handling when Meta mode lacks live credentials
    process.env.WHATSAPP_PROVIDER = "meta";
    process.env.WHATSAPP_ACCESS_TOKEN = "invalid-token-for-failure-test";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "000000";

    const failRem = await db.reminder.create({
      data: {
        taskId: dueTask.id,
        userId: userAId,
        channel: "WHATSAPP",
        offsetType: "H_1",
        scheduledAt: pastDue,
        status: "PENDING",
        retryCount: 2,
        maxRetries: 3,
        idempotencyKey: `integ_fail_${runSuffix}`,
      },
    });

    const failSummary = await processDueReminders({ now: new Date() });
    expect(failSummary.failed).toBeGreaterThanOrEqual(1);

    const afterFail = await db.reminder.findUniqueOrThrow({
      where: { id: failRem.id },
    });
    expect(afterFail.status).toBe("FAILED");

    // Restore mock mode and disconnect
    process.env.WHATSAPP_PROVIDER = "mock";
    process.env.WHATSAPP_ACCESS_TOKEN = "";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "";
    await disconnectUserWhatsApp(userAId);
  });
});
