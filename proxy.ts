import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Same name as lib/staff-auth.ts (which is server-only and can't be imported here).
const STAFF_COOKIE = "ep_staff";

/* Service-shop sections turned off for now (services, queue, appointments).
   The pages and data stay; delete a prefix here to bring one back. */
const HIDDEN = ["/app/services", "/app/queue", "/app/appointments", "/app/print/ticket"];

/*
 * Fast gate for the admin area and the shop app: only checks that a session
 * cookie exists. It never touches the database; the real session, role and
 * shop checks happen in requireAdmin() / requireShop() (lib/session.ts).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  if (HIDDEN.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.redirect(new URL("/app/products", request.url));

  // The shop app also opens for staff signed in with a PIN (their own cookie).
  const staff = !pathname.startsWith("/admin") && request.cookies.has(STAFF_COOKIE);
  if (!getSessionCookie(request) && !staff) {
    const url = new URL(pathname.startsWith("/admin") ? "/admin/login" : "/login", request.url);
    url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/app/:path*", "/app"],
};
