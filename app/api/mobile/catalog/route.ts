import { announcementsFor } from "@/lib/announcements";
import { tillConfig } from "@/lib/shop-settings";
import { SHOP_NAV } from "@/app/app/(shop)/nav";
import { familyOf } from "@/lib/transfers-data";
import { getCatalog } from "@/lib/catalog-data";
import { json, mobileShop } from "@/lib/mobile";
import { shopMoney } from "@/lib/shop-settings";

export async function GET(request: Request) {
  const ctx = await mobileShop(request);
  if (ctx instanceof Response) return ctx;
  const { shop, actor } = ctx;
  const { code, dec, unit } = shopMoney(shop);
  const [{ rows }, family, announcements] = await Promise.all([
    getCatalog(shop.id, "product"),
    actor.kind === "owner" || actor.perms.inventory ? familyOf(shop) : [],
    announcementsFor([]),
  ]);
  const menu = SHOP_NAV.filter(([, , , gate]) => {
    if (gate === "owner") return actor.kind === "owner";
    if (gate === "transfers") return actor.perms.inventory && family.length > 1;
    return gate === "cashier" || actor.perms[gate];
  }).map(([label, path, icon, , group]) => ({ label, path, icon, group }));
  return json({
    shopId: shop.id,
    shopName: shop.name,
    logoUrl: shop.settings.logoUrl ?? null,
    profileUrl: ctx.session?.user.image ?? null,
    name: actor.name,
    role: actor.kind === "owner" ? "owner" : actor.role,
    perms: actor.perms,
    ...tillConfig(shop),
    menu,
    announcements,
    branches: actor.kind === "owner" ? family.filter((s) => !s.suspended) : [],
    currency: code,
    dec,
    unit,
    bill: crypto.randomUUID(),
    products: rows.map(({ id, name, price, barcode, stock, variants, unit, category, imageUrl, units, liveCode }) => ({
      id,
      name,
      price,
      barcode,
      stock,
      variants,
      unit,
      category,
      imageUrl,
      units,
      liveCode,
    })),
  });
}
