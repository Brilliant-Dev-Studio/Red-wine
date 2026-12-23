import { products } from "./products";
import { Returns } from "./returns";
import Link from "next/link";
import { and, eq, desc, asc, gte, lt, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { supplier, entry } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";
import { shopSettings, shopMoney } from "@/lib/shop-settings";
import { startOf, addDays, todayYmd, parseRange, TZ } from "@/lib/date-range";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { sections, methodLabels, type Section, type FormSpec } from "@/lib/operations";
import { Shifts } from "./shifts";
import { EntryForm } from "./forms";

import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Ledger, NewRecord } from "./ledger";
import { categories } from "@/lib/operations";
import { MethodMark, methodLabel } from "@/app/_components/payment-method";
import type { PaymentMethod } from "@/lib/db/schema";

const grid =
  "grid min-w-0 grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]";
const line = "flex flex-wrap items-center justify-between gap-x-3 gap-y-1";
const badge = "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold leading-loose ";
const ok = badge + "bg-emerald-50 text-emerald-700";
const owing = badge + "bg-amber-50 text-amber-800";
type Metric = [Icon3DName, string, string, string];
function Summary({ items }: { items: [Metric, Metric, Metric] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-[1.3fr_1fr_1fr] xl:gap-5">
      {items.map(([icon, label, value, hint], i) => (
        <section
          key={label}
          className={`relative isolate min-w-0 overflow-hidden rounded-3xl p-4 sm:p-5 xl:p-6 ${i === 0 ? "col-span-2 bg-gradient-to-br from-[#691434] via-[#381329] to-[#170f18] text-white md:col-span-1" : "bg-white shadow-sm ring-1 ring-black/[.06]"}`}
        >
          {!i && (
            <div
              aria-hidden
              className="absolute -right-20 -top-28 -z-10 size-64 rounded-full border-[32px] border-white/5 ring-[32px] ring-white/5"
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-1">
            <h2 className={`text-sm font-semibold leading-loose ${i ? "text-ink-dim" : "text-white/80"}`}>{label}</h2>
            <Icon3D name={icon} size={i ? 34 : 46} className={i ? "hidden sm:block" : ""} />
          </div>
          <p className={`num my-1 font-bold leading-relaxed ${i ? "text-xl xl:text-2xl" : "text-2xl xl:text-3xl"}`}>{value}</p>
          <p className={`text-sm leading-loose ${i ? "text-ink-dim" : "text-white/80"}`}>{hint}</p>
        </section>
      ))}
    </div>
  );
}
function Payment({ method }: { method: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <MethodMark id={method as PaymentMethod} size={21} />
      {methodLabel(method)}
    </span>
  );
}
const link =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-pink-50 px-4 text-sm font-semibold text-pink-700 hover:bg-pink-100";
const date = (d: Date) => d.toLocaleString("en-GB", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" });
const ref = (v: { id: string; reference: string }) => v.reference || v.id.slice(0, 8);

type Query = Record<string, string | string[] | undefined>;
export async function Operations({ section, query }: { section: Section; query: Query }) {
  const { shop, actor } = await requireShop(
    section === "returns" ? { perm: "refund" } : section === "shifts" ? {} : { need: "owner" },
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
    lt(entry.createdAt, startOf(addDays(range.to, 1))),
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
    const purchases = details.filter((r) => r.kind === "purchase");
    const total = purchases.reduce((n, r) => n + r.amount, 0);
    const left = purchases.reduce((n, r) => n + balance(r), 0);
    const late = purchases.filter((r) => r.dueOn && r.dueOn < today && balance(r) > 0);
    const overdue = late.reduce((n, r) => n + balance(r), 0);
    if (section === "suppliers") {
      const unpaid = [...balances.values()].filter((n) => n > 0).length;
      content = (
        <>
          <Summary
            items={[
              ["money-bag", "ပေးရန်ကျန်", amt(left), "ကုန်ပေးသွင်းသူ " + unpaid + " ဦးကို ပေးရန်"],
              ["people", "ကုန်ပေးသွင်းသူ", vendors.length + " ဦး", "လက်ကျန်မရှိသူ " + (vendors.length - unpaid) + " ဦး"],
              ["alarm", "ရက်ကျော်ငွေ", amt(overdue), "ဘောင်ချာ " + late.length + " စောင်"],
            ]}
          />
          <div className={grid}>
            <NewRecord icon="truck" title="ကုန်ပေးသွင်းသူ အသစ်">
              {form({ kind: "supplier" })}
            </NewRecord>
            <Ledger
              icon="people"
              title="ကုန်ပေးသွင်းသူ စာရင်း"
              placeholder="အမည်၊ ဖုန်း၊ လိပ်စာ ရှာရန်"
              filters={["ပေးရန်ကျန်", "ရက်ကျော်", "ရှင်းပြီး"]}
              amountLabel="ပေးရန်ကျန်"
              rows={vendors.map((v) => {
                const amount = balances.get(v.id) ?? 0;
                const day = due.get(v.id);
                return {
                  id: v.id,
                  amount,
                  search: [v.name, v.phone, v.address].join(" "),
                  tags: [amount ? "ပေးရန်ကျန်" : "ရှင်းပြီး", day && day < today ? "ရက်ကျော်" : ""],
                  body: (
                    <>
                      <div className={line}>
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pink-50 font-bold text-pink-700"
                            aria-hidden
                          >
                            {Array.from(v.name)[0]}
                          </span>
                          <div>
                            <strong className="text-base leading-loose">{v.name}</strong>
                            {v.phone && <p className="num text-ink-dim">{v.phone}</p>}
                          </div>
                        </div>
                        <span className={amount ? owing : ok}>{amount ? amt(amount) : "ပေးရန်မရှိ"}</span>
                      </div>
                      {v.address && <p className="text-ink-dim">{v.address}</p>}
                      {alert(day)}
                      <Link className={link} href={"/app/purchases?vendor=" + v.id}>
                        အဝယ်နှင့် ငွေပေးမှတ်တမ်း →
                      </Link>
                      <details>
                        <summary className="min-h-11 cursor-pointer py-2 font-semibold text-ink-dim">အချက်အလက် ပြင်မယ်</summary>
                        {form(
                          { kind: "supplier", vendor: { id: v.id, name: v.name, phone: v.phone, address: v.address } },
                          v.id,
                        )}
                      </details>
                    </>
                  ),
                };
              })}
            />
          </div>
        </>
      );
    } else {
      const choices = await products(shopId);
      const pending = purchases.filter((r) => balance(r) > 0).length;
      content = (
        <>
          {selected && (
            <div className={line}>
              <h2 className="text-xl font-bold leading-loose">{selected.name}</h2>
              <Link className={link} href="/app/purchases">
                အားလုံးကြည့်မယ်
              </Link>
            </div>
          )}
          <Summary
            items={[
              ["package", "အဝယ် စုစုပေါင်း", amt(total), "ဘောင်ချာ " + purchases.length + " စောင်"],
              ["check", "ပေးချေပြီး", amt(total - left), "အပြည့်ရှင်းပြီး " + (purchases.length - pending) + " စောင်"],
              ["hourglass", "ပေးရန်ကျန်", amt(left), "ရက်ကျော် " + late.length + " စောင်"],
            ]}
          />
          <div className={grid}>
            <NewRecord title="အဝယ်ဘောင်ချာ အသစ်" icon="receipt">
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
                  selected?.id,
                )
              )}
            </NewRecord>
            <Ledger
              key={selected?.id ?? "all"}
              title="အဝယ်နှင့် ငွေပေးမှတ်တမ်း"
              icon="clipboard"
              placeholder="ဘောင်ချာ၊ ကုန်ပေးသူ၊ ပစ္စည်း ရှာရန်"
              extra={
                <Link className={link} href="/app/suppliers">
                  ကုန်ပေးသွင်းသူများ →
                </Link>
              }
              amountLabel="ပေးရန်ကျန်"
              filters={["ပေးရန်ကျန်", "ရက်ကျော်", "ရှင်းပြီး", "ငွေဆပ်မှု"]}
              rows={details.map((r) => {
                const isBuy = r.kind === "purchase";
                const amount = isBuy ? balance(r) : 0;
                const no = r.reference || r.invoiceId?.slice(0, 8) || ref(r);
                const name = names.get(r.supplierId ?? "");
                return {
                  id: r.id,
                  amount,
                  search: [name, "#" + no, r.note, r.by, methodLabels[r.method], ...r.lines.map((l) => l.name)].join(" "),
                  tags: [
                    !isBuy ? "ငွေဆပ်မှု" : amount ? "ပေးရန်ကျန်" : "ရှင်းပြီး",
                    amount && r.dueOn && r.dueOn < today ? "ရက်ကျော်" : "",
                  ],
                  body: (
                    <>
                      <div className={line}>
                        <strong className="text-base leading-loose">
                          {name} · <span className="text-pink-700">#{no}</span>
                        </strong>
                        <span className={!isBuy ? badge + "bg-pink-50 text-pink-700" : amount ? owing : ok}>
                          {!isBuy ? "ငွေဆပ်မှု" : amount ? "ပေးရန်ကျန်" : "အပြည့်ပေးပြီး"}
                        </span>
                      </div>
                      <p className="text-ink-dim">
                        {date(r.createdAt)} · {r.by}
                      </p>
                      {isBuy && (
                        <div className="space-y-1 rounded-2xl bg-[#f6f4f5] p-3">
                          {r.lines.map((l) => (
                            <div className={line} key={l.variantId ?? l.itemId}>
                              <span>
                                {l.name} × {l.qty} {l.unit}
                              </span>
                              <span className="num text-ink-dim">
                                {amt(l.cost)} / {l.unit}
                              </span>
                            </div>
                          ))}
                          <div className={line + " border-t border-black/[.06] pt-2 font-bold"}>
                            စုစုပေါင်း <span className="num">{amt(r.amount)}</span>
                          </div>
                        </div>
                      )}
                      <div className={line}>
                        <Payment method={r.method} />
                        <span>
                          {isBuy ? "ဝယ်စဉ်ပေးငွေ" : "ထပ်ဆပ်ငွေ"} · <strong>{amt(r.paid)}</strong>
                        </span>
                      </div>
                      {r.note && <p className="text-ink-dim">{r.note}</p>}
                      {amount > 0 && (
                        <>
                          {alert(r.dueOn ?? undefined)}
                          <details className="rounded-2xl bg-pink-50 px-3 open:pb-4">
                            <summary className="min-h-12 cursor-pointer py-3 font-semibold text-pink-700">
                              ပေးရန်ကျန် {amt(amount)} · ငွေဆပ်မယ်
                            </summary>
                            {form({ kind: "settlement", invoiceId: r.id, left: amount }, r.id + amount)}
                          </details>
                        </>
                      )}
                    </>
                  ),
                };
              })}
            />
          </div>
        </>
      );
    }
  } else if (section === "expenses") {
    const records = await db
      .select()
      .from(entry)
      .where(and(filter, eq(entry.kind, "expense")))
      .orderBy(desc(entry.createdAt));
    const total = records.reduce((n, r) => n + r.amount, 0);
    const cash = records.reduce((n, r) => n + (r.method === "cash" ? r.amount : 0), 0);
    const groups = categories
      .map((name) => ({ name, amount: records.reduce((sum, r) => sum + (r.category === name ? r.amount : 0), 0) }))
      .filter((g) => g.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    content = (
      <>
        <div className="[&_[role=tablist]]:max-sm:w-full [&_[role=tab]]:max-sm:flex-1 [&_[role=tab]]:max-sm:justify-center [&_[role=tab]]:max-sm:px-1">
          <DateRangePicker value={range} />
        </div>
        <Summary
          items={[
            ["receipt", "အသုံးစရိတ် စုစုပေါင်း", amt(total), "မှတ်တမ်း " + records.length + " ခု"],
            ["money-bag", "ငွေသား", amt(cash), "ငွေသေတ္တာမှ ထုတ်ငွေ"],
            ["credit-card", "ငွေလွှဲ", amt(total - cash), "ဘဏ်နှင့် Wallet"],
          ]}
        />
        <div className={grid}>
          <NewRecord icon="memo" title="အသုံးစရိတ် မှတ်မယ်">
            {form({ kind: "expense" })}
          </NewRecord>
          <div className="min-w-0 space-y-5">
            {groups.length > 0 && (
              <section className="rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5">
                <h2 className="mb-3 flex items-center gap-2 text-lg font-bold leading-loose">
                  <Icon3D name="pie" size={30} />
                  အမျိုးအစားအလိုက် ကုန်ကျငွေ
                </h2>
                <dl className="divide-y divide-black/[.06] text-sm leading-loose">
                  {groups.map((g) => (
                    <div key={g.name} className={line + " py-2"}>
                      <dt>{g.name}</dt>
                      <dd className="num font-semibold">
                        <span className="mr-2 rounded-lg bg-pink-50 px-2 py-1 text-xs text-pink-700">
                          {Math.round((100 * g.amount) / total)}%
                        </span>
                        {amt(g.amount)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            <Ledger
              title="အသုံးစရိတ် မှတ်တမ်း"
              icon="clipboard"
              placeholder="မှတ်ချက်၊ အမည်၊ ငွေပေးနည်း ရှာရန်"
              amountLabel="စုစုပေါင်း"
              filters={groups.map((g) => g.name)}
              rows={records.map((r) => ({
                id: r.id,
                amount: r.amount,
                tags: [r.category ?? ""],
                search: [r.category, r.note, methodLabels[r.method], r.by].join(" "),
                body: (
                  <>
                    <div className={line}>
                      <strong>{r.category}</strong>
                      <strong className="num text-base leading-loose text-pink-700">{amt(r.amount)}</strong>
                    </div>
                    {r.note && <p>{r.note}</p>}
                    <div className={line + " text-ink-dim"}>
                      <Payment method={r.method} />
                      <span>
                        {date(r.createdAt)} · {r.by}
                      </span>
                    </div>
                  </>
                ),
              }))}
            />
          </div>
        </div>
      </>
    );
  } else if (section === "returns") {
    content = <Returns shopId={shopId} methods={methods} currency={shopMoney(shop).code} query={query} range={range} />;
  } else {
    content = <Shifts shopId={shopId} actor={actor} money={shopMoney(shop)} range={range} page={query.page} />;
  }
  return (
    <div className="min-w-0 space-y-5 text-[15px] leading-loose [overflow-wrap:anywhere]">
      <h1 className="text-2xl font-bold">{sections[section]}</h1>
      {content}
    </div>
  );
}
