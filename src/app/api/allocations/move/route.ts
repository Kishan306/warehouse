import { NextResponse } from "next/server";
import { handleError, parseInput, requireUser } from "@/lib/guards";
import { moveSchema } from "@/lib/validation/allocation";
import { moveStock } from "@/services/allocations";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = parseInput(moveSchema, await request.json().catch(() => null));
    return NextResponse.json(await moveStock(input, user.id));
  } catch (error) {
    return handleError(error);
  }
}