import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/session";

const AUTH_PAGES = ["/aloginsasas", "/register"];
const ADMIN_PREFIXES = ["/users", "/api/users"];
 
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api");
 
  if (pathname.startsWith("/api/auth")) return NextResponse.next();
 
  const session = await verifyToken(req.cookies.get("session")?.value);
  const isAuthPage = AUTH_PAGES.includes(pathname);
 
  if (!session) {
    if (isAuthPage) return NextResponse.next();
    if (isApi) {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", req.url));
  }
 
  if (isAuthPage) return NextResponse.redirect(new URL("/", req.url));
 
  const needsAdmin = ADMIN_PREFIXES.some((p) => pathname.startsWith(p));
  if (needsAdmin && session.role !== "admin") {
    if (isApi) {
      return NextResponse.json({ error: "Only admins can do this." }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/", req.url));
  }
 
  return NextResponse.next();
}
 
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};