import Link from "next/link";
import { and, desc, eq, gte, isNotNull, isNull, lt } from "drizzle-orm";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import type { Money } from "@/lib/currency";
import { addDays, startOf, TZ, type DateRange } from "@/lib/date-range";
import { db } from "@/lib/db";
import { shift, type DrawerTotals } from "@/lib/db/schema";
import { expected } from "@/lib/operations";
import { cashTotals } from "@/lib/operations-store";
import type { Actor } from "@/lib/session";
import { EntryForm, RefreshDrawer } from "./forms";

const card = "min-w-0 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/[.06] sm:p-6";
const date = (d: Date) => d.toLocaleString("en-GB", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" });
const nav = "inline-flex min-h-11 items-center rounded-full bg-pink-50 px-4 font-semibold text-pink-700";
function Breakdown({ opening, totals, m }: { opening: number; totals: DrawerTotals; m: Money }) {
  const rows: [string, number][] = [
    ["အဖွင့်ငွေ", opening],
    ["ငွေသားအရောင်း", totals.sales],
    ["အကြွေးရငွေ", totals.repay],
    ["ပြန်အပ် / လဲလှယ်", totals.refunds],
    ["အဝယ်နှင့် အကြွေးဆပ်", totals.purchases],
    ["အသုံးစရိတ်", totals.expenses],
  ];
  return (
    <dl className="divide-y divide-black/[.06] text-sm leading-loose">
      {rows.map(([label, n], i) => (
        <div key={label} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
          <dt className="text-ink-dim">{label}</dt>
          <dd className={`num font-semibold ${!i || !n ? "" : n > 0 ? "text-emerald-700" : "text-pink-700"}`}>
            {i > 0 && n > 0 ? "+" : ""}
            {m.amt(n)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

type Props = { shopId: string; actor: Actor; money: Money; range: DateRange; page?: string | string[] };
export async function Shifts({ shopId, actor, money: m, range, page }: Props) {
  const index = typeof page === "string" && /^[1-9]\d{0,4}$/.test(page) ? Number(page) : 1;
  const period = range.preset === "custom" ? `from=${range.from}&to=${range.to}` : "range=" + range.preset;
  const href = (n: number) => `/app/shifts?${period}&page=${n}#history`;
  const closed = and(
    eq(shift.shopId, shopId),
    isNotNull(shift.closedAt),
    actor.kind === "owner" ? undefined : eq(shift.actorId, actor.id),
  );
  const [[current], [last], history] = await Promise.all([
    db
      .select()
      .from(shift)
      .where(and(eq(shift.shopId, shopId), isNull(shift.closedAt)))
      .limit(1),
    db
      .select({ counted: shift.counted, at: shift.closedAt, by: shift.closedBy })
      .from(shift)
      .where(closed)
      .orderBy(desc(shift.closedAt))
      .limit(1),
    db
      .select()
      .from(shift)
      .where(and(closed, gte(shift.closedAt, startOf(range.from)), lt(shift.closedAt, startOf(addDays(range.to, 1)))))
      .orderBy(desc(shift.closedAt), desc(shift.id))
      .limit(11)
      .offset((index - 1) * 10),
  ]);
  const allowed = !current || actor.kind === "owner" || current.actorId === actor.id;
  const totals = current && allowed ? await cashTotals(db, shopId, current.createdAt) : null;
  const target = totals ? expected(current.opening, totals) : 0;
  return (
    <>
      <div className="grid min-w-0 items-start gap-5 md:grid-cols-2 xl:grid-cols-[1.15fr_1fr]">
        <section className="min-w-0 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/[.06]">
          <div className="relative isolate overflow-hidden bg-gradient-to-br from-[#691434] via-[#381329] to-[#170f18] p-5 text-white sm:p-6">
            <div
              aria-hidden
              className="absolute -right-20 -top-24 -z-10 size-64 rounded-full border-[32px] border-white/5 ring-[32px] ring-white/5"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold leading-loose">
                <span className={`size-2 rounded-full ${current ? "bg-emerald-300" : "bg-amber-300"}`} />
                {current ? "စာရင်းဖွင့်ထားသည်" : "စာရင်းပိတ်ထားသည်"}
              </span>
              <Icon3D name={current ? "money-bag" : "locked"} size={48} />
            </div>
            {current ? (
              <div className="mt-4">
                {allowed && (
                  <>
                    <h2 className="text-sm leading-loose text-white/80">ငွေသေတ္တာထဲ ရှိရမည့်ငွေ</h2>
                    <p className="num my-1 text-3xl font-bold leading-relaxed xl:text-4xl">
                      {m.fmt(target)} <span className="text-base font-medium text-white/80">{m.unit}</span>
                    </p>
                  </>
                )}
                <p className="text-sm leading-loose text-white/80">
                  ဖွင့်သူ {current.by} · {date(current.createdAt)}
                </p>
              </div>
            ) : (
              <>
                <h2 className="mt-4 text-xl font-bold leading-loose">အရောင်းမစခင် အဖွင့်ငွေ ထည့်ပါ</h2>
                <p className="mt-1 text-sm leading-loose text-white/80">ငွေသေတ္တာထဲက အမ်းငွေကို ရေတွက်ပြီး စာရင်းဖွင့်ပါ။</p>
                {last?.at && last.counted !== null && (
                  <div className="mt-5 rounded-2xl bg-white/10 p-4 text-sm leading-loose">
                    <p className="text-white/80">{actor.kind === "owner" ? "နောက်ဆုံး ပိတ်ငွေ" : "မိမိဖွင့်ခဲ့သော နောက်ဆုံးစာရင်း၏ ပိတ်ငွေ"}</p>
                    <strong className="num text-xl leading-loose">{m.amt(last.counted)}</strong>
                    <p className="text-white/80">
                      {last.by} · {date(last.at)}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
          <div className="p-4 sm:p-6">
            {totals && (
              <>
                <h3 className="mb-2 font-bold">ငွေသား အဝင် / အထွက်</h3>
                <Breakdown opening={current.opening} totals={totals} m={m} />
              </>
            )}
            <p className={`text-sm leading-loose text-ink-dim ${totals ? "mt-2 border-t border-black/[.06] pt-3" : ""}`}>
              ဆိုင်တစ်ဆိုင်လုံးအတွက် ငွေသေတ္တာတစ်လုံး သုံးပါတယ်။ နိုင်ငံခြားငွေကို ဆိုင်သုံးငွေနဲ့ တွက်ပြီး Tip မထည့်ပါ။
            </p>
          </div>
        </section>
        <section className={card}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold leading-loose">
              <Icon3D name={current ? "clipboard" : "store"} size={30} />
              {current ? "ငွေစာရင်း ပိတ်မယ်" : "ငွေစာရင်း ဖွင့်မယ်"}
            </h2>
            <RefreshDrawer />
          </div>
          {allowed ? (
            <EntryForm
              key={shopId + (current?.id ?? "open")}
              shopId={shopId}
              methods={["cash"]}
              spec={current ? { kind: "close", shiftId: current.id, expected: target } : { kind: "open" }}
            />
          ) : (
            <p className="rounded-2xl bg-amber-50 p-4 text-amber-800">ဖွင့်ထားသူ သို့မဟုတ် ဆိုင်ရှင်သာ စာရင်းပိတ်နိုင်ပါတယ်။</p>
          )}
        </section>
      </div>
      <section id="history" className={card + " scroll-mt-24"}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 [&_[role=tablist]]:max-sm:w-full [&_[role=tab]]:max-sm:flex-1 [&_[role=tab]]:max-sm:justify-center [&_[role=tab]]:max-sm:px-1">
          <h2 className="flex items-center gap-2 text-lg font-bold leading-loose">
            <Icon3D name="receipt" size={30} />
            ငွေစာရင်း ပိတ်မှတ်တမ်း
          </h2>
          <DateRangePicker value={range} />
        </div>
        {!history.length && (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-[#f6f4f5] px-4 py-8 text-center text-sm text-ink-dim">
            <Icon3D name="memo" size={40} />
            ဒီကာလအတွင်း ပိတ်ထားတဲ့စာရင်း မရှိသေးပါ။
          </div>
        )}
        {history.slice(0, 10).map((h) => {
          if (!h.closedAt || !h.totals || h.counted === null) return null;
          const value = expected(h.opening, h.totals),
            diff = h.counted - value;
          return (
            <details key={h.id} className="group border-t border-black/[.06] text-sm leading-loose">
              <summary className="grid cursor-pointer list-none items-center gap-3 py-4 md:grid-cols-[1fr_1fr_auto] [&::-webkit-details-marker]:hidden">
                <div>
                  <strong>{h.closedBy}</strong>
                  <p className="text-ink-dim">{date(h.closedAt)}</p>
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1">
                  <div>
                    <p className="text-ink-dim">ရှိရမည့်ငွေ</p>
                    <strong className="num">{m.amt(value)}</strong>
                  </div>
                  <div>
                    <p className="text-ink-dim">လက်တွေ့ရှိငွေ</p>
                    <strong className="num">{m.amt(h.counted)}</strong>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`rounded-xl px-3 py-1 font-semibold ${diff === 0 ? "bg-emerald-50 text-emerald-700" : diff < 0 ? "bg-pink-50 text-pink-700" : "bg-amber-50 text-amber-800"}`}
                  >
                    {diff === 0 ? "စာရင်းကိုက်သည်" : (diff < 0 ? "လိုငွေ " : "ပိုငွေ ") + m.amt(Math.abs(diff))}
                  </span>
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    className="size-5 shrink-0 text-ink-dim group-open:rotate-180"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </div>
              </summary>
              <div className="mb-4 grid items-start gap-4 rounded-2xl bg-[#f6f4f5] p-4 md:grid-cols-2 md:gap-8">
                <div className="space-y-2">
                  <p>
                    ဖွင့်သူ {h.by} · {date(h.createdAt)}
                  </p>
                  <p>
                    ပိတ်သူ {h.closedBy} · {date(h.closedAt)}
                  </p>
                  {h.note && <p className="whitespace-pre-wrap text-ink-dim">မှတ်ချက် · {h.note}</p>}
                </div>
                <Breakdown opening={h.opening} totals={h.totals} m={m} />
              </div>
            </details>
          );
        })}
        {(index > 1 || history.length > 10) && (
          <div className="mt-4 flex items-center justify-between text-sm">
            {index > 1 ? (
              <Link className={nav} href={href(index - 1)}>
                ← ရှေ့သို့
              </Link>
            ) : (
              <span />
            )}
            စာမျက်နှာ {index}
            {history.length > 10 ? (
              <Link className={nav} href={href(index + 1)}>
                နောက်သို့ →
              </Link>
            ) : (
              <span />
            )}
          </div>
        )}
      </section>
    </>
  );
}
