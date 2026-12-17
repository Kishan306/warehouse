import { handleError, parseInput, requireUser } from "@/lib/guards";
import { allocateSchema } from "@/lib/validation/allocation";
import { allocateStock } from "@/services/allocations";
import { NextResponse } from "next/server";


export async function POST(request: Request) {
    try {
        const user = await requireUser()
        const input = parseInput(allocateSchema, await request.json().catch(() => null))
        return NextResponse.json(await allocateStock(input, user.id), { status: 201 })
    } catch (error) {
        return handleError(error)
    }
}