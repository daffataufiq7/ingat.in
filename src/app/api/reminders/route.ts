import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { createReminderSchema } from "@/lib/validations";
import {
  createManualReminder,
  listUserReminders,
} from "@/server/services/reminder-service";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const items = await listUserReminders(user.id, {
      status: searchParams.get("status") || undefined,
      channel: searchParams.get("channel") || undefined,
    });
    return apiSuccess(items);
  } catch (err) {
    return handleApiException(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = createReminderSchema.parse(body);
    const created = await createManualReminder(user.id, parsed);
    return apiSuccess(created, 201);
  } catch (err) {
    return handleApiException(err);
  }
}
