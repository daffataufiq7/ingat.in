import { test, expect } from "@playwright/test";

test.describe("Ingat.in End-to-End Core User & Mobile Workflows", () => {
  test("registers, creates task via web & simulated WhatsApp, edits deadline, completes task & cancels reminders, and renders mobile layout", async ({
    page,
  }) => {
    const uniqueId = Date.now();
    const userEmail = `e2e_${uniqueId}@ingat.in`;

    // 1. Visit Landing Page & navigate to Register
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Jangan Biarkan Deadline/i })
    ).toBeVisible();

    await page.getByRole("link", { name: "Mulai Gratis" }).first().click();
    await expect(page).toHaveURL(/\/register/);

    // 2. Register & auto-login to Dashboard
    await page.getByLabel("Nama Lengkap").fill("Daffa E2E");
    await page.getByLabel("Alamat Email").fill(userEmail);
    await page.getByLabel("Kata Sandi").fill("IngatE2E2026!");
    await page.getByRole("button", { name: "Daftar Gratis" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: /Halo, Daffa/i })).toBeVisible();

    // 3. Create task from Website Dashboard
    await page.getByRole("button", { name: "Tambah Tugas" }).first().click();
    await page.getByLabel(/Judul Tugas/i).fill("Presentasi Arsitektur Sistem");
    await page.getByRole("button", { name: "Tambah Tugas" }).last().click();

    await expect(page.getByText("Presentasi Arsitektur Sistem").first()).toBeVisible();

    // 4. Link WhatsApp & create task from simulated WhatsApp message
    await page.goto("/dashboard/whatsapp");
    await page.getByLabel("Nomor WhatsApp Kamu").fill(`081277${String(uniqueId).slice(-6)}`);
    await page.getByRole("button", { name: "Hubungkan WhatsApp" }).click();

    const sendCodeBtn = page.getByRole("button", {
      name: /Kirim Kode via Simulator Lokal Sekarang/i,
    });
    await expect(sendCodeBtn).toBeVisible();
    await sendCodeBtn.click();

    await expect(page.getByText(/Nomor Tertaut:/i)).toBeVisible();

    const simInput = page.getByLabel("Pesan simulasi WhatsApp");
    await simInput.fill(
      "Catat tugas UAS PPKn membuat esai, deadline tanggal 15 Desember jam 23.59, ingatkan H-2."
    );
    await page.getByRole("button", { name: "Kirim", exact: true }).click();

    await expect(page.getByText(/Tugas berhasil ditambahkan/i).first()).toBeVisible();

    // 5. Verify WhatsApp-created task appears on All Tasks page, edit deadline, and mark completed
    await page.goto("/dashboard/tasks");
    const waTaskBtn = page.getByRole("button", {
      name: "UAS PPKn membuat esai",
      exact: true,
    });
    await expect(waTaskBtn).toBeVisible();

    // Edit deadline by clicking task title
    await waTaskBtn.click();
    await page.getByLabel(/Jam Deadline/i).fill("20:00");
    await page.getByRole("button", { name: "Simpan Perubahan" }).click();
    await expect(page.getByText(/20\.00 WIB/i)).toBeVisible();

    // Complete task via checkbox & verify reminders cancelled on /dashboard/reminders
    await page
      .getByRole("checkbox", { name: /Tandai UAS PPKn membuat esai selesai/i })
      .click();
    await expect(page.getByText(/Tugas selesai!/i)).toBeVisible();

    await page.goto("/dashboard/reminders");
    await page.getByLabel("Filter Status Pengingat").selectOption("PENDING");
    await expect(page.getByText("UAS PPKn membuat esai")).toHaveCount(0);

    // 6. Verify responsive mobile layout (390x844 iPhone viewport)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");
    await expect(page.getByRole("navigation", { name: "Navigasi Bawah" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Tambah Tugas" }).first()
    ).toBeVisible();
  });
});
