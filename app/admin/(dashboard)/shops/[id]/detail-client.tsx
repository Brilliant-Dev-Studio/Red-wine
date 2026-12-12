"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { BUSINESS_TYPES, type BusinessType, type ShopStatus } from "@/lib/db/shop-schema";
import { businessTypeLabel } from "@/lib/shop-labels";
import { StatusAction } from "../shops-table";
import {
  addNote,
  deleteShop,
  extendDemo,
  resetOwnerPassword, viewAsOwner,
  resetStaffPin,
  revokeOwnerSessions,
  setStaffStatus,
  updateShop,
  type EditShopState,
  type NoteState,
  type Result,
  type SecretResult,
} from "./actions";

/* ---------- shared bits ---------- */

export const btn = "inline-flex h-11 items-center justify-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-70";
export const btnGhost = `${btn} ring-1 ring-black/10 hover:bg-[#f4f1f2]`;
export const btnPrimary = `${btn} btn-primary`;
export const input =
  "w-full rounded-2xl bg-white px-4 py-3 text-[16px] ring-1 ring-black/10 outline-none transition-shadow placeholder:text-ink-dim/45 focus:ring-2 focus:ring-pink-400";

export function Sheet({ title, onClose, busy, children }: { title: string; onClose: () => void; busy?: boolean; children: ReactNode }) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>("input, textarea, select, button[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, busy]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={id}>
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !busy && onClose()} className="absolute inset-0 bg-[#141012]/50 backdrop-blur-[2px]" />
      <div
        ref={panel}
        className="relative max-h-[92svh] w-full overflow-y-auto rounded-t-[28px] bg-white shadow-[0_-20px_60px_-20px_rgba(0,0,0,.4)] motion-safe:animate-[sheet-up_.2s_ease-out] sm:max-w-[480px] sm:rounded-[28px]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-black/[.06] bg-white px-6 py-3">
          <h2 id={id} className="text-[17px]">
            {title}
          </h2>
          <button type="button" onClick={() => !busy && onClose()} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-pink-50 hover:text-pink-600">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="px-6 pb-6 pt-5">{children}</div>
      </div>
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-2 text-[13px] text-red-600">
      {children}
    </p>
  );
}

function Icon({ d, className = "h-4 w-4" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Shows a password or PIN once, with copy. */
export function SecretView({ label, value, note, onDone }: { label: string; value: string; note: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-[14px] text-emerald-800">
        <Icon d="M5 12.5l4.5 4.5L19 7.5" className="h-5 w-5 shrink-0" />
        {note}
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-2xl px-4 py-3 ring-1 ring-black/[.08]">
        <span className="shrink-0 whitespace-nowrap text-[13px] text-ink-dim">{label}</span>
        <span className="num min-w-0 flex-1 truncate text-[18px] font-bold tracking-wider">{value}</span>
        <button
          type="button"
          data-autofocus
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
          className="h-11 shrink-0 rounded-full px-3.5 text-[13px] font-semibold text-pink-600 hover:bg-pink-50"
        >
          {copied ? "Copy ပြီး ✓" : "Copy"}
        </button>
      </div>
      <p className="mt-3 text-[13px] text-amber-700">⚠ ဒီတစ်ခါပဲ ပြပါမယ်။ ပိတ်လိုက်ရင် ပြန်မမြင်ရတော့ပါ။</p>
      <button type="button" onClick={onDone} className={`${btnPrimary} mt-5 h-12 w-full text-[15px]`}>
        ပြီးပြီ
      </button>
    </div>
  );
}

/** A confirm step, then an action that may return a one-time secret. */
export function ConfirmSheet({
  title,
  body,
  confirmLabel,
  danger,
  run,
  secretLabel,
  secretNote,
  onClose,
}: {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  run: () => Promise<Result | SecretResult>;
  secretLabel?: string;
  secretNote?: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);

  function go() {
    setError(null);
    start(async () => {
      const r = await run();
      if (!r.ok) return setError(r.error);
      if ("secret" in r) setSecret(r.secret);
      else {
        router.refresh();
        onClose();
      }
    });
  }
  const done = () => {
    router.refresh();
    onClose();
  };

  return (
    <Sheet title={title} onClose={secret ? done : onClose} busy={pending}>
      {secret ? (
        <SecretView label={secretLabel ?? ""} value={secret} note={secretNote ?? ""} onDone={done} />
      ) : (
        <>
          <div className="text-[14.5px] leading-relaxed text-ink-dim">{body}</div>
          {error ? <ErrorText>{error}</ErrorText> : null}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={pending} className={`${btnGhost} h-12 text-[15px]`}>
              မလုပ်တော့ဘူး
            </button>
            <button
              type="button"
              data-autofocus
              onClick={go}
              disabled={pending}
              aria-busy={pending}
              className={`${danger ? `${btn} bg-red-600 text-white hover:bg-red-700` : btnPrimary} h-12 min-w-[10rem] text-[15px]`}
            >
              {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
              {confirmLabel}
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}

/* ---------- header actions ---------- */

type ShopProps = { id: string; name: string; status: ShopStatus; businessType: BusinessType; phone: string | null; address: string | null };

export function HeaderActions({ shop }: { shop: ShopProps }) {
  const [open, setOpen] = useState<null | "edit" | "demo">(null);
  const close = () => setOpen(null);
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => setOpen("edit")} className={btnGhost}>
        <Icon d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />
        ပြင်မယ်
      </button>
      {shop.status === "demo" ? (
        <button type="button" onClick={() => setOpen("demo")} className={btnGhost}>
          <Icon d="M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" />
          Demo ရက်တိုးမယ်
        </button>
      ) : null}
      <StatusAction id={shop.id} status={shop.status} name={shop.name} />

      {open === "edit" ? <EditSheet shop={shop} onClose={close} /> : null}
      {open === "demo" ? <DemoSheet shop={shop} onClose={close} /> : null}
    </div>
  );
}

function EditSheet({ shop, onClose }: { shop: ShopProps; onClose: () => void }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<EditShopState, FormData>(updateShop.bind(null, shop.id), null);
  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      onClose();
    }
  }, [state, router, onClose]);
  const err = (f: string) => (state && !state.ok && state.field === f ? <ErrorText>{state.error}</ErrorText> : null);

  return (
    <Sheet title="ဆိုင်အချက်အလက် ပြင်မယ်" onClose={onClose} busy={pending}>
      <form action={action} className="space-y-5" noValidate>
        <label className="block">
          <span className="mb-2 block text-[14px] font-semibold">ဆိုင်နာမည်</span>
          <input name="name" defaultValue={shop.name} required className={input} autoComplete="off" />
          {err("name")}
        </label>
        <fieldset>
          <legend className="mb-2 text-[14px] font-semibold">လုပ်ငန်းအမျိုးအစား</legend>
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
            {BUSINESS_TYPES.map((t) => (
              <label key={t} className="cursor-pointer">
                <input type="radio" name="businessType" value={t} defaultChecked={shop.businessType === t} className="peer sr-only" />
                <span className="grid min-h-11 place-items-center whitespace-nowrap rounded-xl px-1 text-center text-[13px] font-semibold text-ink-dim transition-colors peer-checked:bg-white peer-checked:text-pink-700 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-pink-400">
                  {businessTypeLabel[t]}
                </span>
              </label>
            ))}
          </div>
          {err("businessType")}
        </fieldset>
        <label className="block">
          <span className="mb-2 block text-[14px] font-semibold">ဖုန်း</span>
          <input name="phone" type="tel" inputMode="tel" autoComplete="off" defaultValue={shop.phone ?? ""} placeholder="09 xxx xxx xxx" className={input} />
          {err("phone")}
        </label>
        <label className="block">
          <span className="mb-2 block text-[14px] font-semibold">လိပ်စာ</span>
          <textarea name="address" rows={3} autoComplete="street-address" defaultValue={shop.address ?? ""} placeholder="ဥပမာ အမှတ် ၁၂၊ ဗိုလ်ချုပ်လမ်း၊ ရန်ကုန်" className={`${input} resize-none leading-relaxed`} />
          {err("address")}
        </label>
        {state && !state.ok && !state.field ? <ErrorText>{state.error}</ErrorText> : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={pending} className={`${btnGhost} h-12 text-[15px]`}>
            မလုပ်တော့ဘူး
          </button>
          <button type="submit" disabled={pending} aria-busy={pending} className={`${btnPrimary} h-12 min-w-[9rem] text-[15px]`}>
            {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
            သိမ်းမယ်
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function DemoSheet({ shop, onClose }: { shop: ShopProps; onClose: () => void }) {
  const [days, setDays] = useState(3);
  return (
    <ConfirmSheet
      title="Demo ရက်တိုးမယ်"
      confirmLabel={`${days} ရက် တိုးမယ်`}
      run={() => extendDemo(shop.id, days)}
      onClose={onClose}
      body={
        <>
          <p className="mb-3">Demo ကုန်ပြီးသားဆိုရင် ဒီနေ့ကစပြီး ရေတွက်ပါမယ်။</p>
          <div role="radiogroup" aria-label="ရက်" className="grid grid-cols-4 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
            {[1, 3, 5, 7].map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={days === d}
                onClick={() => setDays(d)}
                className={`num grid h-11 place-items-center rounded-xl text-[14px] font-semibold transition-colors ${days === d ? "bg-white text-pink-700 shadow-sm" : "text-ink-dim"}`}
              >
                {d} ရက်
              </button>
            ))}
          </div>
        </>
      }
    />
  );
}

/* ---------- owner login ---------- */

export function OwnerActions({ shopId, email, devices }: { shopId: string; email: string; devices: number }) {
  const [open, setOpen] = useState<null | "reset" | "revoke" | "view">(null);
  const close = () => setOpen(null);
  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-1">
      <button type="button" onClick={() => setOpen("view")} className={`${btnGhost} sm:col-span-2 md:col-span-1`}>
        <Icon d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z" />
        <span className="whitespace-nowrap">ဆိုင်ရှင်အဖြစ် ဝင်ကြည့်မယ်</span>
      </button>
      <button type="button" onClick={() => setOpen("reset")} className={btnGhost}>
        <Icon d="M15 7a4 4 0 11-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0115 7z" />
        Password reset
      </button>
      <button type="button" onClick={() => setOpen("revoke")} disabled={devices === 0} className={`${btnGhost} disabled:cursor-not-allowed disabled:opacity-50`}>
        <Icon d="M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 17l5-5-5-5M15 12H3" />
        <span className="whitespace-nowrap">Device အားလုံး logout</span>
      </button>
      {open === "view" ? (
        <ConfirmSheet
          title="ဆိုင်ရှင်အဖြစ် ဝင်ကြည့်မယ်"
          confirmLabel="ဝင်ကြည့်မယ်"
          run={() => viewAsOwner(shopId)}
          onClose={close}
          body={
            <ul className="list-disc space-y-1 pl-5">
              <li>ဒီ browser မှာ ဆိုင်ရှင် မြင်ရတဲ့အတိုင်း ဝင်ကြည့်ပါမယ်။ Password မလိုပါ။</li>
              <li>ပြင်တာ၊ ရောင်းတာ အကုန် တကယ် ဖြစ်သွားပါမယ်။ သတိထားပါ။</li>
              <li>အပေါ်က &ldquo;Admin ကို ပြန်သွားမယ်&rdquo; ကို နှိပ်ရင် ပြန်ထွက်မယ်။ ၁ နာရီပြည့်ရင် အလိုလို ထွက်မယ်။</li>
              <li>မှတ်တမ်းထဲ ရေးထားပါမယ်။</li>
            </ul>
          }
        />
      ) : null}
      {open === "reset" ? (
        <ConfirmSheet
          title="Password reset"
          confirmLabel="Reset လုပ်မယ်"
          run={() => resetOwnerPassword(shopId)}
          onClose={close}
          secretLabel="ယာယီ password"
          secretNote={`${email} အတွက် password အသစ်ပါ။ ဆိုင်ရှင်ဆီ ပို့ပေးပါ။`}
          body={
            <ul className="list-disc space-y-1 pl-5">
              <li>ယာယီ password အသစ် တစ်ခု ထုတ်ပေးပါမယ်။ ဟောင်းက အလုပ်မလုပ်တော့ပါ။</li>
              <li>ဆိုင်ရှင်ကို device အားလုံးကနေ logout လုပ်ပါမယ်။</li>
              <li>နောက်တစ်ခါ ဝင်ရင် password အသစ် မဖြစ်မနေ ပြောင်းရပါမယ်။</li>
            </ul>
          }
        />
      ) : null}
      {open === "revoke" ? (
        <ConfirmSheet
          title="Device အားလုံး logout"
          confirmLabel="Logout လုပ်မယ်"
          run={() => revokeOwnerSessions(shopId)}
          onClose={close}
          body={<p>ဆိုင်ရှင် ဝင်ထားတဲ့ device {devices} ခုလုံးကနေ ထွက်သွားပါမယ်။ Password မပြောင်းပါ။ ဖုန်းပျောက်တာမျိုးမှာ သုံးပါ။</p>}
        />
      ) : null}
    </div>
  );
}

/* ---------- staff ---------- */

export function StaffActions({ shopId, staffId, name, status }: { shopId: string; staffId: string; name: string; status: "active" | "disabled" }) {
  const [open, setOpen] = useState<null | "pin" | "status">(null);
  const close = () => setOpen(null);
  const disable = status === "active";
  return (
    <div className="flex shrink-0 gap-1.5">
      <button type="button" onClick={() => setOpen("pin")} className={`${btnGhost} px-3`} aria-label={`${name} PIN reset`} title="PIN reset">
        <Icon d="M15 7a4 4 0 11-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0115 7z" />
        <span className="hidden sm:inline">PIN</span>
      </button>
      <button
        type="button"
        onClick={() => setOpen("status")}
        className={`${btn} px-3 ${disable ? "text-red-700 ring-1 ring-red-200 hover:bg-red-50" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}
      >
        {disable ? "ပိတ်မယ်" : "ဖွင့်မယ်"}
      </button>
      {open === "pin" ? (
        <ConfirmSheet
          title={`${name} · PIN reset`}
          confirmLabel="PIN အသစ် ထုတ်မယ်"
          run={() => resetStaffPin(shopId, staffId)}
          onClose={close}
          secretLabel="PIN အသစ်"
          secretNote={`${name} အတွက် PIN အသစ်ပါ။ Staff ကို တိုက်ရိုက် ပြောပေးပါ။`}
          body={<p>PIN ဂဏန်း ၆ လုံး အသစ် ထုတ်ပေးပါမယ်။ PIN ဟောင်းနဲ့ ဝင်လို့ မရတော့ပါ။</p>}
        />
      ) : null}
      {open === "status" ? (
        <ConfirmSheet
          title={disable ? `${name} ကို ပိတ်မယ်` : `${name} ကို ပြန်ဖွင့်မယ်`}
          confirmLabel={disable ? "ပိတ်မယ်" : "ဖွင့်မယ်"}
          danger={disable}
          run={() => setStaffStatus(shopId, staffId, disable ? "disabled" : "active")}
          onClose={close}
          body={<p>{disable ? "ဒီ staff က PIN နဲ့ ဝင်လို့ မရတော့ပါ။ မှတ်တမ်းတွေတော့ ကျန်ပါမယ်။" : "ဒီ staff က PIN နဲ့ ပြန်ဝင်လို့ ရပါမယ်။"}</p>}
        />
      ) : null}
    </div>
  );
}

/* ---------- notes ---------- */

export function NoteForm({ shopId }: { shopId: string }) {
  const [state, action, pending] = useActionState<NoteState, FormData>(addNote.bind(null, shopId), null);
  return (
    <form key={state?.ok ? state.at : "new"} action={action}>
      <label htmlFor="note-body" className="sr-only">
        မှတ်စု အသစ်
      </label>
      <textarea id="note-body" name="body" rows={2} required maxLength={2000} placeholder="ဥပမာ ဖုန်းဆက်ပြီး printer ချိတ်ပေးခဲ့တယ်" className={`${input} resize-none leading-relaxed`} />
      {state && !state.ok ? <ErrorText>{state.error}</ErrorText> : null}
      <button type="submit" disabled={pending} aria-busy={pending} className={`${btnPrimary} mt-2 w-full sm:w-auto sm:min-w-[8rem]`}>
        {pending ? <Spinner className="h-4 w-4" /> : null}
        မှတ်မယ်
      </button>
    </form>
  );
}

/* ---------- danger zone ---------- */

export function DeleteShop({ shopId, name }: { shopId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    setOpen(false);
    setTyped("");
    setError(null);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${btn} w-full text-red-700 ring-1 ring-red-200 hover:bg-red-50`}>
        <Icon d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
        ဆိုင်ကို ဖျက်မယ်
      </button>
      {open ? (
        <Sheet title="ဆိုင်ကို ဖျက်မယ်" onClose={close} busy={pending}>
          <div className="rounded-2xl bg-red-50 p-4 text-[14px] leading-relaxed text-red-800">
            <b>{name}</b> ရဲ့ product၊ order၊ staff၊ မှတ်စု အားလုံးနဲ့ ဆိုင်ရှင် login ပါ အပြီး ပျက်သွားပါမယ်။ ပြန်ယူလို့ မရပါ။ မဖျက်ခင် data export လုပ်ထားပါ။
          </div>
          <label className="mt-5 block">
            <span className="mb-2 block text-[14px]">
              အတည်ပြုဖို့ ဆိုင်နာမည် <b className="select-all">{name}</b> ကို ရိုက်ပါ
            </span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className={input} />
          </label>
          {error ? <ErrorText>{error}</ErrorText> : null}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={close} disabled={pending} className={`${btnGhost} h-12 text-[15px]`}>
              မလုပ်တော့ဘူး
            </button>
            <button
              type="button"
              disabled={pending || typed.trim() !== name}
              aria-busy={pending}
              onClick={() =>
                start(async () => {
                  const r = await deleteShop(shopId, typed);
                  if (r && !r.ok) setError(r.error);
                })
              }
              className={`${btn} h-12 min-w-[10rem] bg-red-600 text-[15px] text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
              အပြီး ဖျက်မယ်
            </button>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
