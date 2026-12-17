import { NextResponse } from "next/server";
import { handleError, parseInput, requireUser } from "@/lib/guards";
import { idSchema, spaceCreateSchema } from "@/lib/validation/warehouse";
import { createSpace } from "@/services/spaces";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    await requireUser();
    const id = parseInput(idSchema, (await params).id);
    const input = parseInput(spaceCreateSchema, await req.json().catch(() => null));
    return NextResponse.json({ space: await createSpace(id, input) }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}