import { NextResponse } from "next/server";
import { handleError, parseInput, requireUser } from "@/lib/guards";
import { movementListQuerySchema } from "@/lib/validation/allocation";
import { listStockMovements } from "@/services/stock-movements";

export async function GET(request: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(request.url);
    const query = parseInput(movementListQuerySchema, {
      itemId: searchParams.get("itemId") || undefined,
      storageSpaceId: searchParams.get("storageSpaceId") || undefined,
      type: searchParams.get("type") || undefined,
      limit: searchParams.has("limit") ? Number(searchParams.get("limit")) : undefined,
      offset: searchParams.has("offset") ? Number(searchParams.get("offset")) : undefined,
    });
    return NextResponse.json({ movements: await listStockMovements(query) });
  } catch (error) {
    return handleError(error);
  }
}