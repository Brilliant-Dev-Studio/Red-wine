"use client";

import { unstable_isUnrecognizedActionError, unstable_rethrow, useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { BUSINESS_TYPES } from "@/lib/db/shop-schema";
import { businessTypeLabel, DEMO_DAYS } from "@/lib/shop-labels";
import type { PackagePrices } from "@/lib/pricing";
import { InvoiceSheet } from "../billing/billing-client";
import { createShop, type CreateShopResult } from "./actions";

type Opened = { id: string; name: string };

/**
 * createShop, but a request that never completes (connection dropped, timeout,
 * page older than the current deployment) becomes a form error. Unhandled, it
 * would replace the whole page with Next's "This page couldn't load".
 */
async function submitShop(prev: CreateShopResult | null, form: FormData): Promise<CreateShopResult> {
  try {
    return await createShop(prev, form);
  } catch (err) {
    unstable_rethrow(err); // redirects from requireAdmin()
    const values: Record<string, string> = {};
    for (const key of ["name", "ownerName", "email", "phone", "businessType", "startAs"]) values[key] = String(form.get(key) ?? "");
    return {
      ok: false,
      values,
      error: unstable_isUnrecognizedActionError(err)
        ? "စနစ်ကို အသစ်တင်ထားပါတယ်။ ဒီစာမျက်နှာကို reload လုပ်ပြီး ပြန်ဖွင့်ပါ။"
        : // The server may have finished before the reply was lost.
          "Server နဲ့ ဆက်သွယ်မှု ပြတ်သွားပါတယ်။ ဆိုင်စာရင်းကို reload လုပ်ကြည့်ပြီး ဆိုင် မရှိသေးမှ ပြန်ဖွင့်ပါ။",
    };
  }
}

const typeIcon: Record<(typeof BUSINESS_TYPES)[number], string> = {
  retail: "M3 4h2l2.2 10.5a1.5 1.5 0 001.5 1.2h8.6a1.5 1.5 0 001.5-1.1L21 8H6.2M9 20h.01M17 20h.01",
  online: "M4 7h16l-1.5 11a2 2 0 01-2 1.7H7.5a2 2 0 01-2-1.7L4 7zM9 7V5a3 3 0 016 0v2",
  service: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 19a6 6 0 0112 0M16 5.5a3 3 0 010 5.5M18 19a6 6 0 00-2.5-4.8",
};

/** `prices` (kyat per period) turns on "Invoice ထုတ်မယ်" after the shop is made. */
export function NewShopButton({ prices }: { prices?: PackagePrices }) {
  const [open, setOpen] = useState(false);
  const [bill, setBill] = useState<Opened | null>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-primary inline-flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        ဆိုင်အသစ်
      </button>
      {open ? (
        <NewShopSheet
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

function NewShopSheet({ onClose, onInvoice }: { onClose: () => void; onInvoice?: (s: Opened) => void }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<CreateShopResult | null, FormData>(submitShop, null);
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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="new-shop-title">
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && onClose()} className="absolute inset-0 bg-[#141012]/50 backdrop-blur-[2px]" />

      <div className="relative max-h-[92svh] w-full overflow-y-auto rounded-t-[28px] bg-white shadow-[0_-20px_60px_-20px_rgba(0,0,0,.4)] sm:max-w-[560px] sm:rounded-[28px]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-black/[.06] bg-white px-6 py-4">
          <h2 id="new-shop-title" className="text-[18px]">
            {state?.ok ? "ဆိုင်ဖွင့်ပြီးပါပြီ" : "ဆိုင်အသစ် ဖွင့်မယ်"}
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
          <Credentials
            shopName={state.shopName}
            email={state.email}
            password={state.password}
            onDone={done}
            onInvoice={
              onInvoice
                ? () => {
                    router.refresh();
                    onInvoice({ id: state.shopId, name: state.shopName });
                  }
                : undefined
            }
          />
        ) : (
          <form key={JSON.stringify(v ?? {})} action={action} className="space-y-6 px-6 pb-6 pt-5" noValidate>
            <Field label="ဆိုင်နာမည်" error={fieldErr("name")}>
              <input ref={firstField} name="name" defaultValue={v?.name} required placeholder="ဥပမာ ရွှေ ကုန်စုံ" className={input} />
            </Field>

            <fieldset>
              <legend className="mb-2 text-[14px] font-semibold">လုပ်ငန်းအမျိုးအစား</legend>
              <div className="grid grid-cols-3 gap-2">
                {BUSINESS_TYPES.map((t, i) => (
                  <label key={t} className="relative cursor-pointer">
                    <input type="radio" name="businessType" value={t} defaultChecked={v ? v.businessType === t : i === 0} className="peer sr-only" />
                    <span className="flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center text-[13px] font-semibold ring-1 ring-black/10 transition-colors peer-checked:bg-pink-50 peer-checked:text-pink-700 peer-checked:ring-2 peer-checked:ring-pink-500 peer-focus-visible:ring-2 peer-focus-visible:ring-pink-400">
                      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d={typeIcon[t]} />
                      </svg>
                      {businessTypeLabel[t]}
                    </span>
                  </label>
                ))}
              </div>
              {fieldErr("businessType") ? <ErrorText>{fieldErr("businessType")}</ErrorText> : null}
            </fieldset>

            <fieldset>
              <legend className="mb-2 text-[14px] font-semibold">စတင်ပုံ</legend>
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
                {[
                  ["demo", `Demo ${DEMO_DAYS} ရက်`],
                  ["active", "တန်းဖွင့်"],
                ].map(([val, l], i) => (
                  <label key={val} className="cursor-pointer">
                    <input type="radio" name="startAs" value={val} defaultChecked={v ? v.startAs === val : i === 0} className="peer sr-only" />
                    <span className="grid h-11 place-items-center rounded-xl text-[13.5px] font-semibold text-ink-dim transition-colors peer-checked:bg-white peer-checked:text-pink-700 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-pink-400">
                      {l}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="rounded-2xl bg-[#faf8f9] p-4 ring-1 ring-black/[.05]">
              <p className="text-[13px] font-semibold text-ink-dim">ပိုင်ရှင် login</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <Field label="ပိုင်ရှင်နာမည်" error={fieldErr("ownerName")}>
                  <input name="ownerName" defaultValue={v?.ownerName} required placeholder="ဥပမာ ဒေါ်ခင်" autoComplete="off" className={input} />
                </Field>
                <Field label="ဖုန်း (မဖြစ်မနေ မဟုတ်)">
                  <input name="phone" defaultValue={v?.phone} type="tel" inputMode="tel" placeholder="09 xxx xxx xxx" autoComplete="off" className={input} />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Login email" error={fieldErr("email")}>
                    <input name="email" defaultValue={v?.email} type="email" inputMode="email" required placeholder="owner@example.com" autoComplete="off" className={input} />
                  </Field>
                </div>
              </div>
              <p className="mt-3 text-[12.5px] text-ink-dim">Password ကို အလိုအလျောက် ထုတ်ပေးပါမယ်။</p>
            </div>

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
                {pending ? "ဖွင့်နေပါတယ်…" : "ဆိုင်ဖွင့်မယ်"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function Credentials({ shopName, email, password, onDone, onInvoice }: { shopName: string; email: string; password: string; onDone: () => void; onInvoice?: () => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  const message = `EasyPOS — ${shopName}\nLogin: ${typeof window !== "undefined" ? window.location.origin : ""}/login\nEmail: ${email}\nPassword: ${password}\n(ပထမဆုံး ဝင်ပြီးရင် password ပြောင်းပါ)`;

  async function copy(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1800);
  }

  return (
    <div className="px-6 pb-6 pt-5">
      <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-800">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <p className="text-[14.5px]">
          <b>{shopName}</b> ကို ဖွင့်ပြီးပါပြီ။ ဒီ login ကို ပိုင်ရှင်ဆီ ပို့ပေးပါ။
        </p>
      </div>

      <dl className="mt-5 divide-y divide-black/[.06] rounded-2xl ring-1 ring-black/[.08]">
        {[
          ["email", "Email", email],
          ["password", "ယာယီ password", password],
        ].map(([key, label, value]) => (
          <div key={key} className="flex items-center gap-3 px-4 py-3">
            <dt className="w-28 shrink-0 text-[13px] text-ink-dim">{label}</dt>
            <dd className="num min-w-0 flex-1 truncate text-[15px] font-semibold">{value}</dd>
            <button type="button" onClick={() => copy(key, value)} className="h-11 shrink-0 rounded-full px-3.5 text-[13px] font-semibold text-pink-600 hover:bg-pink-50">
              {copied === key ? "Copy ပြီး ✓" : "Copy"}
            </button>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[13px] text-amber-700">⚠ Password ကို ဒီတစ်ခါပဲ ပြပါမယ်။ ပိတ်လိုက်ရင် ပြန်မမြင်ရတော့ပါ။ {onInvoice ? "Invoice မထုတ်ခင် copy ကူးထားပါ။" : ""}</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={() => copy("all", message)} className="h-12 rounded-full px-6 text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2]">
          {copied === "all" ? "Copy ပြီး ✓" : "စာတစ်စောင်လုံး copy"}
        </button>
        {onInvoice ? (
          <button type="button" onClick={onInvoice} className="btn-primary h-12 rounded-full px-6 text-[15px] font-semibold">
            Invoice ထုတ်မယ်
          </button>
        ) : null}
        <button type="button" onClick={onDone} className={`h-12 rounded-full px-8 text-[15px] font-semibold ${onInvoice ? "ring-1 ring-black/10 hover:bg-[#f4f1f2]" : "btn-primary"}`}>
          ပြီးပြီ
        </button>
      </div>
    </div>
  );
}

const input =
  "w-full rounded-2xl bg-white px-4 py-3 text-[16px] ring-1 ring-black/10 outline-none transition-shadow placeholder:text-ink-dim/45 focus:ring-2 focus:ring-pink-400";

function Field({ label, error, children }: { label: string; error?: string | null; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[14px] font-semibold">{label}</span>
      {children}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </label>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <span role="alert" className="mt-1.5 block text-[13px] text-red-600">
      {children}
    </span>
  );
}
