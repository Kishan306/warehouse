import { db } from "@/db";
import { users } from "@/db/schema";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { createSession } from "@/lib/session";
import { loginSchema } from "@/lib/validation/auth";
import z from "zod";
import { verifyPassword } from "@/lib/password";

export async function POST(req: Request) {
    const body = await req.json().catch(() => null)
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json(
            { error: "Please check your input.", fields: z.flattenError(parsed.error).fieldErrors},
            { status: 400 }
        )
    }

    const { email, password } = parsed.data;

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const ok = user && (await verifyPassword(password, user.passwordHash))

    if (!ok) {
        return NextResponse.json(
            { error: "Email or password is wrong."},
            { status: 401 }
        )
    }
    if (!user.isActive) {
        return NextResponse.json(
            { error: "This account is deactivated." },
            { status: 403 }
        )
    }

    await createSession({ userId: user.id, role: user.role});
    return NextResponse.json({ id: user.id, name: user.name, email: user.email, role: user.role })
}