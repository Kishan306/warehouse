import { eq } from "drizzle-orm";
import { redirect, unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { z as zType } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSession } from "@/lib/session";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: unknown
  ) {
    super(message);
  }
}

export async function requireUser() {
  const session = await getSession();
  if (!session) throw new HttpError(401, "Please log in.");

  const [user] = await db
    .select({ id: users.id, name: users.name, role: users.role, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user || !user.isActive) throw new HttpError(401, "Please log in again.");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") throw new HttpError(403, "Only admins can do this.");
  return user;
}

// For server pages: send logged-out users to /login and non-admins to /.
export async function requirePageUser(options?: { admin?: boolean }) {
  const user = await requireUser().catch((error) => {
    if (error instanceof HttpError) return null;
    throw error;
  });
  if (!user) redirect("/login");
  if (options?.admin && user.role !== "admin") redirect("/");
  return user;
}

export function parseInput<S extends zType.ZodType>(schema: S, data: unknown): zType.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(400, "Please check your input.", z.flattenError(result.error).fieldErrors);
  }
  return result.data;
}

export function handleError(e: unknown) {
  // Let Next.js handle its own internal errors (e.g. prerender aborts during build).
  unstable_rethrow(e);
  if (e instanceof HttpError) {
    return NextResponse.json({ error: e.message, fields: e.fields }, { status: e.status });
  }
  console.error(e);
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 }
  );
}