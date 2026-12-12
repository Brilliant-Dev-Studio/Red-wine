"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { staffSignIn } from "./actions";

/* Staff sign-in: the shop owner's email (asked once, then remembered on this
   device) + the staff member's 6-digit PIN on a big keypad. */

const KEY = "ep_staff_shop";
type Remembered = { email: string; shop: string };

const listeners = new Set<() => void>();
const store = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  raw: () => localStorage.getItem(KEY) ?? "",
  set(v: Remembered | null) {
    if (v) localStorage.setItem(KEY, JSON.stringify(v));
    else localStorage.removeItem(KEY);
    listeners.forEach((l) => l());
  },
};
function parse(raw: string): Remembered | null {
  try {
    const v = JSON.parse(raw);
    return v && typeof v.email === "string" ? v : null;
  } catch {
    return null;
  }
}

/** Is a shop remembered on this device? (false on the server). */
export function useRememberedShop() {
  const raw = useSyncExternalStore(store.subscribe, store.raw, () => "");
  return parse(raw);
}

const LEN = 6;

export function StaffLogin() {
  const router = useRouter();
  const remembered = useRememberedShop();
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const [shake, setShake] = useState(false);
  const [pending, start] = useTransition();
  const shopEmail = remembered?.email ?? email.trim();
  const locked = wait > 0 || pending;

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = (code: string) => {
    if (!shopEmail) {
      setError("ဆိုင်ရှင်ရဲ့ email ထည့်ပါ။");
      setPin("");
      return;
    }
    setError("");
    start(async () => {
      const res = await staffSignIn(shopEmail, code);
      if (res.ok) {
        store.set({ email: shopEmail, shop: res.shopName });
        router.replace("/app/pos");
        router.refresh();
        return;
      }
      setPin("");
      setError(res.error);
      if (res.wait) setWait(res.wait);
      setShake(true);
      setTimeout(() => setShake(false), 400);
    });
  };

  const press = (d: string) => {
    if (locked || pin.length >= LEN) return;
    const next = pin + d;
    setError("");
    setPin(next);
    if (next.length === LEN) submit(next);
  };
  const back = () => !locked && setPin((p) => p.slice(0, -1));

  // Typing digits on a keyboard works too (when no text field has focus).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const key = "num grid h-16 place-items-center rounded-2xl bg-white text-[24px] font-semibold ring-1 ring-black/[.08] transition-colors hover:bg-pink-50 active:bg-pink-100 disabled:opacity-40 short:h-[52px] short:text-[22px]";

  return (
    <div className="mt-8 short:mt-5">
      {remembered ? (
        <div className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-black/[.07]">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-pink-50 text-pink-700" aria-hidden>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 10l1.5-5h13L20 10M4 10v9h16v-9M4 10h16M9 19v-5h6v5" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold leading-[1.5]">{remembered.shop}</p>
            <p className="truncate text-[12.5px] leading-[1.5] text-ink-dim">{remembered.email}</p>
          </div>
          <button type="button" onClick={() => store.set(null)} className="h-11 shrink-0 rounded-xl px-3 text-[13px] font-semibold text-pink-700 hover:bg-pink-50">
            ဆိုင် ပြောင်းမယ်
          </button>
        </div>
      ) : (
        <div>
          <label htmlFor="shop-email" className="mb-2 block text-[14px] font-semibold">
            ဆိုင်ရှင်ရဲ့ email
          </label>
          <input
            id="shop-email"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="shop@example.com"
            className="w-full rounded-2xl bg-white px-4 py-3.5 text-[16px] outline-none ring-1 ring-black/10 placeholder:text-ink-dim/50 focus:ring-2 focus:ring-pink-400"
          />
          <p className="mt-1.5 text-[12.5px] leading-[1.6] text-ink-dim">ဒီ device က မှတ်ထားမယ်၊ နောက်တစ်ခါ PIN ပဲ ရိုက်ရမယ်။</p>
        </div>
      )}

      <p className="mt-6 text-center text-[14px] font-semibold short:mt-4">PIN ရိုက်ပါ</p>
      <div className={`mt-3 flex justify-center gap-3 short:mt-2 ${shake ? "pin-shake" : ""}`} aria-live="polite" aria-label={`PIN ${pin.length} လုံး ရိုက်ပြီး`}>
        {Array.from({ length: LEN }, (_, i) => (
          <span key={i} aria-hidden className={`h-4 w-4 rounded-full transition-colors ${i < pin.length ? "bg-pink-600" : "bg-black/[.08]"}`} />
        ))}
      </div>

      <div className="mt-2 min-h-[48px] short:mt-1 short:min-h-[40px]">
        {pending ? (
          <p className="flex items-center justify-center gap-2 py-3 text-[14px] text-ink-dim" aria-busy="true">
            <Spinner className="h-4 w-4" />
            ဝင်နေပါတယ်…
          </p>
        ) : error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-center text-[13.5px] leading-[1.6] text-red-700 short:py-2">
            {error}
            {wait > 0 ? <span className="num"> ({wait}s)</span> : null}
          </p>
        ) : null}
      </div>

      <div className="mx-auto mt-2 grid max-w-[320px] grid-cols-3 gap-2.5 short:max-w-[288px] short:gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => press(d)} disabled={locked} className={key}>
            {d}
          </button>
        ))}
        <button type="button" onClick={() => !locked && setPin("")} disabled={locked || !pin} aria-label="အကုန် ဖျက်မယ်" className={`${key} text-[14px]`}>
          ဖျက်
        </button>
        <button type="button" onClick={() => press("0")} disabled={locked} className={key}>
          0
        </button>
        <button type="button" onClick={back} disabled={locked || !pin} aria-label="တစ်လုံး ဖျက်မယ်" className={key}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 5h11v14H9l-6-7zM12.5 9.5l5 5M17.5 9.5l-5 5" />
          </svg>
        </button>
      </div>

      <p className="mt-6 text-center text-[12.5px] leading-[1.6] text-ink-dim short:mt-3">PIN မေ့ရင် ဆိုင်ရှင်ကို PIN အသစ် တောင်းပါ။</p>
    </div>
  );
}
