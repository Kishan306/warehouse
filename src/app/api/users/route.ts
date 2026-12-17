import { NextResponse } from "next/server";
import { handleError, requireAdmin } from "@/lib/guards";
import { listUsers } from "@/services/users";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ users: await listUsers() });
  } catch (error) {
    return handleError(error);
  }
}
