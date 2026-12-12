"use server";

import { and, eq, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { shop, user } from "@/lib/db/schema";
import { getSession } from "@/lib/session";
import { SHOP_COOKIE } from "@/lib/shop-cookie";

/** End an admin's "view as owner" session and go back to that shop's admin page. */
export async function stopViewingAsOwner() {
  const session = await getSession();
  const adminId = session?.session.impersonatedBy;
  if (!session || !adminId) redirect("/app");
  const picked = (await cookies()).get(SHOP_COOKIE)?.value ?? "";
  const [[row], [admin]] = await Promise.all([
    // The shop being viewed (the cookie viewAsOwner set), else any of the owner's.
    db
      .select({ id: shop.id })
      .from(shop)
      .where(and(eq(shop.ownerId, session.user.id)))
      .orderBy(sql`${shop.id} = ${picked} desc`)
      .limit(1),
    db.select({ id: user.id, name: user.name }).from(user).where(eq(user.id, adminId)).limit(1),
  ]);
  try {
    await auth.api.stopImpersonating({ headers: await headers() });
  } catch {
    // The admin's own session is gone (expired or signed out): sign in again.
    await auth.api.signOut({ headers: await headers() }).catch(() => {});
    redirect("/admin/login");
  }
  if (row && admin) await audit(row.id, admin, "shop.impersonation_ended");
  redirect(row ? `/admin/shops/${row.id}` : "/admin");
}
