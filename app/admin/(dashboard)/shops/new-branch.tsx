"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { DEMO_DAYS } from "@/lib/shop-labels";
import type { PackagePrices } from "@/lib/pricing";
import { InvoiceSheet } from "../billing/billing-client";
import { createBranch, type CreateBranchResult } from "./branch-actions";

type Opened = { id: string; name: string };

/**
 * "ဆိုင်ခွဲ ထပ်ဖွင့်မယ်": a new full shop on the same owner login, billed its
 * own package. `prices` (kyat per period) turns on "Invoice ထုတ်မယ်" once it is open;
 * `detailLinks` (admins) adds a link to the new branch's page.
 */
export function NewBranchButton({
  parentId,
  ownerEmail,
  prices,
  detailLinks = false,
  className,
}: {
  parentId: string;
  ownerEmail: string;
  prices?: PackagePrices;
  detailLinks?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [bill, setBill] = useState<Opened | null>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-pink-700 ring-1 ring-black/10 hover:bg-pink-50"
        }
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        ဆိုင်ခွဲ ထပ်ဖွင့်မယ်
      </button>
      {open ? (
        <BranchSheet
          parentId={parentId}
          ownerEmail={ownerEmail}
          detailLinks={detailLinks}
          onClose={() => setOpen(false)}
          onInvoice={
            prices
              ? (s) => {
                  setOpen(false);
                  setBill(s);
                }
              : undefined
          }
        />
      ) : null}
      {bill && prices ? <InvoiceSheet shop={{ id: bill.id, name: bill.name, prices }} onClose={() => setBill(null)} /> : null}
    </>
  );
}

function BranchSheet({
  parentId,
  ownerEmail,
  detailLinks,
  onClose,
  onInvoice,
}: {
  parentId: string;
  ownerEmail: string;
  detailLinks: boolean;
  onClose: () => void;
  onInvoice?: (s: Opened) => void;
}) {
  const router = useRouter();
  const create = useMemo(() => createBranch.bind(null, parentId), [parentId]);
  const [state, action, pending] = useActionState<CreateBranchResult | null, FormData>(create, null);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, pending]);

  function done() {
    router.refresh();
    onClose();
  }

  const err = state && !state.ok ? state : null;
  const fieldErr = (f: string) => (err?.field === f ? err.error : null);
  const v = err?.values;
  const seg =
    "grid h-11 place-items-center rounded-xl text-[13.5px] font-semibold text-ink-dim transition-colors peer-checked:bg-white peer-checked:text-pink-700 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-pink-400";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="new-branch-title">
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && (state?.ok ? done() : onClose())} className="absolute inset-0 bg-[#141012]/50 backdrop-blur-[2px]" />

      <div className="relative max-h-[92svh] w-full overflow-y-auto rounded-t-[28px] bg-white shadow-[0_-20px_60px_-20px_rgba(0,0,0,.4)] sm:max-w-[560px] sm:rounded-[28px]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-black/[.06] bg-white px-6 py-4">
          <h2 id="new-branch-title" className="text-[18px]">
            {state?.ok ? "ဆိုင်ခွဲ ဖွင့်ပြီးပါပြီ" : "ဆိုင်ခွဲ ထပ်ဖွင့်မယ်"}
          </h2>
          <button
            type="button"
            onClick={() => (state?.ok ? done() : !pending && onClose())}
            aria-label="ပိတ်မယ်"
            className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-pink-50 hover:text-pink-600"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {state?.ok ? (
          <div className="px-6 pb-6 pt-5">
            <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-800">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <div className="text-[14.5px] leading-[1.7]">
                <p>
                  <b>{state.shopName}</b> ကို ဖွင့်ပြီးပါပြီ။
                  {state.copied ? ` ပစ္စည်း ${state.copied} မျိုး copy ကူးပြီး (stock 0 နဲ့)။` : ""}
                </p>
                <p className="mt-1 text-[13.5px]">
                  ဆိုင်ရှင်က login အဟောင်း (<span className="num">{ownerEmail}</span>) နဲ့ပဲ ဝင်ပြီး ညာဘက်အပေါ် profile menu ထဲက “ဆိုင် ပြောင်းမယ်” ကနေ ရွေးရပါမယ်။
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              {detailLinks ? (
                <Link href={`/admin/shops/${state.shopId}`} onClick={onClose} className="grid h-12 place-items-center rounded-full px-6 text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2]">
                  ဆိုင်ခွဲ ကြည့်မယ်
                </Link>
              ) : null}
              {onInvoice ? (
                <button
                  type="button"
                  onClick={() => {
                    router.refresh();
                    onInvoice({ id: state.shopId, name: state.shopName });
                  }}
                  className="btn-primary h-12 rounded-full px-6 text-[15px] font-semibold"
                >
                  Invoice ထုတ်မယ်
                </button>
              ) : null}
              <button type="button" onClick={done} className={`h-12 rounded-full px-8 text-[15px] font-semibold ${onInvoice ? "ring-1 ring-black/10 hover:bg-[#f4f1f2]" : "btn-primary"}`}>
                ပြီးပြီ
              </button>
            </div>
          </div>
        ) : (
          <form key={JSON.stringify(v ?? {})} action={action} className="space-y-6 px-6 pb-6 pt-5" noValidate>
            <p className="rounded-2xl bg-sky-50 px-4 py-3 text-[13.5px] leading-[1.7] text-sky-900">
              ဆိုင်ခွဲက ဆိုင်တစ်ဆိုင် အပြည့်ပါ — ကိုယ်ပိုင် stock၊ ဝန်ထမ်း၊ အရောင်း၊ package ကြေး သီးသန့်။ ဆိုင်ရှင် login ကတော့ တစ်ခုတည်း။
            </p>

            <label className="block">
              <span className="mb-2 block text-[14px] font-semibold">ဆိုင်ခွဲ နာမည်</span>
              <input ref={firstField} name="name" defaultValue={v?.name} required placeholder="ဥပမာ ရွှေ ကုန်စုံ (လှိုင်)" className={input} />
              {fieldErr("name") ? <ErrorText>{fieldErr("name")}</ErrorText> : null}
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-[14px] font-semibold">ဖုန်း (မဖြစ်မနေ မဟုတ်)</span>
                <input name="phone" defaultValue={v?.phone} type="tel" inputMode="tel" placeholder="09 xxx xxx xxx" autoComplete="off" className={input} />
                {fieldErr("phone") ? <ErrorText>{fieldErr("phone")}</ErrorText> : null}
              </label>
              <label className="block">
                <span className="mb-2 block text-[14px] font-semibold">လိပ်စာ (မဖြစ်မနေ မဟုတ်)</span>
                <input name="address" defaultValue={v?.address} placeholder="မြို့နယ်၊ လမ်း" autoComplete="off" className={input} />
              </label>
            </div>

            <fieldset>
              <legend className="mb-2 text-[14px] font-semibold">စတင်ပုံ</legend>
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
                {[
                  ["active", "တန်းဖွင့်"],
                  ["demo", `Demo ${DEMO_DAYS} ရက်`],
                ].map(([val, l], i) => (
                  <label key={val} className="cursor-pointer">
                    <input type="radio" name="startAs" value={val} defaultChecked={v ? v.startAs === val : i === 0} className="peer sr-only" />
                    <span className={seg}>{l}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl bg-[#faf8f9] p-4 ring-1 ring-black/[.05]">
              <input type="checkbox" name="copy" defaultChecked={v ? v.copy === "on" : true} className="mt-0.5 h-5 w-5 shrink-0 accent-pink-600" />
              <span className="text-[14px] leading-[1.7]">
                <span className="block font-semibold">ပင်မဆိုင်က ပစ္စည်းစာရင်း copy ယူမယ်</span>
                <span className="block text-[13px] text-ink-dim">အမျိုးအစား၊ ပစ္စည်း၊ ဈေး၊ ဝယ်ရင်း၊ size/အရောင်၊ ယူနစ်။ Stock က 0 ကစမယ်။ ဆက်တင် (ပြေစာ၊ ငွေပေးနည်း) ကိုတော့ အမြဲ copy ယူတယ်။</span>
              </span>
            </label>

            {err && !err.field ? <ErrorText>{err.error}</ErrorText> : null}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} disabled={pending} className="h-12 rounded-full px-6 text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2] disabled:opacity-50">
                မလုပ်တော့ဘူး
              </button>
              <button
                type="submit"
                disabled={pending}
                aria-busy={pending}
                className="btn-primary inline-flex h-12 min-w-[11rem] items-center justify-center gap-2.5 rounded-full px-6 text-[15px] font-semibold disabled:cursor-wait disabled:opacity-80"
              >
                {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
                {pending ? "ဖွင့်နေပါတယ်…" : "ဆိုင်ခွဲ ဖွင့်မယ်"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const input =
  "w-full rounded-2xl bg-white px-4 py-3 text-[16px] ring-1 ring-black/10 outline-none transition-shadow placeholder:text-ink-dim/45 focus:ring-2 focus:ring-pink-400";

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <span role="alert" className="mt-1.5 block text-[13px] text-red-600">
      {children}
    </span>
  );
}
