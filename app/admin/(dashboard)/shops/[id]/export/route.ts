import { asc, eq } from "drizzle-orm";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { catalogItem, sale, shop, staff, user } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";

/** Download one shop's data as JSON. Never includes password or PIN hashes. */
export async function GET(_req: Request, ctx: RouteContext<"/admin/shops/[id]/export">) {
  const { user: admin } = await requireAdmin();
  const { id } = await ctx.params;

  const [row] = await db
    .select({ shop, owner: { name: user.name, email: user.email, createdAt: user.createdAt } })
    .from(shop)
    .innerJoin(user, eq(shop.ownerId, user.id))
    .where(eq(shop.id, id));
  if (!row) return new Response("Not found", { status: 404 });

  const [items, sales, members] = await Promise.all([
    db.select({ id: catalogItem.id, kind: catalogItem.kind, name: catalogItem.name, price: catalogItem.price, createdAt: catalogItem.createdAt }).from(catalogItem).where(eq(catalogItem.shopId, id)).orderBy(asc(catalogItem.createdAt)),
    db.select({ id: sale.id, total: sale.total, itemCount: sale.itemCount, createdAt: sale.createdAt }).from(sale).where(eq(sale.shopId, id)).orderBy(asc(sale.createdAt)),
    db.select({ id: staff.id, name: staff.name, role: staff.role, status: staff.status, lastLoginAt: staff.lastLoginAt, createdAt: staff.createdAt }).from(staff).where(eq(staff.shopId, id)),
  ]);

  await audit(id, admin, "shop.exported");

  const body = JSON.stringify({ exportedAt: new Date().toISOString(), shop: row.shop, owner: row.owner, staff: members, catalog: items, sales }, null, 2);
  const safe = row.shop.name.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") || "shop";
  return new Response(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="easypos-${safe}-${new Date().toISOString().slice(0, 10)}.json"`,
      "cache-control": "no-store",
    },
  });
}
