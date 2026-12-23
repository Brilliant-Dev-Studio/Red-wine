import Link from "next/link";
import { and, eq, desc, asc, gte, lt, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { supplier, entry, shift, sale, catalogItem, itemVariant } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";
import { shopSettings, shopMoney } from "@/lib/shop-settings";
import { startOf, addDays, todayYmd, parseRange, TZ } from "@/lib/date-range";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { expected, sections, methodLabels, type Section, type Choice, type FormSpec } from "@/lib/operations";
import { billLines, cashTotals } from "@/lib/operations-store";
import { EntryForm, RefreshDrawer } from "./forms";

const card = "min-w-0 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:p-6";
const grid = "grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-[minmax(340px,2fr)_3fr]";
const title = "mb-4 text-lg font-bold";
const row = "space-y-1 border-b border-black/5 py-4 last:border-0";
const link =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-pink-50 px-4 text-sm font-semibold text-pink-700 hover:bg-pink-100";
const date = (d: Date) => d.toLocaleString("en-GB", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" });
const ref = (v: { id: string; reference: string }) => v.reference || v.id.slice(0, 8);
const empty = <p className="py-5 text-center text-ink-dim">မှတ်တမ်း မရှိသေးပါ။</p>;
export async function products(shopId: string) {
  const rows = await db
    .select({
      item: {
        id: catalogItem.id,
        name: catalogItem.name,
        unit: catalogItem.unit,
        barcode: catalogItem.barcode,
        price: catalogItem.price,
      },
      variant: itemVariant,
    })
    .from(catalogItem)
    .leftJoin(itemVariant, and(eq(itemVariant.itemId, catalogItem.id), eq(itemVariant.shopId, shopId)))
    .where(and(eq(catalogItem.shopId, shopId), eq(catalogItem.kind, "product")))
    .orderBy(asc(catalogItem.name));
  return rows.map(
    ({ item, variant }): Choice => ({
      itemId: item.id,
      variantId: variant?.id ?? null,
      name: item.name + (variant ? " · " + variant.values.join(" / ") : ""),
      unit: item.unit,
      barcode: variant?.barcode ?? item.barcode,
      price: variant?.price ?? item.price,
    })
  );
}
type Query = Record<string, string | string[] | undefined>;
export async function Operations({ section, query }: { section: Section; query: Query }) {
  const { shop, actor } = await requireShop(
    section === "returns" ? { perm: "refund" } : section === "shifts" ? {} : { need: "owner" }
  );
  const shopId = shop.id,
    methods = shopSettings(shop.settings).methods,
    { amt } = shopMoney(shop);
  const form = (spec: FormSpec, key = "") => (
    <EntryForm key={shopId + spec.kind + key} shopId={shopId} methods={methods} spec={spec} />
  );
  const range = parseRange(query.range || query.from ? query : { range: "month" });
  const filter = and(
    eq(entry.shopId, shopId),
    gte(entry.createdAt, startOf(range.from)),
    lt(entry.createdAt, startOf(addDays(range.to, 1)))
  );
  let content;
  if (section === "suppliers" || section === "purchases") {
    const [vendors, records] = await Promise.all([
      db.select().from(supplier).where(eq(supplier.shopId, shopId)).orderBy(asc(supplier.name)),
      db
        .select()
        .from(entry)
        .where(and(eq(entry.shopId, shopId), inArray(entry.kind, ["purchase", "settlement"])))
        .orderBy(desc(entry.createdAt)),
    ]);
    const names = new Map(vendors.map((v) => [v.id, v.name]));
    const balances = new Map<string, number>();
    const paid = new Map<string, number>();
    const due = new Map<string, string>();
    for (const r of records) if (r.invoiceId) paid.set(r.invoiceId, (paid.get(r.invoiceId) ?? 0) + r.paid);
    const balance = (r: (typeof records)[number]) => r.amount - r.paid - (paid.get(r.id) ?? 0);
    for (const r of records)
      if (r.supplierId && r.kind === "purchase") {
        balances.set(r.supplierId, (balances.get(r.supplierId) ?? 0) + balance(r));
        if (r.dueOn && balance(r) > 0 && r.dueOn < (due.get(r.supplierId) ?? "9999")) due.set(r.supplierId, r.dueOn);
      }
    const selected = vendors.find((v) => v.id === query.vendor);
    const today = todayYmd();
    const alert = (day?: string) =>
      day ? (
        <p className={day <= today ? "font-semibold text-red-700" : "text-ink-dim"}>
          {day < today ? "ရက်ကျော်နေသည်" : day === today ? "ယနေ့ ပေးရန်" : "ပေးရမည့်ရက်"} · {day}
        </p>
      ) : null;
    const details = records.filter((r) => !selected || r.supplierId === selected.id);
    if (section === "suppliers") {
      content = (
        <div className={grid}>
          <section className={card}>
            <h2 className={title}>အသစ်ထည့်မယ်</h2>
            {form({ kind: "supplier" })}
          </section>
          <section className={card}>
            <h2 className={title}>ပေးရန်ကျန် · {amt([...balances.values()].reduce((a, b) => a + b, 0))}</h2>
            {vendors.length === 0 && empty}
            {vendors.map((v) => (
              <article className={row} key={v.id}>
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>{v.name}</strong>
                  <strong className="text-pink-700">{amt(balances.get(v.id) ?? 0)}</strong>
                </div>
                <p>
                  {v.phone} {v.address}
                </p>
                {alert(due.get(v.id))}
                <Link className={link} href={"/app/purchases?vendor=" + v.id}>
                  အဝယ်နှင့် ငွေပေးမှတ်တမ်း →
                </Link>
                <details>
                  <summary className="cursor-pointer py-2 text-ink-dim">အချက်အလက် ပြင်မယ်</summary>
                  {form({ kind: "supplier", vendor: v }, v.id)}
                </details>
              </article>
            ))}
          </section>
        </div>
      );
    } else {
      const choices = await products(shopId);
      content = (
        <div className={grid}>
          <section className={card}>
            <h2 className={title}>အဝယ်ဘောင်ချာ အသစ်</h2>
            {!vendors.length ? (
              <Link className={link} href="/app/suppliers">
                ကုန်ပေးသွင်းသူ အရင်ထည့်ပါ →
              </Link>
            ) : !choices.length ? (
              <Link className={link} href="/app/products">
                ကုန်ပစ္စည်း အရင်ထည့်ပါ →
              </Link>
            ) : (
              form(
                {
                  kind: "purchase",
                  vendors: vendors.map(({ id, name }) => ({ id, name })),
                  choices,
                  selected: selected?.id ?? "",
                },
                selected?.id
              )
            )}
          </section>
          <section className={card}>
            <h2 className={title}>{selected?.name ?? "အဝယ်နှင့် ငွေပေးမှတ်တမ်း"}</h2>
            <Link className={link} href={selected ? "/app/purchases" : "/app/suppliers"}>
              {selected ? "အားလုံးကြည့်မယ်" : "ကုန်ပေးသွင်းသူများ"}
            </Link>
            {!details.length && empty}
            {details.map((r) => (
              <article className={row} key={r.id}>
                <p className="text-sm text-ink-dim">
                  {date(r.createdAt)} · {r.by}
                </p>
                <strong>
                  {names.get(r.supplierId ?? "")} · #{r.reference || r.invoiceId?.slice(0, 8) || ref(r)}
                </strong>
                {r.lines.map((l) => (
                  <p key={l.variantId ?? l.itemId}>
                    {l.name} · {l.qty} {l.unit} × {amt(l.cost)}
                  </p>
                ))}
                {r.kind === "purchase" && <p>စုစုပေါင်း {amt(r.amount)}</p>}
                <p>
                  {r.kind === "purchase" ? "ဝယ်စဉ်ပေးငွေ" : "ထပ်ဆပ်ငွေ"} · {methodLabels[r.method]} · {amt(r.paid)}
                </p>
                <p>{r.note}</p>
                {r.kind === "purchase" &&
                  (balance(r) > 0 ? (
                    <>
                      {alert(r.dueOn ?? undefined)}
                      <details>
                        <summary className="cursor-pointer py-3 font-semibold text-pink-700">
                          ပေးရန်ကျန် {amt(balance(r))} · ငွေဆပ်မယ်
                        </summary>
                        {form({ kind: "settlement", invoiceId: r.id, left: balance(r) }, r.id + balance(r))}
                      </details>
                    </>
                  ) : (
                    <p className="text-emerald-700">အပြည့်ပေးပြီး</p>
                  ))}
              </article>
            ))}
          </section>
        </div>
      );
    }
  } else if (section === "expenses") {
    const records = await db
      .select()
      .from(entry)
      .where(and(filter, eq(entry.kind, "expense")))
      .orderBy(desc(entry.createdAt));
    content = (
      <div className={grid}>
        <section className={card}>
          <h2 className={title}>အသုံးစရိတ် မှတ်မယ်</h2>
          {form({ kind: "expense" })}
        </section>
        <section className={card}>
          <DateRangePicker value={range} />
          <h2 className="mt-5 text-lg">စုစုပေါင်း · {amt(records.reduce((n, r) => n + r.amount, 0))}</h2>
          {!records.length && empty}
          {records.map((r) => (
            <article className={row} key={r.id}>
              <div className="flex flex-wrap justify-between gap-2">
                <strong>{r.category}</strong>
                <strong>{amt(r.amount)}</strong>
              </div>
              <p>{r.note}</p>
              <p className="text-sm text-ink-dim">
                {date(r.createdAt)} · {methodLabels[r.method]} · {r.by}
              </p>
            </article>
          ))}
        </section>
      </div>
    );
  } else if (section === "returns") {
    const q = typeof query.receipt === "string" ? query.receipt.trim().replace(/^#/, "") : "";
    const [bill] = q
      ? await db
          .select()
          .from(sale)
          .where(
            and(eq(sale.shopId, shopId), or(eq(sale.id, q), /^\d{1,9}$/.test(q) ? eq(sale.receiptNo, Number(q)) : undefined))
          )
          .limit(1)
      : [];
    const lines = bill ? await billLines(db, shopId, bill.id) : [];
    const history = await db
      .select()
      .from(entry)
      .where(and(eq(entry.shopId, shopId), eq(entry.kind, "refund"), bill ? eq(entry.saleId, bill.id) : undefined))
      .orderBy(desc(entry.createdAt))
      .limit(100);
    content = (
      <div className={grid}>
        <section className={card}>
          <form className="mb-4 flex items-end gap-2">
            <label className="min-w-0 flex-1">
              ဘောင်ချာအမှတ်
              <input
                name="receipt"
                className="mt-2 min-h-12 w-full rounded-xl border border-black/10 px-3 text-base"
                defaultValue={q}
                placeholder="#123"
                required
              />
            </label>
            <button className={link}>ရှာမယ်</button>
          </form>
          {q && !bill && <p>ဘောင်ချာ မတွေ့ပါ။</p>}
          {bill && (
            <>
              <p className={title}>
                #{bill.receiptNo ?? bill.id} · {amt(bill.total)}
              </p>
              <p>{date(bill.createdAt)}</p>
              {bill.due > 0 ? (
                <p className="text-red-700">အကြွေး {amt(bill.due)} အရင်ရှင်းပါ။</p>
              ) : (
                form(
                  {
                    kind: "refund",
                    bill: {
                      id: bill.id,
                      discount: bill.discount,
                      lines: lines.map(({ id, qty, name, unitName, price, previous, itemId }) => ({
                        id,
                        qty,
                        name,
                        unitName,
                        price,
                        previous,
                        itemId,
                      })),
                    },
                    choices: await products(shopId),
                  },
                  bill.id + ":" + lines.map((l) => l.previous).join(",")
                )
              )}
            </>
          )}
        </section>
        <section className={card}>
          <h2 className={title}>{bill ? "ဤဘောင်ချာ၏ မှတ်တမ်း" : "နောက်ဆုံး ပြန်အပ်မှုများ"}</h2>
          {bill && (
            <Link className={link} href="/app/returns">
              အားလုံးကြည့်မယ်
            </Link>
          )}
          {!history.length && empty}
          {history.map((r) => (
            <article className={row} key={r.id}>
              <strong>
                #{r.reference} · {r.lines.map((l) => l.name + " × " + l.qty).join(" → ")}
              </strong>
              <p>
                {r.amount < 0 ? "ထပ်လက်ခံငွေ" : "ပြန်အမ်းငွေ"} {amt(Math.abs(r.amount))} · {methodLabels[r.method]}
              </p>
              <p>{r.note}</p>
              <p className="text-sm text-ink-dim">
                {r.by} · {date(r.createdAt)}
              </p>
            </article>
          ))}
        </section>
      </div>
    );
  } else {
    const [current] = await db
      .select()
      .from(shift)
      .where(and(eq(shift.shopId, shopId), isNull(shift.closedAt)));
    const history = await db
      .select()
      .from(shift)
      .where(and(eq(shift.shopId, shopId), actor.kind === "owner" ? undefined : eq(shift.actorId, actor.id)))
      .orderBy(desc(shift.createdAt))
      .limit(60);
    const totals = current ? await cashTotals(db, shopId, current.createdAt) : null;
    const target = totals ? expected(current.opening, totals) : 0;
    content = (
      <div className={grid}>
        <section className={card}>
          <h2 className={title}>{current ? "ငွေစာရင်း ဖွင့်ထားသည်" : "ငွေစာရင်း ဖွင့်မယ်"}</h2>
          <p className="mb-4 text-sm text-ink-dim">
            ဆိုင်တစ်ဆိုင်လုံးအတွက် ငွေသေတ္တာတစ်လုံး။ နိုင်ငံခြားငွေကို ဆိုင်သုံးငွေဖြင့် တွက်ထားပြီး Tip မပါပါ။
          </p>
          {current && totals ? (
            <>
              <p>
                {current.by} · {date(current.createdAt)}
              </p>
              {actor.kind === "owner" || actor.id === current.actorId ? (
                <>
                  <dl className="my-4 space-y-2 rounded-2xl bg-pink-50 p-4">
                    {Object.entries({
                      အဖွင့်ငွေ: current.opening,
                      ငွေသားအရောင်း: totals.sales,
                      အကြွေးရငွေ: totals.repay,
                      "ပြန်အပ် / လဲလှယ်": totals.refunds,
                      "အဝယ်နှင့် အကြွေးဆပ်": totals.purchases,
                      အသုံးစရိတ်: totals.expenses,
                      ရှိရမည့်ငွေ: target,
                    }).map(([label, n]) => (
                      <div key={label} className="flex flex-wrap justify-between gap-2 last:font-bold">
                        <dt>{label}</dt>
                        <dd>{amt(n)}</dd>
                      </div>
                    ))}
                  </dl>
                  {form({ kind: "close", shiftId: current.id, expected: target }, current.id)}
                </>
              ) : (
                <p>ဖွင့်ထားသူ သို့မဟုတ် ဆိုင်ရှင်သာ ပိတ်နိုင်သည်။</p>
              )}
            </>
          ) : (
            form({ kind: "open" })
          )}
          <RefreshDrawer />
        </section>
        <section className={card}>
          <h2 className={title}>ငွေစာရင်း ပိတ်မှတ်တမ်း</h2>
          {!history.some((h) => h.closedAt) && empty}
          {history.map((h) => {
            if (!h.closedAt || !h.totals || h.counted === null) return null;
            const value = expected(h.opening, h.totals);
            return (
              <article key={h.id} className={row}>
                <strong>
                  {h.by} · {date(h.createdAt)}
                </strong>
                <p>
                  ပိတ်သူ {h.closedBy} · {date(h.closedAt)}
                </p>
                <p>
                  အဖွင့် {amt(h.opening)} · ရှိရမည် {amt(value)}
                </p>
                <p>လက်တွေ့ {amt(h.counted)}</p>
                <strong className={value === h.counted ? "text-emerald-700" : "text-red-700"}>
                  {value === h.counted
                    ? "စာရင်းကိုက်သည်"
                    : (h.counted < value ? "လိုငွေ " : "ပိုငွေ ") + amt(Math.abs(h.counted - value))}
                </strong>
                <p>{h.note}</p>
              </article>
            );
          })}
        </section>
      </div>
    );
  }
  return (
    <div className="min-w-0 space-y-5 text-[15px] leading-loose [overflow-wrap:anywhere]">
      <h1 className="text-2xl font-bold">{sections[section]}</h1>
      {content}
    </div>
  );
}
