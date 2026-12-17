import { handleError, requireUser } from "@/lib/guards";
import { NextResponse } from "next/server";


export async function GET() {
    try {
        const user = await requireUser()
        return NextResponse.json({ user })
    } catch (error) {
        return handleError(error)
    }
}