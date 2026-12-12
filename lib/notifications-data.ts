import "server-only";
import { and, asc, eq, gte, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { dueState } from "./billing";
import { db } from "./db";
import { catalogItem, delivery, ERROR_REASONS, stockMove } from "./db/schema";
import type { Actor } from "./session";
import { has } from "./session";
import { getOpenCredit } from "./shop-dashboard-data";
import { incomingTransfers } from "./transfers-data";
import { shopMoney, type ShopSettings } from "./shop-settings";

/*
 * What the header bell shows: things in the shop that need someone's
 * attention right now. They are states, not events, so nothing is stored —
 * each open of the bell asks the database again. Each group is only built
 * for people who may open the page it links to.
 */

export type NoticeTone = "bad" | "warn" | "info";
export type NoticeIcon = "package" | "credit-card" | "truck" | "warning" | "hourglass";
export type NoticeItem = { id: string; title: string; detail: string; tone: NoticeTone; href: string };
export type NoticeGroup = { key: string; label: string; icon: NoticeIcon; href: string; count: number; items: NoticeItem[] };
export type Notices = { total: number; groups: NoticeGroup[] };

const SHOW = 5; // rows per group in the panel; the group link shows the rest
const ERROR_DAYS = 7;
const DAY = 86_400_000;

type ShopLike = { id: string; status: string; paidUntil: Date | null; settings: Partial<ShopSettings> | null };

export async function getNotices(shop: ShopLike, actor: Actor, now = Date.now()): Promise<Notices> {
  const m = shopMoney(shop);
  const owner = actor.kind === "owner";
  const seeStock = has(actor, "inventory");
  const seeCredit = has(actor, "credit");
  // Row links go to the item / customer page when allowed, else to the list.
  const itemHref = (id: string) => (has(actor, "catalog") ? `/app/products/${id}` : "/app/inventory");
  const customerHref = (id: string) => (has(actor, "customers") ? `/app/customers/${id}` : "/app/credit");

  const [low, debtors, waiting, errors, arriving] = await Promise.all([
    seeStock
      ? db
          .select({ id: catalogItem.id, name: catalogItem.name, stock: catalogItem.stock, lowStockAt: catalogItem.lowStockAt, unit: catalogItem.unit })
          .from(catalogItem)
          .where(and(eq(catalogItem.shopId, shop.id), eq(catalogItem.kind, "product"), isNotNull(catalogItem.stock), lte(catalogItem.stock, catalogItem.lowStockAt)))
          .orderBy(asc(catalogItem.stock), asc(catalogItem.name))
      : [],
    seeCredit ? getOpenCredit(shop.id, now) : [],
    db
      .select({ id: delivery.id, name: delivery.name, items: delivery.items, at: delivery.createdAt })
      .from(delivery)
      .where(and(eq(delivery.shopId, shop.id), eq(delivery.status, "pending")))
      .orderBy(asc(delivery.createdAt)),
    seeStock
      ? db
          .select({ n: sql<number>`count(*)::int`, items: sql<number>`count(distinct ${stockMove.itemId})::int` })
          .from(stockMove)
          .where(and(eq(stockMove.shopId, shop.id), inArray(stockMove.reason, [...ERROR_REASONS]), gte(stockMove.createdAt, new Date(now - ERROR_DAYS * DAY))))
      : [],
    seeStock ? incomingTransfers(shop.id) : [],
  ]);

  const groups: NoticeGroup[] = [];

  // Plan renewal: only the owner can act on it.
  if (owner && shop.status === "active") {
    const due = dueState(shop.paidUntil, new Date(now));
    if (due.state === "soon" || due.state === "overdue") {
      const detail =
        due.state === "overdue"
          ? `ကုန်တာ ${due.days} ရက် ရှိပြီ။ EasyPOS ကို ငွေလွှဲပြီး ဆက်သွယ်ပါ။`
          : due.days === 0
            ? "ဒီနေ့ ကုန်မယ်။ EasyPOS ကို ငွေလွှဲပြီး ဆက်သွယ်ပါ။"
            : `${due.days} ရက် ကျန်တယ်။ EasyPOS ကို ငွေလွှဲပြီး ဆက်သွယ်ပါ။`;
      groups.push({
        key: "billing",
        label: "သက်တမ်း",
        icon: "hourglass",
        href: "/app/settings",
        count: 1,
        items: [{ id: "billing", title: "ဆိုင် သက်တမ်း", detail, tone: due.state === "overdue" ? "bad" : "warn", href: "/app/settings" }],
      });
    }
  }

  if (arriving.length) {
    groups.push({
      key: "transfer",
      label: "လက်ခံရန် ပစ္စည်း",
      icon: "package",
      href: "/app/transfers",
      count: arriving.length,
      items: arriving.slice(0, SHOW).map((t) => {
        const days = Math.floor((now - t.sentAt.getTime()) / DAY);
        return {
          id: t.id,
          title: `${t.from} က ပို့ထားတာ`,
          detail: `လွှဲစာ #${String(t.no).padStart(4, "0")} · ${t.totalQty} ခု · ${days ? `${days} ရက် ရှိပြီ` : "ဒီနေ့"}`,
          tone: days >= 2 ? "warn" : "info",
          href: `/app/transfers/${t.id}`,
        };
      }),
    });
  }

  if (low.length) {
    groups.push({
      key: "stock",
      label: "Stock နည်းနေတာ",
      icon: "package",
      href: "/app/inventory",
      count: low.length,
      items: low.slice(0, SHOW).map((it) => {
        const left = it.stock ?? 0;
        return {
          id: it.id,
          title: it.name,
          detail: left <= 0 ? "ကုန်ပြီ" : `${left} ${it.unit} ကျန် (သတိပေး ${it.lowStockAt})`,
          tone: left <= 0 ? "bad" : "warn",
          href: itemHref(it.id),
        };
      }),
    });
  }

  const overdue = debtors.filter((d) => d.overdueDays > 0);
  if (overdue.length) {
    groups.push({
      key: "credit",
      label: "အကြွေး ရက်လွန်",
      icon: "credit-card",
      href: "/app/credit",
      count: overdue.length,
      items: overdue.slice(0, SHOW).map((d) => ({
        id: d.id,
        title: d.name,
        detail: `${m.fmt(d.owed)} · ${d.overdueDays} ရက် လွန်`,
        tone: d.overdueDays > 30 ? "bad" : "warn",
        href: customerHref(d.id),
      })),
    });
  }

  if (waiting.length) {
    groups.push({
      key: "delivery",
      label: "ပို့ရန် ကျန်",
      icon: "truck",
      href: "/app/deliveries?tab=pending",
      count: waiting.length,
      items: waiting.slice(0, SHOW).map((d) => {
        const days = Math.floor((now - d.at.getTime()) / DAY);
        return {
          id: d.id,
          title: d.name,
          detail: `${d.items ? `${d.items} · ` : ""}${days ? `${days} ရက် ရှိပြီ` : "ဒီနေ့"}`,
          tone: days >= 2 ? "warn" : "info",
          href: "/app/deliveries?tab=pending",
        };
      }),
    });
  }

  const err = errors[0];
  if (err && err.n) {
    groups.push({
      key: "errors",
      label: "Error ပစ္စည်း",
      icon: "warning",
      href: "/app/products/errors",
      count: err.n,
      items: [
        {
          id: "errors",
          title: `ပျက်စီး / ချို့ယွင်း / သက်တမ်းကုန် ${err.n} ကြိမ်`,
          detail: `ပြီးခဲ့တဲ့ ${ERROR_DAYS} ရက်အတွင်း ပစ္စည်း ${err.items} မျိုး`,
          tone: "info",
          href: "/app/products/errors",
        },
      ],
    });
  }

  // The badge counts things that need action now; the error log is just for information.
  const total = groups.filter((g) => g.key !== "errors").reduce((t, g) => t + g.count, 0);
  return { total, groups };
}
