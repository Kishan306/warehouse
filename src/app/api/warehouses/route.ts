import { NextResponse } from "next/server";
import { handleError, parseInput, requireUser } from "@/lib/guards";
import { warehouseCreateSchema } from "@/lib/validation/warehouse";
import { createWarehouse, listWarehouses } from "@/services/warehouses";

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json({ warehouses: await listWarehouses() });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    await requireUser();
    const input = parseInput(warehouseCreateSchema, await req.json().catch(() => null));
    return NextResponse.json({ warehouse: await createWarehouse(input) }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}