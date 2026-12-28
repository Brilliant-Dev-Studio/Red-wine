import { and, asc, desc, eq } from "drizzle-orm";
import { body, mobileShop, json } from "@/lib/mobile";
import { shopRequest } from "@/lib/session";
import { db } from "@/lib/db";
import { customer, pendingBill, staff, STOCK_REASONS } from "@/lib/db/schema";
import { getOptionSets } from "@/lib/option-sets-data";
import { priceHistory } from "@/lib/price-history";
import { savePrices } from "@/app/app/(shop)/products/prices/actions";
import { saveOptionSet, deleteOptionSet, addStarterSet } from "@/app/app/(shop)/products/options/actions";
import { getItemDetail, getCatalog } from "@/lib/catalog-data";
import { getCategories } from "@/lib/categories-data";
import { getCustomer, CUSTOMER_ORDERS_PAGE } from "@/lib/customers-data";
import { parseRange } from "@/lib/date-range";
import { getDebtors, getRepayments, repaidRecently } from "@/lib/credit-data";
import { deliveryPrefill, searchOrdersForDelivery, listDeliveries, isDeliveryTab } from "@/lib/deliveries-data";
import { getOrders, getOrder, parseOrderFilters } from "@/lib/orders-data";
import { getStaffList } from "@/lib/staff-data";
import { getMoves } from "@/lib/inventory-data";
import { getProductErrors } from "@/lib/errors-data";
import { getExtrasReport } from "@/lib/extras-data";
import { getNotices } from "@/lib/notifications-data";
import { familyOf, listTransfers, getTransfer, isTransferTab } from "@/lib/transfers-data";
import { shopSettings, tillConfig } from "@/lib/shop-settings";
import { saveCategory, deleteCategory } from "@/app/app/(shop)/categories/actions";
import { saveItem, deleteItem } from "@/app/app/(shop)/products/actions";
import { deleteCustomer } from "@/app/app/(shop)/customers/actions";
import { savePending, cancelPending } from "@/app/app/(shop)/pos/pending-actions";
import { saveDelivery, setDeliveryStatus, settleCod } from "@/app/app/(shop)/deliveries/actions";
import { repay } from "@/app/app/(shop)/credit/actions";
import { saveIdentityPhoto, saveShopInfo, saveReceipt, savePayments, saveCurrency, saveFx } from "@/app/app/(shop)/settings/actions";
import { saveExtraPresets } from "@/app/app/(shop)/extras/actions";
import { createStaff, updateStaff, resetStaffPin, setStaffActive, deleteStaff } from "@/app/app/(shop)/staff/actions";
import { sendTransfer, receiveTransfer, cancelTransfer } from "@/app/app/(shop)/transfers/actions";
import type { Perm } from "@/lib/permissions";

type Params = { params: Promise<{ section: string }> };
const access: Record<string, Perm | "owner" | "cashier"> = {
  orders: "cashier",
  deliveries: "cashier",
  notices: "cashier",
  till: "cashier",
  payments: "cashier",
  printer: "cashier",
  credit: "credit",
  repayments: "credit",
  customers: "customers",
  categories: "catalog",
  products: "catalog",
  options: "catalog",
  prices: "catalog",
  moves: "inventory",
  errors: "inventory",
  transfers: "inventory",
  staff: "owner",
  settings: "owner",
  extras: "reports",
};
async function context(request: Request, params: Params) {
  const ctx = await mobileShop(request);
  if (ctx instanceof Response) return ctx;
  const name = (await params.params).section;
  if (!Object.hasOwn(access, name)) return json({ error: "မတွေ့ပါ။" }, 404);
  const gate = access[name];
  if (gate === "owner" ? ctx.actor.kind !== "owner" : gate !== "cashier" && !ctx.actor.perms[gate])
    return json({ error: "အသုံးပြုခွင့် မရှိပါ။" }, 403);
  return { ...ctx, name };
}

export async function GET(request: Request, params: Params) {
  const ctx = await context(request, params);
  if (ctx instanceof Response) return ctx;
  const { shop, actor, name } = ctx;
  const id = shop.id;
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const range = parseRange({ range: "month", ...sp });
  const page = Math.max(1, Math.min(500, parseInt(sp.page, 10) || 1));
  const cost = actor.perms.viewCost;
  switch (name) {
    case "notices":
      return json(await getNotices(shop, actor));
    case "payments":
      return json(tillConfig(shop));
    case "till": {
      const [people, bills, team] = await Promise.all([
        db
          .select({ id: customer.id, name: customer.name, phone: customer.phone })
          .from(customer)
          .where(eq(customer.shopId, id))
          .orderBy(asc(customer.name))
          .limit(2000),
        db
          .select()
          .from(pendingBill)
          .where(and(eq(pendingBill.shopId, id), eq(pendingBill.status, "open")))
          .orderBy(desc(pendingBill.updatedAt))
          .limit(50),
        db
          .select({ id: staff.id, name: staff.name })
          .from(staff)
          .where(and(eq(staff.shopId, id), eq(staff.status, "active")))
          .orderBy(asc(staff.name)),
      ]);
      return json({ people, bills, team });
    }
    case "orders": {
      if (sp.id) {
        const d = await getOrder(id, sp.id);
        if (!d) return json({ error: "အော်ဒါ မတွေ့ပါ။" }, 404);
        return json({
          receiptNo: d.sale.receiptNo,
          payments: d.payments,
          extras: d.sale.extras,
          tip: d.sale.tip,
          subtotal: d.subtotal,
          phone: d.customer?.phone,

          customerId: d.customer?.id,
          total: d.sale.total,
          due: d.sale.due,
          discount: d.sale.discount,
          customer: d.customer?.name,
          note: d.sale.note,
          at: d.sale.createdAt,
          lines: d.lines.map(({ name, qty, price, unit }) => ({ name, qty, price, unit })),
        });
      }
      const d = await getOrders(id, range, parseOrderFilters(sp));
      return json({ ...d, summary: { ...d.summary, profit: cost ? d.summary.profit : undefined } });
    }
    case "deliveries":
      if (sp.pick === "orders") return json(await searchOrdersForDelivery(id, sp.q ?? ""));
      if (sp.saleId) {
        const prefill = await deliveryPrefill(id, sp.saleId);
        return prefill ? json(prefill) : json({ error: "အော်ဒါ မတွေ့ပါ။" }, 404);
      }
      return json(await listDeliveries(id, { page, q: sp.q ?? "", tab: isDeliveryTab(sp.tab) ? sp.tab : "open" }));
    case "credit": {
      const [rows, recent] = await Promise.all([getDebtors(id), repaidRecently(id)]);
      return json({ rows, recent });
    }
    case "repayments":
      return json(await getRepayments(id, page));
    case "customers": {
      const detail = await getCustomer(id, sp.id, page);
      if (!detail) return json({ error: "ဖောက်သည် မတွေ့ပါ။" }, 404);
      return json({
        ...detail,
        stats: { ...detail.stats, profit: cost ? detail.stats.profit : undefined },
        pages: Math.ceil(detail.stats.orders / CUSTOMER_ORDERS_PAGE),
      });
    }
    case "categories":
      return json((await getCategories(id)).cards.map((c) => ({ ...c, stockValue: cost ? c.stockValue : undefined })));
    case "options":
      return json(await getOptionSets(id));
    case "products": {
      if (sp.id) {
        const details = await getItemDetail(id, sp.id, range);
        if (!details || details.item.kind !== "product") return json({ error: "ပစ္စည်း မတွေ့ပါ။" }, 404);
        const history = await priceHistory(details.item.id);
        return json({
          item: { ...details.item, cost: cost ? details.item.cost : undefined, variants: details.variants, units: details.units },
          totals: { ...details.totals, profit: cost ? details.totals.profit : undefined },
          buckets: details.buckets,
          daysOfStock: details.daysOfStock,
          lifetimeQty: details.lifetimeQty,
          history: history.filter((h) => cost || h.field === "price"),
        });
      }
      const d = await getCatalog(id, "product");
      return json(d.rows.map((x) => ({ ...x, cost: cost ? x.cost : undefined })));
    }
    case "moves": {
      const d = await getMoves(id, page, STOCK_REASONS.find((r) => r === sp.tab) ?? "all");
      return json({ ...d, rows: d.rows.map((r) => ({ ...r, unitCost: cost ? r.unitCost : undefined })) });
    }
    case "errors": {
      const d = await getProductErrors(id, range);
      return json({
        units: d.units,
        records: d.records,
        loss: cost ? d.loss : undefined,
        byReason: d.byReason.map((r) => ({ ...r, loss: cost ? r.loss : undefined })),
        rows: d.recent.map((x) => ({ ...x, loss: cost ? x.loss : undefined })),
      });
    }
    case "extras":
      return json(await getExtrasReport(id, range));
    case "staff":
      return json(await getStaffList(id, range));
    case "printer":
      return json({
        name: shop.name,
        phone: shop.phone,
        address: shop.address,
        receipt: shopSettings(shop.settings).receipt,
        owner: actor.kind === "owner",
      });
    case "settings":
      return json({ name: shop.name, phone: shop.phone, address: shop.address, ...shopSettings(shop.settings) });
    case "transfers": {
      if (sp.id) {
        const d = await getTransfer(id, sp.id);
        if (!d) return json({ error: "မတွေ့ပါ။" }, 404);
        return json({
          id: d.id,
          incoming: d.incoming,
          no: d.no,
          fromName: d.fromName,
          toName: d.toName,
          sentBy: d.sentBy,
          sentAt: d.sentAt,
          note: d.note,
          receivedBy: d.receivedBy,
          receivedAt: d.receivedAt,
          receiveNote: d.receiveNote,
          cancelledBy: d.cancelledBy,
          cancelledAt: d.cancelledAt,
          status: d.status,
          lines: d.lines.map(({ id, name, variant, qty, receivedQty }) => ({ id, name, variant, qty, receivedQty })),
        });
      }
      const [d, family] = await Promise.all([listTransfers(id, isTransferTab(sp.tab) ? sp.tab : "incoming", page), familyOf(shop)]);
      return json({
        rows: d.rows.map((r) => ({ ...r, totalCost: cost ? r.totalCost : undefined })),
        more: d.more,
        counts: { incoming: d.counts.incoming, outgoing: d.counts.outgoing },
        family: family.filter((s) => s.id !== id && !s.suspended),
      });
    }
  }
  return json({ error: "မတွေ့ပါ။" }, 404);
}

// Older clients omit photo, null explicitly clears it.
function mobilePhoto(value: unknown) {
  if (value === undefined || value === null) return value;
  if (typeof value !== "string" || !value.length || value.length > 1066668 ||
      value.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw new TypeError("Invalid image");
  }
  const bytes = Buffer.from(value, "base64");
  if (bytes.length > 800000) throw new TypeError("Image too large");
  return new File([new Uint8Array(bytes)], "photo");
}

export async function POST(request: Request, params: Params) {
  const ctx = await context(request, params);
  if (ctx instanceof Response) return ctx;
  const data = await body(request);
  if (data?.shopId !== ctx.shop.id || typeof data.op !== "string" || !data.input || typeof data.input !== "object")
    return json({ error: "အချက်အလက် ပြန်စစ်ပါ။" }, 400);
  const x = data.input;
  const name = ctx.name;
  if ((ctx.name === "extras" || ctx.name === "printer") && ctx.actor.kind !== "owner")
    return json({ error: "ဆိုင်ရှင်သာ ပြင်နိုင်ပါသည်။" }, 403);
  return shopRequest.run(ctx, async () => {
    async function execute() {
      switch (name + "/" + data.op) {
        case "customers/delete":
          return (await deleteCustomer(x.id)) ?? { ok: true };
        case "prices/save":
          if (Array.isArray(x.edits) && x.edits.length <= 2000) return savePrices(x.edits);
          break;
        case "options/save":
          return saveOptionSet(x);
        case "options/delete":
          await deleteOptionSet(x.id);
          return { ok: true };
        case "options/starter":
          if (["shirt", "pants", "shoes", "color"].includes(x.key)) return addStarterSet(x.key);
          break;
        case "products/save":
          return saveItem({ ...x, kind: "product" }, mobilePhoto(x.photo));
        case "products/delete":
          return deleteItem(x.id);
        case "categories/save":
          return saveCategory(x);
        case "categories/delete":
          return deleteCategory(x.id);
        case "credit/repay":
          return repay(x);
        case "deliveries/save":
          return saveDelivery(x);
        case "deliveries/status":
          if (["pending", "sent", "delivered", "returned", "cancelled"].includes(x.status)) return setDeliveryStatus(x.id, x.status);
          break;
        case "deliveries/cod":
          return settleCod(x.id, x.settled === true);
        case "staff/create":
          return createStaff(x);
        case "staff/save":
          return updateStaff(x);
        case "staff/active":
          return setStaffActive(x.id, x.active === true);
        case "staff/pin":
          return resetStaffPin(x.id, x.pin ?? null);
        case "staff/delete":
          return deleteStaff(x.id);
        case "settings/photo": {
          const photo = mobilePhoto(x.photo);
          if (photo === undefined || (x.kind !== "profiles" && x.kind !== "logos")) break;
          return saveIdentityPhoto(x.kind, photo);
        }
        case "settings/save":
          return saveShopInfo(x);
        case "printer/save":
          return saveReceipt(x);
        case "settings/payments":
          return savePayments(x);
        case "settings/currency":
          return saveCurrency(x.code, x.typed);
        case "settings/fx":
          return saveFx(x.rates);
        case "extras/save":
          return saveExtraPresets(x.presets);
        case "transfers/send":
          return sendTransfer(x);
        case "transfers/receive":
          return receiveTransfer(x);
        case "transfers/cancel":
          return cancelTransfer(x.id);
        case "till/hold":
          return savePending(x);
        case "till/cancel":
          return cancelPending(x.id);
      }
      return { ok: false, error: "အချက်အလက် ပြန်စစ်ပါ။" };
    }
    try {
      const result = await execute();
      return json(result, result.ok ? 200 : 409);
    } catch (e) {
      if (e instanceof TypeError) return json({ error: "အချက်အလက် ပြန်စစ်ပါ။" }, 400);
      throw e;
    }
  });
}
