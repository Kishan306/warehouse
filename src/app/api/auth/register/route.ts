import { db } from "@/db";
import { registerSchema } from "@/lib/validation/auth"
import { users } from "@/db/schema";
import { NextResponse } from "next/server"
import { z } from "zod";
import { eq } from "drizzle-orm";
import { hashPassword } from "@/lib/password";
import { createSession } from "@/lib/session";

export async function POST(req: Request){
    const body = await req.json().catch(() => null)
    const parsed = registerSchema.safeParse(body)
    if (!parsed.success){
        return NextResponse.json(
            { error: "Please check your input.", fields: z.flattenError(parsed.error).fieldErrors},
            { status: 400},
        )
    }

    const {name, email, password} = parsed.data;

    const [existing] = await db.select({id: users.id}).from(users).where(eq(users.email, email)).limit(1)
    if (existing) {
        return NextResponse.json(
            { error: "This email is already registered."},
            { status: 409 }
        )
    }

    const [user] = await db
        .insert(users)
        .values({ name, email, passwordHash: await hashPassword(password), role: "staff"})
        .returning({id: users.id, name: users.name, email: users.email, role: users.role});

    await createSession({ userId: user.id, role: user.role })
    return NextResponse.json({ user }, { status: 201 })
}