import { AsyncLocalStorage } from "node:async_hooks";
import { refresh } from "next/cache";
import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { auth } from "./auth";
import { db } from "./db";
import { shop, type StaffRole } from "./db/schema";
import { effectivePerms, OWNER_PERMS, type Perm, type Perms } from "./permissions";
import { getStaffContext } from "./staff-auth";
import { isPanelRole } from "./admin-roles";
import { SHOP_COOKIE } from "./shop-cookie";

/** The current Better Auth session, or null. Reads request headers. */
export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/**
 * The current session if it belongs to someone on the EasyPOS team. Anyone
 * else is sent to the admin login; someone still on a temporary password is
 * sent to /admin/password (pass allowPasswordChange on that page itself).
 * Billing staff only pass where `allow: "billing"` is given; elsewhere they
 * land on /admin/billing. Call this in every admin page/action — the proxy
 * only checks that a cookie exists.
 */
export async function requireAdmin({ allowPasswordChange = false, allow }: { allowPasswordChange?: boolean; allow?: "billing" } = {}) {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  // An admin viewing a shop as its owner finishes from the bar in the shop app.
  if (session.session.impersonatedBy) redirect("/app");
  const role = session.user.role;
  if (!isPanelRole(role)) redirect("/admin/login?error=forbidden");
  if (session.user.mustChangePassword && !allowPasswordChange) redirect("/admin/password");
  if (role === "billing" && allow !== "billing") redirect("/admin/billing");
  return { ...session, role };
}

export type Access = "cashier" | "manager" | "owner";
const LEVEL: Record<Access, number> = { cashier: 0, manager: 1, owner: 2 };

/** Who is using the shop app: the owner (email login) or a staff member (PIN). */
export type Actor =
  | { kind: "owner"; id: string; name: string; email: string; mustChangePassword: boolean; perms: Perms }
  | { kind: "staff"; id: string; name: string; role: StaffRole; perms: Perms };

export const accessOf = (a: Actor): Access => (a.kind === "owner" ? "owner" : a.role);
export const can = (a: Actor, need: Access) => LEVEL[accessOf(a)] >= LEVEL[need];
/** Whether this person has one permission (the owner has them all). */
export const has = (a: Actor, perm: Perm) => a.perms[perm];

/**
 * The shop and who is using it — the owner, or a staff member signed in with
 * a PIN. `need` is the lowest role allowed: anyone below it is sent to the
 * POS. Owners who must change their password go to /app/password (pass
 * allowPasswordChange on that page itself). Call this in every shop page and
 * action — the proxy only checks that a cookie exists.
 */
export async function requireShop({ allowPasswordChange = false, need = "cashier" as Access, perm }: { allowPasswordChange?: boolean; need?: Access; perm?: Perm } = {}) {
  const ctx = shopRequest.getStore() ?? await loadShop();
  if (ctx.actor.kind === "owner" && ctx.actor.mustChangePassword && !allowPasswordChange && !ctx.session?.session.impersonatedBy) redirect("/app/password");
  if (!can(ctx.actor, need) || (perm && !has(ctx.actor, perm))) redirect("/app/pos?denied=1");
  return ctx;
}

/** The admin's id when an admin is viewing the shop as its owner, else null. */
export async function impersonator() {
  const session = await getSession();
  return session?.session.impersonatedBy ?? null;
}

/** Owner-only pages and actions; also returns the Better Auth session. */
export async function requireOwner({ allowPasswordChange = false } = {}) {
  const ctx = await requireShop({ allowPasswordChange, need: "owner" });
  return { ...ctx, session: ctx.session!, actor: ctx.actor as Extract<Actor, { kind: "owner" }> };
}

/** One of the owner's shops, for the branch switcher. */
export type OwnedShop = { id: string; name: string; main: boolean; suspended: boolean };

// One lookup per request, shared by the layout slots and page. An owner
// session wins over a staff cookie on the same device. An owner with
// branches works in the shop picked by the ep_shop cookie (main shop first
// otherwise); a suspended branch is skipped while another shop is open.
const loadShop = cache(async () => {
  const session = await getSession();
  if (session) {
    if (isPanelRole(session.user.role)) redirect("/login?error=admin");
    const rows = await db
      .select()
      .from(shop)
      .where(eq(shop.ownerId, session.user.id))
      .orderBy(sql`${shop.parentId} is not null`, asc(shop.createdAt));
    if (!rows.length) redirect("/login?error=no-shop");
    const picked = (await cookies()).get(SHOP_COOKIE)?.value;
    const open = rows.filter((r) => r.status !== "suspended");
    const row = open.find((r) => r.id === picked) ?? open[0] ?? rows[0];
    const shops: OwnedShop[] = rows.map((r) => ({ id: r.id, name: r.name, main: !r.parentId, suspended: r.status === "suspended" }));
    const actor: Actor = { kind: "owner", id: session.user.id, name: session.user.name, email: session.user.email, mustChangePassword: !!session.user.mustChangePassword, perms: OWNER_PERMS };
    return { session, shop: row, actor, shops };
  }
  const st = await getStaffContext();
  if (!st) redirect("/login?as=staff");
  const actor: Actor = { kind: "staff", id: st.staff.id, name: st.staff.name, role: st.staff.role, perms: effectivePerms(st.staff.role, st.staff.perms) };
  return { session: null, shop: st.shop, actor, shops: [] as OwnedShop[] };
});

// API requests have an authenticated header instead of a browser cookie.
// Keep the existing action permission checks, scoped to this invocation only.
export const shopRequest = new AsyncLocalStorage<Awaited<ReturnType<typeof loadShop>>>();
export function refreshShop() {
  if (!shopRequest.getStore()) refresh();
}
