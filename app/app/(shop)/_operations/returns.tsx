import Link from "next/link";
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { db } from "@/lib/db";
import { entry, payment, type PaymentMethod } from "@/lib/db/schema";
import { money } from "@/lib/currency";
import { addDays, startOf, TZ, type DateRange } from "@/lib/date-range";
import { methodLabels } from "@/lib/operations";
import { billLines, returnVersion } from "@/lib/operations-store";
import { products } from "./products";
import { findInvoices } from "./invoices";
import { InvoiceSearch } from "./invoice-search";
import { ReturnForm } from "./return-form";

const card = "min-w-0 rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-6";
const link =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-pink-50 px-4 text-sm font-semibold text-pink-700 hover:bg-pink-100";
const date = (v: Date) => v.toLocaleString("en-GB", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" });
const receipt = (n: number | null, id: string) => "#" + (n ? String(n).padStart(5, "0") : id.slice(0, 8));
type Props = {
  shopId: string;
  methods: PaymentMethod[];
  currency: string;
  query: Record<string, string | string[] | undefined>;
  range: DateRange;
};
const pageNo = (v: unknown) => (typeof v === "string" && /^[1-9]\d{0,5}$/.test(v) ? Number(v) : 1);
function Pages({ page, more, href }: { page: number; more: boolean; href: (n: number) => string }) {
  if (!more && page === 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-2 text-sm">
      {page > 1 ? (
        <Link className={link} href={href(page - 1)}>
          ← ရှေ့သို့
        </Link>
      ) : (
        <span />
      )}
      <span>စာမျက်နှာ {page}</span>
      {more ? (
        <Link className={link} href={href(page + 1)}>
          နောက်သို့ →
        </Link>
      ) : (
        <span />
      )}
    </div>
  );
}
export async function Returns({ shopId, methods, currency, query, range }: Props) {
  const { amt } = money(currency);
  const value = (key: string) => (typeof query[key] === "string" ? query[key].trim().slice(0, 100) : "");
  const selected = value("receipt").replace(/^#/, "");
  const q = value("q").replace(/^#/, "");
  const page = pageNo(query.page),
    historyPage = pageNo(query.history);
  const period = range.preset === "custom" ? `from=${range.from}&to=${range.to}` : "range=" + range.preset;
  const base = "/app/returns?" + period + "&q=" + encodeURIComponent(q);
  const orders = await findInvoices(shopId, q, selected, page);
  const bill = selected ? orders[0] : undefined;
  const filter = and(
    eq(entry.shopId, shopId),
    eq(entry.kind, "refund"),
    bill
      ? eq(entry.saleId, bill.id)
      : and(gte(entry.createdAt, startOf(range.from)), lt(entry.createdAt, startOf(addDays(range.to, 1)))),
  );
  const [history, [stats], rows, choices, pays] = await Promise.all([
    db
      .select()
      .from(entry)
      .where(filter)
      .orderBy(desc(entry.createdAt), desc(entry.id))
      .limit(9)
      .offset((historyPage - 1) * 8),
    db
      .select({
        count: sql<number>`count(*)`.mapWith(Number),
        qty: sql<number>`coalesce(sum(${entry.qty}),0)`.mapWith(Number),
        refunds: sql<number>`coalesce(sum(greatest(${entry.amount},0)),0)`.mapWith(Number),
        extra: sql<number>`coalesce(sum(greatest(-${entry.amount},0)),0)`.mapWith(Number),
      })
      .from(entry)
      .where(filter),
    bill ? billLines(db, shopId, bill.id) : [],
    bill && !bill.due ? products(shopId) : [],
    bill
      ? db
          .select({ method: payment.method })
          .from(payment)
          .where(and(eq(payment.shopId, shopId), eq(payment.saleId, bill.id)))
          .orderBy(payment.createdAt)
      : [],
  ]);
  const available = new Set(choices.map((c) => c.itemId + "/" + (c.variantId ?? "")));
  const lines = rows.map(({ id, itemId, variantId, qty, name, price, previous, unitName }) => ({
    id,
    itemId: itemId && available.has(itemId + "/" + (variantId ?? "")) ? itemId : null,
    qty,
    name,
    price,
    previous,
    unitName,
  }));
  const version = returnVersion(rows, bill?.discount ?? 0);
  const historyLink = base + "&page=" + page + (bill ? "&receipt=" + bill.id : "");
  const log = (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold leading-loose">{bill ? "ဒီဘေလ်ရဲ့ ပြန်အပ်မှတ်တမ်း" : "ပြန်အပ် / လဲလှယ် မှတ်တမ်း"}</h2>
        <span className="rounded-full bg-pink-50 px-3 py-1 text-sm font-semibold text-pink-700">
          {stats.count} ကြိမ် · {stats.qty} ခု
        </span>
      </div>
      {!history.length && (
        <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-ink-dim">
          <Icon3D name="clipboard" size={46} />
          <p>{bill ? "ဒီဘေလ်မှာ" : "ရွေးထားတဲ့ကာလမှာ"} ပြန်အပ်မှု မရှိသေးပါ။</p>
        </div>
      )}
      {history.slice(0, 8).map((h) => (
        <article key={h.id} className="mt-4 space-y-2 border-t border-black/[.06] pt-4 text-sm leading-loose">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link className="inline-flex min-h-11 items-center font-bold text-pink-700" href={"/app/orders/" + h.saleId}>
              #{h.reference} ↗
            </Link>
            <strong className="rounded-xl bg-[#f6f4f5] px-3 py-1">
              {h.amount === 0 ? "ငွေကွာဟချက် မရှိ" : (h.amount > 0 ? "ပြန်အမ်း " : "ထပ်ရ ") + amt(Math.abs(h.amount))}
            </strong>
          </div>
          {h.lines.map((l, i) => (
            <p key={i}>
              <span className="font-semibold text-ink-dim">{i && !l.sourceLineId ? "လဲယူ" : "ပြန်အပ်"} · </span>
              {l.name} × {l.qty} {l.unit} {l.restock === false && " · Stock မထည့်"}
            </p>
          ))}
          <p>{h.note}</p>
          <p className="text-ink-dim">
            {h.amount !== 0 && methodLabels[h.method] + " · "}
            {h.by} · {date(h.createdAt)}
          </p>
        </article>
      ))}
      <Pages page={historyPage} more={history.length > 8} href={(n) => historyLink + "&history=" + n} />
    </section>
  );
  const lookup = (
    <div className="md:grid md:grid-cols-2 md:items-center md:gap-4">
      <div>
        {" "}
        <h2 className="text-lg font-bold leading-loose">ပြန်အပ်မယ့် ဘေလ်ရွေးပါ</h2>
        <p className="text-sm leading-loose text-ink-dim">ရက်စွဲအားလုံးထဲက ဘေလ်နံပါတ်၊ ဖောက်သည်၊ ဖုန်း၊ ပစ္စည်းအမည်နဲ့ ရှာပါ။</p>
      </div>
      <InvoiceSearch
        shopId={shopId}
        key={shopId + period + q}
        initial={q}
        period={period}
        recent={!q && page === 1 ? orders.slice(0, 6) : null}
      />
    </div>
  );
  if (selected)
    return (
      <div className="space-y-5">
        <Link href={base + "&page=" + page} className={link}>
          ← ဘေလ်ပြန်ရွေးမယ်
        </Link>
        {!bill ? (
          <p className={card}>ဘောင်ချာ မတွေ့ပါ။</p>
        ) : (
          <>
            {history.some((h) => h.id === value("saved")) && (
              <p role="status" className="rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-800">
                ပြန်အပ်မှု မှတ်တမ်းတင်ပြီးပါပြီ။
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-br from-[#54112e] to-[#1d101a] p-5 text-white sm:p-6">
              <div>
                <Link
                  className="inline-flex min-h-11 items-center text-lg font-bold leading-loose"
                  href={"/app/orders/" + bill.id}
                >
                  {receipt(bill.no, bill.id)} · {bill.name || "ဧည့်သည်"} ↗
                </Link>
                <p className="text-sm text-white/80">
                  {date(bill.at)} · {bill.count} ခု · {[...new Set(pays.map((p) => methodLabels[p.method]))].join("၊ ")}
                </p>
              </div>
              <div>
                <p className="text-sm text-white/80">မူလဘေလ် စုစုပေါင်း</p>
                <strong className="num text-xl leading-loose">{amt(bill.total)}</strong>
              </div>
            </div>
            {bill.due ? (
              <p className={card}>အကြွေး {amt(bill.due)} အရင်ရှင်းပါ။</p>
            ) : !lines.some((l) => l.itemId && l.qty > l.previous) ? (
              <p className={card}>ပြန်အပ်နိုင်တဲ့ ပစ္စည်း မကျန်တော့ပါ။</p>
            ) : (
              <ReturnForm
                key={version}
                version={version}
                shopId={shopId}
                bill={{ id: bill.id, discount: bill.discount, lines }}
                choices={choices}
                methods={methods}
                original={pays[0]?.method}
              />
            )}
            {log}
          </>
        )}
      </div>
    );
  return (
    <div className="space-y-5">
      <section className={card}>{lookup}</section>
      <div className="flex flex-wrap items-center justify-between gap-3 [&_[role=tablist]]:max-sm:w-full [&_[role=tab]]:max-sm:flex-1 [&_[role=tab]]:max-sm:justify-center [&_[role=tab]]:max-sm:px-1">
        <h2 className="font-semibold text-ink-dim">ပြန်အပ်မှု အနှစ်ချုပ်</h2>
        <DateRangePicker value={range} />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(
          [
            ["receipt", "ပြန်အပ်မှု", stats.count + " ကြိမ်"],
            ["package", "ပြန်အပ်ပစ္စည်း", stats.qty + " ခု"],
            ["money-bag", "ပြန်အမ်းငွေ", amt(stats.refunds)],
            ["credit-card", "ထပ်ရငွေ", amt(stats.extra)],
          ] as const
        ).map(([icon, label, n]) => (
          <div key={icon} className="min-w-0 rounded-3xl bg-white p-3 ring-1 ring-black/[.06] sm:p-5">
            <Icon3D name={icon} size={30} className="hidden sm:block" />
            <p className="text-sm leading-loose text-ink-dim sm:mt-3">{label}</p>
            <strong className="num text-lg leading-loose xl:text-xl">{n}</strong>
          </div>
        ))}
      </div>
      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-[1.15fr_1fr]">
        <section className={card}>
          <div className="flex min-h-11 items-center justify-between text-lg font-bold leading-loose">
            {q ? "ရှာဖွေမှု ရလဒ်" : "နောက်ဆုံး အော်ဒါများ"}
            {q && (
              <Link className={link} href={"/app/returns?" + period}>
                ရှာဖွေမှု ဖယ်မယ်
              </Link>
            )}
          </div>
          {!orders.length && <p className="py-6 text-center text-ink-dim">ဘေလ် မတွေ့ပါ။</p>}
          {orders.slice(0, 8).map((b) => (
            <Link
              key={b.id}
              className="flex items-center justify-between gap-3 border-t border-black/5 py-3 hover:bg-pink-50"
              href={base + "&page=" + page + "&receipt=" + b.id}
            >
              <div className="min-w-0">
                <strong className="text-pink-700">{receipt(b.no, b.id)}</strong> · {b.name || "ဧည့်သည်"}
                <p className="text-xs leading-loose text-ink-dim">
                  {date(b.at)} · {b.count} ခု
                </p>
              </div>
              <div className="max-w-[48%] text-right">
                <strong className="num">{amt(b.total)}</strong>
                <p className="text-sm leading-loose text-pink-700">{b.due ? "အကြွေးကျန်" : "ရွေးမယ် →"}</p>
              </div>
            </Link>
          ))}
          <Pages page={page} more={orders.length > 8} href={(n) => base + "&page=" + n} />
        </section>
        {log}
      </div>
    </div>
  );
}
