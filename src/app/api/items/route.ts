import { NextResponse } from "next/server";
import { handleError, parseInput, requireUser } from "@/lib/guards";
import { itemCreateSchema, itemListQuerySchema } from "@/lib/validation/item";
import { createItem, listItems } from "@/services/items";

export async function GET(request: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(request.url);
    const query = parseInput(itemListQuerySchema, {
      q: searchParams.get("q") || undefined,
      includeInactive: searchParams.get("includeInactive") === "true",
    });
    return NextResponse.json({ items: await listItems(query) });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireUser();
    const input = parseInput(itemCreateSchema, await request.json().catch(() => null));
    return NextResponse.json({ item: await createItem(input) }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}