"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useMoney } from "@/app/_components/money";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Spinner } from "@/app/_components/ui/spinner";
import type { AppointmentStatus } from "@/lib/db/schema";
import { CustomerPick, type Customer } from "../pos/pay-sheet";
import { checkIn, saveAppointment, setAppointmentStatus } from "./actions";

export type Booking = {
  id: string;
  customerId: string | null;
  who: string;
  phone: string | null;
  /** Walk-in name / phone as typed (for editing). */
  name: string | null;
  rawPhone: string | null;
  staffId: string | null;
  itemIds: string[];
  /** Minutes after midnight (Yangon) on the shown day. */
  startMin: number;
  durationMin: number;
  status: AppointmentStatus;
  note: string | null;
  ticketNo: number | null;
};
type Service = { id: string; name: string; price: number; durationMin: number | null };
type Staff = { id: string; name: string };

const STATUS: Record<AppointmentStatus, { label: string; card: string; chip: string; icon: string }> = {
  booked: { label: "ချိန်းထား", card: "border-l-pink-500 bg-pink-50/70", chip: "bg-pink-50 text-pink-800", icon: "M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" },
  arrived: { label: "ရောက်ပြီ", card: "border-l-sky-500 bg-sky-50/80", chip: "bg-sky-50 text-sky-800", icon: "M5 12.5l4.5 4.5L19 7.5" },
  done: { label: "ပြီးပြီ", card: "border-l-emerald-500 bg-emerald-50/80", chip: "bg-emerald-50 text-emerald-800", icon: "M5 12.5l4.5 4.5L19 7.5" },
  no_show: { label: "မလာ", card: "border-l-amber-500 bg-amber-50/80", chip: "bg-amber-50 text-amber-900", icon: "M12 8v5M12 16.5h.01M12 21a9 9 0 100-18 9 9 0 000 18z" },
  cancelled: { label: "ပယ်ဖျက်", card: "border-l-black/20 bg-[#f6f4f5] opacity-70", chip: "bg-[#f1eef0] text-ink-dim", icon: "M6 6l12 12M18 6L6 18" },
};

const OPEN = 7 * 60; // timeline starts 7:00
const CLOSE = 22 * 60; // and ends 22:00
const PX = 1.25; // pixels per minute (30 min = 37.5px)

export const hm = (min: number) => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const DAYS = ["တနင်္ဂနွေ", "တနင်္လာ", "အင်္ဂါ", "ဗုဒ္ဓဟူး", "ကြာသပတေး", "သောကြာ", "စနေ"];
const dayName = (ymd: string) => DAYS[new Date(`${ymd}T00:00:00Z`).getUTCDay()];
const dayNum = (ymd: string) => Number(ymd.slice(8));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const longDate = (ymd: string) => `${dayNum(ymd)} ${MONTHS[Number(ymd.slice(5, 7)) - 1]} ${ymd.slice(0, 4)}`;

/* minutes since Yangon midnight, ticking each 30s (null on the server) */
const sub = (cb: () => void) => {
  const t = setInterval(cb, 30_000);
  return () => clearInterval(t);
};
const nowMin = () => Math.floor(((Date.now() + 6.5 * 3_600_000) % 86_400_000) / 60_000);

type Draft = { booking: Booking | null; staffId: string | null; startMin: number | null };

export function AppointmentsView({
  date,
  today,
  strip,
  bookings,
  services,
  staff,
  customers,
}: {
  date: string;
  today: string;
  strip: { date: string; n: number }[];
  bookings: Booking[];
  services: Service[];
  staff: Staff[];
  customers: Customer[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [open, setOpen] = useState<Booking | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const now = useSyncExternalStore(sub, nowMin, () => null);
  const isToday = date === today;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const svc = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);
  const staffName = useMemo(() => new Map(staff.map((s) => [s.id, s.name])), [staff]);
  const count = (st: AppointmentStatus) => bookings.filter((b) => b.status === st).length;
  const go = (d: string) => router.push(d === today ? "/app/appointments" : `/app/appointments?date=${d}`);
  const shift = (n: number) => {
    const d = new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
    go(d);
  };

  // Columns for the desktop timeline: each staff member, plus "anyone" when needed.
  const cols: { id: string | null; name: string }[] = [
    ...staff.map((s) => ({ id: s.id as string | null, name: s.name })),
    ...(!staff.length || bookings.some((b) => !b.staffId || !staffName.has(b.staffId)) ? [{ id: null, name: "ဝန်ထမ်း မသတ်မှတ်" }] : []),
  ];
  const timeline = cols.length <= 5;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-snug sm:text-[24px]">ချိန်းဆိုမှု</h1>
          <p className="num text-[13px] text-ink-dim">
            {dayName(date)}၊ {longDate(date)} · ချိန်းထား {count("booked")} · ရောက်ပြီ {count("arrived") + count("done")}
            {count("no_show") ? ` · မလာ ${count("no_show")}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDraft({ booking: null, staffId: null, startMin: null })}
          className="btn-primary inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-semibold"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M12 5v14M5 12h14" />
          </svg>
          ချိန်းမယ်
        </button>
      </div>

      {/* day picker */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <NavBtn label="ရှေ့ရက်" onClick={() => shift(-1)} d="M15 6l-6 6 6 6" />
        <ol className="grid min-w-0 flex-1 grid-cols-7 gap-1 sm:gap-1.5">
          {strip.map((s) => {
            const on = s.date === date;
            return (
              <li key={s.date} className="min-w-0">
                <button
                  type="button"
                  onClick={() => go(s.date)}
                  aria-current={on ? "date" : undefined}
                  aria-label={`${dayName(s.date)} ${longDate(s.date)}${s.n ? `၊ ချိန်းဆိုမှု ${s.n}` : ""}`}
                  className={`flex h-[68px] w-full flex-col items-center justify-center rounded-2xl ring-1 transition-colors ${
                    on ? "bg-[#141012] text-white ring-[#141012]" : "bg-white ring-black/[.06] hover:bg-[#f6f4f5]"
                  }`}
                >
                  <span className={`w-full truncate px-0.5 text-center text-[11px] ${on ? "text-white/70" : "text-ink-dim"}`}>
                    {s.date === today ? "ယနေ့" : dayName(s.date).slice(0, 4)}
                  </span>
                  <span className="num text-[18px] font-bold leading-tight">{dayNum(s.date)}</span>
                  <span className={`num h-4 text-[11px] font-semibold ${on ? "text-pink-300" : "text-pink-600"}`}>{s.n ? `${s.n}` : ""}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <NavBtn label="နောက်ရက်" onClick={() => shift(1)} d="M9 6l6 6-6 6" />
        <label className="relative hidden h-11 shrink-0 sm:block">
          <span className="sr-only">ရက်ရွေးမယ်</span>
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && go(e.target.value)}
            className="num h-11 rounded-xl bg-white px-3 text-[15px] ring-1 ring-black/[.08] outline-none focus:ring-2 focus:ring-pink-400"
          />
        </label>
      </div>

      {!bookings.length ? (
        <div className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
          <Icon3D name="alarm" size={56} />
          <p className="mt-3 text-[16px] font-semibold">{isToday ? "ဒီနေ့" : "ဒီရက်"} ချိန်းဆိုမှု မရှိသေးပါ</p>
          <p className="mt-1 text-[13.5px] text-ink-dim">ဖုန်းဆက်ချိန်းတာ၊ Messenger ကနေ ချိန်းတာတွေ ထည့်ထားရင် ဝန်ထမ်း အချိန်မထပ်တော့ဘူး</p>
          <button
            type="button"
            onClick={() => setDraft({ booking: null, staffId: null, startMin: null })}
            className="mt-4 h-11 rounded-full px-5 text-[14px] font-semibold text-pink-700 ring-1 ring-pink-200 hover:bg-pink-50"
          >
            + ချိန်းဆိုမှု ထည့်မယ်
          </button>
        </div>
      ) : null}

      {/* phones + tablets (and very large teams): agenda list */}
      {bookings.length ? (
        <ol className={`grid gap-2.5 md:grid-cols-2 ${timeline ? "lg:hidden" : "xl:grid-cols-3"}`}>
          {bookings.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => setOpen(b)}
                className={`flex w-full items-stretch gap-3 rounded-2xl border-l-4 bg-white p-3 text-left ring-1 ring-black/[.05] ${STATUS[b.status].card}`}
              >
                <span className="w-[4.6rem] shrink-0">
                  <span className="num block text-[15px] font-bold">{hm(b.startMin)}</span>
                  <span className="num block text-[12px] text-ink-dim">{b.durationMin} မိနစ်</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{b.who}</span>
                  <span className="block truncate text-[13px] text-ink-dim">{b.itemIds.map((i) => svc.get(i)?.name).filter(Boolean).join("၊ ") || "ဝန်ဆောင်မှု မရွေးရ"}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <StatusChip s={b.status} />
                    {b.staffId && staffName.get(b.staffId) ? (
                      <span className="whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold ring-1 ring-black/[.06]">{staffName.get(b.staffId)}</span>
                    ) : null}
                    {b.ticketNo ? <span className="num rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold ring-1 ring-black/[.06]">Ticket #{b.ticketNo}</span> : null}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : null}

      {/* desktop: staff timeline */}
      {timeline ? (
        <Timeline
          cols={cols}
          bookings={bookings}
          staffIds={new Set(staff.map((s) => s.id))}
          now={isToday ? now : null}
          svc={svc}
          onOpen={setOpen}
          onSlot={(staffId, startMin) => setDraft({ booking: null, staffId, startMin })}
        />
      ) : null}

      {open ? (
        <DetailSheet
          b={open}
          svc={svc}
          staffName={open.staffId ? (staffName.get(open.staffId) ?? null) : null}
          onClose={() => setOpen(null)}
          onEdit={() => {
            setDraft({ booking: open, staffId: open.staffId, startMin: open.startMin });
            setOpen(null);
          }}
          onDone={(msg) => {
            setOpen(null);
            if (msg) setToast(msg);
          }}
        />
      ) : null}

      {draft ? (
        <BookingSheet
          key={draft.booking?.id ?? "new"}
          draft={draft}
          date={date}
          today={today}
          now={now}
          services={services}
          staff={staff}
          customers={customers}
          onClose={() => setDraft(null)}
          onSaved={(d) => {
            setDraft(null);
            setToast("ချိန်းဆိုမှု သိမ်းပြီး");
            if (d !== date) go(d);
          }}
        />
      ) : null}

      <p
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 whitespace-nowrap rounded-full bg-[#141012] px-4 py-2.5 text-[14px] font-semibold text-white shadow-lg transition-opacity ${toast ? "opacity-100" : "opacity-0"}`}
      >
        {toast}
      </p>
    </div>
  );
}

function NavBtn({ label, onClick, d }: { label: string; onClick: () => void; d: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-ink-dim ring-1 ring-black/[.08] hover:bg-[#f6f4f5]">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={d} />
      </svg>
    </button>
  );
}

function StatusChip({ s }: { s: AppointmentStatus }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold ${STATUS[s].chip}`}>
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={STATUS[s].icon} />
      </svg>
      {STATUS[s].label}
    </span>
  );
}

/* ---------- desktop timeline ---------- */

function Timeline({
  cols,
  bookings,
  staffIds,
  now,
  svc,
  onOpen,
  onSlot,
}: {
  cols: { id: string | null; name: string }[];
  bookings: Booking[];
  staffIds: Set<string>;
  now: number | null;
  svc: Map<string, Service>;
  onOpen: (b: Booking) => void;
  onSlot: (staffId: string | null, startMin: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const first = bookings.length ? Math.min(...bookings.map((b) => b.startMin)) : (now ?? 9 * 60);
  useEffect(() => {
    // Open on the first booking (or now), not at 7am.
    scroller.current?.scrollTo({ top: Math.max(0, (Math.max(OPEN, first) - OPEN - 30) * PX) });
  }, [first]);

  const hours = Array.from({ length: (CLOSE - OPEN) / 60 }, (_, i) => OPEN + i * 60);
  const height = (CLOSE - OPEN) * PX;
  return (
    <section aria-label="ဝန်ထမ်းအလိုက် အချိန်ဇယား" className="hidden overflow-hidden rounded-3xl bg-white ring-1 ring-black/[.06] lg:block">
      <div className="grid border-b border-black/[.06] pl-16" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
        {cols.map((c) => (
          <div key={c.id ?? "none"} className="flex h-12 min-w-0 items-center gap-2 border-l border-black/[.05] px-3">
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-bold ${c.id ? "bg-pink-50 text-pink-700" : "bg-[#f1eef0] text-ink-dim"}`} aria-hidden>
              {c.id ? Array.from(c.name)[0] : "?"}
            </span>
            <span className="truncate text-[14px] font-semibold">{c.name}</span>
            <span className="num ml-auto text-[12px] text-ink-dim">{bookings.filter((b) => (c.id ? b.staffId === c.id : !b.staffId || !staffIds.has(b.staffId))).length || ""}</span>
          </div>
        ))}
      </div>
      <div ref={scroller} className="relative max-h-[calc(100svh-330px)] min-h-[420px] overflow-y-auto">
        <div className="relative flex" style={{ height }}>
          {/* hour labels + lines */}
          <div className="relative w-16 shrink-0">
            {hours.map((h) => (
              <span key={h} className="num absolute right-2 -translate-y-1/2 text-[11.5px] text-ink-dim" style={{ top: (h - OPEN) * PX }}>
                {h === OPEN ? "" : hm(h).replace(":00", "")}
              </span>
            ))}
          </div>
          <div className="relative grid flex-1" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
            <div className="pointer-events-none absolute inset-0" aria-hidden>
              {hours.map((h) => (
                <div key={h} className="absolute inset-x-0 border-t border-black/[.06]" style={{ top: (h - OPEN) * PX }} />
              ))}
            </div>
            {cols.map((c) => (
              <div
                key={c.id ?? "none"}
                className="relative cursor-copy border-l border-black/[.05] hover:bg-pink-50/30"
                onClick={(e) => {
                  if (e.target !== e.currentTarget) return;
                  const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                  onSlot(c.id, Math.min(CLOSE - 15, OPEN + Math.floor(y / PX / 15) * 15));
                }}
                title="နှိပ်ပြီး ချိန်းမယ်"
              >
                {bookings
                  .filter((b) => (c.id ? b.staffId === c.id : !b.staffId || !staffIds.has(b.staffId)))
                  .map((b) => {
                    const top = Math.max(0, (b.startMin - OPEN) * PX);
                    const h = Math.max(30, b.durationMin * PX - 3);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onOpen(b)}
                        className={`absolute inset-x-1.5 overflow-hidden rounded-xl border-l-4 px-2.5 py-1.5 text-left shadow-[0_1px_2px_rgba(0,0,0,.05)] ring-1 ring-black/[.05] transition-shadow hover:shadow-md ${STATUS[b.status].card}`}
                        style={{ top, height: h }}
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="num whitespace-nowrap text-[12px] font-bold">{hm(b.startMin)}</span>
                          <span className="truncate text-[13px] font-semibold">{b.who}</span>
                        </span>
                        {h > 44 ? (
                          <span className="block truncate text-[12px] text-ink-dim">{b.itemIds.map((i) => svc.get(i)?.name).filter(Boolean).join("၊ ")}</span>
                        ) : null}
                        {h > 64 ? (
                          <span className="mt-1 block">
                            <StatusChip s={b.status} />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
              </div>
            ))}
            {now !== null && now >= OPEN && now <= CLOSE ? (
              <div className="pointer-events-none absolute inset-x-0 z-10" style={{ top: (now - OPEN) * PX }} aria-hidden>
                <div className="relative border-t-2 border-pink-500">
                  <span className="absolute -left-1.5 -top-[7px] h-3 w-3 rounded-full bg-pink-500 ring-2 ring-white" />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- one booking ---------- */

function DetailSheet({
  b,
  svc,
  staffName,
  onClose,
  onEdit,
  onDone,
}: {
  b: Booking;
  svc: Map<string, Service>;
  staffName: string | null;
  onClose: () => void;
  onEdit: () => void;
  onDone: (msg: string | null) => void;
}) {
  const m = useMoney();
  const [pending, start] = useTransition();
  const [which, setWhich] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEscape(onClose, pending);
  const items = b.itemIds.map((i) => svc.get(i)).filter((x): x is Service => !!x);

  const run = (key: string, fn: () => Promise<{ ok: boolean; error?: string; number?: number }>) => {
    if (pending) return;
    setWhich(key);
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) return setError(r.error ?? "မအောင်မြင်ပါ");
      onDone(key === "in" ? `Ticket #${r.number} — Queue ထဲ ရောက်ပြီ` : null);
    });
  };

  return (
    <Sheet title={b.who} onClose={onClose} pending={pending}>
      <div className="space-y-4 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip s={b.status} />
          {b.ticketNo ? <span className="num rounded-full bg-[#f6f4f5] px-2 py-0.5 text-[12px] font-semibold">Ticket #{b.ticketNo}</span> : null}
        </div>
        <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2 text-[14px]">
          <dt className="text-ink-dim">အချိန်</dt>
          <dd className="num font-semibold">
            {hm(b.startMin)} – {hm(b.startMin + b.durationMin)} <span className="font-normal text-ink-dim">({b.durationMin} မိနစ်)</span>
          </dd>
          <dt className="text-ink-dim">ဝန်ထမ်း</dt>
          <dd className="font-semibold">{staffName ?? "—"}</dd>
          {b.phone ? (
            <>
              <dt className="text-ink-dim">ဖုန်း</dt>
              <dd>
                <a href={`tel:${b.phone}`} className="num font-semibold text-pink-700 underline">
                  {b.phone}
                </a>
              </dd>
            </>
          ) : null}
          <dt className="text-ink-dim">ဝန်ဆောင်မှု</dt>
          <dd>
            {items.length ? (
              <ul className="space-y-0.5">
                {items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-3">
                    <span>{i.name}</span>
                    <span className="num text-ink-dim">{m.fmt(i.price)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              "—"
            )}
          </dd>
          {b.note ? (
            <>
              <dt className="text-ink-dim">မှတ်ချက်</dt>
              <dd className="leading-relaxed">{b.note}</dd>
            </>
          ) : null}
        </dl>
        {error ? (
          <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
            {error}
          </p>
        ) : null}
      </div>
      <div className="sticky bottom-0 mt-auto space-y-2 border-t border-black/[.06] bg-white px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        {b.status === "booked" ? (
          <>
            <button
              type="button"
              onClick={() => run("in", () => checkIn(b.id))}
              disabled={pending}
              aria-busy={pending && which === "in"}
              className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:opacity-80"
            >
              {pending && which === "in" ? <Spinner className="h-5 w-5" /> : null}
              ရောက်ပြီ — Queue ထဲ ထည့်မယ်
            </button>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={onEdit} disabled={pending} className="h-12 rounded-xl text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
                ပြင်မယ်
              </button>
              <SmallBtn busy={pending && which === "no"} onClick={() => run("no", () => setAppointmentStatus(b.id, "no_show"))} disabled={pending}>
                မလာ
              </SmallBtn>
              <SmallBtn
                busy={pending && which === "x"}
                onClick={() => window.confirm("ဒီချိန်းဆိုမှုကို ပယ်ဖျက်မလား?") && run("x", () => setAppointmentStatus(b.id, "cancelled"))}
                disabled={pending}
                danger
              >
                ပယ်ဖျက်
              </SmallBtn>
            </div>
          </>
        ) : b.status === "no_show" || b.status === "cancelled" ? (
          <SmallBtn busy={pending} onClick={() => run("back", () => setAppointmentStatus(b.id, "booked"))} disabled={pending}>
            ပြန်ချိန်းထားမယ်
          </SmallBtn>
        ) : (
          <Link href="/app/queue" className="flex h-12 w-full items-center justify-center rounded-xl text-[14.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
            Queue မှာ ကြည့်မယ်
          </Link>
        )}
      </div>
    </Sheet>
  );
}

function SmallBtn({ busy, onClick, disabled, danger, children }: { busy: boolean; onClick: () => void; disabled: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-busy={busy}
      className={`inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl text-[14px] font-semibold ring-1 disabled:opacity-70 ${danger ? "text-red-700 ring-red-200 hover:bg-red-50" : "ring-black/10 hover:bg-[#f6f4f5]"}`}
    >
      {busy ? <Spinner className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}

/* ---------- add / edit ---------- */

function BookingSheet({
  draft,
  date,
  today,
  now,
  services,
  staff,
  customers,
  onClose,
  onSaved,
}: {
  draft: Draft;
  date: string;
  today: string;
  now: number | null;
  services: Service[];
  staff: Staff[];
  customers: Customer[];
  onClose: () => void;
  onSaved: (date: string) => void;
}) {
  const m = useMoney();
  const b = draft.booking;
  const defaultStart = draft.startMin ?? (date === today && now !== null ? Math.min(21 * 60, Math.ceil((now + 10) / 15) * 15) : 9 * 60);
  const [cust, setCust] = useState<Customer | null>(customers.find((c) => c.id === b?.customerId) ?? null);
  const [name, setName] = useState(b?.name ?? "");
  const [phone, setPhone] = useState(b?.rawPhone ?? "");
  const [picked, setPicked] = useState<string[]>(b?.itemIds ?? []);
  const [staffId, setStaffId] = useState<string>(draft.staffId ?? "");
  const [day, setDay] = useState(date);
  const [time, setTime] = useState(hhmm(defaultStart));
  const [duration, setDuration] = useState(b?.durationMin ?? 30);
  const [touchedDuration, setTouchedDuration] = useState(!!b);
  const [note, setNote] = useState(b?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEscape(onClose, pending);

  const sum = picked.reduce((t, id) => t + (services.find((s) => s.id === id)?.durationMin ?? 0), 0);
  const total = picked.reduce((t, id) => t + (services.find((s) => s.id === id)?.price ?? 0), 0);
  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    setPicked(next);
    if (!touchedDuration) {
      const m = next.reduce((t, x) => t + (services.find((s) => s.id === x)?.durationMin ?? 0), 0);
      setDuration(m || 30);
    }
  };
  const slots = Array.from({ length: (22 * 60 - 6 * 60) / 15 }, (_, i) => 6 * 60 + i * 15);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    start(async () => {
      const r = await saveAppointment({ id: b?.id ?? null, customerId: cust?.id ?? null, name, phone, staffId: staffId || null, itemIds: picked, date: day, time, durationMin: duration, note });
      if (!r.ok) return setError(r.error);
      onSaved(day);
    });
  }

  const field = "h-12 w-full rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400";
  return (
    <Sheet title={b ? "ချိန်းဆိုမှု ပြင်မယ်" : "ချိန်းဆိုမှု အသစ်"} onClose={onClose} pending={pending} form onSubmit={submit} wide>
      <div className="space-y-5 px-5 py-4">
        <CustomerPick customers={customers} value={cust} onChange={setCust} newCust={null} setNewCust={() => {}} required={false} hideNew />
        {!cust ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[13.5px] font-semibold">နာမည်</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" placeholder="ဥပမာ — မမြတ်" className={field} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13.5px] font-semibold">ဖုန်း</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="off" placeholder="09…" className={`num ${field}`} />
            </label>
          </div>
        ) : null}

        {services.length ? (
          <fieldset>
            <legend className="mb-2 text-[13.5px] font-semibold">
              ဝန်ဆောင်မှု{" "}
              {picked.length ? (
                <span className="num font-normal text-ink-dim">
                  · {m.amt(total)}{sum ? ` · ${sum} မိနစ်` : ""}
                </span>
              ) : null}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {services.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={picked.includes(s.id)}
                  onClick={() => toggle(s.id)}
                  className="h-11 whitespace-nowrap rounded-full px-3.5 text-[14px] font-semibold ring-1 ring-black/10 transition-colors hover:bg-[#f6f4f5] aria-pressed:bg-[#141012] aria-pressed:text-white aria-pressed:ring-[#141012]"
                >
                  {s.name}
                  {s.durationMin ? <span className="num ml-1 font-normal opacity-60">{s.durationMin}′</span> : null}
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900">
            ဝန်ဆောင်မှု မထည့်ရသေးပါ —{" "}
            <Link href="/app/services" className="font-semibold underline">
              ဝန်ဆောင်မှု ထည့်မယ်
            </Link>
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-[13.5px] font-semibold">ရက်</span>
            <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className={`num ${field}`} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13.5px] font-semibold">အချိန်</span>
            <select value={time} onChange={(e) => setTime(e.target.value)} className={`num ${field}`}>
              {!slots.some((m) => hhmm(m) === time) ? <option value={time}>{time}</option> : null}
              {slots.map((m) => (
                <option key={m} value={hhmm(m)}>
                  {hm(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13.5px] font-semibold">ဝန်ထမ်း</span>
            <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className={field}>
              <option value="">မသတ်မှတ် (ဘယ်သူမဆို)</option>
              {staff.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset>
          <legend className="mb-2 text-[13.5px] font-semibold">
            ကြာချိန် <span className="num font-normal text-ink-dim">· {hm(Number(time.slice(0, 2)) * 60 + Number(time.slice(3)))} – {hm(Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + duration)}</span>
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {[15, 30, 45, 60, 90, 120, 180].map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={duration === m}
                onClick={() => (setDuration(m), setTouchedDuration(true))}
                className="num h-11 min-w-[3.75rem] rounded-full px-3 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] aria-pressed:bg-pink-50 aria-pressed:text-pink-700 aria-pressed:ring-pink-300"
              >
                {m < 60 ? `${m}′` : `${m / 60} နာရီ`}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-1.5 block text-[13.5px] font-semibold">
            မှတ်ချက် <span className="font-normal text-ink-dim">(မထည့်လည်း ရ)</span>
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="ဆံပင်အရောင်၊ ဖုန်းမော်ဒယ်၊ အထူးမှာထားတာ…"
            className="w-full resize-none rounded-xl bg-[#f6f4f5] px-3 py-2.5 text-[16px] leading-relaxed outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
          />
        </label>

        {error ? (
          <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800">
            {error}
          </p>
        ) : null}
      </div>
      <div className="sticky bottom-0 mt-auto border-t border-black/[.06] bg-white px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:cursor-wait disabled:opacity-80"
        >
          {pending ? <Spinner className="h-5 w-5" /> : null}
          {pending ? "သိမ်းနေပါတယ်…" : "သိမ်းမယ်"}
        </button>
      </div>
    </Sheet>
  );
}

/* ---------- shared sheet ---------- */

function useEscape(onClose: () => void, pending: boolean) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pending]);
}

function Sheet({
  title,
  onClose,
  pending,
  children,
  form,
  onSubmit,
  wide,
}: {
  title: string;
  onClose: () => void;
  pending: boolean;
  children: React.ReactNode;
  form?: boolean;
  onSubmit?: (e: React.FormEvent) => void;
  wide?: boolean;
}) {
  const Box = form ? "form" : "div";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && onClose()} className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" />
      <Box onSubmit={onSubmit} className={`rise-in relative flex max-h-[94svh] w-full flex-col rounded-t-[28px] bg-white sm:rounded-[28px] ${wide ? "sm:max-w-[600px]" : "sm:max-w-[460px]"}`}>
        <div className="flex items-center gap-2 border-b border-black/[.06] px-5 py-3">
          <h2 className="min-w-0 flex-1 truncate text-[17px]">{title}</h2>
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-[#f6f4f5]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </Box>
    </div>
  );
}
