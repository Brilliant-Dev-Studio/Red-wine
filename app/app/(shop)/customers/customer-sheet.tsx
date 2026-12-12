"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { deleteCustomer, saveCustomer } from "./actions";
import { Svg } from "./bits";

export type CustomerForm = { id?: string; name: string; phone: string | null; address: string | null; note: string | null };

/** Add / edit a customer. Rises from the bottom; full-width save on phones. */
export function CustomerSheet({ initial, onClose, openAfterCreate }: { initial: CustomerForm | null; onClose: () => void; openAfterCreate?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose, pending]);

  const submit = () =>
    start(async () => {
      const res = await saveCustomer({ id: initial?.id, name, phone, address, note });
      if (!res.ok) return setError({ msg: res.error, field: res.field });
      onClose();
      if (!initial?.id && openAfterCreate) router.push(`/app/customers/${res.id}`);
    });

  const input = "w-full rounded-2xl px-4 text-[16px] outline-none ring-1 ring-black/10 placeholder:text-ink-dim/60 focus:ring-2 focus:ring-brand-400";
  const bad = (f: string) => (error?.field === f ? "ring-2 ring-red-400" : "");

  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="cust-title">
      <div className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" onClick={() => !pending && onClose()} aria-hidden />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="rise-in relative flex max-h-[94svh] w-full flex-col rounded-t-[28px] bg-white sm:max-w-[460px] sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between border-b border-black/[.06] px-5 py-4">
          <h2 id="cust-title" className="text-[17px] font-bold leading-[1.5]">
            {initial?.id ? "ဖောက်သည် ပြင်မယ်" : "ဖောက်သည် အသစ်"}
          </h2>
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-[#f4f1f2]">
            <Svg d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          <div>
            <label htmlFor="c-name" className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
              နာမည် <span className="text-brand-700">*</span>
            </label>
            <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" autoFocus placeholder="ဥပမာ — မသီတာ" className={`h-12 ${input} ${bad("name")}`} />
          </div>
          <div>
            <label htmlFor="c-phone" className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
              ဖုန်းနံပါတ်
            </label>
            <input id="c-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={24} autoComplete="tel" placeholder="09 xxx xxx xxx" className={`num h-12 ${input} ${bad("phone")}`} />
          </div>
          <div>
            <label htmlFor="c-addr" className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
              လိပ်စာ <span className="font-normal">(ပို့ဖို့)</span>
            </label>
            <textarea id="c-addr" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} rows={2} autoComplete="street-address" placeholder="အမှတ်၊ လမ်း၊ မြို့နယ်" className={`py-3 leading-[1.6] ${input}`} />
          </div>
          <div>
            <label htmlFor="c-note" className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
              မှတ်ချက်
            </label>
            <input id="c-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} autoComplete="off" placeholder="ဥပမာ — လက်ကားဝယ်သူ၊ အချိုလျှော့ကြိုက်" className={`h-12 ${input}`} />
          </div>
          {error ? (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] leading-[1.6] text-red-700">
              {error.msg}
            </p>
          ) : null}
        </div>
        <div className="border-t border-black/[.06] px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <button type="submit" disabled={pending || !name.trim()} aria-busy={pending} className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:opacity-50">
            {pending ? <Spinner className="h-5 w-5" /> : null}
            {initial?.id ? "သိမ်းမယ်" : "ထည့်မယ်"}
          </button>
        </div>
      </form>
    </div>
  );
}

/** Confirm, then delete. `redirectTo` when deleting from the detail page. */
export function ConfirmDeleteCustomer({ id, name, redirectTo, onClose }: { id: string; name: string; redirectTo?: string; onClose: () => void }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6" role="alertdialog" aria-modal="true" aria-labelledby="del-title">
      <div className="fade-in absolute inset-0 bg-[#141012]/45" onClick={() => !pending && onClose()} aria-hidden />
      <div className="rise-in relative w-full rounded-t-[28px] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-[400px] sm:rounded-[28px]">
        <h2 id="del-title" className="text-[17px] font-bold leading-[1.5]">
          &ldquo;{name}&rdquo; ကို ဖျက်မလား?
        </h2>
        <p className="mt-1 text-[14px] leading-[1.6] text-ink-dim">ဝယ်ခဲ့တဲ့ အော်ဒါတွေ ကျန်နေမယ်၊ ဖောက်သည် နာမည် မပါတော့ဘူး။</p>
        {error ? (
          <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-[14px] leading-[1.6] text-red-700">
            {error}
          </p>
        ) : null}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} disabled={pending} className="h-12 rounded-2xl text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
            မဖျက်တော့ဘူး
          </button>
          <button
            type="button"
            disabled={pending}
            aria-busy={pending}
            onClick={() =>
              start(async () => {
                const res = await deleteCustomer(id, redirectTo);
                if (res && !res.ok) setError(res.error);
                else onClose();
              })
            }
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-red-600 text-[15px] font-semibold text-white hover:bg-red-700 disabled:opacity-70"
          >
            {pending ? <Spinner className="h-4 w-4" /> : null}
            ဖျက်မယ်
          </button>
        </div>
      </div>
    </div>
  );
}
