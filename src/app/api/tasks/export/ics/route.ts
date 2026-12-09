import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiException } from "@/lib/api-response";
import { db } from "@/lib/db";

function formatIcsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export async function GET() {
  try {
    const user = await requireUser();
    const tasks = await db.task.findMany({
      where: {
        userId: user.id,
        status: { not: "CANCELLED" },
      },
      include: { category: true },
      orderBy: { deadline: "asc" },
      take: 500,
    });

    const nowStamp = formatIcsDate(new Date());
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Ingat.in//Smart Task Calendar//ID",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:Jadwal Tugas Ingat.in",
    ];

    for (const task of tasks) {
      const start = new Date(task.deadline.getTime() - 60 * 60 * 1000);
      lines.push(
        "BEGIN:VEVENT",
        `UID:${task.id}@ingat.in`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART:${formatIcsDate(start)}`,
        `DTEND:${formatIcsDate(task.deadline)}`,
        `SUMMARY:${escapeIcsText(task.title)}`,
        `DESCRIPTION:${escapeIcsText(
          [
            task.description || "",
            task.category ? `Kategori: ${task.category.name}` : "",
            `Status: ${task.status}`,
          ]
            .filter(Boolean)
            .join("\n")
        )}`,
        "END:VEVENT"
      );
    }

    lines.push("END:VCALENDAR");

    return new NextResponse(lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="ingatin-jadwal-tugas.ics"',
      },
    });
  } catch (err) {
    return handleApiException(err);
  }
}
