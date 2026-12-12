"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MethodMark, METHODS } from "@/app/_components/payment-method";
import { Spinner } from "@/app/_components/ui/spinner";
import type { PaymentMethod } from "@/lib/db/schema";
import { PACKAGE_NAME, PERIODS, perMonth, periodLabel, STANDARD_PERIOD, type PackagePrices, type Period } from "@/lib/pricing";
import { btnGhost, btnPrimary, ConfirmSheet, ErrorText, input, Sheet } from "../shops/[id]/detail-client";
import Link from "next/link";
import { INVOICE_DUE_DAYS } from "@/lib/invoice-format";
import { NewBranchButton } from "../shops/new-branch";
import { issueInvoice, recordPayment, savePackagePrices, undoLastPayment, type BillingResult, type IssueResult } from "./actions";

const fmt = (n: number) => new Intl.NumberFormat("en-US").format(n);
const digits = (t: string) => t.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/\D/g, "");
const fmtDay = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

/** `prices`: kyat per period (3 / 6 / 12 months). */
type ShopRef = { id: string; name: string; prices: PackagePrices; paidUntil: string | null };
/** Kyat for `months` at the package price (whole packages come out exact). */
const packageLine = (prices: PackagePrices, m: Period) => `${PACKAGE_NAME} · ${periodLabel(m)} ${fmt(prices[m])} ကျပ် (တစ်လ ${fmt(perMonth(prices[m], m))})`;

/** "ငွေရပြီ": record a plan payment for one shop. */
export function RecordPaymentButton({ shop, full }: { shop: ShopRef; full?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${btnPrimary} ${full ? "h-12 w-full text-[15px]" : ""}`}>
        ငွေရပြီ
      </button>
      {open ? <PaySheet shop={shop} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function PaySheet({ shop, onClose }: { shop: ShopRef; onClose: () => void }) {
  const router = useRouter();
  const [months, setMonths] = useState<Period>(STANDARD_PERIOD);
  const [amountT, setAmountT] = useState(String(shop.prices[STANDARD_PERIOD]));
  const [touched, setTouched] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("kbzpay");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [res, setRes] = useState<BillingResult | null>(null);
  const [pending, start] = useTransition();
  // fixed when the sheet opens (render must stay pure)
  const [now] = useState(() => Date.now());
  const amount = Number(digits(amountT) || 0);
  const err = res && !res.ok ? res : null;

  const pickMonths = (m: Period) => {
    setMonths(m);
    // follow the package price until the admin types their own amount
    if (!touched) setAmountT(String(shop.prices[m]));
    setRes(null);
  };
  const save = () =>
    start(async () => {
      const r = await recordPayment(shop.id, { months, amount, method, reference, note });
      setRes(r);
      if (r.ok) router.refresh();
    });

  if (res?.ok) {
    return (
      <Sheet title="ငွေရတာ မှတ်ပြီးပါပြီ" onClose={onClose}>
        <div className="rounded-2xl bg-emerald-50 p-4 text-[14.5px] leading-[1.7] text-emerald-900">
          <b>{shop.name}</b> — <span className="num">{fmtDay(res.paidUntil)}</span> အထိ သုံးလို့ရပါပြီ။
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row-reverse">
          <Link href={`/admin/invoices/${res.invoiceId}`} data-autofocus className={`${btnPrimary} h-12 flex-1 text-[15px]`}>
            Invoice (PDF) ကြည့်မယ်
          </Link>
          <button type="button" onClick={onClose} className={`${btnGhost} h-12 flex-1 text-[15px]`}>
            ပြီးပြီ
          </button>
        </div>
      </Sheet>
    );
  }

  const startAt = shop.paidUntil && Date.parse(shop.paidUntil) > now ? new Date(shop.paidUntil) : new Date(now);
  const until = new Date(startAt);
  until.setMonth(until.getMonth() + months);

  return (
    <Sheet title={`ငွေရပြီ · ${shop.name}`} onClose={onClose} busy={pending}>
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-[14px] font-semibold">ဘယ်နှလ စာလဲ</p>
          <div role="radiogroup" aria-label="လ" className="grid grid-cols-3 gap-2">
            {PERIODS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={months === m}
                onClick={() => pickMonths(m)}
                className={`h-12 rounded-2xl text-[15px] font-semibold ring-1 ${months === m ? "bg-pink-50 ring-2 ring-pink-500" : "ring-black/10 hover:bg-[#fcf8fa]"}`}
              >
                {periodLabel(m)}
              </button>
            ))}
          </div>
          <p className="num mt-2 text-[13px] text-ink-dim">
            {fmtDay(until.toISOString())} အထိ · {packageLine(shop.prices, months)}
          </p>
        </div>

        <div>
          <label htmlFor="pay-amount" className="mb-2 block text-[14px] font-semibold">
            ရတဲ့ငွေ
          </label>
          <div className="relative">
            <input
              id="pay-amount"
              value={amountT ? fmt(Number(digits(amountT))) : ""}
              onChange={(e) => (setTouched(true), setAmountT(digits(e.target.value)), setRes(null))}
              inputMode="numeric"
              autoComplete="off"
              aria-invalid={err?.field === "amount" || undefined}
              className={`num ${input} pr-16 text-right text-[18px] font-bold`}
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-ink-dim">ကျပ်</span>
          </div>
          {err?.field === "amount" ? <ErrorText>{err.error}</ErrorText> : null}
        </div>

        <div>
          <p className="mb-2 text-[14px] font-semibold">ဘယ်လို ပေးလဲ</p>
          <div role="radiogroup" aria-label="ငွေပေးနည်း" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={method === m.id}
                onClick={() => (setMethod(m.id), setRes(null))}
                className={`flex h-12 items-center gap-2 rounded-2xl px-3 text-[14px] font-semibold ring-1 ${method === m.id ? "bg-pink-50 ring-2 ring-pink-500" : "ring-black/10 hover:bg-[#fcf8fa]"}`}
              >
                <MethodMark id={m.id} size={26} />
                <span className="truncate">{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="pay-ref" className="mb-2 block text-[14px] font-semibold">
            ငွေလွှဲ နံပါတ် <span className="font-normal text-ink-dim">(ရှိရင်)</span>
          </label>
          <input id="pay-ref" value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" className={`num ${input}`} />
        </div>
        <div>
          <label htmlFor="pay-note" className="mb-2 block text-[14px] font-semibold">
            မှတ်ချက် <span className="font-normal text-ink-dim">(ရှိရင်)</span>
          </label>
          <input id="pay-note" value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" className={input} />
        </div>

        {err && err.field !== "amount" ? <ErrorText>{err.error}</ErrorText> : null}
        <button type="button" onClick={save} disabled={pending || amount <= 0} aria-busy={pending} className={`${btnPrimary} h-12 w-full text-[15px]`}>
          {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
          {fmt(amount)} ကျပ် ရပြီ — မှတ်မယ်
        </button>
      </div>
    </Sheet>
  );
}

/** Undo the latest payment of a shop (typing mistakes). */
export function UndoPaymentButton({ shopId, label }: { shopId: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${btnGhost} h-11 text-red-700`}>
        နောက်ဆုံး မှတ်တမ်း ဖျက်မယ်
      </button>
      {open ? (
        <ConfirmSheet
          title="ငွေရတဲ့ မှတ်တမ်း ဖျက်မယ်"
          body={<>{label} ကို ဖျက်မယ်။ သုံးလို့ရတဲ့ ရက်က အရင်အတိုင်း ပြန်ဖြစ်သွားမယ်။ ဆိုင်ကို ဖွင့်ထားတာကိုတော့ မပိတ်ပါ။</>}
          confirmLabel="ဖျက်မယ်"
          danger
          run={() => undoLastPayment(shopId)}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/* ---------- package price ---------- */

export function PackagePriceButton({ prices }: { prices: PackagePrices }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btnGhost}>
        ဈေး ပြင်မယ်
      </button>
      {open ? <PricesSheet prices={prices} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function PricesSheet({ prices, onClose }: { prices: PackagePrices; onClose: () => void }) {
  const router = useRouter();
  const [vals, setVals] = useState(() => Object.fromEntries(PERIODS.map((p) => [p, String(prices[p])])) as Record<Period, string>);
  const [err, setErr] = useState<{ error: string; field?: number } | null>(null);
  const [pending, start] = useTransition();
  const num = (p: Period) => Number(digits(vals[p]) || 0);

  function save() {
    setErr(null);
    start(async () => {
      const r = await savePackagePrices(Object.fromEntries(PERIODS.map((p) => [p, num(p)])));
      if (!r.ok) return setErr(r);
      router.refresh();
      onClose();
    });
  }

  return (
    <Sheet title="Package ဈေး" onClose={onClose} busy={pending}>
      <div className="space-y-4">
        {PERIODS.map((p) => (
          <div key={p}>
            <label htmlFor={`price-${p}`} className="mb-1.5 block text-[14px] font-semibold">
              {periodLabel(p)} စာ
            </label>
            <div className="relative">
              <input
                id={`price-${p}`}
                inputMode="numeric"
                autoComplete="off"
                value={vals[p] ? fmt(num(p)) : ""}
                onChange={(e) => setVals((v) => ({ ...v, [p]: digits(e.target.value) }))}
                className={`${input} num pr-14`}
                aria-invalid={err?.field === p || undefined}
                aria-describedby={`price-${p}-month`}
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-ink-dim">ကျပ်</span>
            </div>
            <p id={`price-${p}-month`} className="num mt-1.5 text-[13px] text-ink-dim">
              တစ်လ {fmt(perMonth(num(p), p))} ကျပ်နှုန်း
            </p>
            {err?.field === p ? <ErrorText>{err.error}</ErrorText> : null}
          </div>
        ))}
        {err && !err.field ? <ErrorText>{err.error}</ErrorText> : null}
        <p className="rounded-2xl bg-[#f7f4f5] px-3.5 py-3 text-[13.5px] leading-[1.7] text-ink-dim">
          Website ရဲ့ ဈေးနှုန်း၊ “ငွေရပြီ” / Invoice မှာ ဖြည့်ပေးတဲ့ ပမာဏ၊ လစဉ်ဝင်ငွေ တွက်ချက်မှုတွေမှာ ဈေးအသစ်ကို သုံးမယ်။ မှတ်ပြီးသား ငွေရတဲ့ မှတ်တမ်းတွေ မပြောင်းပါ။
        </p>
        <button type="button" onClick={save} disabled={pending} aria-busy={pending} className={`${btnPrimary} h-12 w-full text-[15px]`}>
          {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
          သိမ်းမယ်
        </button>
      </div>
    </Sheet>
  );
}

/* ---------- issue invoice ---------- */

/** "Invoice ထုတ်မယ်": bill a shop for its package, then open the invoice to print / send. */
export function IssueInvoiceButton({ shop, primary, full }: { shop: Omit<ShopRef, "paidUntil">; primary?: boolean; full?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${primary ? btnPrimary : btnGhost} ${full ? "h-12 w-full text-[15px]" : ""}`}>
        Invoice ထုတ်မယ်
      </button>
      {open ? <InvoiceSheet shop={shop} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function InvoiceSheet({ shop, onClose }: { shop: Omit<ShopRef, "paidUntil">; onClose: () => void }) {
  const router = useRouter();
  const [months, setMonths] = useState<Period>(STANDARD_PERIOD);
  const [amountT, setAmountT] = useState(String(shop.prices[STANDARD_PERIOD]));
  const [touched, setTouched] = useState(false);
  const [due, setDue] = useState<number>(7);
  const [note, setNote] = useState("");
  const [res, setRes] = useState<IssueResult | null>(null);
  const [pending, start] = useTransition();
  const amount = Number(digits(amountT) || 0);
  const err = res && !res.ok ? res : null;

  const pickMonths = (m: Period) => {
    setMonths(m);
    if (!touched) setAmountT(String(shop.prices[m]));
  };
  const save = () =>
    start(async () => {
      const r = await issueInvoice(shop.id, { months, amount, dueDays: due, note });
      setRes(r);
      if (r.ok) router.push(`/admin/invoices/${r.id}`);
    });

  return (
    <Sheet title={`Invoice · ${shop.name}`} onClose={onClose} busy={pending}>
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-[14px] font-semibold">ဘယ်နှလ စာ</p>
          <div role="radiogroup" aria-label="လ" className="grid grid-cols-3 gap-2">
            {PERIODS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={months === m}
                onClick={() => pickMonths(m)}
                className={`h-12 rounded-2xl text-[15px] font-semibold ring-1 ${months === m ? "bg-pink-50 ring-2 ring-pink-500" : "ring-black/10 hover:bg-[#fcf8fa]"}`}
              >
                {periodLabel(m)}
              </button>
            ))}
          </div>
          <p className="num mt-2 text-[13px] text-ink-dim">
            {packageLine(shop.prices, months)}
          </p>
        </div>

        <div>
          <label htmlFor="inv-amount" className="mb-1.5 block text-[14px] font-semibold">
            ပေးရမယ့်ငွေ
          </label>
          <div className="relative">
            <input
              id="inv-amount"
              inputMode="numeric"
              autoComplete="off"
              value={amountT ? fmt(Number(digits(amountT))) : ""}
              onChange={(e) => {
                setTouched(true);
                setAmountT(digits(e.target.value));
              }}
              className={`${input} num pr-14`}
              aria-invalid={err?.field === "amount" || undefined}
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-ink-dim">ကျပ်</span>
          </div>
          {err?.field === "amount" ? <ErrorText>{err.error}</ErrorText> : <p className="mt-1.5 text-[13px] text-ink-dim">လျှော့ပေးရင် ဒီမှာ ပြင်ပါ။ Invoice မှာ လျှော့ဈေး ပြမယ်။</p>}
        </div>

        <div>
          <p className="mb-2 text-[14px] font-semibold">ဘယ်နေ့အထိ ပေးရမလဲ</p>
          <div role="radiogroup" aria-label="ပေးရမယ့်ရက်" className="grid grid-cols-3 gap-2">
            {INVOICE_DUE_DAYS.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={due === d}
                onClick={() => setDue(d)}
                className={`h-12 rounded-2xl text-[15px] font-semibold ring-1 ${due === d ? "bg-pink-50 ring-2 ring-pink-500" : "ring-black/10 hover:bg-[#fcf8fa]"}`}
              >
                {d} ရက်
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="inv-note" className="mb-1.5 block text-[14px] font-semibold">
            မှတ်ချက် <span className="font-normal text-ink-dim">(Invoice မှာ ပေါ်မယ်)</span>
          </label>
          <textarea
            id="inv-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="ဥပမာ – KBZPay 09xxxxxxxxx (EasyPOS) သို့ လွှဲပေးပါ"
            className={`${input} h-auto py-3 leading-relaxed`}
          />
        </div>

        {err && err.field !== "amount" ? <ErrorText>{err.error}</ErrorText> : null}
        <button type="button" onClick={save} disabled={pending || res?.ok} aria-busy={pending || res?.ok} className={`${btnPrimary} h-12 w-full text-[15px]`}>
          {pending || res?.ok ? <Spinner className="h-[18px] w-[18px]" /> : null}
          Invoice ထုတ်မယ်
        </button>
      </div>
    </Sheet>
  );
}

/* ---------- find any shop ---------- */

export type AnyShop = { id: string; name: string; statusLabel: string; ownerEmail: string; prices: PackagePrices; paidUntil: string | null; branch: boolean };

/** Search every shop by name or owner email, then take a payment or send an invoice. */
export function ShopFinder({ shops, detailLinks = false }: { shops: AnyShop[]; detailLinks?: boolean }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const hits = needle ? shops.filter((s) => s.name.toLowerCase().includes(needle) || s.ownerEmail.includes(needle)).slice(0, 8) : [];
  return (
    <div>
      <label htmlFor="shop-find" className="sr-only">
        ဆိုင် ရှာမယ်
      </label>
      <input
        id="shop-find"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="ဆိုင်နာမည် / email နဲ့ ရှာမယ်"
        autoComplete="off"
        className={input}
      />
      {needle ? (
        hits.length === 0 ? (
          <p className="mt-3 text-[14px] text-ink-dim">ကိုက်တဲ့ ဆိုင် မရှိပါ။</p>
        ) : (
          <ul className="mt-2 divide-y divide-black/[.05]">
            {hits.map((s) => (
              <li key={s.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{s.name}</p>
                  <p className="truncate text-[13px] text-ink-dim">
                    {s.branch ? "ဆိုင်ခွဲ · " : ""}
                    {s.ownerEmail} · {s.statusLabel}
                    {s.paidUntil ? <span className="num"> · {fmtDay(s.paidUntil)} အထိ</span> : null}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                  <IssueInvoiceButton shop={s} />
                  <RecordPaymentButton shop={s} />
                  <NewBranchButton
                    parentId={s.id}
                    ownerEmail={s.ownerEmail}
                    prices={s.prices}
                    detailLinks={detailLinks}
                    className="col-span-2 inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold text-pink-700 ring-1 ring-black/10 hover:bg-pink-50"
                  />
                </div>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
