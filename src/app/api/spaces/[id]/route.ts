import { NextResponse } from "next/server";
import { handleError, parseInput, requireUser } from "@/lib/guards";
import { idSchema, spaceUpdateSchema } from "@/lib/validation/warehouse";
import { deleteSpace, updateSpace } from "@/services/spaces";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    await requireUser();
    const id = parseInput(idSchema, (await params).id);
    const input = parseInput(spaceUpdateSchema, await req.json().catch(() => null));
    return NextResponse.json({ space: await updateSpace(id, input) });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    await requireUser();
    const id = parseInput(idSchema, (await params).id);
    await deleteSpace(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}