"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { MoneyText, useMoney } from "@/app/_components/money";
import { MethodMark, METHODS } from "@/app/_components/payment-method";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Pagination } from "@/app/_components/ui/pagination";
import { Spinner } from "@/app/_components/ui/spinner";
import { usePaged } from "@/app/_components/ui/use-paged";
import type { Debtor } from "@/lib/credit-data";
import type { PaymentMethod } from "@/lib/db/schema";
import { ago, Avatar, PHONE_ICON, Svg } from "../customers/bits";
import { repay } from "./actions";

const PAGE = 25;
const OLD = 30;
type Filter = "all" | "old";
type Sort = "amount" | "oldest" | "name";

const receipt = (n: number | null) => (n ? `#${String(n).padStart(5, "0")}` : "ပြေစာ");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "short", year: "numeric" });

export function CreditView({ debtors, openFor, bill }: { debtors: Debtor[]; openFor: string | null; bill?: string | null }) {
  const m = useMoney();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("amount");
  const [paying, setPaying] = useState<Debtor | null>(() => debtors.find((d) => d.id === openFor) ?? null);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const digits = needle.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/\D/g, "");
    const list = debtors.filter(
      (d) => (filter === "all" || d.days >= OLD) && (!needle || d.name.toLowerCase().includes(needle) || (digits.length >= 3 && (d.phone ?? "").includes(digits))),
    );
    const by: Record<Sort, (a: Debtor, b: Debtor) => number> = {
      amount: (a, b) => b.due - a.due,
      oldest: (a, b) => b.days - a.days,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return [...list].sort(by[sort]);
  }, [debtors, q, filter, sort]);
  const paged = usePaged(shown, PAGE, `${q}|${filter}|${sort}`);
  const oldCount = debtors.filter((d) => d.days >= OLD).length;

  if (!debtors.length)
    return (
      <div className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
        <Icon3D name="check" size={56} />
        <h2 className="mt-3 text-[18px]">အကြွေး မရှိပါ</h2>
        <p className="mt-1 max-w-sm text-[14px] leading-[1.6] text-ink-dim">ငွေရှင်းတဲ့အခါ &ldquo;အကြွေး&rdquo; နဲ့ ရောင်းရင် ဒီမှာ ပေါ်လာပါမယ်။</p>
      </div>
    );

  return (
    <div className="space-y-4">
      {/* toolbar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">ဖောက်သည် ရှာမယ်</span>
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-dim/60" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="နာမည်၊ ဖုန်း…"
            autoComplete="off"
            enterKeyHint="search"
            className="h-12 w-full rounded-2xl bg-white pl-11 pr-4 text-[16px] outline-none ring-1 ring-black/[.08] placeholder:text-ink-dim/60 focus:ring-2 focus:ring-pink-400"
          />
        </label>
        <div className="flex gap-2">
          <div role="tablist" aria-label="စစ်ရန်" className="grid flex-1 grid-cols-2 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.07] lg:flex-none">
            {(
              [
                ["all", "အားလုံး", debtors.length],
                ["old", `${OLD} ရက်ကျော်`, oldCount],
              ] as const
            ).map(([id, label, n]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className="flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-[13.5px] font-semibold text-ink-dim transition-colors aria-selected:bg-[#141012] aria-selected:text-white"
              >
                {label}
                <span className="num text-[11.5px] opacity-70">{n}</span>
              </button>
            ))}
          </div>
          <label className="relative shrink-0">
            <span className="sr-only">စီရန်</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="h-12 appearance-none rounded-2xl bg-white pl-3.5 pr-9 text-[16px] font-semibold outline-none ring-1 ring-black/[.08] focus:ring-2 focus:ring-pink-400 sm:text-[15px]"
            >
              <option value="amount">များတာ အရင်</option>
              <option value="oldest">ကြာတာ အရင်</option>
              <option value="name">နာမည်</option>
            </select>
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </label>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-3xl bg-white p-8 text-center text-[14.5px] text-ink-dim ring-1 ring-black/[.06]">ကိုက်တဲ့ ဖောက်သည် မရှိပါ။</p>
      ) : (
        <>
          {/* phone */}
          <ul className="space-y-2.5 md:hidden">
            {paged.items.map((d) => (
              <li key={d.id} className="rounded-2xl bg-white p-3 ring-1 ring-black/[.06]">
                <div className="flex items-center gap-3">
                  <Avatar name={d.name} size={44} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/app/customers/${d.id}`} className="block truncate text-[15px] font-semibold leading-[1.5]">
                      {d.name}
                    </Link>
                    <p className="num truncate text-[12.5px] leading-[1.5] text-ink-dim">
                      ပြေစာ {d.bills.length} စောင် · <Age days={d.days} />
                    </p>
                  </div>
                  <p className="num shrink-0 text-[17px] font-bold text-amber-800">{m.fmt(d.due)}</p>
                </div>
                <div className="mt-2.5 flex gap-2">
                  {d.phone ? (
                    <a href={`tel:${d.phone}`} aria-label={`${d.name} ကို ဖုန်းခေါ်မယ်`} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100">
                      <Svg d={PHONE_ICON} />
                    </a>
                  ) : null}
                  <button type="button" onClick={() => setPaying(d)} className="btn-primary flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-[14.5px] font-semibold">
                    <Svg d="M3 7h18v10H3zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
                    ငွေဆပ်
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* md+ */}
          <div className="hidden rounded-3xl bg-white ring-1 ring-black/[.06] md:block">
            <table className="w-full table-fixed text-left">
              <thead className="text-[12px] font-semibold text-ink-dim">
                <tr className="border-b border-black/[.06] [&>th]:bg-[#faf8f9] [&>th]:py-3 [&>th:first-child]:rounded-tl-3xl [&>th:last-child]:rounded-tr-3xl">
                  <th scope="col" className="w-12 pl-5 pr-1 text-right">
                    #
                  </th>
                  <th scope="col" className="px-4">
                    ဖောက်သည်
                  </th>
                  <th scope="col" className="w-40 px-4">
                    အကြွေး စတာ
                  </th>
                  <th scope="col" className="hidden w-36 px-4 lg:table-cell">
                    နောက်ဆုံး ဆပ်တာ
                  </th>
                  <th scope="col" className="w-36 px-4 text-right">
                    ကျန်ငွေ
                  </th>
                  <th scope="col" className="w-[10.5rem] pl-2 pr-5">
                    <span className="sr-only">လုပ်ဆောင်ချက်</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[.05]">
                {paged.items.map((d, i) => (
                  <tr key={d.id} className="hover:bg-[#fcf8fa] [&:last-child>td:first-child]:rounded-bl-3xl [&:last-child>td:last-child]:rounded-br-3xl">
                    <td className="num py-3 pl-5 pr-1 text-right align-middle text-[12.5px] text-ink-dim">{paged.offset + i + 1}</td>
                    <td className="px-4 py-3 align-middle">
                      <div className="flex items-center gap-3">
                        <Avatar name={d.name} />
                        <div className="min-w-0">
                          <Link href={`/app/customers/${d.id}`} className="block truncate text-[14.5px] font-semibold leading-[1.5] hover:text-pink-700 hover:underline">
                            {d.name}
                          </Link>
                          <p className="num truncate text-[12px] leading-[1.5] text-ink-dim">
                            {d.phone ?? "ဖုန်း မရှိ"} · ပြေစာ {d.bills.length} စောင်
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <p className="text-[14px] font-semibold leading-[1.5]">
                        <Age days={d.days} />
                      </p>
                      <p className="num text-[12px] leading-[1.5] text-ink-dim">{day(d.oldest)}</p>
                    </td>
                    <td className="hidden px-4 py-3 align-middle text-[13.5px] leading-[1.5] lg:table-cell">{d.paidDays === null ? <span className="text-ink-dim/60">မဆပ်ရသေး</span> : ago(d.paidDays)}</td>
                    <td className="px-4 py-3 text-right align-middle">
                      <p className="num whitespace-nowrap text-[15.5px] font-bold leading-[1.5] text-amber-800">{m.fmt(d.due)}</p>
                      <p className="text-[11.5px] leading-[1.5] text-ink-dim">{m.unit}</p>
                    </td>
                    <td className="py-3 pl-2 pr-5 align-middle">
                      <div className="flex justify-end gap-1.5">
                        {d.phone ? (
                          <a href={`tel:${d.phone}`} aria-label={`${d.name} ကို ဖုန်းခေါ်မယ်`} title="ဖုန်းခေါ်မယ်" className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim hover:bg-emerald-50 hover:text-emerald-700">
                            <Svg d={PHONE_ICON} />
                          </a>
                        ) : null}
                        <button type="button" onClick={() => setPaying(d)} className="btn-primary flex h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-[14px] font-semibold">
                          ငွေဆပ်
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination page={paged.page} pages={paged.pages} total={shown.length} size={PAGE} onChange={paged.setPage} anchorId="credit-top" noun="ယောက်" />
        </>
      )}

      {paying ? <RepaySheet key={paying.id} d={paying} bill={paying.id === openFor ? bill : null} onClose={() => setPaying(null)} /> : null}
    </div>
  );
}

/** "12 ရက်" — red (with clock) once it is older than a month. */
function Age({ days }: { days: number }) {
  const old = days >= OLD;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap ${old ? "font-semibold text-red-600" : ""}`}>
      {old ? <Svg d="M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" className="h-3.5 w-3.5" /> : null}
      {days <= 0 ? "ဒီနေ့" : `${days} ရက်`}
    </span>
  );
}

/* ---------- repay sheet ---------- */

/** How much of `amount` each bill (oldest first) takes. */
function settle<T extends { due: number }>(bills: T[], amount: number) {
  const out: (T & { take: number })[] = [];
  let left = amount;
  for (const b of bills) {
    const take = Math.min(left, b.due);
    left -= take;
    out.push({ ...b, take });
  }
  return out;
}

function RepaySheet({ d, bill, onClose }: { d: Debtor; bill?: string | null; onClose: () => void }) {
  const m = useMoney();
  // A bill picked from an order page is settled first; the rest go oldest first.
  const picked = d.bills.find((b) => b.id === bill) ?? null;
  const bills = picked ? [picked, ...d.bills.filter((b) => b !== picked)] : d.bills;
  const [typed, setTyped] = useState(picked?.due ?? d.due);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ paid: number; left: number; repayId: string } | null>(null);
  const [pending, start] = useTransition();
  const amount = Math.min(typed, d.due);
  const over = typed > d.due;

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose, pending]);

  const plan = settle(bills, amount);

  const quick = [...new Set([d.due, ...m.notes.map(m.of).filter((n) => n < d.due), bills[0].due])].sort((a, b) => a - b).slice(-4);

  const submit = () => {
    if (!amount || over || pending) return;
    setError("");
    start(async () => {
      const res = await repay({ customerId: d.id, amount, method, saleId: picked?.id });
      if (res.ok) setDone({ paid: res.paid, left: res.left, repayId: res.repayId });
      else setError(res.error);
    });
  };

  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="repay-title">
      <div className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" onClick={() => !pending && onClose()} aria-hidden />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="rise-in relative flex max-h-[94svh] w-full flex-col rounded-t-[28px] bg-white sm:max-w-[500px] sm:rounded-[28px]"
      >
        <div className="flex items-center gap-3 border-b border-black/[.06] px-5 py-4">
          <Avatar name={d.name} size={48} />
          <div className="min-w-0 flex-1">
            <h2 id="repay-title" className="truncate text-[16.5px] font-bold leading-[1.5]">
              {d.name}
            </h2>
            <p className="num text-[13px] leading-[1.5] text-ink-dim">
              ကျန်ငွေ <span className="font-bold text-amber-800">{m.fmt(d.due)}</span> {m.unit} · ပြေစာ {d.bills.length} စောင်
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-dim hover:bg-[#f4f1f2]">
            <Svg d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>

        {done ? (
          <div className="grid flex-1 place-items-center px-6 py-10 text-center">
            <div>
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-500 text-white">
                <Svg d="M5 12.5l4.5 4.5L19 7.5" className="h-7 w-7" />
              </span>
              <h3 className="mt-3 text-[18px] font-bold leading-[1.5]">
                <span className="num">{m.fmt(done.paid)}</span> {m.unit} ဆပ်ပြီးပါပြီ
              </h3>
              <p className="mt-1 text-[14px] leading-[1.6] text-ink-dim">{done.left ? <span className="num">ကျန်ငွေ {m.amt(done.left)}</span> : "အကြွေး အကုန် ကျေပါပြီ"}</p>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
                <a
                  href={`/app/print/repay/${done.repayId}`}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-6 text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]"
                >
                  <Svg d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z" />
                  ပြေစာ Print
                </a>
                <button type="button" onClick={onClose} autoFocus className="btn-primary h-12 w-full rounded-2xl px-8 text-[15px] font-semibold sm:w-auto">
                  ပြီးပြီ
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {/* amount */}
              <div>
                <label htmlFor="repay-amt" className="mb-2 block text-[13px] font-semibold text-ink-dim">
                  ဆပ်တဲ့ ငွေ
                </label>
                <div className="relative">
                  <MoneyText
                    id="repay-amt"
                    value={typed}
                    onValue={setTyped}
                    blankZero
                    autoComplete="off"
                    autoFocus
                    className={`num h-14 w-full rounded-2xl pl-4 pr-14 text-[22px] font-bold outline-none ring-1 focus:ring-2 ${over ? "ring-red-400 focus:ring-red-400" : "ring-black/10 focus:ring-pink-400"}`}
                  />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-ink-dim">{m.unit}</span>
                </div>
                {over ? <p className="mt-1.5 text-[13px] text-red-600">ကျန်ငွေထက် များနေပါတယ်။</p> : null}
                <div className="mt-2 flex flex-wrap gap-2">
                  {quick.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={amount === n && !over}
                      onClick={() => setTyped(n)}
                      className="num h-11 rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 aria-pressed:bg-pink-50 aria-pressed:text-pink-800 aria-pressed:ring-2 aria-pressed:ring-pink-500"
                    >
                      {n === d.due ? `အကုန် ${m.fmt(n)}` : m.fmt(n)}
                    </button>
                  ))}
                </div>
              </div>

              {/* method */}
              <fieldset>
                <legend className="mb-2 text-[13px] font-semibold text-ink-dim">ဘယ်လို ပေးလဲ</legend>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {METHODS.map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      aria-pressed={method === x.id}
                      onClick={() => setMethod(x.id)}
                      className="flex h-[72px] flex-col items-center justify-center gap-1 rounded-2xl text-[12.5px] font-semibold ring-1 ring-black/10 aria-pressed:bg-pink-50 aria-pressed:ring-2 aria-pressed:ring-pink-500"
                    >
                      <MethodMark id={x.id} size={30} />
                      <span className="whitespace-nowrap">{x.label}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              {/* bills */}
              <div>
                <p className="mb-2 text-[13px] font-semibold text-ink-dim">{picked ? "ပြေစာ (ရွေးထားတာ အရင်၊ ပြီးရင် ဟောင်းတာ)" : "ပြေစာ (ဟောင်းတာ အရင် ကျေမယ်)"}</p>
                <ul className="divide-y divide-black/[.05] rounded-2xl ring-1 ring-black/[.07]">
                  {plan.map((b) => {
                    const full = b.take === b.due;
                    return (
                      <li key={b.id} className={`flex items-center gap-3 px-3.5 py-2.5 ${b.id === picked?.id ? "bg-pink-50/60" : ""}`}>
                        <div className="min-w-0 flex-1">
                          <Link href={`/app/orders/${b.id}`} className="num text-[14px] font-semibold leading-[1.5] hover:text-pink-700 hover:underline">
                            {receipt(b.receiptNo)}
                          </Link>
                          {b.id === picked?.id ? <span className="ml-2 whitespace-nowrap rounded-full bg-pink-100 px-2 py-0.5 text-[11px] font-semibold text-pink-800">ဒီပြေစာ</span> : null}
                          <p className="num text-[12px] leading-[1.5] text-ink-dim">
                            {day(b.at)} · စုစုပေါင်း {m.fmt(b.total)}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className={`num text-[14px] font-bold leading-[1.5] ${full ? "text-ink-dim line-through" : "text-amber-800"}`}>{m.fmt(b.due)}</p>
                          {b.take ? (
                            <p className={`inline-flex items-center gap-1 text-[11.5px] font-semibold ${full ? "text-emerald-700" : "text-sky-700"}`}>
                              {full ? <Svg d="M5 12.5l4.5 4.5L19 7.5" className="h-3 w-3" /> : null}
                              {full ? "ကျေမယ်" : <span className="num">−{m.fmt(b.take)}</span>}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {error ? (
                <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] leading-[1.6] text-red-700">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="border-t border-black/[.06] px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
              <p className="num mb-2 flex justify-between text-[13px] text-ink-dim">
                <span>ဆပ်ပြီးရင် ကျန်မယ်</span>
                <span className="font-bold text-[#141012]">{m.amt(Math.max(0, d.due - amount))}</span>
              </p>
              <button type="submit" disabled={!amount || over || pending} aria-busy={pending} className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:opacity-50">
                {pending ? <Spinner className="h-5 w-5" /> : null}
                <span className="num">{m.fmt(amount)}</span> {m.unit} ဆပ်မယ်
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
