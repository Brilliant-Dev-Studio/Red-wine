"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { Spinner } from "@/app/_components/ui/spinner";
import type { Notices, NoticeTone } from "@/lib/notifications-data";
import { authClient } from "@/lib/auth-client";
import { staffSignOut } from "../../login/actions";
import { switchShop } from "../shop-switch-actions";

export type SwitchShop = { id: string; name: string; main: boolean; suspended: boolean };

/* ---------- live clock (Yangon time) ---------- */

const tick = {
  subscribe(cb: () => void) {
    const t = setInterval(cb, 15_000);
    return () => clearInterval(t);
  },
  // Minute-precision string so the snapshot only changes once a minute.
  get: () => new Date().toISOString().slice(0, 16),
  server: () => "",
};

export function Clock() {
  const iso = useSyncExternalStore(tick.subscribe, tick.get, tick.server);
  if (!iso) return <span aria-hidden className="hidden h-10 w-24 xl:block" />;
  const d = new Date(`${iso}:00Z`);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Yangon", hour: "numeric", minute: "2-digit" }).format(d);
  const day = new Intl.DateTimeFormat("my-MM", { timeZone: "Asia/Yangon", weekday: "long", day: "numeric", month: "short" }).format(d);
  return (
    <span className="hidden text-right leading-tight xl:block">
      <span className="num block text-[15px] font-semibold">{time}</span>
      <span className="block whitespace-nowrap text-[12px] text-ink-dim">{day}</span>
    </span>
  );
}

/* ---------- online / offline ---------- */

const online = {
  subscribe(cb: () => void) {
    window.addEventListener("online", cb);
    window.addEventListener("offline", cb);
    return () => {
      window.removeEventListener("online", cb);
      window.removeEventListener("offline", cb);
    };
  },
  get: () => navigator.onLine,
  server: () => true,
};

export function OnlineStatus() {
  const on = useSyncExternalStore(online.subscribe, online.get, online.server);
  return (
    <span
      role="status"
      title={on ? "အင်တာနက် ရှိ" : "အင်တာနက် မရှိ"}
      className={`hidden items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-semibold xl:inline-flex ${on ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
    >
      <span className={`h-2 w-2 rounded-full ${on ? "bg-emerald-500" : "bg-red-500"}`} aria-hidden />
      {on ? "Online" : "Offline"}
    </span>
  );
}

/* ---------- search ---------- */

export function HeaderSearch() {
  return (
    <form action="/app/products" role="search" className="relative min-w-0 flex-1 md:max-w-md">
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-2 sm:left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-dim/60" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
      <input
        type="search"
        name="q"
        enterKeyHint="search"
        aria-label="ကုန်ပစ္စည်း၊ အော်ဒါ ရှာမယ်"
        placeholder="ရှာရန်"
        className="h-11 w-full rounded-xl bg-[#f6f4f5] pl-7 pr-1 sm:pl-10 sm:pr-3 text-[16px] outline-none ring-1 ring-black/[.06] transition-shadow placeholder:text-ink-dim/55 focus:bg-white focus:ring-2 focus:ring-pink-400 md:text-[14.5px]"
      />
    </form>
  );
}

/* ---------- dropdowns ---------- */

/** Move this device to another of the owner's shops, then reload the app on its home page. */
function useSwitchShop(current: string | undefined, close: () => void) {
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  function pick(shopId: string) {
    if (pending) return;
    if (shopId === current) return close();
    setTarget(shopId);
    setError(null);
    // The action redirects to /app; the transition stays pending until the
    // new shop's page has arrived, so the spinner shows the whole time.
    startTransition(async () => {
      const res = await switchShop(shopId);
      if (res && !res.ok) {
        setError(res.error);
        setTarget(null);
      }
    });
  }
  // The new shop's layout arrives with a different `current`: close menus and the drawer then.
  const seen = useRef(current);
  useEffect(() => {
    if (seen.current === current) return;
    seen.current = current;
    close();
    window.dispatchEvent(new Event("ep:shop-switched"));
  }, [current, close]);
  return { moving: pending ? target : null, error, pick };
}

/* ---------- shop name in the sidebar: a switcher when the owner has branches ---------- */

export function BrandSwitcher({ name, sub, shops, current }: { name: string; sub: string; shops: SwitchShop[]; current: string }) {
  const { open, setOpen, wrap, trigger } = useDropdown();
  const id = useId();
  const { moving, error, pick } = useSwitchShop(current, () => setOpen(false));
  return (
    <div ref={wrap} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        title="ဆိုင် ပြောင်းမယ်"
        className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center gap-1.5 rounded-xl px-2 py-1 text-left transition-colors hover:bg-white/10"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold leading-snug">{name}</span>
          <span className="block whitespace-nowrap text-[11.5px] font-semibold uppercase tracking-[.12em] opacity-70">{sub}</span>
        </span>
        <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 opacity-80 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M7 10l5 5 5-5" />
        </svg>
        <span className="sr-only">— ဆိုင် ပြောင်းမယ်</span>
      </button>
      {open ? (
        <div id={id} role="menu" aria-label="ဆိုင် ပြောင်းမယ်" className="absolute left-0 top-full z-50 mt-2 w-[min(15rem,80vw)] rounded-2xl bg-white p-1.5 text-pink-950 shadow-[0_18px_40px_-14px_rgba(28,4,16,.45)] ring-1 ring-black/[.08]">
          <p className="px-3 pb-1 pt-1.5 text-[12px] font-semibold text-ink-dim">ဆိုင် ပြောင်းမယ်</p>
          <ShopChoices shops={shops} current={current} moving={moving} onPick={pick} />
          {shops.length < 2 ? <BranchNote /> : null}
          {error ? (
            <p role="alert" className="px-3 py-1 text-[12.5px] leading-normal text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* ---------- shop switcher in the header (always on screen) ---------- */

/**
 * "pill": in the top bar from sm: up. "strip": a full-width bar under the top
 * bar on phones, where the header has no room left.
 */
export function HeaderShopSwitch({ name, branch, shops, current, variant }: { name: string; branch: boolean; shops: SwitchShop[]; current: string; variant: "pill" | "strip" }) {
  const { open, setOpen, wrap, trigger } = useDropdown();
  const id = useId();
  const { moving, error, pick } = useSwitchShop(current, () => setOpen(false));
  const strip = variant === "strip";
  return (
    <div ref={wrap} className={`relative ${strip ? "w-full" : "min-w-0 shrink"}`}>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        className={
          strip
            ? "flex h-11 w-full items-center gap-2 px-4 text-left text-[14px] font-semibold"
            : "flex h-11 max-w-[16rem] items-center gap-2 rounded-xl bg-pink-50 px-3 text-left text-[14px] font-semibold text-pink-800 ring-1 ring-pink-100 transition-colors hover:bg-pink-100 xl:max-w-[20rem]"
        }
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6" />
        </svg>
        {strip ? <span className="shrink-0 text-ink-dim">ဆိုင်:</span> : null}
        <span className="min-w-0 truncate">{name}</span>
        <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${branch ? "bg-sky-100 text-sky-800" : "bg-white text-ink-dim ring-1 ring-black/[.06]"}`}>
          {branch ? "ဆိုင်ခွဲ" : "ပင်မ"}
        </span>
        <svg viewBox="0 0 24 24" className={`ml-auto h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M7 10l5 5 5-5" />
        </svg>
        <span className="sr-only">— ဆိုင် ပြောင်းမယ်</span>
      </button>
      {open ? (
        <div
          id={id}
          role="menu"
          aria-label="ဆိုင် ပြောင်းမယ်"
          className={`absolute top-full z-40 mt-2 rounded-2xl bg-white p-1.5 text-pink-950 shadow-[0_18px_40px_-14px_rgba(28,4,16,.35)] ring-1 ring-black/[.08] ${strip ? "inset-x-3" : "left-0 w-72"}`}
        >
          <p className="px-3 pb-1 pt-1.5 text-[12px] font-semibold text-ink-dim">ဆိုင် ပြောင်းမယ်</p>
          <ShopChoices shops={shops} current={current} moving={moving} onPick={pick} />
          {shops.length < 2 ? <BranchNote /> : null}
          {error ? (
            <p role="alert" className="px-3 py-1 text-[12.5px] leading-normal text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function BranchNote() {
  return (
    <p className="mx-1.5 mb-1 mt-1.5 rounded-xl bg-sky-50 px-3 py-2 text-[12.5px] leading-[1.6] text-sky-900">
      ဆိုင်ခွဲ မရှိသေးပါ။ ဆိုင်ခွဲ ဖွင့်ချင်ရင် EasyPOS ကို ဆက်သွယ်ပါ — ဖွင့်ပြီးရင် ဒီမှာ ပြောင်းလို့ ရပါမယ်။
    </p>
  );
}

function ShopChoices({ shops, current, moving, onPick }: { shops: SwitchShop[]; current?: string; moving: string | null; onPick: (id: string) => void }) {
  return (
    <div className="max-h-[min(50vh,280px)] overflow-y-auto">
      {shops.map((s) => {
        const on = s.id === current;
        return (
          <button
            key={s.id}
            type="button"
            role="menuitemradio"
            aria-checked={on}
            disabled={s.suspended || !!moving}
            aria-busy={moving === s.id || undefined}
            onClick={() => onPick(s.id)}
            className={`flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-medium hover:bg-[#f4f1f2] ${on ? "bg-pink-50 font-semibold text-pink-800" : ""} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {moving === s.id ? <Spinner className="h-[18px] w-[18px]" /> : <MenuIcon d={on ? "M5 12l5 5 9-10" : "M4 10l8-6 8 6v9a1 1 0 01-1 1H5a1 1 0 01-1-1z"} />}
            <span className="min-w-0 flex-1 truncate">{s.name}</span>
            <span className="shrink-0 whitespace-nowrap text-[11.5px] font-semibold text-ink-dim">{s.suspended ? "ပိတ်ထား" : s.main ? "ပင်မ" : "ဆိုင်ခွဲ"}</span>
          </button>
        );
      })}
    </div>
  );
}

function useDropdown() {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, wrap, trigger };
}

const iconBtn = "relative grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-dim ring-1 ring-black/[.06] transition-colors hover:bg-[#f6f4f5] hover:text-pink-950";
const panel = "absolute right-0 top-full z-40 mt-2 rounded-2xl bg-white p-1.5 text-pink-950 shadow-[0_18px_40px_-14px_rgba(28,4,16,.35)] ring-1 ring-black/[.08]";

const TONE_TEXT: Record<NoticeTone, string> = { bad: "text-red-700", warn: "text-amber-800", info: "text-ink-dim" };
const ICON_BG: Record<string, string> = { transfer: "bg-indigo-50", billing: "bg-red-50", stock: "bg-amber-50", credit: "bg-pink-50", delivery: "bg-sky-50", errors: "bg-[#f4f1f2]" };

/**
 * Header bell: low stock, overdue credit, parcels not sent yet, plan renewal
 * and recent stock write-offs. Asked again on page change, on window focus
 * and whenever it opens, so the badge stays current without a reload.
 */
export function Notifications() {
  // usePathname() needs a Suspense boundary; until it resolves show the plain bell.
  return (
    <Suspense
      fallback={
        <span className={iconBtn} aria-hidden>
          <BellIcon />
        </span>
      }
    >
      <NotificationsBell />
    </Suspense>
  );
}

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 9a6 6 0 0112 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 004 0" />
    </svg>
  );
}

function NotificationsBell() {
  const { open, setOpen, wrap, trigger } = useDropdown();
  const id = useId();
  const path = usePathname();
  const [data, setData] = useState<Notices | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const res = await fetch("/app/notifications", { cache: "no-store" });
      if (!res.ok || !res.headers.get("content-type")?.includes("json")) throw new Error(String(res.status));
      setData((await res.json()) as Notices);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    // Fetching on mount / page change is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load, path]);
  useEffect(() => {
    const onFocus = () => document.visibilityState === "visible" && void load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  const total = data?.total ?? 0;
  const label = total ? `အသိပေးချက် ${total} ခု` : "အသိပေးချက်များ";
  return (
    <div ref={wrap} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={() => {
          if (!open) void load();
          setOpen(!open);
        }}
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        title={label}
        className={iconBtn}
      >
        <BellIcon />
        {total ? (
          <span aria-hidden className="num absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white">
            {total > 9 ? "9+" : total}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          id={id}
          aria-busy={busy && !data}
          className={`${panel} w-[22rem] p-0 max-sm:fixed max-sm:inset-x-3 max-sm:top-[4.25rem] max-sm:mt-0 max-sm:w-auto`}
        >
          <div className="flex items-center justify-between border-b border-black/[.06] px-4 py-3">
            <p className="text-[15px] font-semibold leading-normal">အသိပေးချက်များ</p>
            {busy && data ? <Spinner className="h-4 w-4 text-ink-dim" /> : null}
          </div>
          <div className="max-h-[min(70svh,32rem)] overflow-y-auto overscroll-contain p-2">
            {!data && !failed ? (
              <div aria-hidden className="space-y-3 p-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-1/2" />
                      <Skeleton className="h-3 w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : failed && !data ? (
              <div className="p-5 text-center">
                <p className="text-[14px] font-semibold">ဖွင့်လို့ မရပါ</p>
                <button type="button" onClick={() => void load()} className="mt-3 inline-flex h-11 items-center rounded-full px-5 text-[14px] font-semibold text-pink-700 ring-1 ring-pink-200 hover:bg-pink-50">
                  ပြန်ကြိုးစားမယ်
                </button>
              </div>
            ) : data && !data.groups.length ? (
              <div className="px-5 py-7 text-center">
                <Icon3D name="check" size={56} className="mx-auto" />
                <p className="mt-3 text-[14px] font-semibold">အားလုံး အဆင်ပြေပါတယ်</p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-dim">Stock နည်းလာရင်၊ အကြွေး ရက်လွန်ရင်၊ ပို့စရာ ကျန်ရင် ဒီမှာ ပြပါမယ်။</p>
              </div>
            ) : (
              data?.groups.map((g) => (
                <section key={g.key} className="py-1 [&+&]:border-t [&+&]:border-black/[.06]">
                  <div className="flex items-center gap-2 px-2 pb-1 pt-2">
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${ICON_BG[g.key] ?? "bg-[#f4f1f2]"}`}>
                      <Icon3D name={g.icon} size={22} />
                    </span>
                    <p className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-normal">
                      {g.label} <span className="num text-ink-dim">({g.count})</span>
                    </p>
                    <Link href={g.href} onClick={() => setOpen(false)} className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-lg px-2 text-[13px] font-semibold text-pink-700 hover:bg-pink-50">
                      အားလုံး →
                    </Link>
                  </div>
                  <ul>
                    {g.items.map((it) => (
                      <li key={it.id}>
                        <Link href={it.href} onClick={() => setOpen(false)} className="flex min-h-11 flex-col justify-center rounded-xl px-3 py-1.5 hover:bg-[#f6f4f5]">
                          <span className="truncate text-[14px] font-medium leading-normal">{it.title}</span>
                          <span className={`truncate text-[12.5px] leading-normal ${TONE_TEXT[it.tone]}`}>{it.detail}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ProfileMenu({
  image,
  name,
  email,
  role,
  staff = false,
  shops = [],
  current,
}: {
  name: string;
  image?: string | null;
  email: string;
  role: string;
  staff?: boolean;
  /** The owner's shops (main + branches); empty for staff, who get no switcher. */
  shops?: SwitchShop[];
  current?: string;
}) {
  const { open, setOpen, wrap, trigger } = useDropdown();
  const id = useId();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const { moving, error, pick } = useSwitchShop(current, () => setOpen(false));
  const item = "flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-medium hover:bg-[#f4f1f2]";
  return (
    <div ref={wrap} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${name} — အကောင့်`}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-pink-50 text-[15px] font-bold text-pink-700 ring-1 ring-pink-100 transition-colors hover:bg-pink-100"
      >
        {image ? <Image unoptimized src={image} alt="" width={40} height={40} className="size-10 rounded-full object-cover" /> : Array.from(name)[0]?.toUpperCase()}
      </button>
      {open ? (
        <div id={id} role="menu" className={`${panel} w-64`}>
          <div className="px-3 pb-2 pt-2">
            <p className="truncate text-[14px] font-semibold">{name}</p>
            <p className="truncate text-[12.5px] text-ink-dim">{email}</p>
            <p className="mt-1 text-[12px] font-semibold text-pink-700">{role}</p>
          </div>
          <div className="my-1 h-px bg-black/[.06]" role="separator" />
          {shops.length ? (
            <>
              <p className="px-3 pb-1 pt-1.5 text-[12px] font-semibold text-ink-dim">ဆိုင် ပြောင်းမယ်</p>
              <ShopChoices shops={shops} current={current} moving={moving} onPick={pick} />
              {shops.length < 2 ? <BranchNote /> : null}
              {error ? (
                <p role="alert" className="px-3 py-1 text-[12.5px] leading-normal text-red-700">
                  {error}
                </p>
              ) : null}
              <div className="my-1 h-px bg-black/[.06]" role="separator" />
            </>
          ) : null}
          {staff ? null : (
            <>
              <Link role="menuitem" href="/app/password" onClick={() => setOpen(false)} className={item}>
                <MenuIcon d="M15 7a4 4 0 11-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0115 7z" />
                Password ပြောင်းမယ်
              </Link>
              <Link role="menuitem" href="/app/settings" onClick={() => setOpen(false)} className={item}>
                <MenuIcon d="M4 6h16M4 12h16M4 18h10" />
                ဆိုင် ဆက်တင်
              </Link>
            </>
          )}
          <button
            type="button"
            role="menuitem"
            disabled={pending}
            aria-busy={pending}
            onClick={async () => {
              setPending(true);
              if (staff) await staffSignOut();
              else await authClient.signOut();
              router.replace(staff ? "/login?as=staff" : "/login");
              router.refresh();
            }}
            className={`${item} text-red-700 hover:bg-red-50 disabled:cursor-wait`}
          >
            {pending ? <Spinner className="h-[18px] w-[18px]" /> : <MenuIcon d="M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 17l5-5-5-5M15 12H3" />}
            {staff ? "ဝန်ထမ်း ပြောင်းမယ်" : "ထွက်မယ်"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function MenuIcon({ d }: { d: string }): ReactNode {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
