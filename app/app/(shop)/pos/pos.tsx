"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { TillConfig } from "@/lib/shop-settings";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CatalogRow } from "@/lib/catalog-data";
import type { TicketLine } from "@/lib/db/schema";
import Image from "next/image";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { ItemThumb, isPhoto } from "@/app/_components/ui/item-thumb";
import { MoneyText, useMoney } from "@/app/_components/money";
import { PaySheet, type Customer } from "./pay-sheet";
import { QueueSheet } from "./queue-sheet";
import { PendingEditor, PendingList, toLines, type PendingPay, type PendingRow } from "./pending-sheet";

/* Retail POS. Left: search / barcode box, category chips, item grid. Right
   (md+): the cart. Phones get a bottom bar that opens the cart full screen.
   A barcode scanner types into the search box and presses Enter, so a scan
   adds the matching item, variant or pack unit straight to the cart. */

export type Line = {
  key: string;
  itemId: string;
  variantId: string | null;
  unitId: string | null;
  name: string;
  sub: string | null;
  unit: string;
  price: number;
  factor: number;
  qty: number;
  /** Stock bucket this line draws from (variant or item); null for services. */
  stockKey: string | null;
  service: boolean;
  /** Who does it (services) — earns the item's commission. */
  staffId: string | null;
  imageUrl: string | null;
};

export type Staff = { id: string; name: string };
export type OpenTicket = {
  id: string;
  number: number;
  customerId: string | null;
  name: string | null;
  note: string | null;
  lines: TicketLine[];
};

export function makeLine(
  item: CatalogRow,
  variantId: string | null,
  unitId: string | null,
  qty: number,
  staffId: string | null,
): Line {
  const variant = item.variants.find((v) => v.id === variantId) ?? null;
  const unit = item.units.find((u) => u.id === unitId) ?? null;
  return {
    key: `${item.id}|${variant?.id ?? ""}|${unit?.id ?? ""}`,
    itemId: item.id,
    variantId: variant?.id ?? null,
    unitId: unit?.id ?? null,
    name: item.name,
    sub:
      [
        variant?.values.join(" / "),
        unit ? `${unit.name} (${unit.factor} ${item.unit})` : null,
      ]
        .filter(Boolean)
        .join(" · ") || null,
    unit: unit?.name ?? item.unit,
    price: unit ? unit.price : (variant?.price ?? item.price),
    factor: unit?.factor ?? 1,
    qty,
    stockKey:
      item.kind === "product"
        ? variant
          ? `v:${variant.id}`
          : `i:${item.id}`
        : null,
    service: item.kind === "service",
    staffId: item.kind === "service" ? staffId : null,
    imageUrl: item.imageUrl,
  };
}

type Pick = {
  item: CatalogRow;
  variantId: string | null;
  unitId: string | null;
};

/* ---------- add-to-cart motion ---------- */

const still = () =>
  typeof window === "undefined" ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const visibleTarget = () =>
  [...document.querySelectorAll<HTMLElement>("[data-cart-target]")].find(
    (el) => el.getClientRects().length > 0,
  ) ?? null;

function bump(el: HTMLElement | null) {
  if (!el || still()) return;
  el.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.45)" },
      { transform: "scale(.9)" },
      { transform: "scale(1)" },
    ],
    { duration: 420, easing: "ease-out" },
  );
}

/** The item's picture hops from where it was tapped and drops into the cart. */
function fly(item: CatalogRow, from: DOMRect | null) {
  const target = visibleTarget();
  if (!from || !target || still()) return bump(target);
  const to = target.getBoundingClientRect();
  const size = 56;
  const x0 = from.left + from.width / 2 - size / 2;
  const y0 = from.top + from.height / 2 - size / 2;
  const dx = to.left + to.width / 2 - size / 2 - x0;
  const dy = to.top + to.height / 2 - size / 2 - y0;
  const outer = document.createElement("div");
  outer.style.cssText = `position:fixed;left:${x0}px;top:${y0}px;z-index:70;pointer-events:none`;
  const dot = document.createElement("div");
  dot.className = isPhoto(item.imageUrl) ? "fly-dot photo" : "fly-dot";
  if (item.imageUrl) {
    const img = document.createElement("img");
    img.src = item.imageUrl;
    img.alt = "";
    dot.append(img);
  } else dot.textContent = Array.from(item.name)[0]?.toUpperCase() ?? "+";
  outer.append(dot);
  document.body.append(outer);
  const duration = 720;
  outer.animate(
    [{ transform: "translateX(0)" }, { transform: `translateX(${dx}px)` }],
    { duration, easing: "cubic-bezier(.35,0,.6,1)", fill: "forwards" },
  );
  dot
    .animate(
      [
        {
          transform: "translateY(0) scale(1) rotate(0)",
          easing: "cubic-bezier(.2,.75,.4,1)",
        },
        {
          transform: `translateY(${Math.min(0, dy) - 90}px) scale(.9) rotate(${dx > 0 ? 8 : -8}deg)`,
          offset: 0.42,
          easing: "cubic-bezier(.6,0,.95,.55)",
        },
        {
          transform: `translateY(${dy}px) scale(.32) rotate(${dx > 0 ? 24 : -24}deg)`,
          opacity: 0.85,
        },
      ],
      { duration, fill: "forwards" },
    )
    .finished.then(() => {
      outer.remove();
      bump(target);
    });
}

/** Light up the cart line that just changed. */
function flashLine(key: string) {
  if (still()) return;
  requestAnimationFrame(() =>
    document
      .querySelectorAll<HTMLElement>(`[data-line="${CSS.escape(key)}"]`)
      .forEach((el) =>
        el.animate(
          [
            { backgroundColor: "#ffdce8" },
            { backgroundColor: "rgba(255,220,232,0)" },
          ],
          { duration: 900, easing: "ease-out" },
        ),
      ),
  );
}

export function Pos({
  items,
  categories,
  customers,
  staff,
  ticket,
  pending,
  openPendingId = null,
  can,
  till,
}: {
  items: CatalogRow[];
  categories: { id: string; name: string }[];
  customers: Customer[];
  staff: Staff[];
  ticket: OpenTicket | null;
  /** Open pending (on-hold) bills. */
  pending: PendingRow[];
  /** Open this pending bill on load (from the orders page). */
  openPendingId?: string | null;
  /** What this person may do at the till (staff permissions). */
  can: { discount: boolean; credit: boolean };
  /** Receipt text and payment methods from the shop settings. */
  till: TillConfig;
}) {
  const router = useRouter();
  const m = useMoney();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [cart, setCart] = useState<Line[]>(() =>
    (ticket?.lines ?? []).flatMap((l) => {
      const it = items.find((i) => i.id === l.itemId);
      return it
        ? [
            makeLine(
              it,
              l.variantId,
              l.unitId,
              l.qty,
              staff.some((p) => p.id === l.staffId) ? l.staffId : null,
            ),
          ]
        : [];
    }),
  );
  const [lastStaff, setLastStaff] = useState<string | null>(
    staff.length === 1 ? staff[0].id : null,
  );
  const [queueing, setQueueing] = useState(false);
  const [picker, setPicker] = useState<CatalogRow | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [pendingOpen, setPendingOpen] = useState(false);
  const [editing, setEditing] = useState<{ bill: PendingRow | null; lines: Line[]; discount: number } | null>(() => {
    const b = pending.find((x) => x.id === openPendingId);
    return b ? { bill: b, lines: toLines(b.lines, items, staff), discount: b.discount } : null;
  });
  const [payPending, setPayPending] = useState<PendingPay | null>(null);
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(
    null,
  );
  const search = useRef<HTMLInputElement>(null);
  const pickFrom = useRef<DOMRect | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const say = (text: string, bad = false) => {
    setToast({ text, bad });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  // "/" or F2 jumps to the search box (desktop keyboards and scanners).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLElement &&
        /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
      if (e.key === "F2" || (e.key === "/" && !typing)) {
        e.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** barcode → what to add */
  const codes = useMemo(() => {
    const m = new Map<string, Pick>();
    for (const it of items) {
      if (it.barcode)
        m.set(it.barcode, { item: it, variantId: null, unitId: null });
      for (const v of it.variants)
        if (v.barcode)
          m.set(v.barcode, { item: it, variantId: v.id, unitId: null });
      for (const u of it.units)
        if (u.barcode)
          m.set(u.barcode, { item: it, variantId: null, unitId: u.id ?? null });
    }
    return m;
  }, [items]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return items.filter(
      (it) =>
        (!cat || it.categoryId === cat) &&
        (!n ||
          it.name.toLowerCase().includes(n) ||
          it.barcode?.includes(n) ||
          it.liveCode?.toLowerCase() === n ||
          it.variants.some((v) => v.barcode?.includes(n))),
    );
  }, [items, q, cat]);

  const stockOf = (key: string | null) => {
    if (!key) return Infinity;
    const [kind, id] = key.split(":");
    if (kind === "v") {
      for (const it of items)
        for (const v of it.variants) if (v.id === id) return v.stock;
      return 0;
    }
    return items.find((i) => i.id === id)?.stock ?? 0;
  };
  const usedOf = (key: string | null, except?: string) =>
    cart
      .filter((l) => l.stockKey === key && l.key !== except)
      .reduce((t, l) => t + l.qty * l.factor, 0);

  function add(
    item: CatalogRow,
    variantId: string | null,
    unitId: string | null,
    qty = 1,
    from: DOMRect | null = null,
  ) {
    if (item.variants.length && !variantId) return openPicker(item, from);
    const line = makeLine(item, variantId, unitId, qty, lastStaff);
    const { key, stockKey, factor } = line;
    const variant = item.variants.find((v) => v.id === variantId) ?? null;
    const existing = cart.find((l) => l.key === key);
    const want = ((existing?.qty ?? 0) + qty) * factor;
    if (stockKey && usedOf(stockKey, key) + want > stockOf(stockKey)) {
      const left = stockOf(stockKey) - usedOf(stockKey, key);
      return say(
        left > 0
          ? `${item.name} — ${left} ${item.unit} ပဲ ကျန်ပါတယ်`
          : `${item.name} — stock ကုန်ပြီ`,
        true,
      );
    }
    setCart((c) =>
      existing
        ? c.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l))
        : [...c, line],
    );
    fly(item, from);
    flashLine(key);
    say(
      `${item.name}${variant ? ` · ${variant.values.join(" / ")}` : ""} ထည့်ပြီး`,
    );
  }

  function openPicker(item: CatalogRow, from: DOMRect | null) {
    pickFrom.current = from;
    setPicker(item);
  }

  function setQty(key: string, qty: number) {
    const l = cart.find((x) => x.key === key);
    if (!l) return;
    if (qty <= 0) return setCart((c) => c.filter((x) => x.key !== key));
    if (
      l.stockKey &&
      usedOf(l.stockKey, key) + qty * l.factor > stockOf(l.stockKey)
    )
      return say("Stock မလောက်ပါ", true);
    setCart((c) => c.map((x) => (x.key === key ? { ...x, qty } : x)));
  }

  function setStaffOf(key: string, staffId: string | null) {
    setCart((c) => c.map((x) => (x.key === key ? { ...x, staffId } : x)));
    if (staffId) setLastStaff(staffId);
  }

  /** Opened from the orders page (?pending=…): drop the param without remounting the till. */
  function dropPendingParam() {
    if (openPendingId) window.history.replaceState(null, "", "/app/pos");
  }

  function reset() {
    setCart([]);
    setDiscount(0);
    setPaying(false);
    setQueueing(false);
    setCartOpen(false);
    if (ticket) router.replace("/app/pos");
    else search.current?.focus();
  }

  function onEnter() {
    const code = q.trim();
    if (!code) return;
    const hit = codes.get(code);
    if (hit) {
      add(
        hit.item,
        hit.variantId,
        hit.unitId,
        1,
        search.current?.getBoundingClientRect() ?? null,
      );
      setQ("");
      return;
    }
    if (shown.length === 1) {
      const it = shown[0];
      if (it.variants.length || it.units.length) setPicker(it);
      else
        add(it, null, null, 1, search.current?.getBoundingClientRect() ?? null);
      setQ("");
      return;
    }
    say(
      shown.length ? "တစ်ခုထက် ပိုတွေ့လို့ ရွေးပေးပါ" : `"${code}" ရှာမတွေ့ပါ`,
      !shown.length,
    );
  }

  const subtotal = cart.reduce((t, l) => t + l.price * l.qty, 0);
  const count = cart.reduce((t, l) => t + l.qty, 0);
  const total = Math.max(0, subtotal - discount);

  const cartPanel = (
    <Cart
      lines={cart}
      subtotal={subtotal}
      discount={discount}
      setDiscount={setDiscount}
      canDiscount={can.discount}
      total={total}
      count={count}
      setQty={setQty}
      staff={staff}
      setStaff={setStaffOf}
      ticketNo={ticket?.number ?? null}
      clear={() => (setCart([]), setDiscount(0))}
      onPay={() => setPaying(true)}
      onQueue={
        cart.some((l) => l.service) || ticket ? () => setQueueing(true) : null
      }
      onHold={
        ticket
          ? null
          : () => setEditing({ bill: null, lines: cart, discount })
      }
      onClose={() => setCartOpen(false)}
    />
  );

  return (
    <div className="pb-24 md:grid md:grid-cols-[minmax(0,1fr)_340px] md:gap-5 md:pb-0 lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* catalogue */}
      <div className="min-w-0 space-y-3">
        {ticket ? (
          <div className="flex items-center gap-3 rounded-2xl bg-sky-50 px-4 py-2.5 text-sky-900 ring-1 ring-sky-200">
            <span className="num grid h-10 min-w-10 place-items-center rounded-xl bg-white px-2 text-[15px] font-bold">
              #{ticket.number}
            </span>
            <p className="min-w-0 flex-1 truncate text-[14px]">
              <span className="font-semibold">Ticket ပြင်နေတယ်</span>
              {ticket.name || ticket.customerId
                ? ` · ${ticket.name ?? customers.find((c) => c.id === ticket.customerId)?.name ?? ""}`
                : ""}
            </p>
            <Link
              href="/app/queue"
              className="grid h-11 shrink-0 place-items-center rounded-full px-3 text-[13.5px] font-semibold hover:bg-white"
            >
              Queue သို့
            </Link>
          </div>
        ) : null}
        <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <svg
            viewBox="0 0 24 24"
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-dim/60"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12" />
          </svg>
          <input
            ref={search}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onEnter();
              }
            }}
            enterKeyHint="search"
            autoComplete="off"
            aria-label="ပစ္စည်း ရှာမယ် သို့မဟုတ် barcode scan"
            placeholder="Barcode / ရှာရန်"
            className="h-14 w-full rounded-2xl bg-white pl-12 pr-3 lg:pr-16 text-[16px] font-medium outline-none ring-1 ring-black/[.08] placeholder:font-normal placeholder:text-ink-dim/55 focus:ring-2 focus:ring-pink-400"
          />
          <kbd className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-md bg-[#f4f1f2] px-2 py-0.5 text-[12px] font-semibold text-ink-dim lg:block">
            F2
          </kbd>
        </div>
          {!ticket ? (
            <button
              type="button"
              onClick={() => setPendingOpen(true)}
              aria-label={`Pending ဘေလ် ${pending.length} ခု`}
              className={`relative flex h-14 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl px-3.5 text-[14px] font-semibold ring-1 sm:px-4 ${pending.length ? "bg-amber-50 text-amber-900 ring-amber-200 hover:bg-amber-100" : "bg-white text-ink-dim ring-black/[.08] hover:bg-[#f6f4f5]"}`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2" />
              </svg>
              <span className="hidden sm:inline">Pending</span>
              {pending.length ? (
                <span className="num grid h-6 min-w-6 place-items-center rounded-full bg-amber-500 px-1.5 text-[12.5px] font-bold text-white">
                  {pending.length}
                </span>
              ) : null}
            </button>
          ) : null}
        </div>

        {categories.length ? (
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            <Chip on={!cat} onClick={() => setCat(null)}>
              အားလုံး
            </Chip>
            {categories.map((c) => (
              <Chip
                key={c.id}
                on={cat === c.id}
                onClick={() => setCat(cat === c.id ? null : c.id)}
              >
                {c.name}
              </Chip>
            ))}
          </div>
        ) : null}

        {items.length === 0 ? (
          <p className="rounded-3xl bg-white px-6 py-14 text-center text-[15px] text-ink-dim ring-1 ring-black/[.06]">
            ရောင်းစရာ ပစ္စည်း မရှိသေးပါ —{" "}
            <Link
              href="/app/products"
              className="font-semibold text-pink-700 underline"
            >
              ကုန်ပစ္စည်း ထည့်မယ်
            </Link>
          </p>
        ) : shown.length === 0 ? (
          <p className="rounded-3xl bg-white px-6 py-12 text-center text-[15px] text-ink-dim ring-1 ring-black/[.06]">
            ရှာမတွေ့ပါ
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4 2xl:grid-cols-5">
            {shown.map((it) => {
              const left =
                it.kind === "product"
                  ? (it.stock ?? 0) -
                    usedOf(it.variants.length ? "__" : `i:${it.id}`)
                  : null;
              const out = left !== null && !it.variants.length && left <= 0;
              const inCart = cart
                .filter((l) => l.itemId === it.id)
                .reduce((t, l) => t + l.qty, 0);
              return (
                <li key={it.id}>
                  <button
                    type="button"
                    disabled={out}
                    onClick={(e) => {
                      const card = e.currentTarget;
                      if (!still())
                        card.animate(
                          [
                            { transform: "scale(1)" },
                            { transform: "scale(.95)" },
                            { transform: "scale(1.02)" },
                            { transform: "scale(1)" },
                          ],
                          { duration: 320, easing: "ease-out" },
                        );
                      const from = (
                        card.querySelector("[data-fly-src]") ?? card
                      ).getBoundingClientRect();
                      if (it.variants.length || it.units.length)
                        openPicker(it, from);
                      else add(it, null, null, 1, from);
                    }}
                    aria-label={`${it.name}၊ ${m.amt(it.price)}${out ? "၊ ကုန်ပြီ" : ""}${inCart ? `၊ ခြင်းထဲ ${inCart}` : ""}`}
                    className={`group relative flex h-full w-full flex-col rounded-[20px] bg-white p-2 text-left ring-1 transition-[box-shadow,transform] duration-200 disabled:cursor-not-allowed motion-reduce:transition-none ${
                      inCart
                        ? "shadow-[0_12px_28px_-18px_rgba(194,22,79,.7)] ring-2 ring-pink-500"
                        : "ring-black/[.06] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-20px_rgba(20,16,18,.45)] motion-reduce:hover:translate-y-0"
                    }`}
                  >
                    <span
                      data-fly-src
                      className="relative block aspect-[4/3] overflow-hidden rounded-[14px] bg-gradient-to-br from-[#fbf6f8] to-[#f1eaed]"
                    >
                      {isPhoto(it.imageUrl) ? (
                        <Image
                          unoptimized={it.imageUrl?.startsWith("/api/media/")} src={it.imageUrl!}
                          alt=""
                          fill
                          sizes="(min-width: 1536px) 14vw, (min-width: 1280px) 17vw, (min-width: 640px) 26vw, 46vw"
                          className={`object-cover transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none ${out ? "opacity-55 grayscale" : ""}`}
                          draggable={false}
                        />
                      ) : (
                        <span
                          className={`absolute inset-0 grid place-items-center ${out ? "opacity-50 grayscale" : ""}`}
                        >
                          <ItemThumb
                            src={it.imageUrl}
                            name={it.name}
                            size={72}
                            className="bg-transparent transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"
                          />
                        </span>
                      )}

                      {/* what's left / how long / how many kinds */}
                      <span className="absolute left-1.5 top-1.5 inline-flex max-w-[calc(100%-3rem)] items-center gap-1 rounded-full bg-white/92 px-2 py-0.5 text-[11.5px] font-semibold shadow-[0_1px_3px_rgba(0,0,0,.12)] backdrop-blur">
                        {it.kind === "service" ? (
                          <span className="num truncate">
                            {it.durationMin
                              ? `${it.durationMin} မိနစ်`
                              : "ဝန်ဆောင်မှု"}
                          </span>
                        ) : it.variants.length ? (
                          <span className="num truncate">
                            {it.variants.length} မျိုး
                          </span>
                        ) : (
                          <>
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${out ? "bg-red-500" : (left ?? 0) <= it.lowStockAt ? "bg-amber-500" : "bg-emerald-500"}`}
                              aria-hidden
                            />
                            <span
                              className={`num truncate ${out ? "text-red-700" : (left ?? 0) <= it.lowStockAt ? "text-amber-800" : ""}`}
                            >
                              {out ? "ကုန်ပြီ" : `${left} ${it.unit}`}
                            </span>
                          </>
                        )}
                      </span>

                      {inCart ? (
                        <span className="num absolute right-1.5 top-1.5 grid h-7 min-w-7 place-items-center rounded-full bg-pink-600 px-1.5 text-[13px] font-bold text-white shadow-[0_2px_6px_rgba(194,22,79,.45)] ring-2 ring-white">
                          {inCart}
                        </span>
                      ) : null}
                    </span>

                    <span className="flex flex-1 flex-col px-1.5 pb-0.5 pt-2.5">
                      <span
                        className={`line-clamp-2 min-h-[42px] text-[14px] font-semibold leading-[1.5] ${out ? "text-ink-dim" : ""}`}
                      >
                        {it.name}
                      </span>
                      <span className="mt-1.5 flex items-center justify-between gap-2">
                        <span
                          className={`num whitespace-nowrap text-[16px] font-bold ${out ? "text-ink-dim" : "text-pink-700"}`}
                        >
                          {m.fmt(it.price)}
                          <span className="ml-0.5 text-[11px] font-semibold text-ink-dim">
                            {m.unit}
                          </span>
                        </span>
                        <span
                          aria-hidden
                          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors ${out ? "bg-black/[.06] text-ink-dim" : inCart ? "bg-pink-600 text-white" : "bg-[#141012] text-white group-hover:bg-pink-600"}`}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            className="h-4 w-4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            aria-hidden
                          >
                            {it.variants.length || it.units.length ? (
                              <path d="M6 9l6 6 6-6" />
                            ) : (
                              <path d="M12 5v14M5 12h14" />
                            )}
                          </svg>
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* cart: side panel on md+ */}
      <aside className="hidden md:block">
        <div className="sticky top-[84px] h-[calc(100svh-108px)] lg:top-[96px] lg:h-[calc(100svh-120px)]">
          {cartPanel}
        </div>
      </aside>

      {/* phones: bottom bar + full-screen cart */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[.06] bg-white/95 px-3 py-2.5 pb-[max(.625rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          disabled={!count}
          className="btn-primary flex h-14 w-full items-center justify-between rounded-2xl px-5 text-[16px] font-semibold disabled:opacity-60"
        >
          <span>
            ခြင်း ·{" "}
            <span className="num inline-block" data-cart-target>
              {count}
            </span>{" "}
            ခု
          </span>
          <span className="num">{m.amt(total)} →</span>
        </button>
      </div>
      {cartOpen ? (
        <div className="panel-in fixed inset-0 z-50 bg-[#faf8f9] md:hidden">
          {cartPanel}
        </div>
      ) : null}

      {picker ? (
        <Picker
          item={picker}
          used={(k) => usedOf(k)}
          onClose={() => setPicker(null)}
          onAdd={(variantId, unitId, qty) => {
            add(picker, variantId, unitId, qty, pickFrom.current);
            setPicker(null);
          }}
        />
      ) : null}

      {paying ? (
        <PaySheet
          lines={cart}
          subtotal={subtotal}
          discount={discount}
          total={total}
          customers={customers}
          ticketId={ticket?.id ?? null}
          initialCustomer={
            customers.find((c) => c.id === ticket?.customerId) ?? null
          }
          staff={staff}
          canCredit={can.credit}
          till={till}
          onClose={() => setPaying(false)}
          onDone={reset}
        />
      ) : null}

      {pendingOpen ? (
        <PendingList
          bills={pending}
          items={items}
          staff={staff}
          customers={customers}
          onClose={() => setPendingOpen(false)}
          onOpen={(b) => {
            setPendingOpen(false);
            setEditing({ bill: b, lines: toLines(b.lines, items, staff), discount: b.discount });
          }}
        />
      ) : null}

      {editing ? (
        <PendingEditor
          bill={editing.bill}
          initialLines={editing.lines}
          initialDiscount={editing.discount}
          items={items}
          customers={customers}
          till={till}
          canDiscount={can.discount}
          onClose={() => {
            setEditing(null);
            dropPendingParam();
          }}
          onSaved={(text) => {
            const fromCart = !editing.bill;
            setEditing(null);
            dropPendingParam();
            say(text);
            if (fromCart) reset();
          }}
          onPay={(p) => {
            setEditing(null);
            dropPendingParam();
            setPayPending(p);
          }}
        />
      ) : null}

      {payPending ? (
        <PaySheet
          lines={payPending.lines}
          subtotal={payPending.lines.reduce((t, l) => t + l.price * l.qty, 0)}
          discount={payPending.discount}
          total={Math.max(0, payPending.lines.reduce((t, l) => t + l.price * l.qty, 0) - payPending.discount)}
          customers={customers}
          ticketId={null}
          pendingBill={{ id: payPending.id, extras: payPending.extras, note: payPending.note }}
          initialCustomer={payPending.customer}
          staff={staff}
          canCredit={can.credit}
          till={till}
          onClose={() => setPayPending(null)}
          onDone={() => setPayPending(null)}
        />
      ) : null}

      {queueing ? (
        <QueueSheet
          lines={cart}
          ticket={ticket}
          customers={customers}
          onClose={() => setQueueing(false)}
          onSaved={(n) => {
            say(`Ticket #${n} သိမ်းပြီး`);
            reset();
          }}
        />
      ) : null}

      <p
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-2.5 text-[14px] font-semibold text-white shadow-lg transition-opacity md:bottom-6 ${toast ? "opacity-100" : "opacity-0"} ${toast?.bad ? "bg-red-600" : "bg-[#141012]"}`}
      >
        {toast?.text}
      </p>
    </div>
  );
}

/* ---------- cart ---------- */

function Cart({
  lines,
  subtotal,
  discount,
  setDiscount,
  canDiscount,
  total,
  count,
  setQty,
  staff,
  setStaff,
  ticketNo,
  clear,
  onPay,
  onQueue,
  onHold,
  onClose,
}: {
  lines: Line[];
  subtotal: number;
  discount: number;
  setDiscount: (n: number) => void;
  canDiscount: boolean;
  total: number;
  count: number;
  setQty: (key: string, qty: number) => void;
  staff: Staff[];
  setStaff: (key: string, staffId: string | null) => void;
  ticketNo: number | null;
  clear: () => void;
  onPay: () => void;
  onQueue: (() => void) | null;
  /** Put the cart on hold as a pending bill. */
  onHold: (() => void) | null;
  onClose: () => void;
}) {
  const m = useMoney();
  const [discOpen, setDiscOpen] = useState(discount > 0);
  return (
    <section
      aria-label="ခြင်း"
      className="flex h-full flex-col overflow-hidden bg-white md:rounded-3xl md:ring-1 md:ring-black/[.06]"
    >
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-black/[.06] px-3 sm:px-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="ပိတ်မယ်"
          className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim hover:bg-[#f6f4f5] md:hidden"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
        <h2 className="flex-1 text-[17px]">
          {ticketNo ? <span className="num">Ticket #{ticketNo}</span> : "ခြင်း"}{" "}
          <span
            className="num ml-1 inline-block rounded-full bg-pink-50 px-2 py-0.5 text-[13px] font-bold text-pink-700"
            data-cart-target
          >
            {count}
          </span>
        </h2>
        {lines.length ? (
          <button
            type="button"
            onClick={() =>
              window.confirm("ခြင်းထဲက ပစ္စည်းအားလုံး ဖယ်မလား?") && clear()
            }
            className="h-11 rounded-full px-3 text-[13.5px] font-semibold text-red-700 hover:bg-red-50"
          >
            ရှင်းမယ်
          </button>
        ) : null}
      </div>

      {lines.length === 0 ? (
        <div className="grid flex-1 place-items-center px-6 text-center">
          <div>
            <span className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br from-pink-50 to-[#f6eef1] ring-8 ring-pink-50/40">
              <Icon3D name="cart" size={56} />
            </span>
            <p className="mt-4 text-[15px] font-semibold">ခြင်း ဗလာပါ</p>
            <p className="mx-auto mt-1 max-w-[16rem] text-[13px] leading-[1.6] text-ink-dim">
              Barcode scan ဖတ်ပါ သို့မဟုတ် ပစ္စည်းကို နှိပ်ပါ
            </p>
          </div>
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-black/[.05] overflow-y-auto">
          {lines.map((l) => (
            <li
              key={l.key}
              data-line={l.key}
              className="line-in flex gap-3 px-3 py-3 sm:px-4"
            >
              <ItemThumb
                src={l.imageUrl}
                name={l.name}
                size={52}
                className="mt-0.5 rounded-[14px] ring-1 ring-black/[.05]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-semibold">
                      {l.name}
                    </p>
                    <p className="truncate text-[12.5px] text-ink-dim">
                      {l.sub ? `${l.sub} · ` : ""}
                      <span className="num">{m.fmt(l.price)}</span> / {l.unit}
                    </p>
                  </div>
                  <p className="num shrink-0 text-[15px] font-bold">
                    {m.fmt(l.price * l.qty)}
                  </p>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <Step
                    label={`${l.name} တစ်ခု လျှော့`}
                    onClick={() => setQty(l.key, l.qty - 1)}
                  >
                    {l.qty === 1 ? (
                      <svg
                        viewBox="0 0 24 24"
                        className="h-[18px] w-[18px] text-red-600"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden
                      >
                        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                      </svg>
                    ) : (
                      "−"
                    )}
                  </Step>
                  <input
                    value={l.qty}
                    inputMode="numeric"
                    aria-label={`${l.name} အရေအတွက်`}
                    onChange={(e) => {
                      const n = Number(
                        e.target.value
                          .replace(/[၀-၉]/g, (d) =>
                            String(d.charCodeAt(0) - 0x1040),
                          )
                          .replace(/\D/g, ""),
                      );
                      if (n > 0) setQty(l.key, n);
                    }}
                    className="num h-11 w-14 rounded-xl bg-[#f6f4f5] text-center text-[16px] font-bold outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
                  />
                  <Step
                    label={`${l.name} တစ်ခု တိုး`}
                    onClick={() => setQty(l.key, l.qty + 1)}
                  >
                    +
                  </Step>
                  <span className="ml-1 text-[12.5px] text-ink-dim">
                    {l.unit}
                  </span>
                  {l.service && staff.length ? (
                    <label className="ml-auto min-w-0">
                      <span className="sr-only">{l.name} လုပ်မယ့် ဝန်ထမ်း</span>
                      <select
                        value={l.staffId ?? ""}
                        onChange={(e) =>
                          setStaff(l.key, e.target.value || null)
                        }
                        className={`h-11 max-w-[9.5rem] truncate rounded-xl px-2.5 text-[14px] font-semibold outline-none ring-1 focus:ring-2 focus:ring-pink-400 ${l.staffId ? "bg-sky-50 text-sky-900 ring-sky-200" : "bg-white text-ink-dim ring-black/10"}`}
                      >
                        <option value="">ဝန်ထမ်း —</option>
                        {staff.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="shrink-0 space-y-2 border-t border-black/[.06] bg-[#fcfafb] px-3 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-4">
        <div className="flex items-center justify-between text-[14px]">
          <span className="text-ink-dim">စုစုပေါင်း</span>
          <span className="num font-semibold">{m.fmt(subtotal)}</span>
        </div>
        {discOpen && canDiscount ? (
          <div className="flex items-center justify-between gap-3 text-[14px]">
            <label htmlFor="pos-discount" className="text-ink-dim">
              လျှော့ဈေး
            </label>
            <MoneyText
              id="pos-discount"
              autoFocus
              value={discount}
              blankZero
              max={subtotal}
              placeholder="0"
              onValue={setDiscount}
              className="num h-11 w-32 rounded-xl bg-white px-3 text-right text-[16px] font-semibold outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
            />
          </div>
        ) : !canDiscount ? null : (
          <button
            type="button"
            onClick={() => setDiscOpen(true)}
            disabled={!lines.length}
            className="-ml-2 h-11 rounded-full px-2 text-[13.5px] font-semibold text-pink-700 hover:bg-pink-50 disabled:opacity-40"
          >
            + လျှော့ဈေး
          </button>
        )}
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] font-semibold">ပေးရမယ့်ငွေ</span>
          <span className="num text-[26px] font-bold leading-tight">
            {m.fmt(total)}{" "}
            <span className="text-[13px] font-semibold text-ink-dim">{m.unit}</span>
          </span>
        </div>
        <div className="flex gap-2">
          {onHold ? (
            <button
              type="button"
              onClick={onHold}
              disabled={!lines.length}
              className="h-14 shrink-0 whitespace-nowrap rounded-2xl px-4 text-[15px] font-semibold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-50 disabled:opacity-50"
            >
              Pending
            </button>
          ) : null}
          {onQueue ? (
            <button
              type="button"
              onClick={onQueue}
              disabled={!lines.length}
              className="h-14 shrink-0 whitespace-nowrap rounded-2xl px-4 text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] disabled:opacity-50"
            >
              {ticketNo ? "Ticket သိမ်းမယ်" : "Queue ထဲ ထည့်"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onPay}
            disabled={!lines.length}
            className="btn-primary flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl text-[17px] font-semibold disabled:opacity-50"
          >
            ငွေရှင်းမယ်
          </button>
        </div>
      </div>
    </section>
  );
}

function Step({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-11 w-11 place-items-center rounded-xl bg-white text-[20px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] active:scale-95"
    >
      {children}
    </button>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ring-1 transition-colors ${on ? "bg-[#141012] text-white ring-[#141012]" : "bg-white ring-black/10 hover:bg-[#f6f4f5]"}`}
    >
      {children}
    </button>
  );
}

/* ---------- variant / unit picker ---------- */

function Picker({
  item,
  used,
  onClose,
  onAdd,
}: {
  item: CatalogRow;
  used: (stockKey: string) => number;
  onClose: () => void;
  onAdd: (variantId: string | null, unitId: string | null, qty: number) => void;
}) {
  const m = useMoney();
  const [variantId, setVariantId] = useState<string | null>(
    item.variants.length === 1 ? item.variants[0].id : null,
  );
  const [unitId, setUnitId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const variant = item.variants.find((v) => v.id === variantId) ?? null;
  const unit = item.units.find((u) => u.id === unitId) ?? null;
  const factor = unit?.factor ?? 1;
  const stockKey =
    item.kind !== "product"
      ? null
      : variant
        ? `v:${variant.id}`
        : `i:${item.id}`;
  const available = stockKey
    ? (variant ? variant.stock : (item.stock ?? 0)) - used(stockKey)
    : Infinity;
  const maxQty = Math.floor(available / factor);
  const basePrice = variant?.price ?? item.price;
  const price = unit ? unit.price : basePrice;
  const ready = !item.variants.length || !!variant;
  const canAdd = ready && qty >= 1 && qty <= maxQty;
  const unitRows = [
    { id: null as string | null, name: item.unit, factor: 1, price: basePrice },
    ...item.units.map((u) => ({
      id: u.id ?? null,
      name: u.name,
      factor: u.factor,
      price: u.price,
    })),
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="picker-title"
    >
      <button
        type="button"
        aria-label="ပိတ်မယ်"
        onClick={onClose}
        className="fade-in absolute inset-0 bg-[#141012]/50 backdrop-blur-[3px]"
      />
      <div className="rise-in relative flex max-h-[92svh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(20,16,18,.45)] sm:max-w-[500px] sm:rounded-[28px]">
        {/* product header */}
        <div className="flex items-center gap-3.5 bg-gradient-to-b from-[#fdf6f8] to-white px-5 pb-4 pt-5">
          <span className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl bg-white ring-1 ring-black/[.06]">
            {isPhoto(item.imageUrl) ? (
              <Image
                unoptimized={item.imageUrl?.startsWith("/api/media/")} src={item.imageUrl!}
                alt=""
                fill
                sizes="72px"
                className="object-cover"
              />
            ) : (
              <span className="absolute inset-0 grid place-items-center">
                <ItemThumb
                  src={item.imageUrl}
                  name={item.name}
                  size={56}
                  className="bg-transparent"
                />
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="picker-title"
              className="line-clamp-2 text-[17px] leading-[1.5]"
            >
              {item.name}
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
              <span className="num font-bold text-pink-700">
                {m.fmt(basePrice)}{" "}
                <span className="font-semibold text-ink-dim">
                  / {item.unit}
                </span>
              </span>
              {stockKey && ready ? (
                <span
                  className={`num inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold ${available <= 0 ? "bg-red-50 text-red-700" : available <= item.lowStockAt ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${available <= 0 ? "bg-red-500" : available <= item.lowStockAt ? "bg-amber-500" : "bg-emerald-500"}`}
                    aria-hidden
                  />
                  {available <= 0 ? "ကုန်ပြီ" : `${available} ${item.unit} ကျန်`}
                </span>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ပိတ်မယ်"
            className="grid h-11 w-11 shrink-0 place-items-center self-start rounded-full bg-white text-ink-dim ring-1 ring-black/[.06] hover:bg-[#f6f4f5]"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-5 pb-5 pt-1">
          {item.variants.length ? (
            <fieldset>
              <legend className="mb-2 text-[13.5px] font-semibold">
                {item.options.map((o) => o.name).join(" / ")} ရွေးပါ
              </legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {item.variants.map((v) => {
                  const left = v.stock - used(`v:${v.id}`);
                  const on = variantId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={on}
                      disabled={left <= 0}
                      onClick={() => (setVariantId(v.id), setQty(1))}
                      className={`relative flex min-h-[58px] flex-col items-start justify-center rounded-2xl px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        on
                          ? "bg-pink-50 ring-2 ring-pink-500"
                          : "ring-1 ring-black/10 hover:bg-[#faf7f8]"
                      }`}
                    >
                      <span className="text-[14px] font-semibold">
                        {v.values.join(" / ")}
                      </span>
                      <span
                        className={`num text-[12px] ${left <= 0 ? "text-red-700" : "text-ink-dim"}`}
                      >
                        {left <= 0 ? "ကုန်ပြီ" : `${left} ကျန်`}
                        {v.price !== null && v.price !== item.price
                          ? ` · ${m.fmt(v.price)}`
                          : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          {item.units.length ? (
            <fieldset>
              <legend className="mb-2 text-[13.5px] font-semibold">
                ဘယ်လို ရောင်းမလဲ
              </legend>
              <div className="space-y-2" role="radiogroup">
                {unitRows.map((u) => {
                  const on = unitId === u.id;
                  const fits = !ready || Math.floor(available / u.factor) >= 1;
                  const each =
                    u.factor > 1 ? Math.round(u.price / u.factor) : null;
                  const save =
                    each !== null && basePrice > 0
                      ? Math.round(((basePrice - each) / basePrice) * 100)
                      : 0;
                  return (
                    <button
                      key={u.id ?? "base"}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={!fits && !on}
                      onClick={() => (setUnitId(u.id), setQty(1))}
                      className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        on
                          ? "bg-pink-50 ring-2 ring-pink-500"
                          : "ring-1 ring-black/10 hover:bg-[#faf7f8]"
                      }`}
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ring-2 ${on ? "ring-pink-500" : "ring-black/20"}`}
                        aria-hidden
                      >
                        {on ? (
                          <span className="h-2.5 w-2.5 rounded-full bg-pink-500" />
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold">
                          {u.name}
                          {u.factor > 1 ? (
                            <span className="num ml-1.5 text-[12.5px] font-normal text-ink-dim">
                              ({u.factor} {item.unit})
                            </span>
                          ) : null}
                        </span>
                        {each !== null ? (
                          <span className="num block text-[12px] text-ink-dim">
                            {item.unit} ၁ ခု {m.fmt(each)}
                            {!fits ? " · stock မလောက်" : ""}
                          </span>
                        ) : (
                          <span className="block text-[12px] text-ink-dim">
                            တစ်ခုချင်း
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-0.5">
                        <span className="num text-[16px] font-bold">
                          {m.fmt(u.price)}
                        </span>
                        {save > 0 ? (
                          <span className="num whitespace-nowrap rounded-full bg-emerald-50 px-1.5 text-[11.5px] font-semibold text-emerald-800">
                            {save}% သက်သာ
                          </span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#faf7f8] px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold">အရေအတွက်</p>
              {ready && stockKey ? (
                <p className="num text-[12px] text-ink-dim">
                  အများဆုံး {Math.max(0, maxQty)} {unit?.name ?? item.unit}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-1 rounded-full bg-white p-1 ring-1 ring-black/[.06]">
              <button
                type="button"
                aria-label="တစ်ခု လျှော့"
                disabled={qty <= 1}
                onClick={() => setQty(Math.max(1, qty - 1))}
                className="grid h-11 w-11 place-items-center rounded-full text-[20px] font-semibold hover:bg-[#f6f4f5] disabled:opacity-30"
              >
                −
              </button>
              <span
                className="num w-10 text-center text-[18px] font-bold"
                aria-live="polite"
              >
                {qty}
              </span>
              <button
                type="button"
                aria-label="တစ်ခု တိုး"
                disabled={qty >= maxQty}
                onClick={() => setQty(Math.min(maxQty, qty + 1))}
                className="grid h-11 w-11 place-items-center rounded-full bg-[#141012] text-[20px] font-semibold text-white hover:bg-pink-600 disabled:opacity-30"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-black/[.06] bg-white px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <div className="min-w-0">
            <p className="text-[12px] text-ink-dim">စုစုပေါင်း</p>
            <p className="num whitespace-nowrap text-[20px] font-bold leading-tight">
              {ready ? m.fmt(price * qty) : "—"}
            </p>
          </div>
          <button
            type="button"
            disabled={!canAdd}
            onClick={() => onAdd(variant?.id ?? null, unitId, qty)}
            className="btn-primary ml-auto flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-[16px] font-semibold disabled:opacity-50 sm:max-w-[16rem]"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M3 4h2l2.2 10.5a1.5 1.5 0 001.5 1.2h8.6a1.5 1.5 0 001.5-1.1L21 8H6.2M9 20h.01M17 20h.01" />
            </svg>
            <span className="truncate">
              {ready ? "ခြင်းထဲ ထည့်မယ်" : "အရင် ရွေးပါ"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
