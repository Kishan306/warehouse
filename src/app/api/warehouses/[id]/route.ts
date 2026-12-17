import { NextResponse } from "next/server";
import { handleError, parseInput, requireAdmin, requireUser } from "@/lib/guards";
import { idSchema, warehouseUpdateSchema } from "@/lib/validation/warehouse";
import { deleteWarehouse, getWarehouse, updateWarehouse } from "@/services/warehouses";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    await requireUser();
    const id = parseInput(idSchema, (await params).id);
    return NextResponse.json({ warehouse: await getWarehouse(id) });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    await requireUser();
    const id = parseInput(idSchema, (await params).id);
    const input = parseInput(warehouseUpdateSchema, await req.json().catch(() => null));
    return NextResponse.json({ warehouse: await updateWarehouse(id, input) });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    await requireAdmin();
    const id = parseInput(idSchema, (await params).id);
    await deleteWarehouse(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}