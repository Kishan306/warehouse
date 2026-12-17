import { NextResponse } from "next/server";
import { handleError, parseInput, requireUser } from "@/lib/guards";
import { idSchema } from "@/lib/validation/warehouse";
import { itemUpdateSchema } from "@/lib/validation/item";
import { getItem, removeItem, updateItem } from "@/services/items";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    await requireUser();
    const itemId = parseInput(idSchema, (await params).id);
    return NextResponse.json({ item: await getItem(itemId) });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    await requireUser();
    const itemId = parseInput(idSchema, (await params).id);
    const input = parseInput(itemUpdateSchema, await request.json().catch(() => null));
    return NextResponse.json({ item: await updateItem(itemId, input) });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const user = await requireUser();
    const itemId = parseInput(idSchema, (await params).id);
    await removeItem(itemId, user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}