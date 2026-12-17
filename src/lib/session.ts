import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const COOKIE_NAME = "session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;   // 7 days
const key = new TextEncoder().encode(process.env.AUTH_SECRET);

export type SessionPayload = { userId: string, role: "admin" | "staff" };

export async function createSession(payload: SessionPayload) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key)

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    maxAge: COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV == "production",
    path: "/"
  })
}

export async function verifyToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] })
    return {
      userId: payload.userId as string,
      role: payload.role as SessionPayload["role"]
    }
  } catch {
    return null;
  }
}

export async function getSession() {
  const store = await cookies()
  return verifyToken(store.get(COOKIE_NAME)?.value)
}

export async function deleteSession() {
  const store = await cookies()
  store.delete(COOKIE_NAME)
}