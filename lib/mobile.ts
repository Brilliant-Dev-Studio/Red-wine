import "server-only";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { auth } from "./auth";
import { isPanelRole } from "./admin-roles";
import { db } from "./db";
import { shop } from "./db/schema";
import { effectivePerms, OWNER_PERMS } from "./permissions";
import { staffForToken } from "./staff-auth";

export function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function body(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return null;
  return request.json().catch(() => null);
}

// Only pass the explicit native credential. Never fall back to browser cookies.
export function credential(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  if (/^Staff [\w-]{43}$/.test(header)) return { staff: header.slice(6) };
  if (/^Bearer \S+$/.test(header)) return { headers: new Headers({ authorization: header }) };
}

export async function mobileShop(request: Request, allowPasswordChange = false) {
  const denied = json({ error: "ပြန်ဝင်ပေးပါ။" }, 401);
  const key = credential(request);
  if (!key) return denied;
  if (key.staff) {
    const ctx = await staffForToken(key.staff);
    if (!ctx) return denied;
    const { id, name, role, perms } = ctx.staff;
    return {
      session: null,
      shops: [],
      shop: ctx.shop,
      actor: { kind: "staff" as const, id, name, role, perms: effectivePerms(role, perms) },
    };
  }
  if (!key.headers) return denied;
  const session = await auth.api.getSession({ headers: key.headers, query: { disableCookieCache: true } });
  if (!session || session.user.banned || session.session.impersonatedBy) return denied;
  const { user } = session;
  if (isPanelRole(user.role)) return json({ error: "Admin dashboard ကနေ ဝင်ပါ။" }, 403);
  if (user.mustChangePassword && !allowPasswordChange) return json({ error: "စကားဝှက် အရင်ပြောင်းပါ။" }, 428);
  const picked = request.headers.get("x-shop-id");
  const [row] = await db
    .select()
    .from(shop)
    .where(and(eq(shop.ownerId, user.id), ne(shop.status, "suspended"), picked ? eq(shop.id, picked) : undefined))
    .orderBy(sql`${shop.parentId} is not null`, asc(shop.createdAt))
    .limit(1);
  if (!row) return json({ error: "ဖွင့်ထားတဲ့ဆိုင် မရှိပါ။" }, 403);
  return {
    session,
    shops: [],
    shop: row,
    actor: {
      kind: "owner" as const,
      id: user.id,
      name: user.name,
      email: user.email,
      mustChangePassword: !!user.mustChangePassword,
      perms: OWNER_PERMS,
    },
  };
}

export async function section(request: Request, perm: "reports" | "inventory" | "customers" | "catalog") {
  const ctx = await mobileShop(request);
  if (ctx instanceof Response) return ctx;
  return ctx.actor.perms[perm] ? ctx : json({ error: "အသုံးပြုခွင့် မရှိပါ။" }, 403);
}
