import { requireUser } from "@/lib/auth";
import { apiSuccess, handleApiException } from "@/lib/api-response";
import { categorySchema } from "@/lib/validations";
import {
  createUserCategory,
  listUserCategories,
} from "@/server/services/category-service";

export async function GET() {
  try {
    const user = await requireUser();
    const categories = await listUserCategories(user.id);
    return apiSuccess(categories);
  } catch (err) {
    return handleApiException(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = categorySchema.parse(body);
    const created = await createUserCategory(user.id, parsed);
    return apiSuccess(created, 201);
  } catch (err) {
    return handleApiException(err);
  }
}
