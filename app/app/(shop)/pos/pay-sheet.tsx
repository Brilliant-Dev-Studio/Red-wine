"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { METHODS, MethodMark, methodLabel } from "@/app/_components/payment-method";
import type { PayAccount, ReceiptInfo, TillConfig } from "@/lib/shop-settings";
import { Spinner } from "@/app/_components/ui/spinner";
import type { PaymentMethod } from "@/lib/db/schema";
import { MoneyText, useMoney } from "@/app/_components/money";
import { fxLabel, fxNeed, fxValue, money, type Money } from "@/lib/currency";
import { checkout, type CheckoutResult } from "./actions";
import type { Line } from "./pos";

export type Customer = { id: string; name: string; phone: string | null };

type Extra = { key: number; label: string; amount: number; delivery?: boolean };

/** Quick cash buttons: exact, then the next round notes above the total. */
function quickCash(total: number, m: Money) {
  const out = new Set<number>([total]);
  for (const step of m.notes.map(m.of)) {
    const up = Math.ceil(total / step) * step;
    if (up > total) out.add(up);
  }
  return [...out].sort((a, b) => a - b).slice(0, 4);
}

export function PaySheet({
  lines,
  subtotal,
  discount,
  total: base,
  customers,
  ticketId,
  initialCustomer,
  staff,
  canCredit = true,
  till,
  pendingBill = null,
  onClose,
  onDone,
}: {
  lines: Line[];
  subtotal: number;
  discount: number;
  total: number;
  customers: Customer[];
  ticketId: string | null;
  initialCustomer: Customer | null;
  staff: { id: string; name: string }[];
  /** Off for staff who may not sell on credit: only full payment is offered. */
  canCredit?: boolean;
  till: TillConfig;
  /** Paying a pending bill: its id, extra charges and note come along. */
  pendingBill?: { id: string; extras: { label: string; amount: number; delivery?: boolean }[]; note: string | null } | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const m = useMoney();
  const [method, setMethod] = useState<PaymentMethod>("cash");
  // null = exact amount (follows the total and tip)
  const [tenderedSet, setTendered] = useState<number | null>(null);
  // Cash in another currency: which one (null = the shop's own), what was handed over, shop-currency top-up.
  const [fxCode, setFxCode] = useState<string | null>(null);
  const [fxSet, setFxTendered] = useState<number | null>(null);
  const [topUpSet, setTopUp] = useState<number | null>(null);
  const [credit, setCredit] = useState(false);
  const [paidNow, setPaidNow] = useState(0);
  const [cust, setCust] = useState<Customer | null>(initialCustomer);
  const [newCust, setNewCust] = useState<{ name: string; phone: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Extract<CheckoutResult, { ok: true }> | null>(null);
  const [pending, start] = useTransition();
  const [extras, setExtras] = useState<Extra[]>(() => (pendingBill?.extras ?? []).map((x, i) => ({ key: -1 - i, ...x })));
  const [noteOpen, setNoteOpen] = useState(!!pendingBill?.note);
  const [note, setNote] = useState(pendingBill?.note ?? "");
  const extrasTotal = extras.reduce((t, x) => t + x.amount, 0);
  /** Bill total: lines − discount + extra charges. */
  const total = base + extrasTotal;
  const [tipOpen, setTipOpen] = useState(false);
  const [tip, setTip] = useState(0);
  // Default the tip to whoever did the (first) service.
  const [tipStaff, setTipStaff] = useState<string>(lines.find((l) => l.staffId)?.staffId ?? "");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || pending) return;
      if (done) finish();
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const paid = credit ? Math.min(paidNow, total) : total;
  const due = total - paid;
  const need = total + tip;
  const fxRate = !credit && method === "cash" && fxCode ? (till.fx.find((x) => x.code === fxCode) ?? null) : null;
  const fm = fxRate ? money(fxRate.code) : null;
  const fxNeedAmt = fxRate && fm ? fxNeed(need, m, fm, fxRate.rate) : 0;
  const fxGiven = fxSet ?? fxNeedAmt;
  const fxWorth = fxRate && fm ? fxValue(fxGiven, m, fm, fxRate.rate) : 0;
  const fxShort = fxRate ? Math.max(0, need - fxWorth) : 0;
  const topUp = fxRate ? (topUpSet ?? fxShort) : 0;
  // Everything handed over, in the shop currency (foreign at the rate + cash on top).
  const tendered = fxRate ? fxWorth + topUp : (tenderedSet ?? need);
  const change = !credit && method === "cash" ? Math.max(0, tendered - need) : 0;
  const short = !credit && method === "cash" && tendered < need;
  const needCustomer = due > 0 && !cust && !newCust?.name.trim();

  function submit() {
    if (pending) return;
    setError(null);
    if (short) return setError("ယူငွေ မလောက်ပါ — အကြွေး ရွေးပါ သို့မဟုတ် ငွေထပ်ယူပါ။");
    if (needCustomer) return setError("အကြွေးရောင်းရင် ဖောက်သည် ရွေးပါ။");
    start(async () => {
      const res = await checkout({
        lines: lines.map((l) => ({ itemId: l.itemId, variantId: l.variantId, unitId: l.unitId, qty: l.qty, staffId: l.staffId })),
        discount,
        customerId: cust?.id ?? null,
        newCustomer: cust ? null : newCust?.name.trim() ? newCust : null,
        method,
        paid: fxRate ? topUp : paid,
        fx: fxRate ? { code: fxRate.code, amount: fxGiven } : null,
        ticketId,
        pendingId: pendingBill?.id ?? null,
        tip,
        tipStaffId: tip > 0 ? tipStaff || null : null,
        extras: extras.filter((x) => x.amount > 0).map((x) => ({ label: x.label, amount: x.amount, delivery: x.delivery })),
        note,
      });
      if (!res.ok) return setError(res.error);
      setDone(res);
      router.refresh();
    });
  }

  function finish() {
    onDone();
  }

  if (done) return <Receipt info={till.receipt} r={done} tendered={!credit && method === "cash" ? tendered : null} topUp={done.fx ? topUp : 0} onNext={finish} />;

  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="pay-title">
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && onClose()} className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" />
      <div className="rise-in relative flex max-h-[100svh] w-full flex-col bg-white sm:max-h-[92svh] sm:max-w-[560px] sm:rounded-[28px] max-sm:h-[100svh]">
        <div className="flex items-center gap-2 border-b border-black/[.06] px-4 py-3 sm:px-5">
          <button type="button" onClick={onClose} disabled={pending} aria-label="နောက်သို့" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-[#f6f4f5]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
          <h2 id="pay-title" className="flex-1 text-[17px]">
            ငွေရှင်းမယ်
          </h2>
          <p className="num text-[20px] font-bold">
            {m.fmt(total)} <span className="text-[12.5px] font-semibold text-ink-dim">{m.unit}</span>
          </p>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
          {/* the bill: lines, discount, extra charges, note */}
          <section aria-label="ဘေလ်" className="rounded-2xl bg-[#faf7f8] p-3.5 ring-1 ring-black/[.04]">
            <dl className="num space-y-1 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-ink-dim">
                  ပစ္စည်း <span className="num">{lines.reduce((t, l) => t + l.qty, 0)}</span> ခု
                </dt>
                <dd className="font-semibold">{m.fmt(subtotal)}</dd>
              </div>
              {discount ? (
                <div className="flex justify-between text-emerald-800">
                  <dt>လျှော့ဈေး</dt>
                  <dd className="font-semibold">− {m.fmt(discount)}</dd>
                </div>
              ) : null}
            </dl>

            {extras.length ? (
              <ul className="mt-2.5 space-y-2">
                {extras.map((x) => (
                  <li key={x.key} className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-2">
                    <input
                      value={x.label}
                      onChange={(e) => setExtras((xs) => xs.map((y) => (y.key === x.key ? { ...y, label: e.target.value } : y)))}
                      aria-label="အပိုကုန်ကျစရိတ် အမည်"
                      data-extra-label={x.key}
                      placeholder="ဘာအတွက်လဲ"
                      maxLength={40}
                      className="h-11 min-w-0 rounded-xl bg-white px-3 text-[16px] outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
                    />
                    <MoneyText
                      value={x.amount}
                      blankZero
                      max={m.of(10_000_000)}
                      onValue={(v) => setExtras((xs) => xs.map((y) => (y.key === x.key ? { ...y, amount: v } : y)))}
                      aria-label={`${x.label || "အပိုကုန်ကျစရိတ်"} ပမာဏ`}
                      placeholder="0"
                      data-extra={x.key}
                      className="num h-11 w-full rounded-xl bg-white px-3 text-right text-[16px] font-semibold outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
                    />
                    <button
                      type="button"
                      onClick={() => setExtras((xs) => xs.filter((y) => y.key !== x.key))}
                      aria-label={`${x.label || "အပိုကုန်ကျစရိတ်"} ဖယ်မယ်`}
                      className="grid h-11 w-11 place-items-center rounded-xl text-red-600 hover:bg-red-50"
                    >
                      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            {extras.length < 6 ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="mr-0.5 text-[12.5px] font-semibold text-ink-dim">+ အပိုကုန်ကျစရိတ်</span>
                {/* The shop's own presets (set on /app/extras), then a blank one. */}
                {[...till.extras, { label: "", amount: 0 }].map((p) => (
                  <button
                    key={p.label || "_other"}
                    type="button"
                    onClick={() => {
                      const key = Date.now();
                      setExtras((xs) => [...xs, { key, label: p.label, amount: p.amount, delivery: p.delivery }]);
                      // A preset with its price is done; otherwise jump to the box that still needs typing.
                      if (!p.amount || !p.label) requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-extra${p.label ? "" : "-label"}="${key}"]`)?.focus());
                    }}
                    className="h-11 whitespace-nowrap rounded-full bg-white px-3.5 text-[13.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]"
                  >
                    {p.label || "အခြား"}
                    {p.amount ? <span className="num ml-1 font-normal text-ink-dim">{m.fmt(p.amount)}</span> : null}
                  </button>
                ))}
              </div>
            ) : null}

            {noteOpen ? (
              <label className="mt-3 block">
                <span className="mb-1 block text-[12.5px] font-semibold text-ink-dim">မှတ်ချက် (ပြေစာမှာ ပါမယ်)</span>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  maxLength={300}
                  autoFocus
                  placeholder="ဥပမာ — ညနေ ၅ နာရီ ပို့ပေးရန်၊ လိပ်စာ…"
                  className="w-full resize-none rounded-xl bg-white px-3 py-2.5 text-[16px] leading-relaxed outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
                />
              </label>
            ) : (
              <button type="button" onClick={() => setNoteOpen(true)} className="mt-1.5 h-11 rounded-full px-1 text-[13.5px] font-semibold text-pink-700">
                + မှတ်ချက်
              </button>
            )}

            <div className="mt-2 flex items-baseline justify-between border-t border-dashed border-black/10 pt-2.5">
              <span className="text-[14px] font-semibold">ကျသင့်ငွေ</span>
              <span className="num text-[20px] font-bold">
                {m.fmt(total)} <span className="text-[12px] font-semibold text-ink-dim">{m.unit}</span>
              </span>
            </div>
          </section>

          {/* method */}
          <fieldset>
            <legend className="mb-2 text-[13.5px] font-semibold">ငွေပေးချေမှု</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {METHODS.filter((m) => till.methods.includes(m.id)).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={method === m.id}
                  onClick={() => setMethod(m.id)}
                  className="flex h-[76px] flex-col items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-1.5 text-[13px] font-semibold ring-1 ring-black/10 transition-colors hover:bg-[#faf7f8] aria-pressed:bg-pink-50 aria-pressed:ring-2 aria-pressed:ring-pink-500"
                >
                  <MethodMark id={m.id} />
                  {m.label}
                </button>
              ))}
            </div>
            {till.accounts[method]?.number ? <PayTo method={method} acc={till.accounts[method]!} /> : null}
          </fieldset>

          {/* full / credit */}
          <div className={`grid-cols-2 gap-1 rounded-2xl bg-[#f4f1f2] p-1 ${canCredit ? "grid" : "hidden"}`} role="radiogroup" aria-label="ငွေချေပုံ">
            {[
              [false, "အပြည့်ချေ"],
              [true, "အကြွေး / တစ်စိတ်ချေ"],
            ].map(([v, label]) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={credit === v}
                onClick={() => (setCredit(v as boolean), setPaidNow(0), setError(null))}
                className="h-11 whitespace-nowrap rounded-xl text-[14px] font-semibold text-ink-dim transition-colors aria-checked:bg-white aria-checked:text-ink aria-checked:shadow-sm"
              >
                {label as string}
              </button>
            ))}
          </div>

          {!credit && method === "cash" && till.fx.length ? (
            <div role="radiogroup" aria-label="ဘယ်ငွေနဲ့ ယူလဲ" className="flex flex-wrap gap-1.5">
              {[null, ...till.fx.map((x) => x.code)].map((code) => {
                const cm = code ? money(code) : m;
                const on = fxCode === code;
                return (
                  <button
                    key={code ?? "base"}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => (setFxCode(code), setFxTendered(null), setTopUp(null), setTendered(null), setError(null))}
                    className={`inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ring-1 transition-colors ${on ? "bg-pink-50 text-pink-800 ring-2 ring-pink-500" : "bg-white ring-black/10 hover:bg-[#f6f4f5]"}`}
                  >
                    <span className="num text-[13px] text-ink-dim">{cm.symbol}</span>
                    {cm.unit}
                  </button>
                );
              })}
            </div>
          ) : null}

          {fxRate && fm ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-2xl bg-sky-50 px-4 py-3 text-sky-950">
                <span className="text-[14px] font-semibold">
                  ကျသင့်ငွေ <span className="num text-[12.5px] font-normal">({fxLabel(m, fm, fxRate.rate)})</span>
                </span>
                <span className="num text-[22px] font-bold">{fm.amt(fxNeedAmt)}</span>
              </div>
              <label htmlFor="pay-fx" className="text-[13.5px] font-semibold">
                ယူငွေ ({fm.unit})
              </label>
              <MoneyText
                id="pay-fx"
                currency={fxRate.code}
                value={fxGiven}
                blankZero
                placeholder="0"
                onValue={(v) => (setFxTendered(v), setTopUp(null))}
                onFocus={(e) => e.target.select()}
                className="num h-14 w-full rounded-2xl bg-[#f6f4f5] px-4 text-right text-[22px] font-bold outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
              />
              <div className="grid grid-cols-4 gap-2">
                {quickCash(fxNeedAmt, fm).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={fxGiven === n}
                    onClick={() => (setFxTendered(n === fxNeedAmt ? null : n), setTopUp(null))}
                    className="num h-11 rounded-xl text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] aria-pressed:bg-pink-50 aria-pressed:text-pink-700 aria-pressed:ring-pink-300"
                  >
                    {n === fxNeedAmt ? "အတိ" : fm.fmt(n)}
                  </button>
                ))}
              </div>
              {fxShort > 0 ? (
                <label className="block">
                  <span className="mb-1 block text-[13.5px] font-semibold">
                    ကျန်တာ {m.unit} နဲ့ ယူငွေ <span className="num font-normal text-ink-dim">(လို {m.fmt(fxShort)})</span>
                  </span>
                  <MoneyText
                    value={topUp}
                    blankZero
                    placeholder="0"
                    onValue={setTopUp}
                    onFocus={(e) => e.target.select()}
                    className="num h-12 w-full rounded-2xl bg-[#f6f4f5] px-4 text-right text-[18px] font-bold outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
                  />
                </label>
              ) : null}
              <div className={`flex items-center justify-between rounded-2xl px-4 py-3 ${short ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"}`}>
                <span className="text-[14px] font-semibold">{short ? "လိုသေးတယ်" : `ပြန်အမ်းငွေ (${m.unit})`}</span>
                <span className="num text-[22px] font-bold">{m.fmt(short ? need - tendered : change)}</span>
              </div>
            </div>
          ) : null}

          {!credit && method === "cash" && !fxRate ? (
            <div className="space-y-2">
              <label htmlFor="pay-tendered" className="text-[13.5px] font-semibold">
                ယူငွေ
              </label>
              <MoneyText
                id="pay-tendered"
                value={tendered}
                blankZero
                placeholder="0"
                onValue={setTendered}
                onFocus={(e) => e.target.select()}
                className="num h-14 w-full rounded-2xl bg-[#f6f4f5] px-4 text-right text-[22px] font-bold outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
              />
              <div className="grid grid-cols-4 gap-2">
                {quickCash(need, m).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={tendered === n}
                    onClick={() => setTendered(n === need ? null : n)}
                    className="num h-11 rounded-xl text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] aria-pressed:bg-pink-50 aria-pressed:text-pink-700 aria-pressed:ring-pink-300"
                  >
                    {n === need ? "အတိ" : m.fmt(n)}
                  </button>
                ))}
              </div>
              <div className={`flex items-center justify-between rounded-2xl px-4 py-3 ${short ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"}`}>
                <span className="text-[14px] font-semibold">{short ? "လိုသေးတယ်" : "ပြန်အမ်းငွေ"}</span>
                <span className="num text-[22px] font-bold">{m.fmt(short ? need - tendered : change)}</span>
              </div>
            </div>
          ) : null}

          {credit ? (
            <div className="space-y-2">
              <label htmlFor="pay-now" className="text-[13.5px] font-semibold">
                အခု ပေးငွေ <span className="font-normal text-ink-dim">(မပေးရင် 0)</span>
              </label>
              <MoneyText
                id="pay-now"
                value={paidNow}
                blankZero
                max={total}
                placeholder="0"
                onValue={setPaidNow}
                className="num h-14 w-full rounded-2xl bg-[#f6f4f5] px-4 text-right text-[22px] font-bold outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
              />
              <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-4 py-3 text-amber-900">
                <span className="text-[14px] font-semibold">အကြွေး ကျန်မယ်</span>
                <span className="num text-[22px] font-bold">{m.fmt(due)}</span>
              </div>
            </div>
          ) : null}

          {staff.length ? (
            tipOpen ? (
              <fieldset className="space-y-2 rounded-2xl bg-[#faf8f9] p-3 ring-1 ring-black/[.05]">
                <legend className="sr-only">Tip</legend>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold">
                    Tip <span className="font-normal text-ink-dim">(ရောင်းရငွေထဲ မပါ)</span>
                  </span>
                  <button type="button" onClick={() => (setTipOpen(false), setTip(0))} className="h-11 rounded-full px-3 text-[13px] font-semibold text-ink-dim hover:bg-white">
                    မပေးတော့ဘူး
                  </button>
                </div>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <MoneyText
                    aria-label="Tip ပမာဏ"
                    value={tip}
                    blankZero
                    max={m.of(10_000_000)}
                    placeholder="0"
                    onValue={setTip}
                    className="num h-12 w-full rounded-xl bg-white px-3 text-right text-[18px] font-bold outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
                  />
                  <select
                    value={tipStaff}
                    onChange={(e) => setTipStaff(e.target.value)}
                    aria-label="Tip ရမယ့် ဝန်ထမ်း"
                    className="h-12 max-w-[10rem] rounded-xl bg-white px-2.5 text-[15px] font-semibold outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
                  >
                    <option value="">ဆိုင် (အားလုံး)</option>
                    {staff.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {m.tips.map(m.of).map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={tip === n}
                      onClick={() => setTip(n)}
                      className="num h-11 rounded-xl bg-white text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] aria-pressed:bg-pink-50 aria-pressed:text-pink-700 aria-pressed:ring-pink-300"
                    >
                      {m.fmt(n)}
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : (
              <button type="button" onClick={() => setTipOpen(true)} className="-mt-2 h-11 rounded-full px-1 text-[13.5px] font-semibold text-pink-700">
                + Tip ပေးမယ်
              </button>
            )
          ) : null}

          <CustomerPick customers={customers} value={cust} onChange={setCust} newCust={newCust} setNewCust={setNewCust} required={due > 0} />

          {error ? (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
              {error}
            </p>
          ) : null}
        </div>

        <div className="border-t border-black/[.06] px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-5">
          {discount ? (
            <p className="num mb-2 flex justify-between text-[13px] text-ink-dim">
              <span>
                {m.fmt(subtotal)} − လျှော့ {m.fmt(discount)}
              </span>
              <span>{lines.reduce((t, l) => t + l.qty, 0)} ခု</span>
            </p>
          ) : null}
          <button
            type="button"
            onClick={submit}
            disabled={pending}
            aria-busy={pending}
            className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[17px] font-semibold disabled:cursor-wait disabled:opacity-80"
          >
            {pending ? <Spinner className="h-5 w-5" /> : null}
            {pending ? "ရောင်းနေပါတယ်…" : due > 0 ? `ရောင်းမယ် · အကြွေး ${m.fmt(due)}` : "ရောင်းမယ်"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- customer ---------- */

export function CustomerPick({
  customers,
  value,
  onChange,
  newCust,
  setNewCust,
  required,
  hideNew = false,
}: {
  customers: Customer[];
  value: Customer | null;
  onChange: (c: Customer | null) => void;
  newCust: { name: string; phone: string } | null;
  setNewCust: (c: { name: string; phone: string } | null) => void;
  required: boolean;
  /** Search existing customers only (no "new customer" form). */
  hideNew?: boolean;
}) {
  const [q, setQ] = useState("");
  const hits = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return [];
    return customers.filter((c) => c.name.toLowerCase().includes(n) || c.phone?.includes(n)).slice(0, 6);
  }, [customers, q]);

  return (
    <fieldset>
      <legend className="mb-2 text-[13.5px] font-semibold">
        ဖောက်သည် {required ? <span className="text-red-700">*</span> : <span className="font-normal text-ink-dim">(မထည့်လည်း ရ)</span>}
      </legend>
      {value ? (
        <div className="flex items-center gap-3 rounded-2xl bg-pink-50 px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14.5px] font-semibold">{value.name}</p>
            {value.phone ? <p className="num text-[12.5px] text-ink-dim">{value.phone}</p> : null}
          </div>
          <button type="button" onClick={() => onChange(null)} className="h-11 rounded-full px-3 text-[13.5px] font-semibold text-pink-700 hover:bg-white">
            ပြောင်းမယ်
          </button>
        </div>
      ) : newCust ? (
        <div className="space-y-2 rounded-2xl bg-[#f6f4f5] p-3">
          <input
            value={newCust.name}
            onChange={(e) => setNewCust({ ...newCust, name: e.target.value })}
            placeholder="နာမည်"
            aria-label="ဖောက်သည် နာမည်"
            autoComplete="off"
            autoFocus
            className="h-12 w-full rounded-xl bg-white px-3 text-[16px] outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
          />
          <input
            value={newCust.phone}
            onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })}
            placeholder="ဖုန်း (09…)"
            aria-label="ဖောက်သည် ဖုန်း"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            className="num h-12 w-full rounded-xl bg-white px-3 text-[16px] outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
          />
          <button type="button" onClick={() => setNewCust(null)} className="h-11 rounded-full px-3 text-[13.5px] font-semibold text-ink-dim hover:bg-white">
            မထည့်တော့ဘူး
          </button>
        </div>
      ) : (
        <div className="relative">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="နာမည် / ဖုန်း နဲ့ ရှာမယ်"
            aria-label="ဖောက်သည် ရှာမယ်"
            autoComplete="off"
            className="h-12 w-full rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
          />
          {q.trim() ? (
            <ul className="mt-1.5 overflow-hidden rounded-xl ring-1 ring-black/10">
              {hits.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => (onChange(c), setQ(""))} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-[#f6f4f5]">
                    <span className="truncate text-[14.5px] font-semibold">{c.name}</span>
                    <span className="num shrink-0 text-[12.5px] text-ink-dim">{c.phone}</span>
                  </button>
                </li>
              ))}
              {hideNew && !hits.length ? <li className="px-3 py-2.5 text-[13.5px] text-ink-dim">မတွေ့ပါ</li> : null}
              <li hidden={hideNew}>
                <button
                  type="button"
                  onClick={() => (setNewCust({ name: /\d/.test(q) ? "" : q.trim(), phone: /\d/.test(q) ? q.trim() : "" }), setQ(""))}
                  className="flex min-h-11 w-full items-center gap-2 border-t border-black/[.06] px-3 py-2 text-left text-[14px] font-semibold text-pink-700 hover:bg-pink-50"
                >
                  + ဖောက်သည်သစ် &ldquo;{q.trim()}&rdquo;
                </button>
              </li>
            </ul>
          ) : hideNew ? null : (
            <button type="button" onClick={() => setNewCust({ name: "", phone: "" })} className="mt-1 h-11 rounded-full px-1 text-[13.5px] font-semibold text-pink-700">
              + ဖောက်သည်သစ်
            </button>
          )}
        </div>
      )}
    </fieldset>
  );
}

/* ---------- receipt ---------- */

/** Decorative barcode drawn from the receipt number (not scannable). */
function Barcode({ value }: { value: string }) {
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (const ch of `*${value}*`) {
    const n = ch === "*" ? 7 : Number(ch) + 3;
    for (let k = 0; k < 4; k++) {
      const w = ((n >> k) & 1) + 1;
      if (k % 2 === 0) bars.push({ x, w });
      x += w + 1;
    }
  }
  return (
    <svg viewBox={`0 0 ${x} 24`} preserveAspectRatio="none" className="h-10 w-full max-w-[220px] text-[#141012]" aria-hidden>
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={24} fill="currentColor" />
      ))}
    </svg>
  );
}

/** Render the paper to a PNG; share it on phones (save to Photos), download elsewhere. */
async function saveImage(node: HTMLElement, name: string) {
  const { domToBlob } = await import("modern-screenshot");
  const opts = { scale: 3, backgroundColor: "#efe9eb", type: "image/png" };
  await domToBlob(node, opts); // first pass warms fonts and images (Safari)
  const blob = await domToBlob(node, opts);
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function Receipt({ info, r, tendered, topUp = 0, onNext }: { info: ReceiptInfo; r: Extract<CheckoutResult, { ok: true }>; tendered: number | null; topUp?: number; onNext: () => void }) {
  const m = useMoney();
  const d = new Date(r.at);
  const date = d.toLocaleDateString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "2-digit", year: "numeric" });
  const time = d.toLocaleTimeString("en-GB", { timeZone: "Asia/Yangon", hour: "2-digit", minute: "2-digit" });
  const no = String(r.receiptNo).padStart(5, "0");
  const credit = r.due > 0;
  const paidNow = tendered ?? r.paid + r.tip;
  const change = tendered !== null && tendered > r.total + r.tip ? tendered - r.total - r.tip : 0;
  const qty = r.lines.reduce((t, l) => t + l.qty, 0);
  const shot = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState(false);

  const onSave = async () => {
    if (!shot.current || saving) return;
    setSaving(true);
    setSaveErr(false);
    try {
      await saveImage(shot.current, `receipt-${no}.png`);
    } catch {
      setSaveErr(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
      <div className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px] print:hidden" aria-hidden />
      <div className="rise-in relative flex max-h-[100svh] w-full flex-col overflow-hidden bg-[#efe9eb] sm:max-h-[94svh] sm:max-w-[540px] sm:rounded-[28px] max-sm:h-[100svh] print:static print:max-h-none print:bg-transparent">
        <div className="flex-1 overflow-y-auto pb-6 pt-5">
          {/* success header */}
          <div className="flex items-center gap-3 px-5 print:hidden">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_6px_18px_-6px_rgba(16,185,129,.7)]">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <div className="min-w-0">
              <h2 id="receipt-title" className="text-[18px] font-bold leading-[1.5]">
                ရောင်းပြီးပါပြီ
              </h2>
              <p className="num text-[13px] leading-[1.5] text-ink-dim">
                {r.lines.length} မျိုး · {qty} ခု · <span className="font-semibold text-[#141012]">{m.amt(r.total)}</span>
              </p>
            </div>
          </div>

          {/* printer mouth */}
          <div className="relative z-10 mx-4 mt-5 print:hidden" aria-hidden>
            <div className="h-5 rounded-[10px] bg-gradient-to-b from-[#3a3436] to-[#1d191a] shadow-[0_4px_10px_-2px_rgba(0,0,0,.35)]" />
            <div className="absolute inset-x-6 top-[9px] h-[3px] rounded-full bg-black/70" />
          </div>

          {/* paper (this block is what "save as image" captures) */}
          <div className="relative -mt-[9px] overflow-hidden px-3 pb-2 sm:px-5 pt-0 print:mt-0 print:px-0">
            <div ref={shot} className="mx-auto max-w-[420px] bg-[#efe9eb] px-2 sm:px-3 pb-4 pt-2 print:bg-transparent print:p-0">
              <div className="receipt-feed drop-shadow-[0_10px_14px_rgba(20,16,18,.16)] print:drop-shadow-none">
                <div className="zigzag-top h-2 print:hidden" aria-hidden />
                <div id="receipt" className="paper relative px-5 pb-4 pt-3 text-[13px] text-[#2a2527] print:px-0">
                  {/* ink stamp */}
                  <div
                    className={`stamp pointer-events-none absolute right-3 top-24 flex items-center gap-1 rounded-md border-[2.5px] px-2 py-0.5 text-[13px] font-black uppercase tracking-wider mix-blend-multiply ${
                      credit ? "border-amber-600/70 text-amber-600/80" : "border-emerald-600/60 text-emerald-600/75"
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d={credit ? "M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" : "M5 12.5l4.5 4.5L19 7.5"} />
                    </svg>
                    <span className="whitespace-nowrap">{credit ? "အကြွေး" : "Paid"}</span>
                  </div>

                  <div className="text-center">
                    <p className="break-words text-[17px] font-extrabold leading-[1.5]">{info.name}</p>
                    {info.phone ? <p className="font-mono text-[11.5px] leading-[1.6] text-[#6b6265]">{info.phone}</p> : null}
                    {info.address ? <p className="whitespace-pre-line text-[11.5px] leading-[1.6] text-[#6b6265]">{info.address}</p> : null}
                    <p className="mt-0.5 text-[11.5px] tracking-[.25em] text-[#6b6265]">ငွေရှင်းပြေစာ</p>
                  </div>

                  <Dash />
                  <dl className="space-y-0.5 text-[12px]">
                    <Kv k="ပြေစာ" v={`#${no}`} />
                    <Kv k="ရက်စွဲ" v={`${date}  ${time}`} />
                    <Kv k="ဖောက်သည်" v={r.customer ?? "Walk-in"} />
                  </dl>
                  <Dash />

                  <ul className="space-y-2">
                    {r.lines.map((l, i) => (
                      <li key={i}>
                        <p className="font-semibold leading-[1.5]">{l.name}</p>
                        <p className="flex justify-between gap-3 text-[12px] text-[#6b6265]">
                          <span className="font-mono">
                            {l.qty} {l.unit} x {m.fmt(l.price)}
                            {l.staff ? <span className="font-sans"> · {l.staff}</span> : null}
                          </span>
                          <span className="font-mono font-semibold text-[#2a2527]">{m.fmt(l.qty * l.price)}</span>
                        </p>
                      </li>
                    ))}
                  </ul>

                  <Dash />
                  <dl className="space-y-0.5">
                    <Kv k="စုစုပေါင်း" v={m.fmt(r.subtotal)} />
                    {r.discount ? <Kv k="လျှော့ဈေး" v={`-${m.fmt(r.discount)}`} /> : null}
                    {r.extras.map((x, i) => (
                      <Kv key={i} k={x.label} v={`+${m.fmt(x.amount)}`} />
                    ))}
                  </dl>
                  <div className="my-2 border-y-2 border-double border-[#2a2527]/70 py-1.5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[14px] font-extrabold">ကျသင့်ငွေ</span>
                      <span className="font-mono text-[19px] font-extrabold">{m.fmt(r.total)}</span>
                    </div>
                  </div>
                  <dl className="space-y-0.5">
                    {r.fx ? (
                      <>
                        <Kv k={`ပေးငွေ (${money(r.fx.code).unit})`} v={money(r.fx.code).fmt(r.fx.amount)} />
                        <Kv k={fxLabel(m, money(r.fx.code), r.fx.rate)} v={`= ${m.fmt(r.fx.value)}`} />
                        {topUp ? <Kv k={`ပေးငွေ (${m.unit})`} v={m.fmt(topUp)} /> : null}
                      </>
                    ) : r.paid > 0 || tendered !== null ? (
                      <Kv k={`ပေးငွေ (${methodLabel(r.method)})`} v={m.fmt(paidNow)} />
                    ) : null}
                    {r.tip ? <Kv k={`Tip${r.tipStaff ? ` (${r.tipStaff})` : ""}`} v={m.fmt(r.tip)} /> : null}
                    {change ? <Kv k="ပြန်အမ်း" v={m.fmt(change)} bold /> : null}
                    {r.due ? <Kv k="ကျန်ငွေ (အကြွေး)" v={m.fmt(r.due)} bold /> : null}
                  </dl>

                  {r.note ? (
                    <>
                      <Dash />
                      <p className="whitespace-pre-line text-[12px] leading-[1.6]">
                        <span className="font-semibold">မှတ်ချက်: </span>
                        {r.note}
                      </p>
                    </>
                  ) : null}

                  <Dash />
                  <div className="flex flex-col items-center gap-0.5">
                    <Barcode value={no} />
                    <p className="font-mono text-[10.5px] tracking-[.35em] text-[#6b6265]">{no}</p>
                    {info.thanks ? <p className="mt-1.5 text-center text-[13px] font-bold leading-[1.5]">{info.thanks}</p> : null}
                    {info.footer ? <p className="whitespace-pre-line text-center text-[11px] leading-[1.5] text-[#6b6265]">{info.footer}</p> : null}
                    <p className="mt-1 text-[9.5px] tracking-wider text-[#9a9093]">Powered by EasyPOS</p>
                  </div>
                </div>
                <div className="zigzag h-2 print:hidden" aria-hidden />
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-black/[.06] bg-white px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-6 print:hidden">
          {saveErr ? (
            <p role="alert" className="mb-2 text-center text-[12.5px] text-red-600">
              ပုံ မသိမ်းနိုင်ပါ။ ထပ်စမ်းကြည့်ပါ။
            </p>
          ) : null}
          <div className="grid grid-cols-[auto_auto_1fr] gap-2">
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              aria-busy={saving}
              aria-label="ပုံအဖြစ် သိမ်းမယ်"
              title="ပုံအဖြစ် သိမ်းမယ်"
              className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-[14.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] disabled:opacity-70"
            >
              {saving ? (
                <Spinner className="h-5 w-5" />
              ) : (
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 16.5V19a1 1 0 001 1h14a1 1 0 001-1v-2.5M12 4v11M7.5 10.5L12 15l4.5-4.5" />
                </svg>
              )}
              <span className="whitespace-nowrap max-[380px]:sr-only">ပုံသိမ်း</span>
            </button>
            <button
              type="button"
              onClick={() => window.open(`/app/print/${r.saleId}?auto=1${tendered !== null ? `&tendered=${tendered}` : ""}`, "_blank")}
              aria-label="Print ထုတ်မယ်"
              title="Print ထုတ်မယ်"
              className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-[14.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z" />
              </svg>
              <span className="whitespace-nowrap max-[380px]:sr-only">Print</span>
            </button>
            <button type="button" onClick={onNext} autoFocus className="btn-primary h-14 rounded-2xl text-[15px] font-semibold">
              <span className="whitespace-nowrap">နောက်အော်ဒါ</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const Dash = () => <div className="my-2.5 border-t-[1.5px] border-dashed border-[#2a2527]/35" aria-hidden />;

function Kv({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${bold ? "text-[14px] font-extrabold" : ""}`}>
      <dt className="min-w-0 leading-[1.6]">{k}</dt>
      <dd className="shrink-0 font-mono">{v}</dd>
    </div>
  );
}

/** The shop's wallet / bank account for the chosen method, so the customer knows where to send money. */
function PayTo({ method, acc }: { method: PaymentMethod; acc: PayAccount }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-2.5 flex items-center gap-3 rounded-2xl bg-sky-50 px-3.5 py-2.5 ring-1 ring-sky-100">
      <MethodMark id={method} size={28} />
      <div className="min-w-0 flex-1">
        <p className="num truncate text-[15px] font-bold leading-[1.5] text-sky-950">{acc.number}</p>
        {acc.name ? <p className="truncate text-[12.5px] leading-[1.5] text-sky-900/80">{acc.name}</p> : null}
      </div>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(acc.number.replace(/\s/g, ""));
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {}
        }}
        className="h-11 shrink-0 whitespace-nowrap rounded-xl bg-white px-3.5 text-[13px] font-semibold text-sky-900 ring-1 ring-sky-200 hover:bg-sky-100"
      >
        {copied ? "ကူးပြီး ✓" : "ကူးမယ်"}
      </button>
    </div>
  );
}
