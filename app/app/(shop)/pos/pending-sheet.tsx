"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { MoneyText, useMoney } from "@/app/_components/money";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Spinner } from "@/app/_components/ui/spinner";
import type { CatalogRow } from "@/lib/catalog-data";
import type { SaleExtra, TicketLine } from "@/lib/db/schema";
import type { TillConfig } from "@/lib/shop-settings";
import { CustomerPick, type Customer } from "./pay-sheet";
import { cancelPending, savePending } from "./pending-actions";
import { makeLine, type Line, type Staff } from "./pos";

/* Pending bills: a bill put on hold at the till. It can be opened again,
   changed (items, qty, discount, extra charges, customer, note) and paid
   later. Stock is not held while a bill waits; checkout checks it. */

export type PendingRow = {
  id: string;
  number: number;
  customerId: string | null;
  name: string | null;
  note: string | null;
  lines: TicketLine[];
  discount: number;
  extras: SaleExtra[];
  createdBy: string | null;
  minutesAgo: number;
};

/** What the till needs to pay a pending bill. */
export type PendingPay = {
  id: string;
  lines: Line[];
  discount: number;
  extras: SaleExtra[];
  note: string | null;
  customer: Customer | null;
};

type Extra = SaleExtra & { key: number };


/** Rebuild till lines from saved ones (items deleted since are dropped). */
export function toLines(lines: TicketLine[], items: CatalogRow[], staff: Staff[]): Line[] {
  return lines.flatMap((l) => {
    const it = items.find((i) => i.id === l.itemId);
    return it ? [makeLine(it, l.variantId, l.unitId, l.qty, staff.some((p) => p.id === l.staffId) ? l.staffId : null)] : [];
  });
}

export function billTotal(b: PendingRow, items: CatalogRow[], staff: Staff[]) {
  const sub = toLines(b.lines, items, staff).reduce((t, l) => t + l.price * l.qty, 0);
  return Math.max(0, sub - b.discount) + b.extras.reduce((t, x) => t + x.amount, 0);
}

function ago(min: number) {
  if (min < 1) return "အခုလေး";
  if (min < 60) return `${min} မိနစ်က`;
  if (min < 60 * 24) return `${Math.floor(min / 60)} နာရီက`;
  return `${Math.floor(min / 1440)} ရက်က`;
}

function useEscape(fn: () => void, off: boolean) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !off && fn();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fn, off]);
}

const X = (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

/* ---------- list ---------- */

export function PendingList({
  bills,
  items,
  staff,
  customers,
  onClose,
  onOpen,
}: {
  bills: PendingRow[];
  items: CatalogRow[];
  staff: Staff[];
  customers: Customer[];
  onClose: () => void;
  onOpen: (b: PendingRow) => void;
}) {
  const m = useMoney();
  useEscape(onClose, false);
  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="pending-list-title">
      <button type="button" aria-label="ပိတ်မယ်" onClick={onClose} className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" />
      <div className="rise-in relative flex max-h-[92svh] w-full flex-col rounded-t-[28px] bg-white sm:max-w-[560px] sm:rounded-[28px]">
        <div className="flex items-center gap-2 border-b border-black/[.06] px-5 py-3">
          <h2 id="pending-list-title" className="flex-1 text-[17px]">
            Pending ဘေလ်များ <span className="num ml-1 rounded-full bg-amber-50 px-2 py-0.5 text-[13px] font-bold text-amber-800">{bills.length}</span>
          </h2>
          <button type="button" onClick={onClose} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-[#f6f4f5]">
            {X}
          </button>
        </div>
        {bills.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <span className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-amber-50">
              <Icon3D name="hourglass" size={56} />
            </span>
            <p className="mt-4 text-[15px] font-semibold">Pending ဘေလ် မရှိပါ</p>
            <p className="mx-auto mt-1 max-w-[18rem] text-[13px] leading-[1.6] text-ink-dim">ခြင်းထဲ ပစ္စည်းထည့်ပြီး “Pending” ကို နှိပ်ရင် ဒီမှာ စောင့်နေမယ်</p>
          </div>
        ) : (
          <ul className="divide-y divide-black/[.05] overflow-y-auto">
            {bills.map((b) => {
              const who = customers.find((c) => c.id === b.customerId)?.name ?? b.name;
              const lines = toLines(b.lines, items, staff);
              const n = lines.reduce((t, l) => t + l.qty, 0);
              return (
                <li key={b.id}>
                  <button type="button" onClick={() => onOpen(b)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-[#faf7f8]">
                    <span className="num grid h-11 min-w-11 shrink-0 place-items-center rounded-xl bg-amber-50 px-2 text-[14px] font-bold text-amber-900">P-{b.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold">{who || "ဧည့်သည်"}</span>
                      <span className="block truncate text-[12.5px] leading-[1.6] text-ink-dim">
                        {lines.slice(0, 2).map((l) => l.name).join("၊ ")}
                        {lines.length > 2 ? ` +${lines.length - 2}` : ""}
                      </span>
                      <span className={`block truncate text-[12px] ${b.minutesAgo >= 1440 ? "font-semibold text-red-700" : "text-ink-dim"}`}>
                        {ago(b.minutesAgo)}
                        {b.createdBy ? ` · ${b.createdBy}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="num block text-[15px] font-bold">{m.fmt(billTotal(b, items, staff))}</span>
                      <span className="num block text-[12px] text-ink-dim">{n} ခု</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------- editor ---------- */

export function PendingEditor({
  bill,
  initialLines,
  initialDiscount,
  items,
  customers,
  till,
  canDiscount,
  onClose,
  onSaved,
  onPay,
}: {
  /** null = putting the current cart on hold. */
  bill: PendingRow | null;
  initialLines: Line[];
  initialDiscount: number;
  items: CatalogRow[];
  customers: Customer[];
  till: TillConfig;
  canDiscount: boolean;
  onClose: () => void;
  onSaved: (text: string) => void;
  onPay: (p: PendingPay) => void;
}) {
  const m = useMoney();
  const [lines, setLines] = useState<Line[]>(initialLines);
  const [discount, setDiscount] = useState(initialDiscount);
  const [extras, setExtras] = useState<Extra[]>(() => (bill?.extras ?? []).map((x, i) => ({ ...x, key: -1 - i })));
  const [cust, setCust] = useState<Customer | null>(customers.find((c) => c.id === bill?.customerId) ?? null);
  const [newCust, setNewCust] = useState<{ name: string; phone: string } | null>(null);
  const [name, setName] = useState(bill?.name ?? "");
  const [note, setNote] = useState(bill?.note ?? "");
  const [q, setQ] = useState("");
  const [choosing, setChoosing] = useState<CatalogRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "pay" | "del" | null>(null);
  const [pending, start] = useTransition();
  const working = pending || busy !== null;

  useEscape(onClose, working);

  const subtotal = lines.reduce((t, l) => t + l.price * l.qty, 0);
  const disc = Math.min(discount, subtotal);
  const extrasTotal = extras.reduce((t, x) => t + x.amount, 0);
  const total = Math.max(0, subtotal - disc) + extrasTotal;
  const count = lines.reduce((t, l) => t + l.qty, 0);

  const stockOf = (key: string | null) => {
    if (!key) return Infinity;
    const [kind, id] = key.split(":");
    if (kind === "v") {
      for (const it of items) for (const v of it.variants) if (v.id === id) return v.stock;
      return 0;
    }
    return items.find((i) => i.id === id)?.stock ?? 0;
  };
  const usedOf = (key: string | null) => lines.filter((l) => l.stockKey === key).reduce((t, l) => t + l.qty * l.factor, 0);

  const hits = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return [];
    return items.filter((it) => it.name.toLowerCase().includes(n) || it.barcode === n || it.variants.some((v) => v.barcode === n) || it.units.some((u) => u.barcode === n)).slice(0, 8);
  }, [items, q]);

  function add(item: CatalogRow, variantId: string | null, unitId: string | null) {
    const line = makeLine(item, variantId, unitId, 1, null);
    setLines((ls) => (ls.some((l) => l.key === line.key) ? ls.map((l) => (l.key === line.key ? { ...l, qty: l.qty + 1 } : l)) : [...ls, line]));
    setChoosing(null);
    setQ("");
  }
  function pick(item: CatalogRow) {
    if (item.variants.length || item.units.length) setChoosing(item);
    else add(item, null, null);
  }
  const setQty = (key: string, qty: number) => setLines((ls) => (qty <= 0 ? ls.filter((l) => l.key !== key) : ls.map((l) => (l.key === key ? { ...l, qty } : l))));

  function save(then: "close" | "pay") {
    if (working) return;
    setError(null);
    if (!lines.length) return setError("ပစ္စည်း တစ်ခုခု ထည့်ပါ။");
    setBusy(then === "pay" ? "pay" : "save");
    start(async () => {
      const res = await savePending({
        id: bill?.id ?? null,
        lines: lines.map((l) => ({ itemId: l.itemId, variantId: l.variantId, unitId: l.unitId, qty: l.qty, staffId: l.staffId })),
        discount: disc,
        extras: extras.filter((x) => x.amount > 0).map(({ label, amount, delivery }) => ({ label, amount, ...(delivery ? { delivery } : {}) })),
        customerId: cust?.id ?? null,
        newCustomer: cust ? null : newCust?.name.trim() ? newCust : null,
        name,
        note,
      });
      setBusy(null);
      if (!res.ok) return setError(res.error);
      if (then === "close") return onSaved(`P-${res.number} ${bill ? "သိမ်းပြီး" : "Pending ထားပြီး"}`);
      onPay({
        id: res.id,
        lines,
        discount: disc,
        extras: extras.filter((x) => x.amount > 0).map(({ label, amount, delivery }) => ({ label, amount, delivery })),
        note: note.trim() || null,
        customer: cust ?? (res.customerId && newCust ? { id: res.customerId, name: newCust.name.trim(), phone: newCust.phone.trim() || null } : null),
      });
    });
  }

  function remove() {
    if (!bill || working || !window.confirm(`P-${bill.number} ကို ဖျက်မလား? (ရောင်းထားတာ မဟုတ်လို့ stock မပြောင်းပါ)`)) return;
    setError(null);
    setBusy("del");
    start(async () => {
      const res = await cancelPending(bill.id);
      setBusy(null);
      if (!res.ok) return setError(res.error);
      onSaved(`P-${bill.number} ဖျက်ပြီး`);
    });
  }

  return (
    <div className="fixed inset-0 z-[56] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="pending-title">
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !working && onClose()} className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" />
      <div className="rise-in relative flex max-h-[100svh] w-full flex-col bg-white sm:max-h-[92svh] sm:max-w-[560px] sm:rounded-[28px] max-sm:h-[100svh]">
        <div className="flex items-center gap-2 border-b border-black/[.06] px-4 py-3 sm:px-5">
          <button type="button" onClick={onClose} disabled={working} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-[#f6f4f5]">
            {X}
          </button>
          <h2 id="pending-title" className="min-w-0 flex-1 truncate text-[17px]">
            {bill ? <span className="num">P-{bill.number} ပြင်မယ်</span> : "Pending ထားမယ်"}
          </h2>
          {bill ? (
            <a
              href={`/app/print/${bill.id}`}
              target="_blank"
              rel="noopener"
              title="သိမ်းထားတဲ့ ဘေလ်ကို ထုတ်မယ်"
              className="flex h-11 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold text-ink-dim hover:bg-[#f6f4f5]"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z" />
              </svg>
              <span className="max-sm:sr-only">Print</span>
            </a>
          ) : null}
          {bill ? (
            <button
              type="button"
              onClick={remove}
              disabled={working}
              aria-busy={busy === "del"}
              className="flex h-11 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
            >
              {busy === "del" ? <Spinner className="h-4 w-4" /> : null}
              ဖျက်မယ်
            </button>
          ) : null}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
          {/* items */}
          <section aria-label="ပစ္စည်းများ">
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="text-[13.5px] font-semibold">
                ပစ္စည်း <span className="num font-normal text-ink-dim">({count})</span>
              </h3>
            </div>
            {lines.length ? (
              <ul className="divide-y divide-black/[.05] rounded-2xl ring-1 ring-black/[.06]">
                {lines.map((l) => {
                  const over = l.stockKey ? usedOf(l.stockKey) > stockOf(l.stockKey) : false;
                  return (
                    <li key={l.key} className="flex items-center gap-3 px-3 py-2.5">
                      <ItemThumb src={l.imageUrl} name={l.name} size={44} className="rounded-xl ring-1 ring-black/[.05]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold">{l.name}</p>
                        <p className="truncate text-[12.5px] text-ink-dim">
                          {l.sub ? `${l.sub} · ` : ""}
                          <span className="num">{m.fmt(l.price)}</span> / {l.unit}
                        </p>
                        {over ? <p className="text-[12px] font-semibold text-red-700">Stock မလောက်ပါ — ငွေရှင်းချိန် စစ်မယ်</p> : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setQty(l.key, l.qty - 1)}
                          aria-label={`${l.name} တစ်ခု လျှော့`}
                          className="grid h-11 w-11 place-items-center rounded-xl bg-[#f6f4f5] text-[18px] font-semibold hover:bg-[#efeaec]"
                        >
                          {l.qty === 1 ? (
                            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] text-red-600" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                            </svg>
                          ) : (
                            "−"
                          )}
                        </button>
                        <span className="num w-8 text-center text-[15px] font-bold" aria-label={`${l.name} အရေအတွက်`}>
                          {l.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty(l.key, l.qty + 1)}
                          aria-label={`${l.name} တစ်ခု တိုး`}
                          className="grid h-11 w-11 place-items-center rounded-xl bg-[#f6f4f5] text-[18px] font-semibold hover:bg-[#efeaec]"
                        >
                          +
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-2xl bg-[#faf7f8] px-4 py-6 text-center text-[13.5px] text-ink-dim">ပစ္စည်း မရှိသေးပါ — အောက်မှာ ရှာပြီး ထည့်ပါ</p>
            )}

            {/* add more */}
            <div className="relative mt-2.5">
              <input
                type="search"
                value={q}
                onChange={(e) => (setQ(e.target.value), setChoosing(null))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && hits.length) {
                    e.preventDefault();
                    pick(hits[0]);
                  }
                }}
                placeholder="+ ပစ္စည်း ထပ်ထည့်မယ် (နာမည် / barcode)"
                aria-label="ပစ္စည်း ထပ်ထည့်ရန် ရှာမယ်"
                autoComplete="off"
                enterKeyHint="search"
                className="h-12 w-full rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
              />
              {q.trim() && !choosing ? (
                <ul className="mt-1.5 overflow-hidden rounded-xl ring-1 ring-black/10">
                  {hits.length ? (
                    hits.map((it) => (
                      <li key={it.id}>
                        <button type="button" onClick={() => pick(it)} className="flex min-h-12 w-full items-center gap-3 px-3 py-1.5 text-left hover:bg-[#f6f4f5]">
                          <ItemThumb src={it.imageUrl} name={it.name} size={36} className="rounded-lg" />
                          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{it.name}</span>
                          <span className="num shrink-0 text-[13px] text-ink-dim">{it.variants.length ? `${it.variants.length} မျိုး` : m.fmt(it.price)}</span>
                        </button>
                      </li>
                    ))
                  ) : (
                    <li className="px-3 py-2.5 text-[13.5px] text-ink-dim">ရှာမတွေ့ပါ</li>
                  )}
                </ul>
              ) : null}
              {choosing ? <Choose item={choosing} onAdd={add} onCancel={() => setChoosing(null)} /> : null}
            </div>
          </section>

          {/* customer */}
          <CustomerPick customers={customers} value={cust} onChange={setCust} newCust={newCust} setNewCust={setNewCust} required={false} />
          {!cust && !newCust ? (
            <div className="-mt-2">
              <label htmlFor="pending-name" className="mb-1.5 block text-[13.5px] font-semibold">
                ဒါမှမဟုတ် အမှတ်အသား <span className="font-normal text-ink-dim">(မထည့်လည်း ရ)</span>
              </label>
              <input
                id="pending-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ဥပမာ — စားပွဲ ၃၊ ကိုအောင် ဖုန်းမှာ"
                autoComplete="off"
                maxLength={60}
                className="h-12 w-full rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
              />
            </div>
          ) : null}

          {/* bill: discount + extras + note */}
          <section className="rounded-2xl bg-[#faf7f8] p-3.5 ring-1 ring-black/[.04]" aria-label="ဘေလ်">
            <div className="flex items-center justify-between text-[14px]">
              <span className="text-ink-dim">စုစုပေါင်း</span>
              <span className="num font-semibold">{m.fmt(subtotal)}</span>
            </div>
            {canDiscount ? (
              <div className="mt-2 flex items-center justify-between gap-3 text-[14px]">
                <label htmlFor="pending-discount" className="text-ink-dim">
                  လျှော့ဈေး
                </label>
                <MoneyText
                  id="pending-discount"
                  value={discount}
                  blankZero
                  max={1_000_000_000}
                  placeholder="0"
                  onValue={setDiscount}
                  className="num h-11 w-32 rounded-xl bg-white px-3 text-right text-[16px] font-semibold outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
                />
              </div>
            ) : disc ? (
              <div className="mt-2 flex items-center justify-between text-[14px]">
                <span className="text-ink-dim">လျှော့ဈေး</span>
                <span className="num font-semibold">−{m.fmt(disc)}</span>
              </div>
            ) : null}

            {extras.length ? (
              <ul className="mt-2.5 space-y-2">
                {extras.map((x) => (
                  <li key={x.key} className="grid grid-cols-[minmax(0,1fr)_7.5rem_2.75rem] items-center gap-2">
                    <input
                      value={x.label}
                      onChange={(e) => setExtras((xs) => xs.map((y) => (y.key === x.key ? { ...y, label: e.target.value.slice(0, 40) } : y)))}
                      aria-label="အပိုကုန်ကျစရိတ် အမည်"
                      placeholder="အမည်"
                      data-pextra-label={x.key}
                      className="h-11 w-full min-w-0 rounded-xl bg-white px-3 text-[16px] outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
                    />
                    <MoneyText
                      value={x.amount}
                      blankZero
                      max={m.of(10_000_000)}
                      onValue={(v) => setExtras((xs) => xs.map((y) => (y.key === x.key ? { ...y, amount: v } : y)))}
                      aria-label={`${x.label || "အပိုကုန်ကျစရိတ်"} ပမာဏ`}
                      placeholder="0"
                      data-pextra={x.key}
                      className="num h-11 w-full rounded-xl bg-white px-3 text-right text-[16px] font-semibold outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
                    />
                    <button
                      type="button"
                      onClick={() => setExtras((xs) => xs.filter((y) => y.key !== x.key))}
                      aria-label={`${x.label || "အပိုကုန်ကျစရိတ်"} ဖယ်မယ်`}
                      className="grid h-11 w-11 place-items-center rounded-xl text-red-600 hover:bg-red-50"
                    >
                      {X}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {extras.length < 6 ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="mr-0.5 text-[12.5px] font-semibold text-ink-dim">+ အပိုကုန်ကျစရိတ်</span>
                {[...till.extras, { label: "", amount: 0, delivery: undefined }].map((p) => (
                  <button
                    key={p.label || "_other"}
                    type="button"
                    onClick={() => {
                      const key = Date.now();
                      setExtras((xs) => [...xs, { key, label: p.label, amount: p.amount, ...(p.delivery ? { delivery: true } : {}) }]);
                      if (!p.amount || !p.label) requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-pextra${p.label ? "" : "-label"}="${key}"]`)?.focus());
                    }}
                    className="h-11 whitespace-nowrap rounded-full bg-white px-3.5 text-[13.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]"
                  >
                    {p.label || "အခြား"}
                    {p.amount ? <span className="num ml-1 font-normal text-ink-dim">{m.fmt(p.amount)}</span> : null}
                  </button>
                ))}
              </div>
            ) : null}

            <label className="mt-3 block">
              <span className="mb-1 block text-[12.5px] font-semibold text-ink-dim">မှတ်ချက် (ပြေစာမှာ ပါမယ်)</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={300}
                placeholder="ဥပမာ — ညနေ လာယူမယ်၊ လိပ်စာ…"
                className="w-full resize-none rounded-xl bg-white px-3 py-2.5 text-[16px] leading-relaxed outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
              />
            </label>
          </section>

          <p className="rounded-2xl bg-amber-50 px-4 py-2.5 text-[13px] leading-[1.6] text-amber-900">Pending ထားတုန်း stock မဖြတ်သေးပါ — ငွေရှင်းမှ ဖြတ်မယ်။</p>

          {error ? (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
              {error}
            </p>
          ) : null}
        </div>

        <div className="space-y-2.5 border-t border-black/[.06] px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <div className="flex items-baseline justify-between">
            <span className="text-[15px] font-semibold">ကျသင့်ငွေ</span>
            <span className="num text-[24px] font-bold leading-tight">
              {m.fmt(total)} <span className="text-[13px] font-semibold text-ink-dim">{m.unit}</span>
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => save("close")}
              disabled={working}
              aria-busy={busy === "save"}
              className={`flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-[15px] font-semibold disabled:cursor-wait disabled:opacity-70 ${bill ? "shrink-0 px-4 ring-1 ring-black/10 hover:bg-[#f6f4f5]" : "btn-primary flex-1"}`}
            >
              {busy === "save" ? <Spinner className="h-5 w-5" /> : null}
              {bill ? "သိမ်းမယ်" : "Pending ထားမယ်"}
            </button>
            {bill ? (
              <button
                type="button"
                onClick={() => save("pay")}
                disabled={working || !lines.length}
                aria-busy={busy === "pay"}
                className="btn-primary flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:cursor-wait disabled:opacity-70"
              >
                {busy === "pay" ? <Spinner className="h-5 w-5" /> : null}
                ငွေရှင်းမယ်
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Variant / pack-unit choice for an item added from the editor's search. */
function Choose({ item, onAdd, onCancel }: { item: CatalogRow; onAdd: (item: CatalogRow, variantId: string | null, unitId: string | null) => void; onCancel: () => void }) {
  const m = useMoney();
  const [variantId, setVariantId] = useState<string | null>(item.variants.length === 1 ? item.variants[0].id : null);
  const [unitId, setUnitId] = useState<string | null>(null);
  const ready = !item.variants.length || variantId;
  return (
    <div className="mt-1.5 space-y-2.5 rounded-xl bg-white p-3 ring-1 ring-black/10">
      <p className="truncate text-[14px] font-semibold">{item.name}</p>
      {item.variants.length ? (
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="အမျိုးအစား">
          {item.variants.map((v) => (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={variantId === v.id}
              onClick={() => setVariantId(v.id)}
              className="h-11 whitespace-nowrap rounded-full px-3.5 text-[13.5px] font-semibold ring-1 ring-black/10 aria-checked:bg-pink-50 aria-checked:ring-2 aria-checked:ring-pink-500"
            >
              {v.values.join(" / ")} <span className="num font-normal text-ink-dim">{m.fmt(v.price ?? item.price)}</span>
            </button>
          ))}
        </div>
      ) : null}
      {item.units.length ? (
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="ယူနစ်">
          {[{ id: null as string | null, name: item.unit }, ...item.units.map((u) => ({ id: u.id ?? null, name: `${u.name} (${u.factor} ${item.unit})` }))].map((u) => (
            <button
              key={u.id ?? "_base"}
              type="button"
              role="radio"
              aria-checked={unitId === u.id}
              onClick={() => setUnitId(u.id)}
              className="h-11 whitespace-nowrap rounded-full px-3.5 text-[13.5px] font-semibold ring-1 ring-black/10 aria-checked:bg-pink-50 aria-checked:ring-2 aria-checked:ring-pink-500"
            >
              {u.name}
            </button>
          ))}
        </div>
      ) : null}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="h-11 rounded-full px-3 text-[13.5px] font-semibold text-ink-dim hover:bg-[#f6f4f5]">
          မထည့်တော့ဘူး
        </button>
        <button
          type="button"
          onClick={() => onAdd(item, variantId, unitId)}
          disabled={!ready}
          className="btn-primary h-11 flex-1 rounded-full px-4 text-[14px] font-semibold disabled:opacity-50"
        >
          ထည့်မယ်
        </button>
      </div>
    </div>
  );
}
