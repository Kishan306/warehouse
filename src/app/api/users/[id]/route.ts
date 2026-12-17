import { NextResponse } from "next/server";
import { handleError, parseInput, requireAdmin } from "@/lib/guards";
import { userUpdateSchema } from "@/lib/validation/user";
import { idSchema } from "@/lib/validation/warehouse";
import { updateUser } from "@/services/users";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireAdmin();
    const userId = parseInput(idSchema, (await params).id);
    const input = parseInput(userUpdateSchema, await request.json().catch(() => null));
    return NextResponse.json({ user: await updateUser(admin.id, userId, input) });
  } catch (error) {
    return handleError(error);
  }
}
